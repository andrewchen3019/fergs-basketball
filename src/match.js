// The rules of the one-on-one at Cameron Indoor (see hoops.js), without any drawing. Duke Bear is played by the computer
// here; versus.js puts a second player in his place (`versus` marks what is different then). The basket is the origin of the
// half court: `u` runs out from under the rim towards the middle line, `v` across, `y` up, all in metres.
// 'F' is Fergs, 'D' is Duke Bear. First to WIN, a basket from behind the arc counts 3, and whoever is scored on has the ball next.
// After a steal or a rebound play goes on; the new owner first has to take the ball back past the arc.
import { shotOf, kept, feet, near } from './shot.js';
import { Habits } from './habits.js';

export const RIM_Y = 3.05, RIM_R = 0.2286, BALL_R = 0.12, ARC = 6.75, WIN = 11, CLOCK = 14, IDEAL = 0.62;
export const DASH = 1.3, TIRE = 2.2, REST = 4.5; // Fergs' sprint: how much faster, seconds until he is out of breath, and until he has it all back
const CHASE = 4; // Duke Bear's speed after a loose ball
// How good Duke Bear is:
// finishing: `rim`: his aim close in, `rimCalm`: how much Fergs in his face spoils it, `reject`: Fergs' chance to block him in the air, `fumble`: how often he loses the ball on a dunk
// mid-range: `mid`, `midCalm`, and `fade`: how often he fades away from Fergs. Threes: `deep`, `deepCalm`, and `range`: metres behind the arc he shoots from
// handling: `grip`: Fergs' chance to steal the ball; `dribble`: speed of his moves, `every`: seconds between them, `combo`: chance of another one straight away
// strength: `push`: how fast Fergs backs him down; `bull`: his speed against Fergs' body, `shove`: how much of it Fergs gives way, `post`: how often he backs Fergs down; `read`, `guess`: seconds and metres he is off on a rebound, `reach` how far he gets to it
// on the ball: `green`: how wide Fergs' green part is; `gap`: room he leaves; `lag`: seconds behind Fergs' moves; `bite`: how easily he falls for fakes and moves
// steals: `poke`: tries per second, `strip`: how many work. Blocks: `block`: chance, `late`: seconds his jump can be late, `long`: his reach
// speed: `legs`, and `quick`: his first step, and how soon he is back on his feet. Stamina: `tires`: points all the other ratings lose per minute of play
export const LEVELS = {
  worst: { name: 'Worst ever', reject: 1, fumble: 1, rim: 0, mid: 0, deep: 0, rimCalm: 1.5, midCalm: 1.5, deepCalm: 1.5, fade: 0, range: 0, grip: 1, dribble: 3, every: 99, combo: 0, push: 4.5, bull: 0.3, shove: 0.3, post: 0, read: 2.5, guess: 4, reach: 0.35, green: 2.6, gap: 4, lag: 1.5, bite: 4, poke: 0.5, strip: 0, block: 0, late: 1, long: 1.1, legs: 0.3, quick: 4, tires: 40 },
  easy: { name: 'Easy', reject: 0.72, fumble: 0, rim: 0.7, mid: 0.7, deep: 0.7, rimCalm: 1.2, midCalm: 1.2, deepCalm: 1.2, fade: 0.06, range: 0, grip: 0.62, dribble: 4.1, every: 7, combo: 0, push: 2.7, bull: 0.58, shove: 0.55, post: 0.06, read: 0.4, guess: 1.3, reach: 0.85, green: 1.45, gap: 2, lag: 0.34, bite: 1.4, poke: 0.14, strip: 0.2, block: 0.18, late: 0.36, long: 1.4, legs: 0.8, quick: 7.5, tires: 11 },
  normal: { name: 'Normal', reject: 0.58, fumble: 0, rim: 1, mid: 1, deep: 1, rimCalm: 1, midCalm: 1, deepCalm: 1, fade: 0.12, range: 0.2, grip: 0.42, dribble: 5, every: 3, combo: 0.1, push: 2.1, bull: 0.72, shove: 0.7, post: 0.14, read: 0.12, guess: 0.7, reach: 0.85, green: 1, gap: 1.35, lag: 0.15, bite: 0.95, poke: 0.5, strip: 0.4, block: 0.5, late: 0.26, long: 1.5, legs: 1, quick: 11, tires: 7 },
  hard: { name: 'Hard', reject: 0.48, fumble: 0, rim: 1.14, mid: 1.14, deep: 1.14, rimCalm: 1, midCalm: 1, deepCalm: 1, fade: 0.2, range: 0.5, grip: 0.33, dribble: 5.6, every: 2, combo: 0.25, push: 1.7, bull: 0.78, shove: 0.74, post: 0.2, read: 0.07, guess: 0.45, reach: 0.85, green: 0.8, gap: 1.15, lag: 0.08, bite: 0.75, poke: 0.75, strip: 0.54, block: 0.62, late: 0.22, long: 1.53, legs: 1.07, quick: 12, tires: 5 },
  allstar: { name: 'All-Star', reject: 0.4, fumble: 0, rim: 1.27, mid: 1.27, deep: 1.27, rimCalm: 1, midCalm: 1, deepCalm: 1, fade: 0.3, range: 1, grip: 0.25, dribble: 6.2, every: 1.3, combo: 0.4, push: 1.35, bull: 0.85, shove: 0.8, post: 0.28, read: 0.04, guess: 0.25, reach: 0.85, green: 0.62, gap: 1.05, lag: 0.05, bite: 0.5, poke: 1, strip: 0.66, block: 0.74, late: 0.18, long: 1.57, legs: 1.14, quick: 13.5, tires: 3 },
  best: { name: 'Best ever', reject: 0, fumble: 0, rim: 1.78, mid: 1.78, deep: 1.78, rimCalm: 0, midCalm: 0, deepCalm: 0, fade: 0.5, range: 2.2, grip: 0.03, dribble: 8, every: 0.4, combo: 0.8, push: 0.3, bull: 1.15, shove: 0.97, post: 0.5, read: 0, guess: 0, reach: 1.3, green: 0.3, gap: 0.9, lag: 0.01, bite: 0, poke: 3, strip: 1, block: 1, late: 0.08, long: 1.8, legs: 1.4, quick: 20, tires: 0 },
};
// Each of his skills is rated 0 to 100 and sets these numbers; the levels are the marks at 0, 30, 50, 70, 90 and 100
export const SKILLS = {
  finishing: { group: 'Scoring', name: 'Finishing', sets: ['rim', 'rimCalm', 'reject', 'fumble'] },
  mid: { group: 'Scoring', name: 'Mid-range', sets: ['mid', 'midCalm', 'fade'] },
  three: { group: 'Scoring', name: 'Three-point', sets: ['deep', 'deepCalm', 'range'] },
  handling: { group: 'Creation', name: 'Ball handling', sets: ['grip', 'dribble', 'every', 'combo'] },
  strength: { group: 'Creation', name: 'Strength', sets: ['push', 'bull', 'shove', 'post', 'read', 'guess', 'reach'] },
  onball: { group: 'Defense', name: 'On-ball defense', sets: ['green', 'gap', 'lag', 'bite'] },
  steal: { group: 'Defense', name: 'Steal', sets: ['poke', 'strip'] },
  block: { group: 'Defense', name: 'Block', sets: ['block', 'late', 'long'] },
  speed: { group: 'Physical', name: 'Speed', sets: ['legs', 'quick'] },
  stamina: { group: 'Physical', name: 'Stamina', sets: ['tires'] },
};
export const MARK = { worst: 0, easy: 30, normal: 50, hard: 70, allstar: 90, best: 100 };
const SPENT = 60; // the most points he can lose by getting tired
export const rated = (n) => Object.fromEntries(Object.keys(SKILLS).map((k) => [k, n]));
// the name of a level if all ratings are at its mark, else null
export const levelOf = (r) => Object.keys(MARK).find((l) => Object.values(r).every((n) => n === MARK[l])) || null;
export function skilled(r) {
  const at = Object.values(MARK), marks = Object.keys(MARK).map((l) => LEVELS[l]), o = { name: LEVELS[levelOf(r)]?.name || 'Custom' };
  for (const [k, { sets }] of Object.entries(SKILLS)) for (const a of sets) {
    let i = 0; while (i < at.length - 2 && r[k] >= at[i + 1]) i++; const x = (r[k] - at[i]) / (at[i + 1] - at[i]); o[a] = marks[i][a] + (marks[i + 1][a] - marks[i][a]) * x;
  }
  return o;
}
export const COURT = { back: -1.575, front: 12.4, side: 7.62 };
export const other = (w) => (w === 'F' ? 'D' : 'F');
export const G = 9.8;
const STEP = 1 / 240, HAND = { F: 1.12, D: 1.42 }, HANG = 0.56, FALL = 14;
export const JUMP = 5.4, DRIBBLE = 6.4; // how fast the ball is dribbled
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// Fergs' dribble moves [seconds, speed, chance to put Duke Bear on the floor], and his ways to the rim: seconds in the air
export const MOVES = { cross: [0.32, 6.2, 0.22], behind: [0.36, 5.4, 0.2], spin: [0.5, 5.4, 0.16], back: [0.3, 6.2, 0.18], legs: [0.38, 2.2, 0.12], hesi: [0.44, 1.7, 0.2], inout: [0.38, 5.2, 0.2] };
// how much of each goes straight at the basket; the rest of it goes to the side
export const AHEAD = { cross: 0.45, behind: 0.3, spin: 0.8, back: -1, legs: 0.15, hesi: 1, inout: 0.85 };
// the pace of a move: a crossover starts with a fake on the spot, and then he explodes the other way
export const surge = (name, k) => (name === 'cross' || name === 'behind' || name === 'inout' ? (k < 0.22 ? 0.5 : 1.14 - 0.5 * k * k) : 1 - 0.55 * k * k);
const KEEPS = new Set(['back', 'hesi', 'inout']); // the ball stays in the same hand
// Which one: on the spot between the legs, then behind the back; to the side a crossover, then behind the back; straight on
// a spin if somebody is close, else a stutter step, then in and out
export function whichMove(p, { roll, len, ahead, close }) {
  const again = p.last; return (p.last = roll ? 'spin' : len <= 0.1 ? (again === 'legs' ? 'behind' : 'legs') : ahead < -0.6 ? 'back' : ahead > 0.75 ? (close ? 'spin' : again === 'hesi' ? 'inout' : 'hesi') : again === 'cross' ? 'behind' : 'cross');
}
export const keeps = (name) => KEEPS.has(name);
const FLIGHT = { two: 0.55, tomahawk: 0.55, windmill: 0.68, spin360: 0.7, frog: 0.72, layup: 0.52 };
const EUROSTEP = 0.42; // seconds: a step to one side, then a long one to the other
// The glass with its frame, its mount and the clock on top, as boxes [from, to] of u, y, v
export const BOARD = [[[-0.46, 2.78, -0.94], [-0.35, 3.99, 0.94]], [[-0.82, 3.14, -0.26], [-0.42, 3.66, 0.26]], [[-0.61, 4.04, -0.41], [-0.4, 4.52, 0.41]]];
const GATHER = 0.2, HOME = 25.5 /* in five on five the basket he defends is at the other end (LONG) */, STANCE = 0.95, HANDS_UP = 0.62, SLIDE = 1.08; // seconds of gathering before a dunk or a layup; how fast one is in a defensive stance (he cannot sprint in it, but is quick to change direction), and with his hands up
const GIRTH = 0.74, TALL = { F: 1.02, D: 1.1 }, WIDE = { F: 0.25, D: 0.4 }; // how near they get to each other, and the size of each one
const STEEP = { F: 1.05, D: 0.85 }; // how far round the side of the rim, in radians, a dunk can end
export const player = () => ({ twist: 0, move: null, hand: 1, down: 0, u: 0, v: 0, y: 0, vu: 0, vv: 0, vy: 0, face: 0, stun: 0, slam: null, wind: 0, stance: false, hands: false, box: false, burst: 0 });

