// Instant replay (see hoops.js): the last seconds of the match are kept, and the last big play in them is shown again in slow
// motion from the side of the court, with what led up to it: the steal, the pass, the move.
import * as THREE from 'three';
import { blend } from './blend.js';
import { touch } from './touch.js';
import { BIG, clip } from './clip.js';

const KEEP = 16; // seconds kept
const { clamp, lerp } = THREE.MathUtils;
const body = (p) => ({ ...p, slam: p.slam && { ...p.slam }, move: p.move && { ...p.move }, swipe: p.swipe && { ...p.swipe } });

export class Tape {
  constructor(game) { this.game = game; this.clear(); }
  clear() { this.frames = []; this.t = 0; this.on = false; this.game.el?.classList.remove('taping'); }
  // is there a big play to show?
  get has() { return this.frames.some((f) => f.big); }

  record(dt, m) {
    const f = this.frames, last = f[f.length - 1]; if (m.phase === 'over' && last?.phase === 'over') return; // nothing more happens
    this.t += dt;
    f.push({ t: this.t, five: m.five, ids: m.ids || ['F', 'D'], ...Object.fromEntries((m.ids || ['F', 'D']).map((w) => [w, body(m[w])])), ball: { ...m.ball }, has: m.has, charge: m.charge, style: m.style, phase: m.phase, winner: m.winner, time: m.time, events: m.events.map((e) => [...e]),
      big: m.events.some((e) => BIG.has(e[0])), cut: m.phase === 'check' && last?.phase !== 'check' }); // cut: they are back at the top of the arc
    while (f.length && f[0].t < this.t - KEEP) f.shift();
  }

  start() {
    const f = this.frames; if (f.length < 20) return false;
    let k = f.length - 1; while (k >= 0 && !f[k].big) k--; const g = this.game;
    const c = this.c = k < 0 ? { mid: null, parts: [{ from: this.t - 4, to: this.t }], notes: [], slow: [] } : clip(f, k, this.game.names); if (this.t - f[0].t < 0.5) return false;
    this.at = -1; this.on = true; if (!this.next()) { this.on = false; return false; }
    g.el.classList.add('taping'); g.ui.skip.textContent = touch.on ? '' : 'Space: skip'; this.note = g.note; g.draw('INSTANT REPLAY'); g.caller.replayed(c.foul); this.play(0); return true;
  }
  // the next piece of it, seen from the side where the ball is; false if there is none
  next() {
    const f = this.frames, p = this.c.parts[++this.at]; if (!p) return false; let i = f.findIndex((x) => x.t >= p.from); if (i < 0) return false; let j = i; while (j < f.length - 1 && f[j + 1].t <= p.to && !f[j + 1].cut) j++; if (j - i < 8) return this.next();
    const at = f[j], five = at.five, p0 = this.pair(at); this.i = i; this.end = j; this.first = this.now = f[i].t; this.far = (p0 || at.ball).u; this.eye = null; this.side = (p0 || (five ? at.ball : at.F)).v > 0 ? -1 : 1; return true;
  }
  // at a foul: between the two of them, wherever the ball is
  pair(s) { const c = this.c.foul; if (!c) return null; const p = s[c.by], q = s[c.on]; return { u: (p.u + q.u) / 2, v: (p.v + q.v) / 2, y: 1.15 }; }
  stop() {
    const g = this.game, m = g.match; this.on = false; this.text = null; g.el.classList.remove('taping'); g.draw(this.note); g.dunked = m.phase === 'scored' ? g.dunked : null;
    if (m.phase === 'play') { g.wait = 0.9; g.tell('Ready?', 0.9); } m.armed = false; for (const w of m.ids || ['F', 'D']) m[w].armed = false; // the press that skipped it is no shot
    g.pose(0);
  }
  // one frame of it; false at the end
  play(dt) {
    const f = this.frames, near = Math.min(...this.c.slow.map((t) => Math.abs(this.now - t + (t === this.c.mid ? 0.2 : 0)))), slow = near < (this.c.slow.length > 1 ? 0.42 : 0.55) ? 0.38 : 0.85, d = dt * slow; this.now += d;
    while (this.i < this.end && f[this.i + 1].t <= this.now) { this.i++; for (const e of f[this.i].events) this.game.noise(e); }
    if (this.i >= this.end && !this.next()) return false;
    const a = f[this.i], b = f[this.i + 1], k = clamp((this.now - a.t) / (b.t - a.t), 0, 1), n = this.c.notes.filter((x) => x.t - 0.6 <= this.now && x.t > this.now - 3).pop(), text = n?.text || 'Replay'; if (text !== this.text) this.game.ui.what.textContent = this.text = text;
    this.seen = { ...a, ...Object.fromEntries(a.ids.map((w) => [w, blend(a[w], b[w], k)])), ball: blend(a.ball, b.ball, k), charge: a.charge && b.charge ? lerp(a.charge, b.charge, k) : a.charge };
    this.game.pose(d, this.seen, this.now); return true;
  }
  // low at the side of the court, drifting round while it follows the ball
  view(cam, dt) {
    const g = this.game, { five } = this.seen, p = this.now - this.first, turn = five && this.far > 12.75, see = (o) => (turn ? { u: 25.5 - o.u, v: -o.v, y: o.y } : o); // at the other basket: the same view, turned round
    const b = see((this.now < this.c.mid + 0.55 || !this.c.foul?.late) && this.pair(this.seen) || this.seen.ball), F = five ? b : see(this.seen.F), D = five ? b : see(this.seen.D), at = (u, y, v) => (turn ? g.at(25.5 - u, y, -v) : g.at(u, y, v)), near = Math.min(b.u, (F.u + D.u) / 2);
    const e = at(clamp(near + 3.4 - p * 0.5, 2.6, five ? 19 : 10.5), 1.35 + Math.max(0, b.y - 1.5) * 0.2, this.side * (5.6 - p * 0.25)), l = at(lerp((F.u + D.u) / 2, b.u, 0.55), clamp(lerp(1, b.y, 0.65), 0.9, 2.9), lerp((F.v + D.v) / 2, b.v, 0.55)), k = 1 - Math.exp(-dt * 5);
    if (!this.eye) { this.eye = e; this.look = l; } else { this.eye.lerp(e, k); this.look.lerp(l, k); }
    const fov = clamp(55 * Math.max(1, 1.25 / cam.aspect), 45, 84); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.copy(this.eye); cam.lookAt(this.look);
  }
}
