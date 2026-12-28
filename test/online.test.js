import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { attachRooms, lanAddress } from '../server/rooms.js';
import { Buttons, Remote, Feed, pack } from '../src/net.js';
import { Versus, STILL } from '../src/versus.js';

async function server(t) {
  const http = createServer(); const rooms = attachRooms(http), clients = []; http.listen(0, '127.0.0.1'); await once(http, 'listening');
  t.after(() => { clients.forEach((ws) => ws.terminate()); http.close(); });
  const join = async () => {
    const ws = new WebSocket(`ws://127.0.0.1:${http.address().port}/play`), inbox = [], waiting = []; clients.push(ws);
    ws.on('message', (d) => { const m = JSON.parse(d); waiting.length ? waiting.shift()(m) : inbox.push(m); });
    await once(ws, 'open'); return { ws, say: (m) => ws.send(JSON.stringify(m)), next: () => (inbox.length ? Promise.resolve(inbox.shift()) : new Promise((f) => waiting.push(f))) };
  };
  return { rooms, join };
}

test('two players meet in a room, hear each other, and nobody else gets in', async (t) => {
  const { rooms, join } = await server(t), [a, b, c] = await Promise.all([join(), join(), join()]);
  a.say({ t: 'create' }); const { code } = await a.next(); assert.match(code, /^[A-Z]{4}$/);
  c.say({ t: 'join', code: 'AAAA' }); assert.deepEqual(await c.next(), { t: 'error', why: 'none' });
  b.say({ t: 'join', code: code.toLowerCase() }); assert.equal((await a.next()).t, 'start'); assert.equal((await b.next()).t, 'start');
  c.say({ t: 'join', code }); assert.deepEqual(await c.next(), { t: 'error', why: 'taken' });
  a.say({ t: 's', n: 1 }); assert.deepEqual(await b.next(), { t: 's', n: 1 });
  b.say({ t: 'i', n: 2 }); assert.deepEqual(await a.next(), { t: 'i', n: 2 });
  b.ws.close(); assert.equal((await a.next()).t, 'gone'); assert.equal(rooms.size, 0);
});

test('a quick tap survives arriving all at once', () => {
  const sent = [], out = new Buttons({ send: (m) => sent.push(m) }), dt = 1 / 60;
  out.send(dt, STILL); out.send(dt, { ...STILL, shoot: true }); out.send(dt, { ...STILL, shoot: true, steal: true }); out.send(dt, STILL);
  const far = new Remote(); sent.forEach((m) => far.push(m));
  const got = [far.take(dt), far.take(dt), far.take(dt)];
  assert.deepEqual(got.map((x) => x.shoot), [true, false, false]); assert.equal(got.filter((x) => x.steal).length, 1);
});

test('nonsense from the other end does no harm', () => {
  const far = new Remote(); far.push({ t: 'i', u: 1e9, v: 'x', held: -5, steals: null, shoot: 'yes' });
  const x = far.take(0.02); assert.equal(x.u, 1); assert.equal(x.v, 0); assert.equal(x.held, 0); assert.equal(x.steal, false);
  const m = new Versus(); m.reset('D'); for (let i = 0; i < 200; i++) m.update(0.016, { F: STILL, D: x }); assert.ok(Number.isFinite(m.D.u) && Number.isFinite(m.ball.y));
});

test('the guest sees the same match, and hears everything once', () => {
  const host = new Versus(), guest = new Versus(), feed = new Feed(); host.reset('D'); guest.reset('D');
  const dt = 1 / 60, told = [], heard = []; let clock = 0, wire = [];
  for (let i = 0; i < 1500; i++) {
    const hold = i % 200 > 100 && i % 200 < 135; clock += dt;
    host.update(dt, { F: { ...STILL, u: Math.sin(i / 50), v: Math.cos(i / 70), shoot: hold }, D: { ...STILL, u: -Math.cos(i / 60), v: Math.sin(i / 40), shoot: hold } });
    told.push(...host.events.map((e) => e[0])); wire.push({ due: i + 3 + (i % 5), m: { t: 's', at: clock, match: pack(host.state()), events: pack(host.events) } }); host.events.length = 0;
    // in order, but unevenly
    while (wire.length && wire[0].due <= i) feed.push(wire.shift().m);
    heard.push(...feed.advance(dt, guest).events.map((e) => e[0]));
  }
  wire.forEach((w) => feed.push(w.m)); for (let i = 0; i < 60; i++) heard.push(...feed.advance(dt, guest).events.map((e) => e[0]));
  assert.ok(told.length > 10); assert.deepEqual(heard, told); assert.deepEqual(guest.score, host.score); assert.ok(Math.abs(guest.D.u - host.D.u) < 0.01);
});

test('the link names this computer on the network, not a VPN, and only if others can reach it', () => {
  const on = (address) => ({ address: () => ({ address }) }), a = (address, internal = false) => [{ family: 'IPv4', address, internal }];
  const nets = { lo0: a('127.0.0.1', true), utun3: a('10.8.0.2'), docker0: a('172.17.0.1'), en0: a('10.0.0.5') };
  assert.equal(lanAddress(on('0.0.0.0'), nets), '10.0.0.5'); assert.equal(lanAddress(on('::'), nets), '10.0.0.5');
  assert.equal(lanAddress(on('127.0.0.1'), nets), null); assert.equal(lanAddress(on('::'), { lo0: nets.lo0 }), null);
});
