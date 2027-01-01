// Five on five, before it begins: the draft (draft.js), in which the teams take turns to choose their ten, and then the board on
// which everybody puts his team in order and says whom he plays. The same board comes back during the game to replace somebody.
import { PLAYERS, PLACES, ROSTER, TEAMS, POSITION, POS, RATINGS, teamOf, valid } from './roster.js';
import { Draft, IDS } from './draft.js';
import { ui } from './ui.js';

const KEPT = 'fergs-draft';
function kept() { try { const o = JSON.parse(localStorage.getItem(KEPT)); return { side: o.side === 'D' ? 'D' : 'F', together: !!o.together }; } catch { return { side: 'F', together: false }; } }
const keep = (o) => { try { localStorage.setItem(KEPT, JSON.stringify(o)); } catch { /* not kept */ } };
const SORTED = [...IDS].sort((a, b) => POS.indexOf(PLAYERS[a].at[0]) - POS.indexOf(PLAYERS[b].at[0]));

const portrait = (id, t) => `${import.meta.env.BASE_URL}portraits/${PLAYERS[id].model}-${t}.webp`, root = () => document.getElementById('overlay-body');
const picture = (id, t) => `<img src="${portrait(id, t)}" alt="" width="160" height="176">`;
const sheet = (id) => { const p = PLAYERS[id]; return `<h2>${p.name} <small>#${p.no}, ${p.at.map((x) => POSITION[x]).join(' / ')}</small></h2><p>${p.about}</p><div class="bars">${Object.entries(RATINGS).map(([k, n]) => `<label><span>${n}</span><i><u class="${p.skills[k] >= 80 ? 'hi' : p.skills[k] < 45 ? 'lo' : ''}" style="width:${p.skills[k]}%"></u></i><b>${p.skills[k]}</b></label>`).join('')}</div>`; };
function look(id) { const s = root().querySelector('.sheet'); if (s && id && s.dataset.id !== id) { s.dataset.id = id; s.innerHTML = sheet(id); } }
// the arrow keys go from card to card. press: what Enter and a click do
function wire(press, over = () => {}) {
  const all = [...root().querySelectorAll('.card')], go = (c, dx, dy) => { // the nearest card that way
    const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let best = null, d = 1e9; for (const o of all) { const q = o.getBoundingClientRect(), ax = q.left + q.width / 2 - x, ay = q.top + q.height / 2 - y, along = ax * dx + ay * dy, off = Math.abs(ax * dy) + Math.abs(ay * dx); if (o !== c && !o.disabled && along > 8 && along + off * 2 < d) { d = along + off * 2; best = o; } } best?.focus(); };
  for (const c of all) { c.onclick = () => press(c); c.onfocus = () => { if (c.matches(':focus-visible')) over(c); }; c.onkeydown = (e) => { const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.code]; if (d) { e.preventDefault(); go(c, ...d); } }; }
}

// ------------------------------------------------------------------ the board: five on the court, five on the bench
// teams: [{ t, squad: [ten], mark(place) -> who plays him }], of which squad is changed in place. extra(id): a few words under his name
function boards(teams, { extra = () => '', changed = () => {}, can = () => true } = {}) {
  const state = { chosen: null }; // { t, i }
  const html = () => teams.map(({ t }) => `<section class="team ${t}"><h3>${TEAMS[t].name}</h3><small class="row">On the court</small><div>${[0, 1, 2, 3, 4].map((i) => slot(t, i)).join('')}</div><small class="row">Bench</small><div class="bench">${[5, 6, 7, 8, 9].map((i) => slot(t, i)).join('')}</div></section>`).join('');
  const slot = (t, i) => `<button type="button" class="card" data-t="${t}" data-i="${i}"></button>`, team = (t) => teams.find((x) => x.t === t);
  const show = () => { for (const c of root().querySelectorAll('.card')) { const { t } = c.dataset, i = +c.dataset.i, T = team(t), id = T.squad[i], p = PLAYERS[id], s = state.chosen, who = i < 5 ? T.mark(PLACES[t][i]) : ''; c.disabled = !can(t); c.innerHTML = `<i class="marks">${who ? `<b>${who}</b>` : ''}</i>${picture(id, t)}<small>${i < 5 ? `<b>${POS[i]}</b>` : p.at.join('/')} #${p.no}</small><span>${p.name}</span>${extra(id) ? `<em>${extra(id)}</em>` : ''}`; c.setAttribute('aria-pressed', !!s && s.t === t && s.i === i); c.classList.toggle('swap', !!s && s.t === t && (s.i < 5) !== (i < 5)); } };
  // somebody on the court and somebody on the bench, one after the other, in either order: they change places
  const press = (c) => { const { t } = c.dataset, i = +c.dataset.i, s = state.chosen, squad = team(t).squad; look(squad[i]); if (s && s.t === t && (s.i < 5) !== (i < 5)) { [squad[i], squad[s.i]] = [squad[s.i], squad[i]]; state.chosen = null; changed(t, i, s.i); } else state.chosen = s && s.t === t && s.i === i ? null : { t, i }; show(); changed(); };
  return { state, html, show, wire: () => { wire(press, (c) => look(team(c.dataset.t).squad[+c.dataset.i])); show(); } };
}

