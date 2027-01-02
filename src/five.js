// Five on five over the whole court: Team Green ('F', 'F1' to 'F4') against Team Duke ('D', 'D1' to 'D4'). These are places, one for
// each position; who stands in them is in roster.js, and changes when somebody is replaced (bench.js). A person can play any of the ten. Whoever is not played by a person is played by the computer, through the same buttons a person has. The moves, shots, dunks and the ball are those
// of the one-on-one (match.js, versus.js), which know one basket at the origin: whenever it is Team Duke's turn to act
// the whole court is turned round (`frame`), so that everybody always attacks the origin. Outside of update() everything is
// as Team Green sees it: they attack u = 0, Team Duke u = LONG.
import { Bench, FRESH, short, long } from './bench.js';
import { player, COURT, ARC, BALL_R, G } from './match.js';
import { ROSTER, SQUADS, teamOf, trait } from './roster.js';
import { LONG, GOAL, SHOT_CLOCK, THROW_IN, TEAM, IDS, SKILL, LINE, REST, clamp, gap, rival, big } from './floor.js';

export { LONG, GOAL, SHOT_CLOCK, THROW_IN, TEAM, IDS, SKILL, teamOf };
const START = { PG: [10.6, 0], SG: [6.6, 5], SF: [6.6, -5], PF: [2, -5], C: [2.4, 2.8] };
const RUNNING = new Set(['play', 'scored', 'dead', 'inbound', 'foul', 'free']); // everybody may move

export class Five extends Bench {
  constructor(rnd = Math.random, { first = 'F', people = ['F', 'D'], skill = {}, squads = SQUADS } = {}) {
    super(rnd); if (squads) this.seats(squads); this.lasts({ goal: GOAL }); this.people = people; this.skill = { F: SKILL[skill.F] || SKILL.normal, D: SKILL[skill.D] || SKILL.normal }; this.tip(first);
  }
  get five() { return true; }
  get tempo() { return 0.8; }
  get ids() { return IDS; }
  tall(w) { return ROSTER[w].height; }
  kin(w) { return ROSTER[w].model === 'minifergs' ? 'F' : 'D'; } // only Mini Fergs is built like Fergs
  trait(w, k) { return trait(w, k); }
  // a person has it easier against weaker opponents
  ease(w) { return this.people.includes(w) ? clamp(1 / this.skill[rival(teamOf(w))].aim, 0.95, 1.25) : 1; }
  mark(w) { return this.man?.[w] ?? this.men[w]; }
  helps(w) { return this.people.includes(w) ? clamp(2 - this.skill[rival(teamOf(w))].aim * 1.2, 0.5, 1) : 0; }
  led(w) { return this.people.includes(w); }
  zip(p) { const w = this.actor; return w && this[w] === p ? trait(w, 'speed') ** 3 * (big(w) ? 0.85 : 1.05) : 1; }
  foes(w) { return TEAM[rival(teamOf(w))]; }
  loosely(w) { return this.people.includes(w) ? 0.6 : this.people.includes(this.has) ? 0.3 : 0.36; } // with five on each side somebody always reaches for it
  reset() { this.side = 'F'; this.score = { F: 0, D: 0 }; this.time = 0; this.winner = null; this.phase = 'over'; for (const w of IDS) this[w] ??= player(); }

  // the start: the first team has the ball near the middle
  tip(first) {
    Object.assign(this, { score: { F: 0, D: 0 }, time: 0, winner: null, fouls: {}, team5: { F: 0, D: 0 } }); if (this.squads) this.rest(); this.kickOff(first);
  }
  kickOff(first) {
    this.side = 'F'; Object.assign(this, { pass: null, shot: null, clear: null, call: null, ai: {}, men: {}, menT: 0, menOf: null, play: null, free: null, places: null, late: null, charge: 0, taker: null, inb: null, grace: 0, from: null, lastTouch: first });
    for (const w of IDS) { Object.assign(this[w], player(), FRESH); this.ai[w] = { t: 0, on: true, mode: 'off' }; }
    this.frame(first);
    TEAM[first].forEach((w, i) => { const s = START[ROSTER[w].pos]; Object.assign(this[w], { u: s[0] + (i ? 1.5 : 0), v: s[1] * 0.85, face: Math.PI }); });
    TEAM[rival(first)].forEach((w, i) => { const s = i ? START[ROSTER[w].pos] : [8.6, 0]; Object.assign(this[w], { u: s[0] - 0.6, v: s[1] * 0.62, face: 0 }); });
    this.give(first); this.phase = 'check'; this.wait = 1.4; this.from = null; this.carry(); this.frame('F');
  }

