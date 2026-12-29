// Who plays five on five: two teams of five, each with a number, a position and what he is good and bad at. The first of a
// team is its point guard, and so on to the center. Ratings go from 0 to 100; `trait` turns them into what the rules use (five.js).
export const TEAMS = {
  F: { name: 'Team Green', short: 'GREEN', mark: 'GREEN', cloth: '#0c7a3a', trim: '#ffffff', ink: '#8dff9a' },
  D: { name: 'Team Duke', short: 'DUKE', mark: 'DUKE', cloth: '#0b2f9e', trim: '#ffffff', ink: '#a9c8ff' },
};
export const POSITION = { PG: 'Point guard', SG: 'Shooting guard', SF: 'Small forward', PF: 'Power forward', C: 'Center' };
export const RATINGS = { speed: 'Speed', three: 'Three-point', mid: 'Mid-range', inside: 'Inside', pass: 'Passing', handle: 'Ball handling', steal: 'Steals', rebound: 'Rebounding', block: 'Blocks', strength: 'Strength' };

const rate = (...n) => Object.fromEntries(Object.keys(RATINGS).map((k, i) => [k, n[i]]));
// height: in metres, without ears. The two players of a position add up to the same
//                                                                                    speed 3pt mid ins pass hnd stl reb blk str
export const ROSTER = {
  F: { name: 'Mini Fergs', no: 3, pos: 'PG', model: 'minifergs', height: 0.9, skills: rate(95, 72, 70, 48, 90, 92, 82, 30, 20, 26), about: 'The quickest on the court, and a pickpocket.' },
  F1: { name: 'Target Bear', no: 12, pos: 'SG', model: 'targetbear', height: 1.27, skills: rate(76, 96, 84, 50, 66, 70, 62, 38, 34, 44), about: 'Hits the bullseye from anywhere.' },
  F2: { name: 'Cinnamon Bear', no: 24, pos: 'SF', model: 'cinnamonbear', height: 1.34, skills: rate(78, 68, 78, 76, 62, 68, 66, 58, 54, 56), about: 'A bit of everything, and long legs.' },
  F3: { name: 'Hoppy', no: 34, pos: 'PF', model: 'hoppy', height: 1.38, skills: rate(68, 42, 62, 80, 48, 46, 48, 88, 78, 74), about: 'Nobody jumps higher for a rebound.' },
  F4: { name: 'Poonda', no: 52, pos: 'C', model: 'poonda', height: 1.46, skills: rate(46, 22, 54, 94, 58, 36, 34, 92, 88, 98), about: 'Will not be moved from under the basket.' },
  D: { name: 'Lion', no: 2, pos: 'PG', model: 'lion', height: 1.22, skills: rate(88, 78, 74, 54, 94, 88, 74, 32, 22, 21), about: 'Sees every pass before it is there.' },
  D1: { name: 'Duke Bear', no: 14, pos: 'SG', model: 'dukebear', height: 1.32, skills: rate(80, 90, 88, 58, 64, 72, 60, 36, 32, 40), about: 'Smooth from mid-range, and at home here.' },
  D2: { name: 'Scarf Bear', no: 21, pos: 'SF', model: 'scarfbear', height: 1.36, skills: rate(74, 76, 74, 70, 70, 66, 72, 56, 50, 56), about: 'Cool in defence, and good with the ball.' },
  D3: { name: 'Zion Bear', no: 1, pos: 'PF', model: 'zionbear', height: 1.4, skills: rate(72, 34, 58, 96, 44, 52, 44, 78, 70, 86), about: 'All power on the way to the rim.' },
  D4: { name: 'Bunny', no: 33, pos: 'C', model: 'bunny', height: 1.5, skills: rate(54, 28, 58, 90, 60, 38, 36, 90, 97, 71), about: 'The tallest, and swats everything away.' },
};
export const teamOf = (w) => w[0];
export const mates = (t) => Object.keys(ROSTER).filter((w) => teamOf(w) === t);
// the names of whoever is on the court
const ONE = { F: 'Fergs', D: 'Duke Bear' }, FIVE = Object.fromEntries(Object.entries(ROSTER).map(([w, p]) => [w, p.name]));
export const namesFor = (five) => (five ? FIVE : ONE);

// How much a rating changes: [at 0, at 100], and 1 at 60, which is about the average
const REACH = { speed: [0.82, 1.09], three: [0.45, 1.3], mid: [0.6, 1.25], inside: [0.7, 1.16], pass: [0.55, 1.5], handle: [0.55, 1.5], steal: [0.5, 1.4], rebound: [0.78, 1.2], block: [0.45, 1.4], strength: [0.45, 1.9] };
export function trait(w, k) { const r = ROSTER[w].skills[k], [lo, hi] = REACH[k]; return r < 60 ? lo + (1 - lo) * r / 60 : 1 + (hi - 1) * (r - 60) / 40; }
