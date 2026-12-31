import test from 'node:test';
import assert from 'node:assert/strict';
import { Five, IDS, LONG, teamOf } from '../src/five.js';
import { Versus } from '../src/versus.js';
import { BALL_R } from '../src/match.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const STILL = { u: 0, v: 0, shoot: false, steal: false, post: false, sprint: false }, dt = 1 / 60, TOUCH = BALL_R + 0.071;

test('no steal and no block without a hand on the ball, and the arm has been on its way for all to see', () => {
  const seen = { steal: 0, block: 0 };
  for (let g = 1; g <= 8; g++) {
    const m = new Five(seeded(g * 131), { first: g % 2 ? 'D' : 'F', people: [] }), meets = m.meets; let met = [];
    m.meets = function (w, s) { const b = this.ball, a = this.shoulder(w); met.push([w, s.kind, Math.hypot(b.u - s.u, b.v - s.v, b.y - s.y), s.t, Math.hypot(s.u - a.u, s.v - a.v, s.y - a.y)]); meets.call(this, w, s); };
    for (let k = 0; m.phase !== 'over' && k < 60 * 1500; k++) {
      met = []; m.update(dt, {});
      for (const [what, w] of m.events) if (what === 'steal' || what === 'block') {
        const x = met.find((x) => x[0] === w); if (!x && what === 'steal' && !met.length) continue; // picked up a pass that came right to him: `take`
        assert.ok(x, `${what} by ${w} without a hand`); assert.ok(x[2] < TOUCH, `${x[2]} m off`); assert.ok(x[3] >= 0.07); assert.ok(x[4] < 1.15, `an arm of ${x[4]} m`); seen[what]++;
      }
      m.events.length = 0;
    }
  }
  assert.ok(seen.steal > 5 && seen.block > 4, JSON.stringify(seen));
});

test('two people: a steal comes only once the hand is there, and a hand that misses gets nothing', () => {
  let got = 0, none = 0;
  for (let s = 1; s <= 60; s++) {
    const m = new Versus(seeded(s * 977)); for (let i = 0; i < 200 && m.phase !== 'play'; i++) m.update(dt, { F: STILL, D: STILL }); m.has = 'F'; m.phase = 'play'; Object.assign(m.F, { u: 6, v: 0, vu: 0, vv: 0, stun: 0 }); Object.assign(m.D, { u: 5, v: 0, vu: 0, vv: 0, stun: 0, stealT: 0 }); m.from = null; m.events.length = 0;
    let at = null; for (let i = 0; i < 40 && at === null; i++) { m.update(dt, { F: STILL, D: { ...STILL, steal: i === 0 } }); if (i === 0) assert.ok(m.D.swipe, 'a hand goes out'); if (m.events.some((e) => e[0] === 'steal')) at = i; }
    if (at === null) { none++; assert.equal(m.has, 'F'); } else { got++; assert.ok(at >= 6, `after ${at} frames`); }
  }
  assert.ok(got > 5 && none > 5, `${got} ${none}`);
});

test('the big ones do not foul more than the others when somebody plays rough with them', () => {
  const fouls = (w) => {
    let n = 0; for (let g = 1; g <= 3; g++) {
      const m = new Five(seeded(g * 7919), { first: g % 2 ? 'D' : 'F', people: [w] });
      for (let k = 0; m.phase !== 'over' && k < 60 * 300; k++) { const p = m[w], h = m.has ? m[m.has] : m.ball, def = m.has && teamOf(m.has) !== teamOf(w), mine = m.has === w, du = mine ? -p.u : h.u - p.u, dv = mine ? -p.v : h.v - p.v, l = Math.hypot(du, dv) || 1; m.update(dt, { [w]: { ...STILL, u: du / l, v: dv / l, sprint: k % 240 < 130, steal: def && k % 45 === 0 && l < 1.6, pass: mine && k % 60 === 0 } }); for (const e of m.events) if (e[0] === 'foul' && e[1] === w) n++; m.events.length = 0; }
    } return n / 3;
  }, small = (fouls('F1') + fouls('D')) / 2; for (const w of ['F4', 'D4']) { const n = fouls(w); assert.ok(n <= small + 1, `${w}: ${n}, the others: ${small}`); }
});
