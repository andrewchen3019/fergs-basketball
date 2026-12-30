// The rules, played by two simple bots and by hand: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, WIN, IDEAL, COURT } from '../src/match.js';
import { Versus, STILL } from '../src/versus.js';

const seeded = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const DT = 1 / 60;
const idle = () => ({ F: { ...STILL }, D: { ...STILL } });
const run = (m, inp, secs) => { for (let t = 0; t < secs; t += DT) m.update(DT, inp); };
const started = (rnd) => { const m = new Versus(rnd); run(m, idle(), 1); assert.equal(m.phase, 'play'); m.events.length = 0; return m; };

// goes to the basket or shoots from where it is; without the ball it stays in front, and jumps or reaches now and then
function bot(m, w, rnd) {
  const me = m[w], o = m[w === 'F' ? 'D' : 'F'], r = Math.hypot(me.u, me.v) || 1, i = { ...STILL }, to = (u, v) => { const l = Math.hypot(u - me.u, v - me.v) || 1; i.u = (u - me.u) / l; i.v = (v - me.v) / l; };
  if (m.has === w) {
    if (m.clear) { i.u = me.u / r; i.v = me.v / r; } else if (m.charge) i.shoot = m.charge < me.aim; else {
      to(0, 0); i.steal = rnd() < 0.02; i.post = rnd() < 0.02; i.sprint = rnd() < 0.5;
      if (rnd() < 0.015 || r < 2 || m.clock < 2) { i.shoot = true; me.aim = IDEAL + (rnd() - 0.5) * 0.25; }
    }
  } else if (m.has) { const d = Math.hypot(o.u, o.v) || 1; to(o.u - o.u / d, o.v - o.v / d); i.shoot = m.charge > 0.3 && rnd() < 0.05; i.steal = rnd() < 0.01; } else { const l = m.landing(); to(l.u, l.v); }
  return i;
}
function game(seed, look = () => {}, first = 'F') {
  const rnd = seeded(seed), m = new Versus(rnd); let n = 0; m.check(first);
  for (; m.phase !== 'over' && n < 60 * 60 * 20; n++) { m.update(DT, { F: bot(m, 'F', rnd), D: bot(m, 'D', rnd) }); look(m); m.events.length = 0; }
  assert.equal(m.phase, 'over', 'a game ends'); return m;
}

test('bots finish games, everything stays finite and on the court, and neither side is favoured', () => {
  const wins = { F: 0, D: 0 }, seen = {};
  for (let s = 1; s <= 120; s++) {
    const m = game(s * 7919, (g) => {
      for (const e of g.events) { const k = e[0]; seen[k] = (seen[k] || 0) + 1; if (k === 'score') { const st = `${e[1]}:${e[4]}`; seen[st] = (seen[st] || 0) + 1; } if (['steal', 'block', 'ankles', 'post'].includes(k)) { const q = `${k}:${e.at(-1)}`; seen[q] = (seen[q] || 0) + 1; } }
      for (const p of [g.F, g.D]) { assert.ok([p.u, p.v, p.y, p.face].every(Number.isFinite)); assert.ok(p.u >= COURT.back && p.u <= COURT.front && Math.abs(p.v) <= COURT.side); }
      assert.ok([g.ball.u, g.ball.v, g.ball.y, g.charge].every(Number.isFinite));
    }, s % 2 ? 'F' : 'D'); // the first ball is worth something, so they take turns
    assert.ok(m.score[m.winner] >= WIN); wins[m.winner]++;
  }
  if (process.env.SHOW) console.log(wins, seen);
  assert.ok(Math.abs(wins.F - wins.D) < 36, `F ${wins.F}, D ${wins.D}`);
  for (const k of ['score', 'steal', 'block', 'ankles', 'post', 'catch', 'move']) assert.ok(seen[k], `no ${k} in 120 games`);
});

for (const who of ['F', 'D']) {
  test(`${who}: letting go in the green scores, too early does not count as good`, () => {
    for (const [at, want] of [[IDEAL, 'good'], [0.35, 'early'], [0.95, 'late']]) {
      const m = new Versus(seeded(5)); if (who === 'D') m.check('D'); run(m, idle(), 1); m.events.length = 0; m[who === 'F' ? 'D' : 'F'].v = 5; // nobody near
      const inp = idle(); inp[who].shoot = true; while (m.charge < at) m.update(DT, inp);
      inp[who].shoot = false; m.update(DT, inp);
      assert.deepEqual(m.events.find((e) => e[0] === 'release'), ['release', want, who]);
      const other = who === 'F' ? 'D' : 'F'; run(m, idle(), 1.6);
      if (want === 'good') assert.deepEqual([m.score[who], m.score[other]], [3, 0]);
    }
  });
  test(`${who}: a tap is a pump fake, and at the rim he dunks`, () => {
    const m = new Versus(seeded(5)); if (who === 'D') m.check('D'); run(m, idle(), 1); m.events.length = 0;
    const inp = idle(); inp[who].shoot = true; m.update(DT, inp); m.update(DT, inp); inp[who].shoot = false; m.update(DT, inp);
    assert.ok(m.events.some((e) => e[0] === 'fake' && e[1] === who)); assert.equal(m.has, who);
    m[who].u = 1.6; m[who].v = 0; m[who === 'F' ? 'D' : 'F'].v = 6; m.update(DT, inp); inp[who].shoot = true; m.update(DT, inp); assert.ok(m[who].slam); inp[who].shoot = false; run(m, inp, 1);
    assert.equal(m.score[who], 2);
  });
}

test('over a connection the release counts where the button was let go, not where it arrived', () => {
  const m = started(seeded(5)), inp = idle(); m.D.v = 6;
  inp.F.shoot = true; inp.F.held = 0.02; m.update(DT, inp); const base = m.F.base;
  for (let i = 0; i < 40; i++) { inp.F.held += DT; m.update(DT, inp); }
  inp.F.shoot = false; inp.F.held = base + IDEAL * 0.85; m.update(DT, inp);
  assert.deepEqual(m.events.find((e) => e[0] === 'release'), ['release', 'good', 'F']);
});

test('the state survives being sent', () => { const m = game(77); assert.deepEqual(JSON.parse(JSON.stringify(m.state())).score, m.score); });

test('against the computer the original match still plays to the end', () => {
  for (const level of ['easy', 'normal', 'allstar']) {
    const rnd = seeded(99), m = new Match(level, rnd); let n = 0;
    for (; m.phase !== 'over' && n < 60 * 60 * 20; n++) { m.update(DT, bot(m, 'F', rnd)); m.events.length = 0; }
    assert.equal(m.phase, 'over');
  }
});
