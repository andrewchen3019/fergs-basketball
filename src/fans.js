// The crowd of Cameron Indoor. No recordings: every voice is made here, a buzzing throat behind a mouth that shapes a
// vowel, and dozens of them together are a crowd. They murmur all the time, louder when it gets exciting, cheer, gasp,
// groan, clap and chant.
const rand = (a, b) => a + Math.random() * (b - a);
const VOWEL = { a: [750, 1200, 2600], e: [560, 1850, 2600], i: [320, 2300, 3000], o: [480, 850, 2500], u: [330, 750, 2300] };
const RATE = 32000;

// n voices; each(voice, i) sets when it sounds; voice.say(t0, t1, pitch0, pitch1, vowel0, vowel1, loud)
function choir(secs, n, each) {
  const c = new OfflineAudioContext(2, Math.ceil(secs * RATE), RATE), all = c.createGain(); all.gain.value = 1; all.connect(c.destination);
  for (let i = 0; i < n; i++) {
    const osc = c.createOscillator(), out = c.createGain(), pan = c.createStereoPanner(), wob = c.createOscillator(), deep = c.createGain(); osc.type = 'sawtooth'; out.gain.value = 0; pan.pan.value = rand(-0.95, 0.95);
    wob.frequency.value = rand(4, 7); deep.gain.value = rand(8, 30); wob.connect(deep).connect(osc.detune); osc.detune.value = 0;
    const size = rand(0.92, 1.18), mouth = [0, 1, 2].map((k) => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'bandpass'; f.Q.value = [6, 9, 9][k]; g.gain.value = [1, 0.55, 0.22][k]; osc.connect(f).connect(g).connect(out); return f; });
    out.connect(pan).connect(all); osc.start(); wob.start();
    each({ say(t0, t1, p0, p1, v0, v1 = v0, loud = 1) {
      t0 = Math.max(0, t0); osc.frequency.setValueAtTime(p0, t0); osc.frequency.exponentialRampToValueAtTime(p1, t1);
      mouth.forEach((f, k) => { f.frequency.setValueAtTime(VOWEL[v0][k] * size, t0); f.frequency.linearRampToValueAtTime(VOWEL[v1][k] * size, t1); });
      const up = Math.min(0.12, (t1 - t0) * 0.3); out.gain.setValueAtTime(0, t0); out.gain.linearRampToValueAtTime(loud, t0 + up); out.gain.setValueAtTime(loud, Math.max(t0 + up, t1 - up * 1.6)); out.gain.linearRampToValueAtTime(0, t1);
    } }, i);
  }
  return { c, all };
}
// hands: short bursts of noise, each clapper a little early or late
function hands(c, to, t, n = 24, loud = 0.5) {
  const b = c.createBuffer(1, RATE * 0.05, RATE), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.exp(-i / (RATE * 0.007));
  for (let i = 0; i < n; i++) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = rand(900, 2100); f.Q.value = 1.1; g.gain.value = loud * rand(0.5, 1); p.pan.value = rand(-0.9, 0.9); s.connect(f).connect(g).connect(p).connect(to); s.start(Math.max(0, t + rand(-0.022, 0.028))); }
}
function hiss(c, to, t, secs, loud, freq = 5200) { const b = c.createBuffer(1, Math.ceil(RATE * secs), RATE), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / x.length); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = loud; s.connect(f).connect(g).connect(to); s.start(t); }
const throat = () => (Math.random() < 0.55 ? rand(120, 200) : rand(210, 340)); // men and women

