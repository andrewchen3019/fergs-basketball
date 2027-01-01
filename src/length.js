// How long a game lasts: to so many points, or so many minutes (with overtime if it is even then).
const points = (n) => ({ id: `p${n}`, name: `First to ${n}`, goal: n, secs: null }), minutes = (n) => ({ id: `m${n}`, name: `${n} minutes`, goal: 999 /* nobody gets there */, secs: n * 60 });
const ONE = [points(7), points(11), points(21), minutes(2), minutes(5), minutes(10)], FIVE = [points(11), points(21), points(31), minutes(2), minutes(5), minutes(10)];
export const lengths = (five) => (five ? FIVE : ONE);
export const USUAL = { one: 'p11', five: 'p21' }, KEY = (five) => `fergs-length-${five ? 'five' : 'one'}`;
export const lengthOf = (id, five) => lengths(five).find((l) => l.id === id) || lengths(five).find((l) => l.id === USUAL[five ? 'five' : 'one']);
export const kept = (five) => { let id = null; try { id = localStorage.getItem(KEY(five)); } catch { /* the usual */ } return lengthOf(id, five); };
export const keep = (id, five) => { try { localStorage.setItem(KEY(five), id); } catch { /* not kept */ } };
// 4:07
export const clockText = (s) => { const n = Math.ceil(s - 1e-6); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
