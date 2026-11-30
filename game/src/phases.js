// Job: the phase-wave engine. Holds the cycle clock, computes each depth's front (horizontal in the
// four upper seams, climbing upward through the Mirror Seam), classifies every voxel SOLID / BRITTLE /
// GONE, applies destruction and regrowth to the world, and reports the events the run scores.
//
// One sweep per 40 s cycle. Each band is offset, so the five fronts cross at different moments. For a
// column x in a horizontal band the phase p is the fraction of a cycle since the front last passed:
// p = 0 means the luminous band sits exactly on that column. Behind the front the phase is tiny
// (brittle), then the ground is out of phase (gone dust), then it regrows and waits solid for the next
// sweep. The Mirror Seam runs the same phase down the rows instead of across the columns. Anchorstone
// and the locked bedrock never phase; a rune drags its phase back one extra beat.

import { CFG, BAND_OF_ROW } from './config.js';
import { fract, clamp } from './math.js';

export const SOLID = 0;
export const BRITTLE = 1;
export const GONE = 2;

const BAND_COUNT = CFG.bands.length;

export function stateFromPhase(p, brittleWidth, goneWidth) {
  if (p < brittleWidth) return BRITTLE;
  if (p < brittleWidth + goneWidth) return GONE;
  return SOLID;
}

export class PhaseEngine {
  constructor(world) {
    this.world = world;
    this.W = world.W;
    this.H = world.H;
    this.state = new Uint8Array(this.W * this.H);
    this.phase = new Float32Array(this.W * this.H);
    this.clock = CFG.wave.headStart;
    this.cycle = 0;
    this.final = false;
    this.cycleFlash = 0;
    this.doubleFront = false;
    this.fronts = new Array(BAND_COUNT).fill(0);
    this.fronts2 = new Array(BAND_COUNT).fill(0);
    this.regrowCount = 0;
    this.goneCount = 0;
    this.updateFronts();
    this.syncAll();
  }

  idx(x, y) { return y * this.W + x; }

  bandSpan(band) { return CFG.bands[band].row1 - CFG.bands[band].row0; }

  updateFronts() {
    for (let b = 0; b < BAND_COUNT; b++) {
      const offset = CFG.bands[b].off;
      this.fronts[b] = fract(this.clock - offset) * this.W;
      this.fronts2[b] = fract(this.clock - offset + 0.5) * this.W;
    }
    // The Last Seam runs a second, opposite front once the quarry has had two sweeps to wind up.
    this.doubleFront = this.clock >= 2;
  }

  // Fraction of a cycle since band b's front crossed a cell. 0 at the front, growing behind it.
  // y is only needed for the Mirror Seam; elsewhere a mid-band row is assumed.
  phaseAt(band, x, t = this.clock, y = null) {
    const def = CFG.bands[band];
    if (def.vertical) {
      const span = this.bandSpan(band);
      const row = y == null ? def.row0 + span * 0.5 : y;
      return fract(t - (def.row1 - (row + 0.5)) / span - def.off);
    }
    return fract(t - (x + 0.5) / this.W - def.off);
  }

  stateAt(band, x, y = null) {
    const def = CFG.bands[band];
    return stateFromPhase(this.phaseAt(band, x, this.clock, y), def.brittle, def.gone);
  }

