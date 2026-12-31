// Room to shoot, learning to defend, and how much easier Easy is: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, IDEAL } from '../src/match.js';
import { Versus, STILL } from '../src/versus.js';
import { Five, LONG } from '../src/five.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }, dt = 1 / 60;
const put = (m, F, D, has = 'F') => { m.phase = 'play'; m.has = has; Object.assign(m.F, { vu: 0, vv: 0, stun: 0, armed: true }, F); Object.assign(m.D, { vu: 0, vv: 0, stun: 0, armed: true }, D); m.events.length = 0; return m; };

test('who bites on a crossover slides the wrong way, and the other one has room', () => {
  let bit = 0; for (let g = 1; g <= 60; g++) {
    const m = put(new Versus(seeded(g * 31)), { u: 7, v: 0 }, { u: 5.8, v: 0 }); m.update(dt, { F: { ...STILL, u: -0.4, v: 0.9, steal: true }, D: STILL }); if (!m.events.some((e) => e[0] === 'shook') || m.D.down > 0) continue; bit++;
    for (let i = 0; i < 16; i++) m.update(dt, { F: { ...STILL, u: -0.4, v: 0.9 }, D: { ...STILL, v: 1 } }); assert.ok(m.F.v > 0.4 && m.D.v < -0.15, `${m.F.v} ${m.D.v}`); assert.ok(m.cover('F') < 0.55, `${m.cover('F')}`);
  } assert.ok(bit > 15 && bit < 55, `${bit}`);
});

test('a defender hears how well he guarded a shot', () => {
  const told = (D, more = {}) => { const m = put(new Match('normal', seeded(4)), { ...D, ...more }, { u: 7, v: 0 }, 'D'); m.launch('D', 0, 0); return m.events.find((e) => e[0] === 'contest'); };
  assert.equal(told({ u: 6.1, v: 0 }, { hands: true })[3], 'excellent'); assert.equal(told({ u: 5.1, v: 0 })[3], 'late'); assert.equal(told({ u: 1, v: 5 })[3], 'open'); assert.equal(told({ u: 6.1, v: 0 })[1], 'F');
  const m = put(new Match('normal', seeded(4)), { u: 4, v: 0 }, { u: 3, v: 0 }, 'D'); m.launch('D', 0, 0); assert.equal(m.events.find((e) => e[0] === 'contest')[3], 'lane');
  const f = new Five(seeded(4), { people: ['F'], first: 'D' }); f.phase = 'play'; f.give('D3'); for (let i = 0; i < 2000; i++) f.update(dt, { F: STILL }); assert.ok(f.events.filter((e) => e[0] === 'contest').every((e) => e[1] === 'F'), 'only people are told');
});

test('the same shot is easier on Easy, and a little harder on Hard', () => {
  const odds = (level) => { const m = put(new Match(level, seeded(1)), { u: 7, v: 0 }, { u: 12, v: 6 }); return m.shotNow('F', 'jump').odds; }; assert.ok(odds('easy') > odds('normal') * 1.15 && odds('normal') > odds('hard') && odds('hard') > odds('normal') * 0.9);
  const five = (skill) => { const m = new Five(seeded(1), { people: ['F1'], skill: { D: skill } }); m.phase = 'play'; m.give('F1'); for (const w of m.ids) Object.assign(m[w], { u: 20, v: 5 }); Object.assign(m.F1, { u: 7, v: 0 }); return m.shotNow('F1', 'jump').odds; }; assert.ok(five('easy') > five('normal') && five('normal') >= five('hard'));
});

test('the ball comes up from the waist for a shot, without a jump', () => {
  const m = put(new Match('normal', seeded(2)), { u: 7, v: 0 }, { u: 12, v: 6 }); let was = null, top = 0, max = 0; for (let i = 0; i < 60 && m.has === 'F'; i++) { m.update(dt, { ...STILL, shoot: i > 3 && m.charge < IDEAL }); if (m.has !== 'F') break; if (was !== null && i > 4) max = Math.max(max, Math.abs(m.ball.y - was)); was = m.ball.y; top = Math.max(top, was - m.F.y); } assert.ok(top > 1.05, `${top}`); assert.ok(max < 0.2, `${max}`);
});

test('a screen that was asked for is announced when it stands', () => {
  let n = 0; for (let g = 1; g <= 10; g++) { const m = new Five(seeded(g * 6), { people: ['F'] }); m.phase = 'play'; m.give('F'); Object.assign(m.F, { u: 8, v: 0 }); for (let i = 0; i < 240; i++) { m.update(dt, { F: { ...STILL, hands: i === 2 } }); if (m.has !== 'F') break; } if (m.events.some((e) => e[0] === 'ready' && e[2] === 'F')) n++; } assert.ok(n >= 6, `${n} of 10`); assert.ok(LONG > 0);
});
