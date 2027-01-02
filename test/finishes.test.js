// Finishing at the rim, changes of pace, combos, and what one can tell the others to do in five on five: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/match.js';
import { Versus, STILL } from '../src/versus.js';
import { Five, teamOf, unpack } from '../src/five.js';
import { pack, Buttons, Remote } from '../src/net.js';
import { shotOf } from '../src/shot.js';
import { LONG } from '../src/floor.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const dt = 1 / 60, both = (F = {}, D = {}) => ({ F: { ...STILL, ...F }, D: { ...STILL, ...D } });
const place = (m, F, D) => { m.phase = 'play'; m.has = 'F'; Object.assign(m.F, { vu: 0, vv: 0, stun: 0, armed: true }, F); Object.assign(m.D, { vu: 0, vv: 0, stun: 0 }, D); m.events.length = 0; return m; };

test('a perfect release of a three: how likely it is to go in, by how closely he is guarded', () => {
  const at = (cover, r = 7, able = 1) => shotOf({ r, three: true, style: 'jump', cover, move: 0, breath: 1, caught: false, able }).odds * 100;
  for (const [cover, lo, hi] of [[0, 62, 74], [0.2, 54, 66], [0.66, 36, 48], [0.97, 22, 33]]) { const k = at(cover); assert.ok(k >= lo && k <= hi, `${cover}: ${k}`); }
  assert.ok(at(0, 7, 1.3) <= 74.01); assert.ok(at(0, 12.2) < 5); for (let c = 0; c < 1; c += 0.05) assert.ok(at(c) > at(c + 0.05) || at(c) <= 2);
});

test('advice fits the shot: none for a good one, and "heavily guarded" only when he is', () => {
  for (let cover = 0; cover <= 1; cover += 0.05) for (const r of [1.5, 5, 7, 8.53, 11]) for (const move of [0, 1]) for (const breath of [0, 1]) {
    const s = shotOf({ r, three: r > 6.75, style: 'jump', cover, move, breath, caught: false, able: 1 }); if (s.odds >= 0.6) assert.equal(s.why, null); if (s.why === 'cover') assert.ok(cover >= 0.5); if (s.why === 'near') assert.ok(cover > 0.1 && cover < 0.5);
  }
  assert.equal(shotOf({ r: 8.53, three: true, style: 'jump', cover: 0.19, move: 0, breath: 1, caught: false, able: 1 }).why, null);
});

test('what is called out and what the report says about the release are the same', () => {
  for (const at of [0.5, 0.56, 0.59, 0.62, 0.66, 0.68, 0.72, 0.8]) {
    const m = place(new Versus(seeded(5)), { u: 6, v: 0 }, { u: 14, v: 5 }); while (m.has && m.charge < at) m.update(dt, both({ shoot: true })); m.update(dt, both()); const r = m.events.find((e) => e[0] === 'release'), c = m.events.find((e) => e[0] === 'shot')[2];
    assert.equal(r[1] === 'good' ? 'perfect' : `${r[3] ? 'slightly' : 'too'} ${r[1]}`, c.timing);
  }
});

// goes up for a layup and holds the stick at `after` in the air; -> [the kind of finish, where he was when he let go, did it go in]
function layup(g, F, D, stick, after = stick) {
  const m = place(new Versus(seeded(g * 17)), F, D); m.update(dt, both({ ...stick, sprint: true })); m.update(dt, both({ ...stick, shoot: true })); const s = m.F.slam; if (!s) return [null]; let last = null;
  for (let i = 0; i < 90 && m.F.slam; i++) { last = { u: m.F.u, v: m.F.v, y: m.F.y }; m.update(dt, both(after)); } const shot = m.shot?.style; for (let i = 0; i < 90 && m.phase === 'play' && !m.has; i++) m.update(dt, both()); return [s.how || s.style, last, m.phase === 'scored', shot];
}
test('the stick in the air decides on which side of the rim he lays it up', () => {
  const [a, l] = layup(1, { u: 1.9, v: 0 }, { u: 9, v: 5 }, { u: 0, v: 1 }), [b, r] = layup(1, { u: 1.9, v: 0 }, { u: 9, v: 5 }, { u: 0, v: 1 }, { u: 0, v: -1 }); assert.equal(a, 'layup'); assert.equal(b, 'layup'); assert.ok(l.v > 0.25 && r.v < 0.1, `${l.v} ${r.v}`);
});
test('a reverse from the end line comes out on the other side of the rim, and goes in', () => {
  let in_ = 0; for (let g = 1; g <= 40; g++) { const [how, at, good, style] = layup(g, { u: 0.5, v: 1.9 }, { u: 9, v: 5 }, { u: 0, v: -1 }); assert.equal(how, 'reverse'); assert.equal(style, 'reverse'); assert.ok(at.v < -0.4, `${at.v}`); assert.ok(at.u > -0.2); in_ += good; } assert.ok(in_ > 30, `${in_} of 40`);
});
test('a euro step goes round somebody who stands in the way', () => {
  let by = 0, n = 0; for (let g = 1; g <= 40; g++) { const m = place(new Versus(seeded(g * 17)), { u: 2.0, v: 0, vu: -4, vv: 0 }, { u: 1.0, v: 0 }); m.update(dt, both({ u: -0.75, v: 0.6, shoot: true })); if (m.F.slam?.how !== 'euro') continue; n++; let low = 0; for (let i = 0; i < 90 && m.F.slam; i++) { m.update(dt, both({ u: -0.75, v: 0.6 })); low = Math.min(low, m.F.v); } assert.ok(low < 0, 'the first step goes the other way'); if (m.F.v > 0.25) by++; } assert.ok(n > 35, `${n}`); assert.ok(by > n * 0.8, `${by} of ${n}`);
});

