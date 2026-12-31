// The commentator. He sees the same events as the scoreboard, picks what is worth a word, and says it with the voice of
// the browser (speech synthesis) and in a line at the bottom of the screen.
import { TEAMS, namesFor } from './roster.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const NUMBER = ['nothing', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty-one', 'twenty-two', 'twenty-three'];
const num = (n) => NUMBER[n] ?? String(n);
const KEY = 'fergs-commentary';

// {a}: who did it, {b}: the other one, {s}: the score
const LINES = {
  tip: ['Welcome to Cameron Indoor! {a} with the ball to start.', 'The Crazies are on their feet, and we are under way! {a} has it first.', 'What a night for basketball! {a} gets us going.'],
  dunk: ['{a} throws it down!', 'Oh my! What a slam by {a}!', '{a} rises up, and hammers it home!', 'Boom! {a} with the dunk!', 'Get out of the way! {a} with authority!'],
  windmill: ['The windmill! Are you kidding me, {a}?'], spin360: ['A three sixty! {a} is putting on a show!'], tomahawk: ['Tomahawk! {a} nearly tore the rim off!'], frog: ['He took off from another zip code! {a}!', '{a} with the leaping slam!'],
  layup: ['{a} lays it in.', 'Nice finish by {a}.', '{a} glides to the rim, and it is good.'],
  three: ['{a}, from downtown! Bang!', 'Three ball by {a}! It is good!', 'Splash! {a} from way out there!', '{a} for three. Yes!'],
  two: ['{a} knocks it down.', 'Good shot by {a}.', '{a} from mid range. Got it!', 'Nothing but net for {a}.'],
  fade: ['The fadeaway, and it falls! {a}!'], step: ['The step back, and it is good! {a}!'], hook: ['Old school hook shot by {a}!'], floater: ['{a} floats it up, and in!'],
  block: ['Blocked by {a}!', 'Get that out of here! {a} with the rejection!', '{a} says no!', 'Denied! What a block by {a}!'],
  steal: ['Stolen by {a}!', '{a} picks his pocket!', '{a} reads it, and takes it away!', 'Turnover! {a} has it.'],
  ankles: ['Oh! {a} broke his ankles!', 'He is on the floor! What a move by {a}!', '{a} just sent {b} to the ground!'],
  rebound: ['{a} with the rebound.', 'Off the rim, {a} pulls it down.'], second: ['{a} keeps it alive!', 'Second chance! {a} has it.'],
  long: ['{a} from deep...', '{a} lets it fly...', '{a}, for three...'], up: ['{a} pulls up...', '{a} shoots...'],
  loose: ['Loose ball! {a} comes up with it.', '{a} gets to it first!'], astray: ['The pass gets away!', 'Oh, that pass is off the mark!', 'Bad pass!'],
  pass: ['{a} finds {b}.', 'Over to {b}.', '{a} to {b}.', 'Swings it to {b}.'], drive: ['{a}, driving...', '{a} looks to attack.'],
  late: ['Shot clock winding down!', 'They need to get a shot up!'], clock: ['Shot clock violation!', 'They ran out of time!'], out: ['Out of bounds.'], inbound: ['{a} to throw it in.', '{a} looks for somebody open.', '{a} with the inbound pass.'], foul: ['Foul on {a}.', 'The whistle blows. That is on {a}.', '{a} is called for the foul.'], shooting: ['{b} is fouled by {a}, and goes to the line!', 'Contact by {a}! {b} will shoot free throws.'], charge: ['Offensive foul! {a} ran right over {b}!', 'That is a charge on {a}!'], ftgood: ['The free throw is good.', '{a} makes it.', 'Right through, from the line.'], slow: ['Five seconds! They could not get it in!', 'Too long! That is a five second violation!'],
  tie: ['We are all tied up at {n}!'], lead: ['{t} takes the lead, {s}!'], run: ['{t} is on fire! That is {n} straight points!'], score: ['{s}.', 'It is {s}.'], close: ['One basket could win it for {t}!'],
  over: ['That is it! {t} wins it, {s}! What a game!', 'It is all over! {t} wins, {s}!'], quiet: ['You can feel the noise in this building.', 'These fans never sit down.', 'Great defense so far.', 'What an atmosphere here tonight.'],
};
const RANK = { over: 9, tip: 8, dunk: 7, three: 7, block: 7, ankles: 7, steal: 6, layup: 5, two: 5, clock: 5, second: 3, slow: 5, foul: 6, shooting: 7, charge: 7, ftgood: 4, inbound: 1, astray: 4, loose: 4, late: 3, rebound: 2, long: 3, up: 1, out: 2, pass: 0, drive: 0, quiet: 0 };

