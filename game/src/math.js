// Job: the small scalar helpers PHASEWELL uses everywhere (clamp, lerp, easing, hashed noise) plus
// text formatting for clocks and scores. Nothing here touches game state.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const fract = (v) => v - Math.floor(v);
export const smooth = (t) => t * t * (3 - 2 * t);
export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

// Deterministic integer hash in [0,1), for tile speckle, dust and star placement.
export function hash2(x, y, salt = 0) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (salt | 0) * 1442695041;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function pad(n, len) {
  const s = String(Math.max(0, Math.round(n)));
  return s.length >= len ? s : '0'.repeat(len - s.length) + s;
}

export function clockText(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(s / 60), 2)}:${pad(s % 60, 2)}`;
}

export function scoreText(n) {
  return String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
