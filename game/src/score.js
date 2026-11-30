// Job: the run ledger. Counts every scored action, keeps the sun-core chain window, and produces the
// breakdown both the HUD and the end screen show. The numbers the menu promises live here:
// 800 per core, a chain bonus, 1000 per depth reached, 1200 per hollower, -250 per burial, +50 per
// wave ride. One cleared flag per named depth.

import { CFG } from './config.js';

export class RunStats {
  constructor() {
    this.mined = 0;
    this.placed = 0;
    this.cores = 0;
    this.collapses = 0;
    this.depthsCleared = 0;
    this.cleared = new Array(CFG.bands.length).fill(false);
    this.deepest = 1;
    this.hollowers = 0;
    this.riders = 0;
    this.chain = 1;
    this.bestChain = 1;
    this.chainTimer = 0;
    this.coreScore = 0;
    this.chainScore = 0;
    this.depthScore = 0;
    this.hollowerScore = 0;
    this.buriedScore = 0;
    this.riderScore = 0;
    this.time = 0;
  }

  get score() {
    return this.coreScore + this.chainScore + this.depthScore
      + this.hollowerScore + this.buriedScore + this.riderScore;
  }

  get chainMultiplier() { return Math.min(4, Math.max(1, this.chain)); }

  // The chain window bleeds back to x1 if no core lands inside it.
  tickChain(dt) {
    if (this.chainTimer <= 0) return;
    this.chainTimer -= dt;
    if (this.chainTimer <= 0 && this.chain > 1) this.chain = 1;
  }

  coreTaken() {
    this.cores += 1;
    this.coreScore += CFG.scoring.core;
    this.chain = Math.min(4, this.chain + 1);
    this.bestChain = Math.max(this.bestChain, this.chain);
    this.chainTimer = 14;
    const bonus = CFG.scoring.chain[this.chainMultiplier] ?? 0;
    this.chainScore += bonus;
    return { base: CFG.scoring.core, bonus, chain: this.chainMultiplier };
  }

  enterDepth(depth) {
    this.deepest = Math.max(this.deepest, depth);
    const index = depth - 1;
    if (index < 0 || index >= this.cleared.length || this.cleared[index]) return 0;
    this.cleared[index] = true;
    this.depthsCleared += 1;
    this.depthScore += CFG.scoring.depthClear;
    return CFG.scoring.depthClear;
  }

  hollowerDissolved() {
    this.hollowers += 1;
    this.hollowerScore += CFG.scoring.hollower;
    return CFG.scoring.hollower;
  }

  buried() {
    this.collapses += 1;
    this.buriedScore += CFG.scoring.buried;
    return CFG.scoring.buried;
  }

  rider() {
    this.riders += 1;
    this.riderScore += CFG.scoring.waveRider;
    return CFG.scoring.waveRider;
  }

  breakdown() {
    return [
      { label: 'SUN-CORES', detail: `${this.cores} x ${CFG.scoring.core}`, value: this.coreScore },
      { label: 'CHAIN BONUS', detail: `BEST x${this.bestChain}`, value: this.chainScore },
      { label: 'DEPTHS CLEARED', detail: `${this.depthsCleared} x ${CFG.scoring.depthClear}`, value: this.depthScore },
      { label: 'HOLLOWERS DISSOLVED', detail: `${this.hollowers} x ${CFG.scoring.hollower}`, value: this.hollowerScore },
      { label: 'WAVE RIDER', detail: `${this.riders} x +${CFG.scoring.waveRider}`, value: this.riderScore },
      { label: 'BURIED', detail: `${this.collapses} x ${CFG.scoring.buried}`, value: this.buriedScore },
    ];
  }
}
