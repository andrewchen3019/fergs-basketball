// The box score, the replay of a foul, and how loud the commentators are: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/match.js';
import { STILL } from '../src/versus.js';
import { Five } from '../src/five.js';
import { ROSTER, PLAYERS } from '../src/roster.js';
import { Story } from '../src/story.js';
import { Caller } from '../src/caller.js';
import { boxScore, boxHTML } from '../src/boxscore.js';
import { clip } from '../src/clip.js';

const IDS = Object.keys(ROSTER), seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }, dt = 1 / 60, names = Object.fromEntries([...Object.entries(ROSTER), ...Object.entries(PLAYERS)].map(([w, p]) => [w, p.name]));

test('the box score adds up to the score, in both kinds of game', () => {
  for (const five of [true, true, false, false]) {
    const seed = Math.floor(Math.random() * 1e6), m = five ? new Five(seeded(seed), { people: [] }) : new Match('normal', seeded(seed)), s = new Story(); s.begin(m, ['F']);
    for (let k = 0; m.phase !== 'over' && k < 60 * 1500; k++) { const mine = m.has === 'F'; m.update(dt, five ? {} : mine ? { ...STILL, u: -m.F.u / 8, v: -m.F.v / 8, sprint: true, shoot: k % 300 < 60 && m.charge < 0.6 } : { ...STILL, post: true }); for (const e of m.events) s.hear(e, m); m.events.length = 0; }
    const who = five ? names : { F: 'Fergs', D: 'Duke Bear' }, b = boxScore(s, m, who); assert.equal(m.phase, 'over', `seed ${seed}`);
    for (const t of b.teams) { if (five) assert.ok(t.rows.length >= 5 && t.rows.length <= 10); else assert.equal(t.rows.length, 1); assert.equal(t.total[0], m.score[t.t], `seed ${seed}`); assert.equal(t.rows.reduce((n, r) => n + r.cells[0], 0), t.score); for (const r of [...t.rows.map((r) => r.cells), t.total]) { const [fm, fa] = r[1].split('-').map(Number), [tm, ta] = r[2].split('-').map(Number), ft = five ? r[3].split('-').map(Number) : [0, 0]; assert.ok(fm <= fa && tm <= ta && tm <= fm && ta <= fa && ft[0] <= ft[1]); assert.equal(r[0], 2 * fm + tm + ft[0]); } }
    assert.equal(five ? s.met.get(b.best).t : b.best, m.winner); const html = boxHTML(b, who, ['F'], 'Over', 'Space'); assert.doesNotMatch(html, /undefined|NaN|null/); for (const w of five ? [...s.met.keys()] : ['F', 'D']) assert.ok(html.includes(who[w])); assert.equal(html.split('class="me"').length, 2);
  }
});

test('the replay of a foul shows the moment they touched, also when the whistle came after the shot', () => {
  const film = (at) => Array.from({ length: 700 }, (_, i) => ({ t: i * dt, events: at[i] || [] })), T = (i) => i * dt;
  const reach = clip(film({ 400: [['foul', 'D', 'F1', 'reach', 0, false]] }), 400, names); assert.equal(reach.mid, T(400)); assert.equal(reach.foul.late, false); assert.match(reach.notes[0].text, /Reach-in foul: Lion/); assert.ok(reach.parts[0].from < T(400) - 2 && reach.parts[0].to > T(400) + 0.5);
  const shot = clip(film({ 400: [['contact', 'D3', 'F4']], 480: [['score', 'F4', 2, false, 'layup'], ['foul', 'D3', 'F4', 'shooting', 1, false]] }), 480, names); assert.equal(shot.mid, T(400)); assert.equal(shot.foul.late, true); assert.ok(shot.parts[0].to > T(480)); assert.match(shot.notes[0].text, /Zion Bear/);
});

test('over a foul they talk about the foul, not about the last basket', () => {
  const m = new Five(seeded(4), { people: ['F'] }), c = new Caller(); c.on = true; c.begin(m, ['F']); c.basket = { w: 'F', points: 2 }; c.queue = null; c.replayed({ kind: 'charge' }); assert.match(String(c.queue.text), /charge/); assert.ok(!c.basket.explained);
});
