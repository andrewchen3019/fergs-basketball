// Records the commentators with ElevenLabs: node tools/gen_commentary.mjs [--budget 500] [--dry] [--redo "Boom! Get out of the way!"]
// Only what src/lines.js needs and is not there yet is recorded, the most needed first, so it can be run again after a line was
// changed, or with a new month's credits. Needs ffmpeg and the key in ELEVENLABS_API_KEY (behind a proxy also NODE_USE_ENV_PROXY=1).
// It writes public/commentary: the recordings of each commentator one after the other in one mp3, and index.json, which says where each is.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { script } from './commentary_script.mjs';

const WHO = [
  { file: 'play-by-play', voice: 'pNInz6obpgDQGcFmaJgB', model: 'eleven_v4', cost: 1, stability: 0.35 }, // Adam
  { file: 'analyst', voice: 'pqHfZKP75CvOlQylNhV4', model: 'eleven_v4_turbo', cost: 0.5, stability: 0.4 }, // Bill
];
const TAG = { shouting: '[shouting]', excited: '[excited]', annoyed: '[annoyed]', angry: '[angry]', calm: '' }, LOUD = { shouting: -16, excited: -17.5, angry: -17, annoyed: -18.5, calm: -19 }; // the mood, and how loud (dB)
const RATE = 44100, OUT = new URL('../public/commentary/', import.meta.url).pathname, arg = (k) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const ff = (args, input) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...args], { input, maxBuffer: 1 << 28 }); if (r.status) throw new Error(`ffmpeg: ${r.stderr}`); return r.stdout; };

const index = existsSync(`${OUT}index.json`) ? JSON.parse(readFileSync(`${OUT}index.json`)) : { clips: [{}, {}] }, packs = WHO.map((w) => (existsSync(`${OUT}${w.file}.mp3`) ? readFileSync(`${OUT}${w.file}.mp3`) : Buffer.alloc(0)));
const have = WHO.map((_, i) => new Map(Object.entries(index.clips[i]).map(([text, [at, size, secs]]) => [text, { data: packs[i].subarray(at, at + size), secs }])));
const wanted = script(), redo = arg('--redo'), missing = wanted.filter((c) => !have[c.who].has(c.text) || c.text === redo);

// several lines of one mood in one request: one tag, and they sound alike
const groups = []; for (const c of missing) { let g = groups.find((x) => x.who === c.who && x.mood === c.mood && x.rank === c.rank && /^to /.test(x.lines[0]) === /^to /.test(c.text) && x.lines.length < 8 && x.lines.join('').length + c.text.length < 330); if (!g) groups.push((g = { who: c.who, mood: c.mood, rank: c.rank, lines: [] })); g.lines.push(c.text); }
const textOf = (g) => `${TAG[g.mood]} ${g.lines.join('\n\n')}`.trim(), price = (g) => Math.ceil(textOf(g).length * WHO[g.who].cost);
console.log(`${wanted.length} recordings, ${missing.length} missing: ${groups.reduce((n, g) => n + price(g), 0)} credits in ${groups.length} requests`); if (process.argv.includes('--dry')) process.exit();

