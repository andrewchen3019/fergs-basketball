// The music: every song in public/music, one after the other and round again for as long as the game runs. Songs are streamed, not loaded whole like the sound effects.
import files from 'virtual:playlist';

const BASE = import.meta.env.BASE_URL;
// how loud the playlist is: full on the home screen, low during a game
const LEVEL = { home: 0.4, play: 0.16 };
const SWITCH = 'playlist'; // where the browser remembers whether the music is on

// '02 - let_it_snow.mp3' is 'Let It Snow'
const title = (f) => f.replace(/\.\w+$/, '').replace(/^(0\d|\d+\s*[.-])[\s._-]*/, '').replace(/_+/g, ' ').trim().replace(/(^|\s)\p{Ll}/gu, (c) => c.toUpperCase());
export const songs = files.map((f) => ({ file: f, title: title(f), url: `${BASE}music/${encodeURIComponent(f)}` }));

const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };

// A streamed file that fades in and out. `out()` gives [context, bus], or null as long as there is no sound
function deck(out) {
  const el = new Audio();
  el.preload = 'auto';
  let g = null, timer = 0;
  return {
    el,
    play(vol, fade) {
      const o = out();
      if (!o) return;
      const [ctx, bus] = o;
      if (!g) { g = ctx.createGain(); g.gain.value = 0; ctx.createMediaElementSource(el).connect(g).connect(bus); }
      clearTimeout(timer);
      g.gain.cancelScheduledValues(ctx.currentTime);
      g.gain.setTargetAtTime(vol, ctx.currentTime, fade / 3);
      if (el.paused) el.play().catch(() => {}); // a file that can't be played reports an 'error' of its own
    },
    stop(fade) {
      if (!g || el.paused) return;
      const [ctx] = out();
      clearTimeout(timer);
      g.gain.cancelScheduledValues(ctx.currentTime);
      g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
      timer = setTimeout(() => el.pause(), fade * 1000);
    },
  };
}

export function jukebox(out) {
  const list = deck(out);
  let at = Math.max(0, songs.findIndex((s) => s.file === store.get('song')));
  let on = store.get(SWITCH) !== 'off', level = 0, failed = 0, loaded = -1, started = false;
  const J = {
    songs,
    onChange: () => {}, // the player on the screen follows along
    get on() { return on; },
    get started() { return started; }, // also with the music off, or it could never be turned on again
    get song() { return songs[at]; },
    // Go on with the playlist where it was, as loud as this kind of place wants it
    start(kind) {
      level = LEVEL[kind];
      resume();
    },
    rest(on) { for (const d of [list]) { if (on) { d.held = !d.el.paused; d.el.pause(); } else if (d.held) { d.held = false; d.el.play().catch(() => {}); } } },
    wake() { resume(); }, // the browser lets the game make a sound now
    stop() { level = 0; list.stop(0.5); J.onChange(); },
    toggle() { on = !on; store.set(SWITCH, on ? 'on' : 'off'); if (on) resume(); else { list.stop(0.3); J.onChange(); } },
    // another song: 1 the next one, -1 the one before. Asking for one also turns the music on
    skip(n) { failed = 0; on = true; store.set(SWITCH, 'on'); go(n); },
  };
  function resume() {
    if (level && out()) started = true;
    if (on && started && level && songs.length) {
      if (loaded !== at) { list.el.src = songs[at].url; loaded = at; }
      list.play(level, 1.2);
    }
    J.onChange();
  }
  function go(n) {
    if (!songs.length) return;
    at = (at + n + songs.length) % songs.length;
    store.set('song', songs[at].file);
    if (loaded === at) list.el.currentTime = 0; // the only song starts over
    resume();
  }
  list.el.addEventListener('ended', () => go(1));
  list.el.addEventListener('playing', () => { failed = 0; });
  list.el.addEventListener('error', () => {
    console.warn(`This song can't be played: ${songs[at]?.file}`);
    if (++failed < songs.length) go(1); // unless none of them can
  });
  return J;
}
