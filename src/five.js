// Five on five over the whole court: Team Green ('F', 'F1' to 'F4') against Team Duke ('D', 'D1' to 'D4'); who they are and what
// each is good at is in roster.js. A person can play any of the ten. Whoever is not played by a person is played by the computer, through the same buttons a person has. The moves, shots, dunks and the ball are those
// of the one-on-one (match.js, versus.js), which know one basket at the origin: whenever it is Team Duke's turn to act
// the whole court is turned round (`frame`), so that everybody always attacks the origin. Outside of update() everything is
// as Team Green sees it: they attack u = 0, Team Duke u = LONG.
import { Versus } from './versus.js';
import { player, COURT, ARC, IDEAL, BALL_R, G } from './match.js';
import { ROSTER, teamOf, trait } from './roster.js';

export const LONG = 25.5, GOAL = 21, SHOT_CLOCK = 24, THROW_IN = 5; // seconds
export const TEAM = { F: ['F', 'F1', 'F2', 'F3', 'F4'], D: ['D', 'D1', 'D2', 'D3', 'D4'] }, IDS = [...TEAM.F, ...TEAM.D];
const ROOM = 0.72, EDGE = 0.3, LINE = 0.45; // LINE: how far behind the line one stands who throws the ball in
const SPOTS = [[7.9, 0], [6.1, 5.0], [6.1, -5.0], [1.3, 6.7], [1.3, -6.7], [2.6, 2.7], [4.2, -3.1]]; // where they wait for the ball: the top, the wings, the corners, the post and the elbow
const HOME = { PG: [0, 1, 2], SG: [1, 3, 2], SF: [2, 4, 1], PF: [6, 4, 5], C: [5, 6] }, homeOf = (w) => HOME[ROSTER[w].pos]; // and where each of them likes to be
// how good the computer's players are: shooting, how soon they decide, and at stealing and jumping at shots
export const SKILL = { easy: { name: 'Easy', aim: 0.72, think: 1.5, hands: 0.5, jump: 0.55 }, normal: { name: 'Normal', aim: 1, think: 1, hands: 1, jump: 1 }, hard: { name: 'Hard', aim: 1.25, think: 0.75, hands: 1.7, jump: 1.35 } };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const gap = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);
const REST = { u: 0, v: 0, shoot: false, steal: false, post: false, sprint: false };
export { teamOf };
const rival = (t) => (t === 'F' ? 'D' : 'F');
const RUNNING = new Set(['play', 'scored', 'dead', 'inbound']); // everybody may move

export class Five extends Versus {
  constructor(rnd = Math.random, { first = 'F', people = ['F', 'D'], skill = {} } = {}) {
    super(rnd); this.people = people; this.skill = { F: SKILL[skill.F] || SKILL.normal, D: SKILL[skill.D] || SKILL.normal }; this.tip(first);
  }
  get five() { return true; }
  get goal() { return GOAL; }
  get tempo() { return 0.8; }
  get ids() { return IDS; }
  kin(w) { return w === 'F' ? 'F' : 'D'; } // only Mini Fergs is built like Fergs
  trait(w, k) { return trait(w, k); }
  loosely(w) { return this.people.includes(w) ? 0.6 : this.people.includes(this.has) ? 0.3 : 0.42; } // with five on each side somebody always reaches for it
  reset() { this.side = 'F'; this.score = { F: 0, D: 0 }; this.time = 0; this.winner = null; this.phase = 'over'; for (const w of IDS) this[w] ??= player(); }

  // the start: the first team has the ball near the middle
  tip(first) {
    this.side = 'F'; Object.assign(this, { score: { F: 0, D: 0 }, time: 0, winner: null, pass: null, shot: null, clear: null, call: null, ai: {}, men: {}, menT: 0, taker: null, inb: null, grace: 0, from: null, lastTouch: first });
    for (const w of IDS) { Object.assign(this[w], player(), { armed: false, held: 0, base: 0, pressed: false, asked: false, stealT: 0, fresh: 1, breath: 1, winded: false, sprint: false, post: false, fade: false, arm: 0, duty: false, out: false }); this.ai[w] = { t: 0, spot: 0, cut: 5 + this.rnd() * 8 }; }
    this.frame(first);
    TEAM[first].forEach((w, i) => { const n = homeOf(w)[0], s = i ? SPOTS[n] : [10.6, 0]; Object.assign(this[w], { u: s[0] + (i ? 1.5 : 0), v: s[1] * 0.85, face: Math.PI }); this.ai[w].spot = n; });
    TEAM[rival(first)].forEach((w, i) => { const s = i ? SPOTS[homeOf(w)[0]] : [8.6, 0]; Object.assign(this[w], { u: s[0] - 0.6, v: s[1] * 0.62, face: 0 }); });
    this.give(first); this.phase = 'check'; this.wait = 1.4; this.from = null; this.carry(); this.frame('F');
  }

  // turn the court so that team `t` attacks the origin
  frame(t) {
    if (this.side === t) return; const a = t === 'D' ? Math.PI : -Math.PI; this.side = t;
    const at = (o) => { o.u = LONG - o.u; o.v = -o.v; }, way = (o) => { o.vu = -o.vu; o.vv = -o.vv; };
    for (const w of IDS) { const p = this[w]; at(p); way(p); p.face += a; if (p.slam) at(p.slam); if (p.move) { p.move.u = -p.move.u; p.move.v = -p.move.v; } }
    at(this.ball); way(this.ball); if (this.from) at(this.from); if (this.taker) at(this.taker); if (this.inb) at(this.inb); if (this.pass) at(this.pass);
  }
  // do something as team `t` sees the court
  as(t, f) { const was = this.side; this.frame(t); const r = f(); this.frame(was); return r; }

