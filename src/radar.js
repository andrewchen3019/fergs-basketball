// The half of the court where the ball is, from above, with the basket at the top: in five on five, for what is behind one's back.
// The numbers are the keys that pass to a teammate.
import { LONG, IDS, TEAM, teamOf } from './five.js';
import { COURT, ARC } from './match.js';

const W = 168, H = 140, DEEP = 13.6, S = W / (COURT.side * 2 + 0.6);
export class Radar {
  constructor(parent) { this.el = document.createElement('canvas'); this.el.className = 'radar'; const k = this.k = Math.min(2, window.devicePixelRatio || 1); this.el.width = W * k; this.el.height = H * k; this.g = this.el.getContext('2d'); parent.append(this.el); this.wait = 0; }
  // people: who sits here; man: whom they guard
  draw(dt, m, people, men) {
    if ((this.wait -= dt) > 0) return; this.wait = 1 / 30; const { g, k } = this, b = m.ball; if (this.far === undefined || Math.abs(b.u - LONG / 2) > 0.8) this.far = b.u > LONG / 2; // it does not flicker in the middle
    const t = teamOf(people[0]), X = (p) => W / 2 + (this.far ? p.v : -p.v) * S, Y = (p) => ((this.far ? LONG - p.u : p.u) - COURT.back + 0.2) * (H / DEEP);
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(8,24,80,0.78)'; g.beginPath(); g.roundRect(0, 0, W, H, 10); g.fill(); g.save(); g.clip();
    const rim = { u: this.far ? LONG : 0, v: 0 }, sy = H / DEEP; g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(X(rim), Y(rim), ARC * S, ARC * sy, 0, 0, Math.PI); g.stroke(); g.strokeRect(W / 2 - 2.45 * S, 0, 4.9 * S, (4.2 - COURT.back) * sy); g.beginPath(); g.arc(X(rim), Y(rim), 3, 0, 7); g.strokeStyle = '#ff8a3d'; g.stroke();
    g.font = '800 10px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const w of IDS) {
      const p = m[w], x = X(p), y = Y(p), me = people.includes(w); g.fillStyle = teamOf(w) === 'F' ? '#2fae4a' : '#3f7dff'; g.beginPath(); g.arc(x, y, me ? 7.5 : 6.5, 0, 7); g.fill();
      if (me || men.includes(w)) { g.lineWidth = 2; g.strokeStyle = me ? '#ffd23f' : '#ff5a5a'; g.stroke(); } if (teamOf(w) === t) { g.fillStyle = '#fff'; g.fillText(TEAM[t].indexOf(w) + 1, x, y + 0.5); }
    }
    g.fillStyle = '#ff9a3d'; g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.arc(X(b) + (m.has ? 6 : 0), Y(b) + (m.has ? 5 : 0), 3.6, 0, 7); g.fill(); g.stroke(); g.restore();
  }
}