test('from a walk to a sprint leaves a defender a step behind, unless he is down in his stance', () => {
  const fooled = (post) => { let k = 0; for (let g = 1; g <= 80; g++) { const m = place(new Versus(seeded(g * 23)), { u: 7, v: 0 }, { u: 5.2, v: 0 }); for (let i = 0; i < 40; i++) m.update(dt, both({}, { post })); for (let i = 0; i < 12; i++) m.update(dt, both({ u: -1, sprint: true }, { post })); if (m.events.some((e) => e[0] === 'pace')) k++; } return k; };
  const up = fooled(false), low = fooled(true); assert.ok(up > 30 && low < up * 0.6, `${up} ${low}`);
});
test('two different moves in a row are a combo, the same one twice is not', () => {
  const m = place(new Match('normal', seeded(3)), { u: 8, v: 0 }, { u: 12, v: 5 }); const seen = []; for (let i = 0; i < 90; i++) { m.D.stun = 1; m.update(dt, { ...STILL, steal: i % 3 === 0 }); for (const e of m.events) if (e[0] === 'move') seen.push(e); m.events.length = 0; } assert.ok(seen.length >= 3); assert.equal(seen[0][3], 1); assert.equal(seen[1][3], 2); assert.ok(seen.every((e) => e[3] <= 3)); assert.equal(m.chain({ lastAt: m.time, lastMove: 'cross', combo: 1 }, 'cross'), 1);
});
test('guards are off sooner than centers, and stop sooner', () => {
  const run = (w) => { const m = new Five(seeded(3), { people: [w], first: 'D' }); m.phase = 'play'; m.give('D4'); for (const o of m.ids) if (o !== w) Object.assign(m[o], { u: 20, v: 6 }); Object.assign(m[w], { u: 8, v: -3, vu: 0, vv: 0 }); for (let i = 0; i < 8; i++) m.update(dt, { [w]: { ...STILL, u: 1 } }); return m[w].vu; }; assert.ok(run('F') > run('F4') * 1.3, `${run('F')} ${run('F4')}`);
});

test('five on five: the screen comes on the side he asks for', () => {
  for (const v of [-1, 1]) { const m = new Five(seeded(6), { people: ['F'] }); m.phase = 'play'; m.give('F'); Object.assign(m.F, { u: 8, v: 0 }); m.update(dt, { F: STILL }); m.update(dt, { F: { ...STILL, v: v * 0.6, hands: true } }); const e = m.events.find((q) => q[0] === 'screen'); assert.equal(e[3], -v); }
});
test('five on five: a teammate cuts to the basket when he is sent, for either team', () => {
  for (const w of ['F', 'D']) { const to = `${w}1`, t = teamOf(w), rim = t === 'F' ? 0 : LONG, m = new Five(seeded(6), { people: [w], first: t }); m.phase = 'play'; m.give(w); m.team = t; Object.assign(m[w], { u: Math.abs(rim - 8), v: 0 }); Object.assign(m[to], { u: Math.abs(rim - 6), v: 5 }); m.update(dt, { [w]: STILL }); m.update(dt, { [w]: { ...STILL, cue: { to } } }); assert.deepEqual(m.events.find((e) => e[0] === 'cut'), ['cut', to, w]); let d = 9; for (let i = 0; i < 180; i++) { m.update(dt, { [w]: STILL }); d = Math.min(d, Math.hypot(m[to].u - rim, m[to].v)); } assert.ok(d < 2.5, `${d}`); }
});
test('five on five: he takes the man with the ball, and his teammate takes his', () => {
  const m = new Five(seeded(6), { people: ['F2'], first: 'D' }); m.phase = 'play'; m.give('D'); m.match(0); const was = m.men.F2, on = Object.keys(m.men).find((x) => m.men[x] === 'D'); assert.notEqual(was, 'D'); Object.assign(m.F2, { u: m.D.u + 2, v: m.D.v }); m.update(dt, { F2: { ...STILL, cue: { to: null } } }); assert.equal(m.men.F2, 'D'); assert.equal(m.men[on], was); assert.equal(new Set(Object.values(m.men)).size, 5); assert.ok(m.events.some((e) => e[0] === 'switch')); assert.equal(m.manOf('F2'), 'D');
});
test('the new button and the new finishes get to the other end', () => {
  const far = new Remote(), out = new Buttons({ send: (m) => far.push(JSON.parse(JSON.stringify(m))) }); out.send(dt, { ...STILL, cue: { to: 'D1' } }); assert.deepEqual(far.take(dt).cue, { to: 'D1' }); out.send(dt, STILL); assert.equal(far.take(dt).cue, null);
  const m = new Five(seeded(8), { people: ['F', 'D3'] }); m.phase = 'play'; m.F1.slam = { style: 'layup', how: 'euro', t: -0.2, side: 1, u: 1, v: 0 }; assert.equal(unpack(pack(m.state())).F1.slam.how, 'euro');
});
