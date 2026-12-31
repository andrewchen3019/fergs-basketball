// Seeing the game through a player's own eyes: which way each person at this screen looks, the camera in their head, and
// what a step ahead or to the side means from there. A mouse (or a thumb) turns the head freely. Without one it turns by
// itself: to the basket with the ball, else after the ball.
// Directions are those of the match: 0 looks along +u, a quarter turn along +v.
import * as THREE from 'three';
import { input } from './input.js';
import { touch } from './touch.js';
import { ROSTER, teamOf } from './roster.js';
import { LONG } from './five.js';

const { clamp } = THREE.MathUtils;
const TURN = 0.0023, UP = 1.25, LOW = 1.17, HANDS_OFF = 2.2; // radians for a pixel of the mouse, how far up he can look, how far down the lower edge of the picture may point (below that he would see himself without a body), and seconds until a thumb's look is over
const round = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const HEIGHT = { F: 0.9, D: 1.3 }; // one on one, on their feet

export class Eyes {
  // third: seen from behind him instead; track: does his head follow the ball ('ball') or the basket ('rim') by itself?
  constructor(game) { this.game = game; this.heads = {}; this.track = null; try { this.third = localStorage.getItem('fergs-hoops-view') === 'behind'; } catch { this.third = false; } }
  turnView() { this.third = !this.third; try { localStorage.setItem('fergs-hoops-view', this.third ? 'behind' : 'eyes'); } catch { /* not kept */ } return this.third; }
  nextTrack() { return (this.track = { null: 'ball', ball: 'rim', rim: null }[this.track]); }
  clear() { this.heads = {}; this.phase = null; }
  head(w) { return this.heads[w] ??= { a: Math.PI, p: 0, fell: 0, still: 9 }; }
  get down() { return -(LOW - (this.fov || 80) * Math.PI / 360); }
  height(w) { const h = (this.game.five ? ROSTER[w].height : HEIGHT[w]) * 0.86; return Math.max(1, h); } // a frog stretches his neck, or he would see nothing but fur
  // what somebody whose head turns by itself looks at
  goal(w, m) {
    const P = m[w], rim = { u: this.game.five && teamOf(w) === 'D' ? LONG : 0, v: 0, y: 3.05 }, up = m.has === w && (m.charge > 0 || P.slam);
    if ((P.duty && (m.phase === 'line' || m.phase === 'free')) || (m.phase === 'free' && m.has === w && !up)) return { u: m.free && teamOf(m.free.who) === 'D' ? LONG : 0, v: 0, y: 2.7 }; // free throws
    if (P.duty) return { u: P.u + (LONG / 2 - P.u) * 0.5, v: P.v * 0.2, y: 1.1 }; // to throw the ball in he looks at the court
    if (up) return rim; if (this.track === 'ball' && m.has !== w) return m.has ? { u: m[m.has].u, v: m[m.has].v, y: m[m.has].y + 0.8 } : m.ball;
    if (this.track) { const t = m.has || m.shot?.who, far = this.game.five && (t ? teamOf(t) : m.team || teamOf(w)) === 'D'; return { u: far ? LONG : 0, v: 0, y: m.has === w ? 1.2 : 1.8 }; } // where the play goes
    if (m.has === w) return { ...rim, y: 1.2 }; const man = P.stance && this.game.five ? this.game.man(w) : null; if (man) return { u: m[man].u, v: m[man].v, y: m[man].y + 0.8 }; // down in his stance he watches his man
    return m.has ? { u: m[m.has].u, v: m[m.has].v, y: m[m.has].y + 0.8 } : m.ball;
  }
  // free: does the mouse or a thumb turn this head?
  update(dt, people, free) {
    const m = this.game.match; if (!m) return; const fresh = m.phase === 'check' && this.phase !== 'check'; this.phase = m.phase;
    for (const w of people) {
      const h = this.head(w), P = m[w], mine = free && (input.pointerLocked || touch.on), dx = mine ? input.mouseDX : 0, dy = mine ? input.mouseDY : 0; h.still = dx || dy ? 0 : h.still + dt;
      h.a = round(h.a + dx * TURN); h.p = clamp(h.p - dy * TURN, this.down, UP); h.fell += ((P.down > 0.35 ? 1 : 0) - h.fell) * (1 - Math.exp(-dt * 9));
      const V = -(P.vu * P.u + P.vv * P.v) / (Math.hypot(P.u, P.v) || 1), run = Math.hypot(P.vu, P.vv); h.wide = (h.wide || 0) + ((m.has === w && !m.charge && (P.sprint || P.burst > 0 || P.slam) && (run > 3 || V > 3 || P.slam) ? 9 : 0) - (h.wide || 0)) * (1 - Math.exp(-dt * 4)); // he sees more of the court on a drive
      const g = this.goal(w, m), du = g.u - P.u, dv = g.v - P.v, d = Math.hypot(du, dv), shot = m.has === w && (m.charge > 0 || P.slam), jump = !h.seen || fresh || Math.hypot(P.u - h.seen.u, P.v - h.seen.v) > 3; h.seen = { u: P.u, v: P.v };
      const own = !mine || (!!this.track && !dx && !dy) || (P.stance && h.still > 0.3) || (touch.on ? h.still > HANDS_OFF : false) || (shot && h.still > 0.2) || (((P.duty && (m.phase !== 'inbound' || m.inb?.t > 4.5)) || (m.phase === 'free' && m.has === w)) && h.still > 0.2); if (!own && !jump) continue; // a shot is looked after, unless he looks elsewhere
      const k = jump ? 1 : 1 - Math.exp(-dt * (shot ? 7 : 4.5)); if (d > 0.7) h.a = round(h.a + round(Math.atan2(dv, du) - h.a) * k);
      h.p += (clamp(Math.atan2(g.y - P.y - this.height(w), Math.max(d, 0.7)), this.down, shot ? 1.1 : 0.5) - 0.05 - h.p) * k;
    }
  }
  // the keys or the stick, as steps on the court
  steer(w, ahead, right) { const { a } = this.head(w), c = Math.cos(a), s = Math.sin(a); return { u: ahead * c - right * s, v: ahead * s + right * c, look: a }; }
  view(cam, w) {
    const g = this.game, P = g.match[w], h = this.head(w), c = Math.cos(h.a), s = Math.sin(h.a), y = P.y + this.height(w) * (1 - h.fell * 0.6), out = -0.12, fov = clamp((this.third ? 62 : 80) * Math.max(1, 0.95 / cam.aspect), 62, 94) + (h.wide || 0); // a little back, for his hands to be in the picture
    this.fov = fov; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    if (this.third) { // from behind, a little to the side of him, and never out among the seats
      const back = g.five ? 4.5 : 3.6, side = 0.5, high = g.five ? 1.35 : 1.0, tilt = clamp(h.p, -0.7, 0.35), U = clamp(P.u - c * back + s * side, -2.4, g.five ? LONG + 2.4 : 24), V = clamp(P.v - s * back - c * side, -8.6, 8.6), from = g.at(U, Math.max(0.5, P.y * 0.5 + this.height(w) + high - Math.sin(tilt) * 1.6), V), to = g.at(P.u + c * 4, P.y * 0.4 + this.height(w) * (g.five ? 0.7 : 0.8) + Math.sin(tilt) * 4.5, P.v + s * 4);
      cam.position.copy(from); cam.lookAt(to); return;
    }
    const at = g.at(P.u + c * out, y, P.v + s * out), q = h.p + h.fell * 0.5; cam.position.copy(at); cam.lookAt(at.x + c * Math.cos(q), at.y + Math.sin(q), at.z + s * Math.cos(q));
  }
  // how far to the right (or, below 0, to the left) of where he looks something is, in radians
  aside(w, o) { const P = this.game.match[w]; return round(Math.atan2(o.v - P.v, o.u - P.u) - this.head(w).a); }
}

// Nobody sees the inside of his own head, and plush that round would hide the court from himself: to himself he is only his
// arms. (He cannot look down at where the rest of him would be.) on: is this player drawn as he sees himself?
export function headless(o, on) {
  const u = o.userData; if (!u.trunk) { const arms = new Set(u.limbs ? [u.limbs.armL, u.limbs.armR] : u.rig.arms.map((a) => a.outer)); u.trunk = []; o.traverse((x) => { if (!x.isMesh) return; for (let p = x; p && p !== o; p = p.parent) if (arms.has(p)) return; u.trunk.push(x); }); }
  if (u.bare === on) return; u.bare = on; for (const x of u.trunk) x.visible = !on;
}
