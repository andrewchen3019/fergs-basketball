// The court from above, with the basket that is attacked at the top: in five on five, for what is behind one's back. While they
// come up the floor it shows all of it, and once they are there the half they play on.
// The numbers are the keys that pass to a teammate.
import { LONG, IDS, TEAM, teamOf } from './five.js';
import { COURT, ARC } from './match.js';

const W = 168, HALF = 140, FULL = 214, S = W / (COURT.side * 2 + 0.6), ALL = LONG - COURT.back * 2 + 0.4, NEAR = 13.6;
// is everybody who matters on the half with the basket? was: what it was before
export function settled(m, was) {
  const t = m.has ? teamOf(m.has) : m.team || (m.shot && teamOf(m.shot.who)) || 'F', up = (p) => (t === 'D' ? LONG - p.u : p.u), line = LONG / 2 + (was ? 1 : -0.6);
  return { t, on: up(m.ball) < line && TEAM[t].filter((w) => up(m[w]) < line).length >= (was ? 3 : 4) };
}
export class Radar {
  constructor(parent) { this.el = document.createElement('canvas'); this.el.className = 'radar'; const k = this.k = Math.min(2, window.devicePixelRatio || 1); this.el.width = W * k; this.el.height = FULL * k; this.g = this.el.getContext('2d'); parent.append(this.el); this.wait = 0; this.zoom = 0; this.half = false; this.turn = null; }
  // people: who sits here; men: whom they guard
  draw(dt, m, people, men) {
    const { t: team, on } = settled(m, this.half); this.half = on; this.zoom += ((on ? 1 : 0) - this.zoom) * (1 - Math.exp(-dt * 6));
    if ((this.wait -= dt) > 0) return; this.wait = 1 / 30; const { g, k } = this, b = m.ball, far = team === 'D', z = this.zoom, H = FULL + (HALF - FULL) * z, deep = ALL + (NEAR - ALL) * z, sy = H / deep;
    const t = teamOf(people[0]), X = (p) => W / 2 + (far ? p.v : -p.v) * S, Y = (p) => ((far ? LONG - p.u : p.u) - COURT.back + 0.2) * sy;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, FULL); if (!document.body.classList.contains('touch')) g.translate(0, FULL - H); g.fillStyle = 'rgba(9,14,30,0.72)'; g.beginPath(); g.roundRect(0, 0, W, H, 8); g.fill(); g.save(); g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.38)'; g.lineWidth = 1.1; const mid = { u: LONG / 2, v: 0 }; g.beginPath(); g.moveTo(0, Y(mid)); g.lineTo(W, Y(mid)); g.stroke(); g.beginPath(); g.ellipse(X(mid), Y(mid), 1.8 * S, 1.8 * sy, 0, 0, 7); g.stroke();
    for (const top of [true, false]) {
      const rim = { u: top === far ? LONG : 0, v: 0 }, y = Y(rim), d = top ? 1 : -1; g.strokeStyle = 'rgba(255,255,255,0.38)'; g.beginPath(); g.ellipse(X(rim), y, ARC * S, ARC * sy, 0, top ? 0 : Math.PI, top ? Math.PI : Math.PI * 2); g.stroke(); g.strokeRect(W / 2 - 2.45 * S, top ? y + (COURT.back - 0.2) * sy : y - 4.2 * sy, 4.9 * S, (4.4 - COURT.back) * sy); g.beginPath(); g.arc(X(rim), y, 3, 0, 7); g.strokeStyle = '#ff8a3d'; g.stroke();
      if (top) { g.fillStyle = 'rgba(255,138,61,0.16)'; g.beginPath(); g.arc(X(rim), y, 14, 0, 7); g.fill(); }
    }
    g.font = '800 10px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const w of IDS) {
      const p = m[w], x = X(p), y = Y(p), me = people.includes(w); g.fillStyle = teamOf(w) === 'F' ? '#2fae4a' : '#3f7dff'; g.beginPath(); g.arc(x, y, me ? 7.5 : 6.5, 0, 7); g.fill();
      if (me || men.includes(w)) { g.lineWidth = 2; g.strokeStyle = me ? '#ffd23f' : '#ff5a5a'; g.stroke(); } if (teamOf(w) === t) { g.fillStyle = '#fff'; g.fillText(TEAM[t].indexOf(w) + 1, x, y + 0.5); }
    }
    g.fillStyle = '#ff9a3d'; g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.arc(X(b) + (m.has ? 6 : 0), Y(b) + (m.has ? 5 : 0), 3.6, 0, 7); g.fill(); g.stroke(); g.restore();
  }
}
