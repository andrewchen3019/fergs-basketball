// What a replay shows (replay.js): which moments of the frames that were kept, and what is written over them.
const LEAD = 13, BEFORE = 2.7, AFTER = 1.15; // seconds: how far back what led up to a basket is looked for, and shown before and after the big play
export const BIG = new Set(['score', 'steal', 'block', 'ankles', 'foul']);
const CALLED = { shooting: 'Foul on the shot', reach: 'Reach-in foul', charge: 'The charge', block: 'Blocking foul', push: 'The push' };
const SHOWN = { cross: 'The crossover', behind: 'Behind the back', spin: 'The spin', back: 'The step-back', legs: 'Between the legs', hesi: 'The hesitation', inout: 'In and out' };

// What is shown: the basket, and before it whatever led to it, back to a steal, a rebound or the pass: [{ from, to }] and what is
// written over it, [{ t, text }]. k: the frame of the big play
export function clip(f, k, names) {
  const whistle = f[k].events.find((x) => x[0] === 'foul'); if (whistle) return fouled(f, k, whistle, names);
  const name = (w) => names[w] || w, mid = f[k].t, e = f[k].events.find((x) => BIG.has(x[0])), parts = [], notes = [], add = (from, to) => parts.push({ from, to }); let first = k; while (first > 0 && !f[first].cut && f[first - 1].t > mid - LEAD) first--;
  const end = mid + AFTER; if (e[0] !== 'score' || e[4] === 'free') { add(mid - BEFORE, end); return { mid, parts, notes, slow: [mid] }; }
  const who = e[1], team = who[0], slow = [mid]; let shot = null, pass = null, thrown = null, steal = null, move = null, stop = false;
  for (let i = k; i >= first && !stop; i--) for (const x of [...f[i].events].reverse()) {
    const [what, w, y] = x, t = f[i].t; if (i === k && what === 'score') continue;
    if (!shot && (what === 'shoot' || what === 'leap') && w === who) shot = t;
    else if (!move && !pass && mid - t < 4.5 && ((what === 'ankles' && (w || 'F') === who) || (what === 'shook' && w === who) || (what === 'move' && (y || 'F') === who))) move = { t, text: what === 'ankles' ? `${name(who)} breaks his ankles` : what === 'shook' ? `The move: ${name(who)}` : `${SHOWN[w] || 'The move'}: ${name(who)}` };
    else if (!pass && what === 'caught' && w === who && mid - t < 6) pass = t;
    else if (pass && !thrown && what === 'pass') thrown = { t, text: `The pass: ${name(w)}` };
    else if (what === 'steal' || what === 'loose' || what === 'catch') { if (w[0] === team && (what !== 'catch' || y || mid - t < 7)) steal = { t, text: `${what === 'steal' ? 'The steal' : what === 'loose' ? 'Loose ball' : 'The rebound'}: ${name(w)}` }; stop = true; break; }
    else if (['inbound', 'takes', 'clock', 'out', 'foul', 'score'].includes(what)) { stop = true; break; }
  }
  shot ??= mid - 1.2; for (const x of [steal, thrown, move]) if (x) { notes.push(x); slow.push(x.t); }
  notes.push({ t: shot - 0.15, text: `${name(who)}${e[3] ? ': the dunk' : e[2] === 3 ? ': for three' : ''}` }); notes.sort((x, y) => x.t - y.t);
  if (steal) add(steal.t - 1, steal.t + 1); if (thrown) add(thrown.t - 0.7, pass + 0.4); add(Math.min(shot - 1.1, mid - 2.2, move ? move.t - 0.5 : mid), end);
  // pieces that nearly touch are one
  const out = []; for (const p of parts.sort((x, y) => x.from - y.from)) { const q = out[out.length - 1]; p.from = Math.max(p.from, f[first].t); if (q && p.from < q.to + 1.3) q.to = Math.max(q.to, p.to); else out.push(p); }
  return { mid, parts: out, notes, slow };
}
// A foul: what came before it, and the moment they touched. On a shooter the whistle only comes when the shot is over
function fouled(f, k, [, by, on, kind], names) {
  let mid = f[k].t, i = k; for (; i >= 0 && !f[i].cut && f[i].t > f[k].t - 3.5; i--) if (f[i].events.some((x) => x[0] === 'contact' && x[1] === by && x[2] === on)) { mid = f[i].t; break; }
  return { mid, parts: [{ from: mid - 2.2, to: Math.max(mid, f[k].t - 0.2) + 1 }], notes: [{ t: mid - 1.6, text: `${CALLED[kind] || 'The foul'}: ${names[by] || by}` }], slow: [mid], foul: { by, on, kind, late: f[k].t - mid > 0.1 } };
}
