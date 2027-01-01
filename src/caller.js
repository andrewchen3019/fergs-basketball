// The two commentators. One calls the play the moment it happens, the other explains it, during the replay too, and keeps an eye
// on how everybody is doing: he praises, he criticizes, and he gets harsher with somebody who does not learn. What they know is
// in story.js, what they say in lines.js. They are heard from recordings (booth.js); what is not recorded, the browser reads out
// (speech synthesis). Everything is in the captions too.
import { TEAMS, namesFor } from './roster.js';
import { Story } from './story.js';
import { CALL, WHY, STRONG, WEAK, BAD, FORM, MISTAKE, FOULED, END, BANTER, MOVES, fill } from './lines.js';

// what is said, with the recordings it is made of; clips is null for what nobody has recorded
export class Say { constructor(text, clips = null) { this.text = text; this.clips = clips; } toString() { return this.text; } }
const join = (...all) => { const l = all.filter(Boolean); return l.length ? new Say(l.map(String).join(' '), l.every((x) => x.clips) ? l.flatMap((x) => x.clips) : null) : null; };
const KEY = 'fergs-commentary', RANK = { over: 9, tip: 8, block: 7, ankles: 7, shooting: 7, bonus: 7, charge: 7, steal: 6, foul: 6, heave: 6, clock: 5, slow: 5, blowby: 4, shook: 4, ftgood: 4, astray: 4, loose: 4, second: 3, late: 3, long: 3, buzzer: 3, rebound: 2, out: 2, up: 1, inbound: 1, pass: 0 };

