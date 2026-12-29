// Choosing who to play in five on five: both teams with their pictures, and what each one is good at. With two players each
// has a mark of their own; on the same team they play together, on different teams against each other.
import { ROSTER, TEAMS, POSITION, RATINGS, teamOf, mates } from './roster.js';
import { ui } from './ui.js';

const KEPT = 'fergs-picks', IDS = Object.keys(ROSTER);
function kept() { try { const p = JSON.parse(localStorage.getItem(KEPT)); if (Array.isArray(p) && p.length === 2 && p.every((w) => IDS.includes(w)) && p[0] !== p[1]) return p; } catch { /* nothing kept */ } return ['F', 'D']; }
export const keep = (picks) => { try { const p = kept(); picks.forEach((w, i) => { p[i] = w; }); if (p[0] === p[1]) p[1] = IDS.find((w) => w !== p[0]); localStorage.setItem(KEPT, JSON.stringify(p)); } catch { /* not kept */ } };

const portrait = (w) => `${import.meta.env.BASE_URL}portraits/${ROSTER[w].model}.webp`;
const card = (w) => { const p = ROSTER[w]; return `<button type="button" class="card" data-w="${w}"><i class="marks"></i><img src="${portrait(w)}" alt="" width="160" height="176"><small>${p.pos} <b>#${p.no}</b></small><span>${p.name}</span></button>`; };
const sheet = (w) => { const p = ROSTER[w]; return `<h2>${p.name} <small>#${p.no}, ${POSITION[p.pos]}, ${TEAMS[teamOf(w)].name}</small></h2><p>${p.about}</p><div class="bars">${Object.entries(RATINGS).map(([k, n]) => `<label><span>${n}</span><i><u class="${p.skills[k] >= 75 ? 'hi' : p.skills[k] < 45 ? 'lo' : ''}" style="width:${p.skills[k]}%"></u></i><b>${p.skills[k]}</b></label>`).join('')}</div>`; };

// kind: 'solo', 'duel' (one after the other) or 'online'. `me`: 0 or 1, which of the two sits here; send(m): to the other end.
// done(picks): everybody has chosen. -> { hear(m) } for what comes from the other end
export function choose({ kind, me = 0, send = () => {}, ready = Promise.resolve(), done, back }) {
  const start = kept(), online = kind === 'online', two = kind !== 'solo', picks = online ? [null, null] : [start[0], null], ok = [false, false]; let turn = online ? me : 0, over = false;
  if (online) picks[me] = null;
  const label = (i) => (online ? (i === me ? 'You' : 'Friend') : two ? `P${i + 1}` : 'You');
  const cards = ['F', 'D'].map((t) => `<section class="team ${t}"><h3>${TEAMS[t].name}</h3><div>${mates(t).map(card).join('')}</div></section>`).join('');
  const taken = (w) => picks[1 - turn] === w && (online || turn === 1);
  const tell = () => { if (online) send({ t: 'pick', w: picks[me], ok: ok[me] }); };
  const title = () => (kind === 'duel' ? `Player ${turn + 1}, choose your player` : 'Choose your player');
  const say = () => {
    if (online) { if (!ok[me]) return picks[1 - me] ? `Your friend is looking at ${ROSTER[picks[1 - me]].name}.` : 'Your friend is choosing too.'; return 'Waiting for your friend\u2026'; }
    if (kind === 'duel' && turn === 1) { const w = picks[1]; return w ? (teamOf(w) === teamOf(picks[0]) ? 'You play together.' : 'You play against each other.') : ''; } return '';
  };
  const buttons = () => [{ label: online && ok[me] ? 'Change' : 'Ready', first: true, onClick: next }, { label: 'Back', secondary: true, onClick: () => { if (kind === 'duel' && turn === 1) { turn = 0; picks[1] = null; open(); } else { over = true; back(); } } }];
  const root = () => document.getElementById('overlay-body');
  function open() { ui.overlay(title(), `<div class="teams">${cards}</div><div class="sheet"></div><p class="with"></p>`, buttons(), 'menu picker'); wire(); if (!picks[turn]) set(IDS.find((w) => w === start[turn] && !taken(w)) || IDS.find((w) => !taken(w))); else show(); const c = root().querySelector(`[data-w="${picks[turn]}"]`); setTimeout(() => c?.focus(), 40); }
  function wire() {
    const all = [...root().querySelectorAll('.card')];
    all.forEach((c, i) => {
      c.onclick = () => set(c.dataset.w); c.onfocus = () => { if (c.matches(':focus-visible')) set(c.dataset.w); };
      c.onkeydown = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 5, ArrowUp: -5, KeyD: 1, KeyA: -1, KeyS: 5, KeyW: -5 }[e.code]; if (d && all[i + d]) { e.preventDefault(); all[i + d].focus(); } else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); next(); } };
    });
  }
  function set(w) { if (over || ok[me] && online || !w || taken(w) || picks[turn] === w) { show(); return; } picks[turn] = w; tell(); show(); }
  function show() {
    const r = root(); if (over || !r.querySelector('.teams')) return;
    for (const c of r.querySelectorAll('.card')) { const w = c.dataset.w, who = [0, 1].filter((i) => picks[i] === w && (two || i === 0)); c.setAttribute('aria-pressed', picks[turn] === w); c.classList.toggle('taken', taken(w)); c.disabled = online && ok[me]; c.querySelector('.marks').innerHTML = who.map((i) => `<b class="p${i + 1}">${label(i)}</b>`).join(''); }
    const s = r.querySelector('.sheet'); if (s.dataset.w !== picks[turn]) { s.dataset.w = picks[turn]; s.innerHTML = sheet(picks[turn]); } r.querySelector('.with').textContent = say();
    const b = document.querySelector('#overlay-buttons button'); if (b && online) b.textContent = ok[me] ? 'Change' : 'Ready';
  }
  function next() {
    if (over || !picks[turn]) return;
    if (kind === 'duel' && turn === 0) { turn = 1; open(); return; }
    if (online) { ok[me] = !ok[me]; tell(); show(); begin(); return; }
    finish(two ? picks : [picks[0]]);
  }
  // the host begins as soon as both are ready
  function begin() { if (online && me === 0 && ok[0] && ok[1] && picks[0] !== picks[1]) { send({ t: 'go', picks }); finish(picks); } }
  function finish(p) {
    if (over) return; over = true; if (!online) keep(p); else keep([p[me]]);
    ui.overlay('Five on five', '<p>The teams are coming out\u2026</p>', [{ label: 'Back', secondary: true, onClick: () => { gone = true; back(); } }]); let gone = false;
    ready.then(() => { if (!gone) done(p); }, () => { if (!gone) ui.overlay('Five on five', '<p>The players could not be loaded.</p>', [{ label: 'Back', onClick: back }]); });
  }
  open();
  return {
    hear(m) {
      if (over) return;
      if (m.t === 'go') { if (me === 1 && Array.isArray(m.picks) && m.picks.length === 2 && m.picks.every((w) => IDS.includes(w)) && m.picks[0] !== m.picks[1]) finish(m.picks); return; }
      const o = 1 - me, w = IDS.includes(m.w) ? m.w : null; ok[o] = !!m.ok && !!w; picks[o] = w;
      if (w && w === picks[me]) { if (me === 0) { picks[o] = null; ok[o] = false; tell(); } else { ok[me] = false; picks[me] = IDS.find((x) => x !== w && teamOf(x) !== teamOf(w)); tell(); } } // both at once: the host was first
      show(); begin();
    },
  };
}
