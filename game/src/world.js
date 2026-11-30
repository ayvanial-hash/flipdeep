// Job: grow and maintain the quarry for one seed. Five named depth bands with distinct character (the
// final one an inverted, ceiling-heavy seam), six buried sun-cores, seeded anchorstone and cloudwool,
// surface trees, and the two phase transitions the wave applies to the tile arrays. The dirty set lets
// the renderer repaint only voxels that changed.

import { CFG, BAND_OF_ROW } from './config.js';
import { RNG } from './rng.js';
import { AIR } from './blocks.js';

export const T = {
  AIR: 0, LOAM: 1, GRIT: 2, SLATE: 3, TIMBER: 4, PLANK: 5,
  RUNE: 6, EMBER: 7, PHASEGLASS: 8, CLOUD: 9, ANCHOR: 10, PRISM: 11, BEACON: 12,
};

export class World {
  constructor(seed) {
    this.seed = (seed >>> 0) || 1;
    this.W = CFG.W;
    this.H = CFG.H;
    const total = this.W * this.H;
    this.type = new Uint8Array(total);
    this.orig = new Uint8Array(total);
    this.placed = new Uint8Array(total);
    this.locked = new Uint8Array(total);
    this.surface = new Uint8Array(this.W);
    this.dirty = new Set();
    this.cores = [];
    this.hollowerSpawns = [];
    this.rng = new RNG(this.seed);
    this.generate();
  }

  idx(x, y) { return y * this.W + x; }

  inside(x, y) { return x >= 0 && y >= 0 && x < this.W && y < this.H; }

  at(x, y) { return this.inside(x, y) ? this.type[y * this.W + x] : 0; }

  origAt(x, y) { return this.inside(x, y) ? this.orig[y * this.W + x] : 0; }

  placedAt(x, y) { return this.inside(x, y) && this.placed[y * this.W + x] === 1; }

  lockedAt(x, y) { return !this.inside(x, y) || this.locked[y * this.W + x] === 1; }

  touch(x, y) {
    if (x >= 0 && y >= 0 && x < this.W && y < this.H) this.dirty.add(y * this.W + x);
  }

  // A voxel's lit edges depend on its four neighbours, so those repaint too.
  touchAround(x, y) {
    this.touch(x, y);
    this.touch(x - 1, y);
    this.touch(x + 1, y);
    this.touch(x, y - 1);
    this.touch(x, y + 1);
  }

