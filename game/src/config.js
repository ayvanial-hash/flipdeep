// Job: the single table of PHASEWELL's tunables: grid, the five named depths (the last one sweeping
// upward), the phase wave's widths, the delver's physics, mining tempo, hollower behaviour, scoring,
// the four trial seeds and the dusk-quarry palette. Change a number here and the whole game follows.

export const CFG = {
  W: 156,          // quarry width in tiles
  H: 110,          // quarry height in tiles
  TILE: 12,        // pixels per tile at 1x
  CYCLE: 40,       // seconds for one full wavefront sweep
  CYCLES: 8,       // sweeps before the final collapse
  SKY: 8,          // open sky rows above the shelf
  BEDROCK: 103,    // locked anchorstone at and below this row
  maxCores: 6,
  maxHollowers: 3,
  maxCollapses: 3,

  player: {
    w: 0.68, h: 1.45,
    accel: 54, friction: 42,
    run: 7.2, jump: 12.8,
    gravity: 38, maxFall: 30,
    coyote: 0.09, jumpBuffer: 0.12,
    reach: 5.6,
    startX: 34,
  },

  wave: {
    brittle: 0.030,   // phase width, in cycles, of the cracked band behind the front
    gone: 0.112,      // width of the out-of-phase band
    fatigue: 0.034,   // hairline cracks just ahead of the front
    headStart: 0.12,  // clock offset at the start of a run
    runeLead: 0.026,  // a rune drags its own phase back one extra beat
  },

  mine: {
    crack: 0.55,
    cooldown: 0.13,
    swing: 0.11,
  },

  hollower: {
    chase: 1.15,
    eatEvery: 0.42,
    fallAfter: 3.0,   // tiles of fall before it loses its shape
    hoverBandRows: 2,
  },

  scoring: {
    core: 800,
    chain: [0, 0, 150, 300, 500],
    depthClear: 1000,
    hollower: 1200,
    buried: -250,
    waveRider: 50,
  },

  bands: [
    {
      name: 'Skylight Shelf', short: 'SHELF',
      row0: 8, row1: 28, cores: 1,
      off: 0.00, gone: 0.098, brittle: 0.032,
      tint: '#5c7d6b', mood: 'open ground, first light',
    },
    {
      name: 'Hum Hollow', short: 'HOLLOW',
      row0: 28, row1: 46, cores: 1,
      off: 0.135, gone: 0.118, brittle: 0.030,
      tint: '#6c6288', mood: 'narrow tunnels that hum',
    },
    {
      name: 'Ember Loop', short: 'EMBER',
      row0: 46, row1: 64, cores: 1,
      off: 0.285, gone: 0.062, brittle: 0.026,
      tint: '#96604a', mood: 'the front loops back quickly',
    },
    {
      name: 'The Last Seam', short: 'SEAM',
      row0: 64, row1: 81, cores: 1,
      off: 0.435, gone: 0.150, brittle: 0.036,
      tint: '#4b5f7d', mood: 'slow regrowth, double front',
    },
    {
      name: 'The Mirror Seam', short: 'MIRROR',
      row0: 81, row1: 103, cores: 2,
      off: 0.565, gone: 0.118, brittle: 0.034,
      vertical: true, tint: '#6e4f86', mood: 'the wave climbs from below',
    },
  ],

  trials: [
    { id: 'shelf', name: 'SHELF SPRINT', seed: 7, band: 0, blurb: 'open ground, one sun-core' },
    { id: 'hum', name: 'HUM RUN', seed: 11, band: 1, blurb: 'tunnels + a hollower' },
    { id: 'ember', name: 'EMBER CUT', seed: 23, band: 2, blurb: 'fast loop, one core' },
    { id: 'seam', name: 'LAST LIGHT', seed: 41, band: 3, blurb: 'the double front' },
  ],

  pal: {
    voidTop: '#070912',
    voidMid: '#0d1120',
    voidLow: '#151a2b',
    dusk: '#1d2236',
    ink: '#eee6d2',
    dim: '#a49a86',
    faint: '#6f6a60',
    gold: '#f4d28c',
    goldBright: '#ffe9b6',
    amber: '#ffb45f',
    violet: '#a690ff',
    teal: '#83d6c5',
    red: '#e8796a',
    panel: '#11141f',
    prism: '#9ed8ff',
    beacon: '#ffd27a',
    rune: '#d9c6ff',
  },
};

// Row -> depth index. Every system (wave, HUD, worldgen) reads depth from this one table.
export const BAND_OF_ROW = (() => {
  const table = new Uint8Array(CFG.H);
  const last = CFG.bands.length - 1;
  for (let b = 0; b < CFG.bands.length; b++) {
    const band = CFG.bands[b];
    const stop = Math.min(band.row1, CFG.H);
    for (let row = band.row0; row < stop; row++) table[row] = b;
  }
  for (let row = CFG.BEDROCK; row < CFG.H; row++) table[row] = last;
  return table;
})();

export const SCREEN = { w: 1280, h: 860 };
export const STEP = 1 / 60;
