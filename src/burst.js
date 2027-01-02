// What shows that a shot was blocked: a flash where the hand meets the ball, a ring that spreads from there, and a trail
// behind the ball as it flies away, all in the colour of the blocker's team.
import * as THREE from 'three';

const FLASH = 0.55, TRAIL = 0.9, FADE = 0.4, EVERY = 0.03; // seconds
const paint = (f) => { const c = document.createElement('canvas'); c.width = c.height = 128; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const star = () => paint((g) => { g.translate(64, 64); g.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 24 : i % 4 ? 46 : 62, a = i * Math.PI / 12; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#fff'; g.fill(); });
const ring = () => paint((g) => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke(); });
const glow = () => paint((g) => { const r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

export class Burst {
  constructor(parent) {
    const one = (map, over) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: !over, fog: false, toneMapped: false })); s.visible = false; s.renderOrder = over ? 8 : 5; parent.add(s); return s; };
    const soft = glow(); this.ring = one(ring(), true); this.star = one(star(), true); this.core = one(this.star.material.map, true); this.trail = Array.from({ length: 16 }, () => Object.assign(one(soft, false), { age: 9 })); this.t = 9; this.next = 0; this.at = new THREE.Vector3(); this.spot = new THREE.Vector3(); this.parent = parent;
  }
  fire(at, color, tail = true) { this.t = 0; this.tail = tail; this.next = 0; for (const s of [this.ring, this.star, this.core]) s.material.rotation = Math.random() * 6; this.at.copy(at); for (const s of [this.ring, this.star, ...this.trail]) s.material.color.set(color); }
  stop() { this.t = 9; for (const s of [this.ring, this.star, this.core, ...this.trail]) { s.visible = false; s.age = 9; } }
  update(dt, ball) {
    this.t += dt; const k = this.t / FLASH, on = k < 1;
    for (const [s, o] of [[this.ring, 1 - k], [this.star, 1 - k * k], [this.core, 1 - k * 1.6]]) { s.visible = on && o > 0; s.material.opacity = Math.max(0, o); }
    if (this.tail && this.t < TRAIL && this.t >= this.next) { this.next = this.t + EVERY; const s = this.trail.reduce((a, b) => (b.age > a.age ? b : a)); s.age = 0; s.position.copy(ball); }
    for (const s of this.trail) { s.age += dt; const o = 1 - s.age / FADE; s.visible = o > 0; if (o > 0) { s.material.opacity = o * 0.75; s.scale.setScalar(0.16 + 0.3 * o); } }
  }
  // for the picture of one camera: near by it is smaller, so that it does not fill the view; and whoever is right there sees
  // it even when the ball is over his head
  face(cam) {
    if (this.t >= FLASH) return; cam.updateMatrixWorld(); const p = this.spot.copy(this.at).applyMatrix4(this.parent.matrixWorld).applyMatrix4(cam.matrixWorldInverse), far = p.length();
    if (far < 3) { const side = Math.hypot(p.x, p.y) || 1e-3, off = Math.min(Math.atan2(side, -p.z), 0.42), l = Math.max(far, 1.5), r = Math.sin(off) * l / side; p.set(p.x * r, p.y * r, -Math.cos(off) * l); }
    this.parent.worldToLocal(p.applyMatrix4(cam.matrixWorld)); for (const s of [this.ring, this.star, this.core]) s.position.copy(p);
    const k = Math.min(1, this.t / FLASH), out = 1 - (1 - k) ** 3, d = THREE.MathUtils.clamp(cam.position.distanceTo(this.star.position) / 4.5, 0.2, 1.8);
    this.ring.scale.setScalar(d * (0.5 + 2.1 * out)); this.star.scale.setScalar(d * (0.6 + 0.9 * out)); this.core.scale.setScalar(d * (0.35 + 0.45 * out));
  }
}
