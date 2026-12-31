// What the computer's players remember of how a person plays, and hold against them. Every habit is 0 (never) to 1
// (always); `side` is -1 to 1. Whoever changes the way they play is forgotten again after a while.
const FADE = 40; // seconds
export class Habits {
  // wits: how much they make of it: more on the harder levels
  constructor(wits = 1) { this.wits = wits; this.of = {}; }
  own(w) { return (this.of[w] ??= { three: 0, paint: 0, side: 0, fake: 0, reach: 0, at: {} }); }
  // a shot: from where? The other kinds become less of a habit
  shot(w, where) { const h = this.own(w); for (const k of ['three', 'paint']) h[k] += ((k === where ? 1 : 0) - h[k]) * 0.3; }
  side(w, s) { const h = this.own(w); h.side += (s - h.side) * 0.35; }
  // something that counts for a while only: pump fakes, and reaching for the ball in vain
  did(w, what, now) { const h = this.own(w); h[what] = Math.min(1, this.lately(w, what, now) + 0.34); h.at[what] = now; }
  lately(w, what, now) { const h = this.own(w); return h[what] * Math.exp(-(now - (h.at[what] ?? now)) / FADE); }
  // as strong as it counts for them
  get(w, what, now = 0, wits = this.wits) { const x = what === 'fake' || what === 'reach' ? this.lately(w, what, now) : this.own(w)[what]; return Math.max(-1, Math.min(1, x * wits)); }
}
