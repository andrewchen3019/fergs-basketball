// One-on-one on Coach K Court: the way it looks, sounds and is controlled. The rules and the ball are in match.js, with
// Duke Bear's play when the computer has him; versus.js has them for two players, net.js the two ends of a connection,
// replay.js the instant replay and arena/cameron.js the stadium.
import * as THREE from 'three';
import { makePlush, animateResident, thinPlush, rigStanding, stand, aimArm } from './plush.js';
import { animateFergs } from './models.js';
import { input } from './input.js';
import { touch } from './touch.js';
import { audio } from './audio.js';
import { ui, COMMON_CONTROLS } from './ui.js';
import { Match, other, LEVELS, SKILLS, MARK, rated, levelOf, IDEAL, WIN, BALL_R } from './match.js';
import { Versus, METER } from './versus.js';
import { Buttons, Remote, Feed, pack } from './net.js';
import { Predictor } from './predict.js';
import { Tape } from './replay.js';

const TALL = 1.05; // Duke Bear's height sitting down, in metres (Fergs is 0.9)
const HOOPS_CONTROLS = [['W A S D', 'Move'], ['Space', 'Hold to shoot, let go in the green. On the run: floater. Backing away: fadeaway'], ['Space', 'Tap: pump fake'], ['Space', 'Close to the basket: dunk, or a layup if moving sideways'], ['E', 'With the ball: crossover, with W a spin, with S a step-back, standing still behind the back'], ['Shift', 'Sprint, until he is out of breath.'], ['C', 'Hold with the ball: post up, and back Duke Bear down with W. Then Space for a hook shot or a dunk, E to roll off him'], ['Space', 'Without the ball: jump to block or to grab a rebound'], ['E', 'On defense: steal the ball'], ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
const NAME = { F: 'Fergs', D: 'Duke Bear' };
// two players at one keyboard: [Fergs' keys, Duke Bear's keys, what they do]
const DUEL_CONTROLS = [['', '', ''], ['W A S D', '\u2191 \u2190 \u2193 \u2192', 'Move'], ['Space', 'Enter', 'With the ball: hold to shoot, let go in the green; tap for a pump fake; close in: dunk or layup. Without it: jump'], ['E', 'Slash', 'With the ball: crossover, spin (forwards), step-back (backwards). Without it: steal'], ['C', '.', 'Hold: post up'], ['Left Shift', 'Right Shift', 'Sprint, until out of breath'], ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
const ONLINE_CONTROLS = HOOPS_CONTROLS.map(([k, what]) => [k, what.replace('back Duke Bear down', 'back the other one down')]);
const KEYS = { F: { ahead: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', shoot: ['Space'], steal: ['KeyE'], post: 'KeyC', sprint: 'ShiftLeft' }, D: { ahead: 'ArrowUp', back: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', shoot: ['Enter', 'NumpadEnter'], steal: ['Slash'], post: 'Period', sprint: 'ShiftRight' } };
const KEPT = 'fergs-hoops-level'; // the ratings chosen last time
// what was kept: ratings, or the name of a level from an older version
function kept() {
  try { const v = localStorage.getItem(KEPT); if (MARK[v]) return rated(MARK[v]); const o = JSON.parse(v), r = rated(50); if (o && !('three' in o) && 'shooting' in o) { // from before there were ten of them
    const n = Object.values(o), mean = n.reduce((a, b) => a + b, 0) / n.length; Object.assign(o, { mid: o.shooting, three: o.shooting, handling: mean, strength: o.rebounding, onball: o.defence, steal: o.stealing, block: o.blocking, stamina: mean }); }
    for (const k in r) if (o[k] >= 0 && o[k] <= 100) r[k] = Math.round(o[k]); return r; } catch { return rated(50); }
}
const ABOUT = { worst: 'He has never held a basketball before.', best: 'He does not miss, and nothing gets past him.', easy: 'A wide green zone, and Duke Bear takes it slowly.', normal: 'A fair game.', hard: 'He is faster, shoots better and goes for the ball.', allstar: 'He hardly misses. Good luck!' };
const { clamp, lerp } = THREE.MathUtils;
const SHOW = { cross: 'Crossover', behind: 'Behind the back', spin: 'Spin move', back: 'Step-back' };
const NAMES = { two: 'Two-hand slam!', tomahawk: 'Tomahawk dunk!', windmill: 'Windmill dunk!', spin360: '360 dunk!', frog: 'Leapfrog dunk!', layup: 'Layup!', floater: 'Floater!', hook: 'Hook shot!', fade: 'Fadeaway!', step: 'Step-back!' };

export class Hoops {
  constructor(court, floor) {
    this.court = court; this.arena = court.B.arena; this.floor = floor + 0.045; this.rim = this.arena.rim; this.joy = 0; this.t = 0; this.swish = 0; this.tape = new Tape(this);
    this.kind = null; // 'solo', 'duel' (one keyboard), 'host' or 'guest' (online); null: nobody is playing
    this.me = 'F'; this.onEnd = this.onLeave = () => {}; // told when a game is stopped, and when a player would like to stop one
    this.ratings = kept();
    this.group = new THREE.Group(); court.scene.add(this.group);
    this.home = this.at(12.75, 0, 0); // the middle of the court
    this.bear = makePlush('dukebear', TALL); rigStanding(this.bear); this.group.add(this.bear);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 18), new THREE.MeshStandardMaterial({ map: leather(), roughness: 0.75, emissive: '#5a2408', emissiveIntensity: 0.25 })); this.ball.castShadow = true; this.group.add(this.ball);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3fe05a', transparent: true, opacity: 0.85, depthWrite: false })); this.ring.visible = false; this.group.add(this.ring);
    this.idle = new Match(); Object.assign(this.idle.F, { u: 8.6, v: 0.75, face: 0.15 }); Object.assign(this.idle.D, { u: 8.4, v: -0.75, face: -0.1 });
    this.draw();
  }
  get two() { return this.kind !== 'solo'; }
  get online() { return this.kind === 'host' || this.kind === 'guest'; }
  at(u, y, v) { return new THREE.Vector3(this.rim.x + u, this.floor + y, this.rim.z + v); }

  // ---------------------------------------------------------------- the board over the middle
  draw(note = this.note) {
    this.note = note;
    const { canvas: c, board } = this.arena, g = c.getContext('2d'), m = this.match, W = c.width, H = c.height; g.fillStyle = '#050a1c'; g.fillRect(0, 0, W, H); g.fillStyle = '#0a2a7c'; g.fillRect(0, 0, W, 64); g.fillRect(0, H - 64, W, 64);
    g.textAlign = 'center'; g.textBaseline = 'middle'; const say = (s, x, y, px, col = '#fff', f = 'Arial, sans-serif') => { g.font = `800 ${px}px ${f}`; g.fillStyle = col; g.fillText(s, x, y); };
    say('CAMERON INDOOR', W / 2, 34, 36, '#fff', 'Georgia, serif');
    if (m && this.kind) { say('FERGS', 130, 104, 34, '#8dff9a'); say('DUKE BEAR', 375, 104, 34, '#8fb8ff'); say(m.score.F, 130, 200, 130, '#ffd76a'); say(m.score.D, 375, 200, 130, '#ffd76a'); say(note || `FIRST TO ${WIN}`, W / 2, H - 31, 34); } else { say('MERRY', W / 2, 130, 76, '#ff5a5a', 'Georgia, serif'); say('CHRISTMAS', W / 2, 222, 76, '#7dff9a', 'Georgia, serif'); say('LET\u2019S GO DUKE!', W / 2, H - 31, 38); }
    board.needsUpdate = true;
  }
  hud() {
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'hoops'; this.el.innerHTML = '<div class="score"><span class="f">Fergs</span><b></b><i></i><b></b><span class="d">Duke Bear</span><em><u></u></em><em class="his"><u></u></em></div><div class="say"></div><div class="meter"><u></u><s></s></div><div class="hint"><kbd>R</kbd> Instant replay</div><div class="tape"><i></i>Replay<small></small></div>'; document.getElementById('hud').append(this.el); const q = (s) => this.el.querySelector(s); this.ui = { n: this.el.querySelectorAll('b'), clock: q('i'), say: q('.say'), meter: q('.meter'), ok: q('.meter u'), breath: q('em'), his: q('.his'), pin: q('s'), hint: q('.hint'), skip: q('small') }; }
    return this.ui;
  }
  tell(text, secs = 1.3, good = null) { const h = this.hud(); h.say.textContent = text; h.say.className = `say on ${good === null ? '' : good ? 'good' : 'bad'}`; h.say.style.animation = 'none'; void h.say.offsetWidth; h.say.style.animation = ''; this.sayT = secs; }
  scores() { const h = this.hud(), s = this.match.score; h.n[0].textContent = s.F; h.n[1].textContent = s.D; this.draw(); }

  // ---------------------------------------------------------------- playing
  // `link`: the connection of an online game (net.js)
  start(kind, link = null) {
    this.kind = kind; this.link = link; this.me = kind === 'guest' ? 'D' : 'F'; this.away = this.held = this.taped = false; this.game = 0; this.clock = this.next = 0; this.sent = [];
    this.first = Math.random() < 0.5 ? 'F' : 'D'; this.remote = new Remote(); this.buttons = link && new Buttons(link); this.feed = new Feed(); this.predict = new Predictor(); this.live = false;
    ui.setControls(kind === 'solo' ? HOOPS_CONTROLS : kind === 'duel' ? DUEL_CONTROLS : ONLINE_CONTROLS); audio.click(); this.hud(); this.el.classList.add('on');
    for (const [w, q] of [['F', '.f'], ['D', '.d']]) this.el.querySelector(q).textContent = NAME[w] + (this.online && w === this.me ? ' (you)' : '');
    this.again(); if (kind === 'solo') this.ask(); if (kind === 'guest') this.game = 0; // the host's first message begins it
  }
  // what the other end of the connection says
  message(m) {
    if (m.t === 'away') { this.away = !!m.on; this.remote.now.shoot = false; if (this.away) this.tell('The other player paused the game', 1e9); else this.sayT = 0.01; }
    else if (m.t === 'i' && this.kind === 'host') this.remote.push(m);
    else if (m.t === 's' && this.kind === 'guest' && m.match) this.feed.push(m);
  }
  // this player has a menu open or has left the page: the other one waits
  pause(on) { if (this.online && this.held !== on) { this.held = on; this.link.send({ t: 'away', on }); } }
  // how good should Duke Bear be? A level, or every skill by itself
  ask() {
    if (document.pointerLockElement) document.exitPointerLock();
    const r = { ...this.ratings };
    ui.overlay('How good is Duke Bear today?', `<div class="levels">${Object.entries(LEVELS).map(([id, l]) => `<button type="button" data-level="${id}">${l.name}</button>`).join('')}</div><p class="about"></p>
      <div class="skills">${[...new Set(Object.values(SKILLS).map((k) => k.group))].map((g) => `<fieldset><legend>${g}</legend>${Object.entries(SKILLS).filter(([, k]) => k.group === g).map(([id, k]) => `<label><span>${k.name}</span><input type="range" min="0" max="100" step="1" data-skill="${id}"><b></b></label>`).join('')}</fieldset>`).join('')}</div>`, [
      { label: 'Play', first: true, onClick: () => { ui.hideOverlay(); this.ratings = r; try { localStorage.setItem(KEPT, JSON.stringify(r)); } catch { /* not kept */ } this.again(); } },
      { label: 'Not now', secondary: true, onClick: () => { ui.hideOverlay(); this.stop(); } }], 'menu ratings');
    const box = document.getElementById('overlay-body'), show = () => {
      const l = levelOf(r); box.querySelector('.about').textContent = l ? ABOUT[l] : 'Your own Duke Bear.';
      for (const e of box.querySelectorAll('[data-level]')) e.setAttribute('aria-pressed', e.dataset.level === l);
      for (const e of box.querySelectorAll('[data-skill]')) { e.value = r[e.dataset.skill]; e.nextElementSibling.textContent = r[e.dataset.skill]; }
    };
    for (const e of box.querySelectorAll('[data-level]')) e.onclick = () => { Object.assign(r, rated(MARK[e.dataset.level])); show(); };
    for (const e of box.querySelectorAll('[data-skill]')) e.oninput = () => { r[e.dataset.skill] = +e.value; show(); };
    show();
  }
  // what the touch buttons are for
  get pad() { return this.tape.on ? 'hoops-tape' : this.done ? (this.two ? 'hoops-rematch' : 'hoops-over') : 'hoops'; }
  again() {
    if (this.two) { this.match = new Versus(); this.match.reset(this.first); this.game++; } else this.match = new Match(this.ratings);
    const w = this.first; this.first = other(w); // the other one begins the next game
    this.done = this.shown = false; this.eye = null; this.note = undefined; this.wait = this.want = 0; this.tape.clear(); this.scores();
    if (this.kind !== 'guest') this.opening(w);
  }
  opening(w) { this.tell(this.two ? `${this.online && w === this.me ? 'Your' : `${NAME[w]}\u2019${w === 'F' ? '' : 's'}`} ball, first to ${WIN}!` : `${this.match.level.name}. Your ball, first to ${WIN}!`, 2.2); }
  stop() {
    if (!this.kind) return;
    this.tape.clear(); this.note = undefined; this.el.classList.remove('on'); this.kind = this.match = this.link = null; this.me = 'F'; this.eye = null; this.dunked = null;
    const F = this.court.fergs; F.scale.set(1, 1, 1); for (const a of ['armL', 'armR', 'legL', 'legR']) { const o = F.userData.limbs[a]; o?.rotation.set(0, 0, 0); o?.scale.setScalar(1); }
    this.draw(); this.onEnd();
  }

  // the buttons of whoever sits here. W is towards the basket, which lies to the west
  mine() { const k = input; return { u: -k.ahead, v: -k.right, shoot: k.down('Space') || k.firing, steal: k.justPressed('KeyE'), post: k.down('KeyC'), sprint: k.down('ShiftLeft') || k.down('ShiftRight') }; }
  half(w) {
    const k = input, K = KEYS[w], on = (c) => k.down(c); return { u: on(K.back) - on(K.ahead), v: on(K.left) - on(K.right), shoot: K.shoot.some(on), steal: K.steal.some((c) => k.justPressed(c)), post: on(K.post), sprint: on(K.sprint) };
  }
  // one frame
  play(dt) {
    if (!this.kind) { this.pose(dt, this.idle); return; }
    if (this.kind === 'guest') this.follow(dt); else this.step(dt);
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.ui.say.classList.remove('on');
    if (this.kind === 'host') this.report(dt);
  }
  skipped() { return ['Space', 'KeyR', 'KeyQ', 'KeyE', ...(this.kind === 'duel' ? ['Enter', 'Slash'] : [])].some((c) => input.justPressed(c)); }
  leave() { if (this.two) this.onLeave(); else this.stop(); }
  step(dt) {
    const k = input, m = this.match; this.live = false; // is the match running?
    if (this.away) { this.pose(0); return; }
    const far = this.kind === 'host' ? this.remote.take(dt) : null;
    if (this.tape.on) { // a replay is running: any button skips it
      if (this.skipped() || far?.skip || !this.tape.play(dt)) this.tape.stop();
      return;
    }
    if (k.justPressed('KeyQ')) { this.leave(); return; }
    // R: at once, or as soon as nobody is in the middle of a shot or a move
    if (k.justPressed('KeyR') || far?.replay) this.want = this.t + 3;
    const still = m.phase !== 'play' || (m.has && !m.charge && !m.F.slam && !m.D.slam && !m.F.move && !m.D.move && !m.D.wind && !m.F.y && !m.D.y);
    if (this.want > this.t && still) { this.want = 0; if (this.tape.start()) return; }
    this.hint();
    if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.tell('Go!', 0.7, true); this.pose(0); return; } // back from a replay
    const inp = this.kind === 'duel' ? { F: this.half('F'), D: this.half('D') } : this.kind === 'host' ? { F: this.mine(), D: far } : this.mine(), shoot = this.two ? inp.F.shoot || inp.D.shoot : inp.shoot;
    if (m.phase === 'over') {
      if (!this.shown) { this.shown = true; if (this.tape.start()) return; } // the winning basket once more
      if (this.done && !this.two && k.justPressed('KeyE')) { this.ask(); return; }
      if (!this.done) { this.done = true; this.finish(); }
      if (!shoot) this.free = true; if (shoot && this.free && this.overT <= this.t) { this.free = false; this.again(); return; }
    }
    this.live = true; const calm = (i) => ({ ...i, steal: false }), rest = this.two ? { F: calm(inp.F), D: calm(inp.D) } : calm(inp);
    for (let n = Math.max(1, Math.ceil(dt / 0.018)), i = 0; i < n; i++) m.update(dt / n, i ? rest : inp);
    this.switches();
    if (this.kind === 'host') this.sent.push(...m.events.map((e) => [...e]));
    this.happened(dt); this.pose(dt); this.meter();
  }
  hint() { const m = this.match; this.ui.hint.classList.toggle('on', !touch.on && (m.phase === 'scored' || m.phase === 'check') && this.tape.has); }
  happened(dt) { const m = this.match; this.tape.record(dt, m); for (const e of m.events) this.hear(e); m.events.length = 0; }
  // on a touch screen posting up and sprinting are switches: off again once he is out of the post, or out of breath
  switches() {
    if (!touch.on) return; const m = this.match, p = m[this.me], k = input;
    if (!p.post && !(m.has === this.me && (m.phase === 'check' || m.clear))) k.keys.delete('KeyC');
    if ((this.two ? p.winded : m.winded) || m.phase !== 'play' || (m.has === this.me && m.charge) || p.slam || p.post) k.keys.delete('ShiftLeft');
  }
  // the host tells the guest how things are
  report(dt) {
    this.clock += dt; this.next -= dt; if (this.next > 0.002) return; this.next = Math.max(0, this.next) + 1 / 60;
    this.link.send({ t: 's', at: this.clock, match: pack(this.match.state()), events: pack(this.sent), tape: this.tape.on, done: !!this.done, game: this.game, live: this.live, ack: pack(this.remote.ack) }); this.sent = [];
  }
  // the guest shows it, and sends the host its buttons
  follow(dt) {
    const m = this.match, k = input;
    if (k.justPressed('KeyQ') && !this.tape.on) { this.leave(); return; }
    const inp = this.mine(), began = this.buttons.send(dt, inp, { skip: this.tape.on && this.skipped(), replay: !this.tape.on && k.justPressed('KeyR') }); this.predict.note(began, dt, { ...inp, held: this.buttons.held });
    const { events, at } = this.feed.advance(dt, m); if (!at) { this.pose(dt); return; }
    if (at.game !== this.game) { this.again(); this.predict.reset(); this.game = at.game; Object.assign(this.match, at.match); this.scores(); this.opening(at.match.has); return; }
    if (this.tape.on || at.tape || this.away) this.predict.reset(); else this.predict.apply(dt, m, this.feed.last);
    if (!this.tape.on) { m.events = events; if (!at.tape) this.happened(dt); else { for (const e of events) this.hear(e); m.events = []; } }
    if (at.tape && !this.taped) { this.taped = true; this.tape.start(); } else if (!at.tape) { this.taped = false; if (this.tape.on) this.tape.stop(); }
    if (this.tape.on) { if (!this.tape.play(dt)) this.tape.stop(); return; }
    if (at.done && !this.done) { this.done = true; this.finish(); }
    this.switches(); this.hint(); this.pose(dt); this.meter();
  }
  // the sounds of a replay; true if `what` is one of the ball's own
  noise([what, a, , dunk]) {
    const at = this.ball.getWorldPosition(new THREE.Vector3());
    if (what === 'bounce') audio.dribble(at, clamp(a / 5, 0.15, 1)); else if (what === 'dribble') audio.dribble(at, 0.5); else if (what === 'rim') audio.rim(at, clamp(a / 5, 0.1, 1)); else if (what === 'board') audio.backboard(at, clamp(a / 5, 0.1, 1));
    else if (what === 'score') { this.dunked = dunk ? a : null; audio.swish(at); if (dunk) audio.rim(at, 1); audio.crowd(this.home, a === 'F' ? 1 : 0.75); this.swish = 1; this.joy = 1; } else return false;
    return true;
  }
  hear(e) {
    if (this.two) { this.hearTwo(e); return; }
    const [what, a, b, dunk, style] = e;
    if (this.noise(e) && what !== 'score') return;
    if (what === 'release') { if (a !== 'good') this.tell(a === 'early' ? 'Too early' : 'Too late', 0.8, false); else this.tell('Perfect!', 0.8, true); } else if (what === 'jump' || what === 'leap') { if (a === 'F') audio.jump(); } else if (what === 'land') audio.land('wood', a === 'D' ? 0.7 : 0.4);
    else if (what === 'move') { this.tell(SHOW[a], 0.7); audio.swing(); } else if (what === 'post') { if (a === 'F') this.tell('Posting up', 0.7); } else if (what === 'dodge') audio.swing(); else if (what === 'fake') this.tell('Pump fake', 0.6); else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, true); audio.land('wood', 1); audio.crowd(this.home, 0.6); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') { audio.knock(1); this.joy = 0.6; if (a === 'F') this.tell('You blocked it!', 1, true); } else if (what === 'steal') { audio.knock(0.8); if (a === 'F') { this.tell(`Steal!${this.match.clear ? '\nTake it back past the arc' : ''}`, 1.4, true); this.joy = 0.7; } }
    else if (what === 'catch') { const m = this.match; audio.knock(0.6); if (a === 'F') this.tell(`Your rebound!${m.clear ? '\nTake it back past the arc' : ''}`, m.clear ? 1.8 : 1, true); } else if (what === 'clear') this.tell('Take it back past the arc first', 1.2, false); else if (what === 'cleared') { if (a === 'F') this.tell('Go!', 0.7, true); } else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, a === 'D'); }
    else if (what === 'score') { this.scores(); this.tell(a === 'F' && NAMES[style] ? `${NAMES[style]}${b === 3 ? ' Three points!' : ''}` : dunk ? 'Duke Bear dunks!' : b === 3 ? (a === 'F' ? 'Three!' : 'Duke Bear hits a three') : a === 'F' ? 'Two points!' : style === 'hook' ? 'Duke Bear hits a hook shot' : style === 'fade' ? 'Duke Bear hits a fadeaway' : 'Duke Bear scores', 1.5, a === 'F'); }
  }
  // the same with a player on either side: online it is told as this player sees it, else by name
  hearTwo(e) {
    const [what, a, b, dunk, style] = e; if (this.noise(e) && what !== 'score') return;
    const who = what === 'score' ? a : what === 'release' || what === 'move' ? b : a, my = this.online && who === this.me, good = this.online ? my : true, says = (own, others) => (my ? own : `${NAME[who]} ${others}`), back = this.match.clear ? '\nTake it back past the arc' : '';
    if (what === 'release') { if (this.online && !my) return; if (a !== 'good') this.tell(a === 'early' ? 'Too early' : 'Too late', 0.8, false); else this.tell('Perfect!', 0.8, true); }
    else if (what === 'jump' || what === 'leap') audio.jump(); else if (what === 'land') audio.land('wood', a === 'D' ? 0.7 : 0.4);
    else if (what === 'move') { this.tell(SHOW[a], 0.7); audio.swing(); } else if (what === 'post') { if (!this.online || my) this.tell('Posting up', 0.7); } else if (what === 'fake') this.tell('Pump fake', 0.6);
    else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, good); audio.land('wood', 1); audio.crowd(this.home, 0.6); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') { audio.knock(1); this.joy = 0.6; this.tell(says('You blocked it!', 'blocks it!'), 1, good); }
    else if (what === 'steal') { audio.knock(0.8); this.joy = 0.7; this.tell(says('Steal!', 'steals it!') + (this.online && !my ? '' : back), 1.4, good); }
    else if (what === 'catch') { audio.knock(0.6); this.tell(says('Your rebound!', 'has the rebound') + (this.online && !my ? '' : back), back ? 1.8 : 1, this.online ? my || null : null); }
    else if (what === 'clear') { if (!this.online || my) this.tell('Take it back past the arc first', 1.2, false); } else if (what === 'cleared') { if (!this.online || my) this.tell('Go!', 0.7, true); }
    else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, this.online ? !my : null); }
    else if (what === 'score') { this.scores(); const how = NAMES[style] || (dunk ? 'Dunk!' : b === 3 ? 'Three!' : 'Two points!'); this.tell(`${my ? '' : `${NAME[a]}: `}${how}${b === 3 && NAMES[style] ? ' Three points!' : ''}`, 1.5, good); }
  }
  finish() {
    const w = this.match.winner, s = this.match.score, won = this.two && !this.online ? true : w === this.me; audio.buzzer(); this.free = false; this.overT = this.t + 0.8; this.joy = 1.6;
    if (won) audio.success();
    this.draw(w === 'F' ? 'FERGS WINS!' : 'DUKE BEAR WINS!');
    const keys = this.kind === 'solo' ? 'Space: play again \u00b7 E: difficulty \u00b7 R: replay \u00b7 Q: stop' : `Space${this.kind === 'duel' ? ' or Enter' : ''}: play again \u00b7 R: replay \u00b7 Q: stop`;
    this.tell(`${won && (this.online || !this.two) ? 'You win' : `${NAME[w]} wins`} ${Math.max(s.F, s.D)} to ${Math.min(s.F, s.D)}!\n${touch.on ? '' : keys}`, 1e9, won);
  }
  meter() {
    const h = this.ui, m = this.match, two = this.two, bar = (el, k, on, out) => { el.classList.toggle('on', on); el.classList.toggle('out', out); el.firstElementChild.style.width = `${k * 100}%`; };
    if (two) { bar(h.breath, m.F.breath, m.F.breath < 1, m.F.winded); bar(h.his, m.D.breath, m.D.breath < 1, m.D.winded); } else { bar(h.breath, m.breath, m.breath < 1, m.winded); bar(h.his, m.energy, m.energy < 0.98, m.energy < 0.35); }
    // online each player sees only his own shots; the guest's bar runs here, not where the match is
    const on = m.charge > 0 && (this.kind === 'duel' ? !!m.has : m.has === this.me), w = m.window(), at = this.kind === 'guest' ? clamp((this.buttons.held - m.D.base) / METER, 0, 1) : m.charge;
    h.meter.classList.toggle('on', on); h.clock.textContent = m.phase === 'play' && m.has ? Math.max(0, Math.ceil(m.clock)) : '';
    if (on) { h.pin.style.left = `${at * 100}%`; h.ok.style.left = `${(IDEAL - w) * 100}%`; h.ok.style.width = `${w * 200}%`; }
  }

  // Fergs, Duke Bear and the ball as the match has them
  pose(dt, m = this.match, t = this.t) {
    const F = this.court.fergs, L = F.userData.limbs, yaw = (p) => Math.PI / 2 - p.face, over = m.phase === 'over';
    F.position.copy(this.at(m.F.u, m.F.y, m.F.v)); const shot = m.has === 'F' ? m.charge : 0, mv = m.F.move, sl = m.F.slam; F.rotation.set(m.F.stun > 0 ? 0.25 : shot && m.style === 'fade' && m.F.y > 0 ? -0.3 : m.F.post && !shot ? -0.16 : m.F.sprint ? 0.16 : mv && mv.name === 'back' ? -0.18 : 0, yaw(m.F) - m.F.twist, 0);
    this.fell = lerp(this.fell || 0, m.F.down > 0.35 ? 1 : 0, 1 - Math.exp(-dt * 10)); if (this.fell > 0.01) { F.rotation.x = lerp(F.rotation.x, -1.25, this.fell); F.position.y += 0.16 * this.fell; } // on his back
    const sp = Math.hypot(m.F.vu, m.F.vv) / 4.6; for (const a of ['armL', 'armR']) L[a]?.rotation.set(0, 0, 0); animateFergs(F, t, m.F.y > 0 ? 0.2 : sp); F.position.y += m.F.y ? 0 : Math.abs(Math.sin(t * 11)) * 0.05 * Math.min(1, sp); F.scale.y = lerp(F.scale.y, shot && !m.F.y ? 0.86 : 1, Math.min(1, dt * 14));
    const mine = m.has === 'F', air = m.F.y > 0.05, cheer = over && m.winner === 'F', idle = m === this.idle; let l = null, r = null;
    if (mine && (m.charge || m.F.slam)) l = r = -2.75; else if (mine && m.phase === 'play') r = -0.7 - 0.5 * Math.abs(Math.sin(m.time * 7.5)); else if (mine) l = r = -1.1; else if (air || cheer) l = r = -2.9; else if (m.has === 'D') l = r = -1.2; if (idle) l = r = -1.1 - Math.sin(this.t * 1.6) * 0.08;
    // which arm has the ball, and the arm and legs of each move
    const hand = m.F.hand > 0 ? 'r' : 'l'; if (mine && m.phase === 'play' && !m.charge && !sl && hand === 'r') { l = r; r = null; } // his own left arm is on the side the ball starts
    if (mv && mine) { l = r = mv.name === 'spin' ? -0.9 : mv.name === 'behind' ? 0.75 : -0.75; }
    if (sl) { const a = -m.F.arm; l = a; r = sl.style === 'two' ? a : -0.5; const tuck = sl.style === 'frog' ? 1.25 : sl.style === 'layup' ? 0 : 0.7; if (L.legL) L.legL.rotation.x = tuck ? tuck : -1.1; if (L.legR) L.legR.rotation.x = tuck ? tuck * (sl.style === 'frog' ? 1 : 0.4) : 0.35; }
    if (shot && (m.style === 'floater' || m.style === 'hook')) r = -0.8;
    const long = (a, on) => a?.scale.setScalar(lerp(a.scale.x, on ? 1.55 : 1, Math.min(1, dt * 14))); long(L.armL, sl); long(L.armR, sl?.style === 'two'); // frogs can stretch
    if (l !== null && L.armL) L.armL.rotation.x = l; if (r !== null && L.armR) L.armR.rotation.x = r; if (mine && (sl || m.charge)) { // his hands are on the ball all the way up
      const one = sl ? sl.style !== 'two' : m.style === 'floater' || m.style === 'hook', ball = this.at(m.ball.u, m.ball.y, m.ball.v); this.grip('armL', ball, one ? 0 : 1); if (!one) this.grip('armR', ball, -1);
    }
    if (cheer) F.position.y += Math.abs(Math.sin(this.t * 7)) * 0.3;
    const D = this.bear; if (D) {
      const q = m.D, u = D.userData, v = Math.hypot(q.vu, q.vv); D.position.copy(this.at(q.u, q.y, q.v)); D.rotation.set(0, yaw(q) - (q.twist || 0), 0);
      const air = q.y > 0.05, step = air ? 0 : Math.min(1, v / 2.6), glad = over && m.winner === 'D'; this.stride = (this.stride || 0) + v * dt * 4.2; this.up = clamp((this.up || 0) + dt * (q.down > 0.35 ? -6 : 2.6), 0, 1);
      animateResident(D, t, dt, { joy: glad ? 1 : 0 }); stand(D, this.up * this.up * (3 - 2 * this.up), air ? 0.55 : step, air ? 1.2 : this.stride);
      u.model.position.y += Math.abs(Math.cos(this.stride)) * 0.03 * step; u.model.rotation.set(q.fade && air ? -0.25 : q.post ? -0.14 : (q.sprint ? 0.2 : 0.1) * step, 0, Math.sin(this.stride) * 0.05 * step); D.updateMatrixWorld(true);
      // the arms: after the ball while he has it, up to block, out while he guards
      const shoots = m.has === 'D' && m.phase === 'check', hangs = m.phase === 'scored' && this.dunked === 'D' && q.y > 0.7;
      u.rig.arms.forEach((a, i) => {
        const s = i ? 1 : -1, e = 1 - Math.exp(-dt * 16), ball = (q.hand > 0) === !!i; // is this the hand the ball is in?
        if (q.wind && !ball) { aimArm(D, 0, new THREE.Vector3(s * 0.35, 0.35, 1), 1, e); return; }
        if ((m.has === 'D' && (ball || shoots)) || (hangs && ball)) { // hand on the ball, or on the rim
          const to = hangs ? this.at(0.2286 * Math.cos(q.face + Math.PI), 3.07, 0.2286 * Math.sin(q.face + Math.PI)) : this.at(m.ball.u, q.wind || q.slam || shoots ? m.ball.y : Math.max(m.ball.y, 0.5), m.ball.v);
          a.outer.parent.worldToLocal(to).sub(a.outer.position); const reach = to.length() - (hangs ? 0 : BALL_R / u.scale) * 0.8; aimArm(D, i, to, clamp(reach / 1.75, 0.8, 1.6), q.slam || hangs ? 1 : Math.min(1, e * 1.6)); return;
        }
        if (glad) aimArm(D, i, new THREE.Vector3(s * (0.5 + Math.sin(this.t * 9) * 0.2), 1, 0.2), 1.3, e); else if (air && !q.slam && m.has !== 'D' && m.phase === 'play') aimArm(D, i, new THREE.Vector3(s * 0.3, 1, 0.35), 1.5, e);
        else if (m.has === 'F') aimArm(D, i, new THREE.Vector3(s * 0.9, 0.35 + Math.sin(this.t * 5 + i * 2) * 0.12, 0.5), 1.1, e); else aimArm(D, i, new THREE.Vector3(s * 0.75, -0.6, 0.35 + Math.sin(this.stride + i * Math.PI) * 0.6 * step), 1, e);
      });
    }
    const b = m.ball, spot = !m.has && m.phase === 'play' && m.shot?.touched && b.y > 0.5; this.ring.visible = spot; // where a missed shot comes down
    if (spot) { const l = m.landing(); this.ring.position.copy(this.at(l.u, 0.02, l.v)); this.ring.scale.setScalar(1 + Math.min(1, l.t) * 0.9); }
    this.ball.position.copy(this.at(b.u, b.y, b.v)); this.ball.rotation.z -= (b.vu * dt) / BALL_R * 0.6; this.ball.rotation.x += (b.vv * dt) / BALL_R * 0.6;
  }

  // one of Fergs' arms reaches for the ball, until the hand is on it; `side`: 1 or -1 for that side of it, 0 for the middle
  grip(name, ball, side) {
    const F = this.court.fergs, arm = F.userData.limbs[name]; if (!arm) return; this.hands ??= {};
    const H = this.hands[name] ??= (() => { // where the hand is on the arm: the points farthest from the shoulder
      const pts = [], v = new THREE.Vector3(), up = new THREE.Matrix4(); arm.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(arm.matrixWorld).invert();
      arm.traverse((o) => { const p = o.geometry?.attributes.position; if (p) { up.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < p.count; i++) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(up).clone()); } });
      pts.sort((a, b) => b.length() - a.length()); const n = Math.max(1, Math.round(pts.length * 0.04)), c = new THREE.Vector3(); for (let i = 0; i < n; i++) c.addScaledVector(pts[i], 1 / n); return { dir: c.clone().normalize(), len: c.length() };
    })();
    F.updateWorldMatrix(true, true); const k = arm.parent.getWorldScale(new THREE.Vector3()).x, to = ball.clone(); if (side) to.addScaledVector(new THREE.Vector3(1, 0, 0).transformDirection(F.matrixWorld), side * BALL_R * 0.8);
    arm.parent.worldToLocal(to).sub(arm.position); const d = Math.max(0.1, to.length() - (side ? 0.3 : 0.92) * BALL_R / k); arm.quaternion.setFromUnitVectors(H.dir, to.normalize()); arm.scale.setScalar(d / H.len);
  }

  // where the player hears from
  listener() { const m = this.match; return this.kind === 'duel' ? this.at((m.F.u + m.D.u) / 2, 0.75, (m.F.v + m.D.v) / 2) : m ? this.at(m[this.me].u, m[this.me].y + 0.75, m[this.me].v) : this.at(9, 0.75, 0); }
  // the camera stays behind the player, looking at the basket, and backs off to keep everybody in the picture. With two
  // at one screen it stays behind both of them, further back when they are far apart
  view(cam, dt) {
    const m = this.match; if (!m) { this.stroll(cam); return; } if (this.tape.on) { this.tape.view(cam, dt); return; }
    const both = this.kind === 'duel', w = both ? null : this.me, P = both ? { u: Math.max(m.F.u, m.D.u), v: (m.F.v + m.D.v) / 2, y: m.has ? m[m.has].y : 0 } : m[w], O = both ? P : m[other(w)], b = m.ball;
    const far = Math.max(P.u, O.u - 0.5, Math.min(b.u, 11)), near = clamp(1 - far / 7, 0, 1), wide = both ? Math.max(0, Math.abs(m.F.v - m.D.v) / 2 - 2) : 0;
    const e = this.at(far + lerp(4.7, 5.6, near) + wide * 1.1, lerp(3.3, 2.75, near) + P.y * 0.15 + wide * 0.25, P.v * (both ? 0.9 : 0.72)), l = this.at(Math.min(P.u, far) - 4.5 * (1 - near) - 0.4, lerp(1.55, 1.75, near) + Math.max(0, b.y - 3) * 0.22, P.v * (both ? 0.7 : 0.42) + b.v * 0.12), k = 1 - Math.exp(-dt * 6);
    if (!this.eye) { this.eye = e; this.look = l; } else { this.eye.lerp(e, k); this.look.lerp(l, k); }
    this.lens(cam, clamp(56 * Math.max(1, 1.25 / cam.aspect), 50, 88));
    cam.position.copy(this.eye); cam.lookAt(this.look);
  }
  lens(cam, fov) { if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } }
  // behind the home screen: slowly to and fro in front of the two of them
  stroll(cam) { const a = Math.sin(this.t * 0.13) * 0.5; this.lens(cam, clamp(44 * Math.max(1, 1.25 / cam.aspect), 44, 80)); cam.position.copy(this.at(8.5 + Math.cos(a) * 3.9, 1.25, Math.sin(a) * 3.9)); cam.lookAt(this.at(8.5, 0.95, 0)); }

  // every frame: the crowd never quite stands still, and the net swings after a basket
  update(dt) {
    this.t += dt; this.joy = Math.max(0, this.joy - dt * 0.45); this.arena.cheer(this.t, Math.min(1, this.joy));
    this.swish = Math.max(0, this.swish - dt * 2.4); this.arena.nets[0].scale.set(1 - Math.sin(this.swish * 9) * 0.12 * this.swish, 1 + Math.sin(this.swish * 12) * 0.28 * this.swish, 1 - Math.sin(this.swish * 9) * 0.12 * this.swish);
    thinPlush(this.bear, this.court.camera.position.distanceTo(this.bear.position));
  }
}

function leather() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c4622a'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(80,30,8,0.25)' : 'rgba(255,190,130,0.18)'; g.fillRect((i * 67.3) % 256, (i * 31.7) % 128, 1.3, 1.3); }
  g.strokeStyle = '#1a0f0a'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); for (const x of [0, 128, 256]) { g.moveTo(x, 0); g.lineTo(x, 128); } g.stroke(); for (const x of [64, 192]) { g.beginPath(); g.ellipse(x, 64, 34, 52, 0, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
