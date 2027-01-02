import test from 'node:test';
import assert from 'node:assert/strict';
import { Five, FiveGhost, IDS, TEAM, LONG, GOAL, SHOT_CLOCK, teamOf, unpack } from '../src/five.js';
import { Buttons, Remote, Feed, pack } from '../src/net.js';
import { Predictor } from '../src/predict.js';
import { Caller } from '../src/caller.js';
import { ROSTER, RATINGS, SQUADS, field, mates, trait } from '../src/roster.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const STILL = { u: 0, v: 0, shoot: false, steal: false, post: false, sprint: false }, dt = 1 / 60;
const free = (m, w, at) => { m.frame(teamOf(w)); m.give(w); m.phase = 'play'; Object.assign(m[w], at, { vu: 0, vv: 0, stun: 0 }); m.from = null; m.frame('F'); };

test('ten bots play whole games: to 21, on the court, with baskets of every kind at both ends', () => {
  const seen = {}, wins = { F: 0, D: 0 };
  for (let g = 0; g < 16; g++) {
    const m = new Five(seeded(g + 1), { first: g % 2 ? 'D' : 'F', people: [] }); let k = 0;
    for (; m.phase !== 'over' && k < 60 * 1500; k++) {
      m.update(dt, {}); assert.equal(m.side, 'F'); assert.ok(m.clock <= SHOT_CLOCK);
      for (const w of IDS) { const p = m[w]; assert.ok(Number.isFinite(p.u + p.v + p.y + p.face) && (p.out ? p.u > -2.1 && p.u < LONG + 2.1 && Math.abs(p.v) < 8.1 : p.u > -1.4 && p.u < LONG + 1.4 && Math.abs(p.v) < 7.5), `${w} ${p.u} ${p.v}`); }
      for (const e of m.events) { seen[e[0]] = (seen[e[0]] || 0) + 1; if (e[0] === 'score') { seen[`${teamOf(e[1])}${e[2]}`] = 1; assert.ok(Math.abs(m.ball.u - (teamOf(e[1]) === 'F' ? 0 : LONG)) < 0.5, 'in the right basket'); } } m.events.length = 0;
    }
    assert.equal(m.phase, 'over'); assert.ok(m.score[m.winner] >= GOAL); wins[m.winner]++;
  }
  for (const k of ['pass', 'caught', 'steal', 'block', 'catch', 'move', 'leap', 'gather', 'inbound', 'foul', 'free', 'crash', 'F1', 'D1', 'F2', 'F3', 'D2', 'D3']) assert.ok(seen[k] > 0, k);
  assert.ok(wins.F > 1 && wins.D > 1, JSON.stringify(wins));
});

test('turning the court round and back changes nothing', () => {
  const m = new Five(seeded(3)); for (let i = 0; i < 900; i++) m.update(dt, {}); const was = pack(m.state()); m.frame('D'); assert.ok(Math.abs(m.F.u - (LONG - was.F.u)) < 0.01); m.frame('F'); assert.deepEqual(pack(m.state()), was);
});

for (const w of ['F', 'D']) {
  const far = w === 'F' ? 1 : -1; // towards the own basket is -u for Fergs
  test(`${w}: passes the way he steers, once for each press`, () => {
    const m = new Five(seeded(5)); free(m, w, { u: 9, v: 0 }); m.frame(w); Object.assign(m[`${w}1`], { u: 6, v: 5 }); Object.assign(m[`${w}2`], { u: 6, v: -5 }); m.frame('F'); m.events.length = 0;
    const inp = { F: STILL, D: STILL, [w]: { ...STILL, v: far, post: true } }; m.update(dt, inp); assert.deepEqual(m.events.find((e) => e[0] === 'pass'), ['pass', w, `${w}1`]); assert.equal(m.has, null);
    for (let i = 0; i < 60 && !m.has; i++) m.update(dt, inp); assert.ok(m.has); assert.equal(m.events.filter((e) => e[0] === 'pass' && e[1] === w).length, 1);
  });
  test(`${w}: scores by himself with the green release, and calls for the ball`, () => {
    let good = 0; for (let s = 1; s <= 40; s++) { const m = new Five(seeded(s * 7919)); free(m, w, { u: 5, v: 0 }); for (const o of TEAM[w === 'F' ? 'D' : 'F']) m[o].stun = 9; m.update(dt, { F: STILL, D: STILL }); const at = m.score[w]; for (let i = 0; i < 200 && m.phase === 'play'; i++) m.update(dt, { F: STILL, D: STILL, [w]: { ...STILL, shoot: i < 32 } }); if (m.score[w] > at) good++; } assert.ok(good >= 22 && good <= 38, `${good} of 40: an open jumper goes in about seven times out of ten`);
    let got = 0; for (let s = 1; s < 7; s++) { const m = new Five(seeded(s)); free(m, `${w}1`, { u: 9, v: 3 }); m.frame(w); Object.assign(m[w], { u: 9, v: -2 }); m.frame('F'); for (let i = 0; i < 120 && m.has !== w; i++) m.update(dt, { F: STILL, D: STILL, [w]: { ...STILL, post: i % 40 < 5 } }); if (m.has === w) got++; } assert.ok(got >= 4, `${got} of 6`);
  });
}

