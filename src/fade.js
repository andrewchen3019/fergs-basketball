// Somebody who stands right before the camera is seen through, but only where he hides what one wants to see: round that
// spot he thins out softly, and his outline and all the rest of him stay. So that his fur does not shine through itself, his
// shape goes into the depth buffer first and then only the front of him is painted.
// Only then does he wear these materials; all else is drawn as fast as ever.
import * as THREE from 'three';

export const sight = { value: new THREE.Vector4(0, 0, 1, 1) }; // the spot, in pixels of the picture, and how far it reaches: inner, outer
function clear(m, strength, shape) {
  const c = m.clone(), before = m.onBeforeCompile, key = m.customProgramCacheKey(); c.userData = m.userData; // the numbers of the fur are those of the coat itself
  c.transparent = true; c.depthWrite = true; c.colorWrite = !shape;
  c.onBeforeCompile = (s, r) => {
    before.call(c, s, r); if (shape) { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (gl_FragCoord.x > -9.0) { gl_FragColor = vec4(0.0); return; }'); return; }
    s.uniforms.sight = sight; s.uniforms.clearness = strength;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 sight; uniform float clearness;').replace('#include <opaque_fragment>', `#include <opaque_fragment>
      { float away = smoothstep(sight.z, sight.w, distance(gl_FragCoord.xy, sight.xy)), edge = 0.0;
        #ifdef STANDARD
          edge = smoothstep(0.55, 0.95, 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)))) * 0.75;
        #endif
        gl_FragColor.a = mix(1.0, max(edge, mix(0.12, 0.94, away)), clearness); }`);
  };
  c.customProgramCacheKey = () => `${key}|${shape ? 'shape' : 'clear'}`; return c;
}
// o: a player; k: how much of him may be seen through, 0 to 1. Worn once at the start, so that nothing has to be prepared in the middle of a game
export function fade(o, k) {
  const u = o.userData; if (!u.moves) return; // his limbs are not made yet (body.js)
  if (!u.fade) {
    const strength = { value: 0 }, all = [], found = []; o.traverse((x) => { if (x.isMesh && !Array.isArray(x.material)) found.push(x); });
    for (const x of found) { const twin = new THREE.Mesh(x.geometry, clear(x.material, strength, true)); twin.frustumCulled = x.frustumCulled; twin.renderOrder = 1; twin.visible = false; x.add(twin); all.push([x, x.material, clear(x.material, strength, false), twin]); }
    u.fade = { strength, all, on: false, warm: 2 };
  }
  const f = u.fade; f.strength.value = k; const on = k > 0.01 || f.warm-- > 0; if (on === f.on) return; f.on = on; for (const [x, solid, thin, twin] of f.all) { x.material = on ? thin : solid; x.renderOrder = on ? 2 : 0; twin.visible = on; }
}
