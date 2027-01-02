// Bodies in five on five: nobody runs through anybody. Whoever runs into somebody is stopped and slow for a moment; whoever
// does it at full speed knocks him over, and that may be a foul, as may be hitting a shooter in the air. After a foul on a
// shooter there are free throws, after the others the ball is thrown in.
import { Brains } from './brains.js';
import { COURT } from './match.js';
import { ROSTER, teamOf } from './roster.js';
import { LONG, TEAM, IDS, ROOM, EDGE, LINE, clamp, gap, rival } from './floor.js';

const HARD = 5, HARDER = 5.6; // metres per second at which somebody falls: a person's full sprint; the computer's players take more care
const LINE_AT = 4.2; // the free throw line
const LANE = [[1.0, 2.75, 0], [1.0, -2.75, 0], [2.0, 2.75, 1], [2.0, -2.75, 1], [3.0, 2.75, 0]]; // along the lane: [u, v, is it for the shooter's team?]

export class Contact extends Brains {
  // So many fouls a team has to give: after that the other one shoots two free throws for every foul. Fewer in a short game,
  // and none at all in the last fifth of it, so that at the end both teams are in the bonus
  get toGive() {
    const { F, D } = this.score; if (this.left !== null ? this.extra > 0 || this.left <= this.secs / 5 : Math.max(F, D) >= this.goal * 0.8) return 0;
    return this.left !== null ? (this.secs <= 120 ? 1 : this.secs <= 300 ? 2 : 3) : this.goal <= 11 ? 1 : this.goal <= 21 ? 2 : 3;
  }
  collide(dt, only = null) {
    const inside = (p) => {
      if (p.out) { // who throws the ball in is off the court, and afterwards steps back onto it
        const u = clamp(p.u, COURT.back + EDGE, LONG - COURT.back - EDGE), v = clamp(p.v, -COURT.side + EDGE, COURT.side - EDGE), d = Math.hypot(u - p.u, v - p.v), k = p.duty || !d ? 0 : Math.min(1, 2.6 * dt / d);
        if (!p.duty && d < 0.02) p.out = false; p.u = clamp(p.u + (u - p.u) * k, COURT.back - LINE, LONG - COURT.back + LINE); p.v = clamp(p.v + (v - p.v) * k, -COURT.side - LINE, COURT.side + LINE); return;
      }
      p.u = clamp(p.u, COURT.back + EDGE, LONG - COURT.back - EDGE); p.v = clamp(p.v, -COURT.side + EDGE, COURT.side - EDGE);
    };
    const keep = () => { for (const w of only ? [only] : IDS) { const p = this[w]; inside(p); const was = this.side; this.offGlass(w); this.frame(rival(was)); this.offGlass(w); this.frame(was); } };
    const still = this.phase === 'line' || this.phase === 'free'; // they walk to their places round each other
    for (let n = 0; n < 3 && !still; n++) for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) {
      const a = IDS[i], b = IDS[j]; if (only && a !== only && b !== only) continue; const p = this[a], q = this[b], du = p.u - q.u, dv = p.v - q.v, d = Math.hypot(du, dv); if (d >= ROOM + 0.1 || Math.abs(p.y - q.y) > 1.1) continue;
      if (!n && teamOf(a) !== teamOf(b) && this.phase === 'play') { this.brush(a, b); if (this.phase !== 'play') return keep(); } if (d >= ROOM) continue;
      const nu = d > 1e-3 ? du / d : 0, nv = d > 1e-3 ? dv / d : 1, fast = (o, s) => (o.slam ? 0 : Math.max(0, s * (o.vu * nu + o.vv * nv))), x = fast(p, -1), y = fast(q, 1); // how fast each of them runs into the other
      if (!n && x + y > this.limit(a, b, x > y ? a : b) && teamOf(a) !== teamOf(b) && this.phase === 'play' && !p.slam && !q.slam && !(p.down > 0) && !(q.down > 0) && p.y < 0.1 && q.y < 0.1) { this.crashInto(a, b, x, y, nu, nv); if (this.phase !== 'play') return keep(); }
      // it is the one who runs that gives way; one in flight, or on his way to throw the ball in, does not
      const h = this.has, firm = (w, o) => (o.slam || o.duty ? 40 : o.box ? 2.4 : h && w !== h && (o.stance || o.hands || (w === this.foe(h) && this.as(teamOf(h), () => this.walled(h, w)))) ? 2 : 1) * this.trait(w, 'strength'), k = firm(a, p), l = firm(b, q), f = (x + 0.3) * l / ((x + 0.3) * l + (y + 0.3) * k), push = Math.min(ROOM - d, n ? 1 : dt * 9);
      if (!only || a === only) { p.u += nu * push * f; p.v += nv * push * f; } if (!only || b === only) { q.u -= nu * push * (1 - f); q.v -= nv * push * (1 - f); }
      if (n) continue;
      if (teamOf(a) !== teamOf(b) && Math.max(x, y) > 1) { this.rammed(x > y ? a : b, x > y ? b : a); if (this.phase !== 'play' && this.phase !== 'inbound' && this.phase !== 'scored' && this.phase !== 'dead') return keep(); }
      // what he had of speed towards the other one is gone, he drags along the side of him, and needs a moment to get going again
      const stop = (w, o, s, by) => { if (o.slam || o.y > 0.05 || (only && w !== only)) return; const g = 1 - Math.min(1, (by > 0.3 ? 5 : 1) * dt); o.vu = (o.vu - s * nu * by) * g; o.vv = (o.vv - s * nv * by) * g; if (by > 0.9) o.bump = Math.max(o.bump || 0, teamOf(a) === teamOf(b) ? 0.12 : 0.32); };
      stop(a, p, -1, x); stop(b, q, 1, y);
    }
    keep();
  }

  // The big ones are no more clumsy than the others: with more to stop, they get the benefit of the doubt
  limit(a, b, by) { return (this.people.includes(by) ? HARD : a === this.has || b === this.has ? HARDER : HARDER + 2) * Math.max(1, this.trait(by, 'strength')) ** 0.15; }
  // two of them ran into each other as hard as they could; x, y: how fast each was
  crashInto(a, b, x, y, nu, nv) {
    const hit = x > y ? b : a, by = x > y ? a : b, s = x > y ? -1 : 1, /* it is the faster one who ran into the other, however heavy they are */ p = this[hit], q = this[by], h = this.has;
    // Not every hard knock is worth a whistle: else he bounces off, and they play on. The one with the ball is only to blame when the other one stood there first
    const set = Math.hypot(p.vu, p.vv) < 1.6, call = h === by ? (set ? 0.7 : 0.1) : Math.max(h === hit ? 0.5 : 0.35, this.often(q.ram));
    if (this.rnd() >= call) { Object.assign(q, { vu: q.vu * 0.1, vv: q.vv * 0.1, move: null, twist: 0, bump: 0.5 }); q.stun = Math.max(q.stun, h === by ? 0.2 : 0.4); this.say('bump', hit, by); return; }
    Object.assign(p, { vu: s * nu * 2.4, vv: s * nv * 2.4, down: 1.5, stun: 1.6, move: null, twist: 0 }); q.vu *= 0.1; q.vv *= 0.1; q.stun = Math.max(q.stun, 0.4); q.move = null; q.twist = 0; q.bump = 0.5; this.say('crash', hit, by);
    this.foul(by, hit, h === by ? 'charge' : h === hit ? 'block' : 'push');
  }
  // a shooter, and somebody who has jumped at him
  brush(a, b) {
    const up = (w) => { const p = this[w]; return p.slam || (p.y > 0.12 && ((this.has === w && this.charge > 0) || (this.shot?.who === w && this.shot.t < 0.3))); }, on = up(a) ? a : up(b) ? b : null; if (!on || this.late) return; const by = on === a ? b : a, p = this[on], q = this[by];
    if (q.y < 0.12 || q.hit === on) return; q.hit = on; const c = Math.hypot(q.vu - p.vu, q.vv - p.vv); if (this.rnd() > ((p.slam ? 0.3 : 0.24) + clamp(c - 1.8, 0, 3) * 0.09) * (q.swipe?.good ? 0.3 : 1) / Math.max(1, this.trait(by, 'block'), this.trait(by, 'strength'))) return; // a good shot blocker goes up straight
    const n = this.points(on); if (this.shot || (p.slam && this.rnd() < 0.45)) { this.late = { by, on, n, t: 0 }; this.say('contact', by, on); q.stun = 0.4; return; } // he gets the shot off: first see whether it goes in
    this.foul(by, on, 'shooting', p.slam ? 2 : n);
  }
  // One reach that misses the ball hits the arm now and then. Whoever keeps running into people, or keeps grabbing at the one with the ball, wants to foul, and gets
  // his whistle: that stops the clock. ram, pester: how often he did lately (they fade, see step)
  often(n) { return clamp(((n || 0) - 1) * 0.3, 0, 0.85); }
  rammed(by, hit) {
    const p = this[by]; if (this.phase !== 'play' || this.has === by || !p.sprint || p.stance || p.box || p.y > 0.1 || p.bump > 0 || this[hit].slam || p.slam || !this.has || teamOf(this.has) === teamOf(by)) return;
    if (!this.people.includes(by) && !this.mustFoul(teamOf(by))) return; // the computer's players only do it when they have to
    p.ram = Math.min(4, (p.ram || 0) + 1); if (this.rnd() < this.often(p.ram * 1.8)) { this.say('bump', hit, by); this.foul(by, hit, this.has === hit ? 'block' : 'push'); }
  }
  poked(w) {
    const p = this[w], h = this.has; if (this.phase !== 'play' || !h || teamOf(h) === teamOf(w) || gap(p, this[h]) > 1.7) return;
    p.pester = Math.min(6, (p.pester || 0) + 1); if (p.pester > 1.6 && gap(p, this[h]) < 1.2 && !this[h].slam && this.rnd() < 0.2 * (p.pester - 1)) this.slap(w, h, 1);
  }
  // hitting the arm instead of the ball
  slap(w, on, sure = 0) { if (this.phase === 'play' && this.has === on && !this[on].slam && this.rnd() < Math.max(sure, (this.charge ? 0.5 : 0.36) * (this[w].stance ? 0.6 : 1) + this.often((this[w].pester || 0) - 0.5))) this.foul(w, on, this.charge ? 'shooting' : 'reach', this.charge ? this.points(on) : 0); }

  foul(by, on, kind, shots = 0) {
    const t = teamOf(on), p = this[on], bonus = ++this.team5[teamOf(by)] > this.toGive; this.fouls[by] = (this.fouls[by] || 0) + 1; this[by].ram = this[by].pester = 0; if (!shots && bonus) shots = 2; this.late = null; this.phase = 'foul'; this.wait = 1.7; this.call = null; this.spot = { u: this.ball.u, v: this.ball.v };
    if (kind === 'shooting' && this.has === on) Object.assign(p, { down: 1.3, stun: 1.4 });
    for (const w of IDS) { const o = this[w]; if (o.slam) { o.vy = 0; } Object.assign(o, { slam: null, move: null, twist: 0, wind: 0, post: false }); if (o.y > 0 && !o.vy) o.vy = -0.01; }
    const b = this.ball; if (this.has) Object.assign(b, { vu: 0, vv: 0, vy: 0 }); Object.assign(this, { has: null, shot: null, pass: null, charge: 0, hopped: false, inb: null, taker: null });
    this.free = shots ? { who: on, left: shots, of: shots, t: 0, gap: 0 } : null; this.next = t; this.say('foul', by, on, kind, shots, bonus);
  }
  // a foul was called while the shot was in the air
  settle(good) { const l = this.late; if (!l) return; this.foul(l.by, l.on, 'shooting', good ? 1 : l.n); }

  // everybody to his place along the lane, the others behind the arc
  lineUp() {
    const F = this.free, t = teamOf(F.who), took = new Set([F.who]), at = { [F.who]: { u: LINE_AT, v: 0 } }, was = this.side; this.frame(t); const rank = { C: 0, PF: 1, SF: 2, SG: 3, PG: 4 };
    for (const [u, v, own] of LANE) { const w = TEAM[own ? t : rival(t)].filter((o) => !took.has(o)).sort((a, b) => rank[ROSTER[a].pos] - rank[ROSTER[b].pos])[0]; took.add(w); at[w] = { u, v }; }
    IDS.filter((w) => !took.has(w)).forEach((w, i) => { at[w] = { u: 9.2 + (i % 2) * 1.1, v: (i - 1.5) * 2.6 }; }); this.places = at; for (const w of IDS) this[w].duty = true;
    if (this.team !== t) { this.team = t; this.touched = false; } this.phase = 'line'; this.wait = 6; this.frame(was);
  }
  // the ball to the shooter
  toLine() {
    const F = this.free, w = F.who; this.phase = 'free'; const from = { ...this.ball }; this.give(w); this.from = { u: from.u, v: from.v, y: from.y, k: 1 }; F.t = 10; F.gap = 0; this[w].duty = false; this[w].armed = false; this.ai[w].t = 1.1 + this.rnd() * 0.6; this.say('free', w, F.left, F.of);
  }
  line(dt) {
    const F = this.free;
    if (this.phase === 'line') {
      this.wait -= dt; if (this.wait > 0 && IDS.some((w) => gap(this[w], this.places[w]) > 0.2)) return;
      for (const w of IDS) Object.assign(this[w], this.places[w], { vu: 0, vv: 0, down: 0, stun: 0 }); this.toLine(); return;
    }
    if (this.has) { if ((F.t -= dt) <= 0 && !this.charge) { this.unline(); this.say('clock', F.who); this.spot = { u: this.ball.u, v: 7.9 }; this.award(rival(teamOf(F.who))); } return; }
    if ((F.gap += dt) > 1.9) this.toLine();
  }
  unline() { for (const w of IDS) this[w].duty = false; this.places = null; this.free = null; }
  // the ball has left the shooter's hand: with the last one everybody may go
  threw() { const F = this.free; F.left--; F.gap = 0; if (F.left > 0) return; this.unline(); this.phase = 'play'; this.grace = 0; }
}
