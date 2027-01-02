// One-on-one on Coach K Court: the way it looks, sounds and is controlled. The rules and the ball are in match.js, with
// Duke Bear's play when the computer has him; versus.js has them for two players, net.js the two ends of a connection,
// replay.js the instant replay, five.js five on five, caller.js the commentator, fans.js the crowd's voices and arena/cameron.js the stadium.
import { near } from './shot.js';
import * as THREE from 'three';
import { makePlush, thinPlush, rigStanding } from './plush.js';
import { makeFergs } from './models.js';
import { input } from './input.js';
import { touch } from './touch.js';
import { audio } from './audio.js';
import { ui, COMMON_CONTROLS } from './ui.js';
import { Match, other, LEVELS, SKILLS, MARK, rated, levelOf, IDEAL, WIN, BALL_R, ARC } from './match.js';
import { Versus, METER } from './versus.js';
import { Buttons, Remote, Feed, pack } from './net.js';
import { Predictor } from './predict.js';
import { Tape } from './replay.js';
import { Five, FiveGhost, IDS, SKILL, LONG, TEAM, teamOf, unpack } from './five.js';
import { PLAYERS, ROSTER, SQUADS, TEAMS, namesFor, field as seat } from './roster.js';
import { dress, makePlayer } from './players.js';
import { substitute } from './picker.js';
import { Ghost } from './predict.js';
import { Caller } from './caller.js';
import { Eyes, headless } from './eyes.js';
import { Burst } from './burst.js';
import { Reach } from './reach.js';
import { Body } from './body.js';
import { fade, sight } from './fade.js';
import { Radar } from './radar.js';
import { Lesson } from './lessons.js';
import { clockText, kept as keptLength } from './length.js';
import { boxScore, boxHTML } from './boxscore.js';

