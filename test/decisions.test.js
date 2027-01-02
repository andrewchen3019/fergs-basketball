// What a possession turns on besides timing: getting open, standing in the way, and having position: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, IDEAL } from '../src/match.js';
import { Versus, STILL } from '../src/versus.js';
import { Five, TEAM, LONG, teamOf, unpack } from '../src/five.js';
import { pack, Buttons, Remote } from '../src/net.js';
import { shotOf, kept } from '../src/shot.js';
import { Habits } from '../src/habits.js';

const seeded = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
const dt = 1 / 60, both = (F = {}, D = {}) => ({ F: { ...STILL, ...F }, D: { ...STILL, ...D } });
const place = (m, F, D) => { m.phase = 'play'; Object.assign(m.F, { vu: 0, vv: 0, stun: 0 }, F); Object.assign(m.D, { vu: 0, vv: 0, stun: 0 }, D); m.events.length = 0; return m; };
// lets go at `at`; -> what the player is told, and whether it went in
function shoot(m, w, at, foe = {}) {
  const inp = (shoot) => { const i = both(); i[w].shoot = shoot; Object.assign(i[w === 'F' ? 'D' : 'F'], foe); return i; };
  m.update(dt, inp(false)); while (m.charge < at && m.has) m.update(dt, inp(true)); m.update(dt, inp(false)); let card = null, good = false;
  for (let i = 0; i < 200 && m.phase === 'play' && (!m.has || i < 3); i++) { m.update(dt, both()); } for (const e of m.events) { if (e[0] === 'shot') card = e[2]; if (e[0] === 'score') good = true; } return { card, good };
}

test('an open catch-and-shoot three is far easier than a contested step-back, in the odds and in the green', () => {
  const s = { r: 7, three: true, able: 1, breath: 1 }, open = shotOf({ ...s, style: 'jump', cover: 0, move: 0, caught: true }), hard = shotOf({ ...s, style: 'step', cover: 0.8, move: 0.5, caught: false });
  assert.ok(open.odds > 1.7 * hard.odds, `${open.odds} ${hard.odds}`); assert.ok(open.green > 1.5 * hard.green); assert.match(open.name, /Catch-and-shoot three/); assert.equal(hard.why, 'cover');
  for (const worse of [{ cover: 0.5 }, { move: 1 }, { breath: 0 }, { r: 11 }, { able: 0.7 }]) { const a = shotOf({ ...s, style: 'jump', cover: 0, move: 0, ...worse }); const b = shotOf({ ...s, style: 'jump', cover: 0, move: 0 }); assert.ok(a.odds < b.odds, JSON.stringify(worse)); }
  assert.equal(kept(0), 1); assert.ok(kept(0.01) < 0.6); assert.equal(kept(0.06), 0);
});

test('how often a shot goes in is what the player is told', () => {
  for (const [D, foe] of [[{ u: 12, v: 6 }, {}], [{ u: 6, v: 0 }, { hands: true }]]) {
    let told = 0, made = 0; const N = 300; for (let g = 1; g <= N; g++) { const r = shoot(place(new Versus(seeded(g * 77)), { u: 7, v: 0 }, D), 'F', IDEAL, foe); told += r.card.odds / 100; made += r.good; if (foe.hands) assert.ok(r.card.cover > 50, `${r.card.cover}`); else assert.equal(r.card.cover, 0); assert.equal(r.card.timing, 'perfect'); }
    assert.ok(Math.abs(told - made) / N < 0.08, `${told / N} ${made / N}`);
  }
});

test('hands up make a shot harder without a jump, and running at him from behind does little', () => {
  const m = place(new Versus(seeded(3)), { u: 6, v: 0 }, { u: 5, v: 0 }); m.has = 'F'; const down = m.cover('F'); m.D.hands = true; const up = m.cover('F'); assert.ok(up > down + 0.2, `${down} ${up}`); m.D.u = 7; assert.ok(m.cover('F') < up / 2);
});

