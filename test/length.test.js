// Games to other scores, and by the clock: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/match.js';
import { Versus, STILL } from '../src/versus.js';
import { Five } from '../src/five.js';
import { lengthOf, lengths, clockText } from '../src/length.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }, dt = 1 / 60;
const make = { one: (r) => new Match('normal', r), two: (r) => new Versus(r), five: (r) => new Five(r, { people: [] }) };
const drive = (m, w, k) => { const p = m[w]; return m.has === w ? { ...STILL, u: -p.u / 8, v: -p.v / 8, sprint: true, shoot: k % 200 < 60 && m.charge < 0.6 } : m.has ? { ...STILL, post: true } : { ...STILL, u: m.ball.u - p.u, v: m.ball.v - p.v }; }; // nobody has it: after the ball
const step = (m, kind, k) => m.update(dt, kind === 'five' ? {} : kind === 'one' ? drive(m, 'F', k) : { F: drive(m, 'F', k), D: drive(m, 'D', k) });
const play = (m, kind, seen = () => {}) => { let k = 0; for (; m.phase !== 'over' && k < 60 * 1500; k++) { step(m, kind, k); for (const e of m.events) seen(e, m); m.events.length = 0; } return k; };

test('the lengths to choose from', () => {
  for (const five of [true, false]) { assert.ok(lengths(five).some((l) => l.secs === 300)); assert.equal(lengthOf('nonsense', five).goal, five ? 21 : 11); assert.equal(lengthOf(null, five).secs, null); }
  assert.equal(clockText(300), '5:00'); assert.equal(clockText(6.2), '0:07'); assert.equal(clockText(0), '0:00');
});

test('a game goes to the points that were chosen', () => {
  for (const [kind, id, goal] of [['one', 'p7', 7], ['two', 'p7', 7], ['five', 'p11', 11]]) { const m = make[kind](seeded(77)); m.lasts(lengthOf(id, kind === 'five')); play(m, kind); assert.equal(m.phase, 'over'); const top = Math.max(m.score.F, m.score.D); assert.ok(top >= goal && top <= goal + 3, `${kind} ${top}`); }
});

test('a game by the clock ends when the time is up, never even', () => {
  for (const kind of ['one', 'two', 'five', 'five', 'five']) {
    const seed = Math.floor(Math.random() * 1e6), m = make[kind](seeded(seed)); m.lasts(lengthOf('m2', kind === 'five')); let live = 0, was = m.left, zero = 0; const k = play(m, kind, (e) => { if (e[0] === 'time') zero++; if (e[0] === 'over') assert.equal(m.left, 0); });
    assert.equal(m.phase, 'over', `${kind} ${seed}: ${k} ${m.phase} ${m.left}`); assert.notEqual(m.score.F, m.score.D); assert.equal(zero, 1 + m.extra, `${kind} ${seed}`); assert.equal(m.winner, m.score.F > m.score.D ? 'F' : 'D'); assert.ok(k * dt >= 120);
  }
});

test('even at the end: overtime, with the score as it was', () => {
  for (const kind of ['one', 'two', 'five']) {
    const m = make[kind](seeded(5)); m.lasts(lengthOf('m5', kind === 'five')); for (let k = 0; k < 400 && m.phase !== 'play'; k++) step(m, kind, 1); m.events.length = 0; m.score = { F: 8, D: 8 }; m.left = dt / 2; m.shot = null; for (const w of m.ids || ['F', 'D']) m[w].slam = null; if (!m.has) m.has = 'F'; step(m, kind, 1);
    assert.ok(m.events.some((e) => e[0] === 'overtime'), kind); assert.equal(m.extra, 1); assert.equal(m.left, 60); assert.deepEqual(m.score, { F: 8, D: 8 }); play(m, kind); assert.equal(m.phase, 'over'); assert.notEqual(m.score.F, m.score.D);
  }
});

test('a shot in the air at the buzzer counts, one still in the hand does not', () => {
  const m = new Match('normal', seeded(3)); m.lasts(lengthOf('m2')); while (m.phase !== 'play') m.update(dt, STILL); Object.assign(m.score, { F: 4, D: 5 }); Object.assign(m, { has: null, shot: { who: 'F', points: 3, touched: false }, left: dt / 2, clear: null }); Object.assign(m.ball, { u: 0, v: 0, y: 3.9, vu: 0, vv: 0, vy: -1 }); Object.assign(m.D, { u: 7, v: 3 });
  for (let k = 0; k < 400 && m.phase !== 'over'; k++) m.update(dt, STILL); assert.equal(m.score.F, 7); assert.equal(m.winner, 'F');
  const n = new Match('normal', seeded(3)); n.lasts(lengthOf('m2')); while (n.phase !== 'play') n.update(dt, STILL); Object.assign(n.score, { F: 4, D: 5 }); n.has = 'F'; n.charge = 0.5; n.left = dt / 2; n.update(dt, { ...STILL, shoot: true }); assert.equal(n.phase, 'over'); assert.equal(n.winner, 'D');
});
