// How the computer's players think in five on five. Whoever has the ball stops, looks round, and then does one thing with
// all he has; the others run the play that was called, or stand where they give him room. On defence everybody has a man,
// keeps his eyes on the ball, and they switch when somebody is beaten; when a shot goes up they box out.
// The team that acts always attacks the origin (five.js turns the court), so on defence one's own basket is at LONG.
import { Versus } from './versus.js';
import { COURT, ARC, IDEAL } from './match.js';
import { ROSTER, teamOf } from './roster.js';
import { LONG, SHOT_CLOCK, THROW_IN, TEAM, REST, clamp, gap, toward, rival, big } from './floor.js';

const RIM = { u: 0, v: 0 };
// where they stand to give each other room: the top, the wings and the corners
const WIDE = [[7.4, 0], [5.0, 5.3], [5.0, -5.3], [0.7, 6.98], [0.7, -6.98]].map(([u, v]) => ({ u, v }));
const PLAYS = ['pick', 'pick', 'cut', 'post', 'iso'];

export class Brains extends Versus {
  // ------------------------------------------------------------------ what they see
  // is the way between two places free of the other team? 0 to 1
  lane(p, q, t = this.side) {
    let k = 1; const du = q.u - p.u, dv = q.v - p.v, L = du * du + dv * dv || 1;
    for (const o of TEAM[rival(t)]) { const e = this[o], f = clamp(((e.u - p.u) * du + (e.v - p.v) * dv) / L, 0.08, 1), d = Math.hypot(p.u + du * f - e.u, p.v + dv * f - e.v); k = Math.min(k, clamp((d - 0.45) / 0.8, 0, 1)); }
    return k;
  }
  // how much room somebody has
  room(w) { let d = 9; for (const o of TEAM[rival(teamOf(w))]) d = Math.min(d, gap(this[o], this[w])); return d; }
  // the chance of a bot to make a shot from where he is
  odds(w, cover = clamp(this.cover(w) * 1.4, 0, 0.95) /* they will have a hand up by then */, kind = '') {
    const r = this.dist(this[w]), base = kind === 'Tip-in' ? 0.55 : r < 2.3 ? 0.84 : r < 5 ? 0.6 : r < 7.4 ? 0.565 : 0.565 - (r - 7.4) * 0.2;
    return clamp(base * this.trait(w, r < 2.3 ? 'inside' : r > ARC ? 'three' : 'mid') * this.skill[teamOf(w)].aim * (1 - (r < 2.3 ? 0.46 : r > ARC ? 0.58 : 0.54) * cover) * (this[w].got > this.time - 1.6 && r > 5 && kind !== 'Tip-in' ? 1.06 : 1), 0, 0.93);
  }
  value(w) { return this.odds(w) * this.points(w); }
  // what a drive to the basket is worth from here: less with somebody in front, and less for each who can help
  drive(w) {
    const p = this[w], r = this.dist(p) || 1, us = TEAM[rival(teamOf(w))]; let help = 0, front = false;
    for (const o of us) { const e = this[o], f = clamp((e.u * p.u + e.v * p.v) / (r * r), 0, 1), d = Math.hypot(e.u - p.u * f, e.v - p.v * f); if (f > 0.02 && f < 1 && d < 1.5) { if (gap(e, p) < 2.2 && !front) front = true; else help++; } }
    return (front ? 0.84 * (this.trait(w, 'handle') * this.trait(w, 'inside')) ** 0.5 : 1.25 * this.trait(w, 'inside') ** 0.5) - 0.2 * help - Math.max(0, r - 8) * 0.1;
  }
  // how good a pass to `q` would be
  pick(w, q) {
    const p = this[w], e = this[q], d = gap(e, p), far = this.dist(e), person = this.people.includes(q), job = this.play?.jobs[q]; if (d < 1.6 || d > 11.5 || e.stun > 0) return 0;
    const E = this.endgame(teamOf(w)); return Math.max(0, (far < 9.6 ? this.value(q) : 0.25) + (E?.three ? (this.points(q) === 3 && far < 8.7 ? 0.3 : -0.35) : 0) + (person ? (this.touched ? 0.22 : 0.6) : 0) + (far > 5 && this.points(q) === 3 && this.room(q) > 2 ? 0.12 : 0) + (job === 'roll' || job === 'cut' ? (far < 3.4 ? 0.3 : 0) : job === 'post' && far < 3.8 ? 0.45 : 0)) * (0.2 + 0.8 * this.lane(p, e)) * clamp(1.25 - d * 0.045, 0.6, 1);
  }
  mate(w) { let best = null, top = 0; for (const q of TEAM[teamOf(w)]) if (q !== w) { const k = this.pick(w, q); if (k > top) { top = k; best = q; } } return { best, top }; }

  // ------------------------------------------------------------------ how they move
  go(p, u, v, stop = 0.25, fast = false, pace = 1) { const du = u - p.u, dv = v - p.v, d = Math.hypot(du, dv); if (d < stop) return { ...REST }; const k = Math.min(1, d / 0.8) / d * pace; return { ...REST, u: du * k, v: dv * k, sprint: fast && d > 3 }; }
  // To a place, and then he stands: he only sets off again when it is worth the way. `eye`: what he looks at; on a long
  // way he looks where he runs.
  walk(w, u, v, { stop = 0.3, start = 1, fast = false, pace = 1, eye = this.ball, back = 4.5 } = {}) {
    const p = this[w], a = this.ai[w], d = Math.hypot(u - p.u, v - p.v); if (d < stop) a.on = false; else if (d > start) a.on = true;
    const i = a.on ? this.clearOf(w, this.go(p, u, v, 0.05, fast, pace), d) : { ...REST }; if (!a.on || d < back) i.look = toward(p, eye); return i;
  }
  // not straight into somebody: round him, on the shorter side
  clearOf(w, i, far) {
    const p = this[w], l = Math.hypot(i.u, i.v); if (l < 0.1) return i; const c = Math.atan2(i.v, i.u); let best = null, d = Math.min(1.7, far);
    for (const o in this.ai) if (o !== w) { const e = this[o], k = gap(e, p); if (k < d && Math.cos(toward(p, e) - c) > 0.6) { d = k; best = e; } }
    if (!best) return i; const e = toward(p, best), s = Math.sin(e - c) > 0 ? -1 : 1, f = e + s * Math.min(1.5, Math.asin(Math.min(1, 0.95 / Math.max(d, 0.95)))); if (Math.sin(f - c) * s <= 0) return i;
    return { ...i, u: Math.cos(f) * l, v: Math.sin(f) * l, sprint: i.sprint && d > 1.3 };
  }
  // the button for a dribble move, `side` of the way to `at`
  trickTo(w, name, side, at = RIM) { const p = this[w], c = toward(p, at) + (name === 'back' ? Math.PI : side * 0.9); return { ...REST, u: Math.cos(c), v: Math.sin(c), steal: true, trick: name }; }

