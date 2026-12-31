// The tutorial: one thing at a time, on the court, with Duke Bear standing still or playing along as the lesson needs it. The
// first part is one on one, the second one five on five. hoops.js runs it like any other game and asks it what comes next.
import { touch } from './touch.js';

const k = (key, button) => `<kbd>${touch.on ? button : key}</kbd>`, spot = { u: 11, v: 5 };
// need: how often, or for how many seconds, he has to do it. set: how it begins. ball: whose it is, or he starts again. still: the
// other one just stands there. done: does this event count? hold: does this moment count?
const ONE = [
  { title: 'Move', text: () => `Run around with ${touch.on ? k('', 'the stick') : `${k('W')}${k('A')}${k('S')}${k('D')}`}, and look around with ${touch.on ? 'a drag on the right side' : 'the mouse'}. ${k('Shift', 'Sprint')} makes you faster, until you are out of breath.`, need: 2.5, ball: 'F', still: true, set: [{ u: 8, v: 0 }, spot], hold: (m) => Math.hypot(m.F.vu, m.F.vv) > 2.5 },
  { title: 'Shoot', text: () => `Look at the basket. Hold ${k('Space', 'Shoot')}, and let go when the white line is in the green.`, need: 2, ball: 'F', still: true, set: [{ u: 5, v: 0 }, spot], done: ([what, a, b]) => what === 'release' && a === 'good' && b === 'F' },
  { title: 'Finish at the rim', text: () => `Run at the basket, and press ${k('Space', 'Shoot')} when you are close. Straight at it is a dunk, to the side a layup.`, need: 1, ball: 'F', still: true, set: [{ u: 7, v: 1 }, spot], done: ([what, a]) => what === 'leap' && a === 'F' },
  { title: 'Dribble moves', text: () => `Steer to one side and press ${k('E', 'Move / steal')} for a crossover. Then do it to the other side. A defender who falls for it slides the wrong way.`, need: 2, ball: 'F', still: true, set: [{ u: 7, v: 0 }, { u: 5.4, v: 0 }], done: ([what, a]) => what === 'move' && a !== 'back' },
  { title: 'Step-back', text: () => `Too well guarded? Steer away from the basket and press ${k('E', 'Move / steal')}: a step-back makes room for a shot.`, need: 1, ball: 'F', still: true, set: [{ u: 5.5, v: 0 }, { u: 4.2, v: 0 }], done: ([what, a]) => what === 'move' && a === 'back' },
  { title: 'Pump fake', text: () => `Just tap ${k('Space', 'Shoot')}. A defender may jump at it, and then the way is free.`, need: 1, ball: 'F', still: true, set: [{ u: 6, v: 0 }, { u: 4.8, v: 0 }], done: ([what]) => what === 'fake' },
  { title: 'Defense: stay in front', text: () => `Hold ${k('C', 'Post / stance')}. In this stance you slide along with your man by yourself. The ring on the floor shows where to stand: keep it green.`, need: 3, ball: 'D', set: [{ u: 6.2, v: 0 }, { u: 7.4, v: 0 }], hold: (m) => m.F.stance && Math.hypot(m.F.u - m.D.u, m.F.v - m.D.v) < 1.9 && Math.hypot(m.F.u, m.F.v) < Math.hypot(m.D.u, m.D.v) + 0.1 },
  { title: 'Hands up', text: () => `Hold ${k('F', 'Hands up')}${touch.on ? '' : ' or the right mouse button'} close to him. A hand in his face spoils a shot, without the risk of jumping.`, need: 1.2, ball: 'D', still: true, set: [{ u: 5.2, v: 0 }, { u: 6.4, v: 0 }], hold: (m) => m.F.hands && Math.hypot(m.F.u - m.D.u, m.F.v - m.D.v) < 2.2 },
  { title: 'Steal', text: () => `Go close, and press ${k('E', 'Move / steal')}. If you reach and miss you are off balance for a moment, so do not do it all the time.`, need: 1, ball: 'D', still: true, set: [{ u: 5.4, v: 0 }, { u: 6.6, v: 0 }], done: ([what, a]) => what === 'steal' && a === 'F' },
  { title: 'Rebound', text: () => `The shot will miss. Hold ${k('C', 'Post / stance')} to box him out, then go and get the ball. ${k('Space', 'Shoot')} jumps for it, and also blocks shots.`, need: 1, ball: null, set: [{ u: 2.6, v: 0.3 }, { u: 5, v: 0 }], start: (m) => m.launch('D', 0.34, 0.3), done: ([what, a]) => what === 'catch' && a === 'F' },
];
const FIVE = [
  { title: 'Pass', text: () => `${touch.on ? 'Tap a teammate' : `Look at a teammate and click, or press his number, ${k('2')} to ${k('5')}`}. A green number means that the way to him is free.`, need: 2, ball: 'F', give: 'F', done: ([what, a]) => what === 'pass' && a === 'F' },
  { title: 'Ask for the ball', text: () => `A teammate has it. Run to where you are free, and press ${k('C', 'Pass / stance')}.`, need: 1, ball: 'F', give: 'F1', done: ([what, a]) => what === 'call' && a === 'F' },
  { title: 'Screen', text: () => `With the ball, press ${k('F', 'Hands / screen')}: a teammate comes and stands in your defender\u2019s way. Wait for him, then run past him.`, need: 1, ball: 'F', give: 'F', done: ([what, , b]) => what === 'ready' && b === 'F' },
  { title: 'Send a cutter', text: () => `Press ${k('Z', 'Cut / switch')} to send a teammate to the basket, and pass to him when he is there.`, need: 1, ball: 'F', give: 'F', done: ([what, , b]) => what === 'cut' && b === 'F' },
  { title: 'Guard your man', text: () => `You always guard the one with the red arrow over his head. Go to him, and hold ${k('C', 'Pass / stance')} to stay with him.`, need: 3, ball: 'D', give: 'D', hold: (m) => { const q = m[m.men.F]; return !!q && m.F.stance && Math.hypot(m.F.u - q.u, m.F.v - q.v) < 2.6; } },
  { title: 'Switch', text: () => `Somebody else is more dangerous? Go near him, and press ${k('Z', 'Cut / switch')}: now he is your man.`, need: 1, ball: 'D', give: 'D', done: ([what, a]) => what === 'switch' && a === 'F' },
];