export class Match {
  // ratings: as made by rated(), or the name of a level
  constructor(ratings = 'normal', rnd = Math.random) { this.ratings = typeof ratings === 'string' ? rated(MARK[ratings] ?? 50) : ratings; this.level = skilled(this.ratings); this.habits = new Habits(clamp(this.ratings.onball / 65, 0, 1.4)); this.rnd = rnd; this.events = []; this.lasts(); this.F = player(); this.D = player(); this.ball = { u: 0, v: 0, y: 1, vu: 0, vv: 0, vy: 0 }; this.reset(); }
  reset() { this.fresh = 1; this.score = { F: 0, D: 0 }; this.time = 0; this.played = 0; this.lost = 0; this.winner = null; this.check('F'); }
  // the longer they play the worse Duke Bear gets at everything, as fast as his stamina lets him
  tire(dt) {
    const was = Math.floor(this.played); this.played += dt; if (Math.floor(this.played) === was) return;
    this.lost = Math.min(SPENT, skilled(this.ratings).tires * this.played / 60); if (!this.lost) return;
    const name = this.level.name, r = { ...this.ratings }; for (const k in r) if (k !== 'stamina') r[k] = Math.max(0, r[k] - this.lost); this.level = skilled(r); this.level.name = name;
  }
  get energy() { return 1 - this.lost / SPENT; }
  // seconds Duke Bear needs to get over something
  daze(secs) { return secs * clamp(11 / this.level.quick, 0.5, 2); }
  say(...e) { this.events.push(e); }
  // out of the backboard: the way out of `box` for a ball at b, or null
  hit(b, [lo, hi]) {
    const q = [b.u, b.y, b.v], c = q.map((x, i) => clamp(x, lo[i], hi[i])), d = q.map((x, i) => x - c[i]), l = Math.hypot(...d);
    if (l >= BALL_R) return null; if (l > 1e-6) return { n: d.map((x) => x / l), push: BALL_R - l };
    const f = b.u > (lo[0] + hi[0]) / 2; return { n: [f ? 1 : -1, 0, 0], push: (f ? hi[0] - b.u : b.u - lo[0]) + BALL_R };
  }
  // a body high enough to reach the glass stays on its own side of it
  offGlass(w) {
    const p = this[w], [lo, hi] = BOARD[0], r = WIDE[this.kin(w)]; if (p.y + TALL[this.kin(w)] < lo[1] || p.y > hi[1] || Math.abs(p.v) > hi[2] + r) return;
    if (p.u > (lo[0] + hi[0]) / 2) p.u = Math.max(p.u, hi[0] + r); else p.u = Math.min(p.u, lo[0] - r);
  }
  share() { const { F, D } = this; return F.slam ? 0 : D.slam ? 1 : F.box ? 0.15 : F.post ? 0.1 : F.move ? 0.3 : this.has === 'D' ? this.level.shove * (F.stance ? 0.45 : F.hands ? 0.8 : 1) : this.has === 'F' && this.walled('F') ? 0.94 : 0.7; }
  // does somebody stand squarely in the way of `who` to the basket, on his feet and not rushing about?
  walled(who, o = this.foe(who)) {
    const p = this[who], q = this[o], r = this.dist(p) || 1, du = q.u - p.u, dv = q.v - p.v, d = Math.hypot(du, dv) || 1;
    return d < 1.25 && q.y < 0.3 && !(q.down > 0) && !(q.stun > 0.05) && (du * -p.u + dv * -p.v) / (d * r) > 0.55 && (q.stance || Math.hypot(q.vu, q.vv) < 3.6);
  }
  // Has the one with the ball gained a step on whoever was in front of him? Then he is off, and the other one has to turn round first
  race(dt) {
    const h = this.has; if (!h) { this.ahead = null; return; } const p = this[h], o = this.foe(h), q = this[o], d = Math.hypot(q.u - p.u, q.v - p.v), r = this.dist(p) || 1, front = ((q.u - p.u) * -p.u + (q.v - p.v) * -p.v) / ((d || 1) * r); this.beatT = (this.beatT || 0) - dt;
    if (d < 1.9 && front > 0.35) { this.ahead = { h, o, t: 0.7 }; return; } const A = this.ahead; if (!A) return; if (A.h !== h || (A.t -= dt) <= 0) { this.ahead = null; return; }
    if (this.beatT > 0 || A.o !== o || d > 1.9 || r > this.dist(q) + (this.backed(o) ? -0.22 : 0) + (this.time - (p.lastAt ?? -9) < 1.2 ? 0.12 : -0.05) /* after a move it takes less */ || p.y > 0 || p.slam || -(p.vu * p.u + p.vv * p.v) / r < 2.2 * this.tempo) return;
    this.ahead = null; this.beatT = 2; p.burst = 0.6; q.beat = this.time; q.stun = Math.max(q.stun, q.stance ? (this.backed(o) ? 0.06 : 0.1) : this.five && this.backed(o) ? 0.1 : this.five ? (this.led(h) ? 0.24 : 0.17) : this.versus || o === 'F' ? (this.backed(o) ? 0.14 : 0.24) : this.daze(0.3)); this.habits.side(h, Math.sign((q.v - p.v) * -p.u + (q.u - p.u) * p.v) || 1); this.say('blowby', h, o);
  }
  // From a walk to a sprint, all at once, is a move of its own: whoever is not down in his stance is a step late
  paces(w, dt) {
    const p = this[w], v = Math.hypot(p.vu, p.vv) / this.tempo; p.paceT = (p.paceT || 0) - dt; if (this.has !== w || this.clear || p.move || p.y > 0) { p.slow = 0; return; }
    if (!p.sprint) { p.slow = v < 2.6 ? Math.min(1, (p.slow || 0) + dt) : Math.max(0, (p.slow || 0) - dt * 2); return; }
    if ((p.slow || 0) < 0.35 || p.paceT > 0) { p.slow = 0; return; } p.slow = 0; const o = this.foe(w), q = this[o], d = Math.hypot(q.u - p.u, q.v - p.v), r = this.dist(p) || 1; if (d > 2.6 || (p.vu * -p.u + p.vv * -p.v) / r < 0) return;
    p.paceT = 2.5; p.burst = Math.max(p.burst, 0.3); if (q.y === 0 && q.stun <= 0 && this.rnd() < (q.stance ? 0.2 : 0.55) * this.trait(w, 'handle')) { q.stun = 0.18; this.say('pace', w); }
  }
  // One dribble move straight after another one, if it is a different one, is harder to follow; -> how much harder
  chain(p, name) { const on = p.lastAt !== undefined && this.time - p.lastAt < 1.1 && p.lastMove !== name; p.combo = on ? Math.min(3, (p.combo || 1) + 1) : 1; p.lastAt = this.time; p.lastMove = name; return 1 + 0.3 * (p.combo - 1); }
  // how quickly he gets going and stops again: the light ones at once, the heavy ones not
  zip(p) { return p === this.F ? 1.15 : 1; }
  // He went for the fake: his weight carries him the way the ball did not go, and only then can he turn after it
  shook(p, o, side, secs) { const r = this.dist(p) || 1, k = 2.5 * this.tempo * side; o.vu = p.v / r * -k; o.vv = -p.u / r * -k; o.stun = Math.max(o.stun, secs); o.slip = secs; }
  // How well somebody guarded a shot, for him to learn from
  guarded(who) {
    if (this.phase !== 'play') return; const d = this.foe(who), q = this[d], p = this[who], c = this.cover(who), r = this.dist(p), past = this.dist(q) > r + 0.1;
    this.say('contest', d, who, c >= 0.7 && !past ? 'excellent' : r < 5 && (past || this.time - (q.beat ?? -9) < 2) ? 'lane' : c >= 0.45 ? 'good' : c >= 0.12 ? 'late' : 'open', Math.round(c * 100));
  }
  // they are solid: neither walks, jumps or lands through the other
  apartFrom(dt) {
    const { F, D } = this, share = this.share(); // how much of it Fergs gives way
    for (let i = 0; i < 6; i++) {
      for (const w of ['F', 'D']) { const p = this[w]; p.u = clamp(p.u, COURT.back + 0.3, COURT.front - 0.3); p.v = clamp(p.v, -COURT.side + 0.3, COURT.side - 0.3); this.offGlass(w); }
      const gap = this.apart(), dy = Math.abs(F.y - D.y); if (gap >= GIRTH - 1e-4 || dy > 1.7) return;
      if (!i && dy < 1.1 && !F.slam && !D.slam) this.bumped(dt);
      const k = dy > 1.12 ? Math.min(GIRTH - gap, i ? 0 : dt * 5) : GIRTH - gap; // one comes down on the other: he is eased aside in time
      let nu = (F.u - D.u) / (gap || 1), nv = (F.v - D.v) / (gap || 1); if (gap < 1e-3) { nu = 0; nv = 1; }
      const f = i < 2 ? share : i < 4 ? 1 - share : 0.5; if (i > 1) { const t = 0.5 * (this.F.v >= this.D.v ? 1 : -1); nv += t; const l = Math.hypot(nu, nv) || 1; nu /= l; nv /= l; } // against the glass or a line: slide along it
      F.u += nu * k * f; F.v += nv * k * f; D.u -= nu * k * (1 - f); D.v -= nv * k * (1 - f);
    }
  }
  // nobody runs through the other one: what he had of speed that way is gone, and he needs a moment to get going again
  bumped(dt) {
    const l = this.apart() || 1, wall = this.has && this.walled(this.has), drag = 1 - Math.min(1, 7 * dt); for (const w of this.versus ? ['F', 'D'] : ['F']) {
      const p = this[w], o = this[other(w)], nu = (o.u - p.u) / l, nv = (o.v - p.v) / l, by = p.vu * nu + p.vv * nv; if (p.move || p.post || p.y > 0.05 || by < 0.3) continue;
      p.vu -= nu * by; p.vv -= nv * by; if (by > 1.2) p.bump = 0.3; if (wall && w === this.has && !(p.burst > 0)) { p.vu *= drag; p.vv *= drag; } // and he does not simply slide off the side of somebody who is set
    }
  }
  // how fast everybody is on their feet: below 1 they are heavier, and the game is more deliberate
  get tempo() { return 0.88; }
  // how he is built: like Fergs ('F') or like Duke Bear ('D'); and what he is better (above 1) or worse at than others: five.js
  kin(who) { return who; }
  trait() { return 1; }
  // who is in the way of `who`: with two players always the other one
  foe(who) { return other(who); }
  dist(p) { return Math.hypot(p.u, p.v); }
  apart() { return Math.hypot(this.F.u - this.D.u, this.F.v - this.D.v); }
  // how much the other one is in the way of a shot, 0 to 1
  contest() { return this.cover(this.has || 'F') * (this.charge && this.style === 'fade' ? 0.8 : this.charge && this.style === 'hook' ? 0.5 : 1); }
  // By everybody near him: how close, whether between him and the basket, and above all whether with a hand in his face
  foes(who) { return [other(who)]; }
  cover(who) {
    const p = this[who], r = this.dist(p) || 1; let open = 1;
    for (const w of this.foes(who)) {
      const q = this[w]; if (q.down > 0) continue; const du = q.u - p.u, dv = q.v - p.v, d = Math.hypot(du, dv) || 1e-3, n = clamp((2.4 - d) / 1.4, 0, 1); if (!n) continue;
      const front = 0.35 + 0.65 * clamp(((du * -p.u + dv * -p.v) / (d * r) + 0.3) / 0.9, 0, 1), hand = q.bit ? 0.4 /* he is up too early, and coming down */ : q.y > 0.15 ? 1 : q.hands ? 0.95 : 0.66, tall = this.five ? clamp(1 + (this.tall(w) - this.tall(who)) * 0.3, 0.85, 1.12) : 1;
      open *= 1 - Math.min(0.97, n * front * hand * tall * (q.stun > 0.15 ? 0.5 : 1));
    }
    return 1 - open;
  }
  // the shot as it would be if he let go now (shot.js)
  shotNow(who, style = this.style) {
    const p = this[who], r = this.dist(p), three = this.points(who) === 3, s = this.set || {};
    if (this.phase === 'free') return { odds: 1, green: 1, name: 'Free throw', why: null, cover: 0, breath: 1, r };
    const cover = this.contest(), breath = p.breath ?? (who === 'F' ? this.breath : 1); return { ...shotOf({ r, three, style, cover, move: s.move || 0, breath, caught: !!s.caught, able: this.trait(who, r < 2.6 ? 'inside' : three ? 'three' : 'mid'), ease: this.ease(who) }), cover, breath, r };
  }
  // how much easier it is against somebody who is not good (above 1), or harder
  ease(who) { return who === 'F' ? clamp(this.level.green, 0.92, 1.45) ** 0.55 : 1; }
  // he starts to shoot: on the move, or straight from a pass?
  gathers(who) { const b = this.ball; this.from = { u: b.u, v: b.v, y: b.y, k: 1 }; const p = this[who], v = Math.hypot(p.vu, p.vv) / this.tempo; this.set = { move: clamp((v - 0.8) / 3.6, 0, 1), caught: p.got > this.time - 1.3 && v < 2.2 }; }
  // half the width of the green part of the bar: narrower from far out, and narrowest for a fadeaway from there
  window(who = this.has || 'F') {
    const d = this.dist(this[who]), deep = Math.max(0, d - 7.7), fade = this.style === 'fade' ? 0.8 - 0.4 * clamp((d - 5) / 3, 0, 1) : 1;
    return Math.max(0.012, clamp(0.13 - 0.0065 * d, 0.055, 0.115) * Math.max(0.12, 1 - 0.38 * deep) * this.shotNow(who).green * fade * this.level.green * this.trait(who, d < 2.6 ? 'inside' : d > ARC ? 'three' : 'mid'));
  }

