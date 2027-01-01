// What has happened so far, and to whom: the commentators' notebook (caller.js). It hears the same events as the scoreboard and
// keeps everybody's numbers, how he has been doing lately, and what led up to the last basket.
import { ROSTER, PLAYERS, PLACES, teamOf } from './roster.js';

const RIM = 2.7, END = 25.5; // metres: so close is `at the rim`; the other basket in five on five
const fresh = () => ({ pts: 0, fgm: 0, fga: 0, tm: 0, ta: 0, rm: 0, ra: 0, ftm: 0, fta: 0, reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, foul: 0, streak: 0, threes: 0, bad: 0, heave: 0, lane: 0, open: 0, stops: 0, beaten: 0, whiff: 0, allowed: 0, faced: 0, by: {} });
// one on one they have no ratings of their own, but everybody can see what they are like
const ONE = { F: PLAYERS.minifergs.skills, D: { ...PLAYERS.dukebear.skills, strength: 82, inside: 74, block: 66, rebound: 70 } };

export class Story {
  constructor() { this.begin(null, []); }
  begin(m, people) { this.people = people; this.five = !!m?.five; this.p = {}; this.shot = null; this.card = null; this.holder = m?.has || null; this.line = null; this.log = []; this.lead = null; this.last = null; this.guard = null; this.run = { t: null, n: 0 };
    this.met = new Map(); if (this.five) for (const t in PLACES) for (const w of PLACES[t]) this.met.set(ROSTER[w].id, { t, at: 0 }); } // who has played, for whom and since when
  // in five on five the numbers belong to the player, not to his place on the court
  key(w) { return (this.five && ROSTER[w]?.id) || w; }
  of(w) { return (this.p[this.key(w)] ??= fresh()); }
  skills(w) { return this.five ? (ROSTER[w] || PLAYERS[w]).skills : ONE[w]; }
  // the last time `what` was done, not longer than `secs` ago
  recent(m, secs, f) { for (let i = this.log.length - 1; i >= 0; i--) { const x = this.log[i]; if (m.time - x.at > secs) return null; if (f(x)) return x; } return null; }
  note(m, what, w, more = {}) { this.log.push({ what, w, at: m.time, ...more }); if (this.log.length > 40) this.log.shift(); }

