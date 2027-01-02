// What shows that somebody reaches out for the ball: a bright streak behind his hand, and a word over his head. Yellow while
// the hand is on its way, green when it gets the ball; a foul makes it red.
import * as THREE from 'three';

const KEEP = 0.34, DOTS = 24, WORD = 0.75; // seconds a dot of the streak stays, dots for each player, seconds the word stays
const COLORS = { out: '#ffc21a', got: '#4dff7c', foul: '#ff3b30' };
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const glow = () => canvas(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 3, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const halo = () => canvas(128, 128, (g) => { g.lineWidth = 15; g.strokeStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 12; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.stroke(); }); // round his hand, which stays visible inside it
const word = (text) => canvas(320, 96, (g) => { g.font = 'italic 900 68px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.lineJoin = 'round'; g.strokeStyle = '#0a1022'; g.strokeText(text, 160, 50, 300); g.fillStyle = '#fff'; g.fillText(text, 160, 50, 300); });

export class Reach {
  constructor(parent) { this.parent = parent; this.of = {}; this.at = new THREE.Vector3(); }
  sprite(map, order) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false })); s.visible = false; s.renderOrder = order; s.age = 9; this.parent.add(s); return s; }
  own(w) {
    this.soft ??= glow(); this.halo ??= halo(); this.words ??= { out: word('REACH!'), foul: word('FOUL!') };
    return (this.of[w] ??= { dots: Array.from({ length: DOTS }, () => this.sprite(this.soft, 7)), hand: this.sprite(this.halo, 8), word: this.sprite(this.words.out, 12), last: new THREE.Vector3(), on: false, t: 9, how: 'out', kind: null });
  }
  stop() { for (const o of Object.values(this.of)) { o.on = false; o.t = 9; o.how = 'out'; for (const s of [o.hand, o.word, ...o.dots]) { s.visible = false; s.age = 9; } } }
  foul(w) { const o = this.own(w); o.how = 'foul'; o.t = 0; }
  // P: somebody, tip: where his hand is now, head: a place over his head, me: seen through his own eyes
  step(w, P, tip, head, dt, me) {
    const s = P.swipe; if (!s && !this.of[w]) return; const o = this.own(w);
    if (s && tip) {
      if (!o.on) { o.on = true; o.last.copy(tip); o.kind = s.kind; o.t = 0; if (o.how !== 'foul') o.how = 'out'; } if (s.hit && o.how === 'out') o.how = 'got';
      const far = o.last.distanceTo(tip), n = Math.min(4, Math.floor(far / 0.035)); // close together, however fast the hand is
      for (let i = 1; i <= n; i++) { const d = o.dots.reduce((a, b) => (b.age > a.age ? b : a)); d.age = dt * (1 - i / n); d.position.lerpVectors(o.last, tip, i / n); } if (n) o.last.copy(tip);
      o.hand.position.copy(tip);
    } else if (o.on) { o.on = false; }
    o.t += dt; if (!o.on && o.how !== 'out' && o.t > WORD) o.how = 'out'; const color = COLORS[o.how];
    o.hand.visible = !!s && !!tip; o.hand.material.color.set(color); o.hand.material.opacity = 0.95; o.hand.size = 0.4 + 0.05 * Math.sin(o.t * 30);
    for (const d of o.dots) { d.age += dt; const k = 1 - d.age / KEEP; d.visible = k > 0; if (k > 0) { d.material.color.set(color); d.material.opacity = 0.8 * k; d.size = 0.05 + 0.1 * k; } }
    const k = 1 - o.t / WORD, named = o.how === 'foul' || (o.kind !== 'block' && o.kind !== 'tip'), say = o.how === 'foul' ? this.words.foul : this.words.out; o.word.visible = k > 0 && named && o.how !== 'got' && !me;
    if (o.word.visible) { if (o.word.material.map !== say) { o.word.material.map = say; } o.word.material.color.set(color); o.word.material.opacity = Math.min(1, k * 3); o.word.position.copy(head); o.word.size = 0.8 * Math.min(1, 0.5 + o.t * 7); }
  }
  // for the picture of one camera: a hand right in front of it must not fill the view, and a word far away is still readable
  face(cam) {
    for (const o of Object.values(this.of)) {
      for (const s of [o.hand, ...o.dots]) if (s.visible) s.scale.setScalar(s.size * THREE.MathUtils.clamp(this.at.copy(s.position).applyMatrix4(this.parent.matrixWorld).distanceTo(cam.position) / 2.4, 0.22, 2));
      if (o.word.visible) { const k = o.word.size * THREE.MathUtils.clamp(this.at.copy(o.word.position).applyMatrix4(this.parent.matrixWorld).distanceTo(cam.position) / 5, 0.5, 2.4); o.word.scale.set(k, k * 0.3, 1); }
    }
  }
}
