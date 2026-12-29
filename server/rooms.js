// Two players who are not at the same computer meet in a room with a four-letter code. Fergs' browser runs the match;
// this only passes on what the two of them send each other, and never looks inside.
//   to the server    {t:'create', five, pal}  {t:'join', code}            then anything
//   from the server  {t:'room', code, lan}  {t:'start', five, pal}  {t:'gone'}  {t:'error', why}    and whatever the other one sent
import { randomInt } from 'node:crypto';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels: no words
const MAX_ROOMS = 5000, HEARTBEAT = 20000;

// This computer's address on the local network, for a link that also works on another one; null when the server only
// listens to this computer itself. Wi-Fi and cable come before the networks of virtual machines and VPNs
export function lanAddress(http, nets = networkInterfaces()) {
  const at = http.address()?.address; if (at !== '::' && at !== '0.0.0.0') return null;
  const rank = ([name, a]) => (/^(utun|tun|tap|docker|br-|veth|vmnet|virbr|bridge|vethernet|tailscale|zt)|virtual|vpn|wsl/i.test(name) ? 10 : 0) + (a.address.startsWith('192.168.') ? 0 : a.address.startsWith('10.') ? 1 : 2);
  const all = Object.entries(nets).flatMap(([name, list]) => list.map((a) => [name, a])).filter(([, a]) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'));
  return all.sort((a, b) => rank(a) - rank(b))[0]?.[1].address ?? null;
}

export function attachRooms(http) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 }), rooms = new Map();
  const tell = (ws, m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  // `/play`, in whatever folder the game is served from; anything else is left to others (Vite has a socket too)
  http.on('upgrade', (req, socket, head) => {
    if (!new URL(req.url, 'http://x').pathname.endsWith('/play')) { if (http.listenerCount('upgrade') === 1) socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
  });
  const newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c; };

  function enter(ws, text) {
    let m; try { m = JSON.parse(text); } catch { return; }
    if (m?.t === 'create') {
      if (rooms.size >= MAX_ROOMS) { tell(ws, { t: 'error', why: 'full' }); return; }
      const code = newCode(); ws.room = { code, host: ws, guest: null, five: !!m.five, pal: !!m.pal }; rooms.set(code, ws.room); tell(ws, { t: 'room', code, lan: lanAddress(http) });
    } else if (m?.t === 'join') {
      const room = rooms.get(String(m.code || '').toUpperCase());
      if (!room || room.guest) { tell(ws, { t: 'error', why: room ? 'taken' : 'none' }); return; }
      room.guest = ws; ws.room = room; for (const p of [room.host, ws]) tell(p, { t: 'start', five: room.five, pal: room.pal });
    }
  }
  wss.on('connection', (ws) => {
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      if (binary) return;
      const r = ws.room; if (!r) { enter(ws, data.toString()); return; }
      const o = ws === r.host ? r.guest : r.host; if (o?.readyState === 1) o.send(data.toString());
    });
    ws.on('close', () => { const r = ws.room; if (!r) return; rooms.delete(r.code); for (const p of [r.host, r.guest]) if (p && p !== ws) { tell(p, { t: 'gone' }); p.room = null; p.close(); } });
  });
  // whoever has silently gone is let go
  const beat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, HEARTBEAT); beat.unref();
  http.on('close', () => { clearInterval(beat); for (const ws of wss.clients) ws.terminate(); });
  return rooms;
}
