// Playing with somebody at another computer. The browser of whoever opens the room plays Fergs and runs the match; the
// other one sends its buttons and is sent what happens, which it shows a moment later so that it always moves smoothly.
// server/rooms.js introduces them; what they send goes straight from one to the other where that is possible (direct.js),
// else through the server. The guest does not wait to see its own moves (predict.js). Between the two players:
//   {t:'i', ...}   the guest's stick and buttons (see Buttons)     {t:'s', ...}  the match as it is now (see Feed)
//   {t:'away', on}  the other one opened a menu or left the page
//   {t:'pick', what, a}  what the guest does in the draft (picker.js); {t:'draft', s}  the draft as it is now; {t:'go', play, squads}  the host begins
//   {t:'subs', squad}  the guest would like to replace somebody
//   {t:'rtc', ...}  about the direct line. The others also have a number `n`, to keep them in order
import { blend } from './blend.js';
import { Direct, InOrder } from './direct.js';
import { STILL } from './versus.js';

const WHY = { none: 'There is no such room. Check the code, or ask for a new one.', taken: 'Two players are already in that room.', full: 'All rooms are taken. Try again later.' };
const LATE = 0.15; // how many seconds the guest's picture is behind what has arrived: more when it arrives unevenly

// mode: what a new room is for, { five: five on five }. The guest is told when it starts
// on: { room(code, lan), start(mode), message(m), lost(text) }
export class Link {
  constructor(on, mode = {}) { this.on = on; this.mode = mode; this.open = true; this.n = 0;
    this.order = new InOrder((m) => { if (this.open) this.on.message(m); });
    this.direct = new Direct((m) => this.post({ t: 'rtc', ...m }), (text) => this.hear(text));
  }
  // without a code: open a new room
  connect(code) {
    const url = new URL('play', document.baseURI); url.search = url.hash = ''; url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    let met = false; const ws = this.ws = new WebSocket(url);
    ws.onopen = () => { met = true; this.post(code ? { t: 'join', code } : { t: 'create', ...this.mode }); };
    ws.onmessage = (e) => {
      if (!this.open) return; let m; try { m = JSON.parse(e.data); } catch { return; } if (!m) return;
      if (m.t === 'room') this.on.room(m.code, m.lan); else if (m.t === 'start') { this.on.start({ five: !!m.five }); if (!code) this.direct.call(); } else if (m.t === 'rtc') this.direct.answer(m); else if (m.t === 'gone') this.end('The other player has left.'); else if (m.t === 'error') this.end(WHY[m.why] || 'That did not work.'); else this.order.take(m);
    };
    ws.onclose = () => this.end(met ? 'The connection was lost.' : 'The game server cannot be reached. Online games need the server that comes with the game (npm start).');
  }
  hear(text) { let m; try { m = JSON.parse(text); } catch { return; } if (this.open && m && Number.isInteger(m.n)) this.order.take(m); }
  post(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  // to the other player
  send(m) { m = { ...m, n: ++this.n }; if (!this.direct.send(JSON.stringify(m))) this.post(m); }
  end(text) { if (!this.open) return; this.close(); this.on.lost(text); }
  close() { this.open = false; this.order.stop(); this.direct.close(); this.ws.close(); }
}

// The guest's buttons on their way to the host: sent when they change and now and then in between. `held` is how long the
// shot button has been down here, so that the time the message takes does not spoil a shot
export class Buttons {
  constructor(link) { this.link = link; this.held = 0; this.was = {}; this.steals = this.skips = this.replays = this.passes = this.cues = 0; this.aim = this.mate = null; this.next = 0; this.clock = 0; }
  // -> when this frame began on the guest's clock, which the host sends back as `ack`: how much of it has been played
  send(dt, inp, { skip = false, replay = false } = {}) {
    const at = this.clock; this.clock += dt;
    if (inp.shoot) this.held = this.was.shoot ? this.held + dt : 0;
    if (inp.steal) this.steals++; if (inp.pass) { this.passes++; this.aim = { to: inp.pass.to, u: round(inp.pass.u), v: round(inp.pass.v) }; } if (inp.cue) { this.cues++; this.mate = inp.cue.to ?? null; } if (skip) this.skips++; if (replay) this.replays++;
    const m = { u: round(inp.u), v: round(inp.v), look: inp.look == null ? null : round(inp.look), shoot: inp.shoot, post: inp.post, sprint: inp.sprint, hands: !!inp.hands, steals: this.steals, skips: this.skips, replays: this.replays, passes: this.passes, aim: this.aim, cues: this.cues, mate: this.mate }, w = this.was;
    this.next -= dt; if (this.next > 0 && Object.keys(m).every((k) => m[k] === w[k])) return at;
    this.was = m; this.next = 0.05; this.link.send({ t: 'i', ...m, held: round(this.held), at: round(at) }); return at;
  }
}
// The same buttons where they arrive
export class Remote {
  constructor() { this.queue = []; this.now = { ...STILL, held: 0, steals: 0, skips: 0, replays: 0, passes: 0, aim: null, cues: 0, mate: null }; this.ack = 0; }
  push(m) { if (this.queue.length < 240) this.queue.push(m); }
  // for one frame: never past a press or release of the shot or the pass button, or a click, or a quick tap would be missed
  take(dt) {
    const a = this.now, num = (x, lo, hi) => Math.min(hi, Math.max(lo, Number(x) || 0)); let b = a, fresh = false;
    while (this.queue.length) {
      const m = this.queue.shift(); fresh = true;
      b = { u: num(m.u, -1, 1), v: num(m.v, -1, 1), look: typeof m.look === 'number' ? num(m.look, -7, 7) : null, shoot: !!m.shoot, post: !!m.post, sprint: !!m.sprint, hands: !!m.hands, held: num(m.held, 0, 60), at: num(m.at, 0, 1e9), steals: num(m.steals, 0, 1e9), skips: num(m.skips, 0, 1e9), replays: num(m.replays, 0, 1e9), passes: num(m.passes, 0, 1e9), aim: m.aim && { to: typeof m.aim.to === 'string' ? m.aim.to : null, u: num(m.aim.u, -9, 99), v: num(m.aim.v, -99, 99) }, cues: num(m.cues, 0, 1e9), mate: typeof m.mate === 'string' ? m.mate : null };
      if (b.shoot !== a.shoot || b.post !== a.post || b.hands !== a.hands || b.passes > a.passes || b.cues > a.cues) break;
    }
    if (!fresh) b = { ...a, held: a.held + (a.shoot ? dt : 0) };
    this.ack = (fresh ? b.at : this.ack) + dt; this.now = b; return { ...b, steal: b.steals > a.steals, pass: b.passes > a.passes ? b.aim : null, cue: b.cues > a.cues ? { to: b.mate } : null, skip: b.skips > a.skips, replay: b.replays > a.replays };
  }
}

const round = (x) => Math.round(x * 1000) / 1000;
export const pack = (m) => JSON.parse(JSON.stringify(m, (k, x) => (typeof x === 'number' ? round(x) : x)));

// What the host sent, played back a moment later
export class Feed {
  // soon: the least the picture is behind, longer than the time between two messages
  constructor(soon = 0.03) { this.soon = soon; this.list = []; this.now = null; this.clock = 0; this.quickest = null; this.uneven = 0; }
  get ready() { return this.list.length > 0; }
  push(m) {
    this.list.push(m); const way = this.clock - m.at; // how long it took, but for a constant
    if (this.quickest === null || Math.abs(way - this.quickest) > 0.5) { this.quickest = way; this.uneven = 0; } // the first, or after a pause
    this.quickest = Math.min(way, this.quickest); this.uneven = Math.max(this.uneven, way - this.quickest);
  }
  get last() { return this.list[this.list.length - 1] || null; }
  get delay() { return Math.min(LATE, this.soon + this.uneven); }
  // -> the newest message that is due (or null) and all that happened up to it; the match `m` is set to that moment
  advance(dt, m) {
    this.clock += dt; if (this.quickest !== null) this.quickest += dt * 0.01; this.uneven *= Math.exp(-dt * 0.4);
    const f = this.list; if (!f.length) return { events: [], at: null };
    const events = [], due = this.clock - this.quickest - this.delay;
    if (this.now === null || Math.abs(due - this.now) > 0.5) this.now = due; else this.now += dt + (due - this.now) * Math.min(1, dt * 3);
    this.now = Math.min(this.now, f[f.length - 1].at);
    const hear = (x) => { if (!x.heard) { x.heard = true; events.push(...x.events); } };
    while (f.length > 1 && f[1].at <= this.now) { hear(f[0]); f.shift(); } hear(f[0]);
    const [a, b] = f, k = b ? Math.min(1, Math.max(0, (this.now - a.at) / (b.at - a.at || 1))) : 0; Object.assign(m, a.match);
    if (b && !(b.match.phase === 'check' && a.match.phase !== 'check')) for (const n of [...(m.ids || ['F', 'D']), 'ball']) m[n] = blend(a.match[n], b.match[n], k); // no gliding back to the top of the arc
    return { events, at: a };
  }
}