// ------------------------------------------------------------------ before the game
// kind: 'solo', 'duel' (at one computer) or 'online'. `me`: 0 or 1, which of the two sits here; send(m): to the other end.
// done(people, squads): everybody is ready. -> { hear(m) } for what comes from the other end
export function choose({ kind, me = 0, send = () => {}, ready = Promise.resolve(), done, back }) {
  const online = kind === 'online', host = !online || me === 0, users = kind === 'solo' ? 1 : 2; let D = new Draft(users, kept()), over = false, stage = '', eyed = null, timer = 0, board = null;
  const here = (u) => u !== null && (!online || u === me), who = (u) => (online ? (u === me ? 'You' : 'Friend') : users > 1 ? `P${u + 1}` : 'You'), mark = (place) => D.play.map((p, u) => (p === place && u < users ? who(u) : '')).filter(Boolean).join(' ');
  const told = () => { if (online && host) send({ t: 'draft', s: D.state() }); };
  // what somebody does: at the host it happens, the guest asks for it
  const act = (what, ...a) => { if (over) return; if (host) { does(0, what, ...a); return; } send({ t: 'pick', what, a }); };
  function does(u, what, ...a) { // u: 0 or 1, who did it; at one computer whoever's turn it is
    if (what === 'pick') { if (D.turn !== null && (online ? D.turn === u : true)) D.pick(a[0]); }
    else if (what === 'auto') D.auto[online ? u : D.turn ?? 0] = true;
    else if (what === 'setup') { if (u === 0 && a[0] && typeof a[0] === 'object') { D.setup({ side: a[0].side === 'D' ? 'D' : 'F', together: !!a[0].together }); keep({ side: D.side, together: D.together }); } }
    else if (what === 'order') { const t = D.team(u); if (D.squads && !D.ok[u] && Array.isArray(a[0]) && valid({ ...D.squads, [t]: a[0] })) { D.squads[t] = a[0]; if (D.together) D.ok[1 - u] = false; } }
    else if (what === 'be') { if (!D.ok[u]) D.be(u, a[0]); } else if (what === 'ok') { if (D.over) D.ok[u] = !!a[0]; }
    told(); show(); run();
  }
  // the computer's turn, or that of somebody who leaves it to the computer
  function run() {
    clearTimeout(timer); if (over || !host) return;
    if (!D.over) { const u = D.turn; if (u === null || D.auto[u]) timer = setTimeout(() => { if (over) return; D.pick(D.advice()); told(); show(); run(); }, u === null && !D.auto[0] ? 650 : 90); return; }
    if (online && D.ok[0] && D.ok[1]) { send({ t: 'go', play: D.play, squads: D.squads }); finish(); }
  }
  const leave = () => { over = true; clearTimeout(timer); back(); };

  function show() {
    if (over) return; if (!D.over) { if (stage !== 'draft') { stage = 'draft'; draftScreen(); } drafting(); return; }
    if (stage !== 'board') { stage = 'board'; boardScreen(); } boarding();
  }
  const buttons = () => [...document.querySelectorAll('#overlay-buttons button')];
  // -------- taking turns
  function draftScreen() {
    const rows = (t) => `<section class="ten ${t}"><h3>${TEAMS[t].name} <small></small></h3><div></div></section>`;
    ui.overlay('The draft', `<div class="options"></div><div class="tens">${rows('F')}${rows('D')}</div><div class="pool">${SORTED.map((id) => { const p = PLAYERS[id]; return `<button type="button" class="card" data-id="${id}">${picture(id, D.side)}<small>${p.at.join('/')} <b>#${p.no}</b></small><span>${p.name}</span></button>`; }).join('')}</div><div class="sheet"></div><p class="with"></p>`, [{ label: 'Draft', first: true, onClick: () => { if (here(D.turn) && eyed) act('pick', eyed); } }, { label: 'Pick the rest for me', secondary: true, onClick: () => act('auto') }, { label: 'Back', secondary: true, onClick: leave }], 'menu picker draft');
    wire((c) => { const again = eyed === c.dataset.id; eyed = c.dataset.id; look(eyed); if (again && here(D.turn) && !D.taken.includes(eyed)) act('pick', eyed); else drafting(); }, (c) => { eyed = c.dataset.id; look(eyed); drafting(); });
  }
  function drafting() {
    const r = root(), t = D.teamAt(D.n), u = D.turn, mine = here(u) && !D.auto[u], n = D.has(t).length, opt = r.querySelector('.options');
    if (!eyed || (D.taken.includes(eyed) && mine)) eyed = SORTED.find((id) => !D.taken.includes(id)); look(eyed);
    for (const c of r.querySelectorAll('.card')) { const k = D.taken.indexOf(c.dataset.id); c.setAttribute('aria-pressed', c.dataset.id === eyed); c.classList.toggle('taken', k >= 0); c.dataset.team = k < 0 ? '' : D.teamAt(k); const img = c.querySelector('img'), src = portrait(c.dataset.id, k < 0 ? (online ? D.team(me) : D.side) : D.teamAt(k)); if (img.getAttribute('src') !== src) img.src = src; }
    for (const x of ['F', 'D']) { const s = r.querySelector(`.ten.${x}`), l = D.has(x), us = [0, 1].filter((i) => i < users && D.team(i) === x).map((i) => (online ? (i === me ? 'you' : 'your friend') : users > 1 ? `player ${i + 1}` : 'you')); s.classList.toggle('turn', x === t); s.querySelector('h3 small').textContent = us.length ? us.join(' and ') : 'the computer'; const html = Array.from({ length: 10 }, (_, i) => `<i class="${i === 5 ? 'gap' : ''}" title="${l[i] ? PLAYERS[l[i]].name : i < 5 ? 'Starter' : 'Bench'}">${l[i] ? picture(l[i], x) : i < 5 ? i + 1 : 'B'}</i>`).join(''); const d = s.querySelector('div'); if (d.dataset.n !== `${l.length}${D.side}${D.taken[0]}`) { d.dataset.n = `${l.length}${D.side}${D.taken[0]}`; d.innerHTML = html; } }
    const may = !D.n && host, pair = (name, l) => `<span>${name}</span>${l.map(([label, on, o]) => `<button type="button" aria-pressed="${on}" data-o='${JSON.stringify(o)}'>${label}</button>`).join('')}`, base = { side: D.side, together: D.together };
    const html = may ? pair(users > 1 && !online ? 'Player 1 plays for' : 'You play for', [['Team Green', D.side === 'F', { ...base, side: 'F' }], ['Team Duke', D.side === 'D', { ...base, side: 'D' }]]) + (users > 1 ? pair('You two play', [['against each other', !D.together, { ...base, together: false }], ['together', D.together, { ...base, together: true }]]) : '') : ''; if (opt.innerHTML !== html) { opt.innerHTML = html; for (const b of opt.querySelectorAll('button')) b.onclick = () => act('setup', JSON.parse(b.dataset.o)); } opt.classList.toggle('on', may);
    const what = n < 5 ? `starter ${n + 1} of 5` : `bench player ${n - 4} of 5`, need = D.open(n < 5 ? D.has(t) : D.has(t).slice(5)), miss = need.length < 5 ? ` Still without: ${need.join(', ')}.` : '';
    r.querySelector('.with').textContent = u === null ? `${TEAMS[t].name} is choosing\u2026` : D.auto[u] ? 'The computer picks the rest\u2026' : mine ? `${online || users < 2 ? 'Your turn' : `Player ${u + 1}`}: ${what}.${miss}` : `Your friend is choosing ${what}\u2026`;
    const [draft, auto] = buttons(), free = eyed && !D.taken.includes(eyed); draft.disabled = !mine || !free; draft.textContent = free ? `Draft ${PLAYERS[eyed].name}` : 'Draft'; auto.disabled = online ? D.auto[me] : !mine;
  }
  // -------- the teams are chosen: who begins, and who plays whom
  const ours = () => (online ? [D.team(me)] : [...new Set(Array.from({ length: users }, (_, u) => D.team(u)))]), last = {};
  function boardScreen() {
    const teams = ours().map((t) => ({ t, get squad() { return D.squads[t]; }, mark }));
    board = boards(teams, { can: () => !online || !D.ok[me], changed: (t) => { if (t && online) act('order', [...D.squads[t]]); else boarding(); } });
    const as = Array.from({ length: users }, (_, u) => u).filter(here).map((u) => ({ label: 'Play as', secondary: true, onClick: () => { const s = board.state.chosen; if (!s || s.i > 4 || D.team(u) !== s.t) return; if (online) { act('be', PLACES[s.t][s.i]); } else { D.be(u, PLACES[s.t][s.i]); } board.state.chosen = null; show(); } }));
    ui.overlay('Your lineup', `<div class="teams">${board.html()}</div><div class="sheet"></div><p class="with"></p>`, [{ label: online ? 'Ready' : 'Play', first: true, onClick: () => { if (online) act('ok', !D.ok[me]); else finish(); } }, ...as, { label: 'Back', secondary: true, onClick: leave }], `menu picker board ${teams.length > 1 ? 'both' : ''}`);
    board.wire(); look(D.squads[teams[0].t][PLACES[teams[0].t].indexOf(D.play[online ? me : 0])]); last.as = Array.from({ length: users }, (_, u) => u).filter(here);
  }
  function boarding() {
    board.show(); const s = board.state.chosen, b = buttons(); last.as.forEach((u, k) => { const e = b[1 + k], t = D.team(u), ok = s && s.t === t && s.i < 5 && D.play[1 - u] !== PLACES[t][s.i]; e.disabled = !ok || D.ok[u] === true && online; e.textContent = `${last.as.length > 1 ? `P${u + 1} plays` : 'Play as'} ${ok ? PLAYERS[D.squads[t][s.i]].name : '\u2026'}`; });
    if (online) b[0].textContent = D.ok[me] ? 'Change' : 'Ready';
    root().querySelector('.with').textContent = online && D.ok[me] ? 'Waiting for your friend\u2026' : s ? (s.i < 5 ? 'Choose somebody on the bench to begin instead, or play as this one yourself.' : 'Choose whose place on the court this one takes.') : `Choose whom you play. To change who begins, choose somebody on the court and somebody on the bench.${online && D.ok[1 - me] ? ' Your friend is ready.' : ''}`;
  }

  function finish(play = D.play, squads = D.squads) {
    if (over) return; over = true; clearTimeout(timer); let gone = false; const people = play.slice(0, users);
    ui.overlay('Five on five', '<p>The teams are coming out\u2026</p>', [{ label: 'Back', secondary: true, onClick: () => { gone = true; back(); } }]);
    ready.then(() => { if (!gone) done(people, structuredClone(squads)); }, () => { if (!gone) ui.overlay('Five on five', '<p>The players could not be loaded.</p>', [{ label: 'Back', onClick: back }]); });
  }
  if (host) { show(); told(); run(); } else { D.users = 2; show(); send({ t: 'pick', what: 'hello', a: [] }); }
  return {
    hear(m) {
      if (over) return;
      if (host) { if (m.t === 'pick' && Array.isArray(m.a)) { if (m.what === 'hello') told(); else if (['pick', 'auto', 'order', 'be', 'ok'].includes(m.what)) does(1, m.what, ...m.a); } return; }
      if (m.t === 'go') { if (valid(m.squads) && Array.isArray(m.play) && m.play.length === 2 && m.play.every((w) => ROSTER[w]) && m.play[0] !== m.play[1]) finish(m.play, m.squads); return; }
      if (m.t === 'draft' && m.s && Array.isArray(m.s.taken) && m.s.taken.every((id) => IDS.includes(id)) && (!m.s.squads || valid(m.s.squads))) { const was = D.over; Object.assign(D, m.s); if (was !== D.over) stage = ''; show(); }
    },
  };
}

// ------------------------------------------------------------------ during the game
// teams: whose bench may be used here; squads: as they are; people: { place: what is written on him }; stat(id): his numbers.
// done(changed): { F: [ten] } for the teams that were changed
export function substitute({ teams, squads, people, stat, now, done }) {
  const list = teams.map((t) => ({ t, squad: [...squads[t]], mark: (w) => people[w] || '' })), say = () => { const s = b.state.chosen; root().querySelector('.with').textContent = s ? (s.i < 5 ? 'Who comes on instead?' : 'Whose place does this one take?') : `Choose somebody on the court and somebody on the bench to swap them.${now ? '' : ' It happens as soon as the ball is dead.'}`; };
  const b = boards(list, { extra: stat, changed: say }), close = (ok) => { const out = {}; if (ok) for (const { t, squad } of list) if (squad.some((id, i) => id !== squads[t][i])) out[t] = squad; ui.hideOverlay(); done(out); };
  ui.overlay('Substitutions', `<div class="teams">${b.html()}</div><div class="sheet"></div><p class="with"></p>`, [{ label: 'Done', first: true, onClick: () => close(true) }, { label: 'Cancel', secondary: true, onClick: () => close(false) }], `menu picker board ${teams.length > 1 ? 'both' : ''}`); b.wire(); look(list[0].squad[0]); say();
}