  // the ball goes to `who` at the top of the arc, the other one in front
  check(who) {
    this.phase = 'check'; this.handT = 0.8; this.wait = 0.9; this.has = who; this.clock = CLOCK; this.charge = 0; this.armed = false; this.shot = null; this.stealT = 0; this.clear = null; this.leap = 0; this.style = null; this.moveT = 0; this.stepped = 0; this.hopped = false; this.breath = 1; this.winded = false;
    for (const w of ['F', 'D']) Object.assign(this[w], player(), { u: w === who ? 8.4 : w === 'D' ? 6.4 : 5.4, face: w === who ? Math.PI : 0 });
    this.seen = { u: this.F.u, v: this.F.v }; this.plan = null; this.from = null;
  }
  points(who) { return this.dist(this[who]) > ARC || Math.abs(this[who].v) > 6.6 ? 3 : 2; }

  // the ball leaves the hand of `who` for the rim, `off` metres too long and `side` metres too far left
  launch(who, off, side, lift = 0) {
    const p = this[who], b = this.ball, d = this.dist(p) || 1, du = -p.u / d, dv = -p.v / d; this.guarded(who);
    if (this.kin(who) === 'F' || (this.versus && this.style === 'layup')) Object.assign(b, { u: p.u + du * 0.2, v: p.v + dv * 0.2, y: p.y + HAND[this.kin(who)] }); // Duke Bear's leaves from his hand
    const tu = du * off - dv * side, tv = dv * off + du * side, top = Math.max(RIM_Y, b.y) + 0.85 + 0.13 * d + lift;
    b.vy = Math.sqrt(2 * G * (top - b.y)); const t = b.vy / G + Math.sqrt(2 * (top - RIM_Y) / G);
    b.vu = (tu - b.u) / t; b.vv = (tv - b.v) / t;
    this.shot = { who, points: this.points(who), touched: false, t: 0, style: who === 'F' || this.versus ? this.style : null }; this.has = null; this.charge = 0; this.F.post = false; if (this.versus) p.post = false; this.say('shoot', who);
    // blocked: the other one is up in the air right in front
    const o = this[this.foe(who)], alike = who === 'F' || this.versus;
    if (this.apart() < (alike ? this.level.long : 1.5) && o.y > 0.22) this.swing(this.foe(who), 'block', this.rnd() < (alike ? (this.style === 'layup' || this.style === 'tip' || this.style === 'floater' ? (this.under ? 0.08 /* the rim is in the way */ : 0.22) : this.style === 'hook' ? 0.16 : this.style === 'fade' ? 0.42 : 0.5) * 2 * this.level.block * (this.dist(p) > 5 ? 0.55 : 1) * this.trait(this.foe(who), 'block') : this.level.reject));
  }
  // Where a shot goes that does not go in: too early falls short, too late flies long and a little wide (or the backboard would bring
  // it down into the basket); one that was well timed is off to any side
  astrayBy(e, miss) {
    const s = this.rnd() < 0.5 ? -1 : 1, x = this.rnd(); if (miss <= 0) return x < 0.5 ? [-0.25 - this.rnd() * 0.06, (this.rnd() - 0.5) * 0.12] : [0.02 + this.rnd() * 0.08, s * (0.27 + this.rnd() * 0.07)];
    return e < 0 ? [-Math.min(0.7, 0.26 + miss * 1.3), (this.rnd() - 0.5) * 0.14] : [Math.min(0.6, 0.12 + miss * 1.4), s * (0.3 + this.rnd() * 0.1)];
  }
  // He lets go. Whether it goes in is settled here: by how good a shot it was, and how much of that the timing leaves. The player is told all of it
  release(who, inp) {
    const p = this[who], e = this.charge - IDEAL, w = this.window(who), miss = Math.abs(e) - w, away = this.elsewhere(p, inp), three = this.points(who) === 3, by = near(three); this.last = miss <= 0 ? 'good' : e < 0 ? 'early' : 'late';
    this.say('release', away ? 'away' : this.last, who, ...(miss > 0 && miss < by ? [true] : [])); // the last: only just beside the green
    if (away) { this.toss(who, inp.look); return; }
    const s = this.shotNow(who), keep = this.phase === 'free' ? +(miss <= 0) : kept(miss, three), chance = this.chance(who, s, keep), good = this.rnd() < chance;
    if (this.phase !== 'free') { this.card(who, s, miss <= 0 ? 'perfect' : `${miss < by ? 'slightly' : 'too'} ${this.last}`, keep); this.habits.shot(who, this.points(who) === 3 ? 'three' : 'mid'); }
    this.launch(who, ...(good ? [(this.rnd() - 0.5) * 0.05, (this.rnd() - 0.5) * 0.05] : this.astrayBy(e, miss)), this.style === 'floater' || this.style === 'hook' ? 0.6 : 0);
  }
  chance(who, s, keep) { return s.odds * keep; }
  card(who, s, timing, keep = 1) { this.say('shot', who, { name: s.name, timing, cover: Math.round(s.cover * 100), feet: feet(s.r), breath: Math.round(s.breath * 100), odds: Math.round(s.odds * keep * 100), why: keep < 0.7 ? 'timing' : s.why }); }
  // is he looking somewhere else than at the basket? (the computer's players have no `look` when they shoot)
  elsewhere(p, inp) { if (inp.look == null || this.phase === 'free') return false; const a = Math.atan2(-p.v, -p.u) - inp.look; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 1.1; }
  // a ball let go while looking away from the basket goes where he looks, and not far
  toss(who, look) { this.launch(who, 0, 0); if (!this.shot || this.shot.touched) return; Object.assign(this.ball, { vu: Math.cos(look) * 4.4, vv: Math.sin(look) * 4.4, vy: 2.6 }); }
  // ---------------------------------------------------------------- hands
  // Whoever reaches for the ball sends a hand after it, and only when that hand touches it is it a steal or a block. `good`:
  // is he on time? If not, the hand goes past it. kind: 'steal', 'block', or 'pick' and 'tip' for a pass (five.js)
  tall(w) { return w === 'F' ? 0.95 : 1.32; }
  shoulder(w) { const p = this[w]; return { u: p.u, v: p.v, y: p.y + 0.57 * this.tall(w) }; }
  swing(w, kind, good) {
    const p = this[w], b = this.ball, s = this.shoulder(w), du = b.u - s.u, dv = b.v - s.v, dy = b.y - s.y, l = Math.hypot(du, dv, dy) || 1, k = Math.min(kind === 'steal' ? 0.3 : 0.55, l * 0.6) / l, x = this.rnd() < 0.5 ? -1 : 1, h = Math.hypot(du, dv) || 1;
    p.swipe = { kind, good, t: 0, u: s.u + du * k, v: s.v + dv * k, y: s.y + dy * k, off: good ? null : { u: -dv / h * 0.3 * x - du / h * 0.12, v: du / h * 0.3 * x - dv / h * 0.12, y: kind === 'steal' ? 0.12 : -0.3 } };
  }
  // up to a dunk: a good one goes to meet him
  rise(w, good) { const p = this[w], b = this.ball, l = Math.hypot(b.u - p.u, b.v - p.v) || 1; if (good) { p.vy = Math.max(p.vy, 6); p.vu += (b.u - p.u) / l * 1.6; p.vv += (b.v - p.v) / l * 1.6; } this.swing(w, 'block', good); }
  // the hands that are on their way
  hands(dt) {
    for (const w of this.ids || ['F', 'D']) {
      const p = this[w], s = p.swipe; if (!s) continue; s.t += dt; const b = this.ball, a = this.shoulder(w), low = s.kind === 'steal', open = this.phase === 'play' && !s.hit && p.stun <= 0;
      if (s.t < (low ? 0.36 : 0.38)) {
        const o = s.off || { u: 0, v: 0, y: 0 }, lead = this.has ? 0 : dt, tu = b.u + b.vu * lead + o.u, tv = b.v + b.vv * lead + o.v, ty = Math.max(0.1, b.y + b.vy * lead + o.y), d = Math.hypot(tu - s.u, tv - s.v, ty - s.y), k = Math.min(1, (low ? 6.5 : 13) * dt / (d || 1));
        if (!s.hit) { s.u += (tu - s.u) * k; s.v += (tv - s.v) * k; s.y += (ty - s.y) * k; }
        const l = Math.hypot(s.u - a.u, s.v - a.v, s.y - a.y), r = (low ? 0.95 : 1) + (this.tall(w) - 1.2) * 0.25; if (l > r) { s.u = a.u + (s.u - a.u) * r / l; s.v = a.v + (s.v - a.v) * r / l; s.y = a.y + (s.y - a.y) * r / l; } // no farther than his arm
        if (open && s.t > (low ? 0.11 : s.kind === 'block' ? 0.07 : 0.1) /* the arm needs that long to get there, and it has to be seen */ && Math.hypot(b.u - s.u, b.v - s.v, b.y - s.y) < BALL_R + 0.07) this.meets(w, s);
      } else if (!s.hit && !s.over) { s.over = true; if (low) this.whiff(w); }
      if (s.t > (low ? 0.64 : 0.56)) p.swipe = null; // his arm stays out for a moment, for all to see
    }
  }
  meets(w, s) {
    const h = this.has, him = this.foe(w);
    if (s.kind === 'steal') { if (!h || h !== him || this[h].slam) return; s.hit = true; this.rob(w); return; }
    if (s.kind !== 'block') return; const who = h || this.shot?.who; if (!who || who === w || (!h && this.shot.touched)) return; s.hit = true;
    if (h) { const p = this[h]; if (!p.slam) return; this.shot = { who: h, points: 2, touched: true, t: 0 }; p.slam = null; p.twist = 0; } // a dunk, out of his hands
    this.swat(who, w);
  }
  // he reached and hit nothing: off balance for a moment
  whiff(w) { const p = this[w]; p.stun = Math.max(p.stun, w === 'F' ? this.lunged(p) : this.daze(0.34)); this.missedAt = this.time; this.misser = w; this.habits.did(w, 'reach', this.time); }
  // how long he is out of it: less from a proper stance
  lunged(p) { return p.stance ? 0.36 : 0.55; }
  swat(who, by = this.foe(who)) {
    const p = this[who], d = this.dist(p) || 1, b = this.ball;
    Object.assign(b, { vu: p.u / d * 3.9 + this.rnd() - 0.5, vv: p.v / d * 3.9 + (this.rnd() - 0.5) * 5, vy: 2.6 }); this.shot.touched = true; this.has = null; this.say('block', by);
  }
  slam(who, style = 'two') { if (!['layup', 'euro', 'reverse'].includes(style)) this.guarded(who); const p = this[who], how = style === 'euro' || style === 'reverse' ? style : null; if (how) style = 'layup'; this.habits.shot(who, 'paint'); p.hands = p.stance = p.box = false; if (who === 'D') { p.move = null; p.twist = 0; p.post = false; } p.slam = { post: p.post, t: this.drawn(who) ? -(how === 'euro' ? EUROSTEP : GATHER) / FLIGHT[style] : 0, u: p.u, v: p.v, met: false, style, how, side: Math.sign(p.vv || this.rnd() - 0.5) }; p.slam.aim = p.slam.side; if (how === 'euro') this.euro(who); if (who === 'F' || this.versus) { this.style = style; p.move = null; p.twist = 0; p.post = false; } this.charge = 0; this.say('leap', who); }

