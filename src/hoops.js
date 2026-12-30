// One-on-one on Coach K Court: the way it looks, sounds and is controlled. The rules and the ball are in match.js, with
// Duke Bear's play when the computer has him; versus.js has them for two players, net.js the two ends of a connection,
// replay.js the instant replay, five.js five on five, caller.js the commentator, fans.js the crowd's voices and arena/cameron.js the stadium.
import * as THREE from 'three';
import { makePlush, animateResident, thinPlush, rigStanding, stand, aimArm } from './plush.js';
import { animateFergs, makeFergs } from './models.js';
import { input } from './input.js';
import { touch } from './touch.js';
import { audio } from './audio.js';
import { ui, COMMON_CONTROLS } from './ui.js';
import { Match, other, LEVELS, SKILLS, MARK, rated, levelOf, IDEAL, WIN, BALL_R, DRIBBLE } from './match.js';
import { Versus, METER } from './versus.js';
import { Buttons, Remote, Feed, pack } from './net.js';
import { Predictor } from './predict.js';
import { Tape } from './replay.js';
import { Five, FiveGhost, IDS, SKILL, LONG, teamOf, unpack } from './five.js';
import { ROSTER, TEAMS, namesFor } from './roster.js';
import { makePlayer } from './players.js';
import { Ghost } from './predict.js';
import { Caller } from './caller.js';
import { Eyes, headless } from './eyes.js';
import { Burst } from './burst.js';

