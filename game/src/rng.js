// Job: seeded randomness. Mulberry32 gives the same quarry for the same seed; helpers pick weighted
// blocks, blobs and shuffled spots without ever touching Math.random.

export class RNG {
  constructor(seed = 1) {
    this.seed = (seed >>> 0) || 1;
    this.s = this.seed;
  }

  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(n) { return Math.floor(this.next() * n); }
  range(a, b) { return a + this.next() * (b - a); }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  chance(p) { return this.next() < p; }

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // value noise sampled on a coarse lattice and smoothed, for surface hills
  noise1(x, step = 8) {
    const c = Math.floor(x / step);
    const f = (x - c * step) / step;
    const a = this.hashAt(c);
    const b = this.hashAt(c + 1);
    const t = f * f * (3 - 2 * f);
    return a + (b - a) * t;
  }

  hashAt(i) {
    let h = (i * 2654435761 + this.seed * 97) >>> 0;
    h ^= h >>> 15;
    h = Math.imul(h, 2246822519) >>> 0;
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }
}

export function seeded(seed) { return new RNG(seed); }
