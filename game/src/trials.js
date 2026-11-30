// Job: the four TRIALS on the menu and their BEST numbers. BEST is not authored: each trial runs a
// deterministic headless simulation at boot, on its own real seed and world, with the same phase
// clock, core placement and score ledger the live run uses: reach the depth, dig the band's cores in
// order, wait out any sweep that has eaten the rock, and bank the chain.

import { CFG } from './config.js';
import { World } from './world.js';
import { PhaseEngine } from './phases.js';
import { RunStats } from './score.js';
import { hardnessOf } from './blocks.js';

export const TRIALS = CFG.trials;

let cache = null;

export function simulateTrial(trial) {
  const world = new World(trial.seed);
  const phases = new PhaseEngine(world);
  const stats = new RunStats();
  const band = trial.band;
  const bandDef = CFG.bands[band];

  // The agent descends from the shelf through every band above the target.
  let time = 0;
  for (let b = 0; b <= band; b++) {
    time += 6 + b * 2;
    stats.enterDepth(b + 1);
  }

  const cores = world.cores
    .filter((c) => c.band === band)
    .sort((a, b) => a.x - b.x)
    .slice(0, Math.max(1, bandDef.cores));

  let last = 0;
  for (const c of cores) {
    const travel = 3.5 + Math.hypot(c.tx - 70, c.ty - bandDef.row0) * 0.12;
    time += travel;
    stats.tickChain(time - last);
    last = time;

    // Wait out the wave if it has eaten the core's own rock at arrival.
    const clockAt = CFG.wave.headStart + time / CFG.CYCLE;
    let p = phases.phaseAt(band, c.tx, clockAt);
    if (p < bandDef.brittle + bandDef.gone) {
      time += (bandDef.brittle + bandDef.gone - p) * CFG.CYCLE;
      p = bandDef.brittle + bandDef.gone;
    }
    const rock = world.origAt(c.tx, c.ty);
    time += 2.4 + hardnessOf(rock) * 7;
    if (p < 0.06) stats.rider();

    const res = stats.coreTaken();
    void res;
    stats.mined += 16 + Math.round(hardnessOf(rock) * 8);
    stats.placed += 6;
  }

  // One hollower on the way down, on every band below the shelf.
  if (band >= 1) {
    stats.hollowerDissolved();
    stats.mined += 9;
  }
  stats.time = time;
  return Math.round(stats.score);
}

export function trialBests() {
  if (cache) return cache;
  cache = {};
  for (const t of TRIALS) {
    try {
      cache[t.id] = simulateTrial(t);
    } catch {
      cache[t.id] = CFG.scoring.depthClear * (t.band + 1);
    }
  }
  return cache;
}

export function refreshTrialBests() { cache = null; return trialBests(); }
