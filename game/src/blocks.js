// Job: the twelve phase-aware voxels of PHASEWELL: ids, hotbar order, hardness, drop, special rules
// and the palette each one is painted from. Anchorstone never phases; phaseglass runs a beat ahead of
// the wave; a rune holds its own phase back one beat; prism lenses bend the front; beacons ping.
// Hotbar keys are 1-0, then '-' for prism and '=' for beacon.

export const AIR = 0;

export const BLOCKS = [
  {
    id: 1, name: 'loam', hard: 0.20, glow: 0,
    pal: { base: '#574b39', hi: '#746546', lo: '#3a3225', speck: '#665741', top: '#8b9a5f' },
  },
  {
    id: 2, name: 'grit', hard: 0.28, glow: 0,
    pal: { base: '#635d75', hi: '#7d7791', lo: '#443f52', speck: '#8d86a0' },
  },
  {
    id: 3, name: 'slate', hard: 0.40, glow: 0,
    pal: { base: '#3c465c', hi: '#54617d', lo: '#282f42', speck: '#69789a' },
  },
  {
    id: 4, name: 'timber', hard: 0.24, glow: 0,
    pal: { base: '#5b432f', hi: '#7c5a3c', lo: '#3c2c1e', speck: '#8f6a47' },
  },
  {
    id: 5, name: 'plank', hard: 0.20, glow: 0,
    pal: { base: '#875f44', hi: '#a3794f', lo: '#5f412c', speck: '#b58c5c' },
  },
  {
    id: 6, name: 'rune', hard: 0.24, glow: 2, sigil: true, holdBeat: true,
    pal: { base: '#4a3c72', hi: '#a690ff', lo: '#2c2547', speck: '#e5dbff' },
  },
  {
    id: 7, name: 'emberbrick', hard: 0.46, glow: 1,
    pal: { base: '#814636', hi: '#ab5d49', lo: '#532b23', speck: '#ffb268' },
  },
  {
    id: 8, name: 'phaseglass', hard: 0.22, glow: 1, transparent: true, lead: 0.016,
    pal: { base: '#35696e', hi: '#9aebdd', lo: '#21484c', speck: '#ddfff6' },
  },
  {
    id: 9, name: 'cloudwool', hard: 0.16, glow: 0, cushion: true,
    pal: { base: '#656088', hi: '#9893c1', lo: '#474364', speck: '#c3bdec' },
  },
  {
    id: 10, name: 'anchorstone', hard: 0.90, glow: 0, neverPhase: true,
    pal: { base: '#2f3540', hi: '#525b6b', lo: '#1b2029', speck: '#f4d28c' },
  },
  {
    id: 11, name: 'prism', hard: 0.54, glow: 2, transparent: true, bendsWave: true,
    pal: { base: '#315a74', hi: '#9ed8ff', lo: '#1c3948', speck: '#e9fbff' },
  },
  {
    id: 12, name: 'beacon', hard: 0.30, glow: 2, ping: true,
    pal: { base: '#6b542c', hi: '#ffd27a', lo: '#3f311a', speck: '#fff2cc' },
  },
];

export const BY_ID = new Map(BLOCKS.map((block) => [block.id, block]));
export const HOTBAR = BLOCKS.map((block) => block.id);

export function blockDef(id) { return BY_ID.get(id) || null; }

export function isOpaque(id) {
  if (id === AIR) return false;
  const def = BY_ID.get(id);
  return def ? !def.transparent : true;
}

export function hardnessOf(id) { return BY_ID.get(id)?.hard ?? 0.2; }

export function dropOf(id) { return BY_ID.get(id)?.drop ?? id; }

export function neverPhases(id) { return id === 10; }

// Starting kit: enough to learn, bridge, mark and ping. The staged wave scene balances on this.
export const START_KIT = { 1: 6, 2: 24, 5: 24, 6: 8, 8: 10, 9: 3, 10: 1, 11: 2, 12: 1 };