  // ------------------------------------------------------------------ what the one-on-one asks about the other one
  // the one in the way: the one with the ball for a defender, else the nearest opponent, first of all one in the air
  foe(w) {
    if (this.has && teamOf(this.has) !== teamOf(w)) return this.has;
    let best = null, d = 1e9; for (const o of TEAM[rival(teamOf(w))]) { const q = this[o], k = gap(q, this[w]) - (q.y > 0.2 ? 0.6 : 0) + (q.down > 0 ? 3 : 0); if (k < d) { d = k; best = o; } }
    return best;
  }
  apart() { const w = this.actor || this.has || 'F'; return gap(this[w], this[this.foe(w)]); }
  contest() { if (!this.has) return 0; const was = this.actor; this.actor = this.has; const c = super.contest(); this.actor = was; return c; }
  window() { return this.as(teamOf(this.has || 'F'), () => super.window()); }
  say(...e) { if ((e[0] === 'land' || e[0] === 'jump') && !this.people.includes(this.actor)) return; if (e[0] === 'land') e[1] = this.actor; this.events.push(e); }
  points(w) { return this.dist(this[w]) > ARC || Math.abs(this[w].v) > 6.6 ? 3 : 2; }

  // ------------------------------------------------------------------ the ball
  give(w) { // into the hands of `w`
    const b = this.ball, p = this[w]; this.from = { u: b.u, v: b.v, y: b.y, k: 1 };
    Object.assign(this, { has: w, shot: null, pass: null, charge: 0, style: null, hopped: false, moveT: 0.15, stepped: 0, taker: null, call: null, lastTouch: teamOf(w) });
    if (this.team !== teamOf(w)) { this.team = teamOf(w); this.clock = SHOT_CLOCK; this.menT = 0; this.touched = false; }
    if (this.people.includes(w)) this.touched = true;
    for (const o of IDS) this[o].wind = 0;
    Object.assign(p, { armed: false, move: null, twist: 0, post: false }); this.ai[w].t = 0.45 + this.rnd() * 0.5; /* he looks up first */ this.ai[w].shot = null;
  }
  take(w) { this.give(w); for (const o of TEAM[rival(teamOf(w))]) this[o].stealT = Math.max(this[o].stealT || 0, 0.6); }
  rob(w) { const o = this[this.has]; o.slam = o.move = null; o.twist = 0; this.take(w); o.stun = 0.6; this.say('steal', w); }
  basket(dunk) {
    const s = this.shot, t = teamOf(s.who); this.score[t] += s.points; this.scorer = t; this.phase = 'scored'; this.wait = 1.6; this.lastTouch = t; this.say('score', s.who, s.points, dunk, s.style);
    if (this.score[t] < GOAL) this.sendOut(rival(t), { u: COURT.back - LINE, v: this.ball.v < 0 ? -2.1 : 2.1 }); // from behind the line under the basket
  }
  // Team `t` gets the ball, out of bounds: one of them goes to `at`, behind the line, and throws it in. Whoever is near does,
  // but the point guard only if he must: he is the one to bring it up. duty: he goes there by himself, even a person;
  // out: he may be off the court, until he is back on it
  sendOut(t, at) {
    if (this.team !== t) { this.team = t; this.clock = SHOT_CLOCK; this.touched = false; } else this.clock = Math.max(this.clock, 14); // still theirs: the clock is not set back
    this.menT = 0; this.call = null; for (const o of IDS) this[o].duty = false;
    const far = (w) => gap(this[w], at) + ({ PG: 5, SG: 1.5 }[ROSTER[w].pos] || 0), w = [...TEAM[t]].sort((a, b) => far(a) - far(b))[0]; this.taker = { w, ...at }; Object.assign(this[w], { duty: true, out: true });
  }
  award(t) {
    this.phase = 'dead'; this.wait = 1; const b = this.ball, end = b.u < COURT.back || b.u > LONG - COURT.back, right = b.u > LONG / 2, side = b.v < 0 ? -1 : 1; this.inb = null; this.has = null; this.shot = this.pass = null; this.charge = 0; for (const w of IDS) this[w].wind = 0;
    this.sendOut(t, end ? { u: right ? LONG - COURT.back + LINE : COURT.back - LINE, v: side * clamp(Math.abs(b.v), 2.1, 6) } : { u: clamp(b.u, COURT.back + 1.2, LONG - COURT.back - 1.2), v: side * (COURT.side + LINE) }); b.vu = b.vv = b.vy = 0;
  }

