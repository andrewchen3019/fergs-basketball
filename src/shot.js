// How good a shot is, apart from how well it is timed. `odds`: the chance of a perfect release to go in, from where he is,
// how well he is guarded, whether he is on the move, how tired he is and how well he shoots. The timing then keeps all of
// that chance (in the green), a part of it (just beside the green) or nothing. match.js asks, hoops.js shows it to the player.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const HOW = { fade: ['Fadeaway', 0.93, 1], step: ['Step-back', 0.95, 0.85], hook: ['Hook', 0.92, 1], floater: ['Floater', 0.9, 1], layup: ['Layup', 1, 1], tip: ['Tip-in', 0.68, 1], euro: ['Euro step', 0.97, 1], reverse: ['Reverse layup', 0.95, 1] }; // name, what it costs of the odds, and of the green
export const NEAR = 0.05, near = (three) => (three ? 0.1 : NEAR); // so far beside the green there is still a chance, on a three more so

// ease: above 1 against weak opponents: beginners shall see the ball go in now and then
// r: metres from the basket; three: is it one? cover, move, breath: 0 to 1; caught: straight after a pass; able: his trait
export function shotOf({ r, three, style, cover, move, breath, caught, able, ease = 1 }) {
  const [name, cost, narrow] = HOW[style] || [caught && move < 0.35 ? 'Catch-and-shoot' : move > 0.35 ? 'Moving' : 'Set', 1, 1], close = r < 2.6;
  const parts = {
    cover: 1 - (close ? 0.7 * cover : three ? 0.48 * cover ** 1.1 : 0.8 * cover), // a hand in his face makes it hard, not impossible
    distance: (close ? 0.98 : three ? 0.8 : 0.72) * Math.exp(-((Math.max(0, r - 8) / 2) ** 2)),
    move: HOW[style] ? cost : 1 - 0.16 * move,
    tired: 0.86 + 0.14 * breath,
    able: able ** 0.6,
  };
  // left alone, not even the best shooter makes more than so many of them; guarded, his skill still counts
  const odds = clamp(Math.min(three ? 0.85 : close ? 0.98 : 0.8, parts.distance * parts.able * (caught ? 1.05 : 1)) * ease * parts.cover * parts.move * parts.tired, 0.02, three ? 0.9 : 0.98), noun = three ? 'three' : close ? 'shot' : 'jumper';
  // the green: narrower for all that makes a shot hard
  const green = (three ? 1.6 * (1 - 0.2 * cover) : 1 - 0.48 * cover) * (0.72 + 0.28 * breath) * (HOW[style] ? narrow : 1 - 0.25 * move) * (caught ? 1.2 : 1);
  // what was wrong with it, if anything was: a good shot needs no advice
  const loss = { cover: parts.cover, distance: Math.exp(-((Math.max(0, r - 8) / 2) ** 2)), move: parts.move, tired: parts.tired }, worst = Object.keys(loss).sort((a, b) => loss[a] - loss[b])[0], why = odds >= (three ? 0.5 : 0.6) || loss[worst] > 0.85 ? null : worst === 'cover' && cover < 0.5 ? 'near' : worst;
  return { odds, green, name: ['Layup', 'Tip-in', 'Floater', 'Hook', 'Euro step', 'Reverse layup'].includes(name) ? name : `${name} ${noun}`, why };
}
// how much of the odds is left. miss: how far beside the green he let go
export const kept = (miss, three = false) => (miss <= 0 ? 1 : (three ? 0.8 : 0.6) * Math.max(0, 1 - miss / near(three)));
export const feet = (r) => Math.round(r * 3.28084);
