// The commentators' voices: recordings (public/commentary, made by tools/gen_commentary.mjs) that are put together to a line, a name
// here and "one for four" there. They are fetched once, kept as they are, and only decoded when they are needed.
export class Booth {
  // open: () => [the sound context, where the voices go], or null while there is no sound yet
  constructor(open, base) { this.open = open; this.base = base; this.index = null; this.ready = new Map(); this.playing = null; }
  load() {
    return (this.asked ??= fetch(`${this.base}index.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(async (index) => {
      this.packs = await Promise.all(index.files.map((f) => fetch(this.base + f).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }))); this.index = index;
    }).catch((e) => { this.asked = null; console.warn('The commentators could not be loaded:', e); }));
  }
  // a name that is only there shouted is used that way
  find(who, clip) { const l = this.index.clips[who]; return l[clip] || l[clip.replace(/\.$/, '!')]; }
  has(who, clips) { return !!this.index && clips.every((c) => this.find(who, c)); }
  // how long it takes to say them, in seconds
  secs(who, clips) { return clips.reduce((n, c) => n + this.find(who, c)[2] + GAP(c), 0); }
  decode(ctx, who, clip) {
    const key = `${who}|${clip}`; let p = this.ready.get(key); this.ready.delete(key);
    if (!p) { const [at, size] = this.find(who, clip); p = ctx.decodeAudioData(this.packs[who].slice(at, at + size)).then(trim); p.catch(() => this.ready.delete(key)); } this.ready.set(key, p); if (this.ready.size > 48) this.ready.delete(this.ready.keys().next().value); return p;
  }
  // say them one after the other. on.start, on.end(whether it was heard to the end); false when it cannot be said this way
  say(who, clips, { start = () => {}, end = () => {} } = {}) {
    const o = this.has(who, clips) && this.open(); if (!o) return false; this.stop(); const [ctx, bus] = o, me = this.playing = { nodes: [], end };
    Promise.all(clips.map((c) => this.decode(ctx, who, c))).then((all) => {
      if (this.playing !== me) return; const g = me.gain = ctx.createGain(); g.connect(bus); let t = ctx.currentTime + 0.02;
      all.forEach(({ buf, a, b }, i) => { const n = ctx.createBufferSource(); n.buffer = buf; n.connect(g); n.start(t, a, b - a); t += b - a + GAP(clips[i]); me.nodes.push(n); });
      me.nodes[me.nodes.length - 1].onended = () => { g.disconnect(); if (this.playing === me) { this.playing = null; end(true); } }; start(t - ctx.currentTime);
    }).catch(() => { if (this.playing === me) { this.playing = null; end(false); } }); return true;
  }
  // cut off, softly enough not to click
  stop() { const me = this.playing; if (!me) return; this.playing = null; if (me.gain) { const { context: c } = me.gain; me.gain.gain.setTargetAtTime(0, c.currentTime, 0.025); for (const n of me.nodes) { try { n.stop(c.currentTime + 0.15); } catch { /* it was over */ } } } }
}
// the breath after a piece: hardly any before the rest of a score, more after a sentence
const GAP = (clip) => (/^[A-Z][a-z-]+$/.test(clip) ? 0.02 : / for [a-z]+$/.test(clip) ? 0.09 : /\.\.\.$/.test(clip) ? 0.16 : /!$/.test(clip) ? 0.13 : 0.17);
// decoders leave some silence at both ends of an mp3
function trim(buf) { const x = buf.getChannelData(0), n = x.length; let a = 0, b = n; while (a < n && Math.abs(x[a]) < 0.004) a++; while (b > a && Math.abs(x[b - 1]) < 0.004) b--; return { buf, a: Math.max(0, a / buf.sampleRate - 0.004), b: Math.min(n, b) / buf.sampleRate + 0.004 }; }
