// The one-on-one with a player on either side. Fergs and Duke Bear can both do everything here, and neither is better at
// anything: the numbers are those of a 'normal' Duke Bear (match.js). What happens after the ball has left a hand, the
// dunks and the rebounds are the same as in the game against the computer.
import { Match, other, WIN, CLOCK, JUMP, AHEAD, whichMove, keeps, surge, DASH, TIRE, REST, MOVES, BALL_R } from './match.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const BOTH = ['F', 'D'];
export const METER = 0.85; // seconds the shot meter takes to fill
export const STILL = { u: 0, v: 0, shoot: false, steal: false, post: false, sprint: false, hands: false }; // post: without the ball a defensive stance

export class Versus extends Match {
  constructor(rnd = Math.random) { super('normal', rnd); }
  get versus() { return true; }
  get energy() { return this.D.breath; }

  check(who) {
    super.check(who);
    this[other(who)].u = 6.4;
    this.charge = 0;
    for (const w of BOTH) { const p = this[w]; Object.assign(p, { armed: false, stealT: 0, breath: 1, winded: false, fade: false, post: false, sprint: false, held: p.held || 0, base: 0 }); p.fresh ??= 1; }
  }
  reset(first = 'F') { this.F.fresh = this.D.fresh = 1; super.reset(); if (first !== 'F') this.check(first); }
  // of two bodies that meet, the one with the ball stands a little firmer, and one who posts up most of all; but not against somebody who was there first
  share() {
    const { F, D } = this; if (F.slam || D.slam) return F.slam ? 0 : 1;
    for (const [p, k] of [[F, 0], [D, 1]]) { if (p.post) return Math.abs(k - 0.1); if (p.move) return Math.abs(k - 0.3); if (p.box) return Math.abs(k - 0.15); }
    if (!this.has) return 0.5; const give = this.walled(this.has) ? 0.94 : 0.4; return this.has === 'F' ? give : 1 - give;
  }
  leaning(who) {
    const p = this[who], o = this[this.foe(who)], r = this.dist(p) || 1, a = this.apart();
    return a < 1.05 && ((o.u - p.u) * -p.u + (o.v - p.v) * -p.v) / (r * (a || 1)) > 0.3;
  }

  // inp: { F, D }, each as in Match.update. `held`, if it is there, is how long the shot button has been down where
  // that player sits: over a slow connection the release still counts at the moment it was made
  update(dt, inp) {
    this.time += dt;
    for (const w of BOTH) {
      const p = this[w], { shoot, held } = inp[w];
      if (held !== undefined) p.held = held; else if (shoot) p.held = p.pressed ? p.held + dt : 0;
      p.pressed = shoot; if (!shoot) p.armed = true;
    }
    if (this.phase === 'check') { if ((this.wait -= dt) <= 0) this.phase = 'play'; this.carry(); return; }
    if (this.phase === 'over') return;
    if (this.phase === 'scored') {
      this.fly(dt); for (const w of BOTH) this.body(this[w], dt, 0, 0, 4); this.apartFrom(dt);
      if ((this.wait -= dt) <= 0) { if (Math.max(this.score.F, this.score.D) >= WIN) { this.phase = 'over'; this.winner = this.score.F > this.score.D ? 'F' : 'D'; this.say('over', this.winner); } else this.check(other(this.scorer)); }
      return;
    }
    if (this.has && (this.clock -= dt) <= 0 && !this.F.slam && !this.D.slam && !this.charge) { this.say('clock', this.has); this.check(other(this.has)); return; }
    const first = this.has || (this.rnd() < 0.5 ? 'F' : 'D');
    for (const w of [first, other(first)]) { this.person(w, dt, inp[w]); if (this.phase !== 'play') return; }
    this.D.wind = this.has === 'D' ? this.charge : 0; this.D.fade = this.D.wind > 0 && this.style === 'fade'; // for the way he is drawn
    this.apartFrom(dt); this.race(dt);
    if (this.clear && (this.has !== this.clear || this.points(this.clear) === 3)) { if (this.has === this.clear) { this.say('cleared', this.clear); this.clock = CLOCK; } this.clear = null; }
    if (this.has) this.carry(dt); else { this.fly(dt); if (this.phase === 'play') this.loose(); } this.hands(dt);
  }

