// Job: the ten phase-aware voxels of PHASEWELL, their hotbar order, hardness, drop and art palette.
// Also the rules that make anchorstone permanent and phaseglass run a beat ahead of the wave.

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
    id: 6, name: 'glass', hard: 0.16, glow: 0, transparent: true,
    pal: { base: '#47707e', hi: '#9ad0da', lo: '#2c4a55', speck: '#c6f0f3' },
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
];

export const BY_ID = new Map(BLOCKS.map((b) => [b.id, b]));
export const HOTBAR = BLOCKS.map((b) => b.id);

export function blockDef(id) { return BY_ID.get(id) || null; }
export function isOpaque(id) { return id !== AIR && !BY_ID.get(id)?.transparent; }
export function hardnessOf(id) { return BY_ID.get(id)?.hard ?? 0.2; }
export function dropOf(id) { return BY_ID.get(id)?.drop ?? id; }
export function neverPhases(id) { return id === 10; }

// Starting kit: enough to learn building, and one block of the rare permanence.
export const START_KIT = { 1: 6, 2: 24, 5: 18, 6: 6, 8: 10, 9: 3, 10: 1 };