const TALL = 1.05; // Duke Bear's height sitting down, in metres (Fergs is 0.9)
const HOOPS_CONTROLS = [['Mouse', 'Look around'], ['W A S D', 'Move; W is the way you look'], ['Space', 'Hold to shoot, let go in the green, or use the mouse button. On the run: floater. Backing away: fadeaway'], ['Space', 'Tap: pump fake'], ['Space', 'Close to the basket: dunk, or a layup if moving sideways'], ['E', 'With the ball: crossover, towards the basket a spin, away from it a step-back, standing still behind the back'], ['Shift', 'Sprint, until he is out of breath.'], ['C', 'Hold with the ball: post up, and back Duke Bear down towards the basket. Then Space for a hook shot or a dunk, E to roll off him'], ['Space', 'Without the ball: jump to block or to grab a rebound'], ['E', 'On defense: steal the ball'], ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
const FIVE_CONTROLS = [['Mouse', 'Look around'], ['W A S D', 'Move; W is the way you look'], ['Space', 'Hold to shoot, let go in the green. Close to the basket: dunk or layup. Without the ball: jump to block or rebound'], ['Click', 'Pass to the teammate or the place you look at. Without the ball: ask for it. After a basket or out of bounds: throw the ball in within five seconds'], ['Fouls', 'Running into somebody at a full sprint, or jumping into a shooter, can be a foul. Free throws: hold Space, let go in the green'], ['E', 'With the ball: crossover, spin or step-back. Without it: steal'], ['Shift', 'Sprint, until out of breath'], ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
const FIVE_DUEL = [['', '', ''], ['W A S D', '\u2191 \u2190 \u2193 \u2192', 'Move; up is the way you look. You turn to the basket or the ball by yourself'], ['Space', 'Enter', 'Hold to shoot, let go in the green; close in: dunk or layup. Without the ball: jump'], ['Click', 'Whoever has the ball passes to the teammate or the place clicked in their picture'], ['C', '.', 'Pass the way you are steering. Without the ball: ask for it'], ['E', 'Slash', 'Dribble move, or steal'], ['Left Shift', 'Right Shift', 'Sprint, until out of breath'], ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
// two players at one keyboard: [Fergs' keys, Duke Bear's keys, what they do]
const DUEL_CONTROLS = [['', '', ''], ['W A S D', '\u2191 \u2190 \u2193 \u2192', 'Move; up is the way you look. You turn to the basket or the ball by yourself'], ['Space', 'Enter', 'With the ball: hold to shoot, let go in the green; tap for a pump fake; close in: dunk or layup. Without it: jump'], ['E', 'Slash', 'With the ball: crossover, spin (forwards), step-back (backwards). Without it: steal'], ['C', '.', 'Hold: post up'], ['Left Shift', 'Right Shift', 'Sprint, until out of breath'], ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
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
const SHOW = { cross: 'Crossover', behind: 'Behind the back', spin: 'Spin move', back: 'Step-back', legs: 'Between the legs', hesi: 'Hesitation', inout: 'In and out' };
const NAMES = { two: 'Two-hand slam!', tomahawk: 'Tomahawk dunk!', windmill: 'Windmill dunk!', spin360: '360 dunk!', frog: 'Leapfrog dunk!', layup: 'Layup!', floater: 'Floater!', hook: 'Hook shot!', fade: 'Fadeaway!', step: 'Step-back!' };

export class Hoops {
  constructor(court, floor) {
    this.court = court; this.arena = court.B.arena; this.floor = floor + 0.045; this.rim = this.arena.rim; this.joy = 0; this.t = 0; this.swish = 0; this.tape = new Tape(this); this.eyes = new Eyes(this); this.named = new Set(); // whose names are shown
    this.kind = null; // 'solo', 'duel' (one keyboard), 'host' or 'guest' (online); null: nobody is playing
    this.me = 'F'; this.onEnd = this.onLeave = this.onGrab = () => {}; /* onGrab: the mouse is wanted for looking round */ // told when a game is stopped, and when a player would like to stop one
    this.ratings = kept(); this.five = false; this.lead = 'F'; this.second = 'D'; /* who the first and the second player are */ this.skill = 'normal';
    this.caller = new Caller({ muted: () => audio.muted, onTalk: (on) => audio.duck(on) }); this.chantT = 20;
    this.group = new THREE.Group(); court.scene.add(this.group);
    this.home = this.at(12.75, 0, 0); // the middle of the court
    this.bear = makePlush('dukebear', TALL); rigStanding(this.bear); this.group.add(this.bear);
    this.cast = this.pair = { F: court.fergs, D: this.bear }; this.squad = null; // who is drawn: the teams are made when five on five is first played
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 18), new THREE.MeshStandardMaterial({ map: leather(), roughness: 0.75, emissive: '#5a2408', emissiveIntensity: 0.25 })); this.ball.castShadow = true; this.group.add(this.ball);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3fe05a', transparent: true, opacity: 0.85, depthWrite: false })); this.ring.visible = false; this.group.add(this.ring);
    this.burst = new Burst(this.group); this.swatted = null; // who has just blocked a shot, where and when
    this.idle = new Match(); Object.assign(this.idle.F, { u: 8.6, v: 0.75, face: 0.15 }); Object.assign(this.idle.D, { u: 8.4, v: -0.75, face: -0.1 });
    this.draw();
  }
  // the ten of five on five, and what floats over their heads
  gather() {
    if (this.squad) return;
    this.squad = Object.fromEntries(IDS.map((w) => [w, makePlayer(w)])); for (const o of Object.values(this.squad)) { o.visible = false; this.group.add(o); }
    this.tags = {}; for (const w of IDS) { const s = this.tags[w] = new THREE.Sprite(new THREE.SpriteMaterial({ map: tag(ROSTER[w].name, TEAMS[teamOf(w)].ink), depthTest: false, transparent: true, fog: false, toneMapped: false })); s.renderOrder = 9; s.visible = false; this.group.add(s); }
    const ring = (color, r) => { const o = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })); o.visible = false; this.group.add(o); return o; };
    this.feet = [ring('#ffd23f', 0.42), ring('#ff8a3d', 0.42)]; this.goal = ring('#ffffff', 0.36); // the two people, and where a click would pass to
  }
  // who is on the court: Fergs and Duke Bear, or the two teams
  field(five) { for (const c of [this.pair, this.squad]) for (const w in c) c[w].visible = false; this.cast = five ? this.squad : this.pair; for (const w in this.cast) this.cast[w].visible = true; }
  get names() { return namesFor(this.five && !!this.kind); }
  // the two people are on one team
  get pal() { return this.five && this.kind !== 'solo' && teamOf(this.lead) === teamOf(this.second); }
  // is it told as one player sees it (not with two at one screen)?
  get own() { return this.online || (this.five && this.kind === 'solo'); }
  // may the one who sits here say how good the computer is?
  get chooses() { return this.kind === 'solo' || (this.pal && this.kind !== 'guest'); }
  get two() { return this.five || this.kind !== 'solo'; }
  get online() { return this.kind === 'host' || this.kind === 'guest'; }
  at(u, y, v) { return new THREE.Vector3(this.rim.x + u, this.floor + y, this.rim.z + v); }

  // ---------------------------------------------------------------- the board over the middle
  draw(note = this.note) {
    this.note = note;
    const { canvas: c, board } = this.arena, g = c.getContext('2d'), m = this.match, W = c.width, H = c.height; g.fillStyle = '#050a1c'; g.fillRect(0, 0, W, H); g.fillStyle = '#0a2a7c'; g.fillRect(0, 0, W, 64); g.fillRect(0, H - 64, W, 64);
    g.textAlign = 'center'; g.textBaseline = 'middle'; const say = (s, x, y, px, col = '#fff', f = 'Arial, sans-serif') => { g.font = `800 ${px}px ${f}`; g.fillStyle = col; g.fillText(s, x, y); };
    say('CAMERON INDOOR', W / 2, 34, 36, '#fff', 'Georgia, serif');
    if (m && this.kind) { say(this.five ? TEAMS.F.short : 'FERGS', 130, 104, 34, '#8dff9a'); say(this.five ? TEAMS.D.short : 'DUKE BEAR', 375, 104, 34, '#8fb8ff'); say(m.score.F, 130, 200, 130, '#ffd76a'); say(m.score.D, 375, 200, 130, '#ffd76a'); say(note || `FIRST TO ${m.goal ?? WIN}`, W / 2, H - 31, 34); } else { say('MERRY', W / 2, 130, 76, '#ff5a5a', 'Georgia, serif'); say('CHRISTMAS', W / 2, 222, 76, '#7dff9a', 'Georgia, serif'); say('LET\u2019S GO DUKE!', W / 2, H - 31, 38); }
    board.needsUpdate = true;
  }
  hud() {
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'hoops'; this.el.innerHTML = '<div class="score"><span class="f">Fergs</span><b></b><i></i><b></b><span class="d">Duke Bear</span><em><u></u></em><em class="his"><u></u></em></div><div class="say"></div><div class="blocked"><b class="big">Blocked!</b><span></span></div><div class="meter"><u></u><s></s></div><div class="hint"><kbd>R</kbd> Instant replay</div><div class="dot"></div><div class="ball">Ball</div><div class="grab">Click to look around with the mouse</div><div class="tape"><i></i>Replay<small></small></div>'; document.getElementById('hud').append(this.el); const q = (s) => this.el.querySelector(s); this.ui = { n: this.el.querySelectorAll('b'), clock: q('i'), say: q('.say'), meter: q('.meter'), ok: q('.meter u'), breath: q('em'), his: q('.his'), pin: q('s'), hint: q('.hint'), skip: q('small'), blocked: q('.blocked'), dot: q('.dot'), ball: q('.ball'), grab: q('.grab') }; }
    return this.ui;
  }
  tell(text, secs = 1.3, good = null) { const h = this.hud(); h.say.textContent = text; h.say.className = `say on ${good === null ? '' : good ? 'good' : 'bad'}`; h.say.style.animation = 'none'; void h.say.offsetWidth; h.say.style.animation = ''; this.sayT = secs; }
  scores() { const h = this.hud(), s = this.match.score; h.n[0].textContent = s.F; h.n[1].textContent = s.D; this.draw(); }

  // ---------------------------------------------------------------- playing
  // `link`: the connection of an online game (net.js); `picks`: who the players are in five on five
  start(kind, link = null, five = false, picks = ['F', 'D']) {
    this.kind = kind; this.five = five; this.lead = five ? picks[0] : 'F'; this.second = five ? picks[1] ?? (picks[0][0] === 'F' ? 'D' : 'F') + picks[0].slice(1) /* alone: whoever plays his position over there */ : 'D'; if (five) this.gather(); this.field(five); this.dunked = null; this.link = link; this.me = kind === 'guest' ? this.second : this.lead; this.away = this.held = this.taped = false; this.game = 0; this.clock = this.next = 0; this.sent = [];
    this.first = Math.random() < 0.5 ? 'F' : 'D'; this.remote = new Remote(); this.buttons = link && new Buttons(link); this.feed = new Feed(five ? 0.045 : 0.03); this.predict = new Predictor(five ? FiveGhost : Ghost, this.second); this.live = false;
    ui.setControls(five ? (kind === 'duel' ? FIVE_DUEL : FIVE_CONTROLS) : kind === 'solo' ? HOOPS_CONTROLS : kind === 'duel' ? DUEL_CONTROLS : ONLINE_CONTROLS); audio.click(); this.hud(); this.el.classList.add('on');
    for (const [w, q] of [['F', '.f'], ['D', '.d']]) this.el.querySelector(q).textContent = five ? TEAMS[w].name : this.names[w] + (this.own && w === this.me ? ' (you)' : '');
    this.el.classList.toggle('split', kind === 'duel'); this.court.split(kind === 'duel'); audio.fans.prepare(); this.again(); if (kind === 'solo' || (this.pal && kind !== 'guest')) this.ask(); if (kind === 'guest') this.game = 0; // the host's first message begins it
  }
  // what the other end of the connection says
  message(m) {
    if (m.t === 'away') { this.away = !!m.on; this.remote.now.shoot = false; if (this.away) this.tell('The other player paused the game', 1e9); else this.sayT = 0.01; }
    else if (m.t === 'i' && this.kind === 'host') this.remote.push(m);
    else if (m.t === 's' && this.kind === 'guest' && m.match) { if (m.match.o) m.match = unpack(m.match); this.feed.push(m); }
  }
  // this player has a menu open or has left the page: the other one waits
  pause(on) { if (this.online && this.held !== on) { this.held = on; this.link.send({ t: 'away', on }); } }
  // how good should Duke Bear be? A level, or every skill by itself
  ask() {
    this.caller.hush();
    if (document.pointerLockElement) document.exitPointerLock();
    if (!this.five) { this.askOne(); return; }
    ui.overlay('How good are the others?', `<p>${this.pal ? `You two are ${this.names[this.lead]} and ${this.names[this.second]}` : `You are ${this.names[this.lead]}`} for ${TEAMS[teamOf(this.lead)].name}, against ${TEAMS[other(teamOf(this.lead))].name}.</p>`, [...Object.entries(SKILL).map(([id, s]) => ({ label: s.name, first: id === this.skill, onClick: () => { ui.hideOverlay(); this.onGrab(); this.skill = id; this.again(); } })), ...(this.pal ? [] : [{ label: 'Not now', secondary: true, onClick: () => { ui.hideOverlay(); this.stop(); } }])], 'menu');
  }
  askOne() {
    if (document.pointerLockElement) document.exitPointerLock();
    const r = { ...this.ratings };
    ui.overlay('How good is Duke Bear today?', `<div class="levels">${Object.entries(LEVELS).map(([id, l]) => `<button type="button" data-level="${id}">${l.name}</button>`).join('')}</div><p class="about"></p>
      <div class="skills">${[...new Set(Object.values(SKILLS).map((k) => k.group))].map((g) => `<fieldset><legend>${g}</legend>${Object.entries(SKILLS).filter(([, k]) => k.group === g).map(([id, k]) => `<label><span>${k.name}</span><input type="range" min="0" max="100" step="1" data-skill="${id}"><b></b></label>`).join('')}</fieldset>`).join('')}</div>`, [
      { label: 'Play', first: true, onClick: () => { ui.hideOverlay(); this.onGrab(); this.ratings = r; try { localStorage.setItem(KEPT, JSON.stringify(r)); } catch { /* not kept */ } this.again(); } },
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
  get pad() { return this.tape.on ? 'hoops-tape' : this.done ? (this.chooses ? 'hoops-over' : 'hoops-rematch') : this.five ? 'hoops-five' : 'hoops'; }
  get people() { return this.kind === 'solo' ? [this.lead] : [this.lead, this.second]; }
  again() {
    if (this.five) { this.match = new Five(Math.random, { first: this.first, people: this.people, skill: { [other(teamOf(this.lead))]: this.chooses ? this.skill : 'normal' } }); this.game++; }
    else if (this.two) { this.match = new Versus(); this.match.reset(this.first); this.game++; } else this.match = new Match(this.ratings);
    const w = this.first; this.first = other(w); // the other one begins the next game
    this.done = this.shown = false; this.eyes.clear(); this.burst.stop(); this.swatted = null; this.hud().blocked.className = 'blocked'; this.note = undefined; this.wait = this.want = 0; this.tape.clear(); this.scores();
    if (this.kind !== 'guest') this.opening(w);
  }
  opening(w) { this.caller.begin(this.match); this.chantT = 12; this.tell(this.five ? `${TEAMS[teamOf(w)].name}\u2019s ball, first to ${this.match.goal}!` : this.two ? `${this.own && w === this.me ? 'Your' : `${this.names[w]}\u2019${w === 'F' ? '' : 's'}`} ball, first to ${this.match.goal ?? WIN}!` : `${this.match.level.name}. Your ball, first to ${WIN}!`, 2.2); }
  stop() {
    if (!this.kind) return;
    this.caller.hush(); audio.fans.stop(); this.tape.clear(); this.note = undefined; this.el.classList.remove('on'); this.kind = this.match = this.link = null; this.me = this.lead = 'F'; this.second = 'D'; this.five = false; this.dunked = null; this.court.split(false); this.field(false);
    const F = this.court.fergs; F.scale.set(1, 1, 1); for (const a of ['armL', 'armR', 'legL', 'legR']) { const o = F.userData.limbs[a]; o?.rotation.set(0, 0, 0); o?.scale.setScalar(1); }
    this.draw(); this.onEnd();
  }

  // the buttons of whoever sits here. W is ahead, the way he looks
  mine() { const k = input, five = this.five; return { ...this.eyes.steer(this.me, k.ahead, k.right), shoot: k.down('Space') || (!five && k.firing), steal: k.justPressed('KeyE'), post: k.down('KeyC') || (five && k.justPressed('KeyC')) /* a pass may be a quick tap */, pass: five ? this.pointed(this.me) : null, sprint: k.down('ShiftLeft') || k.down('ShiftRight') }; }
  // the pass that a click asks for: the teammate on whom, or the place on the floor where it was
  pointed(w) { const c = input.clicks[input.clicks.length - 1]; return c && !this.tape.on ? this.under(c, w) : null; }
  under({ x, y }, w) {
    let cam = this.court.camera; if (this.split) { const i = this.people.indexOf(w); if ((x > 0) !== !!i) return null; /* in the other one's picture */ cam = this.court.halves[i].camera; x = x * 2 + (i ? -1 : 1); }
    const m = this.match, v = new THREE.Vector3(), px = innerHeight / 2; let to = null, d = 0.13 * innerHeight;
    for (const o of IDS) if (o !== w && teamOf(o) === teamOf(w)) { // near the line from his feet to his head
      const p = m[o], a = v.copy(this.at(p.u, p.y + 0.1, p.v)).project(cam), ax = a.x * cam.aspect * px, ay = a.y * px; if (a.z > 1) continue; const b = v.copy(this.at(p.u, p.y + ROSTER[o].height, p.v)).project(cam), bx = b.x * cam.aspect * px, by = b.y * px;
      const X = x * cam.aspect * px, Y = y * px, l = (bx - ax) ** 2 + (by - ay) ** 2 || 1, k = clamp(((X - ax) * (bx - ax) + (Y - ay) * (by - ay)) / l, 0, 1), e = Math.hypot(X - ax - (bx - ax) * k, Y - ay - (by - ay) * k); if (e < d) { d = e; to = o; }
    }
    const ray = v.set(x, y, 0.5).unproject(cam).sub(cam.position), flat = Math.hypot(ray.x, ray.z) || 1e-3, k = Math.min(ray.y < -1e-4 ? (this.floor - cam.position.y) / ray.y : 99, 9 / flat) /* looking level: that way, not too far */, at = ray.multiplyScalar(k).add(cam.position);
    return { to, u: clamp(at.x - this.rim.x, -2, LONG + 2), v: clamp(at.z - this.rim.z, -9, 9) };
  }
  // w: whose half of the keyboard
  half(w) {
    const k = input, K = KEYS[w], on = (c) => k.down(c); return { ...this.eyes.steer(w === 'F' ? this.lead : this.second, on(K.ahead) - on(K.back), on(K.right) - on(K.left)), shoot: K.shoot.some(on), steal: K.steal.some((c) => k.justPressed(c)), post: on(K.post) || (this.five && k.justPressed(K.post)), pass: null, sprint: on(K.sprint) };
  }
  // one frame
  play(dt) {
    if (!this.kind) { this.pose(dt, this.idle); return; }
    if (!this.tape.on) this.eyes.update(dt, this.kind === 'duel' ? this.people : [this.me], this.kind !== 'duel');
    if (this.kind === 'guest') this.follow(dt); else this.step(dt);
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.ui.say.classList.remove('on');
    if (this.kind === 'host') this.report(dt);
    if (this.kind) this.atmosphere(dt);
  }
  // how loud the crowd is, its chants, and the commentator's moments of quiet
  atmosphere(dt) {
    const m = this.match, f = audio.fans; if (this.away) { this.caller.hush(); f.feel(0, dt); return; } if (this.tape.on || !m) { f.feel(0.4, dt); return; }
    this.caller.tick(dt, m); f.start(); const goal = m.goal ?? WIN, near = Math.max(m.score.F, m.score.D) >= goal - 3 ? 0.25 : 0, up = m.shot && !m.has && m.phase === 'play' ? 0.75 : 0, late = m.phase === 'play' && m.has && m.clock < 5 ? 0.35 : 0;
    f.feel(clamp(Math.max(this.joy, up, late) + near, 0, 1), dt);
    if (m.phase === 'play' && (this.chantT -= dt) <= 0) { this.chantT = 16 + Math.random() * 14; f.chant(m.has && teamOf(m.has) === 'F' ? 'defense' : 'letsgo', this.t); } // it is Duke's house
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
    const still = m.phase !== 'play' || (m.has && !m.charge && (this.five ? this.people : ['F', 'D']).every((w) => !m[w].slam && !m[w].move && !m[w].y) && (this.five || !m.D.wind));
    if (this.want > this.t && still) { this.want = 0; if (this.tape.start()) return; }
    this.hint();
    if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.tell('Go!', 0.7, true); this.pose(0); return; } // back from a replay
    const inp = this.kind === 'duel' ? { [this.lead]: this.half('F'), [this.second]: this.half('D') } : this.kind === 'host' ? { [this.lead]: this.mine(), [this.second]: far } : this.five ? { [this.lead]: this.mine() } : this.mine(), shoot = this.two ? inp[this.lead].shoot || inp[this.second]?.shoot : inp.shoot;
    if (this.five && this.kind === 'duel' && this.people.includes(m.has)) inp[m.has].pass = this.pointed(m.has); // one mouse for two: it is for whoever has the ball
    if (m.phase === 'over') {
      if (!this.shown) { this.shown = true; if (this.tape.start()) return; } // the winning basket once more
      if (this.done && this.chooses && k.justPressed('KeyE')) { this.ask(); return; }
      if (!this.done) { this.done = true; this.finish(); }
      if (!shoot) this.free = true; if (shoot && this.free && this.overT <= this.t) { this.free = false; this.again(); return; }
    }
    this.live = true; const calm = (i) => ({ ...i, steal: false, pass: null }), rest = this.two ? Object.fromEntries(Object.entries(inp).map(([w, i]) => [w, calm(i)])) : calm(inp);
    for (let n = Math.max(1, Math.ceil(dt / 0.018)), i = 0; i < n; i++) m.update(dt / n, i ? rest : inp);
    this.switches();
    if (this.kind === 'host') this.sent.push(...m.events.map((e) => [...e]));
    this.happened(dt); this.pose(dt); this.meter();
  }
  hint() { const m = this.match; this.ui.hint.classList.toggle('on', !touch.on && (m.phase === 'scored' || m.phase === 'check') && this.tape.has); }
  happened(dt) { const m = this.match; this.tape.record(dt, m); for (const e of m.events) this.hear(e); m.events.length = 0; }
  // on a touch screen posting up and sprinting are switches: off again once he is out of the post, or out of breath
  switches() {
    if (!touch.on) return; if (this.five) { if (this.match[this.me].winded) input.keys.delete('ShiftLeft'); return; } const m = this.match, p = m[this.me], k = input;
    if (!p.post && !(m.has === this.me && (m.phase === 'check' || m.clear))) k.keys.delete('KeyC');
    if ((this.two ? p.winded : m.winded) || m.phase !== 'play' || (m.has === this.me && m.charge) || p.slam || p.post) k.keys.delete('ShiftLeft');
  }
  // the host tells the guest how things are
  report(dt) {
    this.clock += dt; this.next -= dt; if (this.next > 0.002) return; this.next = Math.max(0, this.next) + (this.five ? 1 / 30 : 1 / 60);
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
    if (what === 'block') { this.swatted = { w: a, t: this.t, at }; this.burst.fire(this.group.worldToLocal(at.clone()), teamOf(a) === 'F' ? '#46f06a' : '#4f9bff'); audio.knock(1); audio.swing(); audio.land('wood', 0.8); }
    if (what === 'bounce') audio.dribble(at, clamp(a / 5, 0.15, 1)); else if (what === 'dribble') audio.dribble(at, 0.5); else if (what === 'rim') audio.rim(at, clamp(a / 5, 0.1, 1)); else if (what === 'board') audio.backboard(at, clamp(a / 5, 0.1, 1));
    else if (what === 'score') { this.dunked = dunk ? a : null; audio.swish(at); if (dunk) audio.rim(at, 1); audio.crowd(this.home, a[0] === 'F' ? 1 : 0.75); this.swish = 1; this.net = a[0] === 'F' ? 0 : 1; this.joy = 1; } else return false;
    return true;
  }
  hear(e) {
    this.caller.event(e, this.match); this.react(e); if (this.five) { this.hearFive(e); return; }
    if (this.two) { this.hearTwo(e); return; }
    const [what, a, b, dunk, style] = e;
    if (this.noise(e) && what !== 'score') return;
    if (what === 'release') { if (a !== 'good') this.tell(a === 'away' ? 'Look at the basket to shoot' : a === 'early' ? 'Too early' : 'Too late', a === 'away' ? 1.6 : 0.8, false); else this.tell('Perfect!', 0.8, true); } else if (what === 'jump' || what === 'leap') { if (a === 'F') audio.jump(); } else if (what === 'land') audio.land('wood', a === 'D' ? 0.7 : 0.4);
    else if (what === 'move') { this.tell(SHOW[a], 0.7); audio.swing(); } else if (what === 'post') { if (a === 'F') this.tell('Posting up', 0.7); } else if (what === 'dodge') audio.swing(); else if (what === 'fake') this.tell('Pump fake', 0.6); else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, true); audio.land('wood', 1); audio.crowd(this.home, 0.6); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') this.blocked(a, a === 'F', a === 'F'); else if (what === 'steal') { audio.knock(0.8); if (a === 'F') { this.tell(`Steal!${this.match.clear ? '\nTake it back past the arc' : ''}`, 1.4, true); this.joy = 0.7; } }
    else if (what === 'catch') { const m = this.match; audio.knock(0.6); if (a === 'F') this.tell(`Your rebound!${m.clear ? '\nTake it back past the arc' : ''}`, m.clear ? 1.8 : 1, true); } else if (what === 'clear') this.tell('Take it back past the arc first', 1.2, false); else if (what === 'cleared') { if (a === 'F') this.tell('Go!', 0.7, true); } else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, a === 'D'); }
    else if (what === 'score') { this.scores(); this.tell(a === 'F' && NAMES[style] ? `${NAMES[style]}${b === 3 ? ' Three points!' : ''}` : dunk ? 'Duke Bear dunks!' : b === 3 ? (a === 'F' ? 'Three!' : 'Duke Bear hits a three') : a === 'F' ? 'Two points!' : style === 'hook' ? 'Duke Bear hits a hook shot' : style === 'fade' ? 'Duke Bear hits a fadeaway' : 'Duke Bear scores', 1.5, a === 'F'); }
  }
  // a blocked shot, in big letters. good: for whoever sits here; null when that depends on whom one asks
  blocked(w, my, good) {
    const b = this.hud().blocked; b.lastElementChild.textContent = `by ${my ? 'you' : this.names[w]}`; b.className = 'blocked'; void b.offsetWidth; b.className = `blocked on ${good === null ? '' : good ? 'good' : 'bad'}`; this.joy = 0.9; this.sayT = 0.01; // instead of what was said about the shot
  }
  // is he just now hitting the ball away? Where
  swats(w) { const s = this.swatted; return s && s.w === w && this.t - s.t < 0.35 ? s.at : null; }
  // the crowd's voice in what happens
  react([what, a, b, dunk]) {
    const f = audio.fans; if (what === 'score') f.play('cheer', dunk ? 1 : b === 3 ? 0.9 : 0.6); else if (what === 'block') f.play('ooh', 1); else if (what === 'ankles') f.play('ooh', 0.9, 1.1); else if (what === 'steal') f.play('cheer', 0.45, 1.1);
    else if (what === 'over') f.play('cheer', 1.1, 0.95); else if (what === 'catch' && !b && Math.random() < 0.55) f.play('aww', 0.55); else if (what === 'clock') f.play('aww', 0.8);
  }
  hearFive(e) {
    const [what, a, b, dunk, style] = e; if (this.noise(e) && what !== 'score') return;
    const who = what === 'release' || what === 'move' ? b : a, person = this.match.people.includes(who), my = this.own && who === this.me, good = this.own ? teamOf(who || 'F') === teamOf(this.me) : true, says = (own, others) => (my ? own : `${this.names[who]} ${others}`);
    if (what === 'release') { if (!person || (this.own && !my)) return; this.tell(a === 'good' ? 'Perfect!' : a === 'away' ? 'Look at the basket to shoot' : a === 'early' ? 'Too early' : 'Too late', a === 'away' ? 1.6 : 0.8, a === 'good'); }
    else if (what === 'jump' || (what === 'leap' && person)) audio.jump(); else if (what === 'land') audio.land('wood', 0.35 + 0.004 * ROSTER[a].skills.strength);
    else if (what === 'move') { audio.swing(); if (person) this.tell(SHOW[a], 0.7); } else if (what === 'fake') { if (person) this.tell('Pump fake', 0.6); } else if (what === 'pass') { audio.swing(); if (person && this.ui?.say.textContent.includes('throw it in')) this.sayT = 0.01; } else if (what === 'caught') audio.knock(0.35); else if (what === 'astray') audio.knock(0.25);
    else if (what === 'crash') { audio.land('wood', 1); audio.knock(0.9); this.joy = Math.max(this.joy, 0.5); }
    else if (what === 'foul') { // a: by whom, b: on whom
      audio.whistle(); const by = this.names[a], me = this.own && a === this.me, kind = { charge: 'Offensive foul', block: 'Blocking foul', reach: 'Reach-in foul', push: 'Foul', shooting: 'Shooting foul' }[dunk]; const ours = this.own ? teamOf(b) === teamOf(this.me) : null;
      this.tell(`${kind} on ${me ? 'you' : by}!${style ? `\n${this.own && b === this.me ? 'You shoot' : `${this.names[b]} shoots`} ${style === 1 ? 'one free throw' : `${style} free throws`}` : ''}`, 2.4, ours);
    } else if (what === 'free') { if (person || !this.own) this.tell(says(`Free throw ${dunk - b + 1} of ${dunk}\nHold ${this.kind === 'duel' && a === this.second ? 'Enter' : touch.on ? 'Shoot' : 'Space'}, let go in the green`, `at the line, ${dunk - b + 1} of ${dunk}`), 2.2); }
    else if (what === 'takes') { if (person) this.tell(says('You take it out', 'takes it out'), 1.4); } else if (what === 'inbound') { if (person) this.tell(says(`${touch.on ? 'Tap' : 'Click'} a teammate to throw it in`, 'throws it in'), 3); else if (this.own && teamOf(a) === teamOf(this.me)) this.tell('Get open!', 1); }
    else if (what === 'slow') { audio.buzzer(); this.tell('Five seconds!', 1.3, this.own ? !good : null); }
    else if (what === 'loose') { audio.knock(0.6); if (person) this.tell(says('You got it!', 'has the loose ball'), 1, good); }
    else if (what === 'call') { if (my || !this.own) this.tell(says('You call for the ball', 'calls for the ball'), 0.7); }
    else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, good); audio.land('wood', 1); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') this.blocked(a, my, this.own ? good : null); else if (what === 'steal') { audio.knock(0.8); this.joy = 0.7; this.tell(says('Steal!', 'steals it!'), 1.2, good); }
    else if (what === 'catch') { audio.knock(0.6); if (person) this.tell(says('Your rebound!', 'has the rebound'), 1, good); } else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, this.own ? !good : null); }
    else if (what === 'score') { this.scores(); this.tell(`${my ? '' : `${this.names[a]}: `}${NAMES[style] || (dunk ? 'Dunk!' : b === 1 ? 'Free throw!' : b === 3 ? 'Three!' : 'Two points!')}`, 1.5, good); }
  }
  // the same with a player on either side: online it is told as this player sees it, else by name
  hearTwo(e) {
    const [what, a, b, dunk, style] = e; if (this.noise(e) && what !== 'score') return;
    const who = what === 'score' ? a : what === 'release' || what === 'move' ? b : a, my = this.online && who === this.me, good = this.online ? my : true, says = (own, others) => (my ? own : `${this.names[who]} ${others}`), back = this.match.clear ? '\nTake it back past the arc' : '';
    if (what === 'release') { if (this.online && !my) return; if (a !== 'good') this.tell(a === 'away' ? 'Look at the basket to shoot' : a === 'early' ? 'Too early' : 'Too late', a === 'away' ? 1.6 : 0.8, false); else this.tell('Perfect!', 0.8, true); }
    else if (what === 'jump' || what === 'leap') audio.jump(); else if (what === 'land') audio.land('wood', a === 'D' ? 0.7 : 0.4);
    else if (what === 'move') { this.tell(SHOW[a], 0.7); audio.swing(); } else if (what === 'post') { if (!this.online || my) this.tell('Posting up', 0.7); } else if (what === 'fake') this.tell('Pump fake', 0.6);
    else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, good); audio.land('wood', 1); audio.crowd(this.home, 0.6); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') this.blocked(a, my, this.own ? good : null);
    else if (what === 'steal') { audio.knock(0.8); this.joy = 0.7; this.tell(says('Steal!', 'steals it!') + (this.online && !my ? '' : back), 1.4, good); }
    else if (what === 'catch') { audio.knock(0.6); this.tell(says('Your rebound!', 'has the rebound') + (this.online && !my ? '' : back), back ? 1.8 : 1, this.online ? my || null : null); }
    else if (what === 'clear') { if (!this.online || my) this.tell('Take it back past the arc first', 1.2, false); } else if (what === 'cleared') { if (!this.online || my) this.tell('Go!', 0.7, true); }
    else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, this.online ? !my : null); }
    else if (what === 'score') { this.scores(); const how = NAMES[style] || (dunk ? 'Dunk!' : b === 3 ? 'Three!' : 'Two points!'); this.tell(`${my ? '' : `${this.names[a]}: `}${how}${b === 3 && NAMES[style] ? ' Three points!' : ''}`, 1.5, good); }
  }
  finish() {
    const w = this.match.winner, s = this.match.score, won = this.two && !this.own ? !this.pal || w === teamOf(this.lead) : w === teamOf(this.me), squad = (x) => (this.five ? TEAMS[x].name : this.names[x]); audio.buzzer(); this.free = false; this.overT = this.t + 0.8; this.joy = 1.6;
    if (won) audio.success();
    this.draw(`${squad(w).toUpperCase()} WINS!`);
    const keys = this.chooses ? 'Space: play again \u00b7 E: difficulty \u00b7 R: replay \u00b7 Q: stop' : `Space${this.kind === 'duel' ? ' or Enter' : ''}: play again \u00b7 R: replay \u00b7 Q: stop`;
    this.tell(`${won && (this.own || this.pal || !this.two) ? 'You win' : `${squad(w)} wins`} ${Math.max(s.F, s.D)} to ${Math.min(s.F, s.D)}!\n${touch.on ? '' : keys}`, 1e9, won);
  }
  meter() {
    const h = this.ui, m = this.match, two = this.two, bar = (el, k, on, out) => { el.classList.toggle('on', on); el.classList.toggle('out', out); el.firstElementChild.style.width = `${k * 100}%`; };
    if (two) { const a = m[this.lead]; bar(h.breath, a.breath, a.breath < 1, a.winded); const o = m[this.second]; bar(h.his, o?.breath ?? 1, !!o && o.breath < 1 && (!this.five || this.kind !== 'solo'), !!o?.winded); } else { bar(h.breath, m.breath, m.breath < 1, m.winded); bar(h.his, m.energy, m.energy < 0.98, m.energy < 0.35); }
    // online each player sees only his own shots; the guest's bar runs here, not where the match is
    const on = m.charge > 0 && (this.kind === 'duel' ? this.people.includes(m.has) : m.has === this.me), w = m.window(), at = this.kind === 'guest' ? clamp((this.buttons.held - m[this.me].base) / METER, 0, 1) : m.charge;
    if (on && m.phase === 'free') h.say.classList.remove('on');
    h.meter.classList.toggle('on', on); h.clock.textContent = m.phase === 'free' ? (m.has ? Math.max(0, Math.ceil(m.free?.t ?? 0)) : '') : m.inb ? Math.max(0, Math.ceil(m.inb.t)) : m.phase === 'play' && m.has ? Math.max(0, Math.ceil(m.clock)) : '';
    h.meter.classList.toggle('right', m.has === this.second);
    if (on) { h.pin.style.left = `${at * 100}%`; h.ok.style.left = `${(IDEAL - w) * 100}%`; h.ok.style.width = `${w * 200}%`; }
  }

  // the players and the ball as the match has them
  pose(dt, m = this.match, t = this.t) {
    for (const w in this.cast) { if (this.cast[w].userData.limbs) this.poseFrog(w, dt, m, t); else this.poseBear(w, dt, m, t + (w.charCodeAt(1) || 0) * 1.7 + (w[0] === 'F' ? 0.8 : 0)); }
    this.marks(m); this.poseBall(dt, m);
  }
  // in five on five the people have a ring at their feet and their name overhead, and whoever has the ball his name
  marks(m) {
    if (!this.tags) return; const on = !!m.five && !!this.kind, people = on ? this.people : [], to = m.pass?.to;
    this.named = new Set(); for (const w of IDS) {
      const s = this.tags[w], p = m[w], me = people.includes(w); if (on && (me || m.has === w || to === w || this.aimed?.to === w)) this.named.add(w); else continue;
      const a = m[this.lead], near = w === this.second && people.length > 1 && Math.hypot(a.u - p.u, a.v - p.v) < 2 ? 0.34 : 0; // one above the other when they stand together
      s.position.copy(this.at(p.u, p.y + ROSTER[w].height + 0.42 + (ROSTER[w].model === 'minifergs' ? 0.2 : ROSTER[w].model === 'hoppy' ? 0.35 : 0) + near, p.v)); s.material.opacity = me ? 1 : 0.85;
    }
    this.feet.forEach((o, i) => { const w = people[i]; o.visible = !!w; if (w) { o.position.copy(this.at(m[w].u, 0.015, m[w].v)); o.scale.setScalar(m.has === w ? 1.12 + Math.sin(this.t * 8) * 0.06 : 1); } });
    // where a click would pass to
    const by = this.kind === 'duel' ? (people.includes(m.has) ? m.has : null) : m.has === this.me ? this.me : null, at = this.kind !== 'duel' && input.pointerLocked ? { x: 0, y: 0 } : input.grabs() ? null : input.mouse, a = this.aimed = by && at && !touch.on && !this.tape.on && (m.phase === 'play' || m.phase === 'inbound') ? this.under(at, by) : null; this.goal.visible = !!a;
    if (a) this.goal.position.copy(a.to ? this.at(m[a.to].u, 0.018, m[a.to].v) : this.at(a.u, 0.018, a.v)); if (a) this.goal.scale.setScalar(a.to ? 1.25 : 0.6);
  }
  poseFrog(w, dt, m, t) {
    const F = this.cast[w], S = F.userData, L = S.limbs, P = m[w], yaw = (p) => Math.PI / 2 - p.face, over = m.phase === 'over';
    F.position.copy(this.at(P.u, P.y, P.v)); const shot = m.has === w ? m.charge : 0, mv = P.move, sl = P.slam; F.rotation.set(P.stun > 0 ? 0.25 : shot && m.style === 'fade' && P.y > 0 ? -0.3 : P.post && !shot ? -0.16 : P.sprint ? 0.16 : mv && mv.name === 'back' ? -0.18 : 0, yaw(P) - P.twist, 0);
    S.fell = lerp(S.fell || 0, P.down > 0.35 ? 1 : 0, 1 - Math.exp(-dt * 10)); if (S.fell > 0.01) { F.rotation.x = lerp(F.rotation.x, -1.25, S.fell); F.position.y += 0.16 * S.fell; } // on his back
    const sp = Math.hypot(P.vu, P.vv) / 4.6; for (const a of ['armL', 'armR']) L[a]?.rotation.set(0, 0, 0); S.step = (S.step ?? 0) + dt * (0.4 + Math.min(1.3, sp) * 0.75); animateFergs(F, S.step, P.y > 0 ? 0.2 : sp); this.lean(F.rotation, P, 1, S, dt); F.position.y += P.y ? 0 : Math.abs(Math.sin(S.step * 11)) * 0.05 * Math.min(1, sp); F.scale.y = lerp(F.scale.y, shot && !P.y ? 0.86 : 1, Math.min(1, dt * 14));
    const mine = m.has === w, air = P.y > 0.05, cheer = over && m.winner === w[0], idle = m === this.idle; let l = null, r = null;
    if (mine && (m.charge || P.slam)) l = r = -2.75; else if (mine && m.phase === 'play') r = -0.7 - 0.5 * Math.abs(Math.sin(m.time * DRIBBLE)); else if (mine) l = r = -1.1; else if (air || cheer) l = r = -2.9; else if (m.has && m.has[0] === 'D' && (!m.five || Math.hypot(m[m.has].u - P.u, m[m.has].v - P.v) < 3)) l = r = -1.2; if (idle) l = r = -1.1 - Math.sin(this.t * 1.6) * 0.08;
    // which arm has the ball, and the arm and legs of each move
    const hand = P.hand > 0 ? 'r' : 'l'; if (mine && m.phase === 'play' && !m.charge && !sl && hand === 'r') { l = r; r = null; } // his own left arm is on the side the ball starts
    if (mv && mine) { l = r = mv.name === 'spin' ? -0.9 : mv.name === 'behind' ? 0.75 : mv.name === 'legs' ? -0.35 : -0.75; }
    if (sl) { const a = -P.arm; l = a; r = sl.style === 'two' ? a : -0.5; const tuck = sl.style === 'frog' ? 1.25 : sl.style === 'layup' ? 0 : 0.7; if (L.legL) L.legL.rotation.x = tuck ? tuck : -1.1; if (L.legR) L.legR.rotation.x = tuck ? tuck * (sl.style === 'frog' ? 1 : 0.4) : 0.35; }
    if (shot && (m.style === 'floater' || m.style === 'hook')) r = -0.8;
    const long = (a, on) => a?.scale.setScalar(lerp(a.scale.x, on ? 1.55 : 1, Math.min(1, dt * 14))); long(L.armL, sl); long(L.armR, sl?.style === 'two'); // frogs can stretch
    if (l !== null && L.armL) L.armL.rotation.x = l; if (r !== null && L.armR) L.armR.rotation.x = r; if (mine && (sl || m.charge)) { // his hands are on the ball all the way up
      const one = sl ? sl.style !== 'two' : m.style === 'floater' || m.style === 'hook', ball = this.at(m.ball.u, m.ball.y, m.ball.v); this.grip(F, 'armL', ball, one ? 0 : 1); if (!one) this.grip(F, 'armR', ball, -1);
    }
    const hit = this.swats(w); if (hit) this.grip(F, 'armR', hit, 0);
    if (cheer) F.position.y += Math.abs(Math.sin(this.t * 7)) * 0.3;
  }
  // the body in a dribble move: low, over to the side the ball goes, a stutter step upright and then down again
  lean(rot, p, much, keep, dt) {
    const v = p.move, k = v ? Math.min(1, v.t / v.secs) : 0, s = v ? Math.sin(k * Math.PI) : 0, to = !v ? [0, 0] : v.name === 'hesi' ? [0.24 - 0.42 * s, 0] : v.name === 'back' ? [-0.12 * s, 0] : v.name === 'inout' ? [0.2, 0.26 * Math.sin(k * Math.PI * 2) * (v.side || 1)] : v.name === 'legs' ? [0.24, 0.1 * s * (v.side || 1)] : [0.22, 0.3 * s * (v.side || 1)];
    const e = 1 - Math.exp(-dt * 13); keep.lx = lerp(keep.lx || 0, to[0], e); keep.lz = lerp(keep.lz || 0, to[1], e); rot.x += keep.lx * much; rot.z = keep.lz * much;
  }
  poseBear(w, dt, m, t) {
    const D = this.cast[w], yaw = (p) => Math.PI / 2 - p.face, over = m.phase === 'over', far = w[0] === 'D' && m.five ? LONG : 0; {
      const q = m[w], u = D.userData, v = Math.hypot(q.vu, q.vv); D.position.copy(this.at(q.u, q.y, q.v)); D.rotation.set(0, yaw(q) - (q.twist || 0), 0);
      const air = q.y > 0.05, step = air ? 0 : Math.min(1, v / 2.6), glad = over && m.winner === w[0]; u.stride = (u.stride || 0) + v * dt * 4.2; u.up = clamp((u.up || 0) + dt * (q.down > 0.35 ? -6 : 2.6), 0, 1);
      animateResident(D, t, dt, { joy: glad ? 1 : 0 }); stand(D, u.up * u.up * (3 - 2 * u.up), air ? 0.55 : step, air ? 1.2 : u.stride);
      u.model.position.y += Math.abs(Math.cos(u.stride)) * 0.03 * step; this.lean(D.rotation, q, 0.8, u, dt); u.model.rotation.set(q.fade && air ? -0.25 : q.post ? -0.14 : (q.sprint ? 0.2 : 0.1) * step, 0, Math.sin(u.stride) * 0.05 * step); D.updateMatrixWorld(true);
      // the arms: after the ball while he has it, up to block, out while he guards
      const shoots = m.has === w && (m.phase === 'check' || m.phase === 'inbound' || m.phase === 'free'), hangs = m.phase === 'scored' && this.dunked === w && q.y > 0.7;
      u.rig.arms.forEach((a, i) => {
        const s = i ? 1 : -1, e = 1 - Math.exp(-dt * 16), ball = (q.hand > 0) === !!i; // is this the hand the ball is in?
        const hit = ball && this.swats(w); if (hit) { const to = a.outer.parent.worldToLocal(hit.clone()).sub(a.outer.position); aimArm(D, i, to, clamp(to.length() / a.len, 0.9, 1.7), 1); return; }
        if (q.wind && !ball) { aimArm(D, 0, new THREE.Vector3(s * 0.35, 0.35, 1), 1, e); return; }
        if ((m.has === w && (ball || shoots)) || (hangs && ball)) { // hand on the ball, or on the rim
          const to = hangs ? this.at(far + 0.2286 * Math.cos(q.face + Math.PI), 3.07, 0.2286 * Math.sin(q.face + Math.PI)) : this.at(m.ball.u, q.wind || q.slam || shoots ? m.ball.y : Math.max(m.ball.y, 0.5), m.ball.v);
          a.outer.parent.worldToLocal(to).sub(a.outer.position); const reach = to.length() - (hangs ? 0 : BALL_R / u.scale) * 0.8; aimArm(D, i, to, clamp(reach / a.len, 0.8, 1.6), q.slam || hangs ? 1 : Math.min(1, e * 1.6)); return;
        }
        if (glad) aimArm(D, i, new THREE.Vector3(s * (0.5 + Math.sin(this.t * 9) * 0.2), 1, 0.2), 1.3, e); else if (air && !q.slam && m.has !== w && m.phase === 'play') aimArm(D, i, new THREE.Vector3(s * 0.3, 1, 0.35), 1.5, e);
        else if (m.has && m.has[0] !== w[0] && (!m.five || Math.hypot(m[m.has].u - q.u, m[m.has].v - q.v) < 3)) aimArm(D, i, new THREE.Vector3(s * 0.9, 0.35 + Math.sin(this.t * 5 + i * 2) * 0.12, 0.5), 1.1, e); else aimArm(D, i, new THREE.Vector3(s * 0.75, -0.6, 0.35 + Math.sin(u.stride + i * Math.PI) * 0.6 * step), 1, e);
      });
    }
  }
  poseBall(dt, m) {
    const b = m.ball, spot = !m.has && m.phase === 'play' && m.shot?.touched && b.y > 0.5, thrown = m.pass && !m.has && !m.pass.loose && m.pass.T > 0.75 ? m.pass : null; this.ring.visible = spot || !!thrown; // where a missed shot, or a long pass, comes down
    if (thrown) { this.ring.position.copy(this.at(thrown.u, 0.02, thrown.v)); this.ring.scale.setScalar(1.3); }
    if (spot) { const l = m.landing(); this.ring.position.copy(this.at(l.u, 0.02, l.v)); this.ring.scale.setScalar(1 + Math.min(1, l.t) * 0.9); }
    this.ball.position.copy(this.at(b.u, b.y, b.v)); this.ball.rotation.z -= (b.vu * dt) / BALL_R * 0.6; this.ball.rotation.x += (b.vv * dt) / BALL_R * 0.6;
  }

  // one of Fergs' arms reaches for the ball, until the hand is on it; `side`: 1 or -1 for that side of it, 0 for the middle
  grip(F, name, ball, side) {
    const arm = F.userData.limbs[name]; if (!arm) return; const hands = F.userData.hands ??= {};
    const H = hands[name] ??= (() => { // where the hand is on the arm: the points farthest from the shoulder
      const pts = [], v = new THREE.Vector3(), up = new THREE.Matrix4(); arm.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(arm.matrixWorld).invert();
      arm.traverse((o) => { const p = o.geometry?.attributes.position; if (p) { up.multiplyMatrices(inv, o.matrixWorld); for (let i = 0; i < p.count; i++) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(up).clone()); } });
      pts.sort((a, b) => b.length() - a.length()); const n = Math.max(1, Math.round(pts.length * 0.04)), c = new THREE.Vector3(); for (let i = 0; i < n; i++) c.addScaledVector(pts[i], 1 / n); return { dir: c.clone().normalize(), len: c.length() };
    })();
    F.updateWorldMatrix(true, true); const k = arm.parent.getWorldScale(new THREE.Vector3()).x, to = ball.clone(); if (side) to.addScaledVector(new THREE.Vector3(1, 0, 0).transformDirection(F.matrixWorld), side * BALL_R * 0.8);
    arm.parent.worldToLocal(to).sub(arm.position); const d = Math.max(0.1, to.length() - (side ? 0.3 : 0.92) * BALL_R / k); arm.quaternion.setFromUnitVectors(H.dir, to.normalize()); arm.scale.setScalar(d / H.len);
  }

  // where the player hears from
  listener() { const m = this.match; const o = m?.[this.second]; return this.kind === 'duel' ? this.at((m[this.lead].u + o.u) / 2, 0.75, (m[this.lead].v + o.v) / 2) : m ? this.at(m[this.me].u, m[this.me].y + 0.75, m[this.me].v) : this.at(9, 0.75, 0); }
  // is everybody seen through their own eyes now? Whose, with one picture on the screen: null in a replay and at home
  get split() { return this.kind === 'duel' && !this.tape.on; }
  get sees() { return this.kind && this.match && !this.tape.on ? this.me : null; }
  // i: which picture on the screen
  view(cam, dt, i = 0) {
    if (!this.match) { this.stroll(cam); return; } if (this.tape.on) { this.tape.view(cam, dt); return; }
    this.eyes.view(cam, this.split ? this.people[i] : this.me);
  }
  // just before a picture is drawn: `w` sees neither his own head nor his own name, and names nearby are smaller
  through(w, cam) {
    this.burst.face(cam);
    if (!this.kind) { for (const c in this.cast) headless(this.cast[c], false); return; }
    for (const c in this.cast) headless(this.cast[c], c === w, this.five ? TEAMS[teamOf(c)].cloth : c === 'D' ? '#0f57c4' : null);
    if (w) { // Fergs holds the ball right before his eyes to shoot: to him it is shown a little higher
      const m = this.match, high = m.has === w && m.charge > 0 && !m[w].slam && m.kin(w) === 'F', { a } = this.eyes.head(w); this.ball.position.copy(this.at(m.ball.u + (high ? Math.cos(a) * 0.25 : 0), m.ball.y + (high ? 0.3 : 0), m.ball.v + (high ? Math.sin(a) * 0.25 : 0)));
    }
    if (this.five) for (const c of IDS) { const s = this.tags[c]; s.visible = this.named.has(c) && c !== w; const k = (this.people.includes(c) ? 1.2 : 0.95) * (w ? clamp(cam.position.distanceTo(s.position) / 9, 0.22, 1) : 1); s.scale.set(1.4 * k, 0.35 * k, 1); }
  }
  lens(cam, fov) { if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } }
  // behind the home screen: slowly to and fro in front of the two of them
  stroll(cam) { const a = Math.sin(this.t * 0.13) * 0.5; this.lens(cam, clamp(44 * Math.max(1, 1.25 / cam.aspect), 44, 80)); cam.position.copy(this.at(8.5 + Math.cos(a) * 3.9, 1.25, Math.sin(a) * 3.9)); cam.lookAt(this.at(8.5, 0.95, 0)); }

  // what helps to find one's way: a dot where he looks, on which side the ball is when it is out of sight, and how to look round
  around() {
    if (!this.ui) return; const h = this.ui, m = this.match, w = this.split ? null : this.sees, on = !!w && m.phase !== 'over', a = on && m.has !== w ? this.eyes.aside(w, m.ball) : 0, cam = this.court.camera, half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    h.dot.classList.toggle('on', on && this.five && input.pointerLocked); h.ball.classList.toggle('on', Math.abs(a) > half); h.ball.classList.toggle('left', a < 0); h.grab.classList.toggle('on', on && !ui.overlayOpen && input.grabs());
  }

  // every frame: the crowd never quite stands still, and the net swings after a basket
  update(dt) {
    this.t += dt; this.joy = Math.max(0, this.joy - dt * 0.45); this.arena.cheer(this.t, Math.min(1, this.joy));
    this.swish = Math.max(0, this.swish - dt * 2.4); this.arena.nets[this.net || 0].scale.set(1 - Math.sin(this.swish * 9) * 0.12 * this.swish, 1 + Math.sin(this.swish * 12) * 0.28 * this.swish, 1 - Math.sin(this.swish * 9) * 0.12 * this.swish);
    for (const w in this.cast) { const o = this.cast[w]; if (o.userData.coats && o.visible) thinPlush(o, Math.min(...this.court.views.map((v) => v.camera.position.distanceTo(o.position)))); }
    this.burst.update(dt, this.ball.position); this.around();
  }
}

function tag(name, color) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 80; const g = c.getContext('2d'); g.font = '800 40px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,10,28,0.85)'; g.strokeText(name, 160, 40); g.fillStyle = color; g.fillText(name, 160, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function leather() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c4622a'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(80,30,8,0.25)' : 'rgba(255,190,130,0.18)'; g.fillRect((i * 67.3) % 256, (i * 31.7) % 128, 1.3, 1.3); }
  g.strokeStyle = '#1a0f0a'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); for (const x of [0, 128, 256]) { g.moveTo(x, 0); g.lineTo(x, 128); } g.stroke(); for (const x of [64, 192]) { g.beginPath(); g.ellipse(x, 64, 34, 52, 0, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
