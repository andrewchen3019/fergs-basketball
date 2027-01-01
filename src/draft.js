// Sharing out the twenty players before a game of five on five: the teams take turns, the first five of each are its starters and
// the other five its bench. Then everybody puts his team in order and says whom he plays himself. This is only the state of it,
// which the host of an online game sends to the other end as it is; what it looks like is in picker.js.
import { PLAYERS, POS, PLACES, fit, seat } from './roster.js';

export const IDS = Object.keys(PLAYERS);
const other = (t) => (t === 'F' ? 'D' : 'F');

export class Draft {
  // users: how many people there are, 1 or 2
  constructor(users = 1, { side = 'F', together = false, rnd = Math.random } = {}) { this.users = users; this.side = side; this.together = users > 1 && together; this.rnd = rnd; this.taken = []; this.auto = [false, false]; this.ok = [false, false]; this.squads = null; this.play = [null, null]; }
  get n() { return this.taken.length; }
  get over() { return this.n >= 20; }
  // the team of a person, and of the n-th pick. The one who sits here, or opened the room, picks first
  team(user) { return user && !this.together ? other(this.side) : this.side; }
  teamAt(n) { return n % 2 ? other(this.side) : this.side; }
  // whose turn it is: 0 or 1, or null for the computer. Two people on one team take turns as well
  userAt(n) { if (this.teamAt(n) === this.side) return this.together ? (n >> 1) % 2 : 0; return this.users > 1 && !this.together ? 1 : null; }
  get turn() { return this.over ? null : this.userAt(this.n); }
  has(t) { return this.taken.filter((_, n) => this.teamAt(n) === t); }
  free() { return IDS.filter((id) => !this.taken.includes(id)); }
  setup(o) { if (!this.n) Object.assign(this, o); if (this.users < 2) this.together = false; }
  pick(id) { if (this.over || !IDS.includes(id) || this.taken.includes(id)) return false; this.taken.push(id); if (this.over) this.arrange(); return true; }
  // What the computer would take: somebody for a position it has nobody for yet, the sooner the fewer good ones are left
  advice(t = this.teamAt(this.n)) {
    const mine = this.has(t), starters = mine.length < 5, got = starters ? mine : mine.slice(5), need = POS.filter((_, i) => i >= 0), open = this.open(got), free = this.free(); let best = null, top = -1e9;
    for (const pos of open.length ? open : need) { const l = free.map((id) => [id, fit(id, pos)]).sort((a, b) => b[1] - a[1]), rest = l[Math.min(2, l.length - 1)][1]; const k = l[0][1] + (l[0][1] - rest) * 1.5 + this.rnd() * 7; if (k > top) { top = k; best = l[this.rnd() < 0.2 && l[1] && l[0][1] - l[1][1] < 4 ? 1 : 0][0]; } }
    return best;
  }
  // the positions nobody of `ids` has been taken for
  open(ids) { const left = [...POS]; for (const id of [...ids].sort((a, b) => PLAYERS[a].at.length - PLAYERS[b].at.length)) { const p = PLAYERS[id].at.find((x) => left.includes(x)) || left.slice().sort((a, b) => fit(id, b) - fit(id, a))[0]; left.splice(left.indexOf(p), 1); } return left; }
  arrange() {
    this.squads = {}; for (const t of ['F', 'D']) { const l = this.has(t); this.squads[t] = [...seat(l.slice(0, 5)), ...seat(l.slice(5))]; }
    this.play = [PLACES[this.team(0)][0], this.users > 1 ? PLACES[this.team(1)][this.together ? 1 : 0] : null];
  }
  // a person puts two of his team in each other's place, or says whom he plays: one of the five who begin
  swap(t, a, b) { const l = this.squads?.[t]; if (!l || a === b || !l[a] || !l[b]) return; [l[a], l[b]] = [l[b], l[a]]; }
  be(user, place) { if (!PLACES[this.team(user)].includes(place) || this.play[1 - user] === place) return; this.play[user] = place; }
  // for the other end
  state() { const { users, side, together, taken, auto, ok, squads, play } = this; return structuredClone({ users, side, together, taken, auto, ok, squads, play }); }
}
