// The guest's own player, without the wait. The match runs at the host, so what the guest does would only be seen here
// after a trip there and back. Instead the newest state from the host is taken and every button that it did not know of
// yet is played on top of it. Where the two do not agree he glides to the right place. What depends on both players or
// on chance (steals, whether a shot goes in, dunks) still comes from the host.
import { Versus } from './versus.js';

const LONG = 0.6; // seconds without an answer after which guessing makes no sense
const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const zero = () => ({ u: 0, v: 0, y: 0, face: 0 });

export class Ghost extends Versus {
  static moving = new Set(['play']); // when he can move at all
  constructor(from) { super(() => 0.5); Object.assign(this, structuredClone(from)); }
  say() {}
  rob() {}
  timed() { return false; } // the host keeps the time
  launch() {} // he holds the ball up until the host lets go of it
  slam() { this.D.armed = false; }
  step(dt, inp) {
    const p = this.D, F = { ...this.F }; p.held = inp.held; p.pressed = inp.shoot; if (!inp.shoot) p.armed = true;
    this.person('D', dt, this.has === 'D' ? inp : { ...inp, steal: false }); this.F = { ...F };
    p.wind = this.has === 'D' ? this.charge : 0; p.fade = p.wind > 0 && this.style === 'fade';
    this.apartFrom(dt); this.F = F; // where Fergs is, the host knows best
    if (this.clear === 'D' && this.has === 'D' && this.points('D') === 3) this.clear = null;
    if (this.has === 'D') this.carry(dt);
  }
}

export class Predictor {
  // Kind: the match with only his own player moving, Ghost or FiveGhost (five.js)
  // me: who he is
  constructor(Kind = Ghost, me = 'D') { this.Kind = Kind; this.me = me; this.past = []; this.reset(); }
  reset() { this.ghost = this.from = this.shown = this.ball = null; this.err = zero(); this.off = zero(); this.source = ''; this.phase = ''; }
  // the buttons of this frame, which began at `at` on the guest's clock
  note(at, dt, inp) { this.past.push({ at, dt, inp }); while (this.past[0].at < at - LONG * 2) this.past.shift(); }
  // m: the match as the feed shows it; last: the newest message from the host
  apply(dt, m, last) {
    const { past, me } = this, newest = past[past.length - 1], s = last.match, now = newest ? newest.at + newest.dt : 0;
    const on = !!newest && last.live && s.phase === m.phase && this.Kind.moving.has(s.phase) && !s[me].slam && !m[me].slam && !s[me].duty && now - last.ack < LONG;
    const feed = m[me], was = this.ghost; let jump = null; // where he would be had nothing new come in
    if (on) {
      if (was) { was.step(newest.dt, newest.inp); jump = was[me]; }
      if (!was || this.from !== last) {
        const g = this.ghost = new this.Kind(s, me); this.from = last;
        for (const h of past) { const d = Math.min(h.dt, h.at + h.dt - last.ack); if (d > 1e-4) g.step(d, h.at < last.ack ? { ...h.inp, steal: false } : h.inp); }
        if (!was) jump = this.shown;
      }
    } else { this.ghost = null; if (was) jump = this.shown; }
    const to = on ? this.ghost[me] : feed, e = this.err, fade = Math.exp(-dt * 12);
    if (jump && jump !== to) {
      const plus = was && on ? e : zero(); // `shown` has the old difference in it already
      for (const k of ['u', 'v', 'y']) e[k] = plus[k] + jump[k] - to[k]; e.face = near(plus.face + jump.face - to.face);
    }
    if (Math.hypot(e.u, e.v) > 2 || (m.phase === 'check' && this.phase !== 'check')) this.err = zero();
    const d = this.err; for (const k in d) d[k] *= fade;
    m[me] = this.shown = { ...to, u: to.u + d.u, v: to.v + d.v, y: Math.max(0, to.y + d.y), face: to.face + d.face };
    // the ball: in his hand here, or as the host has it
    const mine = on && s.has === me, D = m[me]; let b = m.ball, source = 'free';
    if (mine) { const g = this.ghost; Object.assign(m, { has: me, charge: g.charge, style: g.style, clear: g.clear, stepped: g.stepped }); b = { ...g.ball, u: g.ball.u + d.u, v: g.ball.v + d.v, y: g.ball.y + D.y - to.y }; source = 'mine'; }
    else if (m.has === me) { b = { ...b, u: b.u + D.u - feed.u, v: b.v + D.v - feed.v, y: b.y + D.y - feed.y }; source = 'mine'; }
    const o = this.off;
    if (this.ball && this.source !== source) for (const k of ['u', 'v', 'y']) o[k] = this.ball[k] - b[k];
    if (Math.hypot(o.u, o.v, o.y) > 2.5 || (m.phase === 'check' && this.phase !== 'check')) Object.assign(o, zero());
    for (const k in o) o[k] *= fade;
    m.ball = this.ball = { ...b, u: b.u + o.u, v: b.v + o.v, y: b.y + o.y }; this.source = source; this.phase = m.phase;
  }
}