  // what bot `w` presses now
  think(w, dt) {
    const p = this[w], a = this.ai[w], t = teamOf(w); a.t -= dt;
    if (p.duty) { if (this.phase === 'inbound' && this.has === w) this.throwIn(w, p, a); return { ...REST, look: toward(p, this.phase === 'line' || this.phase === 'free' ? RIM_OF(this, t) : { u: LONG / 2 + (p.u - LONG / 2) * 0.4, v: 0 }) }; }
    if (this.phase === 'free' && this.has === w) return this.atLine(w, a, dt);
    if (this.phase === 'foul' || this.phase === 'line' || this.phase === 'free') return { ...REST, look: toward(p, this.ball) };
    if (this.team === t && this.phase !== 'play' && (this.taker || this.inb)) { const n = TEAM[t].filter((o) => !this[o].duty && !this.people.includes(o)).indexOf(w); if (n === 0 || n === 1) return this.comeFor(w, p, a, n); }
    if (this.has === w) return this.handle(w, p, a, dt);
    a.shot = null; if (a.mode !== 'off') { a.mode = 'off'; a.on = true; }
    const s = this.pass; if (s && !s.loose && s.to === w) return { ...this.go(p, s.u, s.v, 0.15, true), look: toward(p, this.ball) };
    if (s && this.phase === 'play' && (s.loose || (s.T > 0.65 && s.t > 0.3 && teamOf(s.by) !== t))) { // a ball on the floor, or one long in the air: the nearest two go for it
      const b = this.ball, l = s.loose ? { u: b.u + b.vu * 0.25, v: b.v + b.vv * 0.25 } : s, me = gap(p, l); if (TEAM[t].filter((o) => o !== w && gap(this[o], l) < me).length < 2) return this.go(p, l.u, l.v, 0.1, true);
    }
    if (this.phase === 'play' && !this.has && !this.pass && this.shot) return this.crash(w, p, a, dt);
    return this.team === t ? this.support(w, p, a, dt) : this.guard(w, p, a, dt);
  }

  // ------------------------------------------------------------------ a shot is in the air
  crash(w, p, a, dt) {
    const t = teamOf(w), b = this.ball, l = this.landing(1.3), own = t === teamOf(this.shot.who), rank = TEAM[t].filter((o) => gap(this[o], l) < gap(p, l)).length, soon = this.shot.touched || l.t < 0.45;
    if (!own && !soon) { // between his man and the basket, his back against him, until the ball comes off
      const m = this[this.men[w]] || p, rim = { u: LONG, v: 0 }, d = gap(m, rim) || 1; if (d < 7) return { ...this.walk(w, m.u + (rim.u - m.u) / d * 0.8, m.v - m.v / d * 0.8, { stop: 0.1, start: 0.15, back: 9 }), stance: gap(p, m) < 1.5 };
      return this.walk(w, LONG - 3.5, clamp(p.v, -2, 2), { back: 9 });
    }
    if (own && !big(w) && rank > 0 && ROSTER[w].pos !== 'SF') return this.walk(w, 9.5, clamp(p.v * 0.6, -3, 3), { back: 12, pace: 0.8 }); // the guards see to it that nobody runs away
    if (rank < 2 || (own && big(w))) {
      const i = this.go(p, l.u, l.v, 0.15, true); i.look = toward(p, b); if (own && p.y > 0 && p.pressed) { i.shoot = true; return i; } /* up already: he tips it in if he can */ if (this.shot.touched && b.vy < 0 && b.y > 1.5 && b.y < 2.7 && gap(p, b) < 1 && p.armed && this.rnd() < 6 * dt) i.shoot = true; return i;
    }
    if (own) return this.walk(w, p.u, p.v);
    const m = this[this.men[w]] || p, d = gap(m, l) || 1; return { ...this.walk(w, m.u + (l.u - m.u) / d * 0.8, m.v + (l.v - m.v) / d * 0.8, { stop: 0.1, start: 0.2, back: 9 }), stance: gap(p, m) < 1.5 }; // he keeps his man away from it
  }

  // ------------------------------------------------------------------ throwing in
  // to whoever is free, first of all the point guard; the longer it takes, the less he waits for a better chance
  throwIn(w, p, a) {
    if (a.t > 0) return; a.t = 0.2; const mates = TEAM[teamOf(w)].filter((o) => o !== w), left = this.inb.t; let best = null, top = -9;
    for (const o of mates) { const q = this[o], d = gap(p, q), k = this.lane(p, q) + Math.min(this.room(o), 3) / 3 - Math.max(0, d - 3) * 0.1 + (ROSTER[o].pos === 'PG' ? 0.35 : 0) + (this.people.includes(o) ? 0.25 : 0) + (this.call?.w === o ? 0.5 : 0); if (k > top) { top = k; best = o; } }
    if (top > 1.7 - (THROW_IN - left) * 0.2 || left < 1.3) this.throwTo(w, best);
  }
  // two of them come to where the ball is thrown in, and get free of whoever guards them
  comeFor(w, p, a, n) {
    if (a.t <= 0 || !a.free) {
      a.t = 0.9 + this.rnd() * 0.5; const s = this.taker || this.inb, end = Math.abs(s.v) <= COURT.side, way = end ? (s.u < LONG / 2 ? 0 : Math.PI) : s.v > 0 ? -Math.PI / 2 : Math.PI / 2, near = TEAM[teamOf(w)].filter((o) => o !== w); let top = -1e9;
      for (const r of n ? [4.6, 6] : [2.8, 3.8]) for (const f of [-0.95, -0.4, 0.2, 0.75]) {
        const c = { u: clamp(s.u + Math.cos(way + f) * r, COURT.back + 0.6, LONG - COURT.back - 0.6), v: clamp(s.v + Math.sin(way + f) * r, -COURT.side + 0.6, COURT.side - 0.6) }; let e = 3; for (const o of TEAM[rival(teamOf(w))]) e = Math.min(e, gap(this[o], c));
        const k = e - gap(p, c) * 0.3 - (near.some((o) => gap(this[o], c) < 1.8) ? 2 : 0) + (a.free && gap(a.free, c) < 0.8 ? 0.6 : 0); if (k > top) { top = k; a.free = c; }
      }
    }
    return this.walk(w, a.free.u, a.free.v, { fast: true, start: 0.6, eye: this.taker || this.inb || this.ball });
  }