const MAKE = {
  murmur() { // everybody talking at once; it ends as it begins, to be looped
    const L = 9, r = choir(L, 46, (v) => { let t = rand(0, 0.8); const p = throat() * 0.9; while (t < L - 0.5) { const s = rand(0.09, 0.28), k = 'aeiou'; v.say(t, t + s, p * rand(0.9, 1.25), p * rand(0.8, 1.1), k[Math.floor(Math.random() * 5)], k[Math.floor(Math.random() * 5)], rand(0.3, 1)); t += s + (Math.random() < 0.18 ? rand(0.3, 1.2) : 0.015); } });
    return r;
  },
  cheer() { // yeah! and woo!
    const r = choir(3.4, 70, (v, i) => { const t = rand(0, 0.35), p = throat() * rand(1.3, 1.9), woo = i % 3 === 0; if (woo) v.say(t, t + rand(0.7, 1.7), p * 1.1, p * rand(1.5, 2), 'u', 'u', 1.1); else v.say(t, t + rand(0.9, 2.8), p * 1.15, p * rand(0.75, 1), 'e', 'a', 1); });
    for (let t = 0.25; t < 3; t += 0.075) hands(r.c, r.all, t, 5, 0.55 * (1 - t / 3.4)); hiss(r.c, r.all, 0, 3.2, 0.5, 1700); return r;
  },
  ooh() { return choir(1.8, 54, (v) => { const t = rand(0, 0.12), p = throat() * 1.2; v.say(t, t + rand(0.8, 1.5), p * 1.25, p * 0.8, 'o', 'u', 1); }); },
  aww() { return choir(1.9, 48, (v) => { const t = rand(0, 0.18), p = throat() * 1.05; v.say(t, t + rand(0.9, 1.5), p * 1.1, p * 0.62, 'a', 'o', 0.9); }); },
  // DE-FENSE! (clap clap)
  defense() {
    const B = 0.52, L = B * 16, r = choir(L, 44, (v) => { const p = throat() * 1.15, o = rand(-0.035, 0.05); for (let k = 0; k < 4; k++) { const t = 0.05 + k * B * 4 + o; v.say(t, t + 0.4, p, p * 0.97, 'i', 'i', 1); v.say(t + B, t + B + 0.36, p * 0.86, p * 0.8, 'e', 'e', 1); } });
    for (let k = 0; k < 4; k++) { const t = 0.05 + k * B * 4; hiss(r.c, r.all, t + B - 0.06, 0.1, 0.5, 6000); hiss(r.c, r.all, t + B + 0.34, 0.16, 0.8, 5400); hands(r.c, r.all, t + B * 2, 40, 0.9); hands(r.c, r.all, t + B * 3, 40, 0.9); } return r;
  },
  // LET'S GO DUKE! (clap, clap, clap-clap-clap)
  letsgo() {
    const B = 0.42, L = B * 24, r = choir(L, 44, (v) => { const p = throat() * 1.15, o = rand(-0.035, 0.05); for (let k = 0; k < 3; k++) { const t = 0.05 + k * B * 8 + o; v.say(t, t + 0.26, p, p, 'e', 'e', 1); v.say(t + B, t + B + 0.34, p, p * 0.98, 'o', 'u', 1); v.say(t + B * 2, t + B * 2 + 0.55, p * 0.9, p * 0.78, 'u', 'u', 1.1); } });
    for (let k = 0; k < 3; k++) { const t = 0.05 + k * B * 8; hiss(r.c, r.all, t + 0.25, 0.12, 0.7, 5600); for (const x of [4, 5, 6, 6.5, 7]) hands(r.c, r.all, t + B * x, 40, 0.9); } return r;
  },
};
const LEVEL = { murmur: 0.5, cheer: 0.9, ooh: 0.7, aww: 0.62, defense: 0.62, letsgo: 0.62 };

// `open()` -> [context, where to, the reverb] or null
export function makeFans(open) {
  const bank = {}; let asked = false, bed = null, heat = 0, chantEnds = 0;
  const level = (b, to) => { let top = 0; for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch); for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i])); } for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(ch); for (let i = 0; i < x.length; i++) x[i] *= to / (top || 1); } return b; };
  const fans = {
    bank,
    // made once, one after another, while the first game begins
    async prepare() { if (asked || typeof OfflineAudioContext === 'undefined') return; asked = true; for (const [k, f] of Object.entries(MAKE)) try { bank[k] = level(await f().c.startRendering(), 0.8); } catch (e) { console.warn(`The crowd has no ${k}:`, e); } },
    play(name, vol = 1, rate = 1) {
      const o = open(), b = bank[name]; if (!o || !b) return 0; const [c, to, echo] = o, s = c.createBufferSource(), g = c.createGain(), w = c.createGain(); s.buffer = b; s.playbackRate.value = rate * rand(0.97, 1.03); g.gain.value = LEVEL[name] * vol; w.gain.value = 0.5;
      s.connect(g).connect(to); g.connect(w).connect(echo); s.start(); s.onended = () => { g.disconnect(); w.disconnect(); }; return b.duration / s.playbackRate.value;
    },
    start() {
      this.prepare(); const o = open(); if (!o || bed || !bank.murmur) return; const [c, to, echo] = o, g = c.createGain(), w = c.createGain(); g.gain.value = 0; w.gain.value = 0.4; g.connect(to); g.connect(w).connect(echo);
      const src = [1, 0.93].map((r, i) => { const s = c.createBufferSource(); s.buffer = bank.murmur; s.loop = true; s.loopStart = 0.1; s.loopEnd = bank.murmur.duration - 0.45; s.playbackRate.value = r; s.connect(g); s.start(0, i * 3.7); return s; }); bed = { g, w, src, c };
    },
    stop() { if (!bed) return; const { g, w, src, c } = bed; bed = null; g.gain.setTargetAtTime(0, c.currentTime, 0.3); setTimeout(() => { src.forEach((s) => s.stop()); g.disconnect(); w.disconnect(); }, 1500); },
    // every frame: how exciting it is, 0 to 1
    feel(k, dt) { if (!bed) return; heat += (k - heat) * Math.min(1, dt * (k > heat ? 4 : 0.8)); bed.g.gain.setTargetAtTime(LEVEL.murmur * (0.32 + heat * 0.75), bed.c.currentTime, 0.12); },
    chant(name, now, vol = 0.8) { if (now < chantEnds) return false; const l = this.play(name, vol); if (l) chantEnds = now + l + 1; return !!l; },
  };
  return fans;
}
