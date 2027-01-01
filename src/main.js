import { lengths, kept as keptLength, keep as keepLength } from './length.js';
import * as THREE from 'three';
import { loadAssets } from './models.js';
import { loadPlush } from './plush.js';
import { preloadTextures } from './materials.js';
import { input, initInput } from './input.js';
import { touch, phone, initTouch, canFill, fillScreen } from './touch.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { Court } from './court.js';
import { Link } from './net.js';
import { loadSquad } from './players.js';
import { choose } from './picker.js';
import { quality, AutoQuality } from './render.js';

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
const autoQ = new AutoQuality();
quality.listeners.add((l) => { renderer.setSize(innerWidth, innerHeight); ui.toast(`Graphics quality: ${l}`, 1400); });
document.getElementById('app').appendChild(renderer.domElement);
initInput(renderer.domElement);
initTouch(renderer.domElement);

const params = new URLSearchParams(location.search);
let court = null, link = null, picker = null;
let five = false; try { five = localStorage.getItem('fergs-five') === '1'; } catch { /* one on one */ }
// one on one or five on five, for whichever button is pressed next
function mode(on) {
  five = on; if (on) loadSquad().catch(() => {}); try { localStorage.setItem('fergs-five', on ? '1' : '0'); } catch { /* not kept */ }
  for (const b of document.querySelectorAll('#home-mode button')) { const is = !!b.dataset.five === on; b.setAttribute('aria-checked', is); b.onclick = () => mode(!!b.dataset.five); }
  const s = document.querySelector('#home-length select'); s.innerHTML = lengths(on).map((l) => `<option value="${l.id}">${l.name}</option>`).join(''); s.value = keptLength(on).id; s.onchange = () => keepLength(s.value, on);
}

// ------------------------------------------------------------------ the screens before a game
function home() {
  if (document.pointerLockElement) document.exitPointerLock();
  link?.close(); link = picker = null;
  ui.hideOverlay(); ui.showHUD(false);
  ui.home({ duel: () => pick('duel'), online: () => online(), solo: () => pick('solo'), learn: () => learn() });
  mode(five); audio.startMusic('home');
  document.getElementById('home-duel').classList.toggle('hidden', touch.on); // it takes a keyboard
}
// five on five: first the players are shared out
function pick(kind, on = five) {
  if (!on) { begin(kind, false); return; }
  audio.unlock(); court.hoops.caller.wake(); ui.home(null); const online = kind === 'host' || kind === 'guest', to = link;
  picker = choose({ kind: online ? 'online' : kind, me: kind === 'guest' ? 1 : 0, send: (m) => to?.send(m), ready: loadSquad(), done: (picks, squads) => { picker = null; begin(kind, true, picks, squads); }, back: home });
}
function begin(kind, on, picks, squads) {
  audio.unlock(); court.hoops.caller.wake(); if (phone) fillScreen();
  ui.home(null); ui.hideOverlay(); ui.showHUD(true);
  court.startSound(); audio.startMusic('play');
  court.hoops.start(kind, link, on, picks, 0, squads); grab();
}
// the tutorial: first alone against Duke Bear, then with a team
function learn(part = 1) {
  audio.unlock(); court.hoops.caller.wake(); if (phone) fillScreen(); ui.home(null); ui.hideOverlay(); if (part === 2) ui.overlay('Tutorial', '<p>The teams are coming\u2026</p>');
  (part === 2 ? loadSquad() : Promise.resolve()).then(() => { ui.hideOverlay(); ui.showHUD(true); court.startSound(); audio.startMusic('play'); court.hoops.start('solo', null, part === 2, ['F'], part); grab(); }, () => { ui.overlay('Tutorial', '<p>The other players could not be loaded.</p>', [{ label: 'Home', onClick: home }]); });
}
function learned(part) {
  if (document.pointerLockElement) document.exitPointerLock(); const h = court.hoops, go = (f) => () => { ui.hideOverlay(); h.stop(); f(); };
  if (part === 1) ui.overlay('Nice work!', '<p>Those are the moves. Part two shows how to play with a team: passes, screens, and whom to guard.</p>', [{ label: 'Five on five', first: true, onClick: go(() => learn(2)) }, { label: 'Play against Duke Bear', secondary: true, onClick: go(() => begin('solo', false)) }, { label: 'Home', secondary: true, onClick: go(home) }], 'menu');
  else ui.overlay('You are ready!', '<p>Try it on Easy first. The controls are always there with H.</p>', [{ label: 'Play five on five', first: true, onClick: go(() => pick('solo', true)) }, { label: 'Home', secondary: true, onClick: go(home) }], 'menu');
}
const replays = () => { const h = court.hoops; h.auto = !h.auto; try { localStorage.setItem('fergs-replays', h.auto ? 'on' : 'off'); } catch { /* not kept */ } return h.auto; };
function online() {
  ui.home(null);
  ui.overlay('Play online', '<p>Open a room and send the code to a friend, or enter the code you were sent.</p><input id="code" type="text" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="CODE" aria-label="Room code">', [
    { label: 'Open a room', first: true, onClick: () => connect() },
    { label: 'Join', onClick: () => { const c = document.getElementById('code'), code = c.value.trim(); if (/^[a-z]{4}$/i.test(code)) connect(code); else c.focus(); } },
    { label: 'Back', secondary: true, onClick: home },
  ], 'menu');
  document.getElementById('code').addEventListener('keydown', (e) => { if (e.key === 'Enter') document.querySelectorAll('#overlay-buttons button')[1].click(); });
}
function connect(code = null) {
  audio.unlock(); court.hoops.caller.wake(); link?.close();
  const back = [{ label: 'Back', secondary: true, onClick: home }];
  ui.overlay('Play online', `<p>${code ? 'Joining\u2026' : 'Opening a room\u2026'}</p>`, back);
  link = new Link({
    room(c, lan) {
      const url = new URL(location.href); url.search = `?room=${c}`; url.hash = '';
      // `localhost` means another computer to everybody else
      const local = /^(localhost|127\.|\[::1\])/.test(url.hostname); if (local && lan) url.hostname = lan;
      const note = !local ? '' : lan ? '<p>The other player has to be on the same network as you.</p>' : '<p><b>Only this computer can reach the game now.</b> To play with another one, stop the game and start it with: npm run dev -- --host</p>';
      ui.overlay('Your room', `<p><b>${five ? '5 on 5' : '1 on 1'}, ${keptLength(five).name.toLowerCase()}.</b> Send this link, or the code, to the other player. ${five ? 'Then you take turns to draft your players, against each other or together.' : 'You play Fergs, they play Duke Bear.'}</p><p id="room-code">${c}</p><p id="room-link">${url.href}</p>${note}<p>Waiting for the other player\u2026</p>`, [
        { label: 'Copy link', first: true, onClick: () => navigator.clipboard?.writeText(url.href).then(() => ui.toast('Copied', 1200), () => prompt('The link:', url.href)) ?? prompt('The link:', url.href) }, ...back]);
    },
    start: (how) => pick(code ? 'guest' : 'host', how.five),
    message: (m) => { if (m.t === 'pick' || m.t === 'draft' || m.t === 'go') picker?.hear(m); else court.hoops.message(m); },
    lost(text) { link = picker = null; court.hoops.stop(); ui.home(null); ui.overlay('Play online', `<p>${text}</p>`, [{ label: 'Try again', onClick: online }, { label: 'Home', secondary: true, onClick: home }]); },
  }, { five });
  link.connect(code);
}

