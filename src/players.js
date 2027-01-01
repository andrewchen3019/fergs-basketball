// The players of five on five. Their bodies, already on their feet and in parts, and their fur are made by
// tools/export_players.py; the jerseys get their colour, number and lettering here. What is needed to move them is the same
// as for the plush of plush.js, so that `stand` and `aimArm` work for them as well.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PLAYERS, TEAMS } from './roster.js';
import { buildCoats } from './plush.js';
import { makeFergs } from './models.js';
import { addDetail } from './materials.js';

const files = {}; let loading = null;
export const squadReady = () => !!loading?.done;
export function loadSquad() {
  if (loading) return loading;
  const base = `${import.meta.env.BASE_URL}models/five/`, loader = new GLTFLoader();
  const load = async (name) => {
    if (name === 'minifergs') { files[name] = { gltf: await loader.loadAsync(`${base}${name}-jersey.glb`) }; return; }
    const [gltf, fur] = await Promise.all([loader.loadAsync(`${base}${name}.glb`), fetch(`${base}${name}.fur`).then((r) => { if (!r.ok) throw new Error(`${name}.fur: ${r.status}`); return r.arrayBuffer(); })]);
    files[name] = { gltf, fur };
  };
  const all = loading = Promise.all(Object.values(PLAYERS).map((p) => load(p.model))).then(() => { all.done = true; }); all.catch(() => { loading = null; }); // it can be tried again
  return all;
}

const shirts = {};
// `shape`: how much longer it is round the body than from hem to neck
function jersey(id, team, shape) {
  if (shirts[id + team]) return shirts[id + team];
  const p = PLAYERS[id], t = TEAMS[team], W = 1536, H = Math.round(W / shape), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = t.cloth; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,0.13)'; for (const x of [0, 0.5]) g.fillRect((x - 0.035) * W, 0, 0.07 * W, H); g.fillRect(W * 0.965, 0, W * 0.035, H); // panels at the sides
  g.fillStyle = t.trim; g.fillRect(0, 0, W, H * 0.055); g.fillRect(0, H * 0.93, W, H * 0.035);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const say = (s, x, y, px, wide) => { g.font = `900 ${px}px "Arial Black", Arial, sans-serif`; g.lineWidth = px * 0.1; g.strokeStyle = 'rgba(4,10,30,0.85)'; g.strokeText(s, x * W, y * H, wide * W); g.fillStyle = t.trim; g.fillText(s, x * W, y * H, wide * W); };
  say(t.mark, 0.25, 0.25, H * 0.17, 0.2); say(p.no, 0.25, 0.6, H * 0.52, 0.24); say(p.name.toUpperCase(), 0.75, 0.22, H * 0.13, 0.26); say(p.no, 0.75, 0.6, H * 0.56, 0.26);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.72, metalness: 0, side: THREE.DoubleSide }); addDetail(m, 0.8, 0.25); return (shirts[id + team] = m);
}
// somebody in the jersey of a team: it changes with the draft
export function dress(o, id, team) { const f = o.userData.fade; if (f) { for (const [x, solid, , twin] of f.all) { x.material = solid; x.renderOrder = 0; x.remove(twin); } o.userData.fade = null; } /* fade.js makes it again */ const cloth = jersey(id, team, files[PLAYERS[id].model].gltf.scene.userData.shape); o.traverse((x) => { if (x.isMesh && x.userData.jersey) x.material = cloth; }); return o; }

export function makePlayer(id, team = 'F') {
  const p = PLAYERS[id], { gltf, fur } = files[p.model], src = gltf.scene, { shape } = src.userData, cloth = jersey(id, team, shape);
  const wear = (root) => root.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; if (o.material.name === 'jersey') { o.material = cloth; o.userData.jersey = true; } });
  if (p.model === 'minifergs') { const shirt = src.clone(true); wear(shirt); const f = makeFergs(p.height, shirt); f.rotation.order = 'YXZ'; return f; }
  const g = new THREE.Group(), model = src.clone(true), scale = p.height / src.userData.crown, coats = [], find = (n) => { const o = model.getObjectByName(n); if (!o) throw new Error(`${p.model} has no ${n}`); return o; };
  wear(model); g.add(model);
  for (const { part, mesh } of buildCoats(fur)) { const u = mesh.material.userData.fur; u.furWidth.value *= scale; find(part).add(mesh); coats.push({ mesh, count: mesh.geometry.instanceCount, width: u.furWidth.value }); }
  const arms = [0, 1].map((i) => { const outer = find(`arm${i}`), rest = new THREE.Vector3(...outer.userData.way).normalize(); return { outer, rest, dir: rest.clone(), long: 1, len: outer.userData.long, from: new THREE.Vector3(0, 1, 0) }; });
  const legs = [0, 1].map((i) => { const outer = find(`leg${i}`), rest = new THREE.Vector3(i ? 0.4 : -0.4, 0.05, 1).normalize(); return { outer, rest, dir: rest.clone(), long: 1, from: new THREE.Vector3(0, -1, 0) }; });
  const lift = legs[0].outer.position.y - Math.max(0.35, src.userData.seat); // from sitting to standing
  model.scale.setScalar(scale);
  Object.assign(g.userData, { model, neck: find('head'), arms: [], coats, scale, look: 0, raise: lift, base: lift, rig: { arms, legs } });
  return g;
}