  // ------------------------------------------------------------------ offence without the ball
  // The play of the team that has the ball. jobs: who does something special; spots: where the others stand; over: it has come to its end
  plan(dt) {
    const h = this.has, t = teamOf(h), p = this[h], r = this.dist(p); let P = this.play;
    if (!P || P.team !== t) P = this.play = { team: t, name: 'bring', t: 0, jobs: {}, spots: {}, over: false, side: 1 };
    P.t += dt;
    if (this.holds(h)) { if (P.name !== 'hold') { this.play = { team: t, name: 'hold', t: 0, jobs: {}, spots: {}, over: false, for: h, side: 1 }; this.space(this.play, h); } return; } if (P.name === 'hold') P.over = true;
    if (P.name === 'bring' ? r < 9.2 : P.over || P.t > 7) this.callPlay(t, h);
    if (P.for !== h && P === this.play) { P.for = h; P.t2 = 0; this.space(P, h); } // somebody else has it now: they make room for him
    // the one with the ball has come to where another one stands: that one goes elsewhere
    const c = Object.keys(P.spots).some((w) => gap(P.spots[w], p) < 2.4 && this.dist(this[w]) < 11); P.crowd = c ? (P.crowd || 0) + dt : 0; if (P.crowd > 0.5) { P.crowd = 0; this.space(P, h); }
    // he goes to the basket: the others move to where he can find them behind the arc
    if (r < 5 && !P.kick && this.phase === 'play' && -(p.vu * p.u + p.vv * p.v) / (r || 1) > 1.8) { P.kick = true; this.space(P, h); } else if (r > 6.5) P.kick = false;
  }
  callPlay(t, h) {
    const was = this.play?.name, bots = TEAM[t].filter((w) => w !== h && !this.people.includes(w)), own = this.people.includes(h); let name = PLAYS[Math.floor(this.rnd() * PLAYS.length)]; if (name === was) name = PLAYS[Math.floor(this.rnd() * PLAYS.length)];
    const P = this.play = { team: t, name, t: 0, jobs: {}, spots: {}, over: false, for: h, set: false, side: this.rnd() < 0.5 ? -1 : 1 }, near = (l) => l.sort((a, b) => gap(this[a], this[h]) - gap(this[b], this[h]))[0], bigs = bots.filter(big), small = bots.filter((w) => !big(w));
    if (name === 'pick' && bigs.length && !(own && this.rnd() < 0.4)) { const w = near(bigs); P.jobs[w] = 'screen'; P.side = this[h].v > 2 ? -1 : this[h].v < -2 ? 1 : P.side; } else if (name === 'post' && bigs.length) { const w = bigs[Math.floor(this.rnd() * bigs.length)]; P.jobs[w] = 'post'; P.side = this[h].v >= 0 ? 1 : -1; } else if (name === 'cut' && small.length) { const w = small[Math.floor(this.rnd() * small.length)]; P.jobs[w] = 'cut'; } else P.name = 'iso';
    this.space(P, h);
  }
  // a person wants a screen: the nearest big one comes, or whoever is near. On which side? Where he pushes the stick, else towards the middle
  callScreen(h, i = REST) {
    const t = teamOf(h), p = this[h], bots = TEAM[t].filter((w) => w !== h && !this.people.includes(w) && !this[w].duty && !(this[w].down > 0)), bigs = bots.filter((w) => big(w) && gap(this[w], p) < 11), near = (l) => l.sort((a, b) => gap(this[a], p) - gap(this[b], p))[0], w = near(bigs) || near(bots); if (!w || this.dist(p) > 12) return;
    const r = this.dist(p) || 1, x = (i.u * p.v - i.v * p.u) / r, P = this.play = { team: t, name: 'pick', t: 0, jobs: { [w]: 'screen' }, spots: this.play?.spots || {}, over: false, for: h, set: false, side: Math.abs(x) > 0.3 ? Math.sign(x) : p.v > 0 ? -1 : 1, asked: true }; this.space(P, h); this.say('screen', w, h, P.side);
  }
  // `h` sends somebody to the basket: the one he looks at, else whoever has the clearest way there
  sendCut(h, to = null) {
    const t = teamOf(h), p = this[h], ok = TEAM[t].filter((w) => w !== h && !this.people.includes(w) && !this[w].duty && !(this[w].down > 0)), w = ok.includes(to) ? to : ok.filter((o) => this.dist(this[o]) < 11).sort((a, b) => this.lane(this[b], RIM) + this.lane(p, this[b]) * 0.5 - this.lane(this[a], RIM) - this.lane(p, this[a]) * 0.5)[0]; if (!w || this.dist(this[w]) < 2) return;
    const P = this.play || (this.play = { team: t, name: 'cut', t: 0, jobs: {}, spots: {}, over: false, for: h, side: 1 }); for (const o in P.jobs) if (P.jobs[o] === 'cut') delete P.jobs[o]; P.jobs[w] = 'cut'; P.t = Math.min(P.t, 3); P.over = false; Object.assign(this.ai[w], { wait: 0.05, side: 0, cut: 0, under: 0, on: true }); this.say('cut', w, h);
  }
  // `w` takes another man: whoever has the ball if he is near, else the nearest; the one who had that man takes his
  switchMan(w) {
    const t = this.team; if (!t || t === teamOf(w)) return; const was = this.men[w], p = this[w], o = TEAM[t].filter((x) => x !== was && gap(this[x], p) < 7).sort((a, b) => gap(this[a], p) - (a === this.has ? 3 : 0) - gap(this[b], p) + (b === this.has ? 3 : 0))[0]; if (!o) return;
    const mate = TEAM[teamOf(w)].find((x) => x !== w && this.men[x] === o); this.men[w] = o; if (mate) { this.men[mate] = was; this.ai[mate].on = true; } this.menT = 2.5; this.say('switch', w, o, mate || null);
  }
  // a place of his own for everybody who has no job, far from the ball and from each other
  space(P, h) {
    const p = this[h], t = P.team, free = TEAM[t].filter((w) => w !== h && !this.people.includes(w) && !P.jobs[w]), busy = [p, ...this.people.filter((w) => w !== h && teamOf(w) === t).map((w) => this[w])], old = P.spots; P.spots = {};
    const low = Object.values(P.jobs).includes('post') ? null : { u: P.kick ? 0.8 : 1.5, v: (p.v >= 0 ? -1 : 1) * (P.kick ? 4.8 : 3.8) }, left = WIDE.filter((s) => busy.every((b) => gap(b, s) > 3.2)); // low: beside the basket on the far side
    const centre = low && free.find((w) => ROSTER[w].pos === 'C') || (low && free.find(big)); if (centre) { P.spots[centre] = low; free.splice(free.indexOf(centre), 1); }
    const pairs = free.flatMap((w) => left.map((s) => [gap(this[w], s) - (old[w] === s ? 3 : 0) + (big(w) && s.u > 7 ? 2 : 0) - (P.kick && s.u < 1 ? 1.5 : 0) + (ROSTER[w].pos === 'SG' && s.u > 7 ? 1.5 : 0) - (ROSTER[w].pos === 'PG' && s.u > 7 ? 1.5 : 0), w, s])).sort((a, b) => a[0] - b[0]); for (const [, w, s] of pairs) if (!P.spots[w] && !Object.values(P.spots).includes(s)) P.spots[w] = s;
    for (const w of free) P.spots[w] ??= { u: 9.8, v: this[w].v >= 0 ? 4.2 : -4.2 };
  }
  support(w, p, a, dt) {
    const lurk = this.ball.u < LONG - 11 && TEAM[rival(teamOf(w))].find((o) => this[o].u > LONG - 11); // one of the others waits at their basket: somebody stays back with him
    if (lurk) { const q = this[lurk], me = gap(p, q); if (!TEAM[teamOf(w)].some((o) => o !== w && o !== this.has && !this.people.includes(o) && gap(this[o], q) < me)) return this.walk(w, Math.min(LONG - 0.8, q.u + (LONG - q.u) * 0.3), q.v * 0.75, { fast: true }); }
    const P = this.play, h = this.has || this.pass?.to; if (!P || P.team !== teamOf(w) || !h) return this.walk(w, p.u, p.v);
    const q = this[h], job = P.jobs[w];
    if (job === 'screen') { // beside whoever guards the ball, and there he stands like a wall
      const o = this[this.foe(h)], r = this.dist(q) || 1, k = P.side, u = o.u - (-q.v / r) * -k * 0.8, v = o.v - (q.u / r) * -k * 0.8 * -1, d = Math.hypot(u - p.u, v - p.v);
      if (P.set) { P.since = (P.since || 0) + dt; if (P.since > (P.asked ? 2.6 : 0.55) || (this.dist(q) < this.dist(p) - 0.2)) { P.jobs[w] = 'roll'; a.on = true; } return { ...REST, look: toward(p, o) }; }
      if (d < 0.4 && this.has) { P.set = true; if (P.asked) this.say('ready', w, h, P.side); } if (P.t > 4) { delete P.jobs[w]; this.space(P, h); } return this.walk(w, u, v, { fast: true, stop: 0.12, start: 0.3, eye: o });
    }
    if (job === 'roll' || job === 'cut') { // hard to the basket, his hands ready
      if (job === 'cut') { a.wait = (a.wait ?? 0.5 + this.rnd() * 0.5) - dt; if (a.wait > 0) return this.walk(w, p.u, p.v); a.side ||= p.v > 0 ? 1 : -1; }
      a.cut = (a.cut || 0) + dt; const side = job === 'roll' ? P.side : a.side; if (gap(p, { u: 1.1, v: side * 1.1 }) < 0.5) a.under = (a.under || 0) + dt;
      if (a.cut > 2.4 || a.under > 0.5) { a.cut = a.under = 0; a.side = 0; a.wait = undefined; delete P.jobs[w]; if (job === 'cut') P.over = true; this.space(P, h); }
      return { ...this.clearOf(w, this.go(p, 1.1, side * 1.1, 0.2, true), 9), ...(this.dist(p) < 4.5 ? { look: toward(p, this.ball) } : {}) };
    }
    if (job === 'post') return this.walk(w, 2.3, P.side * 2.6, { stop: 0.25, start: 0.7 });
    const s = P.spots[w]; if (!s) return this.walk(w, p.u, p.v); const d = gap(p, s), far = this.dist(p) > this.dist(this.ball) + 4;
    // somebody guards him too closely, and looks only at the ball: behind his back to the basket
    if (P.name !== 'bring' && P.name !== 'hold' && d < 1 && !Object.values(P.jobs).some((j) => j === 'cut' || j === 'roll') && this.has && this.dist(q) > 5 && !big(w) && (a.back = (a.back || 0) + dt) > 1.8) { a.back = this.rnd() * 1.5; if ((this.room(w) < 1.3 || this.lane(q, p) < 0.3 /* his man stands in the way of the pass */) && this.lane(p, RIM) > 0.5) P.jobs[w] = 'cut'; }
    return this.walk(w, s.u, s.v, { stop: 0.35, start: 1.3, fast: far, pace: d > 2.5 ? 1 : 0.7 });
  }

