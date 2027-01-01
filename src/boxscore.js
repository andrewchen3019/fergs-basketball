// The box score after a game: everybody's numbers, from the commentators' notebook (story.js).
import { TEAMS, PLAYERS, ROSTER } from './roster.js';

const COLS = [['PTS', 'Points', (p) => p.pts], ['FG', 'Field goals: made-tried', (p) => `${p.fgm}-${p.fga}`], ['3PT', 'Three-pointers: made-tried', (p) => `${p.tm}-${p.ta}`], ['FT', 'Free throws: made-tried', (p) => `${p.ftm}-${p.fta}`, true], ['REB', 'Rebounds', (p) => p.reb], ['AST', 'Assists', (p) => p.ast, true], ['STL', 'Steals', (p) => p.stl], ['BLK', 'Blocks', (p) => p.blk], ['TO', 'Turnovers', (p) => p.tov], ['PF', 'Fouls', (p) => p.foul, true]]; // true: only in five on five, alone there is no such thing
const ADDED = ['pts', 'fgm', 'fga', 'tm', 'ta', 'ftm', 'fta', 'reb', 'ast', 'stl', 'blk', 'tov', 'foul'], percent = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '\u2013');
const worth = (p) => p.pts + 1.2 * p.reb + 1.5 * p.ast + 2 * p.stl + 2 * p.blk - 1.2 * p.tov - 0.5 * (p.fga - p.fgm);

// { cols, teams: [{ t, name, score, rows: [{ w, name, no, cells }], total, shooting }], best }
export function boxScore(story, m, names) {
  const five = !!m.five, cols = COLS.filter((c) => five || !c[3]), ids = five ? [...story.met.keys()] : ['F', 'D'], side = (w) => (five ? story.met.get(w).t : w); // everybody who was on the court
  const teams = ['F', 'D'].map((t) => {
    const own = ids.filter((w) => side(w) === t), sum = Object.fromEntries(ADDED.map((k) => [k, own.reduce((n, w) => n + story.of(w)[k], 0)])), cells = (p) => cols.map((c) => c[2](p));
    return { t, name: five ? TEAMS[t].name : names[t], score: m.score[t], rows: own.map((w) => ({ w, name: names[w], no: five ? PLAYERS[w].no : null, cells: cells(story.of(w)) })), total: cells(sum), shooting: [['FG', percent(sum.fgm, sum.fga)], ['3PT', percent(sum.tm, sum.ta)], ...(five ? [['FT', percent(sum.ftm, sum.fta)]] : [])] };
  });
  const win = m.winner || (m.score.F >= m.score.D ? 'F' : 'D'), best = ids.filter((w) => side(w) === win).reduce((a, b) => (worth(story.of(b)) > worth(story.of(a)) ? b : a)); return { five, cols: cols.map(([k, title]) => [k, title]), teams, best };
}

// people: whose rows are marked
export function boxHTML(box, names, people, title, keys) {
  const row = (r) => `<tr class="${people.some((w) => r.w === (box.five ? ROSTER[w].id : w)) ? 'me' : ''}"><th>${r.no === null ? '' : `<small>${r.no}</small>`}${r.name}${box.five && r.w === box.best ? ' <i>\u2605</i>' : ''}</th>${r.cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
  return `<h2>${title}</h2>${box.five ? `<p>\u2605 Player of the game: ${names[box.best]}</p>` : ''}<table><thead><tr><th></th>${box.cols.map(([k, t]) => `<td title="${t}">${k}</td>`).join('')}</tr></thead>${box.teams.map((t) => `<tbody class="${t.t.toLowerCase()}">${box.five ? `<tr class="team"><th>${t.name}</th><td colspan="${box.cols.length}">${t.shooting.map(([k, v]) => `${k} ${v}`).join(' \u00b7 ')}</td></tr>` : ''}${t.rows.map(row).join('')}${box.five ? `<tr class="total"><th>Total</th>${t.total.map((c) => `<td>${c}</td>`).join('')}</tr>` : ''}</tbody>`).join('')}</table>${keys ? `<p class="keys">${keys}</p>` : ''}`;
}
