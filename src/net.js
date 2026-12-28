// Playing with somebody at another computer. The browser of whoever opens the room plays Fergs and runs the match; the
// other one sends its buttons and is sent what happens, which it shows a moment later so that it always moves smoothly.
// server/rooms.js passes the messages on. Between the two players:
//   {t:'i', ...}   the guest's stick and buttons (see Buttons)     {t:'s', ...}  the match as it is now (see Feed)
//   {t:'away', on}  the other one opened a menu or left the page
import { blend } from './blend.js';
import { STILL } from './versus.js';

const WHY = { none: 'There is no such room. Check the code, or ask for a new one.', taken: 'Two players are already in that room.', full: 'All rooms are taken. Try again later.' };
const DELAY = 0.07; // seconds the guest's picture is behind the host's, on top of the way here

// on: { room(code, lan), start(), message(m), lost(text) }
export class Link {
  constructor(on) { this.on = on; this.open = true; }
  // without a code: open a new room
  connect(code) {
    const url = new URL('play', document.baseURI); url.search = url.hash = ''; url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    let met = false; const ws = this.ws = new WebSocket(url);
    ws.onopen = () => { met = true; this.send(code ? { t: 'join', code } : { t: 'create' }); };
    ws.onmessage = (e) => {
      if (!this.open) return; let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'room') this.on.room(m.code, m.lan); else if (m.t === 'start') this.on.start(); else if (m.t === 'gone') this.end('The other player has left.'); else if (m.t === 'error') this.end(WHY[m.why] || 'That did not work.'); else this.on.message(m);
    };
    ws.onclose = () => this.end(met ? 'The connection was lost.' : 'The game server cannot be reached. Online games need the server that comes with the game (npm start).');
  }
  send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  end(text) { if (!this.open) return; this.open = false; this.ws.close(); this.on.lost(text); }
  close() { this.open = false; this.ws.close(); }
}

// The guest's buttons on their way to the host: sent when they change and now and then in between. `held` is how long the
// shot button has been down here, so that the time the message takes does not spoil a shot
export class Buttons {
  constructor(link) { this.link = link; this.held = 0; this.was = {}; this.steals = this.skips = this.replays = 0; this.next = 0; }
  send(dt, inp, { skip = false, replay = false } = {}) {
    if (inp.shoot) this.held = this.was.shoot ? this.held + dt : 0;
    if (inp.steal) this.steals++; if (skip) this.skips++; if (replay) this.replays++;
    const m = { u: round(inp.u), v: round(inp.v), shoot: inp.shoot, post: inp.post, sprint: inp.sprint, steals: this.steals, skips: this.skips, replays: this.replays }, w = this.was;
    this.next -= dt; if (this.next > 0 && Object.keys(m).every((k) => m[k] === w[k])) return;
    this.was = m; this.next = 0.05; this.link.send({ t: 'i', ...m, held: round(this.held) });
  }
}
// The same buttons where they arrive
export class Remote {
  constructor() { this.queue = []; this.now = { ...STILL, held: 0, steals: 0, skips: 0, replays: 0 }; }
  push(m) { if (this.queue.length < 240) this.queue.push(m); }
  // for one frame: never past a press or release of the shot button, or a quick tap would be missed
  take(dt) {
    const a = this.now, num = (x, lo, hi) => Math.min(hi, Math.max(lo, Number(x) || 0)); let b = a, fresh = false;
    while (this.queue.length) {
      const m = this.queue.shift(); fresh = true;
      b = { u: num(m.u, -1, 1), v: num(m.v, -1, 1), shoot: !!m.shoot, post: !!m.post, sprint: !!m.sprint, held: num(m.held, 0, 60), steals: num(m.steals, 0, 1e9), skips: num(m.skips, 0, 1e9), replays: num(m.replays, 0, 1e9) };
      if (b.shoot !== a.shoot) break;
    }
    if (!fresh) b = { ...a, held: a.held + (a.shoot ? dt : 0) };
    this.now = b; return { ...b, steal: b.steals > a.steals, skip: b.skips > a.skips, replay: b.replays > a.replays };
  }
}

const round = (x) => Math.round(x * 1000) / 1000;
export const pack = (m) => JSON.parse(JSON.stringify(m, (k, x) => (typeof x === 'number' ? round(x) : x)));

// What the host sent, played back a moment later
export class Feed {
  constructor() { this.list = []; this.now = null; }
  get ready() { return this.list.length > 0; }
  push(m) { this.list.push(m); }
  // -> the newest message that is due (or null) and all that happened up to it; the match `m` is set to that moment
  advance(dt, m) {
    const f = this.list; if (!f.length) return { events: [], at: null };
    const events = [], due = f[f.length - 1].at - DELAY;
    if (this.now === null || Math.abs(due - this.now) > 0.5) this.now = due; else this.now += dt + (due - this.now) * Math.min(1, dt * 3);
    this.now = Math.min(this.now, f[f.length - 1].at);
    const hear = (x) => { if (!x.heard) { x.heard = true; events.push(...x.events); } };
    while (f.length > 1 && f[1].at <= this.now) { hear(f[0]); f.shift(); } hear(f[0]);
    const [a, b] = f, k = b ? Math.min(1, Math.max(0, (this.now - a.at) / (b.at - a.at || 1))) : 0; Object.assign(m, a.match);
    if (b && !(b.match.phase === 'check' && a.match.phase !== 'check')) for (const n of ['F', 'D', 'ball']) m[n] = blend(a.match[n], b.match[n], k); // no gliding back to the top of the arc
    return { events, at: a };
  }
}