export class Caller {
  constructor({ muted = () => false, onTalk = () => {}, booth = null, volume = () => 1 } = {}) {
    this.booth = booth; this.volume = volume; this.muted = muted; this.onTalk = onTalk; this.bags = {}; this.now = 0; this.story = new Story(); this.reset();
    try { this.on = localStorage.getItem(KEY) !== 'off'; } catch { this.on = true; }
    this.synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
  }
  reset() { this.until = 0; this.rank = -1; this.queue = null; this.warned = this.closed = false; this.idle = 0; this.gap = 6; this.told = new Set(); this.basket = null; this.chat = 0; }
  // one says something, the other answers
  banter() { const ok = ([a, b]) => !this.booth || (this.booth.has(0, [a]) && this.booth.has(1, [b])), [a, b] = BANTER[this.pick('banter', BANTER, ok)]; this.speak(new Say(a, [a]), 2, 0, 0); this.then(new Say(b, fill(b).clips), 3, 0, 4); }
  toggle() { this.on = !this.on; if (!this.on) this.hush(); try { localStorage.setItem(KEY, this.on ? 'on' : 'off'); } catch { /* not kept */ } return this.on; }
  // from a click: some browsers only then allow it to speak later
  wake() { this.booth?.load(); if (!this.synth || this.awake) return; this.awake = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth.speak(u); } catch { /* captions only */ } }
  hush() { this.token = this.queue = null; this.booth?.stop(); try { this.synth?.cancel(); } catch { /* it was silent */ } this.until = 0; this.rank = -1; this.caption(''); this.onTalk(false); }
  caption(text, who = 0) { this.el ??= typeof document === 'undefined' ? null : document.getElementById('call'); if (!this.el) return; if (text) { this.el.textContent = text; this.el.classList.toggle('expert', !!who); } this.el.classList.toggle('on', !!text); }
  // two different voices, if there are two
  voice(who) {
    if (this.pair) return this.pair[who]; const all = this.synth?.getVoices() || [], en = all.filter((v) => /^en/i.test(v.lang)); if (!en.length) return null;
    const mark = (v) => (/natural|neural|enhanced|premium/i.test(v.name) ? 6 : 0) + (/google us|daniel|aaron|guy|alex|evan|tom\b|mark|david/i.test(v.name) ? 4 : 0) + (/en[-_]us/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0) - (/bad news|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|jester|organ|superstar|wobble|albert|fred|junior|ralph|grandma|grandpa|rocko|shelley|sandy|flo|eddy|reed/i.test(v.name) ? 20 : 0);
    en.sort((a, b) => mark(b) - mark(a)); const second = en.find((v) => v !== en[0] && v.name !== en[0].name && mark(v) > -5); this.same = !second; return (this.pair = [en[0], second || en[0]])[who];
  }
  // one line of `list`, which none of them comes back before all have been used. ok: which of them can be heard
  pick(key, list, ok = () => true) {
    let b = (this.bags[key] ||= []); const last = this.bags[`${key}:last`], shuffle = () => { const c = list.map((_, i) => i); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } if (c.length > 1 && c[c.length - 1] === last) c.reverse(); return c; };
    const good = list.map(ok), any = good.some(Boolean), find = () => { for (let i = b.length - 1; i >= 0; i--) if (!any || good[b[i]]) return b.splice(i, 1)[0]; return -1; }; let i = find(); if (i < 0) { b = this.bags[key] = shuffle(); i = find(); } this.bags[`${key}:last`] = i; return i;
  }
  // a line of that kind with the names and numbers in it. The recordings are used where there are any
  line(book, kind, o = {}, key = `${kind}@${Object.keys(book).length}`) {
    const who = book === CALL ? 0 : 1, all = book[kind].map((t) => fill(t, o)), heard = (x) => !this.booth || this.booth.has(who, x.clips), l = all[this.pick(key, all, heard)]; return new Say(l.text, l.clips);
  }
  // say it, unless something at least as important is being said. who: 0 calls the play, 1 explains it
  speak(what, rank, hot = 0, who = 0) {
    if (!this.on || !what) return false; const busy = this.now < this.until; if (busy && rank <= this.rank) return false; const text = String(what), clips = what.clips, heard = !!clips && !this.muted() && !!this.booth?.has(who, clips);
    this.rank = rank; this.until = this.now + 0.7 + (heard ? this.booth.secs(who, clips) : text.length * 0.058); this.idle = 0; this.caption(text, who); if (this.muted()) return true;
    if (busy) { this.token = null; this.booth?.stop(); try { this.synth?.cancel(); } catch { /* it was silent */ } }
    const token = this.token = {}, mine = () => this.token === token, over = () => { this.token = null; this.until = Math.min(this.until, this.now + 0.3); this.onTalk(false); };
    if (heard && this.booth.say(who, clips, { start: (secs) => { if (mine()) { this.until = this.now + secs + 0.4; this.onTalk(true); } }, end: () => { if (mine()) over(); } })) return true; if (!this.synth) return true;
    try {
      const u = new SpeechSynthesisUtterance(text), v = this.voice(who); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US'; u.rate = (who ? 1.06 : 1.12) + hot * 0.14; u.pitch = (who && (this.same || !v) ? 0.78 : 1) + hot * (who ? 0.1 : 0.25); u.volume = Math.min(1, this.volume());
      u.onstart = () => { if (mine()) this.onTalk(true); }; u.onend = () => { if (mine()) over(); }; u.onerror = () => { if (mine()) { this.token = null; this.onTalk(false); } }; /* no voice here: the line stays to be read */ this.synth.speak(u);
    } catch { /* the caption is there */ }
    return true;
  }
  // the other one adds something as soon as the first has finished, if that is not too late by then
  then(text, rank = 5, hot = 0, secs = 5, who = 1) { if (text && (!this.queue || rank >= this.queue.rank)) this.queue = { text, rank, hot, who, by: Math.max(this.now, this.until) + secs }; }
  name(w) { return namesFor(!!this.five)[w] || 'Fergs'; }
  team(t) { return this.five ? TEAMS[t].name : namesFor(false)[t]; }
  tally(s) { return s.F >= s.D ? [s.F, s.D] : [s.D, s.F]; }
  // people: whom somebody plays; they are watched most closely
  begin(m, people = ['F']) { this.hush(); this.reset(); this.five = !!m.five; this.story.begin(m, people); this.speak(this.line(CALL, 'tip', { a: this.name(m.has || 'F') }), RANK.tip); }

  tick(dt, m, taped = false) {
    this.now += dt; this.idle += dt; if (this.now - this.chat > 100) this.told.delete('banter'); const q = this.queue; if (q && this.now >= this.until) { this.queue = null; if (this.now < q.by) this.speak(q.text, q.rank, q.hot, q.who); } if (this.now > this.until + 0.8 && !this.queue) { this.rank = -1; this.caption(''); }
    if (taped || !m || m.phase === 'over') return; if (m.has && m.phase === 'play' && m.clock < 4.5 && m.clock > 3 && !(m.left != null && m.left <= m.clock + 0.1) /* that is the game clock */ && !this.warned) { this.warned = true; this.speak(this.line(CALL, 'late'), RANK.late, 0.4); } if (m.clock > 8) this.warned = false;
    if (this.idle > this.gap && this.now > this.until) { this.gap = 5 + Math.random() * 4; if (m.phase !== 'free' && !this.told.has('banter') && Math.random() < 0.12) { this.told.add('banter'); this.chat = this.now; this.banter(); return; } const o = this.observe(m); if (o) this.speak(o, 2, 0, 1); else this.idle = 0; }
  }
  // the replay runs: he explains what is seen
  replayed(foul = null) {
    if (foul) { if (!this.queue && FOULED[foul.kind]) this.then(this.line(FOULED, foul.kind), 6, 0, 4); return; } const r = this.basket; if (!r || r.explained || this.queue?.rank >= 8) return; r.explained = true; this.queue = null; this.then(this.explain(r, true), 6, 0.1, 4); }

  // m: the match as it is right after
  event(e, m) {
    const [what, a, b, kind, style, bonus] = e, S = this.story, N = (w) => this.name(w), user = (w) => S.people.includes(w), say = (k, o, hot = 0) => this.speak(this.line(CALL, k, o), RANK[k] ?? 5, hot), out = S.hear(e, m), chance = (k) => Math.random() < k;
    if (out.miss) this.judge(out.miss);
    if (what === 'score') this.scored(out.score, m);
    else if (what === 'foul') {
      say(style && bonus && kind !== 'shooting' ? 'bonus' : kind === 'shooting' ? 'shooting' : kind === 'charge' ? 'charge' : 'foul', { a: N(a), b: N(b) }, 0.5); const n = S.of(a).foul; if (bonus && kind !== 'shooting') this.then(this.line(MISTAKE, 'bonus')); else if (user(a)) this.then(n > 2 ? this.line(FORM, 'fouls', { a: N(a), n: (n) }) : this.line(MISTAKE, kind === 'charge' ? 'charge' : 'foul', { a: N(a) }));
    } else if (what === 'block') { say('block', { a: N(a) }, 0.9); if (out.on && (user(out.on) || chance(0.3))) this.then(this.line(MISTAKE, 'block', { a: N(a), b: N(out.on) })); else if (chance(0.5) && S.of(a).blk > 1) this.then(this.line(FORM, 'blocks', { a: N(a), n: (S.of(a).blk) })); }
    else if (what === 'steal') { say('steal', { a: N(a), b: out.from ? N(out.from) : 'He' }, 0.6); const n = out.from ? S.of(out.from).tov : 0; if (out.from && (user(out.from) || chance(0.25))) this.then(this.line(MISTAKE, n > 1 ? 'steal2' : 'steal', { a: N(a), b: N(out.from), n: (n) })); else if (S.of(a).stl > 1) this.then(this.line(FORM, 'steals', { a: N(a), n: (S.of(a).stl) })); }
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
    if (P.streak <= -3 && (own || P.streak % 2 === 1 || Math.random() < 0.3)) { this.told.add(`${this.story.key(s.w)}cold${P.streak}`); this.then(this.line(FORM, 'cold', { a, n: (-P.streak) }), 5); }
  }
  scold(s) { const l = BAD[s.bad], k = Math.min(s.times, l.length) - 1; return this.line({ x: l[k] }, 'x', { a: this.name(s.w), n: s.times }, `bad-${s.bad}-${k}`); }

  scored(r, m) {
    const S = this.story, t = r.w[0], o = t === 'F' ? 'D' : 'F', s = m.score, a = this.name(r.w), P = S.of(r.w), goal = m.goal ?? 11; if (r.free) { if (s[t] < goal) this.speak(this.line(CALL, 'ftgood', { a }), RANK.ftgood); return; }
    this.basket = r; const p = r.pass ? this.name(r.pass.from) : r.steal ? this.name(r.steal.w) : ''; // the call: what mattered most about it
    const kind = r.and1 ? 'and1' : r.dunk ? (CALL[r.style] ? r.style : 'dunk') : r.steal && r.steal.w !== r.w && !r.pass ? 'fastbreak' : r.style === 'tip' ? 'tipin' : r.second?.what === 'putback' || (r.second?.w === r.w && r.shot?.rim) ? 'putback' : ['euro', 'reverse', 'fade', 'step', 'hook', 'floater'].includes(r.style) ? r.style : r.pass && Math.random() < 0.6 ? (r.points === 3 ? 'assisted3' : 'assisted') : r.points === 3 ? 'three' : r.shot?.rim || !r.shot ? 'layup' : 'mid';
    let more = null; const T = this.team(t), run = S.run.n;
    if (r.over) more = null; else if (r.tie) more = this.line(CALL, 'tie', { s: this.tally(s) }); else if (r.ahead && s.F + s.D > 4) more = this.line(CALL, 'lead', { t: T, s: this.tally(s) });
    else if (run >= 7) { more = this.line(CALL, 'run'); S.run.n = 0; } else if (!this.closed && s[t] >= goal - 2) { this.closed = true; more = this.line(CALL, 'close', { t: T }); } else if (Math.random() < 0.35) more = this.line(CALL, 'score', { s: this.tally(s) });
    this.speak(join(this.line(CALL, kind, { a, p }), more), r.dunk || r.points === 3 ? 7 : 6, r.dunk ? 1 : r.points === 3 ? 0.8 : 0.4);
    if (!r.over && (r.worth >= 4 || S.people.includes(r.w) || r.cold || P.streak >= 3 || Math.random() < 0.5)) { this.then(this.explain(r), 5, 0.1); r.told = true; }
  }
  // Why a basket was scored. long: there is a replay to talk over
  explain(r, long = false) {
    const S = this.story, a = this.name(r.w), P = S.of(r.w), sk = S.skills(r.w), s = r.shot, own = S.people.includes(r.w), w = (k, o = {}) => this.line(WHY, k, { a, ...o }), f = (k, o = {}) => this.line(FORM, k, { a, ...o }), out = [];
    if (s?.bad && s.bad !== 'smothered') { out.push(w('lucky')); if (s.times > 1) out.push(this.scold(s)); return join(...out); }
    if (r.steal) out.push(r.steal.w === r.w ? w('steal1') : w('steal', { p: this.name(r.steal.w) }));
    if (r.move) { const b = r.move.on ? this.name(r.move.on) : r.guard ? this.name(r.guard) : 'the defender', last = MOVES[r.move.name] || MOVES.cross; if (long || !out.length) out.push(w(r.move.what, { b, move: last })); } else if (r.pass && (long || !out.length)) out.push(w('pass', { p: this.name(r.pass.from) }));
    if (!out.length || (long && out.length < 2)) out.push(r.and1 ? w('foul') : r.second ? w('second') : s?.cover >= 45 ? w('covered') : !s?.rim && s && s.cover !== null && s.cover < 12 ? w('open') : (r.dunk || s?.rim) && sk.strength >= 70 ? w('power') : (r.dunk || s?.rim) && sk.speed >= 85 ? w('quick') : w('plain'));
    // and what it says about how he is doing
    if (r.cold) out.push(f('relief', { n: (r.cold) })); else if (r.points === 3 && P.threes >= 2) out.push(f('fire', { n: (P.threes) })); else if (P.streak >= 3) out.push(f('hot', { n: (P.streak) })); else if (own && P.bad > 1 && !this.told.has(`better${P.bad}`)) { this.told.add(`better${P.bad}`); out.push(f('redeemed')); }
    else if (r.guard && S.people.includes(r.guard) && r.kind === 'lane' && S.of(r.guard).lane > 1) out.push(f('lane', { a: this.name(r.guard), n: (S.of(r.guard).lane) })); else if (r.guard && S.people.includes(r.guard) && (r.kind === 'open' || r.kind === 'late') && S.of(r.guard).open > 1) out.push(f('open', { a: this.name(r.guard), n: (S.of(r.guard).open) }));
    else if (long) { const best = this.known(r); if (best) out.push(this.line(STRONG, best, { a })); }
    return join(...(out.length > 2 && !r.steal ? [out[0], out[out.length - 1]] : out.slice(0, 3)));
  }
  // the strength of his that this basket shows
  known(r) { const sk = this.story.skills(r.w), fit = r.points === 3 ? ['three'] : r.dunk || r.shot?.rim ? ['inside', 'strength', 'speed'] : ['mid']; if (r.move) fit.unshift('handle'); if (r.steal?.w === r.w) fit.unshift('steal'); return fit.find((k) => sk[k] >= 78 && STRONG[k]) || null; }

  // Something about how they are doing, when nothing else happens. What has been said is not said again until the numbers change
  observe(m) {
    const S = this.story, all = m.ids || ['F', 'D'], list = [], add = (key, weight, kind, o, book = FORM) => { if (!this.told.has(key) && weight > 0) list.push({ key, weight, text: () => this.line(book, kind, o) }); };
    for (const w of all) {
      const id = S.key(w), P = S.of(w), a = this.name(w), own = S.people.includes(w), k = own ? 2.4 : 1, of = (n, t) => ({ a, n, q: [n, t] }), sk = S.skills(w);
      if (P.threes >= 2) add(`${id}fire${P.threes}`, 6 * k, 'fire', { a, n: (P.threes) }); if (P.streak <= -3) add(`${id}cold${P.streak}`, 3 * k, 'cold', { a, n: (-P.streak) });
      if (P.ta >= 3) { const q = P.tm / P.ta; add(`${id}t${P.ta}`, 4 * k, !P.tm ? 'threeNone' : P.tm === 1 && Math.random() < 0.5 ? 'threeOne' : q < 0.34 ? 'threeBad' : 'threeGood', of(P.tm, P.ta)); if (q >= 0.34 && q < 0.45) list.pop(); }
      if (P.ra >= 3) { const q = P.rm / P.ra; if (q <= 0.45) add(`${id}r${P.ra}`, 4 * k, 'rimBad', of(P.rm, P.ra)); else if (q >= 0.75) add(`${id}r${P.ra}`, 2 * k, 'rimGood', of(P.rm, P.ra)); }
      if (P.fga >= 5) { const q = P.fgm / P.fga; if (q <= 0.34) add(`${id}f${P.fga}`, 3 * k, 'fgBad', of(P.fgm, P.fga)); else if (q >= 0.6) add(`${id}f${P.fga}`, 3 * k, 'fgGood', of(P.fgm, P.fga)); }
      if (P.faced >= 3) { const q = P.allowed / P.faced; if (q <= 0.34) add(`${id}d${q <= 0.34}${P.faced >> 2}`, 3 * k, 'lock', of(P.allowed, P.faced)); else if (q >= 0.6) add(`${id}d${q <= 0.34}${P.faced >> 2}`, 3 * k, 'leaky', of(P.allowed, P.faced)); }
      for (const b in P.by) if (P.by[b] >= 2) { const s = S.skills(b), kind = s.strength > s.speed + 10 ? 'beatenStrength' : s.speed >= s.handle ? 'beatenSpeed' : 'beatenHandle'; add(`${id}by${b}${P.by[b] >> 1}`, 4 * k, kind, { a: this.name(b), b: a }); }
      if (own && P.lane >= 2) add(`${id}lane${P.lane}`, 5, 'lane', { a }); if (own && P.open >= 2) add(`${id}open${P.open}`, 5, 'open', { a, n: (P.open) }); if (own && P.whiff >= 3) add(`${id}reach${P.whiff >> 1}`, 4, 'reach', { a });
      if (P.tov >= 3) add(`${id}to${P.tov}`, 3 * k, 'turnover', { a, n: (P.tov) }); if (P.reb >= 4) add(`${id}reb${P.reb >> 1}`, 2 * k, 'rebounds', of(P.reb)); if (P.ast >= 2) add(`${id}ast${P.ast}`, 2 * k, 'assists', of(P.ast)); if (P.stl >= 2) add(`${id}stl${P.stl}`, 2 * k, 'steals', of(P.stl)); if (P.blk >= 2) add(`${id}blk${P.blk}`, 2 * k, 'blocks', of(P.blk)); if (P.fta >= 3) add(`${id}ft${P.fta}`, 1.5 * k, 'ft', of(P.ftm, P.fta)); if (P.foul >= 2) add(`${id}foul${P.foul}`, 2 * k, 'fouls', of(P.foul));
      if (P.pts >= 5 && all.every((x) => x === w || S.of(x).pts < P.pts)) add(`${id}pts${P.pts}`, 3 * k, 'points', of(P.pts)); if (this.five && m.time - (S.met.get(id)?.at ?? 0) > 120 && !P.fga && !P.ast && !P.reb) add(`${id}quiet`, own ? 4 : 0.5, 'quietOne', { a });
      // who he is
      const near = m.has === w || own ? 1 : 0.25; for (const x in STRONG) if (sk[x] >= 86) add(`${id}+${x}`, 1.1 * near, x, { a }, STRONG); const no = { three: P.tm, rebound: P.reb > 2, block: P.blk, inside: P.rm > 1 }; for (const x in WEAK) if (sk[x] <= 38 && !no[x]) add(`${id}-${x}`, 0.7 * near, x, { a }, WEAK);
    }
    const d = m.score.F - m.score.D, n = Math.abs(d), t = d > 0 ? 'F' : 'D'; if (n >= 5) add(`up${t}${n}`, 2, 'ahead', { t: this.team(t), n: (n) }); else if (n <= 1 && m.score.F > 3) add(`even${m.score.F}`, 1.5, 'even'); if (m.team5) for (const x of ['F', 'D']) if (m.team5[x] && m.team5[x] >= m.toGive) add(`limit${x}`, 4, 'limit', { t: this.team(x) }); add(`air${Math.floor(m.time / 90)}`, 0.8, 'air');
    let x = Math.random() * list.reduce((q, l) => q + l.weight, 0); for (const l of list) if ((x -= l.weight) <= 0) { this.told.add(l.key); return l.text(); } return null;
  }
  // after the game: how the one who was played did
  verdict() {
    const S = this.story, w = S.people[0]; if (!w) return null; const P = S.of(w), a = this.name(w), q = P.fga ? P.fgm / P.fga : 0, line = (k) => this.line(END, k, { a });
    const how = q >= 0.5 && P.pts > 3 ? 'good' : P.heave > 1 ? 'heave' : P.bad > 2 ? 'bad' : P.lane + P.open > 3 ? 'defense' : P.ta > 3 && P.tm / P.ta < 0.3 ? 'threes' : P.tov > 3 ? 'turnovers' : !P.pts ? 'nothing' : 'some'; return line(how);
  }
}