  // He throws to where the other one will be if he runs on. The further, the slower to arrive and the less exact; with
  // somebody in his face, or on the run, it is worse still.
  // `spot`: thrown to that place instead, for `to` to run to
  throwTo(w, to, spot = null) {
    const p = this[w], b = this.ball, q = this[to], d = gap(p, spot || q), T = Math.max(clamp(d / (11 + clamp((d - 8) * 0.25, 0, 3)), 0.2, 2), spot ? Math.min(1.5, gap(q, spot) / 5.5) : 0); this.has = null; this.charge = 0; this.hopped = false; this.style = null; p.wind = 0; p.armed = false; p.post = false;
    const off = (0.1 + 0.0075 * d * d) / this.trait(w, 'pass') * (this.room(w) < 1.3 ? 1.4 : 1) * (Math.hypot(p.vu, p.vv) > 3.5 ? 1.2 : 1), miss = () => (this.rnd() + this.rnd() - 1) * 2.45 * off, lead = Math.min(T, 1) * 0.85;
    b.y = Math.max(b.y, 0.6); const at = spot || { u: q.u + q.vu * lead, v: q.v + q.vv * lead };
    this.pass = { by: w, to, t: 0, T, far: d, spot: !!spot, u: clamp(at.u, COURT.back + 0.4, LONG - COURT.back - 0.4) + miss(), v: clamp(at.v, -COURT.side + 0.4, COURT.side - 0.4) + miss(), tried: [], loose: false, out: this.phase === 'inbound' };
    if (this.phase === 'inbound') { this.phase = 'play'; this.inb = null; p.duty = false; this.grace = 0.5; }
    b.vy = (0.95 - b.y) / T + G * T / 2; this.say('pass', w, to);
  }
  // It flies where it was thrown. The one it is meant for has to be there; the others may pick it off or tip it, the more
  // easily the longer it hangs in the air; and one that nobody catches is anybody's.
  passing(dt) {
    const b = this.ball, s = this.pass, q = this[s.to]; s.t += dt;
    if (!s.loose) {
      const left = s.T - s.t; if (left > 0.05) { const near = s.spot ? 0 : Math.max(0, 2.2 - s.far * 0.2) * dt, d = gap(q, s) || 1, k = Math.min(1, near / d); s.u += (q.u - s.u) * k; s.v += (q.v - s.v) * k; b.vu = (s.u - b.u) / left; b.vv = (s.v - b.v) / left; } // a short one is easily put right
    }
    b.u += b.vu * dt; b.v += b.vv * dt; b.y += (b.vy - G * dt / 2) * dt; b.vy -= G * dt;
    if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy) * 0.62; b.vu *= 0.7; b.vv *= 0.7; if (!s.loose) this.astray(); }
    const off = b.u < COURT.back || b.u > LONG - COURT.back || Math.abs(b.v) > COURT.side; if (!off) s.out = false; // one that is thrown in starts outside
    if (off && (!s.out || s.t > 1)) { this.say('out'); this.award(rival(this.lastTouch)); return; }
    if (s.loose) {
      let best = null, d = 0.95; if (s.t > s.free) for (const w of IDS) { const p = this[w], k = gap(p, b); if (p.stun <= 0 && b.y < p.y + 1.4 && k < d) { d = k; best = w; } }
      if (best) { this.take(best); this.say('loose', best); } return;
    }
    if (s.t > 0.08) for (const w of TEAM[rival(teamOf(s.by))]) {
      const p = this[w]; if (p.stun > 0 || s.tried.includes(w) || gap(p, b) > 0.65 || b.y > p.y + 1.45) continue; s.tried.push(w);
      const own = this.people.includes(w), read = clamp((s.t - 0.55) * 0.5, 0, 0.35), k = clamp((own ? 0.55 : 0.08 * this.skill[teamOf(w)].hands + read) * this.trait(w, 'steal'), 0, 0.9), r = this.rnd();
      if (r < k) { this.take(w); this.say('steal', w); return; }
      if (r < k + 0.04 + read * 0.3) { this.lastTouch = teamOf(w); b.vu = b.vu * 0.3 + (this.rnd() - 0.5) * 4; b.vv = b.vv * 0.3 + (this.rnd() - 0.5) * 4; b.vy = 1 + this.rnd() * 2; this.astray(); return; } // tipped
    }
    if (s.t > 0.12 && q.stun <= 0 && gap(q, b) < 0.9 && b.y < q.y + 1.5) {
      if (this.rnd() < clamp((s.far - 9) * 0.025, 0, 0.25)) { b.vu *= 0.25; b.vv *= 0.25; b.vy = 1.5; this.lastTouch = teamOf(s.to); this.astray(); } else { this.take(s.to); this.say('caught', s.to); } // a long one may slip through his hands
    } else if (s.t > s.T + 0.12) this.astray();
  }
  astray() { const s = this.pass; s.loose = true; s.free = s.t + 0.15; this.say('astray', s.to); }
  // a pass that was pointed out: at somebody of his team, or at a place, for whoever of them is nearest to it
  direct(w, { to, u, v }) {
    const mine = TEAM[teamOf(w)].filter((o) => o !== w); if (mine.includes(to)) { this.throwTo(w, to); return; }
    if (!Number.isFinite(u) || !Number.isFinite(v)) return; const spot = { u: clamp(u, COURT.back + 0.4, LONG - COURT.back - 0.4), v: clamp(v, -COURT.side + 0.4, COURT.side - 0.4) };
    const best = mine.sort((a, b) => gap(this[a], spot) - gap(this[b], spot))[0]; if (gap(this[best], spot) < 1.3) this.throwTo(w, best); else this.throwTo(w, best, spot);
  }
  // the best one to throw to: where the stick points, else whoever is best off
  target(w, u, v) {
    const p = this[w], l = Math.hypot(u, v); let best = null, top = -1e9;
    for (const o of TEAM[teamOf(w)]) if (o !== w) {
      const q = this[o], d = gap(p, q) || 1, k = l > 0.3 ? ((q.u - p.u) * u + (q.v - p.v) * v) / (d * l) * 2.2 - d * 0.05 : this.value(o) + this.lane(p, q) * 0.4 - Math.max(0, d - 9) * 0.06; if (k > top) { top = k; best = o; }
    }
    return best;
  }
  loose() {
    const b = this.ball, s = this.shot;
    if (b.u < COURT.back || b.u > LONG - COURT.back || Math.abs(b.v) > COURT.side) { this.say('out'); this.award(rival(this.lastTouch)); return; }
    if (!(s.touched || (b.y < 2.3 && b.vy < 0)) || s.t < 0.3) return;
    let best = null, bd = 9;
    for (const w of IDS) { const p = this[w], d = gap(p, b), up = p.y > 0.1, big = this.trait(w, 'rebound'), q = d - (up ? 0.45 : 0.1) - (big - 1) * 1.5; if (p.stun <= 0 && d < (up ? 1.2 : 0.95) * big && b.y < p.y + (up ? 1.7 : 1.4) && q < bd) { best = w; bd = q; } }
    if (!best) return; const own = teamOf(best) === teamOf(s.who); this.take(best); if (own) this.clock = Math.max(this.clock, 14); this.say('catch', best, own);
  }

  // ------------------------------------------------------------------ one moment; inp: { F, D }, null for a player nobody plays
  update(dt, inp) {
    this.time += dt; this.actor = null;
    if (this.phase === 'check') { if ((this.wait -= dt) <= 0) this.phase = 'play'; this.as(teamOf(this.has), () => this.carry()); return; }
    if (this.phase === 'over') return;
    this.step(dt, inp); this.actor = null; this.frame('F');
  }
  step(dt, inp) {
    this.grace -= dt; this.menT -= dt; if (this.call && (this.call.t -= dt) <= 0) this.call = null; if (this.menT <= 0) this.match();
    if (this.phase === 'scored' || this.phase === 'dead') this.restart(dt); if (this.phase === 'over') return;
    if (this.phase === 'play' && this.has && (this.clock -= dt) <= 0 && !this[this.has].slam && !this.charge) { this.say('clock', this.has); this.award(rival(teamOf(this.has))); }
    if (this.phase === 'inbound' && (this.inb.t -= dt) <= 0) { const { w, u, v } = this.inb; this.say('slow', w); Object.assign(this.ball, { u, v }); this.award(rival(teamOf(w))); }
    const first = this.has ? teamOf(this.has) : this.rnd() < 0.5 ? 'F' : 'D';
    for (const t of [first, rival(first)]) {
      this.frame(t);
      for (const w of TEAM[t]) {
        const p = this[w], own = this.people.includes(w), i = own ? this.local(inp[w] || REST) : this.think(w, dt);
        this.press(p, i, dt); this.actor = w; this.person(w, dt, i); p.wind = this.has === w ? this.charge : 0; p.fade = p.wind > 0 && this.style === 'fade';
      }
    }
    this.actor = null; this.collide(dt);
    if (this.phase === 'dead') return;
    if (this.pass) { this.passing(dt); return; }
    this.frame(this.has ? teamOf(this.has) : this.shot ? teamOf(this.shot.who) : this.side);
    if (this.has) this.carry(dt); else if (this.shot) { this.fly(dt); if (this.phase === 'play' && !this.has) this.loose(); }
  }
  local(i) { return this.side === 'D' ? { ...i, u: -i.u, v: -i.v, look: i.look == null ? null : i.look + Math.PI, pass: i.pass && { to: i.pass.to, u: LONG - i.pass.u, v: -i.pass.v } } : i; }
  press(p, i, dt) { if (i.held !== undefined) p.held = i.held; else if (i.shoot) p.held = p.pressed ? p.held + dt : 0; p.pressed = i.shoot; if (!i.shoot) p.armed = true; }
  // after a basket or a dead ball
  restart(dt) {
    this.wait -= dt; if (this.wait > 0) return;
    if (this.phase === 'scored' && Math.max(this.score.F, this.score.D) >= GOAL) { this.phase = 'over'; this.winner = this.score.F > this.score.D ? 'F' : 'D'; this.say('over', this.winner); return; }
    const s = this.taker, p = this[s.w]; if (!s.told) { s.told = true; this.say('takes', s.w); }
    if (gap(p, s) > 0.15 && this.wait > -6) return;
    Object.assign(p, { u: s.u, v: s.v, vu: 0, vv: 0 }); this.phase = 'inbound'; this.give(s.w); this.inb = { w: s.w, u: s.u, v: s.v, t: THROW_IN }; this.ai[s.w].t = 1 + this.rnd() * 0.8; this.say('inbound', s.w);
  }

  // a click passes, or asks for the ball, and so does the button that posts up in the one-on-one
  person(w, dt, i) {
    const p = this[w], ask = (i.post && !p.asked) || !!i.pass; p.asked = !!i.post; i = { ...i, post: false };
    if (this.phase !== 'play') i.shoot = i.steal = false; const throwIn = this.phase === 'inbound';
    if (this.grace > 0) i.steal = i.steal && this.has === w;
    if (ask && (this.phase === 'play' || throwIn)) {
      if (this.has === w && !p.slam && !p.move && p.stun <= 0) { if (i.pass) this.direct(w, i.pass); else this.throwTo(w, this.target(w, i.u, i.v)); return; }
      if (this.has && teamOf(this.has) === teamOf(w)) { this.call = { w, t: 1.5 }; this.say('call', w); }
    }
    if (p.duty) { const g = this.taker?.w === w ? this.go(p, this.taker.u, this.taker.v, 0.1) : REST; i.u = g.u; i.v = g.v; i.sprint = false; } // to his place behind the line, and there he stays
    super.person(w, dt, i);
  }

  // they are solid; `only`: just this one is moved
  collide(dt, only = null) {
    const inside = (p) => {
      if (p.out) { // who throws the ball in is off the court, and afterwards steps back onto it
        const u = clamp(p.u, COURT.back + EDGE, LONG - COURT.back - EDGE), v = clamp(p.v, -COURT.side + EDGE, COURT.side - EDGE), d = Math.hypot(u - p.u, v - p.v), k = p.duty || !d ? 0 : Math.min(1, 2.6 * dt / d);
        if (!p.duty && d < 0.02) p.out = false; p.u = clamp(p.u + (u - p.u) * k, COURT.back - LINE, LONG - COURT.back + LINE); p.v = clamp(p.v + (v - p.v) * k, -COURT.side - LINE, COURT.side + LINE); return;
      }
      p.u = clamp(p.u, COURT.back + EDGE, LONG - COURT.back - EDGE); p.v = clamp(p.v, -COURT.side + EDGE, COURT.side - EDGE); };
    for (let n = 0; n < 3; n++) for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
      const a = IDS[i], b = IDS[j]; if (only && a !== only && b !== only) continue; const p = this[a], q = this[b], du = p.u - q.u, dv = p.v - q.v, d = Math.hypot(du, dv); if (d >= ROOM || Math.abs(p.y - q.y) > 1.1) continue;
      // one in flight, or with the ball, is not shoved about so easily
      const firm = (w, o) => (o.slam || o.duty ? 9 : this.has === w ? 2 : 1) * this.trait(w, 'strength'), k = firm(a, p), l = firm(b, q), push = Math.min(ROOM - d, n ? 1 : dt * 9), nu = d > 1e-3 ? du / d : 0, nv = d > 1e-3 ? dv / d : 1, f = l / (k + l);
      if (!only || a === only) { p.u += nu * push * f; p.v += nv * push * f; } if (!only || b === only) { q.u -= nu * push * (1 - f); q.v -= nv * push * (1 - f); }
    }
    for (const w of only ? [only] : IDS) { const p = this[w]; inside(p); const was = this.side; this.offGlass(w); this.frame(rival(was)); this.offGlass(w); this.frame(was); }
  }

  // ------------------------------------------------------------------ the computer's players
  // who guards whom: the shortest ways, and the two people each other
  match() {
    this.menT = 1.2; const pairs = [], t = this.team || 'F', own = (w) => this.people.includes(w);
    for (const d of TEAM[rival(t)]) for (const a of TEAM[t]) pairs.push([gap(this[d], this[a]) - (own(d) && own(a) ? 6 : 0) - (ROSTER[d].pos === ROSTER[a].pos ? 1 : 0) - (this.men[d] === a ? 1.2 : 0), d, a]);
    pairs.sort((x, y) => x[0] - y[0]); const men = {}, taken = new Set(); for (const [, d, a] of pairs) if (!men[d] && !taken.has(a)) { men[d] = a; taken.add(a); } this.men = men;
  }
  // is the way between two places free of the other team? 0 to 1
  lane(p, q, t = this.side) {
    let k = 1; const du = q.u - p.u, dv = q.v - p.v, L = du * du + dv * dv || 1;
    for (const o of TEAM[rival(t)]) { const e = this[o], f = clamp(((e.u - p.u) * du + (e.v - p.v) * dv) / L, 0.08, 1), d = Math.hypot(p.u + du * f - e.u, p.v + dv * f - e.v); k = Math.min(k, clamp((d - 0.45) / 0.8, 0, 1)); }
    return k;
  }
  // how much room somebody has
  room(w) { let d = 9; for (const o of TEAM[rival(teamOf(w))]) d = Math.min(d, gap(this[o], this[w])); return d; }
  // the chance of a bot to make a shot from where he is
  odds(w) {
    const r = this.dist(this[w]), base = r < 2.3 ? 0.8 : r < 5 ? 0.54 : r < 7.4 ? 0.44 : 0.44 - (r - 7.4) * 0.2;
    return clamp(base * this.trait(w, r < 2.3 ? 'inside' : r > ARC ? 'three' : 'mid') * this.skill[teamOf(w)].aim * (1 - 0.55 * clamp((2.3 - this.room(w)) / 1.5, 0, 1)), 0, 0.93);
  }
  value(w) { return this.odds(w) * this.points(w); }

  go(p, u, v, stop = 0.25, fast = false, pace = 1) { const du = u - p.u, dv = v - p.v, d = Math.hypot(du, dv); if (d < stop) return { ...REST }; const k = Math.min(1, d / 0.8) / d * pace; return { ...REST, u: du * k, v: dv * k, sprint: fast && d > 3 }; }

  // what bot `w` presses now. His team attacks the origin
  think(w, dt) {
    const p = this[w], a = this.ai[w], t = teamOf(w); a.t -= dt;
    if (p.duty) { if (this.phase === 'inbound' && this.has === w) this.throwIn(w, p, a); return { ...REST }; }
    if (this.team === t && this.phase !== 'play' && (this.taker || this.inb)) { const n = TEAM[t].filter((o) => !this[o].duty && !this.people.includes(o)).indexOf(w); if (n === 0 || n === 1) return this.comeFor(w, p, a, n); }
    if (this.has === w) return this.handle(w, p, a, dt);
    a.shot = null;
    const s = this.pass; if (s && !s.loose && s.to === w) return this.go(p, s.u, s.v, 0.15, true);
    if (s && this.phase === 'play' && (s.loose || (s.T > 0.65 && s.t > 0.3 && teamOf(s.by) !== t))) { // a ball on the floor, or one long in the air: the nearest two go for it
      const b = this.ball, l = s.loose ? { u: b.u + b.vu * 0.25, v: b.v + b.vv * 0.25 } : s, me = gap(p, l); if (TEAM[t].filter((o) => o !== w && gap(this[o], l) < me).length < 2) return this.go(p, l.u, l.v, 0.1, true);
    }
    if (this.phase === 'play' && !this.has && !this.pass) { // a rebound: two of each team go for it
      const l = this.landing(1.3), mine = TEAM[t].map((o) => [o, gap(this[o], l)]).sort((x, y) => x[1] - y[1]), rank = mine.findIndex((x) => x[0] === w);
      if (rank < 2) { const b = this.ball, i = this.go(p, l.u, l.v, 0.15, true); if (this.shot?.touched && b.vy < 0 && b.y > 1.5 && b.y < 2.7 && gap(p, b) < 1 && p.armed && this.rnd() < 6 * dt) i.shoot = true; return i; }
    }
    return this.team === t ? this.support(w, p, a, dt) : this.guard(w, p, a, dt);
  }
  // the ball is thrown in: to whoever is free, first of all the point guard; the longer it takes, the less he waits for a better chance
  throwIn(w, p, a) {
    if (a.t > 0) return; a.t = 0.2; const mates = TEAM[teamOf(w)].filter((o) => o !== w), left = this.inb.t; let best = null, top = -9;
    for (const o of mates) { const q = this[o], d = gap(p, q), k = this.lane(p, q) + Math.min(this.room(o), 3) / 3 - Math.max(0, d - 3) * 0.1 + (ROSTER[o].pos === 'PG' ? 0.35 : 0) + (this.people.includes(o) ? 0.25 : 0) + (this.call?.w === o ? 0.5 : 0); if (k > top) { top = k; best = o; } }
    if (top > 1.7 - (THROW_IN - left) * 0.2 || left < 1.3) this.throwTo(w, best);
  }
  // two of them come to where the ball is thrown in, and get free of whoever guards them
  comeFor(w, p, a, n) {
    if (a.t <= 0 || !a.free) {
      a.t = 0.6 + this.rnd() * 0.4; const s = this.taker || this.inb, end = Math.abs(s.v) <= COURT.side, way = end ? (s.u < LONG / 2 ? 0 : Math.PI) : s.v > 0 ? -Math.PI / 2 : Math.PI / 2, near = TEAM[teamOf(w)].filter((o) => o !== w); let top = -1e9;
      for (const r of n ? [4.6, 6] : [2.8, 3.8]) for (const f of [-0.95, -0.4, 0.2, 0.75]) {
        const c = { u: clamp(s.u + Math.cos(way + f) * r, COURT.back + 0.6, LONG - COURT.back - 0.6), v: clamp(s.v + Math.sin(way + f) * r, -COURT.side + 0.6, COURT.side - 0.6) }; let e = 3; for (const o of TEAM[rival(teamOf(w))]) e = Math.min(e, gap(this[o], c));
        const k = e - gap(p, c) * 0.3 - (near.some((o) => gap(this[o], c) < 1.8) ? 2 : 0); if (k > top) { top = k; a.free = c; }
      }
    }
    return this.go(p, a.free.u, a.free.v, 0.25, true, this.phase === 'inbound' ? 1 : 0.85);
  }
  // without the ball, his team has it
  support(w, p, a, dt) {
    const lurk = this.ball.u < LONG - 11 && TEAM[rival(teamOf(w))].find((o) => this[o].u > LONG - 11); // one of the others waits at their basket: somebody stays back with him
    if (lurk) { const q = this[lurk], me = gap(p, q); if (!TEAM[teamOf(w)].some((o) => o !== w && o !== this.has && !this.people.includes(o) && gap(this[o], q) < me)) return this.go(p, Math.min(LONG - 0.8, q.u + (LONG - q.u) * 0.3), q.v * 0.75, 0.3, true); }
    a.cut -= dt; if (a.cut < 0 && this.phase === 'play') { if (!a.side) a.side = p.v > 0 ? -1 : 1; if (a.cut < -1.7 || this.dist(p) < 1.6) { a.cut = 7 + this.rnd() * 8; a.side = 0; } else if (this.dist(p) < 9) return this.go(p, 1.1, a.side * 0.9, 0.3, true); }
    if (a.t <= 0) { // the nearest place that nobody has
      a.t = 0.9 + this.rnd() * 0.6; const was = a.spot, taken = new Set(TEAM[teamOf(w)].filter((o) => o !== w && !this.people.includes(o) && o !== this.has).map((o) => this.ai[o].spot)), busy = TEAM[teamOf(w)].filter((o) => o !== w && (o === this.has || this.people.includes(o))); let best = a.spot, d = 1e9;
      SPOTS.forEach(([u, v], i) => { if (taken.has(i)) return; const k = gap(p, { u, v }) - (i === a.spot ? 3 : 0) - (homeOf(w).includes(i) ? 3.5 : 0) + (busy.some((o) => gap(this[o], { u, v }) < 2.3) ? 8 : 0); if (k < d) { d = k; best = i; } }); a.spot = best; if (best !== was || a.du === undefined) { a.du = (this.rnd() - 0.5) * 1.1; a.dv = (this.rnd() - 0.5) * 1.1; }
    }
    const s = SPOTS[a.spot]; return this.go(p, s[0] + (a.du || 0), s[1] + (a.dv || 0) * 0.5, 0.35, this.dist(p) > this.dist(this.ball) + 5, this.dist(p) > 9 ? 0.9 : 0.72); // once in front of the basket they take their time
  }
  // with the ball
  handle(w, p, a, dt) {
    if (p.slam || p.move) return { ...REST };
    const r = this.dist(p) || 1, sk = this.skill[teamOf(w)], room = this.room(w), late = this.clock < 5, mates = this.people.filter((o) => teamOf(o) === teamOf(w)), mate = mates.includes(this.call?.w) ? this.call.w : null;
    if (this.charge || a.shot) { // the shot goes on until it is let go
      if (!a.shot) a.shot = { at: IDEAL }; if (this.charge >= a.shot.at) { a.shot = null; return { ...REST }; } if ((a.shot.t = (a.shot.t || 0) + dt) > 1.4) a.shot = null; return { ...REST, shoot: true };
    }
    if (mate && a.t < 0.45 && gap(p, this[mate]) < 12 && this.lane(p, this[mate]) > 0.35) { this.throwTo(w, mate); return { ...REST }; }
    const o = this[this.foe(w)], in_ = -(p.vu * p.u + p.vv * p.v) / r / this.tempo, gone = SHOT_CLOCK - this.clock, away = !TEAM[rival(teamOf(w))].some((q) => this.dist(this[q]) < r); // away: nobody is left before him
    if (this.grace <= 0 && p.armed && p.y === 0 && (r < 2.0 || (r < 3.1 && in_ > 3.5 && gap(o, p) > 1.3))) return { ...REST, u: a.lay ? p.v / r : -p.u / r, v: a.lay ? -p.u / r : -p.v / r, shoot: true };
    if (a.t <= 0) {
      a.t = (0.75 + this.rnd() * 0.65) * sk.think; a.move = false; a.lay = this.rnd() < 0.45;
      const mine = r < 9 ? this.value(w) : 0, bar = late ? 0.2 : 1.15 - 0.036 * gone;
      let best = null, top = 0; for (const q of TEAM[teamOf(w)]) if (q !== w) { const e = this[q], d = gap(e, p), far = this.dist(e), lead = r > 11 && ROSTER[q].pos === 'PG' ? 0.4 : 0; /* the point guard brings it up */ if (d < 1.6 || d > 11) continue; const k = ((far < 9.5 ? this.value(q) : 0.25) + lead + (mates.includes(q) ? (this.touched ? 0.22 : 0.6) : 0)) * (0.25 + 0.75 * this.lane(p, e)) * clamp(1.3 - d * 0.06, 0.5, 1) * (far < 3.6 && 'PFC'.includes(ROSTER[q].pos) ? 1.4 : 1); /* the big ones get it under the basket */ if (k > top) { top = k; best = q; } }
      if (mine > bar && r < 8.6 && r > 2 && this.grace <= 0) { // up it goes: on time, or not quite
        const good = this.rnd() < this.odds(w), e = 0.13 + this.rnd() * 0.12; a.shot = { at: good ? IDEAL - 0.008 : IDEAL + (this.rnd() < 0.5 ? -e : e) }; return { ...REST, shoot: true };
      }
      if (best && this.grace < 0.8 && (top > mine + 0.28 || (mates.includes(best) && !this.touched) || this.rnd() < (r < 9.5 && r > 4 ? 0.3 : 0.08)) && this.lane(p, this[best]) > (late ? 0.35 : 0.5) && this.rnd() < 0.7) { this.throwTo(w, best); return { ...REST }; }
      a.way = r > 10 ? 0 : (this.rnd() - 0.5) * 1.2; a.move = r < 9 && room < 1.5 && this.rnd() < 0.16; a.drive = late || r > 8.5 || away || this.rnd() < 0.06 + 0.026 * gone; // first they pass it round, then somebody goes
    }
    // towards the basket, round whoever is in the way
    let u = -p.u / r, v = -p.v / r; if (!a.drive) { const s = p.v > 0 ? -1 : 1; u = r < 6.5 ? 0.35 : -0.1; v = s * 0.5; }
    for (const q of TEAM[rival(teamOf(w))]) { const e = this[q], d = gap(e, p); if (d < 1.9 && d > 0.01 && (e.u - p.u) * u + (e.v - p.v) * v > 0) { const side = Math.sign((e.u - p.u) * v - (e.v - p.v) * u) || 1, k = (1.9 - d) * 0.75; const nu = u - v * side * k, nv = v + u * side * k; u = nu; v = nv; } }
    const f = a.way || 0; const L = Math.hypot(u, v) || 1; const pace = away || late || (r < 9 && a.drive) ? 1 : r > 9 ? 0.85 : 0.6; /* he walks it up, unless the way is free */ return { ...REST, u: (u / L * Math.cos(f * 0.5) - v / L * Math.sin(f * 0.5)) * pace, v: (v / L * Math.cos(f * 0.5) + u / L * Math.sin(f * 0.5)) * pace, steal: a.move && this.moveT <= 0 && !!(a.move = !a.move, true), sprint: p.breath > 0.4 && (r > 9 ? away || late : a.drive && this.lane(p, { u: 0, v: 0 }) > 0.6) };
  }
  // on defence; the basket behind him is at LONG
  guard(w, p, a, dt) {
    const sk = this.skill[teamOf(w)], man = this[this.men[w] || TEAM[rival(teamOf(w))][0]], ball = this.has ? this[this.has] : this.pass ? this[this.pass.to] : this.ball, home = { u: LONG, v: 0 }, h = this.has, on = h && this.men[w] === h; let m = man, close = on || (this.pass && this.men[w] === this.pass.to);
    if (h && !on && this[h].u > LONG - 6) { // somebody got past: the nearest one who is free helps
      const d1 = TEAM[teamOf(w)].filter((o) => o !== w && this.men[o] === h).some((o) => gap(this[o], this[h]) < 1.6 && this[o].down <= 0); const me = gap(p, this[h]);
      if (!d1 && !TEAM[teamOf(w)].some((o) => o !== w && this.men[o] !== h && gap(this[o], this[h]) < me)) { m = this[h]; close = true; }
    }
    const d = gap(m, home) || 1, sag = close ? (m.duty ? 1.5 : 0.95) : clamp(gap(m, ball) * 0.36, 1, 4), k = Math.min(sag, d * 0.8) / d; let u = m.u + (LONG - m.u) * k, v = m.v * (1 - k); if (!close) { u += (ball.u - u) * 0.1; v += (ball.v - v) * 0.12; }
    if (h && !close && d < 4.5) { const l = gap(ball, m) || 1; u = m.u + (ball.u - m.u) / l * 0.8; v = m.v + (ball.v - m.v) / l * 0.8; } // one who waits under the basket: in front of him, in the way of the pass
    if (u < LONG - 11) { u = LONG - 9.5; v *= 0.7; } // he does not chase them over the whole court
    const i = this.go(p, u, v, close ? 0.12 : 0.3, true, close || gap(p, { u, v }) > 1.6 ? 1 : 0.7);
    if (h && this.phase === 'play') {
      const q = this[h], near = gap(p, q);
      if ((this.charge > 0.12 || q.slam) && near < 2) { if (a.seen !== h) { a.seen = h; a.leap = this.rnd() < (q.slam ? 0.3 : 0.62) * sk.jump * Math.min(1.25, this.trait(w, 'block')) ? 0.05 + this.rnd() * 0.22 : 9; } if ((a.leap -= dt) <= 0) { i.shoot = true; a.leap = 9; } } else if (!this.charge && !q.slam) a.seen = null;
      if (near < 1.25 && !this.charge && this.rnd() < 0.08 * sk.hands * this.trait(w, 'steal') * dt) i.steal = true;
    }
    return i;
  }

  // ------------------------------------------------------------------ for the other end of a connection
  // the two people whole, the others in short
  state() {
    const { ball, people, has, charge, style, phase, winner, time, clock, clear, score, stepped, moveT, hopped, grace } = this, cut = (x) => Math.round(x * 100) / 100;
    const o = IDS.filter((w) => !people.includes(w)).map((w) => { const p = this[w]; return [...NUMS.map((k) => cut(p[k] || 0)), p.slam ? [p.slam.style, cut(p.slam.t)] : 0, p.move ? p.move.name : 0]; });
    return { people, ...Object.fromEntries(people.map((w) => [w, this[w]])), ball, has, charge, style, phase, winner, time, clock, clear, shot: this.shot, score, stepped, moveT, hopped: !!hopped, grace, o, pass: this.pass && { by: this.pass.by, to: this.pass.to, u: cut(this.pass.u), v: cut(this.pass.v), T: cut(this.pass.T), loose: this.pass.loose }, inb: this.inb && { w: this.inb.w, u: cut(this.inb.u), v: cut(this.inb.v), t: cut(this.inb.t) } };
  }
}
const NUMS = ['u', 'v', 'y', 'vu', 'vv', 'face', 'twist', 'hand', 'arm', 'down', 'stun', 'sprint', 'wind', 'fade'];
// what state() put in short, whole again
export function unpack(m) {
  const { o, ...rest } = m; IDS.filter((w) => !m.people.includes(w)).forEach((w, i) => {
    const a = o[i], p = player(); NUMS.forEach((k, j) => { p[k] = a[j]; }); p.sprint = !!p.sprint; p.fade = !!p.fade; const [s, v] = a.slice(NUMS.length); p.slam = s ? { style: s[0], t: s[1], u: 0, v: 0 } : null; p.move = v ? { name: v, t: 0, secs: 1, u: 0, v: 0 } : null; rest[w] = p;
  });
  return rest;
}

// for predict.js: the match at the guest's end, of which only his own player is moved on
export class FiveGhost extends Five {
  constructor(from, me = 'D') { super(() => 0.5); Object.assign(this, structuredClone(from), { side: 'F', pass: null, from: null, call: null, me }); }
  static moving = RUNNING;
  say() {}
  rob() {}
  launch() {}
  throwTo() {}
  direct() {}
  slam() { this[this.me].armed = false; }
  step(dt, inp) {
    const w = this.me; if (!inp) return; this.frame(teamOf(w)); const p = this[w], i = this.local(inp); this.press(p, { ...i, held: inp.held }, dt); this.grace -= dt; this.actor = w;
    this.person(w, dt, this.has === w ? i : { ...i, steal: false }); p.wind = this.has === w ? this.charge : 0; p.fade = p.wind > 0 && this.style === 'fade';
    this.collide(dt, w); if (this.has === w) this.carry(dt); this.actor = null; this.frame('F');
  }
}