test('holding forward does not get past a defender who is there; a move does more often', () => {
  const far = (move) => { let past = 0; for (let g = 1; g <= 60; g++) { const m = place(new Versus(seeded(g * 31)), { u: 5, v: 0.05 }, { u: 3.6, v: 0 }); m.has = 'F'; const seen = []; let by = false; for (let i = 0; i < 80 && m.phase === 'play'; i++) { seen.push([m.F.u, m.F.v]); const [u, v] = seen[Math.max(0, i - 11)] /* nobody sees at once what the other one does */, d = Math.hypot(u, v) || 1, q = Math.max(0.5, d - 0.9), tu = u / d * q - m.D.u, tv = v / d * q - m.D.v, l = Math.min(1, Math.hypot(tu, tv) * 2) / (Math.hypot(tu, tv) || 1); m.update(dt, both({ u: -1, v: !move || i < 14 ? 0 : i === 14 ? 0.9 : 0.35, sprint: true, steal: move && i === 14 }, { u: tu * l, v: tv * l, post: true })); by ||= Math.hypot(m.F.u, m.F.v) < Math.hypot(m.D.u, m.D.v) - 0.05; /* at any time: later he may have run on past the basket */ } if (by) past++; } return past; };
  const straight = far(false), crossed = far(true); assert.ok(straight < 12, `${straight} of 60`); assert.ok(crossed > straight + 10, `${crossed} after a move, ${straight} without`);
});

test('before a dunk he gathers himself, and with somebody set in the way it is less often a dunk', () => {
  let dunks = 0, open = 0; for (let g = 1; g <= 60; g++) for (const wall of [true, false]) {
    const m = place(new Versus(seeded(g * 13)), { u: 1.9, v: 0 }, wall ? { u: 1.05, v: 0 } : { u: 9, v: 5 }); m.has = 'F'; m.update(dt, both()); m.update(dt, both({ shoot: true })); assert.ok(m.F.slam.t < 0); assert.equal(m.F.y, 0); for (let i = 0; i < 8; i++) m.update(dt, both()); assert.equal(m.F.y, 0, 'still on the floor'); for (let i = 0; i < 10; i++) m.update(dt, both()); const s = m.F.slam && m.F.slam.style !== 'layup'; if (wall) dunks += s; else open += s;
  } assert.ok(open > 40 && dunks > 15 && dunks < 42, `${dunks} over him, ${open} open`);
});

test('a missed steal leaves him beaten for longer than before, less so from a stance', () => {
  const m = place(new Versus(seeded(3)), { u: 6, v: 0 }, { u: 5, v: 0 }); m.whiff('D'); assert.ok(m.D.stun >= 0.5); m.D.stun = 0; m.D.stance = true; m.whiff('D'); assert.ok(m.D.stun < 0.4);
});

test('a rebound goes to whoever has boxed out, and to the bigger one; between equals it is knocked loose', () => {
  const m = place(new Versus(seeded(9)), { u: 2, v: 0 }, { u: 2.7, v: 0 }); m.has = null; m.shot = { who: 'F', points: 2, touched: true, t: 1 }; const won = (n, set) => { let k = 0; for (let i = 0; i < 200; i++) { m.shot = { who: 'F', points: 2, touched: true, t: 1 }; Object.assign(m.ball, { u: 2.35, v: 0, y: 1.3 }); set(); if (m.board(['F', 'D']) === n) k++; } return k; };
  m.tall = () => 1; const plain = won('F', () => {}), boxed = won('F', () => { m.F.box = true; }); assert.ok(boxed > plain + 20 && boxed > 180, `${plain} ${boxed}`);
  m.F.box = false; m.D.u = 2.0; m.D.v = 0.01; m.events.length = 0; won('F', () => {}); assert.ok(m.events.some((e) => e[0] === 'tipped'));
  const f = new Five(seeded(4)); f.shot = { who: 'F', points: 2, touched: true, t: 1 }; let c = 0; for (let i = 0; i < 100; i++) { f.shot = { who: 'F', points: 2, touched: true, t: 1 }; Object.assign(f.F4, { u: 2, v: 0 }); Object.assign(f.D1, { u: 2, v: 0.6 }); Object.assign(f.ball, { u: 2, v: 0.3, y: 1.2 }); if (f.board(['F4', 'D1']) === 'F4') c++; } assert.ok(c > 80, `${c}`);
});

test('up in the air at his own basket with the button held he tips it in or slams it down', () => {
  const said = new Set(); for (let g = 1; g <= 40; g++) { const m = place(new Versus(seeded(g * 5)), { u: 0.9, v: 0, y: 0.8, vy: 0.5 }, { u: 9, v: 5 }); m.has = null; m.shot = { who: 'F', points: 2, touched: true, t: 1 }; Object.assign(m.ball, { u: 0.9, v: 0, y: 2.2, vu: 0, vv: 0, vy: -1 }); m.F.armed = false; for (let i = 0; i < 90 && m.phase === 'play'; i++) m.update(dt, both({ shoot: true })); for (const e of m.events) if (e[0] === 'putback' || (e[0] === 'shot' && e[2].name === 'Tip-in')) said.add(e[0]); } assert.deepEqual([...said].sort(), ['putback', 'shot']);
});