  countType(id) {
    let count = 0;
    const tiles = this.type;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === id) count += 1;
    return count;
  }

  setRaw(x, y, id, natural = true) {
    if (!this.inside(x, y)) return;
    const i = y * this.W + x;
    this.type[i] = id;
    this.orig[i] = natural ? id : 0;
    this.placed[i] = natural ? 0 : 1;
    this.dirty.add(i);
  }

  // The wave takes a voxel. Natural rock remembers what it was and grows back behind the front; a
  // player's block phases like everything else, which is why every bridge is only a part-time bridge.
  phaseGone(x, y) {
    if (!this.inside(x, y)) return;
    const i = y * this.W + x;
    const type = this.type[i];
    if (this.locked[i] || type === AIR || type === T.ANCHOR) return;
    if (this.orig[i] === AIR) this.orig[i] = type;
    this.type[i] = AIR;
    this.touchAround(x, y);
  }

  phaseSolid(x, y) {
    if (!this.inside(x, y)) return;
    const i = y * this.W + x;
    if (this.locked[i]) return;
    if (this.type[i] === AIR && this.orig[i] !== AIR) {
      this.type[i] = this.orig[i];
      this.touchAround(x, y);
    }
  }

  // Player mining. Returns the block id removed, or 0. A hand-dug voxel is gone for good.
  breakTile(x, y) {
    if (!this.inside(x, y)) return 0;
    const i = y * this.W + x;
    if (this.locked[i]) return 0;
    const id = this.type[i];
    if (id === AIR) return 0;
    this.type[i] = AIR;
    this.orig[i] = AIR;
    this.placed[i] = 0;
    this.touchAround(x, y);
    return id;
  }

  placeTile(x, y, id) {
    if (!this.inside(x, y) || id === AIR) return false;
    const i = y * this.W + x;
    if (this.locked[i] || this.type[i] !== AIR) return false;
    this.type[i] = id;
    this.orig[i] = id;
    this.placed[i] = 1;
    this.touchAround(x, y);
    return true;
  }

  // ---- generation ------------------------------------------------------

  generate() {
    const { W, H, rng } = this;
    this.cores = [];
    this.hollowerSpawns = [];

    // A rolling shelf, sampled from two octaves of seeded value noise.
    for (let x = 0; x < W; x++) {
      const n = rng.noise1(x, 26) * 0.7 + rng.noise1(x + 91, 9) * 0.3;
      this.surface[x] = clampRow(9 + Math.round(n * 4));
    }

    for (let y = CFG.SKY; y < H; y++) {
      const b = BAND_OF_ROW[y];
      for (let x = 0; x < W; x++) {
        if (y < this.surface[x]) continue;
        const r = rng.hashAt(x * 7 + y * 131 + b * 991);
        let id = T.GRIT;
        if (b === 0) {
          id = y < this.surface[x] + 2 ? T.LOAM : r < 0.26 ? T.SLATE : r > 0.94 ? T.TIMBER : T.GRIT;
        } else if (b === 1) {
          id = r < 0.20 ? T.GRIT : r > 0.92 ? T.TIMBER : T.SLATE;
        } else if (b === 2) {
          id = r < 0.10 ? T.GRIT : r > 0.95 ? T.EMBER : r > 0.91 ? T.RUNE : T.SLATE;
        } else if (b === 3) {
          id = r < 0.18 ? T.EMBER : r > 0.92 ? T.RUNE : r > 0.975 ? T.CLOUD : T.SLATE;
        } else {
          id = r < 0.14 ? T.EMBER : r > 0.90 ? T.PRISM : r > 0.965 ? T.RUNE : T.SLATE;
        }
        this.setRaw(x, y, id, true);
      }
    }

    // The floor is locked anchorstone: never phases, never yields.
    for (let y = CFG.BEDROCK; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        this.type[i] = T.ANCHOR;
        this.orig[i] = AIR;
        this.locked[i] = 1;
      }
    }

    this.carveBands();
    this.plantSurface();
    this.seedAnchorstone();
    this.seedCores();
    this.prepareStart();
    this.seedHollowers();
    this.dirty.clear();
  }

  carveBlob(cx, cy, rx, ry, rng, jitter = 0.32) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (!this.inside(x, y) || y < CFG.SKY || y >= CFG.BEDROCK) continue;
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy < 1 - jitter * rng.hashAt(x * 17 + y * 53)) {
          this.setRaw(x, y, AIR, false);
        }
      }
    }
  }

  carveTunnel(x, y, len, rng, height = 2) {
    const dir = rng.chance(0.5) ? 1 : -1;
    for (let step = 0; step < len; step++) {
      const yy = y + Math.round(Math.sin(step * 0.26 + x * 0.07) * 1.6);
      const x2 = x + step * dir;
      if (!this.inside(x2, yy)) break;
      for (let h = 0; h < height; h++) {
        const ty = yy + h;
        if (ty >= CFG.SKY && ty < CFG.BEDROCK) this.setRaw(x2, ty, AIR, false);
      }
      if (rng.chance(0.10)) this.carveBlob(x2, yy + (rng.chance(0.5) ? 3 : -3), 1.8, 1.4, rng, 0.2);
    }
  }

  carveBands() {
    const rng = this.rng;

    // Skylight Shelf: broad shallow hollows and two long galleries.
    for (let i = 0; i < 8; i++) {
      this.carveBlob(10 + rng.int(this.W - 20), 13 + rng.int(9), 3 + rng.next() * 4, 1.6 + rng.next() * 1.5, rng);
    }
    this.carveTunnel(30, 17, 26, rng, 2);
    this.carveTunnel(104, 20, 30, rng, 2);

    // Hum Hollow: narrow winding tunnels and one long resonant gallery.
    for (let i = 0; i < 4; i++) {
      this.carveTunnel(12 + rng.int(this.W - 40), 31 + rng.int(9), 22 + rng.int(26), rng, 2);
    }
    this.carveTunnel(18, 38, 120, rng, 3);
    for (let i = 0; i < 12; i++) {
      this.carveBlob(8 + rng.int(this.W - 16), 30 + rng.int(13), 1.6 + rng.next() * 1.4, 1.2, rng, 0.2);
    }

    // Ember Loop: looping ring chambers.
    for (let i = 0; i < 4; i++) {
      const cx = 22 + i * 32 + rng.int(7);
      const cy = 51 + rng.int(6);
      const r = 4 + rng.next() * 2;
      for (let a = 0; a < Math.PI * 2; a += 0.17) {
        this.carveBlob(cx + Math.cos(a) * (r + 1.5), cy + Math.sin(a) * (r * 0.62), 2.2, 1.6, rng, 0.25);
      }
    }
    for (let i = 0; i < 6; i++) {
      this.carveBlob(12 + rng.int(this.W - 24), 48 + rng.int(13), 2 + rng.next() * 2.2, 1.6, rng);
    }

    // The Last Seam: tall open chambers the front reaches late and returns to hard.
    for (const cx of [55, 118]) {
      this.carveBlob(cx, 71, 13, 5.2, rng, 0.14);
      this.carveBlob(cx - 9, 66, 5, 3.2, rng, 0.18);
      this.carveBlob(cx + 11, 74, 6, 3.4, rng, 0.18);
    }
    for (let i = 0; i < 5; i++) {
      this.carveBlob(15 + rng.int(this.W - 30), 65 + rng.int(12), 2.6 + rng.next() * 2.2, 2.2, rng);
    }
    this.carveTunnel(20, 78, 112, rng, 3);

    // The Mirror Seam: inverted halls, heavy ceilings and two climbing shafts. Deliberately
    // bottom-heavy so the space reads as an upside-down quarry with the wave rising through it.
    for (const cx of [44, 82, 124]) {
      this.carveBlob(cx, 93, 11, 5.6, rng, 0.16);
      this.carveBlob(cx, 86, 8, 3.4, rng, 0.20);
      this.carveBlob(cx - 7, 99, 5, 2.4, rng, 0.22);
      this.carveBlob(cx + 7, 99, 5, 2.4, rng, 0.22);
    }
    for (const cx of [24, 102]) {
      for (let ry = 83; ry < 101; ry++) {
        this.carveBlob(cx + Math.sin(ry * 0.3) * 2, ry, 2.2, 1.5, rng, 0.2);
      }
    }
    for (let i = 0; i < 7; i++) {
      this.carveBlob(10 + rng.int(this.W - 20), 84 + rng.int(16), 2.4 + rng.next() * 2.4, 2.0, rng);
    }
  }

  plantSurface() {
    const rng = this.rng;
    for (let x = 8; x < this.W - 6; x += 12 + rng.int(9)) {
      if (rng.chance(0.25)) continue;
      const top = this.surface[x];
      const height = 2 + rng.int(4);
      for (let k = 1; k <= height; k++) {
        if (top - k < 3) break;
        this.setRaw(x, top - k, T.TIMBER, true);
      }
      if (rng.chance(0.5) && top - height - 1 > 2) this.setRaw(x + 1, top - height, T.LOAM, true);
    }
    // A few outcrops near the start so the shelf has a silhouette.
    for (const x of [45, 52, 61, 74]) {
      const top = this.findGroundColumn(x, CFG.SKY, 26);
      if (top > 0 && this.at(x, top - 1) === AIR) this.setRaw(x, top - 1, T.SLATE, true);
    }
  }

  seedAnchorstone() {
    const rng = this.rng;
    for (let b = 0; b < CFG.bands.length; b++) {
      const band = CFG.bands[b];
      let placed = 0;
      let guard = 0;
      while (placed < 10 && guard++ < 400) {
        const x = 4 + rng.int(this.W - 8);
        const y = band.row0 + 2 + rng.int(Math.max(2, band.row1 - band.row0 - 4));
        if (this.at(x, y) === AIR) continue;
        this.setRaw(x, y, T.ANCHOR, true);
        if (this.at(x + 1, y) !== AIR && rng.chance(0.55)) this.setRaw(x + 1, y, T.ANCHOR, true);
        placed += 1;
      }
    }
  }

  seedCores() {
    const rng = this.rng;
    // Six cores across five depths: one in each horizontal seam, two in the Mirror Seam.
    const layout = [
      { band: 0, x: 66, y: 17 },
      { band: 1, x: 103, y: 35 },
      { band: 2, x: 42, y: 53 },
      { band: 3, x: 55, y: 71 },
      { band: 4, x: 70, y: 91 },
      { band: 4, x: 120, y: 97 },
    ];
    layout.forEach((spot, index) => {
      const band = CFG.bands[spot.band];
      const x = Math.max(6, Math.min(this.W - 7, spot.x + rng.int(9) - 4));
      const y = Math.max(band.row0 + 3, Math.min(band.row1 - 3, spot.y + rng.int(5) - 2));
      // The core sits inside one rock face; clear a pocket above it so it glows out and is reachable.
      this.setRaw(x, y, spot.band === 2 || spot.band === 4 ? T.EMBER : T.SLATE, true);
      this.setRaw(x, y - 1, AIR, false);
      this.setRaw(x, y - 2, AIR, false);
      this.setRaw(x - 1, y - 1, AIR, false);
      this.setRaw(x + 1, y - 1, AIR, false);
      if (spot.band === 4) this.setRaw(x, y + 1, AIR, false);
      this.cores.push({
        id: index, x: x + 0.5, y: y + 0.5, tx: x, ty: y, band: spot.band,
        taken: false, halo: rng.next() * 6.28,
      });
    });
  }

  prepareStart() {
    const sx = CFG.player.startX;
    const top = this.findGroundColumn(sx, CFG.SKY, 26);
    const ground = top > 0 ? top : 12;
    for (let y = ground - 5; y < ground; y++) {
      for (let x = sx - 4; x <= sx + 5; x++) this.setRaw(x, y, AIR, false);
    }
    for (let x = sx - 5; x <= sx + 6; x++) {
      this.setRaw(x, ground, T.LOAM, true);
      if (this.at(x, ground + 1) === AIR) this.setRaw(x, ground + 1, T.GRIT, true);
    }
  }

  seedHollowers() {
    const rng = this.rng;
    for (let band = 1; band <= 3; band++) {
      const bc = CFG.bands[band];
      let found = null;
      for (let tries = 0; tries < 400 && !found; tries++) {
        const x = 10 + rng.int(this.W - 20);
        const y = bc.row0 + 4 + rng.int(Math.max(2, bc.row1 - bc.row0 - 8));
        if (this.at(x, y) === AIR && this.at(x, y - 1) === AIR && this.at(x, y + 1) !== AIR) {
          found = { x: x + 0.5, y: y + 0.4, band };
        }
      }
      if (!found) {
        const x = 30 + band * 34;
        this.carveBlob(x, bc.row0 + 7, 4, 2.6, rng);
        found = { x: x + 0.5, y: bc.row0 + 7.4, band };
      }
      this.hollowerSpawns.push(found);
    }
  }

  // ---- queries shared by gameplay and staging ---------------------------

  airNear(x, y, radius = 6) {
    for (let r = 1; r <= radius; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const tx = x + dx;
          const ty = y + dy;
          if (this.inside(tx, ty) && this.at(tx, ty) === AIR && ty >= CFG.SKY) return { x: tx, y: ty };
        }
      }
    }
    return null;
  }

  findGroundColumn(x, fromY, toY) {
    for (let y = Math.max(CFG.SKY, fromY); y < Math.min(this.H, toY); y++) {
      if (this.at(x, y) !== AIR && this.at(x, y - 1) === AIR) return y;
    }
    return -1;
  }
}

function clampRow(y) {
  if (y < CFG.SKY) return CFG.SKY;
  if (y > CFG.BEDROCK - 2) return CFG.BEDROCK - 2;
  return y;
}