test('a short pass arrives, a long one often does not, and one that nobody catches is still in play', () => {
  const caught = (far) => { let n = 0; for (let s = 1; s <= 60; s++) {
    const m = new Five(seeded(s * 7919), { people: ['F'] }); m.phase = 'play'; m.give('F2'); Object.assign(m.F2, { u: 3 + far, v: 0, vu: 0, vv: 0 }); Object.assign(m.F, { u: 3, v: 0.5, vu: 0, vv: 0 });
    ['F1', 'F3', 'F4'].forEach((w, i) => Object.assign(m[w], { u: 24, v: i * 3 - 5 })); TEAM.D.forEach((w, i) => Object.assign(m[w], { u: Math.min(24, 5 + far + i * 0.8), v: i % 2 ? 4 : -4 }));
    m.throwTo('F2', 'F'); for (let i = 0; i < 700 && !m.has; i++) m.update(dt, { F: STILL }); assert.ok(m.has, 'somebody gets it, if only to throw it in'); if (m.has === 'F') n++;
  } return n / 60; };
  assert.ok(caught(5) > 0.9); assert.ok(caught(18) < 0.4);
});

test('two people on one team: they pass to each other, and the guest runs as the second one', () => {
  const people = ['F', 'F1'], host = new Five(seeded(4), { people, first: 'F' }); for (let i = 0; i < 100; i++) host.update(dt, { F: STILL, F1: STILL });
  Object.assign(host.F, { u: 9, v: 0 }); Object.assign(host.F1, { u: 9, v: 5 }); host.give('F'); host.events.length = 0; host.update(dt, { F: { ...STILL, v: 1, post: true }, F1: STILL }); assert.deepEqual(host.events.find((e) => e[0] === 'pass'), ['pass', 'F', 'F1']);
  const got = unpack(pack(host.state())); for (const w of IDS) assert.ok(Math.abs(got[w].u - host[w].u) < 0.01, w);
  const g = new FiveGhost(got, 'F1'), at = g.F1.v, D = g.D.v; for (let i = 0; i < 20; i++) g.step(dt, { ...STILL, v: -1, held: 0 }); assert.ok(g.F1.v < at - 0.3); assert.equal(g.D.v, D);
});

