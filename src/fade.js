// Whoever comes too close to the camera is seen through, as through a fine grid: real transparency would not sort with fur.
// Only then does he wear these materials; all else is drawn as fast as ever.
const GRID = `
  { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (n > seen) discard; }
  #include <clipping_planes_fragment>`;
function sparse(m, seen) {
  const c = m.clone(), before = m.onBeforeCompile, key = m.customProgramCacheKey(); c.userData = m.userData; // the numbers of the fur are those of the coat itself
  c.onBeforeCompile = (s, r) => { before.call(c, s, r); s.uniforms.seen = seen; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float seen;').replace('#include <clipping_planes_fragment>', GRID); };
  c.customProgramCacheKey = () => `${key}|sparse`; return c;
}
// o: a player; k: how much of him is seen, 0 to 1. Worn once at the start, so that nothing has to be prepared in the middle of a game
export function fade(o, k) {
  const u = o.userData; if (!u.moves) return; // his limbs are not made yet (body.js)
  if (!u.fade) { const seen = { value: 1 }, all = []; o.traverse((x) => { if (x.isMesh && !Array.isArray(x.material)) all.push([x, x.material, sparse(x.material, seen)]); }); u.fade = { seen, all, on: false, warm: 2 }; }
  const f = u.fade; f.seen.value = k; const on = k < 0.99 || f.warm-- > 0; if (on === f.on) return; f.on = on; for (const [x, solid, thin] of f.all) x.material = on ? thin : solid;
}