// a menu over the game: what a keyboard has keys for, on a touch screen
function menu() {
  if (!court.hoops.kind || ui.overlayOpen) return;
  const box = audio.jukebox;
  ui.overlay('Paused', `<div class="volume"></div><div class="help">${touch.help.map(([a, b]) => `<b>${a}</b><span>${b}</span>`).join('')}</div>`, [
    { label: 'Resume', onClick: () => ui.hideOverlay() },
    { label: 'Stop playing', secondary: true, onClick: () => { ui.hideOverlay(); court.hoops.stop(); } },
    ...(court.hoops.five && !court.hoops.lesson && !court.hoops.done ? [{ label: 'Substitutions', secondary: true, onClick: () => { ui.hideOverlay(); court.hoops.calls = true; } }] : []),
    { label: audio.muted ? 'Sound: off' : 'Sound: on', secondary: true, onClick: () => { if (audio.toggleMute()) court.hoops.caller.hush(); again(); } },
    { label: court.hoops.caller.on ? 'Commentary: on' : 'Commentary: off', secondary: true, onClick: () => { court.hoops.caller.toggle(); again(); } },
    { label: court.hoops.auto ? 'Replays: automatic' : 'Replays: off', secondary: true, onClick: () => { replays(); again(); } },
    ...(box.songs.length ? [{ label: box.on ? 'Music: on' : 'Music: off', secondary: true, onClick: () => { box.toggle(); again(); } }] : []),
    { label: `Graphics: ${quality.level}`, secondary: true, onClick: () => { quality.cycle(); again(); } },
    ...(canFill() ? [{ label: document.fullscreenElement ? 'Leave full screen' : 'Full screen', secondary: true, onClick: async () => { await fillScreen(!document.fullscreenElement); again(); } }] : []),
  ], 'menu'); ui.volume(document.querySelector('#overlay-body .volume'), audio, hush);
}
const again = () => { ui.hideOverlay(); menu(); };
const hush = () => court?.hoops.caller.hush(), showVolume = ui.volume(document.getElementById('volume'), audio, hush);
function louder(n) { audio.commentary = audio.commentary + n * 0.1; if (!audio.commentary) hush(); showVolume(); ui.toast(`Commentators ${Math.round(audio.commentary * 100)}%`, 1000); }
function confirmLeave() {
  if (document.pointerLockElement) document.exitPointerLock();
  ui.overlay('Stop playing?', court.hoops.online ? '<p>The game ends for the other player too.</p>' : '', [
    { label: 'Keep playing', onClick: () => { ui.hideOverlay(); grab(); } },
    { label: 'Stop', secondary: true, onClick: () => { ui.hideOverlay(); court.hoops.stop(); } }]);
}

