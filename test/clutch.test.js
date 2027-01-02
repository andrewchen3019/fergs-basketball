// The last seconds of a game by the clock, and fouls on purpose: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/match.js';
import { STILL } from '../src/versus.js';
import { Five, teamOf } from '../src/five.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }, dt = 1 / 60;
// what the team with the ball does with `left` seconds to go and `diff` points ahead
function last(left, diff, n = 24) {
  const o = { n: 0, shots: 0, threes: 0, late: 0, fouls: 0, held: 0 };
  for (let s = 1; s <= n; s++) {
    const m = new Five(seeded(s * 7919), { first: s % 2 ? 'F' : 'D', people: [] }); m.lasts({ goal: 999, secs: 300 }); for (let k = 0; k < 1500 && !(m.phase === 'play' && m.has && k > 360); k++) m.update(dt, {}); if (m.charge || m[m.has].slam) continue;
    const t = teamOf(m.has), r = t === 'F' ? 'D' : 'F'; m.events.length = 0; m.left = left; m.clock = 24; m.score[t] = 20 + diff; m.score[r] = 20; o.n++;
    for (let k = 0, done = false; k < 6000 && !done; k++) { const has = m.has, busy = m.charge || (has && m[has].slam); m.update(dt, {}); for (const e of m.events) { if (done) break; if ((e[0] === 'shoot' || e[0] === 'leap') && teamOf(e[1]) === t) { o.shots++; if (e[0] === 'shoot' && m.shot?.points === 3) o.threes++; if (m.left < 8) o.late++; done = true; } else if (e[0] === 'foul') { if (teamOf(e[1]) === r) o.fouls++; done = true; } else if (e[0] === 'time') { if (has && teamOf(has) === t && !busy) o.held++; done = true; } else if (e[0] === 'steal') done = true; } m.events.length = 0; }
  }
  return o;
}

test('ahead with the time nearly up they do not shoot, and the others foul to stop the clock', () => { const o = last(15, 4); assert.equal(o.shots, 0, JSON.stringify(o)); assert.ok(o.fouls > o.n / 2, JSON.stringify(o)); });
test('even, they wait for the last shot', () => { const o = last(20, 0); assert.ok(o.shots > o.n / 2 && o.late >= o.shots * 0.8, JSON.stringify(o)); });
test('behind, they get a shot off before the buzzer', () => { for (const left of [2.5, 6, 14]) { const o = last(left, -2); assert.ok(o.held <= 1 && o.shots >= o.n * 0.75, `${left}: ${JSON.stringify(o)}`); } });
test('three behind, they shoot threes', () => { const o = last(12, -3); assert.ok(o.threes >= o.shots * 0.85 && o.shots > o.n * 0.7, JSON.stringify(o)); });

test('one on one: Duke Bear dribbles the clock out when he is ahead', () => {
  for (let s = 1; s <= 8; s++) { const m = new Match('normal', seeded(s * 7919)); m.lasts({ goal: 999, secs: 300 }); m.check('D'); while (m.phase !== 'play') m.update(dt, STILL); m.left = 10; Object.assign(m.score, { D: 9, F: 6 }); let shots = 0; for (let k = 0; k < 900 && m.phase !== 'over'; k++) { m.update(dt, { ...STILL, u: m.D.u * 0.85 - m.F.u, v: m.D.v * 0.85 - m.F.v }); shots += m.events.filter((e) => e[0] === 'shoot' || e[0] === 'leap').length; m.events.length = 0; } assert.equal(shots, 0); assert.equal(m.winner, 'D'); }
});

// F beside the one with the ball: how soon is he called for a foul?
const rough = (how, n = 16) => { let fouls = 0; for (let s = 1; s <= n; s++) { const m = new Five(seeded(s * 7919), { first: 'D', people: ['F'] }); for (let k = 0; k < 900 && m.phase !== 'play'; k++) m.update(dt, {}); m.events.length = 0; let f = false; for (let k = 0; k < 60 * 12 && !f; k++) { const h = m.has && teamOf(m.has) === 'D' ? m[m.has] : null, du = h ? h.u - m.F.u : 0, dv = h ? h.v - m.F.v : 0, d = Math.hypot(du, dv) || 1; m.update(dt, { F: h ? { ...STILL, u: du / d, v: dv / d, ...how(k, d) } : STILL }); f = m.events.some((e) => e[0] === 'foul' && e[1] === 'F'); m.events.length = 0; } if (f) fouls++; } return fouls / n; };
test('whoever grabs again and again, or keeps running into people, is called for a foul soon; a reach now and then is called sometimes', () => {
  const grab = rough((k) => ({ steal: k % 10 === 0 })), ram = rough(() => ({ sprint: true })), calm = rough((k, d) => ({ steal: k % 240 === 0 && d < 1.4 }), 40);
  assert.ok(grab > 0.8, `${grab}`); assert.ok(ram > 0.8, `${ram}`); assert.ok(calm > 0.05 && calm < 0.75 && calm < grab - 0.2, `${calm}`);
});

test('a short game has fewer fouls to give, and near the end every foul of both teams gives free throws', () => {
  const at = (secs, left, goal = 999, score = { F: 4, D: 2 }, extra = 0) => Object.assign(new Five(seeded(1)), { secs, left, goal, score, extra }).toGive;
  assert.deepEqual([at(120, 110), at(300, 250), at(600, 500), at(null, null, 11), at(null, null, 21), at(null, null, 31)], [1, 2, 3, 1, 2, 3]);
  assert.deepEqual([at(120, 24), at(300, 60), at(600, 120), at(300, 50, 999, undefined, 1), at(null, null, 21, { F: 17, D: 3 })], [0, 0, 0, 0, 0]); assert.equal(at(300, 61), 2);
  for (const t of ['F', 'D']) { const m = new Five(seeded(2), { people: ['F'] }); m.lasts({ goal: 999, secs: 300 }); m.left = 40; m.phase = 'play'; m.give(t); m.foul(t === 'F' ? 'D' : 'F', t, 'reach'); assert.equal(m.free.left, 2); }
});
