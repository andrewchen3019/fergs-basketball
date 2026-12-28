// Mini Fergs and his Santa hat, and the plain and glowing materials of the arena.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { addDetail, surface } from './materials.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts });
    // every plain material gets a little real-world surface detail (no perfectly flat CG plastic)
    if (!opts.emissive && !opts.transparent) addDetail(m, opts.metalness > 0.3 ? 0.4 : 1);
    matCache.set(key, m);
  }
  return matCache.get(key);
}
export function glow(color, intensity = 1.5) {
  return mat(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------- Santa hat
// (surface() keeps one material for each colour)
function hatVelvet(color = '#b3121b') {
  return surface('fabric', {
    object: true, scale: 0.06, color, normal: 1.2,
    physical: { sheen: 1, sheenColor: new THREE.Color(color).offsetHSL(0, 0, 0.3), sheenRoughness: 0.45, roughness: 0.75 },
  });
}
function hatFur(color = '#f2f0ea') {
  return surface('snow', {
    object: true, scale: 0.12, color, normal: 2.5,
    physical: { sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.8, roughness: 1 },
  });
}
// tufts: pushes a round surface in and out along its normals (points that share a place move together)
function fluffy(geo, k) {
  const p = geo.attributes.position, n = geo.attributes.normal, r = (v) => Math.round(v * 1e4) / 1e4;
  for (let i = 0; i < p.count; i++) {
    const x = r(p.getX(i)), y = r(p.getY(i)), z = r(p.getZ(i));
    const d = k * (Math.sin(x * 47 + z * 31) * Math.sin(y * 43 + x * 29 + 1) + 0.7 * Math.sin(x * 97 + y * 83 + z * 61) + 0.5 * Math.sin(y * 171 - x * 139 + z * 113));
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  geo.computeVertexNormals();
  // the seams of the sphere and the ring: same normal on both sides
  const at = new Map(), m = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) { const key = `${r(p.getX(i))},${r(p.getY(i))},${r(p.getZ(i))}`; (at.get(key) ?? at.set(key, []).get(key)).push(i); }
  for (const same of at.values()) if (same.length > 1) {
    const v = new THREE.Vector3(); for (const i of same) v.add(new THREE.Vector3().fromBufferAttribute(m, i)); v.normalize();
    for (const i of same) m.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}
export function makeSantaHat(size = 1, { velvet, trim } = {}) {
  const g = new THREE.Group();
  const red = hatVelvet(velvet);
  const white = hatFur(trim);
  // a cone that curls over to one side: rings along a line that bends more and more
  const cone = new THREE.CylinderGeometry(1, 1, 1, 20, 18, true), p = cone.attributes.position, line = [];
  for (let i = 0, x = 0, y = 0.06; i <= 18; i++) {
    const u = i / 18, a = 1.05 * u ** 1.6;
    line.push({ x, y, a, r: 0.5 - 0.46 * u ** 0.9 });
    x += Math.sin(a) * 1.16 / 18; y += Math.cos(a) * 1.16 / 18;
  }
  for (let i = 0; i < p.count; i++) {
    const { x, y, a, r } = line[Math.round((p.getY(i) + 0.5) * 18)], s = p.getX(i) * r;
    p.setXYZ(i, x + Math.cos(a) * s, y - Math.sin(a) * s, p.getZ(i) * r);
  }
  cone.computeVertexNormals();
  g.add(mesh(cone, red));
  const tip = line[18];
  g.add(mesh(fluffy(new THREE.SphereGeometry(0.13, 28, 20), 0.013), white, tip.x, tip.y, 0));
  const brim = mesh(fluffy(new THREE.TorusGeometry(0.5, 0.115, 16, 84), 0.016), white, 0, 0.06, 0);
  brim.rotation.x = Math.PI / 2;
  g.add(brim);
  g.scale.setScalar(size);
  return g;
}

const loader = new GLTFLoader();
const assets = {};

export async function loadAssets(onProgress) {
  const base = import.meta.env.BASE_URL;
  const files = { frog: 'models/minifergs.glb', frogLow: 'models/minifergs-low.glb' };
  let done = 0;
  await Promise.all(Object.entries(files).map(async ([k, f]) => {
    const gltf = await loader.loadAsync(base + f);
    assets[k] = gltf.scene;
    done++;
    onProgress?.(done / Object.keys(files).length);
  }));
}

function normalize(root, targetHeight, { alignAxis = 'y' } = {}) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = targetHeight / size[alignAxis];
  const wrapper = new THREE.Group();
  root.position.set(-center.x, -box.min.y, -center.z);
  const scaler = new THREE.Group();
  scaler.scale.setScalar(s);
  scaler.add(root);
  wrapper.add(scaler);
  wrapper.userData.size = size.clone().multiplyScalar(s);
  return wrapper;
}

// Mini Fergs, height `h`, origin at the feet, facing +Z, wearing a Santa hat.
// Limbs get pivots so we can make him waddle. `mate`: one of his team, of fewer triangles, { skin, hat }: his colours
export function makeFergs(h = 1, mate = null) {
  const root = (mate ? assets.frogLow : assets.frog).clone(true), full = {}; if (mate) assets.frog.traverse((o) => { if (o.isMesh) full[o.material.name] = o.material; });
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const src = full[o.material.name] || o.material;
      const m = new THREE.MeshPhysicalMaterial({
        color: src.color, map: src.map, normalMap: src.normalMap, vertexColors: src.vertexColors,
        roughness: Math.max(0.45, src.roughness ?? 0.5), metalness: 0,
        clearcoat: 0.55, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color('#d8ffd0'), sheenRoughness: 0.6,
      });
      if (mate && /apple/i.test(src.name)) m.color.multiply(new THREE.Color(mate.skin));
      addDetail(m, 0.7, 0.25);
      o.material = m;
    }
  });
  root.updateMatrixWorld(true);
  const limbs = { armL: null, armR: null, legL: null, legR: null };
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const nameOf = (o) => (o.name + ' ' + (o.parent?.name || '')).toLowerCase();
  const fullBox = new THREE.Box3().setFromObject(root);
  const midX = (fullBox.min.x + fullBox.max.x) / 2;
  for (const m of meshes) {
    const n = nameOf(m);
    const b = new THREE.Box3().setFromObject(m);
    const side = (b.min.x + b.max.x) / 2 > midX ? 'L' : 'R';
    let key = null;
    if (n.includes('arm')) key = 'arm' + side;
    else if (n.includes('leg')) key = 'leg' + side;
    if (!key || limbs[key]) continue;
    const pivot = new THREE.Group();
    const c = b.getCenter(new THREE.Vector3());
    if (key.startsWith('arm')) c.x = side === 'L' ? b.min.x + (b.max.x - b.min.x) * 0.08 : b.max.x - (b.max.x - b.min.x) * 0.08; // the shoulder
    pivot.position.set(c.x, b.max.y - (b.max.y - b.min.y) * 0.12, c.z);
    root.add(pivot);
    pivot.attach(m);
    limbs[key] = pivot;
  }
  // top of head for the hat
  const box = new THREE.Box3().setFromObject(root);
  const wrapper = normalize(root, h);
  const scale = h / (box.max.y - box.min.y);
  // (behind his eyes, which sit right on top)
  const hat = makeSantaHat(0.3 * h, mate ? { velvet: mate.hat } : {});
  hat.position.set(0.01 * h, h * 0.925, -0.105 * h);
  hat.rotation.set(-0.42, 0, 0.14);
  wrapper.add(hat);
  wrapper.userData.limbs = limbs;
  wrapper.userData.scale = scale;
  wrapper.userData.hat = hat;
  return wrapper;
}

export function animateFergs(fergs, t, speed) {
  const L = fergs.userData.limbs;
  const a = Math.sin(t * 11) * Math.min(1, speed) * 0.6;
  if (L.legL) L.legL.rotation.x = a;
  if (L.legR) L.legR.rotation.x = -a;
  if (L.armL) L.armL.rotation.x = -a * 0.8;
  if (L.armR) L.armR.rotation.x = a * 0.8;
}
