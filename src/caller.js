// The two commentators. One calls the play the moment it happens, the other explains it, during the replay too, and keeps an eye
// on how everybody is doing: he praises, he criticizes, and he gets harsher with somebody who does not learn. What they know is
// in story.js, what they say in lines.js. They speak with the voices of the browser (speech synthesis) and in captions.
import { TEAMS, namesFor } from './roster.js';
import { Story } from './story.js';
import { CALL, WHY, STRONG, WEAK, BAD, FORM, MISTAKE } from './lines.js';

const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three'];
export const num = (n) => NUMBER[n] ?? String(n);
const times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${num(n)} times`), cap = (s) => s.replace(/(^|[.!?] )([a-z])/g, (x) => x.toUpperCase());
const MOVE = { cross: 'crossover', behind: 'behind-the-back dribble', spin: 'spin move', back: 'step-back', legs: 'dribble between the legs', hesi: 'hesitation', inout: 'in-and-out dribble' };
const KEY = 'fergs-commentary', RANK = { over: 9, tip: 8, block: 7, ankles: 7, shooting: 7, bonus: 7, charge: 7, steal: 6, foul: 6, heave: 6, clock: 5, slow: 5, blowby: 4, shook: 4, ftgood: 4, astray: 4, loose: 4, second: 3, late: 3, long: 3, buzzer: 3, rebound: 2, out: 2, up: 1, inbound: 1, pass: 0 };

export class Caller {
  constructor({ muted = () => false, onTalk = () => {} } = {}) {
    this.muted = muted; this.onTalk = onTalk; this.bags = {}; this.now = 0; this.story = new Story(); this.reset();
    try { this.on = localStorage.getItem(KEY) !== 'off'; } catch { this.on = true; }
    this.synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
  }
  reset() { this.until = 0; this.rank = -1; this.queue = null; this.warned = this.closed = false; this.idle = 0; this.gap = 6; this.told = new Set(); this.basket = null; }
  toggle() { this.on = !this.on; if (!this.on) this.hush(); try { localStorage.setItem(KEY, this.on ? 'on' : 'off'); } catch { /* not kept */ } return this.on; }
  // from a click: some browsers only then allow it to speak later
  wake() { if (!this.synth || this.awake) return; this.awake = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth.speak(u); } catch { /* captions only */ } }
  hush() { this.token = this.queue = null; try { this.synth?.cancel(); } catch { /* it was silent */ } this.until = 0; this.rank = -1; this.caption(''); this.onTalk(false); }
  caption(text, who = 0) { this.el ??= typeof document === 'undefined' ? null : document.getElementById('call'); if (!this.el) return; if (text) { this.el.textContent = text; this.el.classList.toggle('expert', !!who); } this.el.classList.toggle('on', !!text); }
  // two different voices, if there are two
  voice(who) {
    if (this.pair) return this.pair[who]; const all = this.synth?.getVoices() || [], en = all.filter((v) => /^en/i.test(v.lang)); if (!en.length) return null;
    const mark = (v) => (/natural|neural|enhanced|premium/i.test(v.name) ? 6 : 0) + (/google us|daniel|aaron|guy|alex|evan|tom\b|mark|david/i.test(v.name) ? 4 : 0) + (/en[-_]us/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0) - (/bad news|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|jester|organ|superstar|wobble|albert|fred|junior|ralph|grandma|grandpa|rocko|shelley|sandy|flo|eddy|reed/i.test(v.name) ? 20 : 0);
    en.sort((a, b) => mark(b) - mark(a)); const second = en.find((v) => v !== en[0] && v.name !== en[0].name && mark(v) > -5); this.same = !second; return (this.pair = [en[0], second || en[0]])[who];
  }
  // one line of `list`, which none of them comes back before all have been used
  pick(key, list) { let b = this.bags[key]; if (!b?.length) { b = list.map((_, i) => i); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } if (b.length > 1 && b[b.length - 1] === this.bags[`${key}:last`]) b.reverse(); this.bags[key] = b; } const i = b.pop(); this.bags[`${key}:last`] = i; return list[i]; }
  line(book, kind, o = {}) { return cap(this.pick(`${kind}@${Object.keys(book).length}`, book[kind]).replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '')); }
  // say it, unless something at least as important is being said. who: 0 calls the play, 1 explains it
  speak(text, rank, hot = 0, who = 0) {
    if (!this.on || !text) return false; const busy = this.now < this.until; if (busy && rank <= this.rank) return false;
    this.rank = rank; this.until = this.now + 0.7 + text.length * 0.058; this.idle = 0; this.caption(text, who); if (!this.synth || this.muted()) return true;
    try {
      if (busy) this.synth.cancel(); const u = new SpeechSynthesisUtterance(text), v = this.voice(who); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US'; u.rate = (who ? 1.06 : 1.12) + hot * 0.14; u.pitch = (who && (this.same || !v) ? 0.78 : 1) + hot * (who ? 0.1 : 0.25); u.volume = 1;
      const token = this.token = {}; u.onstart = () => { if (this.token === token) this.onTalk(true); }; const done = (cut) => () => { if (this.token !== token) return; this.token = null; if (cut) this.until = Math.min(this.until, this.now + 0.3); this.onTalk(false); }; u.onend = done(true); u.onerror = done(false); /* no voice here: the line stays to be read */ this.synth.speak(u);
    } catch { /* the caption is there */ }
    return true;
  }
  // the other one adds something as soon as the first has finished, if that is not too late by then
  then(text, rank = 5, hot = 0, secs = 5) { if (text && (!this.queue || rank >= this.queue.rank)) this.queue = { text, rank, hot, by: Math.max(this.now, this.until) + secs }; }
  name(w) { return namesFor(!!this.five)[w] || 'Fergs'; }
  team(t) { return this.five ? TEAMS[t].name : namesFor(false)[t]; }
  tally(s) { const [a, b] = s.F >= s.D ? [s.F, s.D] : [s.D, s.F]; return `${num(a)} to ${num(b)}`; }
  // people: whom somebody plays; they are watched most closely
  begin(m, people = ['F']) { this.hush(); this.reset(); this.five = !!m.five; this.story.begin(m, people); this.speak(this.line(CALL, 'tip', { a: this.name(m.has || 'F') }), RANK.tip); }

  tick(dt, m, taped = false) {
    this.now += dt; this.idle += dt; const q = this.queue; if (q && this.now >= this.until) { this.queue = null; if (this.now < q.by) this.speak(q.text, q.rank, q.hot, 1); } if (this.now > this.until + 0.8 && !this.queue) { this.rank = -1; this.caption(''); }
    if (taped || !m || m.phase === 'over') return; if (m.has && m.phase === 'play' && m.clock < 4.5 && m.clock > 3 && !this.warned) { this.warned = true; this.speak(this.line(CALL, 'late'), RANK.late, 0.4); } if (m.clock > 8) this.warned = false;
    if (this.idle > this.gap && this.now > this.until) { this.gap = 5 + Math.random() * 4; const o = this.observe(m); if (o) this.speak(o, 2, 0, 1); else this.idle = 0; }
  }
  // the replay runs: he explains what is seen
  replayed() { const r = this.basket; if (!r || r.explained || this.queue?.rank >= 8) return; r.explained = true; this.queue = null; this.then(this.explain(r, true), 6, 0.1, 4); }

  // m: the match as it is right after
  event(e, m) {
    const [what, a, b, kind, style, bonus] = e, S = this.story, N = (w) => this.name(w), user = (w) => S.people.includes(w), say = (k, o, hot = 0) => this.speak(this.line(CALL, k, o), RANK[k] ?? 5, hot), out = S.hear(e, m), chance = (k) => Math.random() < k;
    if (out.miss) this.judge(out.miss);
    if (what === 'score') this.scored(out.score, m);
    else if (what === 'foul') {
      say(style && bonus && kind !== 'shooting' ? 'bonus' : kind === 'shooting' ? 'shooting' : kind === 'charge' ? 'charge' : 'foul', { a: N(a), b: N(b) }, 0.5); const n = S.of(a).foul; if (bonus && kind !== 'shooting') this.then(this.line(MISTAKE, 'bonus')); else if (user(a)) this.then(n > 2 ? this.line(FORM, 'fouls', { a: N(a), n: num(n) }) : this.line(MISTAKE, kind === 'charge' ? 'charge' : 'foul', { a: N(a) }));
    } else if (what === 'block') { say('block', { a: N(a) }, 0.9); if (out.on && (user(out.on) || chance(0.3))) this.then(this.line(MISTAKE, 'block', { a: N(a), b: N(out.on) })); else if (chance(0.5) && S.of(a).blk > 1) this.then(this.line(FORM, 'blocks', { a: N(a), n: num(S.of(a).blk) })); }
    else if (what === 'steal') { say('steal', { a: N(a), b: out.from ? N(out.from) : 'He' }, 0.6); const n = out.from ? S.of(out.from).tov : 0; if (out.from && (user(out.from) || chance(0.25))) this.then(this.line(MISTAKE, n > 1 ? 'steal2' : 'steal', { a: N(a), b: N(out.from), n: num(n) })); else if (S.of(a).stl > 1) this.then(this.line(FORM, 'steals', { a: N(a), n: num(S.of(a).stl) })); }
    else if (what === 'ankles') say('ankles', { a: N(a || 'F'), b: this.five ? 'his man' : N((a || 'F') === 'D' ? 'F' : 'D') }, 0.9);
    else if (what === 'shook') { if (chance(0.6)) say('shook', { a: N(a), b: N(b) }, 0.5); } else if (what === 'blowby') { if (chance(0.5)) say('blowby', { a: N(a), b: N(b) }, 0.5); }
    else if (what === 'catch') { if (this.five && b) say('second', { a: N(a) }, 0.4); else if (chance(0.5)) say('rebound', { a: N(a) }); }
    else if (what === 'shoot') { const s = out.shot; if (s.free) return; if (s.bad === 'heave' || (s.bad === 'far' && user(a))) say('heave', { a: N(a) }, 0.4); else if (s.clock < 2.5) say('buzzer', { a: N(a) }, 0.5); else if (s.three) say('long', { a: N(a) }, 0.3); else if (!s.rim && chance(0.35)) say('up', { a: N(a) }); }
    else if (what === 'astray') { const f = out.from; say('astray', { a: f ? N(f) : 'him' }, 0.4); if (f && user(f)) this.then(this.line(MISTAKE, 'pass', { a: N(f) })); } else if (what === 'loose') say('loose', { a: N(a) }, 0.4);
    else if (what === 'caught') { if (chance(0.3) && S.passer) say('pass', { p: N(S.passer), a: N(a) }); }
    else if (what === 'clock') { say('clock', {}, 0.3); this.then(this.line(MISTAKE, 'clock')); } else if (what === 'out') say('out'); else if (what === 'slow') say('slow', {}, 0.3); else if (what === 'inbound') { if (chance(0.3)) say('inbound', { a: N(a) }); }
    else if (what === 'over') { this.speak(this.line(CALL, 'over', { t: this.team(a), s: this.tally(m.score) }), RANK.over, 1); this.then(this.verdict(m), 8, 0.2, 9); }
  }
  // a shot that missed: was it a bad idea? The more often, the less patient they get
  judge(s) {
    const P = this.story.of(s.w), own = this.story.people.includes(s.w), a = this.name(s.w); if (s.bad && (own || s.bad === 'heave')) { this.then(this.scold(s), 6, 0.1); return; }
    if (P.streak <= -3 && (own || P.streak % 2 === 1 || Math.random() < 0.3)) { this.told.add(`${s.w}cold${P.streak}`); this.then(this.line(FORM, 'cold', { a, n: num(-P.streak) }), 5); }
  }
  scold(s) { const l = BAD[s.bad], k = Math.min(s.times, l.length) - 1; return cap(this.pick(`bad-${s.bad}-${k}`, l[k]).replace(/\{(\w+)\}/g, (_, x) => ({ a: this.name(s.w), n: num(Math.ceil(s.clock)), m: num(s.times) })[x])); }

  scored(r, m) {
    const S = this.story, t = r.w[0], o = t === 'F' ? 'D' : 'F', s = m.score, a = this.name(r.w), P = S.of(r.w), goal = m.goal ?? 11; if (r.free) { if (s[t] < goal) this.speak(this.line(CALL, 'ftgood', { a }), RANK.ftgood); return; }
    this.basket = r; const p = r.pass ? this.name(r.pass.from) : r.steal ? this.name(r.steal.w) : ''; // the call: what mattered most about it
    const kind = r.and1 ? 'and1' : r.dunk ? (CALL[r.style] ? r.style : 'dunk') : r.steal && r.steal.w !== r.w && !r.pass ? 'fastbreak' : r.style === 'tip' ? 'tipin' : r.second?.what === 'putback' || (r.second?.w === r.w && r.shot?.rim) ? 'putback' : ['euro', 'reverse', 'fade', 'step', 'hook', 'floater'].includes(r.style) ? r.style : r.pass && Math.random() < 0.6 ? (r.points === 3 ? 'assisted3' : 'assisted') : r.points === 3 ? 'three' : r.shot?.rim || !r.shot ? 'layup' : 'mid';
    let more = ''; const T = this.team(t), run = S.run.n;
    if (r.over) more = ''; else if (r.tie) more = this.line(CALL, 'tie', { n: num(s.F) }); else if (r.ahead && s.F + s.D > 4) more = this.line(CALL, 'lead', { t: T, s: this.tally(s) });
    else if (run >= 7) { more = this.line(CALL, 'run', { t: T, n: num(run) }); S.run.n = 0; } else if (!this.closed && s[t] >= goal - 2) { this.closed = true; more = this.line(CALL, 'close', { t: T }); } else if (Math.random() < 0.35) more = this.line(CALL, 'score', { s: `${this.tally(s)}, ${s[t] >= s[o] ? T : this.team(o)}` });
    this.speak(`${this.line(CALL, kind, { a, p })} ${more}`.trim(), r.dunk || r.points === 3 ? 7 : 6, r.dunk ? 1 : r.points === 3 ? 0.8 : 0.4);
    if (!r.over && (r.worth >= 4 || S.people.includes(r.w) || r.cold || P.streak >= 3 || Math.random() < 0.5)) { this.then(this.explain(r), 5, 0.1); r.told = true; }
  }
  // Why a basket was scored. long: there is a replay to talk over
  explain(r, long = false) {
    const S = this.story, a = this.name(r.w), P = S.of(r.w), sk = S.skills(r.w), s = r.shot, own = S.people.includes(r.w), w = (k, o = {}) => this.line(WHY, k, { a, ...o }), f = (k, o = {}) => this.line(FORM, k, { a, ...o }), out = [];
    if (s?.bad && s.bad !== 'smothered') { out.push(w('lucky')); if (s.times > 1) out.push(cap(this.scold(s))); return out.join(' '); }
    if (r.steal) out.push(r.steal.w === r.w ? w('steal1') : w('steal', { p: this.name(r.steal.w) }));
    if (r.move) { const b = r.move.on ? this.name(r.move.on) : r.guard ? this.name(r.guard) : 'the defender', last = MOVE[r.move.name] || MOVE[this.lastMove] || 'crossover'; if (long || !out.length) out.push(w(r.move.what, { b, move: r.move.what === 'move' ? last : last })); } else if (r.pass && (long || !out.length)) out.push(w('pass', { p: this.name(r.pass.from) }));
    if (!out.length || (long && out.length < 2)) out.push(r.and1 ? w('foul') : r.second ? w('second') : s?.cover >= 45 ? w('covered') : !s?.rim && s && s.cover !== null && s.cover < 12 ? w('open') : (r.dunk || s?.rim) && sk.strength >= 70 ? w('power') : (r.dunk || s?.rim) && sk.speed >= 85 ? w('quick') : w('plain'));
    // and what it says about how he is doing
    if (r.cold) out.push(f('relief', { n: num(r.cold) })); else if (r.points === 3 && P.threes >= 2) out.push(f('fire', { n: num(P.threes) })); else if (P.streak >= 3) out.push(f('hot', { n: num(P.streak) })); else if (own && P.bad > 1 && !this.told.has(`better${P.bad}`)) { this.told.add(`better${P.bad}`); out.push(f('redeemed')); }
    else if (r.guard && S.people.includes(r.guard) && r.kind === 'lane' && S.of(r.guard).lane > 1) out.push(f('lane', { a: this.name(r.guard), n: num(S.of(r.guard).lane) })); else if (r.guard && S.people.includes(r.guard) && (r.kind === 'open' || r.kind === 'late') && S.of(r.guard).open > 1) out.push(f('open', { a: this.name(r.guard), n: num(S.of(r.guard).open) }));
    else if (long) { const best = this.known(r); if (best) out.push(this.line(STRONG, best, { a })); }
    return (out.length > 2 && !r.steal ? [out[0], out[out.length - 1]] : out.slice(0, 3)).join(' ');
  }
  // the strength of his that this basket shows
  known(r) { const sk = this.story.skills(r.w), fit = r.points === 3 ? ['three'] : r.dunk || r.shot?.rim ? ['inside', 'strength', 'speed'] : ['mid']; if (r.move) fit.unshift('handle'); if (r.steal?.w === r.w) fit.unshift('steal'); return fit.find((k) => sk[k] >= 78 && STRONG[k]) || null; }

  // Something about how they are doing, when nothing else happens. What has been said is not said again until the numbers change
  observe(m) {
    const S = this.story, all = m.ids || ['F', 'D'], list = [], add = (key, weight, kind, o, book = FORM) => { if (!this.told.has(key) && weight > 0) list.push({ key, weight, text: () => this.line(book, kind, o) }); };
    for (const w of all) {
      const P = S.of(w), a = this.name(w), own = S.people.includes(w), k = own ? 2.4 : 1, of = (n, t) => ({ a, n: num(n), m: num(t) }), sk = S.skills(w);
      if (P.threes >= 2) add(`${w}fire${P.threes}`, 6 * k, 'fire', { a, n: num(P.threes) }); if (P.streak <= -3) add(`${w}cold${P.streak}`, 3 * k, 'cold', { a, n: num(-P.streak) });
      if (P.ta >= 3) { const q = P.tm / P.ta; add(`${w}t${P.ta}`, 4 * k, !P.tm ? 'threeNone' : q < 0.34 ? 'threeBad' : 'threeGood', of(P.tm, P.ta)); if (q >= 0.34 && q < 0.45) list.pop(); }
      if (P.ra >= 3) { const q = P.rm / P.ra; if (q <= 0.45) add(`${w}r${P.ra}`, 4 * k, 'rimBad', of(P.rm, P.ra)); else if (q >= 0.75) add(`${w}r${P.ra}`, 2 * k, 'rimGood', of(P.rm, P.ra)); }
      if (P.fga >= 5) { const q = P.fgm / P.fga; if (q <= 0.34) add(`${w}f${P.fga}`, 3 * k, 'fgBad', of(P.fgm, P.fga)); else if (q >= 0.6) add(`${w}f${P.fga}`, 3 * k, 'fgGood', of(P.fgm, P.fga)); }
      if (P.faced >= 3) { const q = P.allowed / P.faced; if (q <= 0.34) add(`${w}d${P.faced}`, 3 * k, 'lock', of(P.allowed, P.faced)); else if (q >= 0.6) add(`${w}d${P.faced}`, 3 * k, 'leaky', of(P.allowed, P.faced)); }
      for (const b in P.by) if (P.by[b] >= 2) { const s = S.skills(b), skill = s.strength > s.speed + 10 ? 'strength' : s.speed >= s.handle ? 'speed' : 'ball handling'; add(`${w}by${b}${P.by[b]}`, 4 * k, 'beaten', { a: this.name(b), b: a, skill, times: times(P.by[b]) }); }
      if (own && P.lane >= 2) add(`${w}lane${P.lane}`, 5, 'lane', { a, n: num(P.lane) }); if (own && P.open >= 2) add(`${w}open${P.open}`, 5, 'open', { a, n: num(P.open) }); if (own && P.whiff >= 3) add(`${w}reach${P.whiff >> 1}`, 4, 'reach', { a });
      if (P.tov >= 3) add(`${w}to${P.tov}`, 3 * k, 'turnover', { a, n: num(P.tov), times: times(P.tov) }); if (P.reb >= 4) add(`${w}reb${P.reb >> 1}`, 2 * k, 'rebounds', of(P.reb)); if (P.ast >= 2) add(`${w}ast${P.ast}`, 2 * k, 'assists', of(P.ast)); if (P.stl >= 2) add(`${w}stl${P.stl}`, 2 * k, 'steals', of(P.stl)); if (P.blk >= 2) add(`${w}blk${P.blk}`, 2 * k, 'blocks', of(P.blk)); if (P.fta >= 3) add(`${w}ft${P.fta}`, 1.5 * k, 'ft', of(P.ftm, P.fta)); if (P.foul >= 2) add(`${w}foul${P.foul}`, 2 * k, 'fouls', of(P.foul));
      if (P.pts >= 5 && all.every((x) => x === w || S.of(x).pts < P.pts)) add(`${w}pts${P.pts}`, 3 * k, 'points', of(P.pts)); if (this.five && m.time > 120 && !P.fga && !P.ast && !P.reb) add(`${w}quiet`, own ? 4 : 0.5, 'quietOne', { a });
      // who he is
      const near = m.has === w || own ? 1 : 0.25; for (const x in STRONG) if (sk[x] >= 86) add(`${w}+${x}`, 1.1 * near, x, { a }, STRONG); const no = { three: P.tm, rebound: P.reb > 2, block: P.blk, inside: P.rm > 1 }; for (const x in WEAK) if (sk[x] <= 38 && !no[x]) add(`${w}-${x}`, 0.7 * near, x, { a }, WEAK);
    }
    const d = m.score.F - m.score.D, n = Math.abs(d), t = d > 0 ? 'F' : 'D'; if (n >= 5) add(`up${t}${n}`, 2, 'ahead', { t: this.team(t), n: num(n) }); else if (n <= 1 && m.score.F > 3) add(`even${m.score.F}`, 1.5, 'even'); if (m.team5) for (const x of ['F', 'D']) if (m.team5[x] >= 4) add(`limit${x}`, 4, 'limit', { t: this.team(x) }); add(`air${Math.floor(m.time / 90)}`, 0.8, 'air');
    let x = Math.random() * list.reduce((q, l) => q + l.weight, 0); for (const l of list) if ((x -= l.weight) <= 0) { this.told.add(l.key); return l.text(); } return null;
  }
  // after the game: how the one who was played did
  verdict() {
    const S = this.story, w = S.people[0]; if (!w) return ''; const P = S.of(w), a = this.name(w), q = P.fga ? P.fgm / P.fga : 0, many = (n, x) => `${num(n)} ${x}${n === 1 ? '' : 's'}`, line = `${a} finishes with ${many(P.pts, 'point')}, on ${num(P.fgm)} of ${num(P.fga)} shooting.`;
    const next = P.heave > 1 ? 'And please, no more shots from half court next time.' : P.bad > 2 ? 'Next time, better shots: get open first.' : P.lane + P.open > 3 ? 'The defense is where he has to improve: stay in front of your man.' : P.ta > 3 && P.tm / P.ta < 0.3 ? 'Fewer threes, and more drives, would help him.' : P.tov > 3 ? 'He has to look after the ball better.' : !P.pts ? 'There is a lot of work to do.' : q >= 0.5 ? 'That was a fine performance.' : 'Something to build on.'; return cap(`${line} ${next}`);
  }
}