  // turn the court so that team `t` attacks the origin
  frame(t) {
    if (this.side === t) return; const a = t === 'D' ? Math.PI : -Math.PI; this.side = t;
    const at = (o) => { o.u = LONG - o.u; o.v = -o.v; }, way = (o) => { o.vu = -o.vu; o.vv = -o.vv; };
    for (const w of IDS) { const p = this[w]; at(p); way(p); p.face += a; if (p.slam) at(p.slam); if (p.swipe) { at(p.swipe); if (p.swipe.off) { p.swipe.off.u *= -1; p.swipe.off.v *= -1; } } if (p.move) { p.move.u = -p.move.u; p.move.v = -p.move.v; } }
    at(this.ball); way(this.ball); if (this.from) at(this.from); if (this.taker) at(this.taker); if (this.inb) at(this.inb); if (this.spot) at(this.spot); if (this.places) for (const w of IDS) at(this.places[w]); if (this.pass) at(this.pass);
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
  contest() { if (!this.has || this.phase === 'free') return 0; const was = this.actor; this.actor = this.has; const c = this.as(teamOf(this.has), () => super.contest()); this.actor = was; return c; }
  shotNow(w, ...a) { return this.as(teamOf(w), () => super.shotNow(w, ...a)); }
  // the computer's players are always on time: with them it is all in the odds
  chance(w, s, keep) { return this.people.includes(w) || this.phase === 'free' ? super.chance(w, s, keep) : this.odds(w, s.cover, s.name); }
  window() { const w = this.as(teamOf(this.has || 'F'), () => super.window()); return this.phase === 'free' ? Math.max(0.026, w * 0.32) : w; } // free throws leave no room for a careless one
  say(...e) { if (e[0] === 'contest' && !this.people.includes(e[1])) return; if ((e[0] === 'box' || e[0] === 'blowby') && !this.people.includes(e[1]) && !this.people.includes(e[2])) return; if ((e[0] === 'land' || e[0] === 'jump') && !this.people.includes(this.actor)) return; if (e[0] === 'land') e[1] = this.actor; this.events.push(e); }
  points(w) { return this.phase === 'free' ? 1 : this.dist(this[w]) > ARC || Math.abs(this[w].v) > 6.6 ? 3 : 2; }

  // ------------------------------------------------------------------ the ball
  give(w) { // into the hands of `w`
    const b = this.ball, p = this[w]; this.from = { u: b.u, v: b.v, y: b.y, k: 1 };
    Object.assign(this, { has: w, shot: null, pass: null, charge: 0, style: null, hopped: false, moveT: 0.15, stepped: 0, taker: null, call: null, lastTouch: teamOf(w) });
    if (this.team !== teamOf(w)) { this.team = teamOf(w); this.clock = SHOT_CLOCK; this.menT = 0; this.touched = false; }
    if (this.people.includes(w)) this.touched = true;
    for (const o of IDS) { this[o].wind = 0; this[o].box = false; } this.set = null;
    Object.assign(p, { armed: false, move: null, twist: 0, post: false }); Object.assign(this.ai[w], { mode: 'off', shot: null, set: 0, gave: this.gave }); // he looks up first
  }
  take(w) { this.give(w); for (const o of TEAM[rival(teamOf(w))]) this[o].stealT = Math.max(this[o].stealT || 0, 0.6); }
  rob(w) { const o = this[this.has]; o.slam = o.move = null; o.twist = 0; this.take(w); o.stun = 0.6; this.say('steal', w); }
  launch(w, ...a) { super.launch(w, ...a); if (this.phase === 'free') { if (this.shot) this.shot.style = 'free'; this.threw(); } }
  // the computer's players do not dunk over everybody
  backed(w) { return this.people.includes(w) && !this.people.includes(this.has); }
  eager(w) { return this.people.includes(w); }
  finish(p, ...a) { const w = this.actor || this.has; return !this.people.includes(w) && this.room(w) < 1.15 && this.rnd() < 1.1 - 0.5 * this.trait(w, 'inside') ? 'layup' : super.finish(p, ...a); }
  basket(dunk) {
    const s = this.shot, t = teamOf(s.who); this.score[t] += s.points;
    if ((this.phase === 'free' || this.late) && this.score[t] < this.goal) { this.scorer = t; this.lastTouch = t; this.say('score', s.who, s.points, dunk, s.style); if (this.late) this.settle(true); else this.shot = null; return; } // there is another free throw to come
    this.free = this.late = null; if (this.places) this.unline(); this.scorer = t; this.phase = 'scored'; this.wait = 1.6; this.lastTouch = t; this.say('score', s.who, s.points, dunk, s.style);
    if (this.score[t] < this.goal && this.left !== 0) this.sendOut(rival(t), { u: COURT.back - LINE, v: this.ball.v < 0 ? -2.1 : 2.1 }); // from behind the line under the basket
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
    this.late = null; this.phase = 'dead'; this.wait = 1; const b = this.ball, end = b.u < COURT.back || b.u > LONG - COURT.back, right = b.u > LONG / 2, side = b.v < 0 ? -1 : 1; this.inb = null; this.has = null; this.shot = this.pass = null; this.charge = 0; for (const w of IDS) this[w].wind = 0;
    this.sendOut(t, end ? { u: right ? LONG - COURT.back + LINE : COURT.back - LINE, v: side * clamp(Math.abs(b.v), 2.1, 6) } : { u: clamp(b.u, COURT.back + 1.2, LONG - COURT.back - 1.2), v: side * (COURT.side + LINE) }); b.vu = b.vv = b.vy = 0;
  }

  // He throws to where the other one will be if he runs on. The further, the slower to arrive and the less exact; with
  // somebody in his face, or on the run, it is worse still.
  // `spot`: thrown to that place instead, for `to` to run to
  throwTo(w, to, spot = null) {
    this.gave = w;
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
    if (s.t > 0.03) for (const w of TEAM[rival(teamOf(s.by))]) { // does it come by within reach in a moment? Then a hand goes out for it, now
      const p = this[w]; if (p.stun > 0 || p.swipe || s.tried.includes(w)) continue; const ru = b.u - p.u, rv = b.v - p.v, wu = b.vu - p.vu, wv = b.vv - p.vv, t = clamp(-(ru * wu + rv * wv) / (wu * wu + wv * wv || 1), 0, 0.2); if (Math.hypot(ru + wu * t, rv + wv * t) > 0.65 || b.y + b.vy * t - G * t * t / 2 > p.y + 1.45) continue; s.tried.push(w);
      const own = this.people.includes(w), read = clamp((s.t - 0.45) * 0.5, 0, 0.35), k = clamp((own ? 0.6 : 0.09 * this.skill[teamOf(w)].hands + read) * this.trait(w, 'steal'), 0, 0.92), r = this.rnd();
      if (r < k) this.swing(w, 'pick', true); else if (r < k + 0.04 + read * 0.3) this.swing(w, 'tip', true); else if (r > 0.6) this.swing(w, 'pick', false);
    }
    this.hands(dt); if (this.pass !== s || s.loose) return;
    if (s.t > 0.12 && q.stun <= 0 && gap(q, b) < 0.9 && b.y < q.y + 1.5) {
      if (this.rnd() < clamp((s.far - 9) * 0.025, 0, 0.25)) { b.vu *= 0.25; b.vv *= 0.25; b.vy = 1.5; this.lastTouch = teamOf(s.to); this.astray(); } else { this.take(s.to); q.got = this.time; this.say('caught', s.to); } // a long one may slip through his hands
    } else if (s.t > s.T + 0.12) this.astray();
  }
  meets(w, s) {
    if (s.kind === 'steal' || s.kind === 'block') { const who = this.has || this.shot?.who; if (!who || teamOf(who) === teamOf(w)) return; if (s.kind === 'steal') { if (this.has && !this[this.has].slam) { s.hit = true; this.rob(w); } } else this.as(teamOf(who), () => super.meets(w, s)); return; }
    const P = this.pass, b = this.ball; if (!P || P.loose || teamOf(P.by) === teamOf(w)) return; s.hit = true;
    if (s.kind === 'pick') { this.take(w); this.say('steal', w); return; }
    this.lastTouch = teamOf(w); b.vu = b.vu * 0.3 + (this.rnd() - 0.5) * 4; b.vv = b.vv * 0.3 + (this.rnd() - 0.5) * 4; b.vy = 1 + this.rnd() * 2; this.astray(); // tipped
  }
  whiff(w) { const p = this[w], h = this.has; p.stun = Math.max(p.stun, this.people.includes(w) ? this.lunged(p) : 0.32); this.misser = w; this.missedAt = this.time; this.habits.did(w, 'reach', this.time); if (h && teamOf(h) !== teamOf(w) && gap(p, this[h]) < 1.05) this.slap(w, h); }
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
    const near = IDS.filter((w) => { const p = this[w], up = p.y > 0.1; return p.stun <= 0 && gap(p, b) < (up ? 1.2 : 0.95) * this.trait(w, 'rebound') && b.y < p.y + (up ? 1.7 : 1.4); }), best = this.board(near);
    if (!best) return; const own = teamOf(best) === teamOf(s.who); this.take(best); if (own) this.clock = Math.max(this.clock, 14); this.say('catch', best, own);
  }