  // ------------------------------------------------------------------ with the ball
  shootNow(w, a) { a.shot = { at: IDEAL - 0.008 }; return { ...REST, shoot: true }; }
  letGo(a, dt) { if (!a.shot) a.shot = { at: IDEAL }; if (this.charge >= a.shot.at) { a.shot = null; return { ...REST }; } if ((a.shot.t = (a.shot.t || 0) + dt) > 1.4) a.shot = null; return { ...REST, shoot: true }; }
  atLine(w, a, dt) {
    if (this.charge || a.shot) return this.letGo(a, dt); if (a.t > 0) return { ...REST };
    const good = this.rnd() < clamp(0.66 * this.trait(w, 'mid') ** 0.6 * this.skill[teamOf(w)].aim ** 0.4, 0.4, 0.93); a.shot = { at: good ? IDEAL - 0.008 : IDEAL + 0.17 }; return { ...REST, shoot: true };
  }
  look(w, a, secs) { a.mode = 'look'; a.t = secs * this.skill[teamOf(w)].think; a.seen = this.time; }
  // does he let the clock run? If it is even, or there will be time for another shot, an open way to the basket is too good to leave
  holds(w) { const E = this.endgame(teamOf(w)), r = this.dist(this[w]); return !!E?.hold && (E.kill || TEAM[rival(teamOf(w))].some((q) => this.dist(this[q]) < r + 0.5)) && !(this.charge > 0) ? E : null; }
  // he dribbles away from whoever comes, or gives it to somebody with more room
  keepAway(w, p, a, E) {
    const foes = TEAM[rival(teamOf(w))], d = this.room(w);
    if (d < 1.7 && this.grace <= 0) { const q = TEAM[teamOf(w)].filter((o) => o !== w && gap(p, this[o]) > 2.5 && gap(p, this[o]) < 10 && this.room(o) > 2.2 && this.lane(p, this[o]) > 0.75).sort((x, y) => this.room(y) - this.room(x))[0]; if (q) { a.mode = 'throw'; a.to = q; a.t = 0.08; return { ...REST, look: toward(p, this[q]) }; } }
    if (!E.kill && this.dist(p) > 10.5) { const c = this.around(w, a, { u: 8.6, v: clamp(p.v * 0.6, -3, 3) }); return { ...REST, u: c.u * 0.8, v: c.v * 0.8, look: Math.atan2(c.v, c.u) }; } // first up the floor
    if (d > 2.9) return { ...REST, look: toward(p, RIM) };
    if (a.run === undefined || this.time > (a.runT || 0)) {
      a.runT = this.time + 0.28; const was = a.run; let top = -99; for (let i = 0; i < 12; i++) {
        const c = i * Math.PI / 6, q = { u: p.u + Math.cos(c) * 2.2, v: p.v + Math.sin(c) * 2.2 }, out = Math.max(0, Math.abs(q.v) - COURT.side + 1, q.u - LONG + 1, COURT.back + 1.5 - q.u); let k = 4.5; for (const o of foes) k = Math.min(k, gap(this[o], q));
        k += -out * 4 - Math.max(0, 5.5 - this.dist(q)) * 0.3 + (was === undefined ? 0 : 0.5 * Math.cos(c - was)); if (k > top) { top = k; a.run = c; }
      }
    }
    return { ...REST, u: Math.cos(a.run), v: Math.sin(a.run), sprint: d < 1.8 && p.breath > 0.1 };
  }
  // behind, and the others could simply dribble out the clock: there is only one way to stop it
  mustFoul(t) { const E = this.endgame(rival(t)); return !!E?.kill && this.left > 0.7 && this.score[rival(t)] - this.score[t] <= 9; }
  handle(w, p, a, dt) {
    if (p.slam || p.move) return { ...REST }; if (this.charge || a.shot) return this.letGo(a, dt);
    const r = this.dist(p) || 1, E = this.endgame(teamOf(w)), hold = this.holds(w), late = this.clock < 5 || (!!E?.chase && E.last && this.left < 9) || (!!E?.last && !E.hold), o = this[this.foe(w)], in_ = -(p.vu * p.u + p.vv * p.v) / r / this.tempo, mates = TEAM[teamOf(w)].filter((q) => q !== w), rim = toward(p, RIM), away = !TEAM[rival(teamOf(w))].some((q) => this.dist(this[q]) < r + 0.5), P = this.play;
    if (!['look', 'bring', 'wait', 'go', 'throw'].includes(a.mode)) { this.look(w, a, 0.4 + this.rnd() * 0.5); if (r > 4 && r < 8.2 && this.room(w) > 1.75 && this.grace <= 0) { a.t = 0.1; a.quick = true; } } // caught in the open: up it goes
    if (E?.last && !E.hold && this.left < 1.35 && p.y === 0 && p.armed && (r > 2.6 || E.three)) return this.shootNow(w, a); // now or never, from wherever he is
    if (!hold && !(E?.three && E.last) && this.grace <= 0 && p.armed && p.y === 0 && (r < 2.0 || (r < 3.1 && in_ > 3.5 && gap(o, p) > 1.3))) return { ...REST, u: a.lay ? p.v / r : -p.u / r, v: a.lay ? -p.u / r : -p.v / r, shoot: true };
    const mine = this.people.find((q) => q === this.call?.w && teamOf(q) === teamOf(w)); if (mine && a.mode !== 'throw' && gap(p, this[mine]) < 12 && this.lane(p, this[mine]) > 0.35) { a.mode = 'throw'; a.to = mine; a.t = 0.15; }
    if (hold && a.mode !== 'throw') { a.mode = 'hold'; return this.keepAway(w, p, a, hold); }
    if (a.mode === 'hold') this.look(w, a, 0.1);
    if (away && !(E?.three && E.last) && r > 3 && a.mode !== 'go' && a.mode !== 'throw') { a.mode = 'go'; a.time = 0; a.way = 0; } // nobody before him: he runs

    const m = this.misser; if (m && !hold && teamOf(m) !== teamOf(w) && this.time - this.missedAt < 0.3 && gap(this[m], p) < 1.6 && r < 9.6 && this.grace <= 0) { this.misser = null; a.mode = 'go'; a.time = a.stuck = a.tries = 0; a.way = 0; a.look2 = 0.3; p.burst = 0.5; } // somebody reached for it and missed: past him
    if (a.mode === 'throw') { // he turns to the other one first
      const q = this[a.to]; if (a.t > 0) return { ...REST, look: toward(p, q) }; if (this.lane(p, q) > (late ? 0.25 : 0.4)) { this.throwTo(w, a.to); a.mode = 'off'; return { ...REST }; } this.look(w, a, 0.4);
    }
    if (r > (a.mode === 'bring' ? 8.2 : 9.6) && a.mode !== 'go') { // up the floor at his ease; a big one gives it to a guard
      a.mode = 'bring'; if (a.t <= 0) { a.t = 0.7; const g = mates.find((q) => ROSTER[q].pos === 'PG'); if (g && ROSTER[w].pos !== 'SG' && gap(p, this[g]) > 1.8 && gap(p, this[g]) < 9 && this.room(g) > 1.4 && this.lane(p, this[g]) > 0.7) { a.mode = 'throw'; a.to = g; a.t = 0.2; return { ...REST }; } }
      const c = this.around(w, a, { u: 7.4, v: clamp(p.v * 0.6, -2.5, 2.5) }); return { ...REST, u: c.u, v: c.v, look: Math.atan2(c.v, c.u), sprint: (late || !!E?.chase) && r > 10 };
    }
    if (a.mode === 'bring') this.look(w, a, (0.7 + this.rnd() * 0.5) * (E?.chase ? 0.35 : 1));
    if (a.mode === 'wait') { // for the screen
      if (!P || P.over || a.t <= 0 || late) this.look(w, a, 0.2); else if (P.set) { if ((a.set = (a.set || 0) + dt) > 0.16) { a.set = 0; return this.attackFrom(w, p, a, P.side); } } else a.set = 0;
      return { ...REST, look: rim };
    }
    if (a.mode === 'go') return this.driveOn(w, p, a, dt, { r, late, o, away });
    // he stands, dribbles, and looks from one to the other
    if (a.t > 0) { const n = Math.floor((this.time - a.seen) / 0.42) % (mates.length + 1), q = mates[(n + w.length) % mates.length]; return { ...REST, look: n === 0 ? rim : rim + clamp(Math.atan2(Math.sin(toward(p, this[q]) - rim), Math.cos(toward(p, this[q]) - rim)), -1.1, 1.1) }; }
    return this.decide(w, p, a, { r, late, o, E });
  }
  // what each of them would rather do: a shooter looks for the open three, a big one for the basket, and a point guard for the others
  likes(w, r) { const pos = ROSTER[w].pos, three = this.points(w) === 3; return pos === 'PG' ? (three ? -0.2 : -0.08) : pos === 'SG' ? (three && this.room(w) > 1.7 ? 0.06 : 0) : big(w) ? (r < 3.4 ? 0.12 : three ? -0.35 : 0) : three ? -0.15 : 0; }
  decide(w, p, a, { r, late, o, E }) {
    const gone = E?.last ? 0 : SHOT_CLOCK - this.clock, room = this.room(w), calm = E?.last && !E.three && this.left > 3.2 /* there is time to get to the basket */, bar = (calm ? 0.85 : late ? 0.15 : 1.16 - 0.033 * gone) - (E?.chase && !calm ? 0.22 : 0), own = r < 8.7 ? this.value(w) + this.likes(w, r) + (E?.three ? (this.points(w) === 3 ? 0.4 : -0.6) : 0) : 0, { best, top } = this.mate(w), run = this.drive(w) - (E?.three && E.last ? 0.9 : 0), P = this.play; a.lay = this.rnd() < 0.45;
    const quick = a.quick && own > 0.92; a.quick = false; if (quick) return this.shootNow(w, a);
    if (own > bar && r > 2 && own > top - 0.15 && own > run - (calm ? -0.12 : 0.1) && this.grace <= 0) return this.shootNow(w, a);
    if (best && this.lane(p, this[best]) > 0.45 && this.grace < 0.6 && (top > Math.max(own, run) + 0.12 && top > bar - 0.12 || (this.people.includes(best) && !this.touched) || late && top > 0.7)) { a.mode = 'throw'; a.to = best; a.t = 0.14; return { ...REST }; }
    if (P?.name === 'pick' && !P.over && Object.values(P.jobs).includes('screen') && !late) { if (P.set) return this.attackFrom(w, p, a, P.side); a.mode = 'wait'; a.t = 2.6; return { ...REST }; }
    if (late && E?.three && E.last) { if (own > 0.3 && this.grace <= 0) return this.shootNow(w, a); a.t = 0.15; a.mode = 'look'; a.seen = this.time; const s = this.around(w, a, { u: 7.4, v: clamp(p.v * 0.8, -3, 3) }); return r > 8.4 ? { ...REST, u: s.u, v: s.v } : r < 7 ? { ...REST, u: p.u / r, v: p.v / r } : { ...REST }; }
    if (run > bar + 0.04 || late || (P?.name === 'iso' && P.t > 1.2 && this.rnd() < 0.5)) return this.attackFrom(w, p, a, 0);
    // nothing yet: on to the next one, or he tries whoever guards him
    const next = TEAM[teamOf(w)].filter((q) => q !== w && this.dist(this[q]) > 4.5 && this.dist(this[q]) < 10 && gap(this[q], p) > 3 && gap(this[q], p) < 9 && q !== a.gave && this.lane(p, this[q]) > 0.6).sort((x, y) => this.pick(w, y) - this.pick(w, x))[0];
    if (next && this.rnd() < 0.62) { a.mode = 'throw'; a.to = next; a.t = 0.16; if (P && P.name !== 'pick' && P.t > 2) P.over = true; return { ...REST }; }
    this.look(w, a, 0.55 + this.rnd() * 0.6); if (P && P.t > 4) P.over = true;
    return room < 1.7 && this.moveT <= 0 && this.rnd() < 0.4 ? this.trickTo(w, this.rnd() < 0.6 ? 'legs' : 'behind', this.rnd() < 0.5 ? -1 : 1) : { ...REST };
  }
  // he goes, past the side of whoever guards him that is open, or where the screen is; first a move to get him off balance
  attackFrom(w, p, a, side) {
    const o = this[this.foe(w)], r = this.dist(p) || 1, free = (s) => { const c = toward(p, RIM) + s * 0.55, q = { u: p.u + Math.cos(c) * 2.6, v: p.v + Math.sin(c) * 2.6 }; let d = 3; for (const e of TEAM[rival(teamOf(w))]) if (this[e] !== o) d = Math.min(d, gap(this[e], q)); return d + (Math.abs(q.v) > 6.8 ? -2 : 0); };
    a.way = side || (Math.abs(free(1) - free(-1)) < 0.3 ? (this.rnd() < 0.5 ? 1 : -1) : free(1) > free(-1) ? 1 : -1); a.mode = 'go'; a.time = a.stuck = 0; a.tries = 0; a.look2 = 0.3; const front = gap(o, p) < 2 && this.dist(o) < r;
    if (this.play) this.play.gone = true;
    if (front && !side && this.moveT <= 0 && this.rnd() < 0.85) { const all = ['cross', 'hesi', 'inout', 'behind', 'cross']; return this.trickTo(w, all[Math.floor(this.rnd() * all.length)], a.way); }
    return { ...REST, u: -p.u / r, v: -p.v / r };
  }
  // round whoever is in the way, always on the side he chose
  around(w, a, to) {
    const p = this[w], c = toward(p, to); let near = null, d = 2.2; for (const o of TEAM[rival(teamOf(w))]) { const e = this[o], k = gap(e, p); if (k < d && Math.cos(toward(p, e) - c) > 0.35) { d = k; near = e; } }
    if (!near) { return { u: Math.cos(c), v: Math.sin(c) }; } if (!a.way || a.past !== near) { const s = Math.sin(toward(p, near) - c); if (!a.way || Math.abs(s) > 0.3) a.way = s > 0 ? -1 : 1; a.past = near; }
    const e = toward(p, near), f = e + a.way * Math.min(1.35, Math.asin(Math.min(1, 1.05 / Math.max(d, 1.05)))), k = Math.sin(f - c) * a.way > 0 ? f : c; return { u: Math.cos(k), v: Math.sin(k) };
  }
  driveOn(w, p, a, dt, { r, late, away }) {
    a.time += dt; const rivals = TEAM[rival(teamOf(w))], c = toward(p, RIM), wall = rivals.some((o) => gap(this[o], p) < 1.2 && Math.cos(toward(p, this[o]) - c) > 0.55), speed = Math.hypot(p.vu, p.vv);
    a.stuck = wall && (p.bump > 0 || speed < 1.8) && a.time > 0.35 ? a.stuck + dt : 0;
    if (!away && (a.look2 -= dt) <= 0 && r < 7.5) { a.look2 = 0.28; const { best, top } = this.mate(w); if (best && wall && top > Math.max(1.0, this.value(w) + 0.15) && this.lane(p, this[best]) > 0.5) { this.throwTo(w, best); if (this.play) this.play.over = true; return { ...REST }; } } // help has come: somebody is free
    if (a.stuck > 0.18 || a.time > 3.6) {
      const v = this.value(w), { best, top } = this.mate(w); a.stuck = 0; if (this.play) this.play.over = true;
      if (r < 5.2 && (v > 0.62 || late) && v > top - 0.25) return this.shootNow(w, a);
      if (best && top > 0.6 && this.lane(p, this[best]) > 0.45) { a.mode = 'throw'; a.to = best; a.t = 0.08; return { ...REST }; }
      if (a.tries++ < 1 && this.moveT <= 0) { a.way = -a.way || 1; return this.trickTo(w, 'spin', a.way); } // back the other way
      this.look(w, a, 0.4); return this.moveT <= 0 && r < 8 ? this.trickTo(w, 'back', 0) : { ...REST };
    }
    const k = this.around(w, a, RIM); return { ...REST, u: k.u, v: k.v, sprint: p.breath > 0.15 };
  }