test('over a connection the guest has the same game, sees his own steps at once, and the messages stay small', () => {
  const host = new Five(seeded(9), { first: 'D' }), guest = new Five(), feed = new Feed(0.045), far = new Remote(), pred = new Predictor(FiveGhost), up = [], down = []; let i = 0, clock = 0, own = 0, was = null, most = 0, size = 0;
  const out = new Buttons({ send: (m) => up.push([i + 5, m]) }), keys = (k) => (k < 150 ? {} : k < 260 ? { v: -1 } : { u: Math.sign(Math.sin(k / 40)), v: Math.sign(Math.cos(k / 60)), post: k % 90 < 5, shoot: k % 170 < 30 });
  for (; i < 1500; i++) {
    const inp = { ...STILL, ...keys(i) }, at = out.send(dt, inp); pred.note(at, dt, { ...inp, held: out.held }); while (up.length && up[0][0] <= i) far.push(up.shift()[1]);
    host.update(dt, { F: { ...STILL, u: Math.sin(i / 90) }, D: far.take(dt) }); clock += dt; if (i % 2 === 0) { const m = pack(host.state()); size = Math.max(size, JSON.stringify(m).length); down.push([i + 5, { at: clock, match: unpack(m), events: [], live: true, ack: far.ack }]); }
    while (down.length && down[0][0] <= i) feed.push(down.shift()[1]); const { at: a } = feed.advance(dt, guest); if (!a) continue; const raw = guest.phase; pred.apply(dt, guest, feed.last);
    if (!own && i >= 150 && Math.abs(guest.D.vv) > 0.05) own = i; if (was && raw === 'play' && i > 200) most = Math.max(most, Math.hypot(guest.D.u - was.u, guest.D.v - was.v)); was = guest.D;
  }
  assert.ok(own - 150 <= 3, `${own - 150} frames`); assert.ok(most < 0.5, `${most} m in one frame`); assert.ok(size < 3400, `${size} characters`); assert.deepEqual(guest.score, feed.last.match.score); for (const w of IDS) assert.ok(Math.hypot(guest[w].u - host[w].u, guest[w].v - host[w].v) < 2.2, w);
});

test('the commentator has words for what happens, and lets the big things interrupt the small ones', () => {
  const lines = [], c = new Caller(); c.caption = (t) => t && lines.push(t); c.on = true; const m = new Five(seeded(2), { people: [] }); c.begin(m); assert.equal(lines.length, 1);
  for (let i = 0; i < 60 * 400 && m.phase !== 'over'; i++) { m.update(dt, {}); c.tick(dt, m); for (const e of m.events) c.event(e, m); m.events.length = 0; }
  assert.ok(lines.length > 40, `${lines.length}`); const named = Object.values(ROSTER).filter((p) => lines.some((l) => l.includes(p.name))).length; assert.ok(named >= 6, `only ${named} of the ten are mentioned`); for (const l of lines) assert.doesNotMatch(l, /undefined|null|NaN|\{|\}/, l); assert.ok(lines.some((l) => / to /.test(l)));
  c.hush(); c.speak('Over to Lily.', 0); assert.equal(c.speak('Rebound', 0), false); assert.equal(c.speak('Dunk!', 7), true);
});

test('the rosters: five a side, one for each position, with numbers of their own and ratings that fit the position', () => {
  field(SQUADS); /* a coach may have changed somebody in the games before */ const list = (t) => mates(t).map((w) => `${ROSTER[w].pos} ${ROSTER[w].no} ${ROSTER[w].name}`);
  assert.deepEqual(list('F'), ['PG 3 Mini Fergs', 'SG 12 Target Bear', 'SF 24 Cinnamon Bear', 'PF 34 Hoppy', 'C 52 Poonda']);
  assert.deepEqual(list('D'), ['PG 2 Lion', 'SG 14 Duke Bear', 'SF 21 Scarf Bear', 'PF 1 Zion Bear', 'C 33 Bunny']);
  for (const t of ['F', 'D']) {
    const best = (k) => mates(t).reduce((a, b) => (ROSTER[b].skills[k] > ROSTER[a].skills[k] ? b : a)); assert.equal(best('speed'), t); assert.equal(best('pass'), t); assert.equal(best('three'), `${t}1`); assert.equal(best('block'), `${t}4`); assert.equal(best('rebound'), `${t}4`);
    for (const w of mates(t)) for (const k in RATINGS) { const x = trait(w, k); assert.ok(x > 0.4 && x < 2, `${w} ${k} ${x}`); }
  }
});

for (const w of ['F1', 'D4']) test(`${w}: a click passes to the teammate, or to the place, once`, () => {
  const t = teamOf(w), mate = `${t}2`, near = `${t}3`;
  const go = (pass) => { const m = new Five(seeded(6), { people: [w] }); free(m, w, { u: 12, v: 0 }); Object.assign(m[mate], { u: 9, v: 5 }); Object.assign(m[near], { u: 14, v: -5 }); m.events.length = 0; m.update(dt, { [w]: { ...STILL, pass } }); for (let i = 0; i < 20; i++) m.update(dt, { [w]: STILL }); return m.events.filter((e) => e[0] === 'pass' && e[1] === w); };
  assert.deepEqual(go({ to: mate, u: 0, v: 0 }), [['pass', w, mate]]);
  assert.deepEqual(go({ to: null, u: 15, v: -3 }), [['pass', w, near]]); // a place: for whoever is nearest to it
  for (const bad of [{ to: w, u: NaN, v: 0 }, { to: t === 'F' ? 'D' : 'F', u: 'x', v: 0 }, { to: 'nobody' }]) assert.deepEqual(go(bad), []);
});

