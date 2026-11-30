// Job: seeded randomness. PHASEWELL never calls Math.random while building a quarry: the same seed
// always grows the same world, which is what makes screenshots and trial BEST numbers reproducible.
// Mulberry32 for streams, plus a tiny integer hash and value noise for the rolling shelf.

export class RNG {
  constructor(seed = 1) {
    this.seed = (seed >>> 0) || 1;
    this.state = this.seed;
  }

  // Mulberry32: one multiply-mix step, identical on every engine.
  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(bound) { return Math.floor(this.next() * bound); }

  range(low, high) { return low + this.next() * (high - low); }

  pick(list) { return list[Math.floor(this.next() * list.length)]; }

  chance(probability) { return this.next() < probability; }

  shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const swap = list[i];
      list[i] = list[j];
      list[j] = swap;
    }
    return list;
  }

  // Smooth value noise along x on a coarse lattice; the shelf rolls rather than stairsteps.
  noise1(x, step = 8) {
    const cell = Math.floor(x / step);
    const within = (x - cell * step) / step;
    const a = this.hashAt(cell);
    const b = this.hashAt(cell + 1);
    const t = within * within * (3 - 2 * within);
    return a + (b - a) * t;
  }

  // A stable hash for any integer key, mixed with the world seed.
  hashAt(key) {
    let h = (Math.imul(key, 2654435761) + this.seed * 97) >>> 0;
    h ^= h >>> 15;
    h = Math.imul(h, 2246822519) >>> 0;
    h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }
}

export function seeded(seed) { return new RNG(seed); }
