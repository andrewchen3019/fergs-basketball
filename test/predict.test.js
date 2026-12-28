import test from 'node:test';
import assert from 'node:assert/strict';
import { Buttons, Remote, Feed, pack } from '../src/net.js';
import { InOrder } from '../src/direct.js';
import { Predictor } from '../src/predict.js';
import { Versus, STILL } from '../src/versus.js';

// host and guest with `way` frames between them; keys(i) are the guest's buttons
function play(frames, way, keys, { set, jitter = 0, each } = {}) {
  const dt = 1 / 60, host = new Versus(() => 0.5), guest = new Versus(), feed = new Feed(), far = new Remote(), pred = new Predictor(), up = [], down = []; let i = 0, clock = 0, lastUp = 0, lastDown = 0;
  host.reset('D'); host.phase = 'play'; host.F.v = 6; set?.(host); guest.reset('D');
  const late = () => way + (jitter ? (i * 7) % (jitter + 1) : 0);
  const out = new Buttons({ send: (m) => { lastUp = Math.max(lastUp, i + late()); up.push([lastUp, m]); } });
  for (; i < frames; i++) {
    const inp = { ...STILL, ...keys(i) }, at = out.send(dt, inp); pred.note(at, dt, { ...inp, held: out.held });
    while (up.length && up[0][0] <= i) far.push(up.shift()[1]);
    host.update(dt, { F: STILL, D: far.take(dt) }); clock += dt; lastDown = Math.max(lastDown, i + late());
    down.push([lastDown, { at: clock, match: pack(host.state()), events: [], live: true, ack: far.ack }]);
    while (down.length && down[0][0] <= i) feed.push(down.shift()[1]);
    const { at: a } = feed.advance(dt, guest); if (!a) continue; const raw = { ...guest.D };
    pred.apply(dt, guest, feed.last); each?.(i, { host, guest, raw, pred });
  }
  return { host, guest, feed, pred };
}

test('the guest sees his own first step at once, not after the way there and back', () => {
  let own = 0, bare = 0;
  play(120, 6, (i) => (i >= 60 ? { v: 1 } : {}), { each: (i, { guest, raw }) => { if (!own && guest.D.v > 0.02) own = i; if (!bare && raw.v > 0.02) bare = i; } });
  assert.ok(own - 60 <= 3, `${own - 60} frames`); assert.ok(bare - 60 >= 13, `${bare - 60} frames without it`);
});

test('running about, he moves smoothly and ends up where the host has him', () => {
  for (const jitter of [0, 4]) {
    let was = null, most = 0;
    const { host, guest } = play(420, 5, (i) => (i < 30 || i > 360 ? {} : { u: Math.sign(Math.sin(i / 25)), v: Math.sign(Math.cos(i / 40)), sprint: i % 100 < 40, steal: i % 90 === 10 }), { jitter, each: (i, { guest: { D } }) => { if (was && i > 30) most = Math.max(most, Math.hypot(D.u - was.u, D.v - was.v)); was = D; } });
    assert.ok(Math.hypot(host.D.u - guest.D.u, host.D.v - guest.D.v) < 0.02); assert.ok(most < 0.3, `${most} m in one frame`);
  }
});

test('his jump shot rises at once and is let go once', () => {
  let up = 0; const { host, guest } = play(260, 6, (i) => ({ shoot: i >= 60 && i < 93 }), { each: (i, { guest: g }) => { if (!up && g.charge > 0) up = i; } });
  assert.ok(up - 60 <= 2, `${up - 60}`); assert.equal(host.last, 'good'); assert.deepEqual(guest.score, host.score); assert.ok(host.score.D > 0);
});

test('without word from the host he does not run off', () => {
  const p = new Predictor(), h = new Versus(() => 0.5); h.reset('D'); h.phase = 'play'; const last = { live: true, ack: 0, match: h.state() }, start = h.D.v; let m;
  for (let i = 0; i < 200; i++) { p.note(i / 60, 1 / 60, { ...STILL, v: 1, held: 0 }); m = new Versus(); Object.assign(m, structuredClone(h.state())); p.apply(1 / 60, m, last); }
  assert.ok(Math.abs(m.D.v - start) < 0.05);
});

test('messages by two ways come in order, once, and a lost one does not stop the rest', async () => {
  const got = [], o = new InOrder((m) => got.push(m.n), 20);
  for (const n of [1, 3, 2, 2, 4, 6, 7]) o.take({ n }); assert.deepEqual(got, [1, 2, 3, 4]);
  await new Promise((f) => setTimeout(f, 50)); assert.deepEqual(got, [1, 2, 3, 4, 6, 7]); o.take({ n: 8 }); assert.equal(got.at(-1), 8); o.stop();
});
