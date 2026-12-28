// How places sound: the reverb of every kind of room in the game, how much of the outdoors comes
// through its walls, and what hums inside it.
//
//   size  [w, h, d] metres: the first echoes come off these walls (image sources)
//   t60   [low, mid, high] seconds the tail takes to die away in three bands: stone keeps the lows and
//         mids ringing, carpets and curtains swallow the highs
//   echo  outdoors instead of walls: [[seconds, loudness], ...] slaps off facades, quads or mountainsides
//   wet   how much of it is heard
//   leak  [loudness, cutoff Hz] of the outdoors in here
//   beds  [[sound, loudness], ...] the room's own tone
export const ROOMS = {
  hall: { size: [28, 9, 19], t60: [2.0, 1.9, 1.0], wet: 0.36, leak: [0.2, 550], beds: [['vent', 0.3]] },
};

// The room's impulse response: discrete first reflections, then a diffuse stereo tail that loses its
// highs first, the way real rooms do.
export function impulse(ctx, R) {
  const sr = ctx.sampleRate, n = Math.ceil(sr * Math.min(3.2, Math.max(...R.t60) + 0.1 + (R.echo ? R.echo.at(-1)[0] : 0)));
  const buf = ctx.createBuffer(2, n, sr), ch = [buf.getChannelData(0), buf.getChannelData(1)];
  const add = (c, t, g) => { // a reflection, a little blurred by the wall it came off
    const i = Math.round(t * sr);
    for (let k = 0; k < 5; k++) if (i + k < n) ch[c][i + k] += g * [0.35, 1, 0.7, 0.3, 0.1][k];
  };
  let mix = 0.02; // when the tail takes over
  if (R.size) {
    const [w, h, d] = R.size, wall = Math.pow(10, -3 * ((4 * w * h * d) / (2 * (w * h + w * d + h * d)) / 343) / R.t60[1]); // kept at each bounce
    const at = [w * 0.41, Math.min(1.4, h * 0.4), d * 0.37], from = [w * 0.55, Math.min(0.6, h * 0.3), d * 0.52], near = Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    const image = (i, len, s, l) => i * len + (i % 2 ? len - s : s) - l;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
      const order = Math.abs(i) + Math.abs(j) + Math.abs(k);
      if (!order || order > 3) continue;
      const x = image(i, w, from[0], at[0]), y = image(j, h, from[1], at[1]), z = image(k, d, from[2], at[2]), r = Math.hypot(x, y, z), g = (Math.pow(wall, order) * (near + 1)) / (r + 1), side = 0.5 + (0.45 * x) / r;
      add(0, (r - near) / 343, g * Math.sqrt(1 - side)); add(1, (r - near) / 343 + 0.0002, g * Math.sqrt(side));
    }
    mix = Math.min(0.06, (2 * Math.cbrt(w * h * d)) / 343);
  }
  const tail = R.size ? 0.16 : 0.035;
  for (let c = 0; c < 2; c++) {
    const d = ch[c], k = R.t60.map((t) => Math.exp(-6.91 / (t * sr))), e = [1.5, 1, 0.8];
    let lo = 0, mid = 0;
    const aLo = 1 - Math.exp((-2 * Math.PI * 350) / sr), aMid = 1 - Math.exp((-2 * Math.PI * 3500) / sr);
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      lo += (w - lo) * aLo; mid += (w - mid) * aMid;
      e[0] *= k[0]; e[1] *= k[1]; e[2] *= k[2];
      d[i] += tail * Math.min(1, i / (mix * sr)) * (lo * 2.4 * e[0] + (mid - lo) * 1.4 * e[1] + (w - mid) * 0.7 * e[2]);
    }
    // the slaps of an outdoor space: each a short smear of noise, duller the further it has come
    for (const [t, g] of R.echo || []) {
      const t0 = Math.round((t * (0.93 + 0.14 * c)) * sr), len = Math.round(sr * (0.008 + t * 0.05)), a = Math.exp(-t * 2.2);
      let y = 0;
      for (let i = 0; i < len * 4 && t0 + i < n; i++) { y += ((Math.random() * 2 - 1) - y) * a; d[t0 + i] += y * g * 0.55 * Math.exp(-i / len); }
    }
  }
  return buf;
}

// Which sounds a set of rooms needs
export const roomSounds = (names) => names.flatMap((r) => (ROOMS[r].beds || []).map((b) => b[0]));
