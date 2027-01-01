// The twenty players, each with a number, the positions he plays and what he is good and bad at. Before a game of five on five
// they are shared out (draft.js): ten for each team, five to begin with and five on the bench. Ratings go from 0 to 100; `trait`
// turns them into what the rules use (five.js).
export const TEAMS = {
  F: { name: 'Team Green', short: 'GREEN', mark: 'GREEN', cloth: '#0c7a3a', trim: '#ffffff', ink: '#8dff9a' },
  D: { name: 'Team Duke', short: 'DUKE', mark: 'DUKE', cloth: '#0b2f9e', trim: '#ffffff', ink: '#a9c8ff' },
};
export const POSITION = { PG: 'Point guard', SG: 'Shooting guard', SF: 'Small forward', PF: 'Power forward', C: 'Center' }, POS = Object.keys(POSITION);
export const RATINGS = { speed: 'Speed', three: 'Three-point', mid: 'Mid-range', inside: 'Inside', pass: 'Passing', handle: 'Ball handling', steal: 'Steals', rebound: 'Rebounding', block: 'Blocks', strength: 'Strength' };

const rate = (...n) => Object.fromEntries(Object.keys(RATINGS).map((k, i) => [k, n[i]]));
// by the name of his model. at: his positions, the best one first; height: in metres, without ears; top: how far the ears stick out above that
//                                                                                                              speed 3pt mid ins pass hnd stl reb blk str
export const PLAYERS = {
  minifergs: { name: 'Mini Fergs', no: 3, at: ['PG'], height: 0.9, top: 0.2, skills: rate(97, 70, 72, 50, 88, 94, 86, 28, 18, 24), about: 'The quickest of them all, and a pickpocket.' },
  targetbear: { name: 'Target Bear', no: 12, at: ['SG'], height: 1.27, top: 0, skills: rate(72, 97, 86, 46, 64, 68, 60, 40, 36, 46), about: 'Hits the bullseye from anywhere.' },
  cinnamonbear: { name: 'Cinnamon Bear', no: 24, at: ['SF'], height: 1.34, top: 0, skills: rate(80, 66, 76, 80, 60, 70, 64, 60, 56, 58), about: 'A bit of everything, and long legs.' },
  hoppy: { name: 'Hoppy', no: 34, at: ['PF'], height: 1.38, top: 0.35, skills: rate(70, 38, 60, 82, 50, 48, 50, 93, 80, 72), about: 'Nobody jumps higher for a rebound.' },
  poonda: { name: 'Poonda', no: 52, at: ['C'], height: 1.46, top: 0, skills: rate(44, 20, 52, 98, 56, 34, 32, 94, 86, 99), about: 'Will not be moved from under the basket.' },
  lion: { name: 'Lion', no: 2, at: ['PG'], height: 1.22, top: 0, skills: rate(88, 82, 76, 56, 96, 86, 72, 34, 24, 26), about: 'Sees every pass before it is there.' },
  dukebear: { name: 'Duke Bear', no: 14, at: ['SG'], height: 1.32, top: 0, skills: rate(82, 88, 92, 60, 62, 74, 58, 38, 34, 42), about: 'Smooth from mid-range, and at home here.' },
  scarfbear: { name: 'Scarf Bear', no: 21, at: ['SF', 'SG'], height: 1.36, top: 0, skills: rate(74, 80, 74, 66, 72, 68, 78, 52, 48, 52), about: 'Cool in defence, and good with the ball.' },
  zionbear: { name: 'Zion Bear', no: 1, at: ['PF'], height: 1.4, top: 0, skills: rate(74, 32, 56, 97, 42, 54, 42, 76, 68, 90), about: 'All power on the way to the rim.' },
  bunny: { name: 'Bunny', no: 33, at: ['C'], height: 1.5, top: 0.35, skills: rate(56, 26, 60, 86, 58, 36, 38, 92, 98, 84), about: 'The tallest, and swats everything away.' },
  cocacolabear: { name: 'Coca-Cola Bear', no: 10, at: ['PG'], height: 1.2, top: 0, skills: rate(84, 86, 72, 48, 90, 84, 66, 36, 26, 38), about: 'Always refreshing, and cool from long range.' },
  purplemiffy: { name: 'Purple Miffy', no: 7, at: ['SG', 'SF'], height: 1.3, top: 0.35, skills: rate(78, 84, 78, 60, 66, 74, 84, 48, 42, 42), about: 'Long ears, longer arms: the best thief on the wing.' },
  pinkmiffy: { name: 'Pink Miffy', no: 8, at: ['SG', 'SF'], height: 1.3, top: 0.35, skills: rate(88, 72, 84, 76, 68, 82, 60, 48, 40, 40), about: 'Gets to the basket before anybody notices.' },
  frenchbunny: { name: 'French Bunny', no: 15, at: ['PF'], height: 1.4, top: 0, skills: rate(76, 56, 74, 78, 64, 58, 56, 82, 64, 62), about: 'Elegant, with a soft touch for a big one.' },
  rainbowmonkey: { name: 'Rainbow Monkey', no: 44, at: ['C'], height: 1.44, top: 0.1, skills: rate(68, 42, 62, 80, 64, 50, 54, 84, 91, 68), about: 'The quickest center: jumps at everything.' },
  piggy: { name: 'Piggy', no: 4, at: ['PG', 'SG'], height: 1.18, top: 0, skills: rate(80, 78, 78, 62, 84, 80, 76, 44, 30, 52), about: 'Sturdy for a guard, and hard to knock off the ball.' },
  longhorn: { name: 'Longhorn', no: 11, at: ['SG'], height: 1.3, top: 0.18, skills: rate(75, 91, 78, 68, 56, 66, 54, 52, 42, 70), about: 'Shoots threes, and takes the bull\u2019s way inside.' },
  smokeybear: { name: 'Smokey Bear', no: 22, at: ['SF', 'PF'], height: 1.36, top: 0.18, skills: rate(64, 66, 70, 76, 62, 56, 68, 70, 62, 82), about: 'Only you can prevent his rebounds.' },
  sweatermonkey: { name: 'Sweater Monkey', no: 30, at: ['PF', 'C'], height: 1.42, top: 0, skills: rate(70, 64, 66, 76, 56, 52, 60, 84, 82, 58), about: 'Arms for days: shoots over people and blocks them.' },
  polarbear: { name: 'Polar Bear', no: 50, at: ['C'], height: 1.49, top: 0, skills: rate(48, 36, 62, 91, 50, 38, 40, 90, 80, 96), about: 'Cold as ice under the basket.' },
};
for (const id in PLAYERS) Object.assign(PLAYERS[id], { id, model: id });

