// Job: small maths helpers used across PHASEWELL. Clamping, interpolation, a deterministic tile hash
// (same tile, same speckle on every seed and machine), distance, and the two formatters the HUD and
// end screen use for the clock and grouped score. Every function here is pure.

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, amount) { return a + (b - a) * amount; }

export function fract(value) { return value - Math.floor(value); }

export function smooth(amount) { return amount * amount * (3 - 2 * amount); }

export function easeOut(amount) { return 1 - (1 - amount) * (1 - amount); }

export function sign(value) { return value < 0 ? -1 : value > 0 ? 1 : 0; }

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// Integer hash to [0,1). Two tiles with the same coordinates always get the same number, which is
// what keeps the quarry's speckle and the dust outlines stable from frame to frame.
export function hash2(x, y, salt = 0) {
  let h = Math.imul(x | 0, 374761393);
  h = (h + Math.imul(y | 0, 668265263)) | 0;
  h = (h + Math.imul(salt | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function pad(value, width) {
  let out = String(Math.max(0, Math.round(value)));
  while (out.length < width) out = `0${out}`;
  return out;
}

export function clockText(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(whole / 60), 2)}:${pad(whole % 60, 2)}`;
}

// 4050 -> "4 050". A thin grouped score reads faster than a long digit run in the HUD.
export function scoreText(value) {
  const digits = String(Math.max(0, Math.round(value)));
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ' ';
    out += digits[i];
  }
  return out;
}