// ------------------------------------------------------------------ boot
async function boot() {
  ui.overlay('Fergs Basketball', '<p>Walking over to Cameron Indoor\u2026</p><div class="bar"><div id="loadbar"></div></div>');
  const prog = [0, 0, 0], bar = () => { document.getElementById('loadbar').style.width = `${(prog[0] * 0.4 + prog[1] * 0.3 + prog[2] * 0.3) * 100}%`; };
  try {
    await Promise.all([
      loadAssets((p) => { prog[0] = p; bar(); }),
      preloadTextures((p) => { prog[1] = p; bar(); }),
      loadPlush(['dukebear']).then(() => { prog[2] = 1; bar(); }),
    ]);
    court = new Court(renderer);
  } catch (e) {
    console.error(e); ui.overlay('Fergs Basketball', '<p>The game could not be loaded.</p>', [{ label: 'Try again', onClick: () => location.reload() }]); return;
  }
  court.hoops.onGrab = grab; court.hoops.onLesson = learned; court.hoops.onEnd = home; court.hoops.onLeave = confirmLeave;
  home();
  const room = params.get('room'); // a link to a room: one tap, which also lets the browser play sound
  if (room && /^[a-z]{4}$/i.test(room)) {
    history.replaceState(null, '', location.pathname); ui.home(null);
    ui.overlay('Play online', '<p>You are invited to a game of basketball.</p>', [{ label: 'Join', onClick: () => connect(room) }, { label: 'Home', secondary: true, onClick: home }]);
  }
  frame();
}

// The mouse looks around, once it is locked (only from a real click; may be refused, and then the head turns by itself)
let refused = false;
const wants = () => { const h = court?.hoops; return !!h?.kind && !touch.on && h.kind !== 'duel' && !ui.overlayOpen && !document.pointerLockElement; };
function grab() { if (!wants()) return; try { renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch { refused = true; } }
input.grabs = () => wants() && !refused;
renderer.domElement.addEventListener('click', grab);
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) refused = false; });
document.addEventListener('pointerlockerror', () => { if (document.hasFocus() && navigator.userActivation?.isActive) refused = performance.now() - freed > 1500; }); // soon after Esc it is refused only for a moment
let freed = -1e9; document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) freed = performance.now(); });
window.addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); court?.resize();
});
document.addEventListener('visibilitychange', () => { audio.rest(document.hidden); if (document.hidden) court?.hoops.caller.hush(); court?.hoops.pause(document.hidden || ui.overlayOpen); });
window.addEventListener('pagehide', () => link?.close());
ui.player(audio.jukebox);
ui.onMenu(menu);

function keys() {
  if (input.justPressed('KeyM')) { const off = audio.toggleMute(); if (off) court.hoops.caller.hush(); ui.toast(off ? 'Muted' : 'Sound on', 1000); }
  if (input.justPressed('KeyV')) ui.toast(court.hoops.caller.toggle() ? 'Commentary on' : 'Commentary off', 1000);
  const loud = (input.justPressed('Equal') || input.justPressed('NumpadAdd')) - (input.justPressed('Minus') || input.justPressed('NumpadSubtract')); if (loud && court) louder(loud);
  if (input.justPressed('KeyL') && court) ui.toast(replays() ? 'Automatic replays on' : 'Automatic replays off', 1000);
  if (input.justPressed('KeyG')) quality.cycle();
  if (input.justPressed('KeyH')) ui.toggleControls();
  const box = audio.jukebox; if (!box.songs.length || !box.started) return;
  if (input.justPressed('KeyP')) { box.toggle(); ui.toast(box.on ? box.song.title : 'Music off', 1200); }
  const n = input.justPressed('KeyN') - input.justPressed('KeyB'); if (n) { box.skip(n); ui.toast(box.song.title, 1200); }
}

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05), h = court.hoops, busy = !!h.kind && ui.overlayOpen;
  touch.play(h.kind && !ui.overlayOpen ? h.pad : null);
  h.pause(document.hidden || ui.overlayOpen);
  if (!busy) { court.update(dt); autoQ.tick(dt); }
  keys();
  court.render(dt);
  input.endFrame();
}
if (params.has('test')) window.game = { get court() { return court; }, input, audio }; // for the browser tests
boot();