test('five on five: a call brings somebody to set a screen, and he comes', () => {
  for (const w of ['F', 'D']) { const m = new Five(seeded(6), { people: [w], first: teamOf(w) }), t = teamOf(w), x = (u) => (t === 'F' ? u : LONG - u); m.phase = 'play'; m.give(w); m.team = t; Object.assign(m[w], { u: x(8), v: 0, stun: 0 }); let set = null; m.update(dt, { [w]: { ...STILL } }); m.update(dt, { [w]: { ...STILL, hands: true } }); const e = m.events.find((q) => q[0] === 'screen'); assert.ok(e, 'no screen'); assert.equal(e[2], w); assert.notEqual(m[w].hands, true);
    for (let i = 0; i < 60 * 4 && !set; i++) { m.update(dt, { [w]: { ...STILL } }); if (m.play.set) set = Math.hypot(m[e[1]].u - m[m.as(t, () => m.foe(w))].u, m[e[1]].v - m[m.as(t, () => m.foe(w))].v); } assert.ok(set !== null && set < 1.8, `${set}`); }
});

test('C is a stance while the others have the ball, and asks for it while his own team has it', () => {
  const m = new Five(seeded(7), { people: ['F2'] }); m.phase = 'play'; m.give('D'); m.update(dt, { F2: { ...STILL, post: true } }); assert.equal(m.F2.stance, true); assert.equal(m.call, null); m.give('F'); m.update(dt, { F2: { ...STILL, post: true } }); assert.equal(m.F2.stance, false); assert.equal(m.call, null, 'still held from before'); m.update(dt, { F2: STILL }); m.update(dt, { F2: { ...STILL, post: true } }); assert.equal(m.call?.w, 'F2');
});

test('habits: they count for more on the harder levels and fade away', () => {
  const h = new Habits(1); for (let i = 0; i < 6; i++) h.shot('F', 'three'); assert.ok(h.get('F', 'three') > 0.8); assert.ok(h.get('F', 'three', 0, 0.4) < 0.4); for (let i = 0; i < 4; i++) h.shot('F', 'paint'); assert.ok(h.get('F', 'three') < 0.3 && h.get('F', 'paint') > 0.7); h.did('F', 'fake', 10); h.did('F', 'fake', 12); assert.ok(h.get('F', 'fake', 12) > 0.5); assert.ok(h.get('F', 'fake', 200) < 0.05);
  const gap = (three) => { const m = new Match('normal', seeded(5)); m.phase = 'play'; Object.assign(m.F, { u: 7.4, v: 0 }); if (three) for (let i = 0; i < 6; i++) m.habits.shot('F', 'three'); for (let i = 0; i < 90; i++) { m.clock = 14; m.level.poke = 0; m.update(dt, STILL); } return m.apart(); }; assert.ok(gap(true) < gap(false) - 0.15, `${gap(true)} ${gap(false)}`);
});

test('the new button and what the guest has to know arrive', () => {
  const far = new Remote(), out = new Buttons({ send: (m) => far.push(JSON.parse(JSON.stringify(m))) }); out.send(dt, { ...STILL, hands: true }); assert.equal(far.take(dt).hands, true); out.send(dt, { ...STILL }); assert.equal(far.take(dt).hands, false);
  const m = new Five(seeded(8), { people: ['F', 'D3'] }); m.phase = 'play'; m.give('F'); m.match(0); m.D1.stance = m.D2.hands = true; m.F4.box = true; const s = unpack(pack(m.state())); assert.equal(s.D1.stance, true); assert.equal(s.D2.hands, true); assert.equal(s.F4.box, true); assert.equal(s.D.hands, false); assert.ok(TEAM.F.includes(s.man.D3)); assert.equal(s.man.F, null);
});

test('a person dunks from farther out than the computer, and keeps his hook shot', () => {
  const at = (u, p = {}) => { const m = place(new Versus(seeded(4)), { u, v: 0, ...p }, { u: 9, v: 5 }); m.has = 'F'; m.update(dt, both()); m.update(dt, both({ shoot: true, u: p.run ? -1 : 0, post: !!p.post })); return !!m.F.slam; };
  assert.ok(at(2.6)); assert.ok(!at(3.5)); assert.ok(at(3.5, { vu: -3.4, run: true })); assert.ok(!at(2.6, { post: true }));
  const bot = new Versus(seeded(4)); bot.eager = () => false; assert.ok(!bot.nearRim('F', 2.6, 0, true)); assert.ok(bot.nearRim('F', 2, 0, true));
});