export class Caller {
  constructor({ muted = () => false, onTalk = () => {} } = {}) {
    this.muted = muted; this.onTalk = onTalk; this.last = {}; this.now = 0; this.until = 0; this.rank = -1; this.reset();
    try { this.on = localStorage.getItem(KEY) !== 'off'; } catch { this.on = true; }
    this.synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
  }
  reset() { this.straight = { t: null, n: 0 }; this.score = { F: 0, D: 0 }; this.warned = false; this.closed = false; this.next = 6; this.idle = 0; }
  toggle() { this.on = !this.on; if (!this.on) this.hush(); try { localStorage.setItem(KEY, this.on ? 'on' : 'off'); } catch { /* not kept */ } return this.on; }
  // from a click: some browsers only then allow it to speak later
  wake() { if (!this.synth || this.awake) return; this.awake = true; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth.speak(u); } catch { /* captions only */ } }
  hush() { this.token = null; try { this.synth?.cancel(); } catch { /* it was silent */ } this.until = 0; this.rank = -1; this.caption(''); this.onTalk(false); }
  caption(text) { this.el ??= document.getElementById('call'); if (!this.el) return; if (text) this.el.textContent = text; this.el.classList.toggle('on', !!text); }
  voice() {
    if (this.pickd) return this.pickd; const all = this.synth?.getVoices() || [], en = all.filter((v) => /^en/i.test(v.lang)); if (!en.length) return null;
    const mark = (v) => (/natural|neural|enhanced|premium/i.test(v.name) ? 6 : 0) + (/google us|daniel|aaron|guy|alex|evan|tom\b|mark|david/i.test(v.name) ? 4 : 0) + (/en[-_]us/i.test(v.lang) ? 2 : 0) + (v.localService ? 1 : 0) - (/bad news|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|jester|organ|superstar|wobble|albert|fred|junior|ralph|grandma|grandpa|rocko|shelley|sandy|flo|eddy|reed/i.test(v.name) ? 20 : 0);
    return (this.pickd = en.sort((a, b) => mark(b) - mark(a))[0]);
  }
  line(kind, o = {}) { let l = pick(LINES[kind]); if (LINES[kind].length > 1) while (l === this.last[kind]) l = pick(LINES[kind]); this.last[kind] = l; return l.replace(/\{(\w)\}/g, (_, k) => o[k] ?? ''); }
  // say it, unless something at least as important is being said
  speak(text, rank, hot = 0) {
    if (!this.on || !text) return false; const busy = this.now < this.until; if (busy && rank <= this.rank) return false;
    this.rank = rank; this.until = this.now + 0.7 + text.length * 0.058; this.idle = 0; this.caption(text); if (!this.synth || this.muted()) return true;
    try {
      if (busy) this.synth.cancel(); const u = new SpeechSynthesisUtterance(text), v = this.voice(); if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US'; u.rate = 1.12 + hot * 0.14; u.pitch = 1 + hot * 0.25; u.volume = 1;
      const token = this.token = {}; u.onstart = () => { if (this.token === token) this.onTalk(true); }; const done = (cut) => () => { if (this.token !== token) return; this.token = null; if (cut) this.until = Math.min(this.until, this.now + 0.3); this.onTalk(false); }; u.onend = done(true); u.onerror = done(false); /* no voice here: the line stays to be read */ this.synth.speak(u);
    } catch { /* the caption is there */ }
    return true;
  }
  team(w, five) { return five ? TEAMS[w].name : namesFor(false)[w]; }
  tally(s) { const [a, b] = s.F >= s.D ? [s.F, s.D] : [s.D, s.F]; return `${num(a)} to ${num(b)}`; }
  begin(m) { this.hush(); this.reset(); this.speak(this.line('tip', { a: namesFor(m.five)[m.has] || 'Fergs' }), RANK.tip); }

  tick(dt, m) {
    this.now += dt; this.idle += dt; if (this.now > this.until + 0.8) { this.rank = -1; this.caption(''); }
    if (m.phase !== 'play') return; if (m.has && m.clock < 4.5 && m.clock > 3 && !this.warned) { this.warned = true; this.speak(this.line('late'), RANK.late, 0.4); } if (m.clock > 8) this.warned = false;
    if (this.idle > 14) this.speak(this.line('quiet'), RANK.quiet);
  }
  // m: the match as it is right after
  event(e, m) {
    const [what, a, b, dunk, style] = e, five = !!m.five, NAMES = namesFor(five), s = m.score, say = (kind, o, hot = 0) => this.speak(this.line(kind, o), RANK[kind] ?? 5, hot);
    if (what === 'score' && style === 'free' && s[a[0]] < (m.goal ?? 11)) say('ftgood', { a: NAMES[a] });
    else if (what === 'foul') say(b && dunk === 'shooting' ? 'shooting' : dunk === 'charge' ? 'charge' : 'foul', { a: NAMES[a], b: NAMES[b] }, 0.5);
    else if (what === 'score') this.scored(a, b, dunk, style, m);
    else if (what === 'block') say('block', { a: NAMES[a] }, 0.9); else if (what === 'steal') say('steal', { a: NAMES[a] }, 0.6);
    else if (what === 'ankles') say('ankles', { a: NAMES[a] || 'Fergs', b: five ? 'his man' : NAMES[a === 'D' ? 'F' : 'D'] }, 0.9);
    else if (what === 'catch') { if (five && b) say('second', { a: NAMES[a] }, 0.4); else if (Math.random() < 0.6) say('rebound', { a: NAMES[a] }); }
    else if (what === 'shoot') { if (m.shot?.points === 3) say('long', { a: NAMES[a] }, 0.3); else if (Math.random() < 0.35 && m.shot?.style !== 'layup') say('up', { a: NAMES[a] }); }
    else if (what === 'astray') say('astray', {}, 0.4); else if (what === 'loose') say('loose', { a: NAMES[a] }, 0.4);
    else if (what === 'caught') { if (Math.random() < 0.4) say('pass', { a: NAMES[this.passer] || 'Out', b: NAMES[a] }); } else if (what === 'pass') this.passer = a;
    else if (what === 'move') { if (Math.random() < 0.3) say('drive', { a: NAMES[b || 'F'] }); }
    else if (what === 'clock') say('clock', {}, 0.3); else if (what === 'out') say('out'); else if (what === 'slow') say('slow', {}, 0.3); else if (what === 'inbound') { if (Math.random() < 0.4) say('inbound', { a: NAMES[a] }); }
    else if (what === 'over') this.speak(this.line('over', { t: this.team(a, five), s: this.tally(s) }), RANK.over, 1);
  }
  scored(a, points, dunk, style, m) {
    const five = !!m.five, t = a[0], o = t === 'F' ? 'D' : 'F', s = m.score, was = { ...s, [t]: s[t] - points }, name = namesFor(five)[a], goal = m.goal ?? 11;
    if (this.straight.t === t) this.straight.n += points; else this.straight = { t, n: points };
    const kind = dunk && ['windmill', 'spin360', 'tomahawk', 'frog'].includes(style) ? style : dunk ? 'dunk' : ['layup', 'euro', 'reverse'].includes(style) ? 'layup' : points === 3 && style !== 'step' ? 'three' : ['fade', 'step', 'hook', 'floater'].includes(style) ? style : 'two';
    let more = ''; const T = this.team(t, five);
    if (s[t] >= goal) more = ''; else if (s.F === s.D) more = this.line('tie', { n: num(s.F) }); else if (was[t] <= was[o] && s[t] > s[o] && s.F + s.D > 4) more = this.line('lead', { t: T, s: this.tally(s) });
    else if (this.straight.n >= 7) { more = this.line('run', { t: T, n: num(this.straight.n) }); this.straight.n = 0; } else if (!this.closed && s[t] >= goal - 2) { this.closed = true; more = this.line('close', { t: T }); } else if (Math.random() < 0.4) more = this.line('score', { s: `${this.tally(s)}, ${s[t] >= s[o] ? T : this.team(o, five)}` });
    this.speak(`${this.line(kind, { a: name })} ${more}`.trim(), dunk || points === 3 ? 7 : 6, dunk ? 1 : points === 3 ? 0.8 : 0.4);
  }
}