test("a guest's click arrives with the buttons, exactly once, though it lasts a single frame", () => {
  const up = [], out = new Buttons({ send: (m) => up.push(JSON.parse(JSON.stringify(m))) }), far = new Remote(), got = [];
  for (let i = 0; i < 120; i++) { out.send(dt, { ...STILL, pass: i === 30 || i === 70 ? { to: i === 30 ? 'D3' : null, u: 4, v: i / 10 } : null }); if (i % 3 === 0) while (up.length) far.push(up.shift()); const b = far.take(dt); if (b.pass) got.push(b.pass); }
  assert.deepEqual(got, [{ to: 'D3', u: 4, v: 3 }, { to: null, u: 4, v: 7 }]);
});

for (const w of ['F1', 'D2']) test(`${w}: his body follows the way he looks, at the host and in his own prediction, at whichever basket`, () => {
  const near = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.05;
  for (const look of [0.4, -2.8]) for (const has of [w, 'F3']) {
    const host = new Five(seeded(8), { people: ['F', w] }), up = [], out = new Buttons({ send: (m) => up.push(JSON.parse(JSON.stringify(m))) }), far = new Remote(); free(host, has, { u: 12, v: 0 }); host[w].stun = 0;
    const ghost = new FiveGhost(unpack(pack(host.state())), w); assert.equal(host.side, 'F');
    for (let i = 0; i < 45; i++) { const inp = { ...STILL, v: 1, look }; out.send(dt, inp); while (up.length) far.push(up.shift()); host.update(dt, { F: STILL, [w]: far.take(dt) }); ghost.step(dt, { ...inp, held: 0 }); }
    assert.ok(near(ghost[w].face, look), `${ghost[w].face} ${look}`); if (!host[w].slam) assert.ok(near(host[w].face, look), `${host[w].face} ${look}`);
  }
});

test('they look after the ball: few possessions end in a steal or a lost pass, and yet they pass it round', () => {
  let ends = 0, lost = 0, passes = 0;
  for (let g = 1; g <= 20; g++) {
    const m = new Five(seeded(g * 31), { first: g % 2 ? 'D' : 'F', people: [] }); let team = null, shot = false;
    for (let k = 0; m.phase !== 'over' && k < 60 * 1500; k++) {
      m.update(dt, {}); for (const e of m.events) { if (['shoot', 'score', 'block', 'rim'].includes(e[0])) shot = true; if (e[0] === 'pass') passes++; } m.events.length = 0;
      if (m.has && teamOf(m.has) !== team) { if (team) { ends++; if (!shot) lost++; } team = teamOf(m.has); } if (m.has && m.phase === 'play' && !m[m.has].slam) shot = false;
    }
  }
  assert.ok(lost / ends < 0.2, `${lost} of ${ends}`); assert.ok(passes / ends > 1.2, `${passes} passes in ${ends}`);
});