  helps() { return 0.6; } // the same for both
  person(who, dt, inp) { inp = this.shadow(who, inp);
    const p = this[who], o = this[this.foe(who)], mine = this.has === who;
    p.stealT -= dt; p.fresh = Math.min(1, p.fresh + dt * 0.12); p.down = Math.max(0, p.down - dt); if (mine) { this.moveT -= dt; this.stepped -= dt; }
    p.steer = { u: inp.u, v: inp.v }; if (p.slam) { this.soar(who, dt); return; }
    let len = Math.hypot(inp.u, inp.v), wu = inp.u, wv = inp.v; if (len > 1) { wu /= len; wv /= len; len = 1; }
    if (p.move) { this.trick(who, dt); return; }
    const r = this.dist(p) || 1, in_ = -(p.vu * p.u + p.vv * p.v) / r / this.tempo; // how fast he is going at the basket
    if (mine && this.charge && this.style === 'fade' && p.y > 0) { p.vu = p.u / r * 2.1; p.vv = p.v / r * 2.1; }
    this.guards(who, inp);
    const charge = mine ? this.charge : 0, post = mine && !!inp.post && !this.clear && !charge && p.y === 0 && p.stun <= 0; if (post && !p.post) this.say('post', who);
    p.post = mine && (post || (!!charge && p.post)); const push = post && this.leaning(who);
    p.sprint = !!inp.sprint && !p.stance && !p.hands && !post && !charge && !p.winded && len > 0.3 && p.y === 0 && p.stun <= 0; const dash = p.sprint ? DASH : 1;
    if (mine && this.led(who)) this.paces(who, dt); p.breath = clamp(p.breath + (p.sprint ? -dt / TIRE : dt / REST), 0, 1); if (!p.breath) p.winded = true; else if (p.breath > 0.3) p.winded = false;
    this.body(p, dt, wu, wv, post ? (push ? this.level.push : 2.9) : charge ? (this.style === 'floater' ? 2.6 : 1.3) : (mine ? 4.9 : 5.1) * dash * this.trait(who, 'speed'));
    this.turn(p, charge && !this.elsewhere(p, inp) ? Math.atan2(-p.v, -p.u) : inp.look != null ? inp.look : post ? Math.atan2(p.v, p.u) : len > 0.1 && !p.stance && !p.hands ? Math.atan2(wv, wu) : mine ? Math.atan2(-p.v, -p.u) : Math.atan2(o.v - p.v, o.u - p.u), dt);
    if (mine) this.attack(who, dt, inp, { r, in_, wu, wv, len }); else this.defend(who, inp);
  }

  attack(who, dt, inp, { r, in_, wu, wv, len }) {
    const p = this[who], o = this[this.foe(who)];
    if (inp.steal && !this.charge && this.moveT <= 0 && p.y === 0 && p.stun <= 0) { this.start(who, wu, wv, len, inp.trick); return; }
    if (this.clear) { if (inp.shoot && p.armed) { p.armed = false; this.say('clear', who); } return; }
    if (inp.shoot && p.armed && p.stun <= 0) {
      if (!this.charge) {
        const away = (wu * p.u + wv * p.v) / r, lane = this.apart() > 1.5 || this.dist(o) > r || o.down > 0;
        if (p.y === 0 && (r < 2.1 || (r < 3.3 && in_ > 3.4 && lane))) { p.armed = false; this.slam(who, this.finish(p, r, wu, wv, away, lane)); return; }
        this.style = this.stepped > 0 ? 'step' : away > 0.45 ? 'fade' : p.post && r < 5.2 ? 'hook' : in_ > 2.4 && r < 4.7 ? 'floater' : 'jump';
        p.base = p.held - dt; this.gathers(who); this.say('gather', who);
      }
    }
    if (this.charge || (inp.shoot && p.armed && p.stun <= 0)) this.charge = Math.max(1e-3, (p.held - p.base) / METER);
    if (!this.charge) return;
    if (inp.shoot && this.charge > 0.28 && p.y === 0 && !this.hopped) { p.vy = 4.3; p.y = 0.01; this.hopped = true; }
    if (!inp.shoot && this.charge < 0.2 && p.y === 0) { this.charge = 0; p.armed = false; p.post = false; this.say('fake', who); this.faked(who); return; } // only a tap: a pump fake
    if (!inp.shoot || this.charge >= 1) {
      p.armed = false; this.hopped = false; this.release(who, inp);
    }
  }
  ease() { return 1; }
  // does a person play him?
  led() { return true; }
  // what the others make of a pump fake (five.js)
  faked() {}
  // without the ball: jump to block or rebound, or reach for it
  defend(who, inp) {
    const p = this[who], o = this[this.foe(who)];
    if (inp.shoot && p.armed && p.y === 0 && p.stun <= 0) { p.vy = JUMP; p.y = 0.01; p.armed = false; this.say('jump', who); }
    if (inp.steal && this.has && this.has === this.foe(who) && p.stealT <= 0 && p.stun <= 0 && !o.slam && !p.swipe && !p.hands) {
      p.stealT = 1; this.say('reach', who);
      this.swing(who, 'steal', this.apart() < 1.45 && this.rnd() < (this.charge ? 0.36 : 1) * this.level.grip * (o.post ? 0.5 : 1) * this.trait(who, 'steal') / this.trait(this.has, 'handle') * this.loosely(who));
    }
  }

  whiff(w) { const p = this[w]; p.stun = Math.max(p.stun, this.lunged(p)); if (this.has && this.has === this.foe(w) && this.apart() < 1.1) this.slap(w, this.has); }
  // he missed the ball: maybe he hit something else (contact.js)
  slap() {}
  // how easily the ball comes out of a hand, compared with the one-on-one
  loosely() { return 1; }