  // ------------------------------------------------------------------ one moment; inp: { F, D }, null for a player nobody plays
  update(dt, inp) {
    this.time += dt; this.actor = null;
    if (this.phase === 'check') { if ((this.wait -= dt) <= 0) this.phase = 'play'; this.as(teamOf(this.has), () => this.carry()); return; }
    if (this.phase === 'over' || this.timed(dt)) { this.frame('F'); return; }
    if (this.squads) this.swaps();
    this.step(dt, inp); this.actor = null; this.frame('F');
  }
  step(dt, inp) {
    this.grace -= dt; if (this.call && (this.call.t -= dt) <= 0) this.call = null; this.match(dt);
    if (this.phase === 'scored' || this.phase === 'dead') this.restart(dt); if (this.phase === 'over') return;
    if (this.phase === 'play' && this.has && (this.clock -= dt) <= 0 && !this[this.has].slam && !this.charge) { this.say('clock', this.has); this.award(rival(teamOf(this.has))); }
    if (this.phase === 'inbound' && (this.inb.t -= dt) <= 0) { const { w, u, v } = this.inb; this.say('slow', w); Object.assign(this.ball, { u, v }); this.award(rival(teamOf(w))); }
    for (const w of IDS) { const p = this[w]; if (p.y === 0) p.hit = null; if (p.ram) p.ram = Math.max(0, p.ram - dt * 0.15); if (p.pester) p.pester = Math.max(0, p.pester - dt * 0.8); }
    if (this.phase === 'foul' && (this.wait -= dt) <= 0) { if (this.free) this.lineUp(); else { Object.assign(this.ball, this.spot, { y: BALL_R }); this.award(this.next); this.wait = 0.2; } }
    if (this.phase === 'line' || this.phase === 'free') this.line(dt);
    if (this.late && ((this.late.t += dt) > 3 || (this.has && !this[this.has].slam && this.has !== this.late.on) || (this.shot?.touched && this.ball.y < 2.2))) this.settle(false);
    if (this.has && this.phase === 'play') this.as(teamOf(this.has), () => this.plan(dt));
    const first = this.has ? teamOf(this.has) : this.rnd() < 0.5 ? 'F' : 'D';
    for (const t of [first, rival(first)]) {
      this.frame(t);
      for (const w of TEAM[t]) {
        const p = this[w], own = this.people.includes(w), i = own ? this.local(inp[w] || REST) : this.smooth(w, this.think(w, dt), dt);
        this.press(p, i, dt); this.actor = w; this.person(w, dt, i); p.wind = this.has === w ? this.charge : 0; p.fade = p.wind > 0 && this.style === 'fade';
      }
    }
    this.actor = null; this.collide(dt); if (this.has && this.phase === 'play') this.as(teamOf(this.has), () => this.race(dt));
    if (this.phase === 'dead') return;
    if (this.phase === 'foul' || (this.phase === 'free' && !this.has && !this.shot)) { this.fly(dt); return; }
    if (this.pass) { this.passing(dt); return; }
    this.frame(this.has ? teamOf(this.has) : this.shot ? teamOf(this.shot.who) : this.side);
    if (this.has) this.carry(dt); else if (this.shot) { this.fly(dt); if (this.phase === 'play' && !this.has && !this.late) this.loose(); }
    this.hands(dt);
  }
  // whom he guards, while the others have the ball
  manOf(w) { return this.team && this.team !== teamOf(w) && !['foul', 'line', 'free', 'over'].includes(this.phase) ? this.men[w] || null : null; }
  local(i) { return this.side === 'D' ? { ...i, u: -i.u, v: -i.v, look: i.look == null ? null : i.look + Math.PI, pass: i.pass && { to: i.pass.to, u: LONG - i.pass.u, v: -i.pass.v } } : i; }
  // a body does not change its mind sixty times a second
  smooth(w, i, dt) { const a = this.ai[w], k = Math.min(1, dt * 11); if (i.steal || i.shoot) { a.iu = i.u; a.iv = i.v; return i; } a.iu = (a.iu || 0) + (i.u - (a.iu || 0)) * k; a.iv = (a.iv || 0) + (i.v - (a.iv || 0)) * k; return { ...i, u: a.iu, v: a.iv }; }
  press(p, i, dt) { if (i.held !== undefined) p.held = i.held; else if (i.shoot) p.held = p.pressed ? p.held + dt : 0; p.pressed = i.shoot; if (!i.shoot) p.armed = true; }
  // after a basket or a dead ball
  restart(dt) {
    this.wait -= dt; if (this.wait > 0) return;
    if (this.phase === 'scored' && this.settled()) return;
    const s = this.taker, p = this[s.w]; if (!s.told) { s.told = true; this.say('takes', s.w); }
    if (gap(p, s) > 0.15 && this.wait > -6) return;
    Object.assign(p, { u: s.u, v: s.v, vu: 0, vv: 0 }); this.phase = 'inbound'; this.give(s.w); this.inb = { w: s.w, u: s.u, v: s.v, t: THROW_IN }; this.play = null; this.ai[s.w].t = 1 + this.rnd() * 0.8; this.say('inbound', s.w);
  }