const until = (m, inp, ok, secs = 12) => { for (let i = 0; i < secs * 60 && !ok(); i++) m.update(dt, inp); assert.ok(ok(), `${m.phase} ${m.has}`); };
for (const [w, by] of [['F3', 'D'], ['D3', 'F']]) test(`${w}: after a basket of the others he walks behind the line, throws the ball in with a click, and steps back on the court`, () => {
  const t = teamOf(w), m = new Five(seeded(11), { people: [w] }), inp = { [w]: { ...STILL, u: t === 'F' ? -1 : 1, shoot: true, steal: true } }; free(m, by, { u: by === 'F' ? 3 : LONG - 3, v: 0 }); Object.assign(m[w], { u: by === 'F' ? 2 : LONG - 2, v: 2 });
  for (const o of TEAM[t]) if (o !== w) m[o].u = LONG / 2;
  m.frame(by); m.shot = { who: by, points: 2, touched: true, t: 0 }; m.has = null; Object.assign(m.ball, { u: 0, v: 0.1, y: 2.9, vu: 0, vv: 0, vy: -4 }); m.basket(false); m.frame('F');
  until(m, inp, () => m.phase === 'inbound'); assert.equal(m.has, w); assert.ok(by === 'F' ? m[w].u < -1.9 : m[w].u > LONG + 1.9, `${m[w].u}`); const at = m[w].u, clock = m.clock; assert.equal(clock, SHOT_CLOCK);
  for (let i = 0; i < 60; i++) m.update(dt, inp); assert.equal(m.phase, 'inbound'); assert.equal(m[w].u, at); assert.equal(m.clock, clock); assert.equal(m.charge, 0); // he stays there, cannot shoot, and the shot clock waits
  m.events.length = 0; m.update(dt, { [w]: { ...STILL, pass: { to: t, u: 0, v: 0 } } }); assert.deepEqual(m.events.find((e) => e[0] === 'pass'), ['pass', w, t]); assert.equal(m.phase, 'play');
  until(m, { [w]: STILL }, () => m.has); assert.equal(teamOf(m.has), t); until(m, { [w]: STILL }, () => !m[w].out, 2);
});

test('who does not throw the ball in within five seconds loses it, and out of bounds means a throw-in from there', () => {
  const m = new Five(seeded(12), { people: ['F2'] }); free(m, 'D1', { u: 9, v: 6 }); Object.assign(m.F2, { u: 9, v: 6.8 }); m.lastTouch = 'D'; m.has = null; Object.assign(m.ball, { u: 9, v: 7.8, y: 0.5, vu: 0, vv: 0 }); m.award('F');
  until(m, { F2: STILL }, () => m.phase === 'inbound'); assert.equal(m.has, 'F2'); assert.ok(m.F2.v > 7.62 && Math.abs(m.F2.u - 9) < 0.1); m.events.length = 0; let secs = 0;
  while (m.phase === 'inbound' && secs < 9) { m.update(dt, { F2: STILL }); secs += dt; } assert.ok(Math.abs(secs - 5) < 0.1, `${secs}`); assert.ok(m.events.some((e) => e[0] === 'slow' && e[1] === 'F2')); until(m, { F2: STILL }, () => m.phase === 'inbound'); assert.equal(teamOf(m.has), 'D'); assert.equal(m.F2.duty, false);
});

test('a throw-in at the end of a connection: the guest sees himself where the host has him, and the time that is left', () => {
  const host = new Five(seeded(13), { people: ['F', 'D3'] }), guest = new Five(), feed = new Feed(0.045), pred = new Predictor(FiveGhost, 'D3'); free(host, 'F', { u: 3, v: 0 }); for (const o of TEAM.D) host[o].u = LONG / 2; Object.assign(host.D3, { u: 2, v: 2 }); host.has = null; Object.assign(host.ball, { u: -2, v: 3 }); host.award('D'); let clock = 0, seen = 0, inp = { ...STILL, u: 1 };
  for (let i = 0; i < 60 * 5; i++) { pred.note(clock, dt, { ...inp, held: 0 }); host.update(dt, { F: STILL, D3: inp }); clock += dt; feed.push({ at: clock, match: unpack(pack(host.state())), events: [], live: true, ack: clock }); if (!feed.advance(dt, guest).at) continue; pred.apply(dt, guest, feed.last); if (guest.phase === 'inbound') { seen++; assert.equal(guest.inb.w, 'D3'); assert.ok(guest.inb.t <= 5); if (seen > 30) assert.ok(Math.hypot(guest.D3.u - host.D3.u, guest.D3.v - host.D3.v) < 0.1); } }
  assert.ok(seen > 100, `${seen}`);
});

