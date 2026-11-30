// Every tuning number of Flipdeep in one place: the world's two islands, the blocks, the digger's
// body and speed, how far it reaches, and the twist's clock. Tiles are the unit of length; seconds
// the unit of time.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is scaled to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The world, in tiles: a floor island around `floor`, an upside-down island hanging from above,
 * and the rift of air between them. */
export const WORLD = { width: 72, height: 56, floor: 40, ceiling: 13 };
/** How many shards a world hides, and how many ember pools lie at its bottom. */
export const SHARDS = 6;
export const EMBER_POOLS = 4;
/** Every this many seconds each loose block slips one tile toward gravity: the twist. */
export const FALL_EVERY = 0.12;
/** How long a HUD message stays on screen, in seconds. */
export const MESSAGE_TIME = 2.6;

export const AIR = 0;
export const TURF = 1;
export const LOAM = 2;
export const SLATE = 3;
export const GRIT = 4;
export const SHARD = 5;
export const EMBER = 6;
export const ANCHOR = 7;

/**
 * Each block kind: its name, its two flat colours (face and edge), whether it is solid, and whether
 * it slips toward gravity when nothing holds it up. Ember is a liquid you sink into.
 */
export const BLOCKS = [
  { name: 'Air', face: null, edge: null, solid: false, loose: false },
  { name: 'Turf', face: '#3f9a70', edge: '#2f7655', solid: true, loose: false },
  { name: 'Loam', face: '#8a5d4a', edge: '#6b4536', solid: true, loose: false },
  { name: 'Slate', face: '#5d6a7c', edge: '#45505f', solid: true, loose: false },
  { name: 'Grit', face: '#d3b878', edge: '#ac9159', solid: true, loose: true },
  { name: 'Shard', face: '#7ce7ff', edge: '#38a9c9', solid: true, loose: false },
  { name: 'Ember', face: '#f2542d', edge: '#b83318', solid: false, loose: false },
  { name: 'Anchor', face: '#272a33', edge: '#171922', solid: true, loose: false },
];

/** The blocks the player can place, in hotbar order (keys 1 to 3); turf digs out as loam. */
export const HOTBAR = [LOAM, GRIT, SLATE];

export const PLAYER = { width: 0.75, height: 1.7, speed: 6.2, jump: 11.5, gravity: 32, reach: 5, maxFall: 30 };
export const BEST_KEY = 'flipdeep-best';
