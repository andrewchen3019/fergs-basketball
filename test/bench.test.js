// The twenty players, the draft, and substitutions: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Five, FiveGhost, TEAM, unpack } from '../src/five.js';
import { pack } from '../src/net.js';
import { STILL } from '../src/versus.js';
import { PLAYERS, PLACES, POS, RATINGS, ROSTER, SQUADS, teamOf, valid } from '../src/roster.js';
import { Draft, IDS } from '../src/draft.js';
import { Story } from '../src/story.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }, dt = 1 / 60;
const swapped = (l, a, b) => { l = [...l]; [l[a], l[b]] = [l[b], l[a]]; return l; };

test('twenty players with a position, a number and skills of their own', () => {
  assert.deepEqual(Object.values(PLAYERS).map((p) => `${p.at.join('/')} #${p.no} ${p.name}`).sort(), ['PG #3 Mini Fergs', 'SG #12 Target Bear', 'SF #24 Cinnamon Bear', 'PF #34 Hoppy', 'C #52 Poonda', 'PG #2 Lion', 'SG #14 Duke Bear', 'SF/SG #21 Scarf Bear', 'PF #1 Zion Bear', 'C #33 Bunny', 'PG #10 Coca-Cola Bear', 'SG/SF #7 Purple Miffy', 'SG/SF #8 Pink Miffy', 'PF #15 French Bunny', 'C #44 Rainbow Monkey', 'PG/SG #4 Piggy', 'SG #11 Longhorn', 'SF/PF #22 Smokey Bear', 'PF/C #30 Sweater Monkey', 'C #50 Polar Bear'].sort());
  const seen = new Set(); for (const p of Object.values(PLAYERS)) { const s = Object.keys(RATINGS).map((k) => p.skills[k]); assert.ok(s.every((x) => x >= 15 && x <= 99), p.name); seen.add(s.join()); } assert.equal(seen.size, 20); assert.ok(valid(SQUADS));
});

test('the draft: the teams take turns, nobody is taken twice, and everybody ends up in a place', () => {
  for (const [users, o] of [[1, {}], [1, { side: 'D' }], [2, {}], [2, { together: true }]]) for (let seed = 1; seed < 15; seed++) {
    const d = new Draft(users, { ...o, rnd: seeded(seed) }), by = []; let n = 0;
    while (!d.over) { const t = d.teamAt(d.n), was = d.has(t).length; by.push(d.turn); const id = n++ % 3 ? d.advice() : d.free()[0]; assert.ok(d.pick(id)); assert.ok(!d.pick(id), 'already taken'); assert.equal(d.has(t).length, was + 1); }
    assert.equal(d.taken.length, 20); assert.ok(valid(d.squads)); for (const t of ['F', 'D']) assert.deepEqual([...d.squads[t].slice(0, 5)].sort(), d.has(t).slice(0, 5).sort(), 'the first five begin'); assert.ok(d.play.slice(0, users).every((w) => ROSTER[w])); if (users > 1) assert.notEqual(d.play[0], d.play[1]);
    assert.deepEqual(by.slice(0, 4), users < 2 ? [0, null, 0, null] : o.together ? [0, null, 1, null] : [0, 1, 0, 1]);
  }
  const d = new Draft(1, { rnd: seeded(3) }); while (!d.over) d.pick(d.advice()); for (const t of ['F', 'D']) assert.ok(d.squads[t].slice(0, 5).every((id, i) => PLAYERS[id].at.includes(POS[i])), 'left to the computer, everybody plays where he belongs'); assert.equal(IDS.length, 20);
});

test('somebody is replaced when the ball is dead, not before, and the person goes on as the new one', () => {
  for (const w of ['F', 'D3']) {
    const t = teamOf(w), i = PLACES[t].indexOf(w), m = new Five(seeded(9), { people: [w], first: t }); let asked = null, at = null, before = null;
    for (let k = 0; k < 60 * 240 && !at; k++) {
      m.update(dt, { [w]: STILL }); if (m.phase === 'play' && m.time > 4 && !asked) { before = [...m.squads[t]]; asked = swapped(before, i, 7); m.asks(t, asked); }
      for (const e of m.events) if (e[0] === 'sub' && e[1] === w) at = { phase: m.phase, e }; m.events.length = 0; if (asked && !at) assert.deepEqual(m.squads[t], before, 'not while they play');
    }
    assert.ok(at, 'he came on'); assert.ok(['scored', 'dead', 'foul', 'free', 'line'].includes(at.phase), at.phase); assert.deepEqual(at.e, ['sub', w, before[7], before[i]]); assert.deepEqual(m.squads[t], asked); assert.equal(ROSTER[w].id, before[7]); assert.deepEqual(m.people, [w]); assert.ok(valid(m.squads));
    for (let k = 0; k < 60 * 30; k++) { m.update(dt, { [w]: STILL }); assert.ok(Number.isFinite(m[w].u + m[w].v)); } assert.equal(ROSTER[w].id, before[7], 'nobody takes the person\u2019s team out of his hands');
  }
});

test('only the ten of a team can be asked for, and whoever is at the line takes his free throws', () => {
  const m = new Five(seeded(5), { people: ['F'] }); for (const bad of [null, [], m.squads.D, [...m.squads.F.slice(0, 9), 'lion'], Array(10).fill('poonda')]) { m.asks('F', bad); assert.equal(m.want.F, null); }
  for (let k = 0; k < 60 * 30 && !(m.phase === 'play' && m.has && teamOf(m.has) === 'F'); k++) m.update(dt, { F: STILL }); const on = m.has, i = PLACES.F.indexOf(on), id = ROSTER[on].id, j = (i + 1) % 5; m.foul('D2', on, 'shooting', 2); m.events.length = 0; m.asks('F', swapped(swapped(m.squads.F, i, 5), j, 6));
  const other = m.squads.F[6], out = []; for (let k = 0; k < 60 * 12 && !out.some((e) => e[0] === 'sub'); k++) { m.update(dt, { F: STILL }); out.push(...m.events.splice(0)); }
  assert.ok(out.some((e) => e[0] === 'stays' && e[1] === on)); assert.equal(ROSTER[on].id, id); assert.equal(m.squads.F[j], other, 'the other one does come on');
});

test('the computer gives its bench a turn, and the other end of a connection sees the same people', () => {
  const m = new Five(seeded(21), { people: [] }), s = new Story(), g = new FiveGhost(); s.begin(m, []); let n = 0;
  for (let k = 0; m.phase !== 'over' && k < 60 * 1500; k++) { m.update(dt, {}); for (const e of m.events) { s.hear(e, m); if (e[0] === 'sub') n++; } m.events.length = 0; }
  assert.equal(m.phase, 'over'); assert.ok(n >= 4, `${n} substitutions`); assert.ok(valid(m.squads)); const on = { F: 0, D: 0 }; for (const [id, { t }] of s.met) { on[t]++; assert.ok(SQUADS[t].includes(id)); } assert.ok(on.F > 5 && on.D > 5);
  Object.assign(g, unpack(JSON.parse(JSON.stringify(pack(m.state()))))); assert.deepEqual(g.squads, m.squads); assert.equal(TEAM.F.length, 5);
  for (const t of ['F', 'D']) assert.equal([...s.met].filter(([, x]) => x.t === t).reduce((a, [id]) => a + s.of(id).pts, 0), m.score[t]);
});