const alone = (m, ...keep) => { let i = 0; for (const o of IDS) if (!keep.includes(o)) Object.assign(m[o], { u: 23.8 - (i % 3), v: -6 + i++ * 1.4, vu: 0, vv: 0, stun: 99 }); };
for (const w of ['F', 'D2']) test(`${w}: does not get through a wall of defenders, and is slow after running into one`, () => {
  const t = teamOf(w), foes = TEAM[t === 'F' ? 'D' : 'F'].slice(0, 4), dir = t === 'F' ? -1 : 1, run = (wall, sprint, seed = 3) => {
    const m = new Five(seeded(seed), { people: [w] }); free(m, w, { u: 16.75, v: 0 }); alone(m, w); m.team = t; if (wall) foes.forEach((o, i) => Object.assign(m[o], { u: 12.75, v: sprint ? i * 0.74 : (i - 1.5) * 0.74, stun: 99 })); const spots = foes.map((o) => ({ ...m[o] })); let slow = 99;
    for (let i = 0; i < 96 && m.phase === 'play'; i++) { m.update(dt, { [w]: { ...STILL, u: dir, sprint } }); if (i > 40) slow = Math.min(slow, Math.hypot(m[w].vu, m[w].vv)); } return { far: (m[w].u - 12.75) * dir, slow, moved: Math.max(...foes.map((o, i) => Math.hypot(m[o].u - spots[i].u, m[o].v - spots[i].v))), m };
  };
  const open = run(false, false), shut = run(true, false); assert.ok(open.far > 0.8, `${open.far}`); assert.ok(shut.far < -0.2, `he got to ${shut.far}`); assert.ok(shut.slow < 1); assert.ok(shut.moved < 0.6, `they were pushed ${shut.moved} m`); assert.equal(shut.m.events.filter((e) => e[0] === 'foul').length, 0, 'a run is no foul');
let falls = 0; for (let s = 1; s <= 40; s++) { const { m } = run(true, true, s * 7919), f = m.events.find((e) => e[0] === 'foul'); if (f) { falls++; assert.ok(m.events.some((e) => e[0] === 'crash')); assert.equal(f[1], w); assert.equal(f[3], 'charge'); } else assert.ok(!m.events.some((e) => e[0] === 'crash'), 'nobody falls without a whistle'); } if (w === 'F') assert.ok(falls > 6 && falls < 28, `${falls} of 40`); else assert.ok(falls < 28, `${falls} of 40`); // at a full sprint somebody may fall, and then it is his fault; more often he bounces off, and the heavy ones are too slow for it
});

for (const w of ['F1', 'D4']) test(`${w}: fouled in the air he shoots free throws from the line, and after the last one play goes on`, () => {
  const t = teamOf(w), r = t === 'F' ? 'D' : 'F', m = new Five(seeded(21), { people: [w] }); free(m, w, { u: t === 'F' ? 5 : LONG - 5, v: 1 }); m.foul(`${r}3`, w, 'shooting', 2); assert.equal(m.phase, 'foul');
  const said = []; const step = (i) => { m.update(dt, { [w]: i }); said.push(...m.events.splice(0)); };
  for (let n = 1; n <= 2; n++) {
    for (let i = 0; i < 60 * 12 && !(m.phase === 'free' && m.has === w); i++) step({ ...STILL, u: 1, v: 1 }); assert.equal(m.phase, 'free'); const line = t === 'F' ? 4.2 : LONG - 4.2; assert.ok(Math.abs(m[w].u - line) < 0.05 && Math.abs(m[w].v) < 0.05, `${m[w].u} ${m[w].v}`);
    for (const o of IDS) if (o !== w) assert.ok(Math.hypot(m[o].u - m[w].u, m[o].v - m[w].v) > 1.4, o);
    for (let i = 0; i < 20; i++) step({ ...STILL, u: 1 }); assert.ok(Math.abs(m[w].u - line) < 0.05, 'he stays on the line'); for (let i = 0; i < 60 && m.has === w; i++) step({ ...STILL, shoot: i < 32 }); assert.equal(m[w].y, 0);
  }
  for (let i = 0; i < 200 && m.phase !== 'inbound'; i++) step(STILL); assert.equal(m.score[t], 2); assert.deepEqual(said.filter((e) => e[0] === 'score').map((e) => [e[1], e[2]]), [[w, 1], [w, 1]]); assert.equal(teamOf(m.has), r); assert.ok(IDS.every((o) => o === m.has || !m[o].duty)); assert.equal(m.free, null);
});

