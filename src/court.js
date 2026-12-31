// The inside of Cameron Indoor Stadium with everybody in it: the scene, its light, and what is heard there.
import * as THREE from 'three';
import { Batch } from './arena/batch.js';
import { buildCameron } from './arena/cameron.js';
import { makeFergs } from './models.js';
import { makeSky, skyEnvironment } from './sky.js';
import { Pipeline } from './render.js';
import { Shade } from './shade.js';
import { audio } from './audio.js';
import { Hoops } from './hoops.js';

const FLOOR = 1.5; // the height of the floor
const MOON = new THREE.Vector3(-0.5, 0.42, -0.75).normalize();

export class Court {
  constructor(renderer) {
    this.camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.05, 105);
    const s = this.scene = new THREE.Scene();
    // the arena only wants somewhere to put things: nobody walks about in it, so what is solid does not matter
    const B = this.B = { scene: s, animated: [], block() {}, oblock() {}, cyl() {} };
    buildCameron(B, FLOOR);
    // the winter night outside is what polished things reflect
    const sky = makeSky({ horizon: '#1c2233', zenith: '#04060d', moonDir: MOON, glow: '#b09a86', glowAmt: 0.13, milky: 0.4, stars: 0.6 });
    s.environment = skyEnvironment(renderer, sky, '#0b0d14'); s.environmentIntensity = 1.0;
    s.fog = new THREE.FogExp2('#1c2233', 1 / 330); s.background = new THREE.Color('#04060d');
    s.add(new THREE.HemisphereLight('#5d6f99', '#2a2a22', 0.45));
    this.lightPool = []; s.traverse((o) => { if (o.isPointLight) this.lightPool.push(o); }); this.moon = { intensity: 1 }; // for shade.js
    this.fergs = makeFergs(0.9); this.fergs.rotation.order = 'YXZ'; s.add(this.fergs);
    this.shade = new Shade(this); this.ear = new THREE.Vector3(); this.ahead = new THREE.Vector3();
    this.renderer = renderer; this.pipeline = new Pipeline(renderer, s, this.camera, { exposure: 1.3, bloom: 0.2, bloomThreshold: 1.25 }); this.halves = null; // two pictures side by side, with two players at one screen
    this.hoops = new Hoops(this, FLOOR);
  }
  ground() { return FLOOR; }

  startSound() { audio.scene({ key: this, world: { walls: () => 0 }, rooms: ['hall'], sounds: [] }); }

  // the pictures on the screen now: [{ camera, pipeline }]
  get views() { return this.hoops.split && this.halves ? this.halves : [this]; }
  split(on) {
    if (!on === !this.halves) return; if (!on) { for (const v of this.halves) v.pipeline.destroy(); this.halves = null; return; }
    this.halves = [0, 1].map(() => { const camera = new THREE.PerspectiveCamera(80, innerWidth / 2 / innerHeight, 0.05, 105); return { camera, pipeline: new Pipeline(this.renderer, this.scene, camera, { exposure: 1.3, bloom: 0.2, bloomThreshold: 1.25, part: 0.5 }) }; });
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.pipeline.resize();
    for (const { camera, pipeline } of this.halves || []) { camera.aspect = innerWidth / 2 / innerHeight; camera.updateProjectionMatrix(); pipeline.resize(); }
  }
  render(dt) {
    const h = this.hoops, r = this.renderer, views = this.views;
    if (views.length === 1) { h.through(h.sees, this.camera); this.pipeline.render(dt); return; }
    views.forEach(({ camera, pipeline }, i) => {
      h.through(h.people[i], camera); const half = Math.floor(innerWidth / 2), x = i * half, w = i ? innerWidth - x : half;
      r.setViewport(x, 0, w, innerHeight); r.setScissor(x, 0, w, innerHeight); r.setScissorTest(true); pipeline.render(dt);
    });
    r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight);
  }

  update(dt) {
    const h = this.hoops; h.play(dt); const views = this.views, cam = views[0].camera; views.forEach((v, i) => h.view(v.camera, dt, i)); h.update(dt);
    // soft shadows under everybody
    const y = h.floor;
    for (const w in h.cast) { const o = h.cast[w], p = o.position; if (o.visible) this.shade.add(o, p, ...(o.userData.limbs ? [0.23, 0.9] : [0.34, 1.3]), Math.min(p.y + 0.02, y)); }
    this.shade.update(dt, views.map((v) => ({ camera: v.camera, uniforms: v.pipeline.repair.uniforms })));
    // heard from where the player is, a little drawn towards the camera so left and right match the picture
    const at = h.listener(); this.ear.copy(cam.position).sub(at).clampLength(0, 4).add(at); this.ear.lerpVectors(at, this.ear, 0.3).setY(this.ear.y + 0.5);
    audio.listen(this.ear, cam.getWorldDirection(this.ahead));
  }
}
