// The block grid: two islands from a seed — a floor island and an upside-down island hanging from
// the top of the world — with grit veins, ember pools, a few floating slate shelves in the rift, and
// six shards buried in the stone. Reading and writing cells, digging and placing, and the twist:
// loose grit slips toward gravity when nothing holds it up.
import {
  AIR, ANCHOR, BLOCKS, EMBER, EMBER_POOLS, FALL_EVERY, GRIT, LOAM, SHARD, SHARDS, SLATE, TURF, WORLD,
} from './config.js';

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createWorld(random) {
  const w = WORLD.width;
  const h = WORLD.height;
  const cells = new Uint8Array(w * h);
  const state = { cells, shards: [], floor: new Int16Array(w), ceiling: new Int16Array(w), fallClock: 0 };

  const index = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const get = (x, y) => (inside(x, y) ? cells[index(x, y)] : ANCHOR);
  const set = (x, y, id) => {
    if (inside(x, y)) cells[index(x, y)] = id;
  };
  const solid = (x, y) => BLOCKS[get(x, y)].solid;

  /** Scatter grit through a patch of slate. */
  function gritVein(cx, cy, chance) {
    for (let dy = -1; dy <= 2; dy += 1) {
      for (let dx = -1; dx <= 2; dx += 1) {
        if (get(cx + dx, cy + dy) === SLATE && random() < chance) set(cx + dx, cy + dy, GRIT);
      }
    }
  }

  /** Bury one shard in slate somewhere below/above (x, y); false when no slate is near. */
  function buryShard(x, y) {
    for (let step = 0; step < h; step += 1) {
      for (const sy of [y + step, y - step]) {
        if (get(x, sy) === SLATE) {
          set(x, sy, SHARD);
          state.shards.push([x, sy]);
          return true;
        }
        if (step === 0) break;
      }
    }
    return false;
  }

  function generate() {
    cells.fill(AIR);
    state.shards.length = 0;
    state.fallClock = 0;

    // The floor island: rolling turf, a loam crust, then slate down to the anchor row.
    let level = WORLD.floor;
    for (let x = 0; x < w; x += 1) {
      level += (random() - 0.5) * 2.4;
      level = clamp(level, WORLD.floor - 4, WORLD.floor + 4);
      const ground = Math.round(level);
      state.floor[x] = ground;
      for (let y = ground; y < h; y += 1) {
        const depth = y - ground;
        set(x, y, depth === 0 ? TURF : depth < 4 ? LOAM : SLATE);
      }
      set(x, h - 1, ANCHOR);
    }

    // The upside-down island: its turf edge is the underside you stand on after a flip.
    let rim = WORLD.ceiling;
    for (let x = 0; x < w; x += 1) {
      rim += (random() - 0.5) * 2.4;
      rim = clamp(rim, WORLD.ceiling - 4, WORLD.ceiling + 4);
      const bottom = Math.round(rim);
      state.ceiling[x] = bottom;
      set(x, 0, ANCHOR);
      for (let y = 1; y <= bottom; y += 1) {
        const depth = bottom - y;
        set(x, y, depth === 0 ? TURF : depth < 4 ? LOAM : SLATE);
      }
    }

    // Grit veins: loose pockets that will slip as soon as the block under them goes.
    for (let vein = 0; vein < 10; vein += 1) {
      const x = 2 + Math.floor(random() * (w - 4));
      gritVein(x, state.floor[x] + 3 + Math.floor(random() * 8), 0.75);
    }
    for (let vein = 0; vein < 6; vein += 1) {
      const x = 2 + Math.floor(random() * (w - 4));
      gritVein(x, 2 + Math.floor(random() * Math.max(1, state.ceiling[x] - 5)), 0.7);
    }

    // Ember pools, sunk into the bottom of the floor island: dig into one and the run ends.
    for (let pool = 0; pool < EMBER_POOLS; pool += 1) {
      const cx = 5 + Math.floor(random() * (w - 10));
      for (let dx = -3; dx <= 3; dx += 1) {
        for (let dy = 0; dy < 2; dy += 1) set(cx + dx, h - 3 - dy, EMBER);
      }
    }

    // Floating slate shelves in the rift, one of them holding a shard.
    const shelfRows = [23, 27, 31];
    const shelfX = [10, 36, 58];
    const shelfWidth = [5, 4, 6];
    shelfX.forEach((sx, i) => {
      const sy = shelfRows[i];
      for (let dx = 0; dx < shelfWidth[i]; dx += 1) {
        set(sx + dx, sy, i === 1 ? SHARD : SLATE);
      }
      if (i === 1) state.shards.push([sx + 1, sy]);
    });

    // Three shards in the floor's slate, two in the upside-down island's.
    let placed = state.shards.length;
    for (let attempt = 0; placed < SHARDS && attempt < 80; attempt += 1) {
      const x = 3 + Math.floor(random() * (w - 6));
      const y = state.floor[x] + 5 + Math.floor(random() * Math.max(1, h - state.floor[x] - 10));
      if (buryShard(x, y)) placed += 1;
    }
    for (let attempt = 0; placed < SHARDS && attempt < 80; attempt += 1) {
      const x = 3 + Math.floor(random() * (w - 6));
      const y = 2 + Math.floor(random() * Math.max(1, state.ceiling[x] - 5));
      if (buryShard(x, y)) placed += 1;
    }
  }

  /** Dig the cell; returns the block that was there (turf digs out as loam), or AIR when nothing could be dug. */
  function dig(x, y) {
    const id = get(x, y);
    if (id === AIR || id === ANCHOR || id === EMBER || !inside(x, y)) return AIR;
    set(x, y, AIR);
    return id === TURF ? LOAM : id;
  }

  /** Place block `id` in an empty cell; false when the cell is taken. */
  function place(x, y, id) {
    if (!inside(x, y) || get(x, y) !== AIR || id === AIR || id === EMBER || id === SHARD) return false;
    set(x, y, id);
    return true;
  }

  /** The twist: every loose block with air (or ember) ahead of it slips one tile toward gravity. */
  function settle(dt, gravity) {
    state.fallClock += dt;
    if (state.fallClock < FALL_EVERY) return 0;
    state.fallClock -= FALL_EVERY;
    let fell = 0;
    const upward = gravity < 0;
    for (let step = 0; step < h - 1; step += 1) {
      const y = upward ? 1 + step : h - 2 - step;
      for (let x = 0; x < w; x += 1) {
        const id = get(x, y);
        if (!BLOCKS[id].loose) continue;
        const ay = upward ? y - 1 : y + 1;
        const ahead = get(x, ay);
        if (ahead === AIR || ahead === EMBER) {
          set(x, ay, ahead === EMBER ? SLATE : id);
          set(x, y, AIR);
          fell += 1;
        }
      }
    }
    return fell;
  }

  /** The surface of the floor island in column x: the first solid cell below the ceiling island. */
  function groundAt(x) {
    for (let y = Math.max(1, WORLD.floor - 8); y < h; y += 1) if (solid(x, y)) return y;
    return h - 1;
  }

  /** The underside of the hanging island in column x. */
  function rimAt(x) {
    for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
    return 0;
  }

  generate();
  return { state, get, set, solid, dig, place, settle, groundAt, rimAt, generate, width: w, height: h };
}
