// Job: the four TRIALS on the menu and the BEST numbers beside them. BEST is not authored by hand:
// each trial runs a deterministic headless simulation at boot against its own real seed, world, phase
// clock and score ledger, descends to its depth, waits out any sweep that has eaten the rock, digs the
// band's cores in order and banks the chain. Same seeds, same numbers, every boot.

import { CFG } from './config.js';
import { World } from './world.js';
import { PhaseEngine } from './phases.js';
import { RunStats } from './score.js';
import { hardnessOf } from './blocks.js';

export const TRIALS = CFG.trials;

let cached = null;

export function simulateTrial(trial) {
  const world = new World(trial.seed);
  const phases = new PhaseEngine(world);
  const stats = new RunStats();
  const band = trial.band;
  const def = CFG.bands[band];

  // The simulated delver descends from the shelf through every band above the target.
  let time = 0;
  for (let b = 0; b <= band; b++) {
    time += 6 + b * 2;
    stats.enterDepth(b + 1);
  }

  const cores = world.cores
    .filter((core) => core.band === band)
    .sort((a, b) => a.x - b.x)
    .slice(0, Math.max(1, def.cores));

  let lastCoreAt = 0;
  for (const core of cores) {
    const travel = 3.5 + Math.hypot(core.tx - 70, core.ty - def.row0) * 0.12;
    time += travel;
    stats.tickChain(time - lastCoreAt);
    lastCoreAt = time;

    // If the front has eaten the core's own rock on arrival, wait for it to grow back.
    const clockAt = CFG.wave.headStart + time / CFG.CYCLE;
    let p = phases.phaseAt(band, core.tx, clockAt, core.ty);
    if (p < def.brittle + def.gone) {
      time += (def.brittle + def.gone - p) * CFG.CYCLE;
      p = def.brittle + def.gone;
    }

    const rock = world.origAt(core.tx, core.ty);
    time += 2.4 + hardnessOf(rock) * 7;
    if (p < 0.06) stats.rider();

    stats.coreTaken();
    stats.mined += 16 + Math.round(hardnessOf(rock) * 8);
    stats.placed += 6;
  }

  // A hollower on the way down for every band below the shelf.
  if (band >= 1) {
    stats.hollowerDissolved();
    stats.mined += 9;
  }
  stats.time = time;
  return Math.round(stats.score);
}

export function trialBests() {
  if (cached) return cached;
  cached = {};
  for (const trial of TRIALS) {
    try {
      cached[trial.id] = simulateTrial(trial);
    } catch {
      cached[trial.id] = CFG.scoring.depthClear * (trial.band + 1);
    }
  }
  return cached;
}

export function refreshTrialBests() {
  cached = null;
  return trialBests();
}