  // the shot that was in the air did not go in
  missed() {
    const s = this.shot; this.shot = null; if (!s || s.free) return null; const P = this.of(s.w); P.streak = Math.min(-1, P.streak - 1); if (s.three) P.threes = Math.min(-1, P.threes - 1); if (s.guard) this.of(s.guard).stops++; this.last = { ...s, in: false }; return this.last;
  }
  // takes in one event; what it means beyond itself, if anything: { shot }, { miss } or { score }
  hear([what, a, b, c, d, e], m) {
    const out = {}, had = this.holder;
    if (what === 'shot') this.card = { w: a, ...b };
    else if (what === 'contest') { this.guard = { w: a, on: b, kind: c }; const P = this.of(a); if (c === 'lane') P.lane++; else if (c === 'open') P.open++; }
    else if (what === 'free') this.line = a;
    else if (what === 'sub') { this.met.set(b, { t: teamOf(a), at: m.time }); this.log.length = 0; }
    else if (what === 'shoot') {
      out.miss = this.missed(); const p = m[a], far = this.five && teamOf(a) === 'D' ? END : 0, r = Math.hypot(p.u - far, p.v), card = this.card?.w === a ? this.card : null, free = this.line === a; this.card = null; this.line = null;
      const three = !free && (m.shot?.points ?? (r > 6.75 ? 3 : 2)) === 3, s = this.shot = { w: a, free, three, rim: !free && r < RIM, feet: card?.feet ?? Math.round(r * 3.28), cover: card?.cover ?? null, odds: card?.odds ?? null, name: card?.name, timing: card?.timing, breath: card?.breath ?? 100, clock: m.clock, at: m.time, guard: this.guard?.on === a ? this.guard.w : null, kind: this.guard?.on === a ? this.guard.kind : null }; this.guard = null; const P = this.of(a);
      if (free) P.fta++; else {
        P.fga++; if (three) P.ta++; if (s.rim) P.ra++; if (s.guard) this.of(s.guard).faced++;
        // was it a shot worth taking? With time on the clock there is no reason for one from half court
        s.bad = s.clock > 4 ? (s.feet >= 37 ? 'heave' : s.feet >= 29 ? 'far' : s.cover >= 70 && !s.rim ? 'smothered' : s.breath < 22 && !s.rim ? 'tired' : null) : null; if (s.bad) { P.bad++; if (s.bad === 'heave') P.heave++; s.times = s.bad === 'heave' ? P.heave : P.bad; }
      }
      out.shot = s;
    } else if (what === 'score') out.score = this.scored(a, b, c, d, m);
    else if (what === 'block') { const s = this.shot, on = s?.w || had; if (!s && on) { const P = this.of(on); P.fga++; P.ra++; P.streak = Math.min(-1, P.streak - 1); } else this.missed(); this.of(a).blk++; this.note(m, what, a, { on }); out.on = on; }
    else if (what === 'steal') { this.of(a).stl++; if (had && teamOf(had) !== teamOf(a)) { this.of(had).tov++; out.from = had; } this.note(m, what, a, { from: had }); }
    else if (what === 'astray') { if (this.passer) { this.of(this.passer).tov++; out.from = this.passer; } }
    else if (what === 'pass') { this.passer = a; }
    else if (what === 'caught') this.note(m, 'pass', a, { from: this.passer });
    else if (what === 'catch') { out.miss = this.missed(); this.of(a).reb++; this.note(m, b ? 'second' : 'rebound', a); }
    else if (what === 'putback') this.note(m, what, a);
    else if (what === 'move') this.note(m, 'move', b || 'F', { name: a, combo: c });
    else if (what === 'ankles' || what === 'shook') { const w = a || 'F'; this.note(m, what, w, { on: b || m.foe?.(w) }); }
    else if (what === 'blowby') { this.of(b).beaten++; const { by } = this.of(b), k = this.key(a); by[k] = (by[k] || 0) + 1; this.note(m, what, a, { on: b }); }
    else if (what === 'reach') { this.of(a).whiff++; } // taken back when it was a steal
    else if (what === 'foul') { this.of(a).foul++; if (this.shot && d) { const P = this.of(this.shot.w); P.fga--; if (this.shot.three) P.ta--; if (this.shot.rim) P.ra--; this.shot = null; } }
    else if (what === 'clock' || what === 'out' || what === 'slow') { out.miss = this.missed(); if (what !== 'out' && a) this.of(a).tov++; this.log.length = 0; }
    if (what === 'steal' && this.of(a).whiff) this.of(a).whiff--;
    if (m.has) this.holder = m.has; return out;
  }
  scored(w, points, dunk, style, m) {
    const P = this.of(w), s = this.shot?.w === w ? this.shot : null, t = teamOf(w); P.pts += points; this.shot = null; if (this.run.t === t) this.run.n += points; else this.run = { t, n: points };
    if (style === 'free') { P.ftm++; return { w, points, free: true }; }
    if (!s) { P.fga++; P.ra++; } P.fgm++; if (points === 3) P.tm++; if (s?.rim || !s) P.rm++; const cold = P.streak <= -3 ? -P.streak : 0; P.streak = Math.max(1, P.streak + 1); if (points === 3) P.threes = Math.max(1, P.threes + 1);
    const guard = s?.guard || (this.guard?.on === w ? this.guard.w : null), kind = s?.kind || (this.guard?.on === w ? this.guard.kind : null); this.guard = null; if (guard) this.of(guard).allowed++;
    // what led up to it: a steal or a second chance, the pass, and the move that got him free
    const mine = (x) => teamOf(x.w) === t, steal = this.recent(m, 10, (x) => x.what === 'steal' && mine(x)), second = this.recent(m, 5, (x) => (x.what === 'second' || x.what === 'putback') && mine(x)), pass = this.recent(m, 5, (x) => x.what === 'pass' && x.w === w && x.from && x.from !== w), move = this.recent(m, 3.5, (x) => x.w === w && x.what === 'ankles') || this.recent(m, 3.5, (x) => x.w === w && x.what === 'shook') || this.recent(m, 3, (x) => x.w === w && x.what === 'move');
    if (pass) this.of(pass.from).ast++; const S = m.score, o = t === 'F' ? 'D' : 'F', goal = m.goal ?? 11, was = S[t] - points, r = { w, points, dunk: !!dunk, style, shot: s, cold, guard, kind, steal, second, pass, move, tie: S.F === S.D, ahead: was <= S[o] && S[t] > S[o], late: m.left == null ? S[t] >= goal - 3 : m.left < 30 && Math.abs(S.F - S.D) <= 4, over: m.left == null ? S[t] >= goal : m.left <= 0 && S.F !== S.D && !m.late, and1: !!m.late || m.phase === 'foul' };
    this.log.length = 0; this.last = { ...(s || { w }), in: true }; r.worth = this.worth(r); return r;
  }
  // how much a basket is worth seeing again: from 4 up it is shown
  worth(r) {
    const how = r.style, s = r.shot; let n = r.dunk ? 4 : r.points === 3 ? 2 : 0; if (['windmill', 'spin360', 'tomahawk', 'frog'].includes(how)) n++; if (['step', 'fade', 'hook', 'euro', 'reverse', 'floater', 'tip'].includes(how)) n += 2;
    if (r.steal) n += 4; if (r.pass) n++; if (r.second) n++; if (r.move) n += r.move.what === 'move' ? 1 : 4; if (s?.cover >= 45) n += 2; if (s?.feet >= 28) n++; if (s && s.clock < 2.5) n += 3; if (r.and1) n += 4; if (r.late) n++; if (r.ahead && this.of(r.w).pts > 2) n++; if (this.of(r.w).streak >= 3) n++; return n;
  }
}