const kept = arg('--reply'); // for looking into one that went wrong: a reply that was kept instead of a new one
async function ask(g) {
  if (kept) return { ...JSON.parse(readFileSync(kept)), cost: 0 };
  const w = WHO[g.who], text = textOf(g);
  for (let n = 0; ; n++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${w.voice}/with-timestamps?output_format=mp3_44100_128`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'xi-api-key': process.env.ELEVENLABS_API_KEY || '' }, body: JSON.stringify({ text, model_id: w.model, voice_settings: { stability: w.stability } }) });
    if (r.ok) return { ...(await r.json()), cost: +r.headers.get('character-cost') }; const why = await r.text(); if (![429, 500, 502, 503].includes(r.status) || n > 4 || /quota/.test(why)) throw new Error(`${r.status} ${why.slice(0, 300)}`); await new Promise((f) => { setTimeout(f, 2000 * 2 ** n); });
  }
}
// where it is quiet, in steps of 10 ms
function levels(x) { const step = RATE / 100, out = []; for (let i = 0; i + step <= x.length; i += step) { let e = 0; for (let j = i; j < i + step; j++) e += x[j] * x[j]; out.push(Math.sqrt(e / step)); } return out; }
function cut(g, reply) {
  const raw = ff(['-i', 'pipe:0', '-f', 'f32le', '-ac', '1', '-ar', String(RATE), 'pipe:1'], Buffer.from(reply.audio_base64, 'base64')), x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), L = levels(x), al = reply.alignment, whole = al.characters.join(''), at = []; let i = 0;
  for (const line of g.lines) { const j = whole.indexOf(line, i); if (j < 0) throw new Error(`not found in the reply: ${line}`); i = j + line.length; at.push([al.character_start_times_seconds[j], al.character_end_times_seconds[i - 1]]); }
  // between two lines: the quietest moment around the middle
  let ends = [0]; for (let k = 1; k < at.length; k++) { const a = Math.max(0, Math.round((at[k - 1][1] - 0.15) * 100)), b = Math.min(L.length - 1, Math.round((at[k][0] + 0.1) * 100)); let best = a, low = 1e9; for (let t = a; t <= b; t++) { let e = 0; for (let d = -4; d <= 4; d++) e += L[t + d] ?? 0; if (e < low) { low = e; best = t; } } ends.push(best); } ends.push(L.length);
  // the times are wrong now and then. Short phrases without a pause of their own can be told apart by the pauses alone
  if (ends.some((t, k) => k && t - ends[k - 1] < 20) && !g.lines.some((l) => /[.,!?] /.test(l))) {
    const soft = L.map((_, t) => { let e = 0; for (let d = -4; d <= 4; d++) e += L[t + d] ?? 0; return e; }), dips = []; for (const t of [...soft.keys()].filter((t) => t > 25 && t < L.length - 45).sort((a, b) => soft[a] - soft[b])) if (dips.length < at.length - 1 && dips.every((d) => Math.abs(d - t) > 35)) dips.push(t); ends = [0, ...dips.sort((a, b) => a - b), L.length];
  }
  return g.lines.map((text, k) => {
    let a = ends[k], b = ends[k + 1]; const top = Math.max(...L.slice(a, b)), quiet = top * 0.025; while (a < b && L[a] < quiet) a++; while (b > a && L[b - 1] < quiet) b--; a = Math.max(ends[k], a - 2); b = Math.min(ends[k + 1], b + 5); // nothing before and after it
    if (b - a < 12) throw new Error(`no voice found for "${text}"`);
    const part = x.slice(a * (RATE / 100), b * (RATE / 100)), voiced = L.slice(a, b).filter((e) => e > top * 0.1), rms = Math.sqrt(voiced.reduce((n, e) => n + e * e, 0) / voiced.length), secs = part.length / RATE, up = LOUD[g.mood] - 20 * Math.log10(rms);
    // like a microphone in a broadcast booth: no rumble, a little warmth and presence, light compression
    const chain = `volume=${up.toFixed(2)}dB,highpass=f=95,equalizer=f=180:t=q:w=1:g=1.5,equalizer=f=3400:t=q:w=0.9:g=2.5,acompressor=threshold=-20dB:ratio=2.6:attack=6:release=120:makeup=1.35,alimiter=limit=0.89:level=false,afade=t=in:d=0.006,afade=t=out:st=${Math.max(0, secs - 0.03).toFixed(3)}:d=0.03`;
    const data = ff(['-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0', '-af', chain, '-ac', '1', '-b:a', '64k', '-write_xing', '1', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', 'pipe:1'], Buffer.from(part.buffer)), pace = secs / text.length;
    return { text, data, secs: +secs.toFixed(2), odd: pace > 0.16 || pace < 0.032 ? `${pace.toFixed(3)} s a letter` : '' };
  });
}
function save() {
  mkdirSync(OUT, { recursive: true }); const need = new Set(wanted.map((c) => `${c.who}|${c.text}`)); index.clips = WHO.map((w, i) => { let at = 0; const out = {}, parts = []; for (const [text, c] of have[i]) { if (!need.has(`${i}|${text}`)) continue; out[text] = [at, c.data.length, c.secs]; at += c.data.length; parts.push(c.data); } writeFileSync(`${OUT}${w.file}.mp3`, Buffer.concat(parts)); return out; });
  index.files = WHO.map((w) => `${w.file}.mp3`); writeFileSync(`${OUT}index.json`, JSON.stringify(index));
}
let left = +(arg('--budget') || 1e9), spent = 0, stop = false; const odd = [];
await Promise.all([0, 1].map(async () => {
  while (groups.length && !stop) {
    const g = groups.shift(); if (price(g) > left) { stop = true; break; } left -= price(g);
    try { let reply = await ask(g), done; spent += reply.cost; try { done = cut(g, reply); } catch (e) { console.error(`once more: ${e.message}`); if ((left -= price(g)) < 0) throw e; reply = await ask(g); spent += reply.cost; done = cut(g, reply); } for (const c of done) { have[g.who].set(c.text, c); if (c.odd) odd.push(`${c.text} (${c.odd})`); } save(); } catch (e) { console.error(`${g.lines[0]}: ${e.message}`); if (/quota|401|403/.test(e.message)) stop = true; }
  }
}));
save(); console.log(`${spent} credits spent, ${wanted.filter((c) => !have[c.who].has(c.text)).length} still missing`); if (odd.length) console.log('Listen to these, their length is unusual:', odd);