  // ------------------------------------------------------------------ defence
  // Who guards whom: decided when the ball changes hands, by position and by the shortest ways. After that they only switch,
  // two of them at a time: when somebody else is in a better place to stop the one with the ball
  match(dt = 0) {
    const t = this.team || 'F'; if (this.menOf !== t) {
      this.menOf = t; const pairs = []; for (const d of TEAM[rival(t)]) for (const a of TEAM[t]) pairs.push([gap(this[d], this[a]) * 0.5 - (ROSTER[d].pos === ROSTER[a].pos ? (this.people.includes(d) ? 99 /* a person always has the same man */ : 3) : big(d) === big(a) ? 1 : 0), d, a]);
      pairs.sort((x, y) => x[0] - y[0]); const men = {}, taken = new Set(); for (const [, d, a] of pairs) if (!men[d] && !taken.has(a)) { men[d] = a; taken.add(a); } this.men = men; this.menT = 0.5; return;
    }
    if ((this.menT -= dt) > 0) return; this.menT = 0.12; const h = this.has; if (!h || teamOf(h) !== t || this.phase !== 'play') return;
    const q = this[h], rim = { u: t === 'F' ? 0 : LONG, v: 0 }, r = gap(q, rim), all = TEAM[rival(t)], on = all.find((d) => this.men[d] === h); if (r > 13 || !on || this.people.includes(on)) return;
    const how = (d) => { const p = this[d]; return gap(p, q) + (gap(p, rim) < r + 0.25 ? 0 : 1.6) + (p.down > 0 || p.stun > 0.4 ? 3 : 0); }, was = how(on);
    const near = all.filter((d) => d !== on && !this.people.includes(d)).map((d) => [how(d), d]).sort((x, y) => x[0] - y[0])[0]; // a person keeps his man, until he asks for another one: he shall know whom to guard
    if (near && was > 2.1 && near[0] < was - 0.8) { const o = this.men[near[1]]; this.men[near[1]] = h; this.men[on] = o; this.menT = 0.9; this.ai[near[1]].on = this.ai[on].on = true; }
  }
  // how much bot `w` makes of a habit of `o`
  knows(w, o, what) { return this.people.includes(o) ? this.habits.get(o, what, this.time, this.skill[teamOf(w)].wits) : 0; }
  // a pump fake: whoever stands before him may go up for it, unless he has seen too many of them
  faked(o) {
    const d = this.foe(o), p = this[d]; if (!this.people.includes(o)) return; if (!this.people.includes(d) && gap(p, this[o]) < 2.2 && p.y === 0 && p.stun <= 0 && this.rnd() < 0.6 * (this[o].fresh ?? 1) * (1 - 0.75 * this.knows(d, o, 'fake'))) this.ai[d].bite = 0.06 + this.rnd() * 0.08; this.habits.did(o, 'fake', this.time); this[o].fresh *= 0.6;
  }
  guard(w, p, a, dt) {
    const sk = this.skill[teamOf(w)], h = this.has, m = this[this.men[w]] || this[TEAM[rival(teamOf(w))][0]], b = h ? this[h] : this.pass && !this.pass.loose ? { u: this.pass.u, v: this.pass.v } : this.ball, home = { u: LONG, v: 0 }, on = h && this.men[w] === h, next = this.pass && this.men[w] === this.pass.to, d = gap(m, home) || 1, mine = gap(p, home);
    const eye = h ? this[h] : this.ball, t = teamOf(w), grab = this.mustFoul(t), E = this.endgame(rival(t)), shut = E?.three ? 1 : 0; let u, v, o = {};
    if (on || next) { // in his way, an arm's length off, and a moment behind what he does
      const lag = 1 - Math.exp(-dt / (0.1 * sk.think)); if (a.man !== m) { a.man = m; a.mu = m.u; a.mv = m.v; } a.mu += (m.u + m.vu * 0.18 - a.mu) * lag; a.mv += (m.v + m.vv * 0.18 - a.mv) * lag;
      const e = { u: a.mu, v: a.mv }, l = gap(e, home) || 1, off = m.duty ? 1.5 : grab ? 0.2 : this.charge ? 0.8 : (l > 10 ? 2.2 : l > 7.8 ? 1.35 : 1) * (1 - (l > 5.5 && l < 10 ? 0.3 * Math.max(shut, this.knows(w, this.men[w], 'three')) : 0) + (l > 3 ? 0.25 * this.knows(w, this.men[w], 'paint') : 0)), k = Math.min(off, l * 0.8) / l, s = this.knows(w, this.men[w], 'side') * 0.35 * clamp((l - 2) / 2, 0, 1); u = e.u + (home.u - e.u) * k - (home.v - e.v) / l * s; v = e.v + (home.v - e.v) * k + (home.u - e.u) / l * s; o = { stop: 0.1, start: 0.22, fast: true, back: mine > d + 1 ? 2.5 : 9 };
    } else { // between his man and the basket, the further off the ball is the deeper, and always where he sees both
      a.man = null; const far = gap(m, b), k = clamp((far - 2.3) * 0.42 * (1 + 0.35 * (h ? this.knows(w, h, 'paint') : 0) - 0.4 * Math.max(shut, this.knows(w, this.men[w], 'three'))), 0.9, 4), f = Math.min(k, d * 0.75) / d; u = m.u + (home.u - m.u) * f; v = m.v + (home.v - m.v) * f; const s = clamp(far * 0.03, 0.05, 0.22); u += (b.u - u) * s * 0.4; v += (b.v - v) * s;
      if (d < 4.2) { const l = far || 1; u = m.u + (b.u - m.u) / l * 0.75; v = m.v + (b.v - m.v) / l * 0.75; } // one who waits under the basket: in front of him, in the way of the pass
      if (h) { // the ball comes through: whoever is nearest to the basket steps in its way
        const q = this[h], l = gap(q, home), first = TEAM[teamOf(w)].find((x) => this.men[x] === h), beaten = first && (gap(this[first], home) > l + 0.1 || this[first].down > 0) && l < 8;
        if (beaten && !TEAM[teamOf(w)].some((x) => x !== w && x !== first && gap(this[x], q) + gap(this[x], home) < gap(p, q) + mine)) { u = q.u + (home.u - q.u) * Math.min(0.5, 1.3 / l); v = q.v + (home.v - q.v) * Math.min(0.5, 1.3 / l); a.on = true; }
      }
      o = { stop: 0.35, start: 0.95, fast: true, back: 5 };
    }
    if (u < LONG - 11.5 && !(grab && on)) { u = LONG - 9.5; v *= 0.6; } // he does not chase them over the whole court
    const i = this.walk(w, u, v, { ...o, eye }); if (on && !i.sprint && h && !this[h].duty) i.sprint = gap(p, { u, v }) > 0.55 && p.breath > 0.1;
    if (h && this.phase === 'play') {
      const q = this[h], near = gap(p, q); if (on && near < 1.9 && !i.sprint) i.stance = true; if (this.charge > 0.05 && near < 2.2 && p.y === 0) i.hands = true;
      if (a.bite > 0 && (a.bite -= dt) <= 0) { i.shoot = true; i.hands = false; p.bit = true; }
      if ((this.charge > 0.12 || q.slam) && near < 2) { if (a.seen2 !== h) { a.seen2 = h; a.leap = this.rnd() < (q.slam ? 0.3 : 0.62) * sk.jump * Math.min(1.25, this.trait(w, 'block')) * (1 - 0.45 * this.knows(w, h, 'fake')) ? 0.05 + this.rnd() * 0.22 : 9; } if ((a.leap -= dt) <= 0) { i.shoot = true; a.leap = 9; } } else if (!this.charge && !q.slam) a.seen2 = null;
      if (grab && on) { i.stance = false; if (near < 1.2 && !this.charge && !q.slam && this.rnd() < 9 * dt) i.steal = true; } // he grabs him
      else if (near < 1.25 && !this.charge && !(this.left !== null && this.left < 20 && this.score[t] > this.score[rival(t)]) /* ahead: no foolish foul now */ && this.rnd() < 0.08 * sk.hands * this.trait(w, 'steal') * dt) i.steal = true;
    }
    return i;
  }
}
const RIM_OF = (m) => ({ u: m.free && m.side !== teamOf(m.free.who) ? LONG : 0, v: 0 }); // the basket that free throws are shot at
