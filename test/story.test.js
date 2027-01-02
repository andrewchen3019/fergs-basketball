// Fouls and the bonus, help on defense, and what the commentators and the replay make of a game: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/match.js';
import { STILL } from '../src/versus.js';
import { Five, LONG, TEAM } from '../src/five.js';
import { ROSTER } from '../src/roster.js';
import { Caller } from '../src/caller.js';
import { clip } from '../src/clip.js';
import { fill, CALL } from '../src/lines.js';
import { script } from '../tools/commentary_script.mjs';
import { readFileSync, statSync } from 'node:fs';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }, dt = 1 / 60;
const booth = (m, people = ['F']) => { const c = new Caller(), said = []; c.on = true; const speak = c.speak.bind(c); c.speak = (text, rank, hot, who = 0) => { const ok = speak(text, rank, hot, who); if (ok) said.push({ text: String(text), who }); return ok; }; c.begin(m, people); c.said = said; c.wait = (secs) => { for (let i = 0; i < secs * 20; i++) { c.idle = 0; c.tick(0.05, m); } }; return c; };

test('after the fouls a team has to give every further one gives free throws, before that only one on a shooter', () => {
  const m = new Five(seeded(3), { people: ['F'] }), BONUS = m.toGive; assert.equal(BONUS, 2); for (let i = 1; i <= BONUS + 2; i++) { m.phase = 'play'; m.give('D'); m.free = null; m.foul('F', 'D', i % 2 ? 'reach' : 'block'); const e = m.events.filter((x) => x[0] === 'foul').pop(); assert.equal(e[4], i > BONUS ? 2 : 0); assert.equal(e[5], i > BONUS); assert.equal(!!m.free, i > BONUS); }
  assert.deepEqual(m.team5, { F: BONUS + 2, D: 0 }); m.phase = 'play'; m.give('F'); m.foul('D', 'F', 'reach'); assert.equal(m.free, null, 'the others have not used up theirs');
  for (let i = 0; i < 60 * 25 && m.phase !== 'play'; i++) m.update(dt, { F: STILL }); assert.equal(m.phase === 'play' || m.phase === 'inbound', true); m.tip('F'); assert.deepEqual(m.team5, { F: 0, D: 0 });
});

test('a person always guards the one who plays his position, until he asks for another man', () => {
  for (const w of ['F', 'F3', 'D4']) for (let s = 1; s < 4; s++) {
    const t = w[0] === 'F' ? 'D' : 'F', m = new Five(seeded(s * 7919), { people: [w], first: t }), his = TEAM[t].find((x) => ROSTER[x].pos === ROSTER[w].pos); for (let i = 0; i < 60 * 40; i++) { m.update(dt, { [w]: { ...STILL, u: Math.sin(i / 90), v: Math.cos(i / 70) } }); const man = m.manOf(w); if (man) assert.equal(man, his); }
    assert.ok(!m.events.some((e) => e[0] === 'switch'));
  }
});

test('holding the stance alone keeps one in front of him, on Easy most of all', () => {
  const pts = (level, inp) => { let n = 0; for (let g = 0; g < 120; g++) { const m = new Match(level, seeded(g * 7919 + 5)); m.check('D'); for (let k = 0, end = false; k < 1000 && !end; k++) { m.update(dt, inp); for (const e of m.events) { if (e[0] === 'score' && e[1] === 'D') n += e[2]; if (['score', 'steal', 'block', 'catch', 'clock', 'out'].includes(e[0])) end = true; } m.events.length = 0; } } return n / 120; };
  const stance = { ...STILL, post: true }; assert.ok(pts('normal', stance) < pts('normal', STILL) - 0.2); assert.ok(pts('easy', stance) < 1);
  const m = new Match('normal', seeded(2)); m.check('D'); m.phase = 'play'; Object.assign(m.F, { u: 5, v: 0 }); Object.assign(m.D, { u: 7, v: 3 }); assert.equal(m.shadow('F', { ...STILL, u: 1 }).u, 1, 'without the stance he goes where he steers'); assert.ok(m.shadow('F', stance).v > 0.3); assert.deepEqual(m.shadow('F', { ...stance, v: -1 }), { ...stance, v: -1 }, 'and he can always walk away');
});