const TALL = 1.05; // Duke Bear's height sitting down, in metres (Fergs is 0.9)
const VIEWS = [['T', 'See the game from behind your player, or through his eyes'], ['X', 'Keep looking at the ball, at the basket, or where the mouse points']];
const HOOPS_CONTROLS = [['Mouse', 'Look around'], ['W A S D', 'Move; W is the way you look'], ['Space', 'Hold to shoot, let go in the green, or use the mouse button. On the run: floater. Backing away: fadeaway'], ['Space', 'Tap: pump fake'], ['Space', 'Close to the basket: dunk. Steering to the side: layup, or a euro step round whoever is in the way; from the end line, steer under the basket for a reverse layup. In the air, steer for the side you finish on'], ['E', 'With the ball: crossover, towards the basket a spin or a hesitation, away from it a step-back, standing still between the legs. A different one straight after is a combo, and harder to follow'], ['Shift', 'From a walk, all of a sudden: a change of pace, which leaves a defender behind who is not in his stance'], ['Shift', 'Sprint, until he is out of breath.'], ['C', 'Hold with the ball: post up, and back Duke Bear down towards the basket. Then Space for a hook shot or a dunk, E to roll off him'], ['Space', 'Without the ball: jump to block or to grab a rebound. Keep it held in the air at your own basket: tip-in or putback dunk'], ['E', 'On defense: steal the ball. A miss leaves you beaten'], ['C', 'On defense, hold: a low stance, harder to get past. While a shot is up: box out'], ['Right click', 'On defense, hold (or F): hands up in the shooter\u2019s face, without jumping'], ...VIEWS, ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
const FIVE_CONTROLS = [['Mouse', 'Look around'], ['W A S D', 'Move; W is the way you look'], ['Space', 'Hold to shoot, let go in the green. Close to the basket: dunk; steering to the side: layup, euro step or, from the end line, a reverse. Without the ball: jump to block or rebound'], ['Click', 'Pass to the teammate or the place you look at. Without the ball: ask for it. After a basket or out of bounds: throw the ball in within five seconds'], ['Fouls', 'Running into somebody at a sprint, jumping into a shooter, or reaching for the ball and missing can be a foul; less so from a stance. A team has one to three to give; after that, and near the end of the game, every one gives the others two free throws. Free throws: hold Space, let go in the green'], ['1 to 5', 'Pass to that teammate: the numbers are on the little court'], ['Right click', 'With the ball (or F): call for a screen; hold A or D for the side it comes on. On defense, hold: hands up in the shooter\u2019s face'], ['Z', 'With the ball: send a teammate to the basket, the one you look at or whoever is free. On defense: switch to another man, first of all the one with the ball'], ['C', 'On defense, hold: a low stance, harder to get past. While a shot is up: box out. Your man has a red ring'], ['E', 'With the ball: crossover, spin or step-back. Without it: steal; a miss leaves you beaten'], ['U', 'Substitutions, as soon as the ball is dead: after a basket, out of bounds, at a foul or between free throws. If your own player goes to the bench, you play whoever comes on'], ['Shift', 'Sprint, until out of breath'], ...VIEWS, ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
const FIVE_DUEL = [['', '', ''], ['W A S D', '\u2191 \u2190 \u2193 \u2192', 'Move; up is the way you look. You turn to the basket or the ball by yourself'], ['Space', 'Enter', 'Hold to shoot, let go in the green; close in: dunk or layup. Without the ball: jump'], ['Click', 'Whoever has the ball passes to the teammate or the place clicked in their picture'], ['C', '.', 'Pass the way you are steering. Your team has the ball: ask for it. On defense, hold: a low stance; while a shot is up: box out'], ['F', '\u2019', 'With the ball: call for a screen, on the side you steer to. On defense, hold: hands up'], ['Z', ',', 'With the ball: send a teammate to the basket. On defense: switch to another man'], ['1 to 5', 'Whoever has the ball passes to that teammate'], ['E', 'Slash', 'Dribble move, or steal'], ['U', 'Substitutions for both teams, as soon as the ball is dead'], ['Left Shift', 'Right Shift', 'Sprint, until out of breath'], ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
// two players at one keyboard: [Fergs' keys, Duke Bear's keys, what they do]
const DUEL_CONTROLS = [['', '', ''], ['W A S D', '\u2191 \u2190 \u2193 \u2192', 'Move; up is the way you look. You turn to the basket or the ball by yourself'], ['Space', 'Enter', 'With the ball: hold to shoot, let go in the green; tap for a pump fake; close in: dunk or layup. Without it: jump'], ['E', 'Slash', 'With the ball: crossover, spin (forwards), step-back (backwards). Without it: steal'], ['C', '.', 'Hold: post up. On defense: a low stance; while a shot is up: box out'], ['F', '\u2019', 'On defense, hold: hands up in the shooter\u2019s face'], ['Left Shift', 'Right Shift', 'Sprint, until out of breath'], ['R', 'Instant replay'], ['Q', 'Stop playing'], ...COMMON_CONTROLS];
const ONLINE_CONTROLS = HOOPS_CONTROLS.map(([k, what]) => [k, what.replace('back Duke Bear down', 'back the other one down')]);
const KEYS = { F: { ahead: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', shoot: ['Space'], steal: ['KeyE'], post: 'KeyC', hands: 'KeyF', cue: 'KeyZ', sprint: 'ShiftLeft' }, D: { ahead: 'ArrowUp', back: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', shoot: ['Enter', 'NumpadEnter'], steal: ['Slash'], post: 'Period', hands: 'Quote', cue: 'Comma', sprint: 'ShiftRight' } };
const KEPT = 'fergs-hoops-level'; // the ratings chosen last time
// what was kept: ratings, or the name of a level from an older version
function kept() {
  try { const v = localStorage.getItem(KEPT); if (MARK[v]) return rated(MARK[v]); const o = JSON.parse(v), r = rated(50); if (o && !('three' in o) && 'shooting' in o) { // from before there were ten of them
    const n = Object.values(o), mean = n.reduce((a, b) => a + b, 0) / n.length; Object.assign(o, { mid: o.shooting, three: o.shooting, handling: mean, strength: o.rebounding, onball: o.defence, steal: o.stealing, block: o.blocking, stamina: mean }); }
    for (const k in r) if (o[k] >= 0 && o[k] <= 100) r[k] = Math.round(o[k]); return r; } catch { return rated(50); }
}
const ABOUT = { worst: 'He has never held a basketball before.', best: 'He does not miss, and nothing gets past him.', easy: 'A wide green zone, and Duke Bear takes it slowly.', normal: 'A fair game.', hard: 'He is faster, shoots better and goes for the ball.', allstar: 'He hardly misses. Good luck!' };
const GUARDED = { excellent: ['Excellent contest', '', 'good'], good: ['Good position', '', 'good'], late: ['Late closeout', 'Get to him sooner, hands up', ''], lane: ['Gave up the lane', 'Hold C and stay in front', 'bad'], open: ['Left him open', 'Stay on the ring in front of him', 'bad'] };
const WHY = { timing: 'Let go in the green', cover: 'Heavily guarded: get open first', near: 'A hand in your face: make some room', distance: 'Too far out', move: 'On the move: set your feet', tired: 'Out of breath: rest a little' };
// how he let go, in the same words wherever it is said. near: only just beside the green
const TIMED = (a, near) => (a === 'good' ? 'Perfect!' : a === 'away' ? 'Look at the basket to shoot' : `${near ? 'Slightly' : 'Too'} ${a}`);
const { clamp, lerp } = THREE.MathUtils;
const SHOW = { cross: 'Crossover', behind: 'Behind the back', spin: 'Spin move', back: 'Step-back', legs: 'Between the legs', hesi: 'Hesitation', inout: 'In and out' };
const NAMES = { two: 'Two-hand slam!', tomahawk: 'Tomahawk dunk!', windmill: 'Windmill dunk!', spin360: '360 dunk!', frog: 'Leapfrog dunk!', layup: 'Layup!', euro: 'Euro step!', reverse: 'Reverse layup!', floater: 'Floater!', hook: 'Hook shot!', fade: 'Fadeaway!', tip: 'Tip-in!', step: 'Step-back!' };

export class Hoops {
  constructor(court, floor) {
    this.court = court; this.arena = court.B.arena; this.floor = floor + 0.045; this.rim = this.arena.rim; this.joy = 0; this.t = 0; this.swish = 0; this.shakes = [{ x: 0, v: 0 }, { x: 0, v: 0 }]; this.tape = new Tape(this); this.eyes = new Eyes(this); this.named = new Set(); /* whose names are shown */ try { this.auto = localStorage.getItem('fergs-replays') !== 'off'; } catch { this.auto = true; }
    this.kind = null; // 'solo', 'duel' (one keyboard), 'host' or 'guest' (online); null: nobody is playing
    this.me = 'F'; this.onEnd = this.onLeave = this.onGrab = () => {}; /* onGrab: the mouse is wanted for looking round */ // told when a game is stopped, and when a player would like to stop one
    this.ratings = kept(); this.five = false; this.lead = 'F'; this.second = 'D'; /* who the first and the second player are */ this.skill = 'normal';
    this.caller = new Caller({ booth: audio.booth, muted: () => audio.muted || !audio.commentary, volume: () => audio.commentary, onTalk: (on) => audio.duck(on) }); this.chantT = 20;
    this.group = new THREE.Group(); court.scene.add(this.group);
    this.home = this.at(12.75, 0, 0); // the middle of the court
    this.bear = makePlush('dukebear', TALL); rigStanding(this.bear); this.group.add(this.bear);
    this.cast = this.pair = { F: court.fergs, D: this.bear }; this.squad = null; // who is drawn: the teams are made when five on five is first played
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 18), new THREE.MeshStandardMaterial({ map: leather(), roughness: 0.75, emissive: '#5a2408', emissiveIntensity: 0.25 })); this.ball.castShadow = true; this.group.add(this.ball);
    this.edge = new THREE.Mesh(this.ball.geometry, new THREE.MeshBasicMaterial({ color: '#ffe6c2', side: THREE.BackSide, toneMapped: false })); this.ball.add(this.edge); // a thin bright line round it, to be found against the crowd
    this.under_ = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blot(), transparent: true, depthWrite: false })); this.group.add(this.under_); // and its shadow right below
    this.soles = new THREE.InstancedMesh(this.under_.geometry, new THREE.MeshBasicMaterial({ map: this.under_.material.map, transparent: true, opacity: 0.62, depthWrite: false }), 30); this.soles.frustumCulled = false; this.soles.count = 0; this.group.add(this.soles); // the same under every foot, and a wide one under each player
    this.spot = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.31, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6dff86', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); this.spot.visible = false; this.group.add(this.spot); // where to stand to stay in front of the one with the ball
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3fe05a', transparent: true, opacity: 0.85, depthWrite: false })); this.ring.visible = false; this.group.add(this.ring);
    this.burst = new Burst(this.group); this.reach = new Reach(this.group);
    this.arc = new THREE.Mesh(new THREE.RingGeometry(ARC - 0.07, ARC + 0.07, 72, 1, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb03a', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false })); this.arc.visible = false; this.group.add(this.arc); // one on one: how far back the ball has to go
    this.arc.position.copy(this.at(0, 0.02, 0));
    this.idle = new Match(); Object.assign(this.idle.F, { u: 8.6, v: 0.75, face: 0.15 }); Object.assign(this.idle.D, { u: 8.4, v: -0.75, face: -0.1 });
    this.draw();
  }
  // Everybody in the jersey of his team, those on the court in their places. They are made when they first play
  mount() {
    const all = this.squads, out = new Set(Object.values(this.squad)); let n = 0;
    for (const t in all) for (const id of all[t]) { let o = this.dolls[id]; if (!o) { o = this.dolls[id] = makePlayer(id, t); o.visible = false; this.group.add(o); } else if (o.userData.team !== t) dress(o, id, t); o.userData.team = t; }
    for (const w of IDS) { const { id, name } = ROSTER[w], o = this.dolls[id], t = teamOf(w); if (this.squad[w] !== o) { this.squad[w] = o; if (o.userData.moves) o.userData.moves.pos = null; n++; } const key = name + t; if (this.tags[w].userData.key !== key) { this.tags[w].userData.key = key; this.tags[w].material.map = this.plates[key] ??= tag(name, TEAMS[t].ink); this.tags[w].material.needsUpdate = true; } }
    if (n) { for (const o of out) o.visible = false; if (this.cast === this.squad) for (const w in this.squad) this.squad[w].visible = true; }
  }
  // what floats over the heads of the ten on the court
  gather() {
    if (this.squad) return;
    this.squad = {}; this.dolls = {}; this.plates = {};
    this.tags = {}; for (const w of IDS) { const s = this.tags[w] = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, fog: false, toneMapped: false })); s.renderOrder = 9; s.visible = false; this.group.add(s); }
    this.keys = {}; for (const w of IDS) { const s = this.keys[w] = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge(TEAM[teamOf(w)].indexOf(w) + 1), depthTest: false, transparent: true, fog: false, toneMapped: false })); s.renderOrder = 10; s.visible = false; this.group.add(s); } // the key that passes to him
    const ring = (color, r) => { const paint = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }), o = new THREE.Group(), add = (...a) => o.add(new THREE.Mesh(new THREE.RingGeometry(...a).rotateX(-Math.PI / 2), paint)); add(r, r + 0.025, 64); for (let i = 0; i < 3; i++) add(r + 0.055, r + 0.09, 16, 1, i * Math.PI * 2 / 3, 1.1); /* three short arcs run round a thin ring */ o.visible = false; this.group.add(o); return o; };
    this.feet = [ring('#ffd23f', 0.42), ring('#ff8a3d', 0.42)]; this.goal = ring('#ffffff', 0.36); this.marks2 = [ring('#ff4a4a', 0.5), ring('#ff4a4a', 0.5)]; this.chev = [chevron(), chevron()]; for (const s of this.chev) this.group.add(s); this.wall = ring('#5ad1ff', 0.5); /* who sets a screen that was asked for */ /* whom they guard */ // the two people, and where a click would pass to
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
    if (m && this.kind) { say(this.five ? TEAMS.F.short : 'FERGS', 130, 104, 34, '#8dff9a'); say(this.five ? TEAMS.D.short : 'DUKE BEAR', 375, 104, 34, '#8fb8ff'); say(m.score.F, 130, 200, 130, '#ffd76a'); say(m.score.D, 375, 200, 130, '#ffd76a'); if (!note) { say(this.time, W / 2, 158, 40, '#ff9a20', 'monospace'); say(this.left, W / 2, 214, 54, '#ff4030', 'monospace'); } say(note || (m.left != null ? (m.extra ? 'OVERTIME' : `${Math.round(m.secs / 60) || ''} MINUTES`.trim()) : `FIRST TO ${m.goal ?? WIN}`), W / 2, H - 31, 34); } else { say('MERRY', W / 2, 130, 76, '#ff5a5a', 'Georgia, serif'); say('CHRISTMAS', W / 2, 222, 76, '#7dff9a', 'Georgia, serif'); say('LET\u2019S GO DUKE!', W / 2, H - 31, 38); }
    board.needsUpdate = true;
  }
  // the clocks over the baskets and on the board: how long they have played, and the shot clock; between games the time of day
  clocks() {
    const m = this.match, on = !!this.kind && !!m, s = Math.floor(on ? m.time : 0), due = on && m.left != null, d = new Date(), time = due ? clockText(m.left) : on ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`, left = on ? this.shotClock() : ''; if (time === this.time && left === this.left) return; this.time = time; this.left = left;
    const { canvas: c, face } = this.arena.clock, g = c.getContext('2d'); g.fillStyle = '#050505'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 52px monospace'; g.fillStyle = '#ff9a20'; g.fillText(time, c.width / 2, 36); g.font = '800 88px monospace'; g.fillStyle = '#ff3020'; g.fillText(left, c.width / 2, 108); face.needsUpdate = true;
    if (on && !this.tape.on) this.draw();
  }
  shotClock() { const m = this.match; return `${m.phase === 'free' ? (m.has ? Math.max(0, Math.ceil(m.free?.t ?? 0)) : '') : m.inb ? Math.max(0, Math.ceil(m.inb.t)) : m.phase === 'play' && m.has ? Math.max(0, Math.ceil(m.clock)) : ''}`; }
  hud() {
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'hoops'; this.el.innerHTML = '<div class="score"><span class="f">Fergs</span><b></b><i></i><time></time><b></b><span class="d">Duke Bear</span><em><u></u></em><em class="his"><u></u></em></div><div class="say"></div><div class="blocked"><b class="big">Blocked!</b><span></span></div><div class="meter"><i></i><u></u><s></s></div><div class="look"></div><div class="card"></div><div class="card second"></div><div class="turn"></div><div class="man"></div><div class="box"></div><div class="lesson"></div><div class="hint"><kbd>R</kbd> Instant replay</div><button type="button" class="subs"></button><div class="dot"></div><div class="ball">Ball</div><div class="grab">Click to look around with the mouse</div><div class="tape"><i></i><span>Replay</span><small></small></div>'; document.getElementById('hud').append(this.el); const q = (s) => this.el.querySelector(s); this.ui = { n: this.el.querySelectorAll('b'), clock: q('i'), game: q('time'), say: q('.say'), meter: q('.meter'), ok: q('.meter u'), by: q('.meter i'), breath: q('em'), his: q('.his'), pin: q('s'), hint: q('.hint'), subs: q('.subs'), skip: q('.tape small'), what: q('.tape span'), man: q('.man'), box: q('.box'), lesson: q('.lesson'), blocked: q('.blocked'), dot: q('.dot'), ball: q('.ball'), grab: q('.grab'), look: q('.look'), cards: this.el.querySelectorAll('.card'), turn: q('.turn'), of: { F: q('.f'), D: q('.d') }, radar: new Radar(this.el) }; this.ui.subs.onclick = (e) => { e.stopPropagation(); e.currentTarget.blur(); this.calls = !this.calls; }; }
    return this.ui;
  }
  tell(text, secs = 1.3, good = null) { const h = this.hud(); h.say.textContent = text; h.say.className = `say on ${good === null ? '' : good ? 'good' : 'bad'}`; h.say.style.animation = 'none'; void h.say.offsetWidth; h.say.style.animation = ''; this.sayT = secs; }
  // what became of a shot is no secret: how it was let go, and how good a shot it was (shot.js)
  card(w, s) {
    if (this.kind === 'duel' ? !this.people.includes(w) : w !== this.me) return; const i = this.kind === 'duel' && w === this.second ? 1 : 0, c = this.hud().cards[i];
    const cap = s.timing[0].toUpperCase() + s.timing.slice(1); c.innerHTML = `<b>${s.odds}<small>%</small></b><p><strong>${cap}</strong><span>${s.cover < 8 ? 'Open' : `${s.cover}% contested`}</span></p><p class="more"><span>${s.feet} ft ${s.name.toLowerCase()}</span>${s.breath < 60 ? `<span>${s.breath}% stamina</span>` : ''}</p>${s.why ? `<em>${WHY[s.why]}</em>` : ''}`;
    c.className = `card${i ? ' second' : ''} on ${s.odds >= (/three/i.test(s.name) ? 45 : 55) ? 'good' : s.odds < 30 ? 'bad' : ''}`; (this.cardT ??= [0, 0])[i] = 2.8;
  }
  // and how well he guarded somebody else's
  guards(w, by, kind, cover) {
    if (this.kind === 'duel' ? !this.people.includes(w) : w !== this.me) return; const i = this.kind === 'duel' && w === this.second ? 1 : 0, c = this.hud().cards[i], [title, tip, good] = GUARDED[kind];
    c.innerHTML = `<b>${cover}<small>%</small></b><p><strong>${title}</strong></p><p class="more"><span>contested, on ${this.names[by]}</span></p>${tip ? `<em>${tip}</em>` : ''}`; c.className = `card${i ? ' second' : ''} guard on ${good}`; (this.cardT ??= [0, 0])[i] = 2.6;
  }
  // soft: what is said about his defence may stay a little longer than the ball is in the air
  uncard(soft = false) { (this.ui?.cards || []).forEach((c, i) => { if (soft && c.classList.contains('guard')) return; (this.cardT ??= [0, 0])[i] = 0; c.classList.remove('on'); }); }
  scores() { const h = this.hud(), s = this.match.score; h.n[0].textContent = s.F; h.n[1].textContent = s.D; this.draw(); }

  // ---------------------------------------------------------------- playing
  // `link`: the connection of an online game (net.js); `picks`: whose places the players take in five on five, `squads`: the ten of each team
  start(kind, link = null, five = false, picks = ['F', 'D'], lesson = 0, squads = SQUADS) {
    this.squads = squads; this.calls = false; if (five) seat(squads);
    this.lesson = lesson ? new Lesson(this, lesson) : null; this.hud().lesson.classList.toggle('on', !!lesson); this.kind = kind; this.five = five; this.lead = five ? picks[0] : 'F'; this.second = five ? picks[1] ?? (picks[0][0] === 'F' ? 'D' : 'F') + picks[0].slice(1) /* alone: whoever plays his position over there */ : 'D'; if (five) { this.gather(); this.mount(); } this.field(five); this.dunked = null; this.link = link; this.me = kind === 'guest' ? this.second : this.lead; this.away = this.held = this.taped = false; this.game = 0; this.clock = this.next = 0; this.sent = [];
    this.first = Math.random() < 0.5 ? 'F' : 'D'; this.remote = new Remote(); this.buttons = link && new Buttons(link); this.feed = new Feed(five ? 0.045 : 0.03); this.predict = new Predictor(five ? FiveGhost : Ghost, this.second); this.live = false;
    ui.setControls(five ? (kind === 'duel' ? FIVE_DUEL : FIVE_CONTROLS) : kind === 'solo' ? HOOPS_CONTROLS : kind === 'duel' ? DUEL_CONTROLS : ONLINE_CONTROLS); audio.click(); this.hud(); this.el.classList.add('on');
    for (const [w, q] of [['F', '.f'], ['D', '.d']]) this.el.querySelector(q).innerHTML = `<span class="long">${five ? TEAMS[w].name : this.names[w] + (this.own && w === this.me ? ' (you)' : '')}</span><span class="short">${five ? TEAMS[w].short : w === 'F' ? 'FERGS' : 'DUKE'}</span><small class="fouls"></small>`;
    this.ui.fouls = { F: this.el.querySelector('.f .fouls'), D: this.el.querySelector('.d .fouls') }; this.el.classList.toggle('split', kind === 'duel'); this.court.split(kind === 'duel'); audio.fans.prepare(); this.again(); if ((kind === 'solo' && !lesson) || (this.pal && kind !== 'guest')) this.ask(); if (kind === 'guest') this.game = 0; // the host's first message begins it
  }
  // what the other end of the connection says
  message(m) {
    if (m.t === 'away') { this.away = !!m.on; this.remote.now.shoot = false; if (this.away) this.tell('The other player paused the game', 1e9); else this.sayT = 0.01; }
    else if (m.t === 'i' && this.kind === 'host') this.remote.push(m);
    else if (m.t === 'subs' && this.kind === 'host' && this.five) this.match.asks(teamOf(this.second), m.squad);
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
    if (this.five) { this.match = new Five(Math.random, { first: this.first, people: this.people, skill: { [other(teamOf(this.lead))]: this.lesson ? 'easy' : this.chooses ? this.skill : 'normal' }, squads: this.squads }); if (this.lesson) this.match.coach = () => {}; this.calls = false; this.mount(); this.game++; }
    else if (this.two) { this.match = new Versus(); this.match.reset(this.first); this.game++; } else this.match = new Match(this.lesson ? 'easy' : this.ratings);
    if (!this.lesson && this.kind !== 'guest') this.match.lasts(keptLength(this.five)); const w = this.first; this.first = other(w); // the other one begins the next game
    this.done = this.shown = false; this.hud().box.classList.remove('on'); this.el.classList.remove('boxed'); this.eyes.clear(); this.burst.stop(); this.reach.stop(); for (const c of this.hud().cards) c.classList.remove('on'); this.guarded = {}; this.hud().blocked.className = 'blocked'; this.note = undefined; this.wait = this.want = this.rerun = 0; this.tape.clear(); this.scores();
    if (this.kind !== 'guest') this.opening(w);
  }
  aimText() { const m = this.match; return m.left == null ? `first to ${m.goal}` : `${Math.round(m.secs / 60)} minutes`; }
  opening(w) { if (this.lesson) { this.caller.hush(); this.chantT = 1e9; this.lesson.begin(); return; } this.caller.begin(this.match, this.kind === 'duel' ? this.people : [this.me]); this.chantT = 12; this.tell(this.five ? `${TEAMS[teamOf(w)].name}\u2019s ball, ${this.aimText()}!` : this.two ? `${this.own && w === this.me ? 'Your' : `${this.names[w]}\u2019${w === 'F' ? '' : 's'}`} ball, ${this.aimText()}!` : `${this.match.level.name}. Your ball, ${this.aimText()}!`, 2.2); }
  stop() {
    if (!this.kind) return; this.ui.box.classList.remove('on'); this.el.classList.remove('boxed'); this.lesson = null; this.ui.lesson.classList.remove('on');
    this.caller.hush(); audio.fans.stop(); this.tape.clear(); this.note = undefined; this.el.classList.remove('on'); this.kind = this.match = this.link = null; this.me = this.lead = 'F'; this.second = 'D'; this.five = false; this.dunked = null; this.court.split(false); this.field(false);
    const F = this.court.fergs; F.scale.set(1, 1, 1); for (const a of ['armL', 'armR', 'legL', 'legR']) { const o = F.userData.limbs[a]; o?.rotation.set(0, 0, 0); o?.scale.setScalar(1); }
    this.draw(); this.onEnd();
  }

  // the buttons of whoever sits here. W is ahead, the way he looks
  mine() { const k = input, five = this.five; return { ...this.eyes.steer(this.me, k.ahead, k.right), shoot: k.down('Space') || (!five && k.firing), steal: k.justPressed('KeyE'), post: k.down('KeyC') || (five && k.justPressed('KeyC')) /* a pass may be a quick tap */, hands: k.raising || k.down('KeyF') || k.justPressed('KeyF'), pass: five ? this.numbered(this.me) || this.pointed(this.me) : null, sprint: k.down('ShiftLeft') || k.down('ShiftRight'), cue: five && k.justPressed('KeyZ') ? { to: this.aimed?.to ?? null } : null }; }
  // the pass that a number asks for
  numbered(w) { const i = [1, 2, 3, 4, 5].findIndex((n) => input.justPressed(`Digit${n}`) || input.justPressed(`Numpad${n}`)), to = i < 0 || this.tape.on ? null : TEAM[teamOf(w)][i]; return to && to !== w ? { to, u: this.match[to].u, v: this.match[to].v } : null; }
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
    const k = input, K = KEYS[w], on = (c) => k.down(c); return { ...this.eyes.steer(w === 'F' ? this.lead : this.second, on(K.ahead) - on(K.back), on(K.right) - on(K.left)), shoot: K.shoot.some(on), steal: K.steal.some((c) => k.justPressed(c)), post: on(K.post) || (this.five && k.justPressed(K.post)), hands: on(K.hands) || k.justPressed(K.hands), pass: null, sprint: on(K.sprint), cue: this.five && k.justPressed(K.cue) ? { to: this.match.has === (w === 'F' ? this.lead : this.second) ? this.aimed?.to ?? null : null } : null };
  }
  // one frame
  play(dt) {
    if (!this.kind) { this.pose(dt, this.idle); return; }
    if (input.justPressed('KeyT')) this.tell(this.eyes.turnView() ? 'Seen from behind' : 'Through your own eyes', 1);
    if (input.justPressed('KeyX')) this.tell({ ball: 'Looking at the ball', rim: 'Looking at the basket', null: touch.on || this.kind === 'duel' ? 'Looking by yourself' : 'Looking with the mouse' }[this.eyes.nextTrack()], 1);
    (this.cardT ??= [0, 0]).forEach((t, i) => { if (t > 0 && (this.cardT[i] -= dt) <= 0) this.ui.cards[i].classList.remove('on'); });
    if (!this.tape.on) this.eyes.update(dt, this.kind === 'duel' ? this.people : [this.me], this.kind !== 'duel');
    if (this.kind === 'guest') this.follow(dt); else this.step(dt);
    this.bench(); if (!this.kind) return;
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.ui.say.classList.remove('on');
    if (this.kind === 'host') this.report(dt);
    if (this.kind) this.atmosphere(dt);
  }
  // how loud the crowd is, its chants, and the commentator's moments of quiet
  atmosphere(dt) {
    const m = this.match, f = audio.fans; if (this.away) { this.caller.hush(); f.feel(0, dt); return; } if (this.tape.on || !m) { if (m) this.caller.tick(dt, m, true); f.feel(0.4, dt); return; }
    if (!this.lesson) this.caller.tick(dt, m); f.start(); const goal = m.goal ?? WIN, near = m.left != null ? (m.left < 30 && Math.abs(m.score.F - m.score.D) < 5 ? 0.3 : 0) : Math.max(m.score.F, m.score.D) >= goal - 3 ? 0.25 : 0, up = m.shot && !m.has && m.phase === 'play' ? 0.75 : 0, late = m.phase === 'play' && m.has && m.clock < 5 ? 0.35 : 0;
    f.feel(clamp(Math.max(this.joy, up, late) + near, 0, 1), dt);
    if (m.phase === 'play' && (this.chantT -= dt) <= 0) { this.chantT = 16 + Math.random() * 14; f.chant(m.has && teamOf(m.has) === 'F' ? 'defense' : 'letsgo', this.t); } // it is Duke's house
  }
  // Substitutions: asked for at any time, and on the board as soon as the ball is dead and nothing is shown again
  bench() {
    const m = this.match, on = this.five && !!m && !this.lesson && m.phase !== 'over', e = this.ui.subs; if (!on) { e.classList.remove('on'); return; } if (input.justPressed('KeyU') && !this.tape.on) this.calls = !this.calls;
    const now = m.still, show = (now || this.calls) && !this.tape.on, text = `${touch.on ? '' : '<kbd>U</kbd> '}${this.calls && !now ? 'Substitution at the next dead ball' : 'Substitutions'}`; e.classList.toggle('on', show); e.classList.toggle('called', this.calls); if (e.dataset.text !== text) e.innerHTML = e.dataset.text = text;
    if (!this.calls || !now || this.tape.on || this.rerun || this.away || ui.overlayOpen) return; this.calls = false;
    const mine = this.kind === 'duel' ? this.people : [this.me], teams = [...new Set(mine.map(teamOf))], squads = Object.fromEntries(teams.map((t) => [t, m.want?.[t] || m.squads[t]])), people = Object.fromEntries(this.people.map((w, i) => [w, this.kind === 'solo' || w === this.me && this.online ? 'You' : this.online ? 'Friend' : `P${i + 1}`])); if (document.pointerLockElement) document.exitPointerLock();
    substitute({ teams, squads, people, now: true, stat: (id) => { const P = this.caller.story.p[id]; return `${P?.pts || 0} pts${P?.reb ? ` \u00b7 ${P.reb} reb` : ''}${P?.foul ? ` \u00b7 ${P.foul} PF` : ''}`; }, done: (out) => { for (const t in out) if (this.kind === 'guest') this.link.send({ t: 'subs', squad: out[t] }); else m.asks(t, out[t]); this.onGrab(); } });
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
    if ((k.justPressed('KeyR') || far?.replay) && !this.lesson) this.want = this.t + 3; if (this.lesson && k.justPressed('Enter')) { this.lesson.next(); if (!this.lesson) return; }
    if (this.rerun && this.t >= this.rerun) { this.rerun = 0; if (m.phase !== 'over' && this.tape.start()) return; } // a basket worth seeing again
    const still = m.phase !== 'play' || (m.has && !m.charge && (this.five ? this.people : ['F', 'D']).every((w) => !m[w].slam && !m[w].move && !m[w].y) && (this.five || !m.D.wind));
    if (this.want > this.t && still) { this.want = 0; if (this.tape.start()) return; }
    this.hint();
    if (this.wait > 0) { if ((this.wait -= dt) <= 0) this.tell('Go!', 0.7, true); this.pose(0); return; } // back from a replay
    const inp = this.kind === 'duel' ? { [this.lead]: this.half('F'), [this.second]: this.half('D') } : this.kind === 'host' ? { [this.lead]: this.mine(), [this.second]: far } : this.five ? { [this.lead]: this.mine() } : this.mine(), shoot = this.two ? inp[this.lead].shoot || inp[this.second]?.shoot : inp.shoot;
    if (this.five && this.kind === 'duel' && this.people.includes(m.has)) inp[m.has].pass = this.numbered(m.has) || this.pointed(m.has); // one mouse for two: it is for whoever has the ball
    if (m.phase === 'over') {
      if (!this.shown) { this.shown = true; if (this.tape.start()) return; } // the winning basket once more
      if (this.done && this.chooses && k.justPressed('KeyE')) { this.ask(); return; }
      if (!this.done) { this.done = true; this.finish(); }
      if (!shoot) this.free = true; if (shoot && this.free && this.overT <= this.t) { this.free = false; this.again(); return; }
    }
    this.live = true; const calm = (i) => ({ ...i, steal: false, pass: null, cue: null }), rest = this.two ? Object.fromEntries(Object.entries(inp).map(([w, i]) => [w, calm(i)])) : calm(inp);
    for (let n = Math.max(1, Math.ceil(dt / 0.018)), i = 0; i < n; i++) m.update(dt / n, i ? rest : inp);
    this.switches(); this.lesson?.tick(dt); if (!this.kind) return;
    if (this.kind === 'host') this.sent.push(...m.events.map((e) => [...e]));
    this.happened(dt); this.pose(dt); this.meter();
  }
  hint() { const m = this.match; if (this.lesson) return; this.ui.hint.classList.toggle('on', !touch.on && (m.phase === 'scored' || m.phase === 'check') && this.tape.has); }
  happened(dt) { const m = this.match; this.tape.record(dt, m); for (const e of m.events) this.hear(e); m.events.length = 0; }
  // on a touch screen posting up and sprinting are switches: off again once he is out of the post, or out of breath
  switches() {
    if (!touch.on) return; if (this.five) { if (this.match[this.me].winded) input.keys.delete('ShiftLeft'); return; } const m = this.match, p = m[this.me], k = input;
    if (m.has === this.me && !p.post && m.phase !== 'check' && !m.clear) k.keys.delete('KeyC');
    if ((this.two ? p.winded : m.winded) || m.phase !== 'play' || (m.has === this.me && m.charge) || p.slam || p.post || p.stance) k.keys.delete('ShiftLeft');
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
    if (at.game !== this.game) { this.again(); this.predict.reset(); this.game = at.game; Object.assign(this.match, at.match); if (this.five) { seat(at.match.squads); this.mount(); } this.scores(); this.opening(at.match.has); return; }
    if (this.five && !this.tape.on && m.squads) { seat(m.squads); this.mount(); }
    if (this.tape.on || at.tape || this.away) this.predict.reset(); else this.predict.apply(dt, m, this.feed.last);
    if (!this.tape.on) { m.events = events; if (!at.tape) this.happened(dt); else { for (const e of events) this.hear(e); m.events = []; } }
    if (at.tape && !this.taped) { this.taped = true; this.tape.start(); } else if (!at.tape) { this.taped = false; if (this.tape.on) this.tape.stop(); }
    if (this.tape.on) { if (!this.tape.play(dt)) this.tape.stop(); return; }
    if (at.done && !this.done) { this.done = true; this.finish(); }
    this.switches(); this.hint(); this.pose(dt); this.meter();
  }
  // the sounds of a replay; true if `what` is one of the ball's own
  noise([what, a, points, dunk, style]) {
    const at = this.ball.getWorldPosition(new THREE.Vector3());
    if (what === 'block') { this.burst.fire(this.group.worldToLocal(at.clone()), teamOf(a) === 'F' ? '#46f06a' : '#4f9bff'); audio.knock(1); audio.swing(); audio.land('wood', 0.8); }
    if (what === 'reach') audio.reach();
    if (what === 'foul') { // where they touched: at his hand, or between the two
      const m = this.posed || this.match, by = m[a], on = m[points], tip = by.swipe && this.cast[a]?.userData.moves?.tip; this.reach.foul(a); this.burst.fire(tip ? tip.clone() : this.at((by.u + on.u) / 2, Math.max(by.y, on.y) + 0.8, (by.v + on.v) / 2), '#ff3b30', false); audio.slap();
    }
    if (what === 'bounce') audio.dribble(at, clamp(a / 5, 0.15, 1)); else if (what === 'dribble') audio.dribble(at, 0.5); else if (what === 'rim') { audio.rim(at, clamp(a / 5, 0.1, 1)); this.shakes[at.x > this.rim.x + LONG / 2 ? 1 : 0].v += clamp(a / 5, 0.1, 1) * 1.6; } else if (what === 'board') audio.backboard(at, clamp(a / 5, 0.1, 1));
    else if (what === 'score') { this.dunked = dunk ? a : null; this.style = style; audio.swish(at); this.shakes[at.x > this.rim.x + LONG / 2 ? 1 : 0].v += dunk ? 5 : 0.5; if (dunk) audio.rim(at, 1); audio.crowd(this.home, a[0] === 'F' ? 1 : 0.75); this.swish = 1; this.net = a[0] === 'F' ? 0 : 1; this.joy = 1; if (dunk || points === 3) this.wave = 1; /* a wave runs through the stands */ } else return false;
    return true;
  }
  hear(e) {
    if (this.lesson) this.lesson.hear(e); else this.caller.event(e, this.match); if (e[0] === 'score' && this.auto && !this.lesson && this.kind !== 'guest' && this.caller.basket?.worth >= 4 && e[4] !== 'free' && !this.caller.basket.over) this.rerun = this.t + 1.2; if (e[0] === 'foul' && this.auto && !this.lesson && this.kind !== 'guest') this.rerun = this.t + 0.9; this.react(e); if (['inbound', 'takes', 'foul', 'free', 'steal', 'clear', 'cleared', 'catch'].includes(e[0])) this.uncard(e[0] === 'catch' || e[0] === 'takes'); /* the next thing is what matters now */ if (this.told(e)) return; if (this.five) { this.hearFive(e); return; }
    if (this.two) { this.hearTwo(e); return; }
    const [what, a, b, dunk, style] = e;
    if (this.noise(e) && what !== 'score') return;
    if (what === 'release') this.tell(TIMED(a, e[3]), a === 'away' ? 1.6 : 0.8, a === 'good'); else if (what === 'jump' || what === 'leap') { if (a === 'F') audio.jump(); } else if (what === 'land') audio.land('wood', a === 'D' ? 0.7 : 0.4);
    else if (what === 'move') { this.tell(`${SHOW[a]}${e[3] > 1 ? ` \u00d7${e[3]}` : ''}`, 0.7); audio.swing(); } else if (what === 'post') { if (a === 'F') this.tell('Posting up', 0.7); } else if (what === 'dodge') audio.swing(); else if (what === 'fake') this.tell('Pump fake', 0.6); else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, true); audio.land('wood', 1); audio.crowd(this.home, 0.6); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') this.blocked(a, a === 'F', a === 'F'); else if (what === 'steal') { audio.knock(0.8); if (a === 'F') { this.tell(`Steal!${this.match.clear ? '\nTake it back past the arc' : ''}`, 1.4, true); this.joy = 0.7; } }
    else if (what === 'catch') { const m = this.match; audio.knock(0.6); if (a === 'F') this.tell(`Your rebound!${this.boxed(a)}${m.clear ? '\nTake it back past the arc' : ''}`, m.clear ? 1.8 : 1, true); } else if (what === 'clear') this.tell('Take it back past the arc first', 1.2, false); else if (what === 'cleared') { if (a === 'F') this.tell('Go!', 0.7, true); } else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, a === 'D'); }
    else if (what === 'score') { this.scores(); this.tell(a === 'F' && NAMES[style] ? `${NAMES[style]}${b === 3 ? ' Three points!' : ''}` : dunk ? 'Duke Bear dunks!' : b === 3 ? (a === 'F' ? 'Three!' : 'Duke Bear hits a three') : a === 'F' ? 'Two points!' : style === 'hook' ? 'Duke Bear hits a hook shot' : style === 'fade' ? 'Duke Bear hits a fadeaway' : 'Duke Bear scores', 1.5, a === 'F'); }
  }
  // what is told in the same words in every kind of game
  told([what, a, b, s, much]) {
    if (what === 'time') { audio.buzzer(); return true; }
    if (what === 'sub') { // a: whose place, b: who comes on, s: for whom. What was filmed shows the others
      if (this.kind !== 'guest') this.mount(); this.tape.clear(); if (this.subT !== this.t) { this.subT = this.t; this.subs = []; audio.buzzer(0.14); } const you = this.own && a === this.me; this.subs.push(`${PLAYERS[b].name} for ${PLAYERS[s].name}${you ? ' (you)' : ''}`); this.tell(this.subs.length > 3 ? `${this.subs.length} substitutions` : this.subs.join('\n'), 2.2); return true;
    }
    if (what === 'stays') { this.tell(`${this.names[a]} has to take the free throws first`, 1.6); return true; }
    if (what === 'overtime') { this.tell(`Overtime!\n${clockText(this.match.left)} more, ${this.five ? TEAMS[a].name : this.names[a]} has the ball`, 2.2, true); this.joy = 1; return true; }
    const my = this.kind === 'solo' || this.online ? a === this.me : null, sits = this.kind === 'duel' ? this.people.includes(a) : a === this.me, name = (w) => (w === this.me && this.kind !== 'duel' ? 'you' : this.names[w]);
    if (what === 'shot') { this.card(a, b); return true; }
    if (what === 'contest') { this.guards(a, b, s, much); return true; }
    if (what === 'shook') { if (this.kind === 'duel' || a === this.me) this.tell(this.kind === 'duel' ? `${this.names[b]} is off balance!` : 'He bit! Go!', 0.7, true); return true; }
    if (what === 'ready') { this.ready = { w: a, t: this.t + 2.6 }; audio.knock(0.4); if (this.kind === 'duel' ? this.people.includes(b) : b === this.me) this.tell(`Screen is set: go ${s > 0 ? 'right' : 'left'}`, 1.4, true); return true; }
    if (what === 'blowby') { audio.swing(); if (sits) this.tell(this.kind === 'duel' ? `${this.names[a]} gets past!` : 'Past him!', 0.8, true); else if (b === this.me && this.kind !== 'duel') this.tell('Beaten! Get back in front', 0.9, false); return true; }
    if (what === 'box') { if (sits) this.tell('Boxing out', 0.7, true); return true; }
    if (what === 'tipped') { audio.knock(0.7); this.tell('Knocked loose!', 0.9); return true; }
    if (what === 'putback') { this.tell(sits && my ? 'Putback!' : `${this.names[a]}: putback!`, 1, my); return true; }
    if (what === 'screen') { if (this.kind === 'duel' ? this.people.includes(b) : b === this.me || a === this.me) this.tell(`${this.names[a]} screens on ${this.kind !== 'duel' && b === this.me ? 'your' : 'the'} ${s > 0 ? 'right' : 'left'}`, 1.3); return true; }
    if (what === 'cut') { audio.swing(); if (this.kind === 'duel' || b === this.me || a === this.me) this.tell(`${this.names[a]} cuts to the basket`, 1.1); return true; }
    if (what === 'switch') { if (sits) this.tell(`${this.kind === 'duel' ? `${this.names[a]} takes` : 'Switch! You have'} ${this.names[b]}`, 1.1); return true; }
    if (what === 'pace') { audio.swing(); if (sits) this.tell('Change of pace', 0.7, true); return true; }
    return false;
  }
  // a blocked shot, in big letters. good: for whoever sits here; null when that depends on whom one asks
  blocked(w, my, good) {
    this.uncard(); const b = this.hud().blocked; b.lastElementChild.textContent = `by ${my ? 'you' : this.names[w]}`; b.className = 'blocked'; void b.offsetWidth; b.className = `blocked on ${good === null ? '' : good ? 'good' : 'bad'}`; this.joy = 0.9; this.sayT = 0.01; // instead of what was said about the shot
  }
  boxed(w) { const m = this.match; return m.time - (m[w].boxed ?? -9) < 1.6 ? '\nGreat box-out' : ''; }
  // the crowd's voice in what happens
  react([what, a, b, dunk]) {
    const f = audio.fans; if (what === 'score') f.play('cheer', dunk ? 1 : b === 3 ? 0.9 : 0.6); else if (what === 'block') f.play('ooh', 1); else if (what === 'ankles') f.play('ooh', 0.9, 1.1); else if (what === 'steal') f.play('cheer', 0.45, 1.1);
    else if (what === 'over') f.play('cheer', 1.1, 0.95); else if (what === 'catch' && !b && Math.random() < 0.55) f.play('aww', 0.55); else if (what === 'clock') f.play('aww', 0.8);
  }
  hearFive(e) {
    const [what, a, b, dunk, style, bonus] = e; if (this.noise(e) && what !== 'score') return;
    const who = what === 'release' || what === 'move' ? b : a, person = this.match.people.includes(who), my = this.own && who === this.me, good = this.own ? teamOf(who || 'F') === teamOf(this.me) : true, says = (own, others) => (my ? own : `${this.names[who]} ${others}`);
    if (what === 'release') { if (!person || (this.own && !my)) return; this.tell(TIMED(a, e[3]), a === 'away' ? 1.6 : 0.8, a === 'good'); }
    else if (what === 'jump' || (what === 'leap' && person)) audio.jump(); else if (what === 'land') audio.land('wood', 0.35 + 0.004 * ROSTER[a].skills.strength);
    else if (what === 'move') { audio.swing(); if (person) this.tell(`${SHOW[a]}${e[3] > 1 ? ` \u00d7${e[3]}` : ''}`, 0.7); } else if (what === 'fake') { if (person) this.tell('Pump fake', 0.6); } else if (what === 'pass') { audio.swing(); if (person && this.ui?.say.textContent.includes('throw it in')) this.sayT = 0.01; } else if (what === 'caught') audio.knock(0.35); else if (what === 'astray') audio.knock(0.25);
    else if (what === 'bump') audio.knock(0.6);
    else if (what === 'crash') { audio.land('wood', 1); audio.knock(0.9); this.joy = Math.max(this.joy, 0.5); }
    else if (what === 'foul') { // a: by whom, b: on whom
      audio.whistle(); const by = this.names[a], me = this.own && a === this.me, kind = { charge: 'Offensive foul', block: 'Blocking foul', reach: 'Reach-in foul', push: 'Foul', shooting: 'Shooting foul' }[dunk]; const ours = this.own ? teamOf(b) === teamOf(this.me) : null;
      this.tell(`${kind} on ${me ? 'you' : by}!${style ? `\n${this.own && b === this.me ? 'You shoot' : `${this.names[b]} shoots`} ${style === 1 ? 'one free throw' : `${style} free throws`}` : ''}${bonus && style && dunk !== 'shooting' ? ' (bonus)' : ''}`, 2.4, ours);
    } else if (what === 'free') { if (person || !this.own) this.tell(says(`Free throw ${dunk - b + 1} of ${dunk}\nHold ${this.kind === 'duel' && a === this.second ? 'Enter' : touch.on ? 'Shoot' : 'Space'}, let go in the green`, `at the line, ${dunk - b + 1} of ${dunk}`), 2.2); }
    else if (what === 'takes') { if (person) this.tell(says('You take it out', 'takes it out'), 1.4); } else if (what === 'inbound') { if (person) this.tell(says(`${touch.on ? 'Tap' : 'Click'} a teammate to throw it in`, 'throws it in'), 3); else if (this.own && teamOf(a) === teamOf(this.me)) this.tell('Get open!', 1); }
    else if (what === 'slow') { audio.buzzer(); this.tell('Five seconds!', 1.3, this.own ? !good : null); }
    else if (what === 'loose') { audio.knock(0.6); if (person) this.tell(says('You got it!', 'has the loose ball'), 1, good); }
    else if (what === 'call') { if (my || !this.own) this.tell(says('You call for the ball', 'calls for the ball'), 0.7); }
    else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, good); audio.land('wood', 1); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') this.blocked(a, my, this.own ? good : null); else if (what === 'steal') { audio.knock(0.8); this.joy = 0.7; this.tell(says('Steal!', 'steals it!'), 1.2, good); }
    else if (what === 'catch') { audio.knock(0.6); if (person) this.tell(says('Your rebound!', 'has the rebound') + this.boxed(a), 1, good); } else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, this.own ? !good : null); }
    else if (what === 'score') { this.scores(); this.tell(`${my ? '' : `${this.names[a]}: `}${NAMES[style] || (dunk ? 'Dunk!' : b === 1 ? 'Free throw!' : b === 3 ? 'Three!' : 'Two points!')}`, 1.5, good); }
  }
  // the same with a player on either side: online it is told as this player sees it, else by name
  hearTwo(e) {
    const [what, a, b, dunk, style] = e; if (this.noise(e) && what !== 'score') return;
    const who = what === 'score' ? a : what === 'release' || what === 'move' ? b : a, my = this.online && who === this.me, good = this.online ? my : true, says = (own, others) => (my ? own : `${this.names[who]} ${others}`), back = this.match.clear ? '\nTake it back past the arc' : '';
    if (what === 'release') { if (this.online && !my) return; this.tell(TIMED(a, e[3]), a === 'away' ? 1.6 : 0.8, a === 'good'); }
    else if (what === 'jump' || what === 'leap') audio.jump(); else if (what === 'land') audio.land('wood', a === 'D' ? 0.7 : 0.4);
    else if (what === 'move') { this.tell(`${SHOW[a]}${e[3] > 1 ? ` \u00d7${e[3]}` : ''}`, 0.7); audio.swing(); } else if (what === 'post') { if (!this.online || my) this.tell('Posting up', 0.7); } else if (what === 'fake') this.tell('Pump fake', 0.6);
    else if (what === 'ankles') { this.tell('Ankle breaker!', 1.2, good); audio.land('wood', 1); audio.crowd(this.home, 0.6); this.joy = Math.max(this.joy, 0.8); }
    else if (what === 'block') this.blocked(a, my, this.own ? good : null);
    else if (what === 'steal') { audio.knock(0.8); this.joy = 0.7; this.tell(says('Steal!', 'steals it!') + (this.online && !my ? '' : back), 1.4, good); }
    else if (what === 'catch') { audio.knock(0.6); this.tell(says('Your rebound!', 'has the rebound') + this.boxed(a) + (this.online && !my ? '' : back), back ? 1.8 : 1, this.online ? my || null : null); }
    else if (what === 'clear') { if (!this.online || my) this.tell('Take it back past the arc first', 1.2, false); } else if (what === 'cleared') { if (!this.online || my) this.tell('Go!', 0.7, true); }
    else if (what === 'out') this.tell('Out of bounds', 1); else if (what === 'clock') { audio.buzzer(); this.tell('Shot clock', 1.1, this.online ? !my : null); }
    else if (what === 'score') { this.scores(); const how = NAMES[style] || (dunk ? 'Dunk!' : b === 3 ? 'Three!' : 'Two points!'); this.tell(`${my ? '' : `${this.names[a]}: `}${how}${b === 3 && NAMES[style] ? ' Three points!' : ''}`, 1.5, good); }
  }
  finish() {
    const w = this.match.winner, s = this.match.score, won = this.two && !this.own ? !this.pal || w === teamOf(this.lead) : w === teamOf(this.me), squad = (x) => (this.five ? TEAMS[x].name : this.names[x]); audio.buzzer(); this.free = false; this.overT = this.t + 0.8; this.joy = 1.6;
    if (won) audio.success();
    this.draw(`${squad(w).toUpperCase()} WINS!`);
    const keys = this.chooses ? 'Space: play again \u00b7 E: difficulty \u00b7 R: replay \u00b7 Q: stop' : `Space${this.kind === 'duel' ? ' or Enter' : ''}: play again \u00b7 R: replay \u00b7 Q: stop`;
    const title = `${won && (this.own || this.pal || !this.two) ? 'You win' : `${squad(w)} wins`} ${Math.max(s.F, s.D)} to ${Math.min(s.F, s.D)}${this.match.extra ? ' after overtime' : ''}!`; this.ui.say.classList.remove('on'); this.sayT = 0; this.ui.box.innerHTML = boxHTML(boxScore(this.caller.story, this.match, this.names), this.names, this.kind === 'duel' ? this.people : [this.me], title, touch.on ? '' : keys); this.ui.box.classList.add('on'); this.el.classList.add('boxed');
  }
  meter() {
    const h = this.ui, m = this.match, two = this.two, bar = (el, k, on, out) => { el.classList.toggle('on', on); el.classList.toggle('out', out); el.firstElementChild.style.width = `${k * 100}%`; };
    if (two) { const a = m[this.lead]; bar(h.breath, a.breath, a.breath < 1, a.winded); const o = m[this.second]; bar(h.his, o?.breath ?? 1, !!o && o.breath < 1 && (!this.five || this.kind !== 'solo'), !!o?.winded); } else { bar(h.breath, m.breath, m.breath < 1, m.winded); bar(h.his, m.energy, m.energy < 0.98, m.energy < 0.35); }
    // online each player sees only his own shots; the guest's bar runs here, not where the match is
    const on = m.charge > 0 && (this.kind === 'duel' ? this.people.includes(m.has) : m.has === this.me), shot = on ? m.shotNow(m.has) : null, w = m.window(), at = this.kind === 'guest' ? clamp((this.buttons.held - m[this.me].base) / METER, 0, 1) : m.charge;
    if (on && m.phase === 'free') h.say.classList.remove('on');
    h.meter.classList.toggle('on', on); h.clock.textContent = this.shotClock(); h.game.textContent = m.left == null ? '' : clockText(m.left); h.game.classList.toggle('late', m.left != null && m.left < 10); h.clock.classList.toggle('late', m.phase === 'play' && !!m.has && m.clock < 5);
    h.meter.classList.toggle('right', m.has === this.second);
    if (shot) { const k = m.phase === 'free' ? 1 : shot.odds; h.meter.classList.toggle('guarded', k < 0.3); h.meter.classList.toggle('fair', k >= 0.3 && k < 0.5); h.meter.classList.toggle('open', k >= 0.5); /* the frame says how likely it is, whatever the reason */ h.look.textContent = m.phase === 'free' ? '' : `${shot.name} \u00b7 ${shot.cover < 0.08 ? 'open' : `${Math.round(shot.cover * 100)}% contested`} \u00b7 ${Math.round(shot.odds * 100)}% in the green`; }
    if (on) { h.pin.style.left = `${at * 100}%`; h.ok.style.left = `${(IDEAL - w) * 100}%`; h.ok.style.width = `${w * 200}%`; const n = m.phase === 'free' ? 0 : w + near(m.points(m.has) === 3); h.by.style.left = `${(IDEAL - n) * 100}%`; h.by.style.width = `${n * 200}%`; } // the amber beside the green: still a chance
  }

  // the players and the ball as the match has them
  pose(dt, m = this.match, t = this.t) {
    const own = m === this.match ? this.inside : null; for (const w in this.cast) (this.cast[w].userData.moves ??= new Body(this.cast[w])).pose(this, m, w, dt, t + (w.charCodeAt(1) || 0) * 1.7 + (w[0] === 'F' ? 0.8 : 0), w === own);
    this.posed = m; for (const w in this.cast) { const P = m[w], tall = m.five ? ROSTER[w].height + ROSTER[w].top : m.tall?.(w) ?? 1.3; this.reach.step(w, P, this.cast[w].userData.moves.tip, this.at(P.u, P.y + tall + 0.4, P.v), dt, w === own); }
    this.marks(m); this.stand(m); this.soled(); this.poseBall(dt, m);
  }
  // in five on five the people have a ring at their feet and their name overhead, and whoever has the ball his name
  marks(m) {
    if (!this.tags) return; const on = !!m.five && !!this.kind, people = on ? this.people : [], to = m.pass?.to;
    this.named = new Set(); for (const w of IDS) {
      const s = this.tags[w], p = m[w], me = people.includes(w); if (on && (me || m.has === w || to === w || this.aimed?.to === w)) this.named.add(w); else continue;
      const a = m[this.lead], near = w === this.second && people.length > 1 && Math.hypot(a.u - p.u, a.v - p.v) < 2 ? 0.34 : 0; // one above the other when they stand together
      s.position.copy(this.at(p.u, p.y + ROSTER[w].height + 0.42 + ROSTER[w].top + near, p.v)); s.material.opacity = me ? 1 : 0.85;
    }
    const by1 = this.kind === 'duel' ? (people.includes(m.has) ? m.has : null) : m.has === this.me ? this.me : null, calls = !!by1 && !this.tape.on && (m.phase === 'play' || m.phase === 'inbound'); // green: the way to him is free
    for (const w of IDS) {
      const s = this.keys[w], on1 = s.userData.on = calls && w !== by1 && teamOf(w) === teamOf(by1); if (!on1) continue; const p = m[w], q = m[by1]; let k = 9; for (const o of IDS) if (teamOf(o) !== teamOf(w)) { const du = p.u - q.u, dv = p.v - q.v, f = clamp(((m[o].u - q.u) * du + (m[o].v - q.v) * dv) / (du * du + dv * dv || 1), 0.08, 1); k = Math.min(k, Math.hypot(q.u + du * f - m[o].u, q.v + dv * f - m[o].v)); }
      s.userData.free = (s.userData.free ?? 0) + ((k > 1 ? 1 : 0) - (s.userData.free ?? 0)) * 0.12; s.material.color.setRGB(1 - s.userData.free * 0.6, 0.62 + s.userData.free * 0.38, 0.6 - s.userData.free * 0.15); s.material.opacity = 0.7 + s.userData.free * 0.3; s.position.copy(this.at(p.u, p.y + ROSTER[w].height + 0.38 + ROSTER[w].top + (this.named.has(w) ? 0.36 : 0), p.v));
    }
    { const r = this.ready, on1 = on && r && this.t < r.t && m.phase === 'play' && !!m.has && teamOf(m.has) === teamOf(r.w); this.wall.visible = !!on1; if (on1) { this.wall.position.copy(this.at(m[r.w].u, 0.017, m[r.w].v)); this.wall.rotation.y = this.t * 2; } }
    for (const [i, o] of [...this.feet, ...this.marks2].entries()) o.rotation.y = this.t * (i < 2 ? 0.9 : -1.3);
    this.feet.forEach((o, i) => { const w = people[i]; o.visible = !!w; if (w) { o.position.copy(this.at(m[w].u, 0.015, m[w].v)); o.scale.setScalar(m.has === w ? 1.12 + Math.sin(this.t * 8) * 0.06 : 1); } });
    this.marks2.forEach((o, i) => { const w = people[i], man = w && m.phase === 'play' ? this.man(w) : null; o.visible = !!man; if (man) { o.position.copy(this.at(m[man].u, 0.016, m[man].v)); if (this.kind !== 'duel' || i === 0) this.named.add(man); } });
    this.chev.forEach((s, i) => { const w = people[i], man = w && !this.tape.on ? this.man(w) : null; s.userData.on = !!man && ['play', 'inbound', 'check', 'scored', 'dead'].includes(m.phase); if (man) { s.position.copy(this.at(m[man].u, m[man].y + ROSTER[man].height + 0.6 + ROSTER[man].top + Math.abs(Math.sin(this.t * (m.has === man ? 7 : 3))) * 0.12, m[man].v)); s.material.color.set(m.has === man ? '#ffb03a' : '#ff5a5a'); } }); // an arrow over the head of whom he guards
    // where a click would pass to
    const by = this.kind === 'duel' ? (people.includes(m.has) ? m.has : null) : m.has === this.me ? this.me : null, at = this.kind !== 'duel' && input.pointerLocked ? { x: 0, y: 0 } : input.grabs() ? null : input.mouse, a = this.aimed = by && at && !touch.on && !this.tape.on && (m.phase === 'play' || m.phase === 'inbound') ? this.under(at, by) : null; this.goal.visible = !!a;
    if (a) this.goal.position.copy(a.to ? this.at(m[a.to].u, 0.018, m[a.to].v) : this.at(a.u, 0.018, a.v)); if (a) this.goal.scale.setScalar(a.to ? 1.25 : 0.6);
  }
  // Where he ought to stand: an arm's length before the one with the ball, on the way to the basket. Green while he is there, yellow and
  // red as he loses it: he sees that he is about to be beaten before he is. Only against easy and normal opponents
  stand(m) {
    const w = this.me, h = m.has, on = this.kind === 'solo' && !!h && teamOf(h) !== teamOf(w) && m.phase === 'play' && !m[h].slam && !this.tape.on && (this.five ? (this.skill !== 'hard' || !!this.lesson) && !!this.man(w) : m.level.green >= 0.95); this.spot.visible = on; if (!on) return;
    const it = this.five ? this.man(w) : h, p = m[it], q = m[w], far = this.five && teamOf(h) === 'D' ? LONG : 0, r = Math.hypot(p.u - far, p.v) || 1; if (r > 13) { this.spot.visible = false; return; } const k = (it === h ? Math.min(1, r * 0.6) : Math.min(2.2, r * 0.45)) / r, u = p.u + (far - p.u) * k, v = p.v - p.v * k, e = Math.hypot(q.u - u, q.v - v) * (it === h ? 1 : 0.7), paint = this.spot.material;
    this.spot.position.copy(this.at(u, 0.019, v)); paint.color.set(e < 0.6 ? '#6dff86' : e < 1.2 ? '#ffd23f' : '#ff6a5a'); paint.opacity = ((this.five ? this.skill === 'easy' : m.level.green > 1.2) ? 0.9 : 0.5) * (e < 0.6 ? 0.7 : 1); this.spot.scale.setScalar(e < 0.6 ? 1 : 1.15 + Math.sin(this.t * 9) * 0.12);
  }
  // the feet darken the floor where they stand on it, and less the higher they are
  soled() {
    let n = 0; const put = (x, z, y, a, b, yaw) => { const h = Math.max(0, y), k = 1 / (1 + h * 2.2); if (h > 1.2) return; sole.makeRotationY(yaw); sole.scale(size.set(a * (0.55 + 0.45 * k) * k, 1, b * (0.55 + 0.45 * k) * k)); sole.setPosition(x, this.floor + 0.009, z); this.soles.setMatrixAt(n++, sole); };
    for (const w in this.cast) { const B = this.cast[w].userData.moves; if (!B || n > 27) continue; for (const l of B.legs) put(l.at.x, l.at.z, l.at.y - this.floor - B.floor, 0.3 * B.wide, 0.42 * B.wide, B.yaw); const o = this.cast[w].position; put(o.x, o.z, Math.max(0, o.y - this.floor), 0.95 * B.wide, 0.8 * B.wide, B.yaw); }
    this.soles.count = n; this.soles.instanceMatrix.needsUpdate = true;
  }
  // whom `w` guards in five on five
  man(w) { const m = this.match; return m?.man ? m.man[w] : m?.manOf?.(w) ?? null; }
  poseBall(dt, m) {
    const b = m.ball, spot = !m.has && m.phase === 'play' && m.shot?.touched && b.y > 0.5, thrown = m.pass && !m.has && !m.pass.loose && m.pass.T > 0.75 ? m.pass : null; this.ring.visible = spot || !!thrown; // where a missed shot, or a long pass, comes down
    if (thrown) { this.ring.position.copy(this.at(thrown.u, 0.02, thrown.v)); this.ring.scale.setScalar(1.3); }
    if (spot) { const l = m.landing(); this.ring.position.copy(this.at(l.u, 0.02, l.v)); this.ring.scale.setScalar(1 + Math.min(1, l.t) * 0.9); }
    { const h = Math.max(0, b.y - BALL_R); this.under_.position.copy(this.at(b.u, 0.012, b.v)); this.under_.scale.setScalar(0.34 + h * 0.16); this.under_.material.opacity = clamp(0.75 - h * 0.2, 0.12, 0.75); }
    this.ball.position.copy(this.at(b.u, b.y, b.v)); this.ball.rotation.z -= (b.vu * dt) / BALL_R * 0.6; this.ball.rotation.x += (b.vv * dt) / BALL_R * 0.6;
  }

  // where the player hears from
  listener() { const m = this.match; const o = m?.[this.second]; return this.kind === 'duel' ? this.at((m[this.lead].u + o.u) / 2, 0.75, (m[this.lead].v + o.v) / 2) : m ? this.at(m[this.me].u, m[this.me].y + 0.75, m[this.me].v) : this.at(9, 0.75, 0); }
  // is everybody seen through their own eyes now? Whose, with one picture on the screen: null in a replay and at home
  get split() { return this.kind === 'duel' && !this.tape.on; }
  get sees() { return this.kind && this.match && !this.tape.on ? this.me : null; }
  get inside() { return this.eyes.third ? null : this.sees; }
  // i: which picture on the screen
  view(cam, dt, i = 0) {
    if (!this.match) { this.stroll(cam); return; } if (this.tape.on) { this.tape.view(cam, dt); return; }
    this.eyes.view(cam, this.split ? this.people[i] : this.me);
  }
  // just before a picture is drawn: `w` sees neither his own head nor his own name, and names nearby are smaller
  through(w, cam) {
    this.burst.face(cam); this.reach.face(cam);
    if (!this.kind) { for (const c in this.cast) { headless(this.cast[c], false); fade(this.cast[c], 0); } this.edge.visible = false; return; }
    for (const c in this.cast) { const o = this.cast[c], first = !this.eyes.third && c === w; headless(o, first); const d = Math.hypot(o.position.x - cam.position.x, o.position.z - cam.position.z), near = cam.position.y - o.position.y < 2.4, far = this.match.has === c ? 1.15 : 2.3; fade(o, w && !first && near ? clamp((far - d) / 0.7, 0, this.match.has === c ? 0.55 : 1) : 0); } // whoever is right before his eyes is seen through
    this.aim(w, cam); { const d = cam.position.distanceTo(this.ball.position); this.edge.scale.setScalar(1 + clamp(d * Math.tan(cam.fov * Math.PI / 360) * 2 / innerHeight * 1.7 / BALL_R, 0, 0.3)); this.edge.visible = d > 1.2; }
    if (w && !this.eyes.third) { // Fergs holds the ball right before his eyes to shoot: to him it is shown a little higher
      const m = this.match, high = m.has === w && !m[w].slam && m.kin(w) === 'F' ? clamp(m.charge * 3, 0, 1) : 0, { a } = this.eyes.head(w); this.ball.position.copy(this.at(m.ball.u + Math.cos(a) * 0.25 * high, m.ball.y + 0.3 * high, m.ball.v + Math.sin(a) * 0.25 * high));
    }
    if (this.five) this.chev.forEach((s, i) => { s.visible = !!w && !!s.userData.on && this.people[i] === w; const j = clamp(cam.position.distanceTo(s.position) / 8, 0.45, 2.2) * 0.62; s.scale.set(j * 1.6, j, 1); });
    if (this.five) for (const c of IDS) { const s = this.tags[c]; s.visible = this.named.has(c) && c !== w; const k = (this.people.includes(c) ? 1.2 : 0.95) * (w || this.tape.on ? clamp(cam.position.distanceTo(s.position) / 9, 0.22, 1) : 1); s.scale.set(1.4 * k, 0.35 * k, 1); const b = this.keys[c], j = clamp(cam.position.distanceTo(b.position) / 11, 0.3, 1.5) * 0.42; b.visible = !!w && !!b.userData.on; b.scale.set(j, j, 1); }
  }
  // what `w` wants to see past somebody: the basket when he has the ball, else the ball
  aim(w, cam) {
    const m = this.match, p = this.court.views.find((v) => v.camera === cam)?.pipeline; if (!w || !m || !p) return; const mine = m.has === w, far = this.five && teamOf(w) === 'D', v = mine ? this.at(far ? LONG : 0, 3.1, 0) : this.at(m.ball.u, m.ball.y, m.ball.v);
    cam.updateMatrixWorld(); v.applyMatrix4(cam.matrixWorldInverse); const ahead = v.z < -0.1; v.applyMatrix4(cam.projectionMatrix); const x = ahead ? clamp(v.x, -0.9, 0.9) : 0, y = ahead ? clamp(v.y, -0.9, 0.9) : 0; sight.value.set((x + 1) / 2 * p.w, (y + 1) / 2 * p.h, p.h * (mine ? 0.13 : 0.07), p.h * (mine ? 0.36 : 0.24));
  }
  lens(cam, fov) { if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); } }
  // behind the home screen: slowly to and fro in front of the two of them
  stroll(cam) { const a = Math.sin(this.t * 0.13) * 0.5; this.lens(cam, clamp(44 * Math.max(1, 1.25 / cam.aspect), 44, 80)); cam.position.copy(this.at(8.5 + Math.cos(a) * 3.9, 1.25, Math.sin(a) * 3.9)); cam.lookAt(this.at(8.5, 0.95, 0)); }

  // what helps to find one's way: a dot where he looks, on which side the ball is when it is out of sight, and how to look round
  around() {
    if (!this.ui) return; const h = this.ui, m = this.match, w = this.split ? null : this.sees, on = !!w && m.phase !== 'over', a = on && m.has !== w ? this.eyes.aside(w, m.ball) : 0, cam = this.court.camera, half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect);
    h.dot.classList.toggle('on', on && this.five && input.pointerLocked && !this.eyes.third);
    const live = !!this.kind && !!m && m.phase !== 'over', has = live && (m.has || (m.pass && !m.pass.loose && m.pass.by)); for (const t of ['F', 'D']) h.of[t].classList.toggle('has', !!has && has[0] === t);
    const c = live && !this.five && m.phase === 'play' ? m.clear : null, my = c && (this.kind === 'duel' || c === this.me); h.turn.classList.toggle('on', !!c); h.turn.classList.toggle('me', !!my); if (c) h.turn.textContent = `${this.kind !== 'duel' && c === this.me ? 'Take it' : `${this.names[c]} has to take it`} back past the arc`; this.arc.visible = !!c && !this.tape.on; if (c) this.arc.material.opacity = 0.55 + Math.sin(this.t * 6) * 0.3;
    { const man = live && this.five && w && !this.tape.on ? this.man(w) : null, x = man ? this.eyes.aside(w, m[man]) : 0, side = Math.abs(x) > half ? (x < 0 ? 'left' : 'right') : '', text = man ? `Guard ${this.names[man]} #${ROSTER[man].no}${m.has === man ? ': he has the ball' : ''}` : ''; h.man.className = `man ${man ? 'on' : ''} ${side} ${man && m.has === man ? 'hot' : ''}`; if (text && h.man.textContent !== text) h.man.textContent = text; }
    if (this.five && m?.team5) for (const t of ['F', 'D']) { const n = m.team5[t], o = other(t), text = m.team5[o] >= m.toGive ? 'BONUS' : `FOULS ${n}`, e = h.fouls[t]; if (e && e.textContent !== text) { e.textContent = text; e.classList.toggle('bonus', text === 'BONUS'); } }
    const radar = live && this.five && !this.tape.on; h.radar.el.classList.toggle('on', radar); if (radar) h.radar.draw(this.dt || 0, m, this.people.filter((p) => this.kind === 'duel' || p === this.me), this.people.filter((p) => this.kind === 'duel' || p === this.me).map((p) => this.man(p))); h.ball.classList.toggle('on', Math.abs(a) > half); h.ball.classList.toggle('left', a < 0); h.grab.classList.toggle('on', on && !ui.overlayOpen && input.grabs());
  }

  // do they rise in their seats? A shot in the air, or little time left to take one
  tense() { const m = this.match; return !!this.kind && !!m && m.phase === 'play' && ((!!m.shot && !m.has && !m.shot.touched) || (!!m.has && m.clock < 4)); }
  // every frame: the crowd never quite stands still, and the net swings after a basket
  update(dt) {
    this.t += dt; this.dt = dt; this.joy = Math.max(0, this.joy - dt * 0.45); this.wave = Math.max(0, (this.wave || 0) - dt / 3.2); this.arena.cheer(this.t, Math.min(1, this.joy), this.wave, this.leap = clamp((this.leap || 0) + (this.tense() ? dt : -dt) * 1.5, 0, 1)); this.clocks();
    this.swish = Math.max(0, this.swish - dt * 2.4); { const n = this.arena.nets[this.net || 0], q = this.swish; n.scale.set(1 - Math.sin(q * 9) * 0.2 * q, 1 + Math.sin(q * 12) * 0.42 * q, 1 - Math.sin(q * 9) * 0.2 * q); n.rotation.x = Math.sin(q * 14) * 0.16 * q; }
    this.arena.rims.forEach(({ hoop, s }, i) => { const r = this.shakes[i]; r.v += (-1500 * r.x - 7 * r.v) * Math.min(dt, 1 / 60); r.x += r.v * Math.min(dt, 1 / 60); hoop.rotation.z = s * r.x; }); // it springs
    for (const w in this.cast) { const o = this.cast[w]; if (o.userData.coats && o.visible) thinPlush(o, Math.min(...this.court.views.map((v) => v.camera.position.distanceTo(o.position)))); }
    this.burst.update(dt, this.ball.position); this.around();
  }
}

