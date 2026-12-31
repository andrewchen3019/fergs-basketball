// Arms and legs that bend. The models have none that do: every limb is one stiff piece. Here it is bent while it is drawn,
// in an even curve from the joint to the tip, fur, sleeves and shadow included, and just so far that the tip is where it is wanted.
import * as THREE from 'three';

const FULL = 2; // radians: as far as a limb bends; beyond that it is squeezed together a little
const DEFS = `
  uniform mat4 limbIn, limbOut; uniform vec3 limb; // how long it is, how far bent, how much stretched
  vec3 limbPoint(vec3 p) {
    vec3 q = (limbIn * vec4(p, 1.0)).xyz; float L = limb.x * limb.z, y = q.y > 0.0 ? q.y * limb.z : q.y, k = max(limb.y, 1e-3) / L, s = clamp(y, 0.0, L * 1.15), a = k * s, c = cos(a), n = sin(a);
    return (limbOut * vec4(q.x, n / k + (y - s) * c - q.z * n, (1.0 - c) / k + (y - s) * n + q.z * c, 1.0)).xyz;
  }
  vec3 limbTurn(vec3 p, vec3 v) {
    float y = (limbIn * vec4(p, 1.0)).y, a = max(limb.y, 1e-3) * clamp(y / limb.x, 0.0, 1.15), c = cos(a), n = sin(a); vec3 q = mat3(limbIn) * v;
    return mat3(limbOut) * vec3(q.x, q.y * c - q.z * n, q.y * n + q.z * c);
  }`;
function bendable(m, own) {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${DEFS}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = limbTurn(position, objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = limbPoint(position);')
      .replace('/* limb */', 'ft = limbTurn(fp, ft); vec3 furRoot = limbTurn(fp, root.xyz); fp = limbPoint(fp);').replace('normalize(root.xyz', 'normalize(furRoot'); // the strands of plush.js
  };
  m.customProgramCacheKey = () => `${key}|limb`; m.needsUpdate = true; return m;
}

const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
// the way a limb lies whose tip is towards c (1 long), bent by `a`, with the elbow or knee towards e
function frame(c, e, a, q) {
  Z.copy(e).addScaledVector(c, -e.dot(c)); if (Z.lengthSq() < 1e-5) Z.set(c.y, c.z, c.x).addScaledVector(c, -(c.y * c.x + c.z * c.y + c.x * c.z)); Z.normalize();
  Y.copy(c).multiplyScalar(Math.cos(a / 2)).addScaledVector(Z, Math.sin(a / 2)); Z.multiplyScalar(-Math.cos(a / 2)).addScaledVector(c, Math.sin(a / 2)); X.crossVectors(Y, Z); return q.setFromRotationMatrix(M.makeBasis(X, Y, Z));
}

export class Limb {
  // outer: the group at the joint. rest: how that group is turned when the limb is at rest, and `elbow` which way it bends there, as its parent sees it
  constructor(outer, rest, elbow) {
    this.outer = outer; outer.quaternion.identity(); outer.scale.setScalar(1); outer.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(outer.matrixWorld).invert(), pts = [], meshes = [];
    outer.traverse((o) => { if (!o.isMesh) return; const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); meshes.push([o, m]); if (o.geometry.isInstancedBufferGeometry) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 2) pts.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m)); });
    pts.sort((a, b) => b.lengthSq() - a.lengthSq()); const n = Math.max(1, Math.round(pts.length * 0.04)), tip = new THREE.Vector3(); for (let i = 0; i < n; i++) tip.addScaledVector(pts[i], 1 / n); // the hand or the foot
    this.len = tip.length(); this.tip = tip.clone().applyQuaternion(rest); // from the joint, at rest
    this.turn = new THREE.Quaternion(); frame(this.tip.clone().normalize(), elbow, 0, this.turn).invert().multiply(rest); this.shape = { value: new THREE.Vector3(this.len, 0, 1) };
    const into = new THREE.Matrix4().makeRotationFromQuaternion(this.turn);
    for (const [o, m] of meshes) {
      const limbIn = new THREE.Matrix4().multiplyMatrices(into, m), own = { limbIn: { value: limbIn }, limbOut: { value: limbIn.clone().invert() }, limb: this.shape }, was = o.material, c = was.userData.fur ? was : was.clone();
      if (c !== was) { c.onBeforeCompile = was.onBeforeCompile; c.customProgramCacheKey = was.customProgramCacheKey; c.userData = was.userData; }
      o.material = bendable(c, own); o.frustumCulled = false; if (o.castShadow) o.customDepthMaterial = bendable(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), own);
    }
    this.c = new THREE.Vector3();
  }
  // the tip to `to`, from the joint, with the elbow towards `elbow`; both as the joint's parent sees them
  reach(to, elbow, most = 2) {
    const d = Math.max(1e-3, to.length()), x = THREE.MathUtils.clamp(d / this.len, 0.45, most), a = FULL * THREE.MathUtils.clamp((1.15 - x) / 0.45, 0, 1), chord = a > 1e-3 ? Math.sin(a / 2) / (a / 2) : 1;
    this.shape.value.set(this.len, a, x / chord); this.outer.quaternion.copy(frame(this.c.copy(to).divideScalar(d), elbow, a, this.outer.quaternion)).multiply(this.turn);
  }
}
export { UP };
