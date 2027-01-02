// The game's sound: recordings from the field (public/sounds, credits beside them) placed in a
// 3D world. Everything with a place in a scene is heard from its direction through a head model (HRTF),
// loses its highs with distance, is muffled by the walls in between, and rings in the room around the
// listener. Each scene hands over what can be heard there (see `scene` below); ROOMS in acoustics.js has
// the rooms.
import SOUNDS from './sounds.json';
import { ROOMS, impulse, roomSounds } from './acoustics.js';
import { jukebox } from './music.js';
import { makeFans } from './fans.js';
import { Booth } from './booth.js';

let ctx = null;
// the busses: `out` is the open air, muffled indoors; `room` the tone of the room; `sfx` everything close by
let master = null, world = null, music = null, sfx = null, out = null, outTone = null, roomBus = null, send = null, wets = null;
let muted = false, unlocked = false;
const MASTER = 0.72;
const MAX_VOICES = 28; // one-shots at once; the quiet ones are dropped first

const rand = (a, b) => a + Math.random() * (b - a);
const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const ease = (param, v, t = 0.15) => param.setTargetAtTime(v, ctx.currentTime, t);

function ensure() {
  if (!unlocked) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = gain(muted ? 0 : MASTER);
    // gentle glue, then a limiter so an eruption beside a gunfight doesn't clip
    const comp = ctx.createDynamicsCompressor(), lim = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.knee.value = 14; comp.ratio.value = 2.2; comp.attack.value = 0.012; comp.release.value = 0.25;
    lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.12;
    master.connect(comp).connect(lim).connect(ctx.destination);
    music = gain(); music.connect(master);
    world = gain(); world.connect(master); // everything but the music: it falls silent when Fergs dies
    sfx = gain(); sfx.connect(world);
    roomBus = gain(); roomBus.connect(world);
    out = gain(); outTone = filt('lowpass', 20000, 0.5); out.connect(outTone).connect(world);
    // two reverbs, so one room can fade into the next
    send = gain();
    wets = [0, 1].map(() => { const c = ctx.createConvolver(), into = gain(0), g = gain(0); send.connect(into).connect(c).connect(g).connect(world); return { c, into, g, name: null }; });
    load(CORE);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// ------------------------------------------------------------------ the recordings
const CORE = ['step_wood', 'step_metal', 'click', 'clink', 'cloth', 'croak', 'thump', 'glock', 'jingle', 'roar', 'horn']; // always at hand
const bank = {}, asked = {}; // decoded sounds, and the promises of those on their way
function load(names) {
  return Promise.all([...new Set(names)].map((n) => (asked[n] ||= fetch(`${import.meta.env.BASE_URL}sounds/${n}.mp3`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((d) => ctx.decodeAudioData(d))
    .then((b) => {
      if (!asked[n]) return; // no longer wanted
      // decoders keep a different amount of an mp3's padding: measure where the first take begins
      const x = b.getChannelData(0), lead = SOUNDS[n].lead || 0;
      let i = Math.floor(lead * b.sampleRate * 0.9); const last = i + b.sampleRate * 0.08;
      while (i < last && Math.abs(x[i]) < 0.004) i++;
      bank[n] = { buf: b, shift: Math.max(lead, i / b.sampleRate - 0.003) };
    })
    .catch((e) => { delete asked[n]; console.warn(`Sound ${n} could not be loaded:`, e); }))));
}
// forget what the new scene has no use for: decoded, a minute of sound is 10 MB
function keepOnly(names) { const keep = new Set([...CORE, ...names]); for (const n of Object.keys(asked)) if (!keep.has(n)) { delete asked[n]; delete bank[n]; } }

// ------------------------------------------------------------------ hearing
const ear = { x: 0, y: 0, z: 0 }, facing = { x: 0, z: -1 };
// how far to the right of the listener a place is: -1 (left) to 1
const rightOf = (p) => { const x = p.x - ear.x, z = p.z - ear.z; return (x * -facing.z + z * facing.x) / ((Math.hypot(x, z) + 0.4) * (Math.hypot(facing.x, facing.z) || 1)); };
const distance = (p) => Math.hypot(p.x - ear.x, p.y - ear.y, p.z - ear.z);
function placeAt(node, p, t = 0) {
  if (node.positionX) {
    if (t) { ease(node.positionX, p.x, t); ease(node.positionY, p.y, t); ease(node.positionZ, p.z, t); } else { node.positionX.value = p.x; node.positionY.value = p.y; node.positionZ.value = p.z; }
  } else node.setPosition(p.x, p.y, p.z);
}
// air soaks up the highs over a distance; a wall takes nearly all of them
const WALL = [[1, 20000], [0.5, 1100], [0.3, 600], [0.18, 380]];
const airCut = (d) => 20000 / (1 + (d / 45) ** 1.4);
// where a sound ends up: tone -> head -> bus, and a send to the reverb that fades less with distance
// than the sound itself, which is what makes far things sound far
function spot(p, { ref = 2, bus = sfx, walls = null, wet = 1, rolloff = 1, hrtf = true }) {
  const d = distance(p), [wg, wc] = WALL[walls ?? S?.world?.walls?.(p) ?? 0];
  const tone = filt('lowpass', Math.min(wc, airCut(d)), 0.5), level = gain(wg), pan = ctx.createPanner(), rev = gain(wet * echoOf(d, ref) * through(bus));
  pan.panningModel = hrtf ? 'HRTF' : 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = ref; pan.rolloffFactor = rolloff; pan.maxDistance = 1e5;
  placeAt(pan, p);
  tone.connect(level); level.connect(pan).connect(bus); level.connect(rev).connect(send);
  return { in: tone, tone, level, pan, rev, ref, wet, free() { pan.disconnect(); rev.disconnect(); } };
}
// indoors, what is outside barely sets the room ringing
const through = (bus) => (bus === out && indoors() ? ROOMS[S.at].leak[0] * 0.25 : 1);
const echoOf = (d, ref) => Math.pow(ref / Math.max(ref, d), 0.6);

let live = 0;
// Play one take of a recording. With `at` it comes from that place in the scene (heard at full loudness
// up to `ref` metres away), without it from right here. `outside`: it is part of the open air.
function play(name, { at = null, vol = 1, rate = 1, vary = 0.05, take = null, ref = 2, far = 90, delay = 0, bus = sfx, wet = 1, cut = 0, low = 0, len = 0, attack = 0.002, bend = 0, walls = null, rolloff = 1, path = null, outside = false } = {}) {
  if (!ensure() || muted) return null;
  if (outside) { bus = out; if (indoors()) walls = 0; } // the walls of the room already muffle all of the open air
  const s = bank[name];
  if (!s) { load([name]); return null; }
  const d = at ? distance(at) : 0;
  if (d > far || live >= MAX_VOICES || (live > MAX_VOICES * 0.7 && (vol * ref) / Math.max(ref, d) < 0.12)) return null;
  const T = SOUNDS[name].takes, i = take ?? pickTake(name, T.length), [start, dur] = T[i % T.length];
  const r = rate * (1 + rand(-vary, vary)), t0 = ctx.currentTime + delay, secs = Math.min(len || 1e9, dur / r);
  const src = ctx.createBufferSource(), env = gain(0);
  src.buffer = s.buf; src.playbackRate.value = r;
  if (bend) src.playbackRate.exponentialRampToValueAtTime(r * bend, t0 + secs);
  env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(vol, t0 + attack);
  env.gain.setValueAtTime(vol, t0 + Math.max(attack, secs - 0.03 - (len ? 0.12 : 0))); env.gain.linearRampToValueAtTime(0, t0 + secs);
  let node = src;
  if (cut) node = node.connect(filt('lowpass', cut));
  if (low) node = node.connect(filt('highpass', low));
  node.connect(env);
  let place = null, side = null;
  if (at) {
    place = spot(at, { ref, bus, walls, wet, rolloff }); env.connect(place.in);
    if (path && place.pan.positionX) for (const c of ['x', 'y', 'z']) { // it moves there while it plays
      const P = place.pan[`position${c.toUpperCase()}`];
      P.setValueAtTime(at[c], t0); P.linearRampToValueAtTime(path[c], t0 + secs);
    }
  } else { side = gain(wet); env.connect(bus); env.connect(side).connect(send); }
  live++;
  src.onended = () => { live--; setTimeout(() => { env.disconnect(); place?.free(); side?.disconnect(); }, 60); };
  src.start(t0, s.shift + start, dur); src.stop(t0 + secs + 0.05);
  return { src, env, place, secs };
}
// never the same take twice running
const lastTake = {};
function pickTake(name, n) { let i = Math.floor(Math.random() * n); if (n > 1 && i === lastTake[name]) i = (i + 1) % n; return (lastTake[name] = i); }

// A loop with a start and an end. `offset` 0..1 is where in the recording it begins.
function loop(name, { vol = 1, rate = 1, cut = 0, bus = sfx, at = null, pan = 0, ref = 3, wet = 0.5, fade = 1.2, offset = Math.random() } = {}) {
  const s = bank[name], { loop: secs, pad } = SOUNDS[name], src = ctx.createBufferSource(), g = gain(0), tone = filt('lowpass', cut || 20000, 0.5);
  src.buffer = s.buf; src.loop = true; src.loopStart = pad; src.loopEnd = pad + secs; src.playbackRate.value = rate;
  src.connect(tone).connect(g);
  const L = { src, g, tone, name, vol, place: null };
  if (at) { L.place = spot(at, { ref, bus, wet, walls: 0 }); g.connect(L.place.in); } else {
    let last = g;
    if (pan && ctx.createStereoPanner) { last = ctx.createStereoPanner(); last.pan.value = pan; g.connect(last); }
    last.connect(bus); L.last = last;
  }
  ease(g.gain, vol, fade / 3);
  src.start(0, pad + offset * secs);
  L.set = (v, t = 0.3) => { if (Math.abs(v - L.vol) > 0.004) { L.vol = v; ease(g.gain, v, t); } };
  L.stop = (t = 0.6) => { ease(g.gain, 0, t / 3); src.stop(ctx.currentTime + t + 0.2); src.onended = () => { g.disconnect(); L.last?.disconnect(); L.place?.free(); }; };
  return L;
}
// A bed all round the listener: the same recording twice, from different moments and at slightly
// different speeds, one for each ear, so it is wide and never repeats
class Bed {
  constructor([name, vol, o = {}], bus) { Object.assign(this, { name, vol, bus, o, k: 1, gust: 1, next: 0, L: null }); }
  tick(now) {
    if (!bank[this.name]) return;
    if (!this.L) {
      const p = { vol: 0, cut: this.o.cut, bus: this.bus, wet: 0 }, r = this.o.rate || 1, u = Math.random();
      this.L = [loop(this.name, { ...p, rate: r, pan: -0.85, offset: u }), loop(this.name, { ...p, rate: r * 0.968, pan: 0.85, offset: (u + 0.45) % 1 })];
    }
    // gusts: the loudness wanders between two bounds
    if (this.o.gust && now > this.next) { this.gust = rand(...this.o.gust); this.next = now + (this.o.every || 3) * rand(0.6, 1.6); this.move = (this.o.every || 3) * 0.45; }
    const v = Math.max(0, this.vol * this.k * this.gust * 0.75);
    for (const l of this.L) l.set(v, this.move || 0.5);
  }
  tune({ vol, rate, cut }) {
    if (vol !== undefined) this.k = vol;
    if (this.L) this.L.forEach((l, i) => { if (rate) ease(l.src.playbackRate, rate * (i ? 0.968 : 1), 0.4); if (cut) ease(l.tone.frequency, cut, 0.4); });
  }
  stop(t) { this.L?.forEach((l) => l.stop(t)); this.L = null; this.dead = true; }
}

// ------------------------------------------------------------------ the scene being heard
let S = null;
const MAX_EMITTERS = 9; // the nearest ones are played
function tick() {
  if (!S || !ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  for (const b of S.out) b.tick(now);
  for (const b of S.room) b.tick(now);
  // steady sounds with a place: only those near enough to be heard
  const near = [];
  for (const e of S.emitters) {
    e.d = distance(e.at);
    e.want = e.d < (e.far || 40) * (e.L ? 1.1 : 1) && bank[e.name] ? (e.vol ?? 1) * (e.level ? e.level() : 1) : 0;
    if (e.want > 0.005) near.push(e);
  }
  near.sort((a, b) => b.want * (b.ref || 3) / Math.max(b.ref || 3, b.d) - a.want * (a.ref || 3) / Math.max(a.ref || 3, a.d));
  const on = new Set(near.slice(0, MAX_EMITTERS));
  for (const e of S.emitters) {
    if (!on.has(e)) { if (e.L) { e.L.stop(0.8); e.L = null; } continue; }
    const fade = Math.min(1, ((e.far || 40) * 1.1 - e.d) / ((e.far || 40) * 0.25)); // no edge where it starts
    if (!e.L) { e.L = loop(e.name, { at: e.at, vol: 0, rate: e.rate, cut: e.cut, ref: e.ref || 3, bus: e.out ? out : sfx, wet: e.wet ?? 0.6 }); e.wallT = 0; }
    e.L.set(e.want * Math.max(0, fade), 0.2);
    const P = e.L.place;
    placeAt(P.pan, e.at, 0.08);
    ease(P.rev.gain, P.wet * echoOf(e.d, P.ref) * through(e.out ? out : sfx), 0.2);
    if (now > e.wallT) { // a few times a second is enough for walls
      e.wallT = now + 0.35;
      const [wg, wc] = WALL[e.walls ?? (e.out && indoors() ? 0 : S.world?.walls?.(e.at) ?? 0)];
      ease(P.level.gain, wg, 0.12); ease(P.tone.frequency, Math.min(wc, airCut(e.d)), 0.12);
    }
  }
  // now and then: a horn, an owl, a creak
  for (const e of S.events) {
    if (e.next === undefined) e.next = now + rand(e.first ?? e.every[0] * 0.4, e.every[1]);
    if (now >= e.next) { if (!muted) e.run(); e.next = now + rand(...e.every); }
  }
}
// somewhere around the listener, for sounds from out of sight
const around = (near, far, up = 4) => { const a = Math.random() * Math.PI * 2, d = rand(near, far); return { x: ear.x + Math.cos(a) * d, y: ear.y + rand(0, up), z: ear.z + Math.sin(a) * d }; };

function setRoom(name) {
  const R = ROOMS[name];
  if (!S || S.at === name) return;
  S.at = name;
  // fade over to the other reverb
  const [a, b] = wets[0].on ? wets : [wets[1], wets[0]];
  if (b.name !== name) { b.c.buffer = (irs[name] ||= impulse(ctx, R)); b.name = name; }
  b.on = true; a.on = false;
  ease(b.into.gain, 1, 0.08); ease(b.g.gain, R.wet * 2.2, 0.12);
  ease(a.into.gain, 0, 0.08); ease(a.g.gain, 0, 0.35);
  ease(out.gain, R.leak[0], 0.3); ease(outTone.frequency, R.leak[1], 0.25);
  for (const o of S.room) o.stop(1.2);
  S.room = (R.beds || []).map((o) => new Bed(o, roomBus));
}
const irs = {};
const indoors = () => !!S?.at && ROOMS[S.at].leak[0] < 1;

// ------------------------------------------------------------------ chimes and music
const GLOCK = 787.7; // what the recorded note sounds at, in Hz
const glock = (freq, delay = 0, vol = 0.3, o = {}) => play('glock', { rate: freq / GLOCK, vol: vol * rand(0.85, 1.1), delay, vary: 0, wet: 0.7, ...o });
// the crowd's voices (see fans.js)
const fans = makeFans(() => (ensure() && ctx.state === 'running' ? [ctx, world, send] : null));
// the commentators (see booth.js), past the room: they sit at a microphone
let desk = null, voices = 1; try { const v = parseFloat(localStorage.getItem('fergs-commentary-volume')); if (v >= 0 && v <= 2) voices = v; } catch { /* as loud as they were made */ }
const booth = new Booth(() => { if (!ensure() || ctx.state !== 'running') return null; if (!desk) { desk = gain(1.15 * voices); desk.connect(master); } return [ctx, desk]; }, `${import.meta.env.BASE_URL}commentary/`);
const box = jukebox(() => (ensure() ? [ctx, music] : null));

// how a surface sounds underfoot: [recording, loudness, speed] layers
const layers = (surf) => [[surf, 1, 1]];

export const audio = {
  unlock() { unlocked = true; ensure(); box.wake(); },
  // The page is out of sight (another app, a locked phone): not a sound until it is back
  rest(on) {
    if (!ctx) return;
    box.rest(on);
    if (on) { ctx.suspend(); } else ctx.resume();
  },
  toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : MASTER; return muted; },
  // how loud the commentators are: 0 to 2, 1 is as they were recorded
  get commentary() { return voices; },
  set commentary(v) { voices = Math.round(Math.min(2, Math.max(0, v)) * 10) / 10; if (desk) ease(desk.gain, 1.15 * voices, 0.04); try { localStorage.setItem('fergs-commentary-volume', voices); } catch { /* not kept */ } },
  get muted() { return muted; },
  play, // for the scenes' own sounds
  around,
  fans,
  booth,
  // the music makes room for the commentator
  duck(on) { if (!music) return; ease(music.gain, on ? 0.4 : 1, on ? 0.1 : 0.5); if (S) ease(world.gain, on ? 0.72 : 1, on ? 0.12 : 0.5); },

  // -------------------------------------------------------------- places
  // Where the listener is and which way they look. `forward` need not be level.
  listen(p, forward) {
    Object.assign(ear, { x: p.x, y: p.y, z: p.z });
    if (!ctx) return;
    const l = ctx.listener;
    if (l.positionX) {
      const t = 0.03;
      ease(l.positionX, p.x, t); ease(l.positionY, p.y, t); ease(l.positionZ, p.z, t);
      ease(l.forwardX, forward.x, t); ease(l.forwardY, forward.y, t); ease(l.forwardZ, forward.z, t);
    } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0); }
    facing.x = forward.x; facing.z = forward.z;
  },
  // Start a scene's soundscape, fading out the last one:
  //   key       whose it is; starting the same one again does nothing
  //   rooms     the ROOMS it has; the first one is where it starts
  //   out       beds of the open air: [[sound, loudness, {gust: [lo, hi], every, rate, cut}], ...]
  //   emitters  steady sounds with a place: {name, at, vol, ref, far, out, level()}; `at` may move
  //   events    {every: [least, most] seconds, run()}
  //   sounds    whatever else it plays
  //   world     {walls(p)}: how many walls (0 to 3) stand between p and the listener
  scene(spec) {
    if (!ensure() || S?.key === spec.key) return;
    const { key, rooms, world, emitters = [], events = [], sounds = [] } = spec;
    this.stopScene();
    const names = [...sounds, ...roomSounds(rooms), ...(spec.out || []).map((b) => b[0]), ...emitters.map((e) => e.name)];
    keepOnly([...names, 'glock']); load(names);
    S = { key, world, room: [], out: (spec.out || []).map((b) => new Bed(b, out)), emitters, events, at: null };
    setRoom(rooms[0]);
    S.timer = setInterval(tick, 60);
  },
  stopScene() {
    if (!S) return;
    const o = S; S = null;
    clearInterval(o.timer);
    for (const b of [...o.out, ...o.room]) b.stop(1.2);
    for (const e of o.emitters) { e.L?.stop(0.8); e.L = null; }
  },
  room(name) { if (ensure()) setRoom(name); },
  // retune one of the scene's beds as it goes on: loudness, speed and brightness
  bed(name, o) { S?.out.find((b) => b.name === name)?.tune(o); },

  // -------------------------------------------------------------- music
  // The playlist (see music.js) plays on from place to place: 'home' in full, 'play' softly
  jukebox: box,
  startMusic(kind = 'home') { if (world) { world.gain.cancelScheduledValues(ctx.currentTime); ease(world.gain, 1, 0.3); } box.start(kind); },
  stopMusic() { box.stop(); },

  // -------------------------------------------------------------- on foot
  // A step of Fergs (no `at`), or of somebody heavier over there
  footstep(surf, vol = 1, { at = null, rate = 1, ref = 2 } = {}) {
    for (const [s, v, r] of layers(surf)) play(`step_${s}`, { vol: v * vol * 0.44 * rand(0.8, 1.1), rate: r * rate, vary: 0.07, at, ref, far: 34, wet: 0.8 });
  },
  jump() { play('cloth', { vol: 0.22, rate: 1.25 }); if (Math.random() < 0.45) play('croak', { vol: 0.1, rate: 1.35, len: 0.2 }); },
  land(surf, vol = 1) { this.footstep(surf, 1.25 * vol, { rate: 0.92 }); play('thump', { vol: 0.2 * vol, rate: 0.85, cut: 600 }); },
  knock(power) { play('click', { vol: 0.12 + power * 0.3, rate: 0.62, vary: 0.1 }); },
  // basketball: the ball on the maple, on the iron and on the glass, through the net; the crowd and the buzzer
  dribble(at, power) { play('thump', { at, vol: 0.25 + power * 0.5, rate: 1.7, cut: 1500, ref: 4, far: 60, wet: 1.4, vary: 0.05 }); play('step_wood', { at, vol: 0.12 + power * 0.25, rate: 0.75, ref: 4, far: 60 }); },
  rim(at, power) { play('step_metal', { at, vol: 0.3 + power * 0.6, rate: 0.8, ref: 5, far: 60, vary: 0.06 }); play('clink', { at, vol: 0.06 + power * 0.12, rate: 0.55, ref: 5, far: 60 }); },
  backboard(at, power) { play('thump', { at, vol: 0.3 + power * 0.5, rate: 1.25, cut: 2400, ref: 5, far: 60 }); },
  reach() { play('cloth', { vol: 0.6, rate: 1.25 }); play('step_wood', { vol: 0.4, rate: 1, vary: 0.1 }); }, // a hand goes out, and a foot with it
  slap() { play('click', { vol: 0.5, rate: 0.9 }); play('cloth', { vol: 0.6, rate: 2 }); },
  swing() { play('cloth', { vol: 0.35, rate: 1.7 }); play('step_wood', { vol: 0.25, rate: 1.3, vary: 0.1 }); },
  swish(at) { play('cloth', { at, vol: 0.9, rate: 1.5, ref: 5, far: 60, wet: 1.2 }); },
  crowd(at, joy) { for (let i = 0; i < 7; i++) play('roar', { at: { x: at.x - 14 + i * 4, y: at.y + 2, z: at.z + (i % 2 ? 13 : -13) }, vol: 0.16 + joy * 0.14, rate: 1.35 + i * 0.09, cut: 2600, ref: 8, far: 80, vary: 0.1, delay: i * 0.035, walls: 0 }); [784, 988, 1175].forEach((f, i) => glock(f, 0.1 + i * 0.09, 0.22 * joy)); },
  // the referee: two high notes that beat against each other, and the pea in it
  whistle() {
    if (!ctx) return; const t = ctx.currentTime, g = gain(0), trill = ctx.createOscillator(), depth = gain(0.35), body = gain(0.65); trill.frequency.value = 38; trill.connect(depth).connect(body.gain); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.02); g.gain.setValueAtTime(0.1, t + 0.42); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.6);
    body.connect(g).connect(world); trill.start(t); trill.stop(t + 0.62); for (const f of [2350, 2920]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.linearRampToValueAtTime(f, t + 0.05); o.connect(body); o.start(t); o.stop(t + 0.62); }
  },
  buzzer(vol = 0.35) { play('horn', { vol, rate: 0.7 }); },
  click() { play('click', { vol: 0.4 }); },

  success() { play('jingle', { vol: 0.5 }); [523.3, 659.3, 784, 1046.5, 1568].forEach((f, i) => glock(f * (i < 4 ? 2 : 1), 0.05 + i * 0.14, 0.34)); play('jingle', { vol: 0.4, delay: 0.75, rate: 0.95 }); },
};