function tag(name, color) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 80; const g = c.getContext('2d'); g.font = '800 40px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 9; g.lineJoin = 'round'; g.strokeStyle = 'rgba(5,10,28,0.85)'; g.strokeText(name, 160, 40); g.fillStyle = color; g.fillText(name, 160, 40);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a big arrow that points down at somebody
function chevron() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.strokeStyle = '#0a1022'; g.lineWidth = 12; g.lineJoin = 'round'; g.beginPath(); g.moveTo(78, 74); g.lineTo(178, 74); g.lineTo(128, 146); g.closePath(); g.stroke(); g.fill(); g.font = '900 44px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeText('YOUR MAN', 128, 34, 240); g.fillText('YOUR MAN', 128, 34, 240);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, toneMapped: false })); s.renderOrder = 11; s.visible = false; return s;
}
const sole = new THREE.Matrix4(), size = new THREE.Vector3();
// a key with its number
function badge(n) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = 'rgba(8,14,32,0.88)'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.roundRect(6, 6, 52, 52, 13); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 38px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 32, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// a soft dark spot
function blot() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), h = g.createRadialGradient(32, 32, 4, 32, 32, 32); h.addColorStop(0, 'rgba(10,5,2,0.95)'); h.addColorStop(0.5, 'rgba(10,5,2,0.5)'); h.addColorStop(1, 'rgba(10,5,2,0)'); g.fillStyle = h; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
function leather() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#c4622a'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(80,30,8,0.25)' : 'rgba(255,190,130,0.18)'; g.fillRect((i * 67.3) % 256, (i * 31.7) % 128, 1.3, 1.3); }
  g.strokeStyle = '#1a0f0a'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 64); g.lineTo(256, 64); for (const x of [0, 128, 256]) { g.moveTo(x, 0); g.lineTo(x, 128); } g.stroke(); for (const x of [64, 192]) { g.beginPath(); g.ellipse(x, 64, 34, 52, 0, 0, 7); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
