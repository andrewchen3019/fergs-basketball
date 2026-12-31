// The full court of five on five, in the match's own metres, and who is on it.
import { ROSTER, teamOf } from './roster.js';

export { teamOf };
export const LONG = 25.5, GOAL = 21, SHOT_CLOCK = 24, THROW_IN = 5; // seconds
export const TEAM = { F: ['F', 'F1', 'F2', 'F3', 'F4'], D: ['D', 'D1', 'D2', 'D3', 'D4'] }, IDS = [...TEAM.F, ...TEAM.D];
export const ROOM = 0.72, EDGE = 0.3, LINE = 0.45; // LINE: how far behind the line one stands who throws the ball in
// how good the computer's players are: shooting, how soon they decide, and at stealing and jumping at shots
export const SKILL = { easy: { name: 'Easy', aim: 0.68, think: 1.9, hands: 0.3, jump: 0.42, wits: 0.3 }, normal: { name: 'Normal', aim: 1, think: 1, hands: 1, jump: 1, wits: 1 }, hard: { name: 'Hard', aim: 1.25, think: 0.75, hands: 1.7, jump: 1.35, wits: 1.4 } };
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const gap = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);
export const toward = (a, b) => Math.atan2(b.v - a.v, b.u - a.u);
export const rival = (t) => (t === 'F' ? 'D' : 'F');
export const big = (w) => ROSTER[w].pos === 'PF' || ROSTER[w].pos === 'C';
export const REST = { u: 0, v: 0, shoot: false, steal: false, post: false, sprint: false, hands: false };