  // a click passes, or asks for the ball, and so does the button that posts up in the one-on-one
  person(w, dt, i) {
    const p = this[w], theirs = this.has ? teamOf(this.has) !== teamOf(w) : !!this.shot, ask = (i.post && !p.asked && !theirs) || !!i.pass; p.asked = !!i.post;
    if (i.hands && !p.raised && this.has === w && this.phase === 'play' && this.people.includes(w)) this.callScreen(w, i); p.raised = !!i.hands; // with the ball the same button calls for a screen
    i = { ...i, stance: theirs && (i.stance || i.post), hands: theirs && i.hands, post: false };
    if (this.phase === 'free' && this.free?.who === w) { i.u = i.v = 0; i.steal = false; this.hopped = true; this.stepped = 0; } else if (this.phase !== 'play') i.shoot = i.steal = false; const throwIn = this.phase === 'inbound';
    if (i.cue && this.phase === 'play' && this.people.includes(w)) { if (theirs) this.switchMan(w); else if (this.has === w) this.sendCut(w, i.cue.to); }
    if (this.grace > 0) i.steal = i.steal && this.has === w;
    if (ask && (this.phase === 'play' || throwIn)) {
      if (this.has === w && !p.slam && !p.move && p.stun <= 0) { if (i.pass) this.direct(w, i.pass); else this.throwTo(w, this.target(w, i.u, i.v)); return; }
      if (this.has && teamOf(this.has) === teamOf(w)) { this.call = { w, t: 1.5 }; this.say('call', w); }
    }
    if (p.duty) { const to = this.places?.[w] || (this.taker?.w === w ? this.taker : null), g = to ? this.go(p, to.u, to.v, 0.1) : REST; i.u = g.u; i.v = g.v; i.sprint = false; } // to his place behind the line, and there he stays
    if (i.steal && theirs) { this.poked(w); if (this.phase !== 'play') return; }
    super.person(w, dt, i);
  }

