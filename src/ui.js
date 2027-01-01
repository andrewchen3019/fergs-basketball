// DOM helpers for the HUD and full-screen overlays.
const $ = (id) => document.getElementById(id);

// keys that always work
export const COMMON_CONTROLS = [['P', 'Music on / off'], ['N B', 'Next / previous song'], ['M', 'Mute'], ['G', 'Graphics quality'], ['V', 'Commentary on / off'], ['L', 'Automatic replays on / off'], ['- =', 'Commentators quieter / louder'], ['H', 'Show / hide the controls']];
const fold = (id) => { const on = $(id).classList.toggle('open'); $(id).querySelector('button').setAttribute('aria-expanded', on); };
{
  const b = $('hud-controls').querySelector('button');
  b.onclick = () => fold('hud-controls');
  b.onmousedown = (e) => e.preventDefault(); // keep the focus, or Space would press it again
}
// with the mouse locked the panel can't be clicked: it shows its key
document.addEventListener('pointerlockchange', () => $('hud').classList.toggle('locked', !!document.pointerLockElement));

export const ui = {
  showHUD(on) { $('hud').classList.toggle('hidden', !on); },
  // rows of [keys, what they do]; a third column for the second player's keys. A row of one is a heading
  setControls(list) {
    if (this._controls === list) return;
    this._controls = list;
    const keys = (s) => `<span>${s.split(' ').map((k) => (k === '/' || k === 'or' ? k : `<kbd>${k === 'Slash' ? '/' : k}</kbd>`)).join(' ')}</span>`;
    const box = $('controls-body'); box.classList.toggle('two', list.some((r) => r.length === 3));
    box.innerHTML = list.map((r) => (r.length === 3 ? `${r[0] ? keys(r[0]) : '<b>Fergs</b>'}${r[1] ? keys(r[1]) : '<b>Duke Bear</b>'}<span>${r[2]}</span>` : `${keys(r[0])}<span class="wide">${r[1]}</span>`)).join('');
  },
  onMenu(fn) { $('menu').onclick = fn; },
  toggleControls() { fold('hud-controls'); },
  toast(html, ms = 2000) {
    const t = $('toast');
    t.innerHTML = html;
    t.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
  },
  // a slider for how loud the commentators are, kept in step wherever there is one
  volume(box, audio, onZero) {
    box.innerHTML = '<label>Commentators <input type="range" min="0" max="200" step="10" aria-label="How loud the commentators are"><b></b></label>'; const i = box.querySelector('input'), show = () => { i.value = Math.round(audio.commentary * 100); box.querySelector('b').textContent = `${i.value}%`; };
    i.oninput = () => { audio.commentary = i.value / 100; if (!audio.commentary) onZero(); show(); }; i.onchange = () => i.blur(); /* or the keys would move it instead of the player */ show(); return show;
  },
  // Show a modal card. buttons: [{label, secondary, first (has the focus), onClick}]
  overlay(title, bodyHtml, buttons = [], look = '') {
    $('overlay').className = look;
    $('overlay-title').innerHTML = title;
    $('overlay-body').innerHTML = bodyHtml;
    const box = $('overlay-buttons');
    box.innerHTML = '';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.textContent = b.label;
      if (b.secondary) el.classList.add('secondary');
      if (b.first) el.dataset.first = '1';
      el.addEventListener('click', (e) => { e.stopPropagation(); b.onClick(); });
      box.appendChild(el);
    }
    const first = $('overlay-body').querySelector('[autofocus]') || box.querySelector('[data-first]') || box.querySelector('button');
    if (first) setTimeout(() => first.focus(), 30);
  },
  hideOverlay() { $('overlay').classList.add('hidden'); document.activeElement?.blur(); },
  get overlayOpen() { return !$('overlay').classList.contains('hidden'); },
  // The home screen: { duel, online, solo }, what its buttons do; null takes it away
  home(on) {
    $('home').classList.toggle('hidden', !on);
    if (!on) return;
    for (const k of ['duel', 'online', 'solo', 'learn']) $(`home-${k}`).onclick = on[k];
    $('home-duel').focus({ preventScroll: true });
  },
  // The music player in the corner; `box` is audio.jukebox
  player(box) {
    const p = $('player'), press = { 'player-prev': () => box.skip(-1), 'player-toggle': () => box.toggle(), 'player-next': () => box.skip(1) };
    for (const [id, fn] of Object.entries(press)) {
      $(id).onclick = fn;
      $(id).onmousedown = (e) => e.preventDefault(); // keep the focus, or Space would press it again
    }
    box.onChange = () => {
      p.classList.toggle('hidden', !box.songs.length || !box.started);
      p.classList.toggle('off', !box.on);
      $('player-title').textContent = box.song?.title || '';
      $('player-toggle').title = box.on ? 'Music off (P)' : 'Music on (P)';
    };
  },
};
