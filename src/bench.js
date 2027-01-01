// The bench of five on five. Each team has ten (`squads`: the five on the court in the order of their positions, then the other
// five), and while the ball is dead, which is after a basket, out of bounds, at a foul and between free throws, they can be
// swapped. Whoever comes on takes over the place, the position and the man of the one he replaces; if that was a person's
// player, the person plays the new one. The computer's teams have a coach who gives everybody a rest and the best five the end.
import { Contact } from './contact.js';
import { player, COURT } from './match.js';
import { PLACES, PLAYERS, POS, ROSTER, field, fit, teamOf } from './roster.js';
import { LONG, TEAM } from './floor.js';

export const FRESH = { armed: false, held: 0, base: 0, pressed: false, asked: false, stealT: 0, fresh: 1, breath: 1, winded: false, sprint: false, post: false, fade: false, arm: 0, duty: false, out: false, bump: 0, burst: 0, hit: null };
const IDS = Object.keys(PLAYERS), same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
// both teams in twenty letters, for the other end of a connection
export const short = (s) => [...s.F, ...s.D].map((id) => String.fromCharCode(97 + IDS.indexOf(id))).join('');
export const long = (x) => { const l = [...x].map((c) => IDS[c.charCodeAt(0) - 97]); return { F: l.slice(0, 10), D: l.slice(10) }; };

export class Bench extends Contact {
  // squads: null for those of this moment
  seats(squads) { this.squads = structuredClone(squads); field(this.squads); this.first5 = { F: this.squads.F.slice(0, 5), D: this.squads.D.slice(0, 5) }; this.rest(); }
  rest() { this.want = { F: null, D: null }; this.on = {}; this.sat = {}; this.coached = true; }
  // is this a moment to swap somebody?
  get still() { return this.left !== 0 && (['scored', 'dead', 'foul', 'line'].includes(this.phase) || (this.phase === 'free' && !this.charge && !this.shot)); }
  // Team `t` would like to be these ten, in this order; it happens at once, or the next time the ball is dead
  asks(t, squad) { if (Array.isArray(squad) && same(squad, this.squads[t])) this.want[t] = same(squad.slice(0, 5), this.squads[t].slice(0, 5)) && squad.slice(0, 5).every((id, i) => id === this.squads[t][i]) ? null : [...squad]; }
  swaps() {
    if (!this.still) { this.coached = false; return; }
    if (['scored', 'dead', 'foul'].includes(this.phase) && this.wait > 0.3) return; // first everybody sees what happened
    if (!this.coached) { this.coached = true; for (const t of ['F', 'D']) if (!this.people.some((w) => teamOf(w) === t)) this.coach(t); }
    for (const t of ['F', 'D']) if (this.want[t]) { const l = this.want[t]; this.want[t] = null; this.change(t, l); }
  }
  change(t, next) {
    const was = this.squads[t], l = [...next], shooter = this.free?.who; let n = 0;
    if (shooter && teamOf(shooter) === t) { const i = PLACES[t].indexOf(shooter), j = l.indexOf(was[i]); if (i !== j) { [l[i], l[j]] = [l[j], l[i]]; this.say('stays', shooter); } } // he has to take his free throws himself
    const before = Object.fromEntries(PLACES[t].map((w, i) => [was[i], { u: this[w].u, v: this[w].v, face: this[w].face }])); this.squads[t] = l; field(this.squads);
    PLACES[t].forEach((w, i) => {
      if (l[i] === was[i]) return; const p = this[w], { duty } = p, moved = before[l[i]], at = moved || (this.phase === 'free' && this.places?.[w]) || { u: LONG / 2 + (t === 'F' ? -1 : 1) * (1 + 0.9 * n), v: COURT.side - 0.4, face: -Math.PI / 2 }; // he comes from the side of the court
      if (!moved) n++; Object.assign(p, player(), FRESH, { face: p.face }, at, { duty }); if (!duty) p.out = false; else p.out = true; this.ai[w] = { t: 0, on: true, mode: 'off' }; this.on[w] = this.time; if (!l.slice(0, 5).includes(was[i])) this.sat[was[i]] = this.time;
      if (!moved) this.say('sub', w, l[i], was[i]);
    });
    this.wait = this.phase === 'line' ? 6 : Math.max(this.wait, 0.9);
  }
  // Who has played long enough is replaced by the best one for his position who is rested, two at a time at the most
  coach(t) {
    const l = [...this.squads[t]], stint = this.left === null ? 75 : Math.min(150, Math.max(40, this.secs / 5)), best = this.first5[t];
    if (!this.toGive) { for (const [i, id] of best.entries()) { const j = l.indexOf(id); if (j !== i) [l[i], l[j]] = [l[j], l[i]]; } this.asks(t, l); return; } // the end of the game is for the best five
    const tired = TEAM[t].map((w, i) => ({ i, w, secs: (this.time - (this.on[w] ?? 0)) / (best.includes(l[i]) ? 1.25 : 0.8) })).filter((x) => x.secs > stint).sort((a, b) => b.secs - a.secs).slice(0, 2);
    for (const { i } of tired) {
      let j = -1, top = fit(l[i], POS[i]) - 30; for (let k = 5; k < 10; k++) { const rest = this.time - (this.sat[l[k]] ?? -999); if (rest < stint * 0.5) continue; const x = fit(l[k], POS[i]) + Math.min(1, rest / stint) * 8; if (x > top) { top = x; j = k; } }
      if (j > 0) [l[i], l[j]] = [l[j], l[i]];
    }
    this.asks(t, l);
  }
}
