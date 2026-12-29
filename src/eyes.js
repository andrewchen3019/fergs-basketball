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
const TURN = 0.0023, UP = 1.25, HANDS_OFF = 2.2; // radians for a pixel of the mouse, how far up and down, and seconds until a thumb's look is over
const round = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const HEIGHT = { F: 0.9, D: 1.3 }; // one on one, on their feet

export class Eyes {
  constructor(game) { this.game = game; this.heads = {}; }
  clear() { this.heads = {}; this.phase = null; }
  head(w) { return this.heads[w] ??= { a: Math.PI, p: 0, fell: 0, still: 9 }; }
  height(w) { const h = (this.game.five ? ROSTER[w].height : HEIGHT[w]) * 0.86; return Math.max(1, h); } // a frog stretches his neck, or he would see nothing but fur
  // what somebody whose head turns by itself looks at
  goal(w, m) {
    const P = m[w], rim = { u: this.game.five && teamOf(w) === 'D' ? LONG : 0, v: 0, y: 3.05 }, up = m.has === w && (m.charge > 0 || P.slam);
    if ((P.duty && (m.phase === 'line' || m.phase === 'free')) || (m.phase === 'free' && m.has === w && !up)) return { u: m.free && teamOf(m.free.who) === 'D' ? LONG : 0, v: 0, y: 2.7 }; // free throws
    if (P.duty) return { u: P.u + (LONG / 2 - P.u) * 0.5, v: P.v * 0.2, y: 1.1 }; // to throw the ball in he looks at the court
    if (up) return rim; if (m.has === w) return { ...rim, y: 1.2 };
    return m.has ? { u: m[m.has].u, v: m[m.has].v, y: m[m.has].y + 0.8 } : m.ball;
  }
  // free: does the mouse or a thumb turn this head?
  update(dt, people, free) {
    const m = this.game.match; if (!m) return; const fresh = m.phase === 'check' && this.phase !== 'check'; this.phase = m.phase;
    for (const w of people) {
      const h = this.head(w), P = m[w], mine = free && (input.pointerLocked || touch.on), dx = mine ? input.mouseDX : 0, dy = mine ? input.mouseDY : 0; h.still = dx || dy ? 0 : h.still + dt;
      h.a = round(h.a + dx * TURN); h.p = clamp(h.p - dy * TURN, -UP, UP); h.fell += ((P.down > 0.35 ? 1 : 0) - h.fell) * (1 - Math.exp(-dt * 9));
      const g = this.goal(w, m), du = g.u - P.u, dv = g.v - P.v, d = Math.hypot(du, dv), shot = m.has === w && (m.charge > 0 || P.slam), jump = !h.seen || fresh || Math.hypot(P.u - h.seen.u, P.v - h.seen.v) > 3; h.seen = { u: P.u, v: P.v };
      const own = !mine || (touch.on ? h.still > HANDS_OFF : false) || (shot && h.still > 0.2) || (((P.duty && (m.phase !== 'inbound' || m.inb?.t > 4.5)) || (m.phase === 'free' && m.has === w)) && h.still > 0.2); if (!own && !jump) continue; // a shot is looked after, unless he looks elsewhere
      const k = jump ? 1 : 1 - Math.exp(-dt * (shot ? 7 : 4.5)); if (d > 0.7) h.a = round(h.a + round(Math.atan2(dv, du) - h.a) * k);
      h.p += (clamp(Math.atan2(g.y - P.y - this.height(w), Math.max(d, 0.7)), -0.55, shot ? 1.1 : 0.5) - 0.05 - h.p) * k;
    }
  }
  // the keys or the stick, as steps on the court
  steer(w, ahead, right) { const { a } = this.head(w), c = Math.cos(a), s = Math.sin(a); return { u: ahead * c - right * s, v: ahead * s + right * c, look: a }; }
  view(cam, w) {
    const g = this.game, P = g.match[w], h = this.head(w), c = Math.cos(h.a), s = Math.sin(h.a), y = P.y + this.height(w) * (1 - h.fell * 0.6), out = -0.12, fov = clamp(80 * Math.max(1, 0.95 / cam.aspect), 80, 94); // a little back, for his hands to be in the picture
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const at = g.at(P.u + c * out, y, P.v + s * out), q = h.p + h.fell * 0.5; cam.position.copy(at); cam.lookAt(at.x + c * Math.cos(q), at.y + Math.sin(q), at.z + s * Math.cos(q));
  }
  // how far to the right (or, below 0, to the left) of where he looks something is, in radians
  aside(w, o) { const P = this.game.match[w]; return round(Math.atan2(o.v - P.v, o.u - P.u) - this.head(w).a); }
}

// Nobody sees the inside of his own head, and plush that round would hide the court from himself. So to himself each has
// another body: his own arms and legs, and a plain trunk that ends below his eyes.
// `on`: is this player drawn as he sees himself? cloth: what colour he wears, null for his own skin
export function headless(o, on, cloth = null) {
  const u = o.userData;
  if (!u.trunk) {
    const L = new Set(u.limbs ? Object.values(u.limbs) : [...u.rig.arms, ...u.rig.legs].map((l) => l.outer)); u.trunk = [];
    o.traverse((x) => { if (!x.isMesh) return; for (let p = x; p && p !== o; p = p.parent) if (L.has(p)) return; u.trunk.push(x); });
  }
  if (on && !u.own) { u.own = ownBody(o, cloth); o.add(u.own); }
  if (u.bare === on) return; u.bare = on; for (const x of u.trunk) x.visible = !on; if (u.own) u.own.visible = on;
}
function ownBody(o, cloth) {
  const u = o.userData, L = u.limbs, arms = L ? [L.armL, L.armR] : u.rig.arms.map((a) => a.outer), legs = L ? [L.legL, L.legR] : u.rig.legs.map((l) => l.outer), g = new THREE.Group(), inv = new THREE.Matrix4(); o.updateWorldMatrix(true, true); inv.copy(o.matrixWorld).invert();
  const mid = (l) => { const s = new THREE.Vector3(); let x = 0; for (const p of l.filter(Boolean)) { const v = p.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv); x += Math.abs(v.x) / 2; s.addScaledVector(v, 0.5); } return { x, y: s.y, z: s.z }; }, a = mid(arms), l = mid(legs), wide = Math.max(a.x, l.x * 1.2), tall = Math.max(a.y - l.y, wide * 0.5);
  let skin = null; (arms[0] || legs[0]).traverse((x) => { if (x.isMesh && !skin && x.geometry.attributes.position.count > 100) skin = x.material; });
  const shape = (pts, m) => { const s = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * wide * 1.06, y)), 28), m); s.scale.z = 0.82; s.receiveShadow = true; g.add(s); return s; }, plain = skin.clone(); plain.onBeforeCompile = () => {}; plain.side = THREE.DoubleSide;
  const shirt = cloth ? new THREE.MeshStandardMaterial({ color: cloth, roughness: 0.85, side: THREE.DoubleSide }) : plain, top = a.y + tall * 0.12;
  shape([[0, l.y - tall * 0.1], [0.6, l.y - tall * 0.06], [0.86, l.y + tall * 0.12], [0.98, l.y + tall * 0.45], [0.96, l.y + tall * 0.8], [0.84, a.y - tall * 0.02], [0.62, a.y + tall * 0.07], [0.34, top], [0, top + tall * 0.02]], shirt);
  g.position.z = (a.z + l.z) / 2 - wide * 0.3; return g;
}
