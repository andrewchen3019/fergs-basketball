// Every recording the commentators need, worked out from src/lines.js: {who: 0 or 1, text, mood, rank}. The most needed come first
import * as L from '../src/lines.js';
import { PLAYERS } from '../src/roster.js';

const NAMES = ['Fergs', ...Object.values(PLAYERS).map((p) => p.name)], TEAMS = ['Team Green', 'Team Duke'];
const LOUD_ONLY = ['Coca-Cola Bear', 'Rainbow Monkey', 'Sweater Monkey']; // the play-by-play man only has these names shouted (booth.js uses that one): it saves credits
const moodOf = (kind) => Object.keys(L.MOOD).find((m) => L.MOOD[m].includes(kind)) || 'calm';

export function script() {
  const all = new Map(), add = (who, text, mood, rank) => { const k = `${who}|${text}`; if (!all.has(k)) all.set(k, { who, text, mood, rank }); };
  for (const n of [...NAMES, ...TEAMS]) { add(0, `${n}!`, 'shouting', 0); if (!LOUD_ONLY.includes(n)) add(0, `${n}.`, 'calm', 0); add(1, `${n}.`, 'calm', 0); }
  const take = (who, kind, templates, rank) => templates.forEach((t, i) => {
    const range = /\{n:(\d+)-(\d+)\}/.exec(t), ns = range ? Array.from({ length: range[2] - range[1] + 1 }, (_, j) => +range[1] + j) : [0];
    for (const n of ns) for (const c of L.fill(t.replace(/\{[abpt]\}/g, '{X}').replace(/\{[sq]\}|\{move\}/g, '{X}'), { X: '~', n }).clips) if (!c.startsWith('~')) add(who, c, moodOf(kind), rank + i);
  });
  for (const k in L.CALL) take(0, k, L.CALL[k], 1);
  for (const [book, rank] of [[L.WHY, 1], [L.MISTAKE, 1], [L.FOULED, 1], [L.FORM, 2], [L.STRONG, 3], [L.WEAK, 4], [L.END, 3]]) for (const k in book) take(1, k, book[k], rank);
  for (const k in L.BAD) L.BAD[k].forEach((l, i) => take(1, i ? `${k}${i}` : k, l, 1));
  for (const k in L.MOVES) add(1, `${L.MOVES[k]}.`, 'calm', 1);
  for (let n = 0; n <= 23; n++) { add(0, L.cap(L.num(n)), 'calm', 2); add(0, `to ${L.num(n)}`, 'calm', 2); }
  for (let m = 3; m <= 7; m++) for (let n = 0; n <= m; n++) add(1, L.cap(`${L.num(n)} for ${L.num(m)}`), 'calm', 2);
  for (const [a, b] of L.BANTER) { add(0, a, 'calm', 5); add(1, b, 'calm', 5); }
  return [...all.values()].sort((a, b) => a.rank - b.rank);
}