  // ------------------------------------------------------------------ for the other end of a connection
  // the two people whole, the others in short
  state() {
    const { ball, people, has, charge, style, phase, winner, time, clock, clear, score, stepped, moveT, hopped, grace, set, goal, left, secs, extra } = this, cut = (x) => Math.round(x * 100) / 100;
    const o = IDS.filter((w) => !people.includes(w)).map((w) => { const p = this[w]; return [...NUMS.map((k) => cut(p[k] || 0)), p.slam ? [p.slam.style, cut(p.slam.t), p.slam.side, p.slam.how || 0] : 0, p.move ? p.move.name : 0, p.swipe ? [p.swipe.kind, cut(p.swipe.u), cut(p.swipe.v), cut(p.swipe.y)] : 0]; });
    return { people, squads: short(this.squads), team5: this.team5, team: this.team, man: Object.fromEntries(people.map((w) => [w, this.manOf(w)])), ...Object.fromEntries(people.map((w) => [w, this[w]])), ball, has, charge, style, phase, winner, time, clock, clear, shot: this.shot, score, stepped, moveT, hopped: !!hopped, grace, set, goal, left: left === null ? null : cut(left), secs, extra, o, pass: this.pass && { by: this.pass.by, to: this.pass.to, u: cut(this.pass.u), v: cut(this.pass.v), T: cut(this.pass.T), loose: this.pass.loose }, inb: this.inb && { w: this.inb.w, u: cut(this.inb.u), v: cut(this.inb.v), t: cut(this.inb.t) }, free: this.free && { ...this.free, t: cut(this.free.t), gap: 0 } };
  }
}
const NUMS = ['u', 'v', 'y', 'vu', 'vv', 'face', 'twist', 'hand', 'arm', 'down', 'stun', 'sprint', 'wind', 'fade', 'stance', 'hands', 'box'];
// what state() put in short, whole again
export function unpack(m) {
  const { o, ...rest } = m; if (typeof rest.squads === 'string') rest.squads = long(rest.squads); IDS.filter((w) => !m.people.includes(w)).forEach((w, i) => {
    const a = o[i], p = player(); NUMS.forEach((k, j) => { p[k] = a[j]; }); p.sprint = !!p.sprint; for (const k of ['fade', 'stance', 'hands', 'box']) p[k] = !!p[k]; const [s, v, h] = a.slice(NUMS.length); p.slam = s ? { style: s[0], t: s[1], side: s[2], how: s[3] || null, u: 0, v: 0 } : null; p.swipe = h ? { kind: h[0], u: h[1], v: h[2], y: h[3], t: 0 } : null; p.move = v ? { name: v, t: 0, secs: 1, u: 0, v: 0 } : null; rest[w] = p;
  });
  return rest;
}

// for predict.js: the match at the guest's end, of which only his own player is moved on
export class FiveGhost extends Five {
  constructor(from, me = 'D') { super(() => 0.5, { squads: null }); Object.assign(this, structuredClone(from), { side: 'F', pass: null, from: null, call: null, me }); }
  static moving = RUNNING;
  timed() { return false; }
  say() {}
  rob() {}
  brush() {}
  crashInto() {}
  rammed() {}
  poked() {}
  slap() {}
  threw() {}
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