test('a shot from half court is criticized, and more harshly each time; other shots are not', () => {
  const m = new Five(seeded(5), { people: ['F'] }), c = booth(m), heave = () => { m.phase = 'play'; m.give('F'); m.clock = 20; Object.assign(m.F, { u: 13, v: 0 }); m.launch('F', 0.6, 0.4); m.events.length = 0; c.event(['shot', 'F', { name: 'Set three', timing: 'perfect', cover: 0, feet: 43, odds: 2, breath: 100 }], m); c.event(['shoot', 'F'], m); c.wait(3); c.event(['catch', 'D3', false], m); c.wait(12); return c.said.filter((x) => x.who).pop().text; };
  const first = heave(), second = heave(), third = heave(); assert.equal(c.story.of('F').heave, 3); assert.match(first, /closer|no reason/); assert.match(second, /Again|before/); assert.match(third, /three|learned|Three/i); assert.equal(new Set([first, second, third]).size, 3);
  const n = c.said.length; m.phase = 'play'; m.give('F'); m.clock = 20; Object.assign(m.F, { u: 7, v: 0 }); m.launch('F', 0.6, 0.4); c.event(['shot', 'F', { name: 'Set three', timing: 'late', cover: 5, feet: 23, odds: 60, breath: 100 }], m); c.event(['shoot', 'F'], m); assert.equal(c.story.shot.bad, null); assert.ok(n > 5);
});

test('they know the numbers, what led to a basket, and do not repeat themselves', () => {
  const m = new Five(seeded(5), { people: ['F1'] }), c = booth(m, ['F1']); const three = (good) => { m.phase = 'play'; m.give('F1'); m.clock = 15; Object.assign(m.F1, { u: 7.2, v: 0 }); m.launch('F1', 0, 0); m.events.length = 0; c.event(['shoot', 'F1'], m); if (good) { m.score.F += 3; c.event(['score', 'F1', 3, false, 'jump'], m); } else c.event(['catch', 'D4', false], m); c.wait(11); m.time += 20; };
  three(true); three(true); three(true); const P = c.story.of('F1'); assert.deepEqual([P.tm, P.ta, P.pts, P.threes], [3, 3, 9, 3]); assert.ok(c.said.some((x) => /on fire|straight from deep|in a row|swimming pool/.test(x.text)), 'he is hot'); for (let i = 0; i < 5; i++) three(false); assert.equal(P.streak, -5); assert.ok(c.said.some((x) => /in a row|straight misses/.test(x.text) && /Target Bear|He is pressing/.test(x.text)));
  c.said.length = 0; m.give('D'); c.event(['pass', 'D', 'D1'], m); m.phase = 'play'; m.give('F2'); c.event(['steal', 'F2'], m); c.event(['pass', 'F2', 'F1'], m); m.give('F1'); c.event(['caught', 'F1'], m); m.time += 1; m.launch('F1', 0, 0); c.event(['shoot', 'F1'], m); c.event(['score', 'F1', 3, false, 'jump'], m);
  const r = c.basket; assert.equal(r.steal.w, 'F2'); assert.equal(r.pass.from, 'F2'); assert.ok(r.worth >= 4); assert.equal(c.story.of('F2').ast, 1); const why = String(c.explain(r, true)); assert.match(why, /Cinnamon Bear/); assert.match(why, /Finally|There it is|Better/);
  const lines = new Set(); for (let i = 0; i < 6; i++) lines.add(String(c.line({ x: ['a', 'b', 'c', 'd', 'e', 'f'] }, 'x'))); assert.equal(lines.size, 6);
});

test('whole games: nothing is left blank in what they say, and little of it comes twice', () => {
  for (const five of [true, false]) { const m = five ? new Five(seeded(77), { people: ['F'] }) : new Match('normal', seeded(77)), c = booth(m); for (let k = 0; m.phase !== 'over' && k < 60 * 700; k++) { const mine = m.has === 'F', i = mine ? { ...STILL, u: -m.F.u / 8, v: -m.F.v / 8, sprint: true, steal: k % 70 === 0, shoot: k % 300 < 60 && m.charge < 0.6 } : { ...STILL, post: true }; m.update(dt, five ? { F: i } : i); const ev = m.events.slice(); m.events.length = 0; for (const e of ev) c.event(e, m); c.tick(dt, m); }
    assert.ok(c.said.length > 15); for (const { text } of c.said) { assert.ok(!/undefined|NaN|\{|\}|  /.test(text), text); assert.ok(text.length < 330, text); } assert.ok(new Set(c.said.map((x) => x.text)).size > c.said.length * 0.75); }
});