// The ten places on the court: the first of a team plays point guard, and so on to the center. Who stands in them changes
export const PLACES = { F: ['F', 'F1', 'F2', 'F3', 'F4'], D: ['D', 'D1', 'D2', 'D3', 'D4'] };
// the teams when nobody has chosen: five to begin with, in the order of the positions, and the bench
export const SQUADS = {
  F: ['minifergs', 'targetbear', 'cinnamonbear', 'hoppy', 'poonda', 'cocacolabear', 'purplemiffy', 'pinkmiffy', 'frenchbunny', 'rainbowmonkey'],
  D: ['lion', 'dukebear', 'scarfbear', 'zionbear', 'bunny', 'piggy', 'longhorn', 'smokeybear', 'sweatermonkey', 'polarbear'],
};
// who stands where now: what PLAYERS knows of him, and as `pos` the position that he plays there
export const ROSTER = {};
export function field(squads) { for (const t in PLACES) PLACES[t].forEach((w, i) => { if (ROSTER[w]?.id !== squads[t][i]) ROSTER[w] = { ...PLAYERS[squads[t][i]], pos: POS[i] }; }); }
field(SQUADS);
export const teamOf = (w) => w[0];
export const mates = (t) => PLACES[t];
// is that a fair way to share them out? For what comes over a connection
export const valid = (s) => !!s && ['F', 'D'].every((t) => Array.isArray(s[t]) && s[t].length === 10 && s[t].every((id) => Object.hasOwn(PLAYERS, id))) && new Set([...s.F, ...s.D]).size === 20;

// the names of whoever is on the court, by his place, and of all the twenty
const ONE = { F: 'Fergs', D: 'Duke Bear' }, FIVE = {};
for (const w of [...PLACES.F, ...PLACES.D]) Object.defineProperty(FIVE, w, { enumerable: true, get: () => ROSTER[w].name });
for (const id in PLAYERS) FIVE[id] = PLAYERS[id].name;
export const namesFor = (five) => (five ? FIVE : ONE);

// How much a rating changes: [at 0, at 100], and 1 at 60, which is about the average
const REACH = { speed: [0.76, 1.12], three: [0.45, 1.3], mid: [0.6, 1.25], inside: [0.7, 1.16], pass: [0.55, 1.5], handle: [0.55, 1.5], steal: [0.5, 1.4], rebound: [0.78, 1.2], block: [0.45, 1.4], strength: [0.45, 1.9] };
export function trait(w, k) { const r = ROSTER[w].skills[k], [lo, hi] = REACH[k]; return r < 60 ? lo + (1 - lo) * r / 60 : 1 + (hi - 1) * (r - 60) / 40; }

// What each position asks for, and how well somebody fits it, from 0 to 100. Away from his own positions he is worth a little less
const NEEDS = { PG: { handle: 3, pass: 3, speed: 2.5, three: 1.5, steal: 1 }, SG: { three: 3, mid: 2, handle: 1.5, speed: 1.5, steal: 1 }, SF: { inside: 1.5, mid: 1.5, three: 1.5, speed: 1.5, steal: 1, rebound: 1, strength: 1 }, PF: { inside: 2.5, rebound: 2.5, strength: 1.5, block: 1.5, mid: 1 }, C: { rebound: 2.5, block: 2.5, inside: 2.5, strength: 2 } };
export function fit(id, pos) { const p = PLAYERS[id], n = NEEDS[pos]; let a = 0, b = 0; for (const k in n) { a += p.skills[k] * n[k]; b += n[k]; } return a / b - (p.at.includes(pos) ? 0 : 12); }
// the best way to put five of them in the five positions
export function seat(ids) {
  let best = null, top = -1e9; const go = (at, left, sum) => { if (!left.length) { if (sum > top) { top = sum; best = at; } return; } for (const id of left) go([...at, id], left.filter((x) => x !== id), sum + fit(id, POS[at.length]) + (PLAYERS[id].at.includes(POS[at.length]) ? 15 : 0)); }; go([], ids, 0); return best;
}