  // the dribble moves, as in Match.start and Match.trick
  // called: the name of the move, if it is not to be found out from where he is heading
  start(who, wu, wv, len, called = null) {
    const p = this[who], o = this[this.foe(who)], r = this.dist(p) || 1, iu = -p.u / r, iv = -p.v / r, ahead = len > 0.1 ? wu * iu + wv * iv : 0, across = len > 0.1 ? wv * iu - wu * iv : 0;
    const roll = p.post && this.leaning(who); p.post = false;
    const name = called || whichMove(p, { roll, len, ahead, close: this.apart() < 1.5 }), side = Math.abs(across) > 0.3 ? Math.sign(across) : p.hand, [secs, quick, floor] = MOVES[name], speed = quick * this.tempo;
    const past = roll && Math.abs(across) > 0.3 ? side : name === 'spin' ? Math.sign(-((o.v - p.v) * iu - (o.u - p.u) * iv)) || side : side, f = AHEAD[name], q = name === 'back' ? 0 : Math.sqrt(1 - f * f) * past;
    p.move = { name, t: 0, secs, u: (iu * f - iv * q) * speed, v: (iv * f + iu * q) * speed, side: past, from: p.hand }; if (!keeps(name)) p.hand = -p.hand; if (name !== 'back') p.burst = secs + 0.55; this.moveT = secs + (this.led(who) ? 0.14 : 0.4); const more = this.led(who) ? this.chain(p, name) : 1; this.say('move', name, who, p.combo);
    if (this.apart() < 1.9 && o.y === 0 && o.down <= 0 && this.rnd() < floor * (this.five ? 0.45 : 1) * more * p.fresh * this.trait(who, 'handle')) { o.stun = o.down = 1.15; o.vu = o.vv = 0; this.say('ankles', who); } else if (roll && o.down <= 0) o.stun = Math.max(o.stun, 0.3); else if (this.apart() < 1.9 && name !== 'legs' && (name !== 'back' || !this.five) && this.rnd() < (this.five ? (this.led(who) ? 0.55 : 0.38) : o.stance ? 0.42 : 0.55) * more * p.fresh * this.trait(who, 'handle')) { if (this.led(who) && name !== 'back') { this.shook(p, o, past, this.five ? 0.34 : 0.3); this.say('shook', who, this.foe(who)); } else o.stun = Math.max(o.stun, this.led(who) ? 0.45 : 0.22); } // he bites
    p.fresh *= 0.6;
  }
  trick(who, dt) {
    const p = this[who], m = p.move; m.t += dt; const k = Math.min(1, m.t / m.secs), e = surge(m.name, k), z = Math.min(1, dt * 16); p.vu += (m.u * e - p.vu) * z; p.vv += (m.v * e - p.vv) * z; p.u += p.vu * dt; p.v += p.vv * dt;
    if (m.name === 'spin') p.twist = m.side * Math.PI * 2 * k * k * (3 - 2 * k); this.turn(p, Math.atan2(-p.v, -p.u), dt);
    if (k >= 1) { p.move = null; p.twist = 0; if (m.name === 'back') { p.vu = p.vv = 0; this.stepped = 0.7; } }
  }
  // the ball during Duke Bear's moves: he is wider than Fergs, so it goes further round him
  showBear(p, b) {
    const m = p.move, k = Math.min(1, m.t / m.secs), a = m.from, f = p.face + p.twist; let out, side, y;
    if (m.name === 'spin') { out = 0.42; side = -0.34 * a; y = 0.6; } else if (m.name === 'back') { out = 0.48; side = -0.34 * a; y = 0.2 + 0.4 * k; } else if (m.name === 'hesi') { out = 0.5; side = -0.4 * a; y = 0.25 + 0.5 * Math.sin(k * Math.PI); } else if (m.name === 'inout') { out = 0.56; side = -0.4 * a * (1 - 0.9 * Math.sin(k * Math.PI)); y = 0.2 + 0.4 * Math.abs(Math.cos(k * Math.PI)); } else if (m.name === 'legs') { out = 0.5 * Math.cos(k * Math.PI) ** 2; side = -0.38 * a * Math.cos(k * Math.PI); y = 0.16 + 0.4 * Math.abs(Math.cos(k * Math.PI)); } else { out = 0.52 + (m.name === 'behind' ? -1.05 : 0.1) * Math.sin(k * Math.PI); side = -0.34 * a * Math.cos(k * Math.PI); y = 0.16 + 0.4 * Math.abs(Math.cos(k * Math.PI)); }
    const c = Math.cos(f), n = Math.sin(f); b.u = p.u + c * out - n * side; b.v = p.v + n * out + c * side; b.y = Math.max(BALL_R, y); b.vu = b.vv = b.vy = 0;
  }

  rob(who) { super.rob(who); this[other(who)].stun = 0.6; }
  take(best) { super.take(best); for (const w of BOTH) Object.assign(this[w], { post: false, move: null, twist: 0, stealT: 0.9 }); this[best].armed = false; }

  // ------------------------------------------------------------------ for the other end of a connection
  state() {
    const { F, D, ball, has, charge, style, phase, winner, time, clock, clear, shot, score, stepped, moveT, hopped, set } = this;
    return { F, D, ball, has, charge, style, phase, winner, time, clock, clear, shot, score, stepped, moveT, hopped: !!hopped, set };
  }
}
