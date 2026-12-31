// A player or the ball between two moments, for the replay and for playing online
const lerp = (a, b, k) => a + (b - a) * k;
const NUM = ['u', 'v', 'y', 'vu', 'vv', 'twist', 'arm'];
export const blend = (a, b, k) => {
  const o = { ...a }; for (const n of NUM) if (typeof a[n] === 'number' && typeof b[n] === 'number') o[n] = lerp(a[n], b[n], k);
  if (a.swipe && b.swipe) o.swipe = { ...a.swipe, u: lerp(a.swipe.u, b.swipe.u, k), v: lerp(a.swipe.v, b.swipe.v, k), y: lerp(a.swipe.y, b.swipe.y, k) };
  if (a.face !== undefined) o.face = a.face + Math.atan2(Math.sin(b.face - a.face), Math.cos(b.face - a.face)) * k;
  return o;
};