test('a replay goes back to the steal and the pass that led to the basket, and leaves out what lies between', () => {
  const names = Object.fromEntries(Object.entries(ROSTER).map(([w, p]) => [w, p.name])), f = [], at = { 60: ['score', 'D', 2, true, 'two'], 400: ['steal', 'F2'], 780: ['pass', 'F2', 'F'], 820: ['caught', 'F'], 860: ['shoot', 'F'], 930: ['score', 'F', 3, false, 'jump'] };
  for (let i = 0; i <= 1000; i++) f.push({ t: (i + 1) * dt, events: at[i] ? [at[i]] : [] }); const c = clip(f, 930, names), s = (i) => (i + 1) * dt;
  assert.deepEqual(c.notes.map((n) => n.text), ['The steal: Cinnamon Bear', 'The pass: Cinnamon Bear', 'Mini Fergs: for three']); assert.equal(c.parts.length, 2); assert.ok(c.parts[0].from < s(400) && c.parts[0].to > s(400)); assert.ok(c.parts[1].from < s(780) && c.parts[1].to > s(930)); assert.ok(c.parts.reduce((n, p) => n + p.to - p.from, 0) < 7); assert.ok(LONG > 0);
});

test('everything they can say has been recorded, and the pieces of a line are found again', () => {
  const dir = new URL('../public/commentary/', import.meta.url), index = JSON.parse(readFileSync(new URL('index.json', dir))); for (const c of script()) assert.ok(index.clips[c.who][c.text], `run tools/gen_commentary.mjs: ${c.text}`);
  index.files.forEach((f, i) => { const size = statSync(new URL(f, dir)).size, all = Object.values(index.clips[i]); assert.equal(all.reduce((n, [, len]) => n + len, 0), size); for (const [at, len, secs] of all) assert.ok(at + len <= size && secs > 0.2 && secs < 9); });
  assert.deepEqual(fill('{t}! Takes the lead! {s}!', { t: 'Team Duke', s: [7, 5] }), { text: 'Team Duke! Takes the lead! Seven to five!', clips: ['Team Duke!', 'Takes the lead!', 'Seven', 'to five'] }); assert.deepEqual(fill('{a}. {n:5-10} points already. He is carrying them.', { a: 'Lion', n: 6 }).clips, ['Lion.', 'Six points already.', 'He is carrying them.']);
  // a whole game: hardly a line needs the browser's voice, only numbers beyond those that were recorded
  const m = new Five(seeded(77), { people: ['F'] }), said = [], c = new Caller({ booth: { has: (w, l) => l.every((x) => index.clips[w][x]), secs: () => 2, say: (w, l) => { said.push(l); return true; }, stop() {}, load() {} } }); c.on = true; let read = 0; const speak = c.speak.bind(c); c.speak = (x, r, h, w = 0) => { const n = said.length, ok = speak(x, r, h, w); if (ok && said.length === n) read++; return ok; };
  c.begin(m, ['F']); for (let k = 0; m.phase !== 'over' && k < 60 * 700; k++) { m.update(dt, { F: STILL }); const ev = m.events.slice(); m.events.length = 0; for (const e of ev) c.event(e, m); c.tick(dt, m); } assert.ok(said.length > 40); assert.ok(read <= said.length * 0.03, `${read} of ${said.length} not recorded`);
});

test('a line that nobody recorded is still said, and one that was recorded comes first', () => {
  const c = new Caller({ booth: { has: (w, l) => l[0] === 'Nothing but net!', load() {}, stop() {} } }); for (let i = 0; i < 5; i++) assert.equal(String(c.line(CALL, 'mid', { a: 'Lion' })), 'Nothing but net!'); assert.match(String(c.line(CALL, 'charge')), /Offensive foul/); assert.equal(c.speak(c.line(CALL, 'charge'), 5), c.on);
});

test('steering along with his man does not undo the help of the stance, and against the computer there is some without it', () => {
  const m = new Match('normal', seeded(2)); m.check('D'); m.phase = 'play'; Object.assign(m.F, { u: 5, v: 0 }); Object.assign(m.D, { u: 6.2, v: 0.5, vu: 0, vv: 2 });
  const low = { ...STILL, post: true }; assert.ok(m.shadow('F', { ...low, v: -1 }).v > 0, 'a step too far is put right'); assert.ok(m.shadow('F', { ...STILL, u: 1 }).v > 0.2); assert.deepEqual(m.shadow('F', STILL), STILL, 'whoever does nothing stands still');
  const D = new Five(seeded(1), { people: ['F', 'D'] }); D.has = 'D'; assert.ok(!D.backed('F')); D.has = 'D1'; assert.ok(D.backed('F'));
});