  // Duke Bear against the computer has gathered already (`wind`)
  drawn(who) { return who === 'F' || !!this.versus; }
  // A euro step: he shows one side and goes by on the other, the one the stick points to, else where there is room. Whoever stands before him may go with the first step
  euro(who) {
    const p = this[who], s = p.slam, o = this.foe(who), q = this[o], r = this.dist(p) || 1, x = this.across(p), open = Math.sign(-((q.v - p.v) * -p.u + (q.u - p.u) * p.v)) || 1; s.side = s.aim = Math.abs(x) > 0.3 ? Math.sign(x) : open; s.pu = -p.u / r; s.pv = -p.v / r;
    if (q.y === 0 && !(q.down > 0) && this.rnd() < (q.stance ? 0.3 : 0.6) * this.trait(who, 'handle') * (this.versus ? 1 : this.level.bite)) q.stun = Math.max(q.stun, this.versus ? 0.3 : this.daze(0.24));
  }
  // how far the stick points to the side, seen on the way to the basket: 1 is all the way towards larger angles round the rim
  across(p) { const r = this.dist(p) || 1, i = p.steer; return i ? (i.v * p.u - i.u * p.v) / r : 0; }
  // Up to the rim with somebody squarely in the way: only the strong, or who has backed him down, dunk over him; the others have to lay it up past him
  // A person gets to the rim more easily than the computer's players: he may take off from farther out, unless he has his back to it
  eager(who) { return who === 'F' || !!this.versus; }
  // Against the computer a person gets more help to stay in front of his man; between two people a good move has to get past
  backed(who) { return who === 'F'; }
  nearRim(who, r, in_, lane) { const p = this[who]; return this.eager(who) && !p.post ? r < 2.8 || (r < 4 && in_ > 2.2 && (lane || !this.walled(who))) : r < 2.1 || (r < 3.3 && in_ > 3.4 && lane); }
  through(who) { const s = this[who].slam, o = this.foe(who); if (s.style === 'layup' || !this.walled(who, o)) return; const k = this.trait(who, 'strength') / this.trait(o, 'strength'); if (this.rnd() > (s.post ? 0.6 : this.eager(who) ? 0.5 : 0.16) * k * this.trait(who, 'inside')) { s.style = 'layup'; if (who === 'F' || this.versus) this.style = 'layup'; } }
  // `look`, if it is there, is the way he looks (as `face`), which his body follows. inp: {u, v} where Fergs wants to go (at most 1 long), shoot, post and sprint: held, steal: just pressed
  // ------------------------------------------------------------------ how long the game is (length.js)
  // to `goal` points, or `secs` seconds: then `left` is what is left of them, else null. extra: how many overtimes there were
  lasts({ goal = WIN, secs = null } = {}) { this.goal = goal; this.secs = this.left = secs; this.extra = 0; this.last = null; }
  // the clock runs while the ball is in play. At zero a shot that is on its way still counts; true if the game or the period is over
  timed(dt) {
    if (this.left === null) return false;
    if (this.left > 0) {
      if (this.phase !== 'play') return false;
      this.left = Math.max(0, this.left - dt); this.clock = Math.min(this.clock, this.left + dt); /* no time for more */ if (this.left > 0) return false;
      this.last = this.has; this.say('time');
    }
    if (!['play', 'inbound', 'dead', 'check'].includes(this.phase) || this.flies()) return false;
    return this.settled();
  }
  // is there still a shot that counts after the buzzer?
  flies() {
    const b = this.ball, s = this.shot; if (this.late) return true; if (this.has) return this.has === this.last && !!this[this.has].slam;
    return !!s && !(s.touched && b.y < 2.2) && !(b.vy < 0 && b.y < 0.7);
  }
  // somebody has won, or they go on for another minute; false if the game simply goes on
  settled() {
    const { F, D } = this.score, out = this.left !== null && this.left <= 0;
    if (out ? F !== D : this.left === null && Math.max(F, D) >= this.goal) { this.phase = 'over'; this.winner = F > D ? 'F' : 'D'; this.has = null; this.charge = 0; this.say('over', this.winner); return true; }
    if (!out) return false;
    this.extra++; this.left = Math.min(60, this.secs); this.last = null; const w = this.rnd() < 0.5 ? 'F' : 'D'; this.kickOff(w); this.say('overtime', w); return true;
  }
  // How the team with the ball should play with so little time left, or null if there is nothing special about it. hold: it keeps
  // the ball and lets the clock run, kill: to the very end; last: nobody else will have the ball before the end; chase: it is
  // behind and has to hurry, three: only a three helps
  endgame(t) {
    const L = this.left; if (L === null || L <= 0) return null; const m = this.score[t] - this.score[t === 'F' ? 'D' : 'F'], last = this.clock >= L - 0.1;
    if (m > 0) return last ? { hold: true, kill: true, last } : this.five /* alone it is too easy to lose the ball */ && L < Math.min(60, this.secs / 4) && this.clock > 7 ? { hold: true } : null;
    if (m === 0) return last ? { hold: L > 7, last } : null;
    return last || L < Math.min(45, this.secs / 4) ? { chase: true, last, three: m <= -3 && (last || m < -5) } : null;
  }
  kickOff(w) { this.check(w); }
  update(dt, inp) {
    this.time += dt;
    const { F, D } = this;
    if (!inp.shoot) this.armed = true; F.pressed = !!inp.shoot;
    if (this.phase === 'check') { if ((this.wait -= dt) <= 0) this.phase = 'play'; this.carry(); return; }
    if (this.phase === 'over' || this.timed(dt)) return;
    if (this.phase === 'scored') {
      this.fly(dt); this.body(F, dt, 0, 0, 4); this.body(D, dt, 0, 0, 4); this.apartFrom(dt);
      if ((this.wait -= dt) <= 0) { if (!this.settled()) this.check(other(this.scorer)); }
      return;
    }
    if (this.has && (this.clock -= dt) <= 0 && !F.slam && !D.slam && !D.wind && !this.charge) { this.say('clock', this.has); this.check(other(this.has)); return; }
    this.tire(dt); this.fergs(dt, inp); if (this.phase !== 'play') return;
    this.duke(dt); if (this.phase !== 'play') return;
    this.apartFrom(dt); this.race(dt);
    if (this.clear && (this.has !== this.clear || this.points(this.clear) === 3)) { if (this.has === this.clear) { this.say('cleared', this.clear); this.clock = CLOCK; } this.clear = null; this.plan = null; }
    if (this.has) this.carry(dt); else { this.fly(dt); if (this.phase === 'play') this.loose(); } this.hands(dt);
  }
  body(p, dt, wu, wv, speed) {
    const slides = p.slip > 0; if (slides) p.slip -= dt; if (p.stun > 0) { p.stun -= dt; wu = wv = 0; }
    const pace = this.tempo; speed *= pace; if (p.bump > 0) { p.bump -= dt; speed *= 0.42; } /* he has just run into somebody */ if (p.burst > 0) { p.burst -= dt; if (!(p.bump > 0)) speed *= 1.18; } if (p.stance) speed *= p.quick || STANCE; if (p.hands) speed *= HANDS_UP;
    // whoever runs has to stop before he can turn back, unless he is in his stance
    const back = p.y === 0 && !p.stance && (!this.has || p !== this[this.has]) && wu * p.vu + wv * p.vv < -0.2 && Math.hypot(p.vu, p.vv) > 2.2 * pace ? 0.5 : 1;
    const k = Math.min(1, (p.y > 0 ? 2.5 : slides ? 3.5 : (p === this.D ? this.level.quick : 11) * pace * back * (p.stance ? 1.3 : 1) * this.zip(p)) * dt); p.vu += (wu * speed - p.vu) * k; p.vv += (wv * speed - p.vv) * k;
    p.u += p.vu * dt; p.v += p.vv * dt;
    if (p.y > 0 || p.vy > 0) { p.vy -= FALL * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = p.vy = 0; const bit = p.bit; p.bit = false; if (this.has && p !== this[this.has]) p.stun = Math.max(p.stun, bit ? 0.38 /* he went up for a fake */ : 0.16); /* he lands, and only then can he go after him */ this.say('land', p === this.F ? 'F' : 'D'); } }
  }
  turn(p, to, dt) { p.face += Math.atan2(Math.sin(to - p.face), Math.cos(to - p.face)) * Math.min(1, dt * 11); }
  // a leap to the rim, with the ball in hand
  soar(who, dt) {
    const p = this[who], s = p.slam, o = this[this.foe(who)], L = Math.hypot(s.u, s.v) || 1, side = clamp(Math.atan2(s.v, s.u), -STEEP[this.kin(who)], STEEP[this.kin(who)]), off = this.kin(who) === 'D' ? HANG : 0.42, gu = Math.cos(side) * off, gv = Math.sin(side) * off;
    if (s.t < 0) { // the last steps, both hands on the ball: now the other one can see it coming
      const g = 1 - Math.min(1, dt * 3); p.vu *= g; p.vv *= g; if (s.how === 'euro') { const k = 1 + s.t * FLIGHT.layup / EUROSTEP, x = (k < 0.4 ? -1 : 1) * s.side * 2.6, f = Math.min(1, dt * 14), go = 2.6 * this.tempo; p.vu += (s.pu * go - s.pv * -x - p.vu) * f; p.vv += (s.pv * go - s.pu * x - p.vv) * f; } if (L > 0.9 || s.how === 'euro') { p.u += p.vu * dt; p.v += p.vv * dt; } this.turn(p, Math.atan2(-p.v, -p.u), dt); s.u = p.u; s.v = p.v; s.t += dt / FLIGHT[s.style]; if (s.t >= 0) { s.t = 0; this.through(who); } return;
    }
    s.t += dt / (FLIGHT[s.style] + (this.kin(who) === 'D' ? 0.12 : 0)); const k = Math.min(1, s.t);
    if (s.style === 'layup') { // past the side of the rim, and the ball laid up softly
      const x = this.across(p); if (k < 0.6 && Math.abs(x) > 0.3) s.aim += clamp(Math.sign(x) - s.aim, -dt * 7, dt * 7); // the stick still says on which side of the rim he lays it up
      const from = Math.atan2(s.v, s.u), a = s.how === 'reverse' ? -Math.sign(from || 1) * 1.15 : clamp(from + s.aim * 0.55, -1.3, 1.3), k2 = k * k * (3 - 2 * k); p.u = s.u + (Math.cos(a) * 0.95 - s.u) * k2; p.v = s.v + (Math.sin(a) * 0.95 - s.v) * k2; p.y = 1.05 * Math.sin(k * Math.PI * 0.62); p.face = Math.atan2(-p.v, -p.u);
      if (k >= 0.8) { p.slam = null; p.vy = 0.4; p.vu *= 0.3; p.vv *= 0.3; this.set = null; if (who === 'F' || this.versus) this.style = 'layup'; const q = this.shotNow(who, s.how || 'layup'), good = this.rnd() < this.chance(who, q, 1); this.carry(); this.card(who, q, 'gathered'); this.under = s.how === 'reverse'; this.launch(who, ...(good ? [0, 0] : this.astrayBy(0, 0))); this.under = false; if (this.shot && this.shot.style && s.how) this.shot.style = s.how; }
      return;
    }
    if (s.style === 'spin360') p.twist = Math.PI * 2 * Math.min(1, k / 0.8);
    const k0 = s.from || 0, k1 = (k - k0) / (1 - k0), h = s.u < 0.5 ? Math.min(1, k1 / 0.5) : k1; p.u = s.u + (gu - s.u) * h; p.v = s.v + (gv - s.v) * h; /* from behind the glass: under it first, then up */ p.y = 2.05 * Math.sin(k * Math.PI * 0.55); p.face = Math.atan2(-p.v, -p.u);
    if ((who === 'D' || this.versus) && !s.met && s.t > 0.25 && s.t < 0.9 && this.apart() < 1.5 && o.y > 0.2) { // the other one is up there with him
      s.met = true; this.carry(); this.rise(this.foe(who), this.rnd() < this.level.reject * (this.versus && s.post ? 0.55 : this.versus && this.eager(who) ? 0.65 : 1) * this.trait(this.foe(who), 'block') / this.trait(who, 'inside'));
    }
    if (who === 'F' && !this.versus && !s.met && s.t > 0.45) { s.met = true; const up = this.rnd() < 0.55 * this.level.block * (s.post ? 0.8 : 1); if (this.apart() < this.level.long - 0.15) { this.carry(); o.vy = JUMP * 1.25; o.y = Math.max(o.y, 0.25); this.rise('D', up); } }
    if (s.t >= 1 && who === 'D' && this.rnd() < this.level.fumble) { // off the back of the rim, and away
      p.slam = null; p.vy = p.vu = p.vv = 0; this.shot = { who, points: 2, touched: true, t: 0 }; this.has = null; this.say('rim', 5);
      Object.assign(this.ball, { u: 0.5, v: 0, y: RIM_Y + 0.3, vu: 2 + this.rnd() * 2.5, vv: (this.rnd() - 0.5) * 4, vy: 2.5 }); return;
    }
    if (s.t >= 1) { p.slam = null; p.twist = 0; p.vy = 0; p.vu = p.vv = 0; this.shot = { who, points: 2, touched: true, t: 0, style: s.style }; this.has = null; Object.assign(this.ball, { u: 0, v: 0, y: RIM_Y - 0.05, vu: 0, vv: 0, vy: -5 }); this.basket(true); }
  }

  fergs(dt, inp) { inp = this.shadow('F', inp);
    const { F, D } = this, mine = this.has === 'F'; this.stealT -= dt; this.moveT -= dt; this.stepped -= dt; this.fresh = Math.min(1, this.fresh + dt * 0.12); D.down = Math.max(0, D.down - dt);
    F.steer = { u: inp.u, v: inp.v }; if (F.slam) { this.soar('F', dt); return; }
    let len = Math.hypot(inp.u, inp.v), wu = inp.u, wv = inp.v; if (len > 1) { wu /= len; wv /= len; len = 1; }
    if (F.move) { this.trick(dt); return; }
    const r = this.dist(F) || 1, in_ = -(F.vu * F.u + F.vv * F.v) / r / this.tempo; // how fast he is going at the basket
    this.guards('F', inp);
    if (this.charge && this.style === 'fade' && F.y > 0) { F.vu = F.u / r * 2.1; F.vv = F.v / r * 2.1; }
    // back to the basket: he leans on Duke Bear and shoves him towards the rim
    const post = mine && !!inp.post && !this.clear && !this.charge && F.y === 0 && F.stun <= 0; if (post && !F.post) this.say('post'); if (mine) F.post = post || (!!this.charge && F.post); const push = post && this.leaning();
    F.sprint = !!inp.sprint && !F.stance && !F.hands && !post && !this.charge && !this.winded && len > 0.3 && F.y === 0 && F.stun <= 0; const dash = F.sprint ? DASH : 1;
    this.paces('F', dt); this.breath = clamp(this.breath + (F.sprint ? -dt / TIRE : dt / REST), 0, 1); if (!this.breath) this.winded = true; else if (this.breath > 0.3) this.winded = false;
    this.body(F, dt, wu, wv, post ? (push ? this.level.push : 2.9) : this.charge ? (this.style === 'floater' ? 2.6 : 1.3) : (mine ? 4.9 : 5.1) * dash);
    this.turn(F, this.charge && !this.elsewhere(F, inp) ? Math.atan2(-F.v, -F.u) : inp.look != null ? inp.look : post ? Math.atan2(F.v, F.u) : len > 0.1 && !F.stance && !F.hands ? Math.atan2(wv, wu) : mine ? Math.atan2(-F.v, -F.u) : Math.atan2(D.v - F.v, D.u - F.u), dt);
    if (mine) {
      if (inp.steal && !this.charge && this.moveT <= 0 && F.y === 0 && F.stun <= 0) { this.start(wu, wv, len); return; }
      if (this.clear) { if (inp.shoot && this.armed) { this.armed = false; this.say('clear'); } return; }
      if (inp.shoot && this.armed && F.stun <= 0) {
        if (!this.charge) { const away = (wu * F.u + wv * F.v) / r, lane = this.apart() > 1.5 || this.dist(D) > r || D.down > 0;
          if (F.y === 0 && this.nearRim('F', r, in_, lane)) { this.armed = false; this.slam('F', this.finish(F, r, wu, wv, away, lane)); return; }
          this.style = this.stepped > 0 ? 'step' : away > 0.45 ? 'fade' : F.post && r < 5.2 ? 'hook' : in_ > 2.4 && r < 4.7 ? 'floater' : 'jump';
          this.leap = 0.14 + this.rnd() * this.level.late; this.gathers('F'); this.say('gather', 'F'); }
        this.charge += dt / 0.85;
        if (this.charge > 0.28 && F.y === 0 && !this.hopped) { F.vy = 4.3; F.y = 0.01; this.hopped = true; }
      }
      if (this.charge && !inp.shoot && this.charge < 0.2 && F.y === 0) { // only a tap: a pump fake
        this.charge = 0; this.armed = false; this.leap = 0; this.say('fake'); const wise = 1 - 0.75 * this.habits.get('F', 'fake', this.time); this.habits.did('F', 'fake', this.time); if (this.apart() < 2.3 && D.y === 0 && D.down <= 0 && this.rnd() < 0.65 * this.fresh * this.level.bite * wise) { D.vy = JUMP; D.y = 0.01; D.bit = true; } this.fresh *= 0.55; return;
      }
      if (this.charge && (!inp.shoot || this.charge >= 1)) {
        this.armed = false; this.hopped = false; this.release('F', inp);
      }
      return;
    }
    // without the ball: jump to block or rebound, or reach for it
    if (inp.shoot && this.armed && F.y === 0 && F.stun <= 0) { F.vy = JUMP; F.y = 0.01; this.armed = false; this.say('jump', 'F'); }
    if (inp.steal && this.has === 'D' && this.stealT <= 0 && !D.slam && !F.hands) {
      this.stealT = 1; this.say('reach', 'F');
      this.swing('F', 'steal', this.apart() < 1.45 && this.rnd() < (D.wind ? 0.36 : 1) * this.level.grip * (D.post ? 0.5 : 1) * (1 - 0.5 * this.habits.get('F', 'reach', this.time)));
    }
  }

  // whom `who` guards, and how much of the footwork his stance does for him, 0 to 1
  mark(who) { return this.foe(who); }
  helps() { return clamp(this.level.green, 0.5, 1); }
  // Down in his stance he slides along with his man by himself, to between him and the basket. Steering still counts, and
  // steering away from there is left to him alone. Without the stance, whoever runs beside the one with the ball is helped a little
  shadow(who, inp) {
    const p = this[who], h = this.has, k = this.helps(who); const low = !!(inp.stance ?? inp.post), l = Math.hypot(inp.u, inp.v); const more = this.backed(who); if ((!low && (l < 0.2 || !more || p.sprint || p.stealT > 0.3 /* he is after the ball, or after him */)) || !k || !h || h[0] === who[0] || this.phase !== 'play' || p.y > 0 || p.stun > 0) return inp;
    const o = this.mark(who), q = this[o]; if (!q || o[0] === who[0] || q.duty || (!low && (o !== h || Math.hypot(q.u - p.u, q.v - p.v) > 2.8))) return inp; const home = this.five ? HOME : 0, ru = home - q.u, rv = -q.v, r = Math.hypot(ru, rv) || 1, off = o === h ? Math.min(1, r * 0.6) : Math.min(2.2, r * 0.45);
    const du = q.u + q.vu * 0.12 + ru / r * off - p.u, dv = q.v + q.vv * 0.12 + rv / r * off - p.v, e = Math.hypot(du, dv); if (e > 4) return inp; const a = Math.min(1, e * 2.5) / (e || 1), s = l < 0.2 ? k : (e > 0.9 || !more) && inp.u * du + inp.v * dv < (more ? -0.7 : -0.3) * l * e ? 0 /* so near to his place it is no wish to leave, only a step too far */ : (low && more ? 0.9 : 0.6) * k;
    return { ...inp, u: inp.u * (l < 0.2 ? 0 : 1 - s) + du * a * s, v: inp.v * (l < 0.2 ? 0 : 1 - s) + dv * a * s };
  }
  // Without the ball: a stance, hands up, or, when a shot is in the air, his body between the other one and the basket
  guards(who, inp) {
    const p = this[who], mine = this.has === who, down = p.y === 0 && p.stun <= 0 && !mine, loose = !this.has && !!this.shot, low = down && !!(inp.stance ?? inp.post);
    p.hands = down && !!inp.hands && !!this.has; p.stance = low && !loose && !p.hands; p.quick = this.backed(who) ? SLIDE : 0; const o = loose && low ? this[this.foe(who)] : null, box = !!o && Math.hypot(o.u - p.u, o.v - p.v) < 1.7; if (box && !p.box) this.say('box', who); p.box = box; if (box) p.boxed = this.time;
  }

  // is Duke Bear right behind his back, between him and the basket?
  leaning() { const { F, D } = this, r = this.dist(F) || 1; return this.apart() < 1.05 && ((D.u - F.u) * -F.u + (D.v - F.v) * -F.v) / (r * (this.apart() || 1)) > 0.3; }

  // E with the ball: which dribble move, from where he is heading
  start(wu, wv, len) {
    const { F, D } = this, r = this.dist(F) || 1, iu = -F.u / r, iv = -F.v / r, ahead = len > 0.1 ? wu * iu + wv * iv : 0, across = len > 0.1 ? wv * iu - wu * iv : 0;
    const roll = F.post && this.leaning(); F.post = false; // out of the post he rolls off Duke Bear's back
    const name = whichMove(F, { roll, len, ahead, close: this.apart() < 1.5 }), side = Math.abs(across) > 0.3 ? Math.sign(across) : F.hand, [secs, quick, floor] = MOVES[name], speed = quick * this.tempo;
    // straight at the basket he goes round whichever side of Duke Bear is open
    const past = roll && Math.abs(across) > 0.3 ? side : name === 'spin' ? Math.sign(-((D.v - F.v) * iu - (D.u - F.u) * iv)) || side : side, f = AHEAD[name], q = name === 'back' ? 0 : Math.sqrt(1 - f * f) * past;
    F.move = { name, t: 0, secs, u: (iu * f - iv * q) * speed, v: (iv * f + iu * q) * speed, side: past, from: F.hand }; if (!keeps(name)) F.hand = -F.hand; this.moveT = secs + 0.14; const more = this.chain(F, name); this.say('move', name, 'F', F.combo);
    if (this.apart() < 1.9 && D.y === 0 && D.down <= 0 && this.rnd() < floor * more * this.fresh * this.level.bite) { D.stun = D.down = this.daze(1.15); D.vu = D.vv = 0; this.say('ankles'); }
    else if (roll && D.down <= 0) D.stun = Math.max(D.stun, this.daze(0.3 * this.level.bite)); // he was leaning the wrong way
    else if (this.apart() < 1.9 && name !== 'legs' && D.y === 0 && D.down <= 0 && this.rnd() < 0.6 * more * this.fresh * this.level.bite) { if (name === 'back') D.stun = Math.max(D.stun, this.daze(0.62)); else this.shook(F, D, past, this.daze(0.32)); this.say('shook', 'F', 'D'); } // he falls for it for a moment
    this.fresh *= 0.6;
  }
  trick(dt) {
    const { F } = this, m = F.move; m.t += dt; const k = Math.min(1, m.t / m.secs), e = surge(m.name, k), z = Math.min(1, dt * 16); F.vu += (m.u * e - F.vu) * z; F.vv += (m.v * e - F.vv) * z; F.u += F.vu * dt; F.v += F.vv * dt;
    if (m.name === 'spin') F.twist = m.side * Math.PI * 2 * k * k * (3 - 2 * k); this.turn(F, Math.atan2(-F.v, -F.u), dt);
    if (k >= 1) { F.move = null; F.twist = 0; if (m.name === 'back') { F.vu = F.vv = 0; this.stepped = 0.7; } }
  }
  // how he finishes at the rim: from far out a frog's leap, sideways or in traffic a layup, else one of the dunks
  finish(p, r, wu, wv, away, lane) {
    const w = p === this.D ? 'D' : p === this.F ? 'F' : this.actor, easy = this.eager(w), q = this[this.foe(w)], x = (wv * p.u - wu * p.v) / (r || 1), across = Math.abs(x), near = Math.hypot(q.u - p.u, q.v - p.v) < 1.9 && this.dist(q) < r + 0.1 && q.y < 0.3, base = Math.abs(Math.atan2(p.v, p.u));
    if (base > 0.85 && x * Math.sign(p.v) < -0.15 && wv * Math.sign(p.v) < -0.6) return 'reverse'; // along the end line and under the basket to the far side, not straight at the rim
    if (near && r > 1.3 && across > (easy ? 0.5 : 0.35) && Math.hypot(p.vu, p.vv) > 2.2 * this.tempo) return 'euro';
    if (r >= 2.35) return 'frog';
    if (across > (easy ? 0.75 : 0.6) || (away > 0.3 && r > 0.8)) return 'layup';
    const all = lane ? ['two', 'tomahawk', 'windmill', 'spin360'] : ['two', 'tomahawk'], left = all.filter((s) => s !== this.lastDunk); return (this.lastDunk = left[Math.floor(this.rnd() * left.length)]);
  }

  // ahead with the time nearly up, Duke Bear does not shoot: he dribbles, and keeps away from Fergs
  runOut(dt) {
    const { F, D } = this, near = this.apart(); D.post = false; if (this.plan) this.plan.t = 0;
    if ((this.runT = (this.runT || 0) - dt) <= 0) {
      this.runT = 0.3; let top = -99; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, u = D.u + Math.cos(a) * 2, v = D.v + Math.sin(a) * 2, out = Math.max(0, Math.abs(v) - 6.4, u - 10.5, 1.5 - u), k = Math.min(5, Math.hypot(u - F.u, v - F.v)) - out * 4 + 0.5 * Math.cos(a - (this.runA ?? a)); if (k > top) { top = k; this.runTo = a; } }
      this.runA = this.runTo;
    }
    const go = near < 2.8 ? 1 : 0; this.body(D, dt, Math.cos(this.runA) * go, Math.sin(this.runA) * go, 4.4 * this.level.legs); this.turn(D, go ? this.runA : Math.atan2(F.v - D.v, F.u - D.u), dt);
  }
  duke(dt) {
    const { F, D } = this, r = this.dist(D);
    if (D.slam) { this.soar('D', dt); return; }
    if (this.has === 'D') {
      this.handT -= dt; D.hands = D.stance = false; if (this.misser === 'F' && this.time - this.missedAt < 0.25 && !D.wind && !this.clear && !D.move && r < 9) { this.misser = null; this.plan = { u: 1.2, v: 0, side: this.rnd() < 0.5 ? -1 : 1, t: 0, there: 0 }; D.burst = 0.5; } /* he reached and missed: now is the time to go */ if (D.move) { this.juke(dt); return; }
      if (D.wind) { // going up for a shot
        D.wind += dt; const back = D.fade && D.y > 0; if (back) { D.vu = D.u / (r || 1) * 1.9; D.vv = D.v / (r || 1) * 1.9; } this.body(D, dt, 0, 0, 0); this.turn(D, Math.atan2(-D.v, -D.u), dt);
        if (D.dunk) { if (D.wind > 0.26) { D.wind = 0; D.dunk = false; this.slam('D'); } return; } // the ball goes up first: time to jump
        if (D.wind > 0.2 && D.y === 0 && !D.up) { D.vy = 4; D.y = 0.01; D.up = true; }
        if (D.wind > 0.48) {
          const kind = D.hook ? 'mid' : r < 2.6 ? 'rim' : this.points('D') === 3 ? 'deep' : 'mid', aim = this.level[kind], calm = this.level[`${kind}Calm`], c = this.contest() * (D.fade || D.hook ? 0.65 : 1);
          const base = Math.min(0.99, { rim: 0.88, mid: 0.72, deep: 0.56 }[kind] * aim) * (1 - 0.08 * calm * Math.max(0, r - 7.4)), good = this.rnd() < base * (1 - Math.min(0.95, (kind === 'rim' ? 0.5 : kind === 'deep' ? 0.92 : 0.6) * calm) * c), style = D.hook ? 'hook' : D.fade ? 'fade' : null; D.wind = 0; D.up = D.fade = D.hook = false;
          D.hands = D.stance = false; this.launch('D', good ? (this.rnd() - 0.5) * 0.05 : (this.rnd() < 0.5 ? -1 : 1) * (0.24 + this.rnd() * 0.2 + Math.max(0, 0.7 - aim) * 1.6), good ? 0 : (this.rnd() - 0.5) * 0.3); if (this.shot) this.shot.style = style;
        }
        return;
      }
      if (this.clear) { const a = Math.atan2(D.v, Math.max(D.u, 0.4)); this.plan = { u: Math.cos(a) * 7.3, v: clamp(Math.sin(a) * 7.3, -6.4, 6.4), side: this.plan?.side || 1, t: 0, there: 0 }; }
      if (!this.plan) { const to = this.pick(), a = (this.rnd() - 0.5) * 2.1; this.plan = { u: Math.cos(a) * to, v: Math.sin(a) * to, side: this.rnd() < 0.5 ? -1 : 1, t: 0, there: 0 }; }
      const E = this.endgame('D'); if (E?.hold && !this.clear && (E.kill || this.dist(F) < r + 0.5)) { this.runOut(dt); return; }
      if (E?.three && E.last && Math.hypot(this.plan.u, this.plan.v) < 7.1) { const a = Math.atan2(D.v, Math.max(D.u, 0.4)); this.plan = { ...this.plan, u: Math.cos(a) * 7.3, v: clamp(Math.sin(a) * 7.3, -6.4, 6.4) }; }
      const P = this.plan; P.t += dt;
      let gu = P.u - D.u, gv = P.v - D.v; const L = Math.hypot(gu, gv); gu /= L || 1; gv /= L || 1;
      const fu = F.u - D.u, fv = F.v - D.v, fd = Math.hypot(fu, fv) || 1;
      const wall = fd < 1.35 && F.y < 0.3 && this.dist(F) < r && -(fu * D.u + fv * D.v) / (fd * r) > 0.5; // Fergs stands between him and the basket
      const ahead = (fu * gu + fv * gv) / fd > 0.25;
      if (wall && r < 6 && !P.asked && !this.clear && D.stun <= 0) { P.asked = true; if (this.rnd() < this.level.post) { P.post = D.post = true; P.back = 0; this.say('post', 'D'); } }
      if (P.post) { // his back to the basket, he shoves Fergs towards it; then a dunk, or a hook shot over him
        P.back += dt; this.body(D, dt, -D.u / (r || 1), -D.v / (r || 1), 3.4 * this.level.legs * this.level.bull); this.turn(D, Math.atan2(D.v, D.u), dt);
        if (r < 1.95 && D.u >= -0.05 && D.stun <= 0) { D.post = false; D.dunk = true; D.wind = 0.001; this.say('gather', 'D'); } else if ((P.back > 1.5 || this.clock < 2.2) && r < 6 && D.stun <= 0) { D.post = false; D.hook = true; D.wind = 0.001; this.say('gather', 'D'); } else if (fd > 1.9 || P.back > 2.6 || D.u < -0.05) { P.post = D.post = false; }
        return;
      }
      if (ahead && fd < 1.6 && this.handT <= 0 && D.stun <= 0 && D.y === 0 && L > 0.8) { this.dodge(gu, gv, P.side); return; }
      if (fd < 1.7 && (fu * gu + fv * gv) / fd > 0.25) { const k = 1.3 * (1.9 - fd); gu += -fv / fd * P.side * k; gv += fu / fd * P.side * k; const q = Math.hypot(gu, gv) || 1; gu /= q; gv /= q; }
      this.body(D, dt, L > 0.25 ? gu : 0, L > 0.25 ? gv : 0, 4.2 * this.level.legs * (wall ? this.level.bull : 1)); this.turn(D, Math.atan2(-D.v, -D.u) * (L < 0.6) + Math.atan2(gv, gu) * (L >= 0.6), dt);
      if (D.stun > 0 || this.clear) return;
      if (r < 1.95 && D.u < -0.05) { this.plan = { u: 1.4, v: Math.sign(D.v || 1) * 1.1, side: P.side, t: P.t, there: 0 }; return; } // behind the glass: round to the front first
      if (r < 1.95) { D.dunk = this.apart() > 1.6 || this.rnd() < (wall ? 0.25 : 0.55); D.wind = 0.001; this.say('gather', 'D'); return; }
      if (L < 0.5) P.there += dt;
      if ((P.there && (this.apart() > 1.7 || P.there > 0.55)) || this.clock < 2.2) { D.fade = r > 2.6 && this.apart() < 1.7 && this.rnd() < this.level.fade; D.wind = 0.001; this.say('gather', 'D'); return; }
      if (P.t > 2.6) this.plan = null; // stopped: try something else
      return;
    }
    if (this.has === 'F') {
      // keeps between Fergs and the rim, a moment behind his moves
      const k = 1 - Math.exp(-dt / this.level.lag); this.seen.u += (F.u - this.seen.u) * k; this.seen.v += (F.v - this.seen.v) * k;
      const s = this.seen, d = Math.hypot(s.u, s.v) || 1, three = this.habits.get('F', 'three'), paint = this.habits.get('F', 'paint'), side = this.habits.get('F', 'side') * 0.4 * clamp((d - 2) / 2, 0, 1), gap = this.charge ? 0.95 : F.post ? 0.7 : d > 10.6 ? 2 : clamp(this.level.gap * (1 - (d > 6 ? 0.35 * three : 0) + 0.4 * paint), 0.85, 2.4), q = Math.max(0.5, d - gap) /* closer to somebody who likes to shoot, further off one who likes to drive, and on the side he likes */, gu = s.u / d * q + s.v / d * side - D.u, gv = s.v / d * q - s.u / d * side - D.v, L = Math.hypot(gu, gv), g = Math.min(1, L * 2.5) / (L || 1);
      D.stance = !this.charge && this.apart() < 2 && L < 0.7; D.hands = this.charge > 0.05 && this.apart() < 2.2 && D.stun <= 0 && D.y === 0 && this.level.block > 0.1;
      this.body(D, dt, gu * g, gv * g, (this.charge ? 5 : F.sprint ? 5.5 : 4.6) * this.level.legs); // out at him as soon as he goes up
      this.turn(D, Math.atan2(F.v - D.v, F.u - D.u), dt);
      if (this.leap > 0 && D.stun <= 0 && this.charge && (this.leap -= dt) <= 0 && D.y === 0 && this.apart() < 1.9) { D.vy = JUMP; D.y = 0.01; }
      if (!this.charge && !F.move && D.stun <= 0 && this.apart() < 0.95 && F.y === 0 && this.rnd() < this.level.poke * (this.endgame('F')?.kill ? 2.5 : 1) /* he needs the ball now */ * (F.post ? 0.07 : F.sprint ? 1.2 : 1) * dt) this.swipe();
      return;
    }
    D.hands = D.stance = false;
    // the ball is loose: to where it comes down
    // (he takes a moment to read the bounce, and never reads it quite right)
    const b = this.ball, s = this.shot; if (s.touched) { s.loose = (s.loose || 0) + dt; s.guess ??= [(this.rnd() - 0.5) * this.level.guess, (this.rnd() - 0.5) * this.level.guess]; }
    const l = this.landing(), k = s.touched && b.y > 0.5 && s.loose < 1.6 ? 1 : 0, gu = l.u + (s.guess?.[0] || 0) * k - D.u, gv = l.v + (s.guess?.[1] || 0) * k - D.v, L = Math.hypot(gu, gv), g = Math.min(1, L * 3) / (L || 1);
    const go = !s.touched ? 0.35 : s.loose < this.level.read ? 0 : 1; this.body(D, dt, gu * g * go, gv * g * go, CHASE * this.level.legs); if (s.touched && b.vy < 0 && b.y > 1.6 && b.y < 2.7 && D.y === 0 && D.stun <= 0 && Math.hypot(b.u - D.u, b.v - D.v) < 0.95 && this.rnd() < 7 * this.level.legs * dt) { D.vy = JUMP; D.y = 0.01; } this.turn(D, Math.atan2(b.v - D.v, b.u - D.u), dt);
  }

  // Duke Bear reaches for the ball: he gets it, or misses and is off balance for a moment
  swipe() {
    this.say('reach', 'D'); this.swing('D', 'steal', this.rnd() < this.level.strip);
  }
  // how far from the rim he wants to shoot: more often from where he is good
  pick() {
    const l = this.level, a = [l.rim, l.mid, l.deep].map((x) => (x + 0.05) ** 3), w = [0.42 * a[0], 0.32 * a[1], 0.26 * a[2]]; let q = this.rnd() * (w[0] + w[1] + w[2]);
    if ((q -= w[0]) < 0) return 1.2; if ((q -= w[1]) < 0) return 3.6 + this.rnd() * 1.6; return 7.1 + this.rnd() * l.range;
  }
  // his own dribble moves: past Fergs on one side, and with good hands another one right after it
  dodge(gu, gv, side) {
    const spin = this.rnd() < 0.3, secs = spin ? 0.42 : 0.3, v = this.level.dribble; this.D.move = { name: spin ? 'spin' : 'cross', t: 0, secs, side, u: (gu * 0.55 - gv * side * 0.83) * v, v: (gv * 0.55 + gu * side * 0.83) * v }; this.say('dodge');
  }
  juke(dt) {
    const { F, D } = this, m = D.move; m.t += dt; const k = Math.min(1, m.t / m.secs), e = 1 - 0.5 * k * k; D.vu = m.u * e; D.vv = m.v * e; D.u += D.vu * dt; D.v += D.vv * dt; if (m.name === 'spin') D.twist = m.side * Math.PI * 2 * k * k * (3 - 2 * k);
    this.turn(D, Math.atan2(-D.v, -D.u), dt); if (k < 1 && D.stun <= 0) return;
    D.move = null; D.twist = 0; this.handT = this.level.every; const P = this.plan, r = this.dist(D) || 1;
    if (P && r > 2.2 && this.apart() < 1.5 && this.dist(F) < r && this.rnd() < this.level.combo) { P.side = -m.side; this.dodge(-D.u / r, -D.v / r, P.side); }
  }

  // where a loose ball will be when it is `h` above the floor on its way down
  landing(h = 1.2) { const b = this.ball, t = b.y > h ? (b.vy + Math.sqrt(b.vy * b.vy + 2 * G * (b.y - h))) / G : 0; return { u: b.u + b.vu * t, v: b.v + b.vv * t, t }; }
  // in somebody's hands; it takes a moment to get there from where it was caught or knocked away
  carry(dt = 0) {
    this.hold(); const f = this.from, b = this.ball;
    if (f) { if ((f.k -= dt / 0.16) <= 0) this.from = null; else for (const a of ['u', 'v', 'y']) b[a] += (f[a] - b[a]) * f.k; }
    const g = this[this.has].u > -0.4; for (const box of BOARD) if (this.hit(b, box)) b.u = g ? box[1][0] + BALL_R : box[0][0] - BALL_R; // on his side of the glass
  }
  // dribbled, or held high for a shot
  hold() {
    const p = this[this.has], b = this.ball;
    const kind = this.kin(this.has); if (kind === 'D' && p.slam) { // one arm: swung up beside his head, then over the rim and down
      const k = clamp(p.slam.t, 0, 1), a = Math.min(1, k / 0.55), q = clamp((k - 0.5) / 0.38, 0, 1), w = q * q * (3 - 2 * q), f = p.face + p.twist, c = Math.cos(f), s = Math.sin(f), side = -0.36 * p.hand * (1 - w); let out = 0.42 * (1 - a) + 0.02 * a, up = 0.6 + 0.85 * a;
      if (p.slam.style === 'tomahawk') out -= 0.4 * Math.sin(a * Math.PI * 0.75); // cocked behind his head
      else if (p.slam.style === 'windmill') { const g = Math.PI * (0.4 - 1.4 * clamp(k / 0.62, 0, 1)); out = Math.sin(g) * 0.72; up = 0.73 - Math.cos(g) * 0.72; } // all the way round
      out += (HANG - out) * w; up += (1.45 - up) * w;
      b.u = p.u + c * out - s * side; b.v = p.v + s * out + c * side; b.y = p.y + up - 0.12 * w - Math.max(0, k - 0.88) * 1.9; b.vu = b.vv = b.vy = 0; return;
    }
    if (kind === 'F' && (p.slam || p.move)) { this.show(p, b); return; }
    if (this.versus && p.move) { this.showBear(p, b); return; }
    const up = kind === 'F' ? this.charge > 0 || F_(p) : p.wind > 0 || F_(p), c = Math.cos(p.face + p.twist), s = Math.sin(p.face + p.twist);
    const still = this.phase === 'check' || this.phase === 'inbound' || (this.phase === 'free' && !up), go = clamp(kind === 'D' && !this.versus ? p.wind * 5 : this.charge * 2.6, 0, 1), rise = F_(p) ? 1 : go * go * (3 - 2 * go), h = up ? 0.62 + (HAND[kind] - 0.62) * rise /* from the waist up over his head as he straightens his knees */ : 0.62, swing = p.move && kind === 'D' && p.move.name === 'cross' ? Math.cos(p.move.t / p.move.secs * Math.PI * 2) : 1, bounce = up || still ? 0 : Math.abs(Math.sin(this.time * DRIBBLE)), side = still ? 0 : up ? (kind === 'D' ? -0.33 * p.hand : 0) : -0.34 * p.hand * (kind === 'F' ? 1 : swing), out = kind === 'D' ? (up ? 0.3 : 0.52) : up ? 0.1 : 0.4;
    if (!up && !still) { const n = Math.floor(this.time * DRIBBLE / Math.PI); if (n !== this.beat) { this.beat = n; this.say('dribble', this.has); } }
    b.u = p.u + c * out - s * side; b.v = p.v + s * out + c * side; b.y = up || still ? p.y + (still ? 0.6 : h) : BALL_R + (h - BALL_R) * bounce; b.vu = b.vv = b.vy = 0;
  }
  // the ball during Fergs' moves; `arm` is the angle of the ball arm, 0 down, a quarter turn ahead, a half turn up
  show(p, b) {
    let out, side, y; const m = p.move, s = p.slam, f = p.face + p.twist, ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
    if (m) {
      const k = m.t / m.secs, a = m.from, low = 0.16 + 0.34 * Math.abs(Math.cos(k * Math.PI)); // one hard bounce from hand to hand
      if (m.name === 'spin') { out = 0.3; side = -0.3 * a; y = 0.5; } else if (m.name === 'back') { out = 0.36; side = -0.3 * a; y = 0.2 + 0.36 * k; } else if (m.name === 'hesi') { out = 0.34; side = -0.36 * a; y = 0.2 + 0.5 * Math.sin(k * Math.PI); } else if (m.name === 'inout') { out = 0.42; side = -0.36 * a * (1 - 0.9 * Math.sin(k * Math.PI)); y = low + 0.06; } else if (m.name === 'legs') { out = 0.3 * Math.cos(k * Math.PI) ** 2; side = -0.34 * a * Math.cos(k * Math.PI); y = low; } else { out = (m.name === 'behind' ? -0.36 : 0.42) * Math.sin(k * Math.PI) + 0.12; side = -0.34 * a * Math.cos(k * Math.PI); y = low; }
    } else {
      const k = clamp(s.t, 0, 1), w = ease((k - 0.6) / 0.32), one = s.style !== 'two', drop = Math.max(0, k - 0.9) * 0.6; let arm = Math.PI * 0.98;
      if (s.style === 'windmill') arm = Math.PI * (0.5 - 1.5 * ease(k / 0.72)); else if (s.style === 'tomahawk') arm = Math.PI * (0.45 + 0.75 * ease(k / 0.6)); else if (s.style === 'layup') arm = Math.PI * (0.35 + 0.6 * ease(k / 0.75)); else arm = Math.PI * (0.4 + 0.58 * ease(k / 0.5));
      p.arm = arm; const R = 0.5; out = Math.sin(arm) * R; y = 0.56 - Math.cos(arm) * R; side = one ? -0.24 : 0;
      if (s.style !== 'layup') { out += (0.42 - out) * w; y += (1.14 - y) * w - drop; side *= 1 - w * 0.75; p.arm = arm + ((s.style === 'windmill' ? -Math.PI * 1.2 : Math.PI * 0.8) - arm) * w; } y += p.y;
    }
    const c = Math.cos(f), n = Math.sin(f); b.u = p.u + c * out - n * side; b.v = p.v + n * out + c * side; b.y = Math.max(BALL_R, y); b.vu = b.vv = b.vy = 0;
  }
  fly(dt) {
    const b = this.ball, s = this.shot; if (s) s.t += dt;
    for (let n = Math.max(1, Math.round(dt / STEP)), i = 0; i < n; i++) {
      const was = b.y; b.vy -= G * STEP; b.u += b.vu * STEP; b.v += b.vv * STEP; b.y += b.vy * STEP;
      const knock = (nu, ny, nv, push, e) => { b.u += nu * push; b.y += ny * push; b.v += nv * push; const vn = b.vu * nu + b.vy * ny + b.vv * nv; if (vn < 0) { b.vu -= (1 + e) * vn * nu; b.vy -= (1 + e) * vn * ny; b.vv -= (1 + e) * vn * nv; } return -vn; };
      const d = Math.hypot(b.u, b.v);
      if (d > 1e-4) { // the rim: a ring of iron
        const ru = b.u / d * RIM_R, rv = b.v / d * RIM_R, eu = b.u - ru, ev = b.v - rv, ey = b.y - RIM_Y, q = Math.hypot(eu, ev, ey);
        if (q < BALL_R + 0.01 && q > 1e-6) { const v = knock(eu / q, ey / q, ev / q, BALL_R + 0.01 - q, 0.4); if (s) s.touched = true; if (v > 0.6) this.say('rim', v); }
      }
      for (const box of BOARD) { const h = this.hit(b, box); if (h) { const v = knock(h.n[0], h.n[1], h.n[2], h.push, 0.5); if (s) s.touched = true; if (v > 0.6) this.say('board', v); } }
      if ((this.phase === 'play' || this.phase === 'free') && s && was >= RIM_Y && b.y < RIM_Y && Math.hypot(b.u, b.v) < RIM_R - 0.02) { this.basket(false); }
      if (this.phase === 'scored' && b.y > 2.4 && b.y < RIM_Y) { b.vu *= 0.97; b.vv *= 0.97; b.vy = Math.max(b.vy, -3.2); } // the net holds it back
      if (b.y < BALL_R) { b.y = BALL_R; if (b.vy < -0.5) this.say('bounce', -b.vy); b.vy = -b.vy * 0.72; b.vu *= 0.86; b.vv *= 0.86; if (s) s.touched = true; }
    }
  }
  basket(dunk) { const s = this.shot; this.score[s.who] += s.points; this.scorer = s.who; this.phase = 'scored'; this.wait = 1.7; this.say('score', s.who, s.points, dunk, s.style); }
  loose() {
    const b = this.ball, s = this.shot;
    if (b.u < COURT.back || b.u > COURT.front || Math.abs(b.v) > COURT.side) { this.say('out'); this.check(other(s.who)); return; }
    if (!(s.touched || (b.y < 2.3 && b.vy < 0)) || s.t < 0.3) return;
    const near = []; for (const w of ['F', 'D']) { const p = this[w], d = Math.hypot(p.u - b.u, p.v - b.v), up = p.y > 0.1, more = w === 'D' && !this.versus ? this.level.reach - 0.85 : 0; if (p.stun <= 0 && d < (up ? 1.2 : 0.95) + more && b.y < p.y + (up ? 1.7 : 1.4)) near.push(w); }
    const best = this.board(near); if (!best) return;
    if (best !== s.who) this.clear = best; // it has to go back out past the arc before he may shoot
    this.take(best); this.say('catch', best);
  }
  // Who of those who can reach it gets the rebound? Whoever is nearer, stands nearer to the basket than the others, has them boxed
  // out, is up in the air at the right moment, tall and strong. Between two who are about as well off nobody gets it: it is knocked loose
  grip(w, near) {
    const p = this[w], b = this.ball, up = p.y > 0.1; let k = -Math.hypot(p.u - b.u, p.v - b.v) * 0.8 + (up ? 0.25 + 0.35 * (1 - Math.min(1, Math.abs(p.vy) / 4)) : 0) + this.tall(w) * 0.3 + (this.trait(w, 'rebound') - 1) * 1.3 + (this.trait(w, 'strength') - 1) * 0.12;
    if (p.box) k += 0.4; if (near.some((o) => o[0] !== w[0] && this.dist(this[o]) > this.dist(p) + 0.15)) k += 0.2; return k + this.rnd() * 0.25;
  }
  board(near) {
    const s = this.shot, b = this.ball; if (!near.length || s.free > s.t) return null; const all = near.map((w) => [this.grip(w, near), w]).sort((x, y) => y[0] - x[0]), [top, best] = all[0], two = all.find(([, w]) => w[0] !== best[0]);
    if (two && top - two[0] < 0.18 && b.y > 0.9 && (s.tips || 0) < 2) { s.tips = (s.tips || 0) + 1; s.free = s.t + 0.22; const a = this.rnd() * Math.PI * 2; Object.assign(b, { vu: Math.cos(a) * 2.6 + 0.8, vv: Math.sin(a) * 2.6, vy: 1.5 + this.rnd() * 1.8 }); this.say('tipped', best, two[1]); return null; }
    const p = this[best]; if (best[0] === s.who[0] && p.pressed && p.y > 0.2 && b.y > 1.5 && this.dist(p) < 1.9) { this.putback(best); return null; } // straight back up
    return best;
  }
  // The shoot button still held in the air when he gets the ball right at his own basket: he slams it down, or tips it in
  putback(w) {
    const p = this[w], r = this.dist(p), high = p.y > 0.5 && r < 1.4 && this.trait(w, 'inside') >= 1 && this.rnd() < 0.55 && !this.walled(w); this.take(w); this.say('catch', w, true); p.armed = false; this.armed = false;
    if (high) { this.slam(w, 'two'); const k = Math.asin(Math.min(0.95, p.y / 2.05)) / (Math.PI * 0.55); Object.assign(p.slam, { t: k, from: k, back: true }); this.say('putback', w); return; }
    this.style = 'tip'; this.set = null; this.from = null; const s = this.shotNow(w, 'tip'); this.card(w, s, 'tipped'); this.carry(); this.launch(w, ...(this.rnd() < this.chance(w, s, 1) ? [0, 0] : this.astrayBy(0, 0)));
  }
  // `who` knocks the ball out of the other one's hands and plays on with it
  rob(who) { const o = this[other(who)]; this.clear = this.points(who) === 3 ? null : who; this.take(who); o.stun = who === 'F' ? 0.75 : 0.5; this.say('steal', who); }
  // the ball is now in the hands of `best`
  take(best) {
    const b = this.ball; this.from = { u: b.u, v: b.v, y: b.y, k: 1 }; this.stealT = 0.9; this.leap = 0; this.set = null; for (const w of ['F', 'D']) this[w].box = false; this.stepped = 0;
    this.has = best; this.shot = null; this.clock = CLOCK; this.charge = 0; this.armed = false; this.style = null; this.hopped = false; this.F.move = null; this.F.post = false; this.F.twist = 0; Object.assign(this.D, { move: null, twist: 0, post: false, fade: false, hook: false }); this.handT = 0.5; this.moveT = 0.15; this.plan = null; this.D.wind = 0; this.D.up = this.D.dunk = false; this.seen = { u: this.F.u, v: this.F.v };
  }
}
const F_ = (p) => !!p.slam;