test('a basket in spite of the foul counts, with one more free throw; a miss gives two', () => {
  for (const good of [true, false]) {
    const m = new Five(seeded(22), { people: ['F'] }); free(m, 'F', { u: 5, v: 0 }); alone(m, 'F'); m.launch('F', 0, good ? 0 : 0.9); m.late = { by: 'D', on: 'F', n: 2, t: 0 }; m.events.length = 0; for (let i = 0; i < 240 && m.phase === 'play'; i++) m.update(dt, { F: STILL });
    assert.equal(m.phase, 'foul'); assert.equal(m.score.F, good ? 2 : 0); assert.equal(m.free.left, good ? 1 : 2);
  }
});

test('they give each other room, keep their eyes on the ball, leave nobody alone with it, and there are some fouls, but not too many', () => {
  let room = 0, n = 0, back = 0, all = 0, open = 0, fouls = 0, shots = 0; const G = 10;
  for (let g = 1; g <= G; g++) {
    const m = new Five(seeded(g * 47), { first: g % 2 ? 'D' : 'F', people: [] });
    for (let k = 0; m.phase !== 'over' && k < 60 * 1500; k++) {
      m.update(dt, {}); for (const e of m.events) if (e[0] === 'foul') { fouls++; if (e[4]) shots++; } m.events.length = 0; if (k % 6 || m.phase !== 'play' || !m.has) continue; const t = teamOf(m.has), h = m[m.has], rim = t === 'F' ? 0 : LONG; if (Math.hypot(h.u - rim, h.v) > 10) continue;
      const T = TEAM[t]; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { room += Math.hypot(m[T[i]].u - m[T[j]].u, m[T[i]].v - m[T[j]].v); n++; }
      let near = 9; for (const d of TEAM[t === 'F' ? 'D' : 'F']) { const p = m[d], a = Math.atan2(h.v - p.v, h.u - p.u) - p.face; if (Math.cos(a) < -0.2) back++; all++; near = Math.min(near, Math.hypot(p.u - h.u, p.v - h.v)); } if (near > 2.6) open++;
    } assert.equal(m.phase, 'over');
  }
  assert.ok(room / n > 6, `${room / n} m`); assert.ok(back / all < 0.01, `${back / all}`); assert.ok(open / all * 5 < 0.05, `${open / all * 5}`); assert.ok(fouls / G > 2 && fouls / G < 10, `${fouls / G} fouls`); assert.ok(shots > 0);
});

for (const w of ['F', 'D1']) test(`${w}: a perfect release from the other end hardly ever goes in, and never while he looks at his own basket`, () => {
  const t = teamOf(w), made = (d, away, frames = 32, N = 40) => {
    let good = 0; for (let s = 1; s <= N; s++) {
      const m = new Five(seeded(s * 7919), { people: [w] }); free(m, w, { u: d, v: 0.5 }); alone(m, w); if (d > 15) for (const o of IDS) if (o !== w) m[o].u = LONG / 2; const look = (t === 'F') !== away ? Math.PI : 0; let e = null, in_ = false;
      for (let i = 0; i < 240 && !in_ && !(i > 70 && (m.has || m.shot?.touched && m.ball.y < 2)); i++) { m.update(dt, { [w]: { ...STILL, look, shoot: i > 2 && i <= 2 + frames } }); for (const x of m.events) { if (x[0] === 'release') e = x; if (x[0] === 'score') in_ = true; } m.events.length = 0; } assert.equal(e[1] === 'away', away); if (in_) good++;
    } return good / N;
  }, few = (most, ...a) => { const k = made(...a); assert.ok(k <= most, `${a}: ${k}`); };
  { const open = made(7, false); assert.ok(open > 0.42 && open < 0.85, `an open three: ${open}`); } few(0.15, 18, false); few(0.1, 23, false); for (const d of [5, 18, 23]) few(0, d, true, 32, 15);
  for (const d of [4.2, 7, 9, 18, 23]) for (const k of [44, 58]) few(0.2, d, false, k, 20); // held too long: no help from the backboard
});

test('the green is much smaller on a free throw than on the same shot in play', () => {
  const m = new Five(seeded(5), { people: ['F'] }); free(m, 'F', { u: 4.2, v: 0 }); alone(m, 'F'); const w = m.window(); m.phase = 'free'; assert.ok(m.window() < w * 0.5 && m.window() >= 0.026);
});
