// Job: the phase-wave engine. Owns the cycle clock, computes each band's wavefront x, turns every
// voxel into SOLID / BRITTLE / GONE, applies destruction and regrowth to the world, and reports the
// events (cycle ends, the final collapse) the run scores.
//
// One wave per ~40 s cycle, per depth band (each band runs its own offset, so the four fronts sweep
// at different moments). For a column x in band b the phase p is the fraction of the cycle since the
// front last crossed it: 0 means the luminous band is exactly on that column. Just behind the front
// p is tiny (brittle), then gone (crystal dust), then the ground regrows and stays solid until the
// next sweep. Anchorstone and the locked bedrock floor never phase.

import { CFG, BAND_OF_ROW } from './config.js';
import { fract, clamp } from './math.js';

export const SOLID = 0;
export const BRITTLE = 1;
export const GONE = 2;

export function stateFromPhase(p, brittle, gone) {
  if (p < brittle) return BRITTLE;
  if (p < brittle + gone) return GONE;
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
    this.fronts = [0, 0, 0, 0];
    this.fronts2 = [0, 0, 0, 0];
    this.regrowCount = 0;
    this.goneCount = 0;
    this.updateFronts();
    this.syncAll(null);
  }

  idx(x, y) { return y * this.W + x; }

  updateFronts() {
    for (let b = 0; b < 4; b++) {
      this.fronts[b] = fract(this.clock - CFG.bands[b].off) * this.W;
      this.fronts2[b] = fract(this.clock - CFG.bands[b].off + 0.5) * this.W;
    }
    this.doubleFront = this.clock >= 2;
  }

  // Fraction of the cycle since band b's front crossed column x. 0 at the front, growing behind it.
  phaseAt(b, x, t = this.clock) {
    return fract(t - (x + 0.5) / this.W - CFG.bands[b].off);
  }

  stateAt(b, x) {
    const band = CFG.bands[b];
    return stateFromPhase(this.phaseAt(b, x), band.brittle, band.gone);
  }

  // Recompute every cell and apply the transitions to the world. `game` is unused by the rules but
  // kept in the signature so a caller can pass the run in for symmetry with update().
  syncAll() {
    const world = this.world;
    const W = this.W;
    const H = this.H;
    const st = this.state;
    let regrown = 0;
    let gone = 0;
    for (let y = 0; y < H; y++) {
      const b = BAND_OF_ROW[y];
      const band = CFG.bands[b];
      const doubleNow = b === 3 && this.doubleFront;
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const type = world.type[i];
        let s;
        if (world.locked[i] || type === 10) {
          s = SOLID;
          this.phase[i] = 0.999;
        } else {
          const lead = type === 8 ? 0.016 : 0;
          const p = this.phaseAt(b, x + lead * this.W, this.clock);
          s = stateFromPhase(p, band.brittle, band.gone);
          if (doubleNow) {
            const s2 = stateFromPhase(fract(p + 0.5), band.brittle, band.gone);
            if (s2 > s) s = s2;
          }
          this.phase[i] = p;
        }
        const old = st[i];
        if (s === old) continue;
        st[i] = s;
        if (s === GONE) {
          gone++;
          world.phaseGone(x, y);
        } else if (s === SOLID && old === GONE) {
          regrown++;
          world.phaseSolid(x, y);
        }
        world.touch(x, y);
      }
    }
    this.regrowCount = regrown;
    this.goneCount = gone;
  }

  // Advance the clock by dt seconds. Returns { cycleStart, final }.
  update(dt) {
    if (this.final) return { cycleStart: -1, final: false };
    const events = { cycleStart: -1, final: false };
    const prevCycle = this.cycle;
    this.clock += dt / CFG.CYCLE;
    if (this.clock >= CFG.CYCLES) {
      this.clock = CFG.CYCLES;
      this.final = true;
      events.final = true;
      this.updateFronts();
      return events;
    }
    this.cycle = Math.floor(this.clock);
    if (this.cycle > prevCycle) {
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

  // Signed tile distance from column x to the next front (positive: the front has yet to arrive).
  frontDistance(b, x) {
    let d = x + 0.5 - this.fronts[b];
    while (d > this.W / 2) d -= this.W;
    while (d < -this.W / 2) d += this.W;
    return d;
  }

  frontSeconds(b, x) {
    return (this.frontDistance(b, x) / this.W) * CFG.CYCLE;
  }

  // How close a front is to column x, 0 (far) .. 1 (on top of it).
  proximity(b, x) {
    return clamp(1 - Math.abs(this.frontDistance(b, x)) / (this.W * 0.5), 0, 1);
  }

  statusAt(x, y) {
    if (x < 0 || x >= this.W || y < 0 || y >= this.H) return 'VOID';
    const i = this.idx(x, y);
    const s = this.state[i];
    if (s === GONE) return 'GONE';
    if (s === BRITTLE) return 'BRITTLE';
    const b = BAND_OF_ROW[y];
    if (this.world.type[i] === 10 || this.world.locked[i]) return 'PERMANENT';
    const band = CFG.bands[b];
    if (this.phase[i] < band.brittle + band.gone + CFG.wave.fatigue) return 'FATIGUE';
    return 'SOLID';
  }

  pct() { return clamp(this.clock / CFG.CYCLES, 0, 1); }
}

export function bandAtRow(y) { return BAND_OF_ROW[y] ?? 3; }