  // Recompute every cell and hand the transitions to the world.
  syncAll() {
    const world = this.world;
    const W = this.W;
    const H = this.H;
    const state = this.state;
    const hold = CFG.wave.runeLead;
    let regrown = 0;
    let gone = 0;

    for (let y = 0; y < H; y++) {
      const b = BAND_OF_ROW[y];
      const def = CFG.bands[b];
      const twin = b === 3 && this.doubleFront;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const type = world.type[i];
        let next;
        if (world.locked[i] || type === 10) {
          next = SOLID;
          this.phase[i] = 0.999;
        } else {
          let p;
          if (def.vertical) {
            p = this.phaseAt(b, x, this.clock, y);
            if (type === 6) p = fract(p - hold);
            else if (type === 8) p = fract(p + 0.016);
          } else {
            const lead = type === 8 ? 0.016 : 0;
            p = this.phaseAt(b, x + lead * W, this.clock);
            if (type === 6) p = fract(p - hold);
          }
          next = stateFromPhase(p, def.brittle, def.gone);
          if (twin) {
            // The second front's state also applies; the worse of the two wins.
            const other = stateFromPhase(fract(p + 0.5), def.brittle, def.gone);
            if (other > next) next = other;
          }
          this.phase[i] = p;
        }

        const prev = state[i];
        if (next === prev) continue;
        state[i] = next;
        if (next === GONE) {
          gone += 1;
          world.phaseGone(x, y);
        } else if (next === SOLID && prev === GONE) {
          regrown += 1;
          world.phaseSolid(x, y);
        }
        world.touch(x, y);
      }
    }
    this.regrowCount = regrown;
    this.goneCount = gone;
  }

  // Advance the clock. Returns { cycleStart, final }.
  update(dt) {
    if (this.final) return { cycleStart: -1, final: false };
    const events = { cycleStart: -1, final: false };
    const wasCycle = this.cycle;
    this.clock += dt / CFG.CYCLE;

    if (this.clock >= CFG.CYCLES) {
      this.clock = CFG.CYCLES;
      this.final = true;
      events.final = true;
      this.updateFronts();
      return events;
    }

    this.cycle = Math.floor(this.clock);
    if (this.cycle > wasCycle) {
      events.cycleStart = this.cycle;
      this.cycleFlash = 1;
    }
    this.cycleFlash = Math.max(0, this.cycleFlash - dt * 0.9);
    this.updateFronts();
    this.syncAll();
    return events;
  }

  // Jump the wave to an absolute clock value (staged scenes, trials), applying all transitions.
  jumpTo(clock) {
    this.clock = clamp(clock, 0, CFG.CYCLES - 0.0001);
    this.cycle = Math.floor(this.clock);
    this.final = false;
    this.updateFronts();
    this.syncAll();
  }

  // Signed tile distance from a cell to its next front. Positive: the front has still to arrive.
  frontDistance(band, x, y = null) {
    const def = CFG.bands[band];
    if (def.vertical) {
      const span = this.bandSpan(band);
      const fraction = fract(this.clock - def.off);
      const frontRow = def.row1 - fraction * span;
      const row = y == null ? def.row0 + span * 0.5 : y;
      return frontRow - (row + 0.5);
    }
    let d = x + 0.5 - this.fronts[band];
    while (d > this.W / 2) d -= this.W;
    while (d < -this.W / 2) d += this.W;
    return d;
  }

  frontSeconds(band, x, y = null) {
    const def = CFG.bands[band];
    const span = def.vertical ? this.bandSpan(band) : this.W;
    return (this.frontDistance(band, x, y) / span) * CFG.CYCLE;
  }

  // How close a front is to a cell: 0 far, 1 on top of it.
  proximityAt(band, x, y = null) {
    const def = CFG.bands[band];
    const span = def.vertical ? this.bandSpan(band) : this.W;
    return clamp(1 - Math.abs(this.frontDistance(band, x, y)) / (span * 0.5), 0, 1);
  }

  proximity(band, x, y = null) { return this.proximityAt(band, x, y); }

  statusAt(x, y) {
    if (x < 0 || x >= this.W || y < 0 || y >= this.H) return 'VOID';
    const i = this.idx(x, y);
    const state = this.state[i];
    if (state === GONE) return 'GONE';
    if (state === BRITTLE) return 'BRITTLE';
    if (this.world.type[i] === 10 || this.world.locked[i]) return 'PERMANENT';
    const def = CFG.bands[BAND_OF_ROW[y]];
    if (this.phase[i] < def.brittle + def.gone + CFG.wave.fatigue) return 'FATIGUE';
    return 'SOLID';
  }

  pct() { return clamp(this.clock / CFG.CYCLES, 0, 1); }
}

export function bandAtRow(y) { return BAND_OF_ROW[y] ?? CFG.bands.length - 1; }
