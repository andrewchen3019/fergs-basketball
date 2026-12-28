// Flat pieces gathered by material, so that a whole building is a handful of draws.
import * as THREE from 'three';

const CHUNK = 170;

export class Batch {
  constructor() { this.cells = new Map(); this.tris = 0; this.dy = 0; } // dy lifts everything written while it is set
  bucket(mat, x, z) {
    const k = mat.uuid + Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
    let b = this.cells.get(k);
    if (!b) this.cells.set(k, b = { mat, p: [], n: [], uv: [] });
    return b;
  }
  // convex polygon, counter-clockwise seen from the front
  poly(mat, pts, uvs) {
    // Newell's method: still right when neighbouring points coincide (a zero normal would shade to NaN)
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]);
    }
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) return; // no area, nothing to draw
    nx /= l; ny /= l; nz /= l;
    const a = pts[0];
    const k = this.bucket(mat, a[0], a[2]);
    for (let i = 1; i < pts.length - 1; i++) for (const j of [0, i, i + 1]) {
      const q = pts[j]; k.p.push(q[0], q[1] + this.dy, q[2]); k.n.push(nx, ny, nz);
      const t = uvs ? uvs[j] : [0, 0]; k.uv.push(t[0], t[1]);
    }
    this.tris += pts.length - 2;
  }
  // axis-aligned block without its bottom face
  box(mat, x0, y0, z0, x1, y1, z1) { frame([x0, z1], [x1, z1]).box(this, mat, 0, x1 - x0, y0, y1, z0 - z1, 0, true); }
  emit(B) {
    B.prebuilt = B.prebuilt || [];
    for (const { mat, p, n, uv } of this.cells.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      const m = new THREE.Mesh(g, mat); m.castShadow = !mat.transparent; m.receiveShadow = true;
      m.matrixAutoUpdate = false; B.scene.add(m); B.prebuilt.push(m);
    }
    this.cells.clear();
  }
}

// ---------------------------------------------------------------- face frame
export function frame(a, b, y = 0) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), rx = (b[0] - a[0]) / L, rz = (b[1] - a[1]) / L;
  return new Face(a[0], y, a[1], rx, rz, L);
}
class Face {
  constructor(x, y, z, rx, rz, L) { Object.assign(this, { x, y, z, rx, rz, L, nx: -rz, nz: rx }); }
  at(u, y, w = 0) { return [this.x + this.rx * u + this.nx * w, this.y + y, this.z + this.rz * u + this.nz * w]; }
  quad(T, mat, u0, u1, y0, y1, w = 0, uv = null) { T.poly(mat, [this.at(u0, y0, w), this.at(u1, y0, w), this.at(u1, y1, w), this.at(u0, y1, w)], uv || [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  box(T, mat, u0, u1, y0, y1, w0, w1, back = false) {
    const p = (u, y, w) => this.at(u, y, w);
    T.poly(mat, [p(u0, y0, w1), p(u1, y0, w1), p(u1, y1, w1), p(u0, y1, w1)]);
    T.poly(mat, [p(u0, y0, w0), p(u0, y0, w1), p(u0, y1, w1), p(u0, y1, w0)]);
    T.poly(mat, [p(u1, y0, w1), p(u1, y0, w0), p(u1, y1, w0), p(u1, y1, w1)]);
    T.poly(mat, [p(u0, y1, w1), p(u1, y1, w1), p(u1, y1, w0), p(u0, y1, w0)]);
    if (y0 > 0.05) T.poly(mat, [p(u0, y0, w0), p(u1, y0, w0), p(u1, y0, w1), p(u0, y0, w1)]);
    if (back) T.poly(mat, [p(u1, y0, w0), p(u0, y0, w0), p(u0, y1, w0), p(u1, y1, w0)]);
  }
  // sloped weathering on top of a buttress or sill: from (w1,y0) up to (w0,y1)
  wedge(T, mat, u0, u1, y0, y1, w0, w1) {
    const p = (u, y, w) => this.at(u, y, w);
    T.poly(mat, [p(u0, y0, w1), p(u1, y0, w1), p(u1, y1, w0), p(u0, y1, w0)]);
    T.poly(mat, [p(u0, y0, w0), p(u0, y0, w1), p(u0, y1, w0)]);
    T.poly(mat, [p(u1, y0, w1), p(u1, y0, w0), p(u1, y1, w0)]);
  }
}