export class Lesson {
  constructor(game, part = 1) { this.game = game; this.part = part; this.list = part === 1 ? ONE : FIVE; this.i = 0; }
  get step() { return this.list[this.i]; }
  begin() { this.got = 0; this.won = 0; this.lost = 0; this.place(); this.show(); }
  place() {
    const m = this.game.match, s = this.step; this.lost = 0; m.events.length = 0; m.score.F = m.score.D = 0;
    if (this.part === 1) { m.check(s.ball || 'D'); m.phase = 'play'; for (const [w, at] of [['F', s.set[0]], ['D', s.set[1]]]) Object.assign(m[w], { vu: 0, vv: 0, y: 0, vy: 0, stun: 0, down: 0, slam: null, move: null, twist: 0, stance: false, hands: false, box: false }, at); m.clear = null; m.carry(0); } else { m.tip(s.ball); m.phase = 'play'; if (s.give !== s.ball) m.give(s.give); m.match(0); }
    s.start?.(m); m.events.length = 0;
  }
  show() {
    const e = this.game.hud().lesson, s = this.step, n = this.list.length, k = Math.min(1, this.got / s.need); if (this.shown !== s) { this.shown = s; e.innerHTML = `<small>Tutorial, part ${this.part} of 2 \u00b7 ${this.i + 1} of ${n}</small><b>${s.title}</b><p>${s.text()}</p><i><u></u></i><button type="button">${touch.on ? 'Skip' : 'Enter: skip'}</button>`; e.querySelector('button').onclick = (x) => { x.stopPropagation(); this.next(); }; }
    e.classList.toggle('won', this.won > 0); e.querySelector('u').style.width = `${k * 100}%`;
  }
  hear(e) { if (this.step && !this.won && this.step.done?.(e)) this.count(1); }
  count(x) { this.got += x; if (this.got >= this.step.need - 1e-6) { this.won = 1.3; this.game.tell('Well done!', 1.2, true); } this.show(); }
  tick(dt) {
    const m = this.game.match, s = this.step; if (!s) return; if (this.won > 0) { if ((this.won -= dt) <= 0) this.next(); return; }
    m.clock = 14; m.score.F = m.score.D = 0; if (this.part === 1) { m.breath = Math.max(m.breath, 0.3); if (s.still) { m.D.stun = 0.2; m.D.vu = m.D.vv = 0; m.D.wind = 0; } }
    if (s.hold && m.phase === 'play' && s.hold(m)) this.count(dt); if (this.won) return;
    // it went another way: once more from the start
    const off = m.phase !== 'play' || (m.has && s.ball && m.has[0] !== s.ball) || (m.has && !s.ball); this.lost = off ? this.lost + dt : 0; if (this.lost > (m.phase === 'inbound' ? 0.1 : 1.1)) { this.game.tell('Once more', 0.8); this.place(); }
  }
  next() { if (!this.step) return; this.i++; this.got = 0; this.won = 0; if (this.step) { this.place(); this.show(); } else this.game.onLesson(this.part); }
}
