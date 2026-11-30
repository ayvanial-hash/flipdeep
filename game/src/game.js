// Job: one run of PHASEWELL. Owns the quarry, the phase engine, the delver, the hollowers, the carried
// blocks, the score ledger and the run's outcome. Resolves mining and placing, collects exposed
// sun-cores, notices the wavefront passing the player, buries them when rock closes over the body, and
// ends the run at six cores, three burials or the final collapse on cycle 8.

import { CFG, BAND_OF_ROW, SCREEN } from './config.js';
import { World } from './world.js';
import { PhaseEngine } from './phases.js';
import { Player } from './player.js';
import { Hollowers } from './hollowers.js';
import { RunStats } from './score.js';
import { START_KIT, HOTBAR, hardnessOf, dropOf, blockDef } from './blocks.js';
import { loadSave, evaluateFeats, persistSave } from './feats.js';
import { clamp, dist2 } from './math.js';

export const MODE = { MENU: 'menu', PLAY: 'play', END: 'end' };

const EMPTY_INPUT = {
  left: false, right: false, jump: false, jumpHeld: false, down: false,
  dig: false, place: false, slot: -1, mx: SCREEN.w / 2, my: SCREEN.h / 2,
};

export class Game {
  constructor(seed, opts = {}) {
    this.seed = (seed >>> 0) || 1;
    this.audio = opts.audio || null;
    this.save = opts.save || loadSave();
    this.view = { w: SCREEN.w, h: SCREEN.h };
    this.camera = { x: 0, y: 0 };
    this.t = 0;
    this.shake = 0;
    this.overlay = MODE.MENU;
    this.outcome = '';
    this.endCycle = 1;
    this.trialId = '';
    this.caption = '';
    this.captionTimer = 0;
    this.popups = [];
    this.fx = [];
    this.runFeats = [];
    this.featToast = null;
    this.endButtons = { again: null, menu: null };
    this.aim = { mx: 0, my: 0, tx: 0, ty: 0, valid: false, inReach: false, progress: 0, action: 'mine' };
    this.digTarget = { x: -1, y: -1, p: 0 };
    this.digCooldown = 0;
    this.flags = { onOwnBuild: false, crossedBridge: false, survivedDouble: false, coreInWave: false };
    this.lastPhase = null;
    this.lastPhaseBand = -1;
    this.newRun(this.seed);
  }

  get cycle() { return Math.min(CFG.CYCLES, 1 + Math.floor(this.phases.clock)); }
  get chain() { return this.stats.chainMultiplier; }

  newRun(seed) {
    if (seed !== undefined) this.seed = (seed >>> 0) || this.seed || 1;
    this.world = new World(this.seed);
    this.phases = new PhaseEngine(this.world);
    this.player = new Player();
    const sx = CFG.player.startX;
    const ground = this.world.findGroundColumn(sx, CFG.SKY, 30);
    const feetRow = ground > 0 ? ground : 12;
    this.player.reset(sx + 0.16, feetRow - this.player.h - 0.05);
    this.player.invuln = 1.2;
    this.hollowers = new Hollowers(this.world.hollowerSpawns);
    this.stats = new RunStats();
    this.inv = { ...START_KIT };
    this.hotbarIndex = 0;
    this.popups = [];
    this.fx = [];
    this.runFeats = [];
    this.featToast = null;
    this.caption = '';
    this.captionTimer = 0;
    this.outcome = '';
    this.endCycle = 1;
    this.shake = 0;
    this.overlay = MODE.MENU;
    this.digTarget = { x: -1, y: -1, p: 0 };
    this.digCooldown = 0;
    this.lastPhase = null;
    this.lastPhaseBand = -1;
    this.flags = { onOwnBuild: false, crossedBridge: false, survivedDouble: false, coreInWave: false };
    this.aim.tx = Math.floor(this.player.cx);
    this.aim.ty = Math.floor(this.player.cy);
    this.snapCamera();
  }

  begin() {
    this.overlay = MODE.PLAY;
    this.askMute = null;
    const pts = this.stats.enterDepth(this.playerBand() + 1);
    if (pts) this.popup(`+${pts}`, `${CFG.bands[this.playerBand()].name.toUpperCase()} REACHED`, CFG.pal.gold, true);
    this.setCaption('THE WAVE SWEEPS - SOLID, BRITTLE, GONE', 4.5);
    this.evaluate();
    this.sfx('chime');
  }

  sfx(name) {
    if (!this.audio) return;
    const fn = this.audio[name];
    if (typeof fn === 'function') fn.call(this.audio);
  }

  // ---- world queries ----------------------------------------------------

  isSolidTile(x, y) {
    if (x < 0 || y < 0 || x >= this.world.W || y >= this.world.H) return false;
    const i = y * this.world.W + x;
    if (this.world.type[i] === 0) return false;
    return this.phases.state[i] !== 2;
  }

  phaseGONE(x, y) {
    if (x < 0 || y < 0 || x >= this.world.W || y >= this.world.H) return false;
    return this.phases.state[y * this.world.W + x] === 2;
  }

  playerBand() {
    const y = clamp(Math.floor(this.player.cy), 0, this.world.H - 1);
    return BAND_OF_ROW[y];
  }

  safeSpot(x, y) {
    const p = this.player;
    if (p.overlapsAt(x, y, this)) return false;
    for (let dy = 1; dy <= 4; dy++) {
      if (this.isSolidTile(Math.floor(x + p.w * 0.5), Math.floor(y + p.h + dy))) return true;
    }
    return false;
  }

  // ---- camera / view ----------------------------------------------------

  snapCamera() {
    const T = CFG.TILE;
    const p = this.player;
    this.camera.x = clamp(p.cx * T - this.view.w / 2, 0, Math.max(0, this.world.W * T - this.view.w));
    this.camera.y = clamp(p.cy * T - this.view.h / 2, 0, Math.max(0, this.world.H * T - this.view.h));
  }

  followCamera(dt, rate = 0.12) {
    const T = CFG.TILE;
    const p = this.player;
    const tx = clamp(p.cx * T - this.view.w / 2, 0, Math.max(0, this.world.W * T - this.view.w));
    const ty = clamp(p.cy * T - this.view.h / 2, 0, Math.max(0, this.world.H * T - this.view.h));
    const k = 1 - Math.pow(1 - rate, dt * 60);
    this.camera.x += (tx - this.camera.x) * k;
    this.camera.y += (ty - this.camera.y) * k;
  }

  setView(w, h) {
    this.view = { w, h };
    this.snapCamera();
  }

  // ---- effects ----------------------------------------------------------

  emit(kind, wx, wy, n = 6, color) {
    this.fx.push({ kind, x: wx, y: wy, n, color });
  }

  drainFx() { return this.fx.splice(0, this.fx.length); }

  popup(text, sub, color, big = false, wx = null, wy = null) {
    const T = CFG.TILE;
    const cx = wx == null ? this.view.w / 2 : wx * T - this.camera.x;
    const cy = wy == null ? this.view.h / 2 - 60 : wy * T - this.camera.y;
    this.popups.push({ text, sub: sub || '', color, big, life: 2.6, max: 2.6, cx, cy });
    if (this.popups.length > 7) this.popups.shift();
  }

  setCaption(text, seconds = 3) {
    this.caption = text;
    this.captionTimer = seconds;
  }

  evaluate() {
    const earned = evaluateFeats(this.stats, this.flags, this.save, this.cycle);
    for (const f of earned) {
      if (!this.runFeats.some((r) => r.id === f.id)) this.runFeats.push(f);
      this.featToast = { name: f.name, life: 3.6 };
      this.sfx('rider');
    }
    if (this.flags.onOwnBuild) {
      this.flags.onOwnBuild = false;
      this.flags.crossedBridge = true;
    }
    return earned;
  }

  // ---- actions ----------------------------------------------------------

  mineInstant(tx, ty) {
    if (!this.world.inside(tx, ty)) return 0;
    if (this.world.lockedAt(tx, ty)) return 0;
    const id = this.world.breakTile(tx, ty);
    if (!id) return 0;
    this.stats.mined += 1;
    const drop = dropOf(id);
    if (drop) this.inv[drop] = (this.inv[drop] || 0) + 1;
    this.emit('dust', tx + 0.5, ty + 0.5, 7, blockDef(id)?.pal.hi);
    this.shake = Math.min(0.5, this.shake + 0.05);
    return id;
  }

  canPlace(tx, ty, id) {
    if (!id || !this.world.inside(tx, ty)) return false;
    const i = ty * this.world.W + tx;
    if (this.world.type[i] !== 0 || this.world.lockedAt(tx, ty)) return false;
    if (this.phases.state[i] === 2) return false; // the ground is out of phase: a block would not hold
    if ((this.inv[id] || 0) <= 0) return false;
    const p = this.player;
    if (tx + 1 > p.x && tx < p.x + p.w && ty + 1 > p.y && ty < p.y + p.h) return false;
    return this.isSolidTile(tx + 1, ty) || this.isSolidTile(tx - 1, ty)
      || this.isSolidTile(tx, ty + 1) || this.isSolidTile(tx, ty - 1);
  }

  placeAt(tx, ty, id = HOTBAR[this.hotbarIndex]) {
    if (!this.canPlace(tx, ty, id)) return false;
    if (!this.world.placeTile(tx, ty, id)) return false;
    this.inv[id] -= 1;
    this.stats.placed += 1;
    this.emit('spark', tx + 0.5, ty + 0.5, 5, blockDef(id)?.pal.hi);
    this.sfx('place');
    this.evaluate();
    return true;
  }

  shatterBrittle(tx, ty) {
    const id = this.world.breakTile(tx, ty);
    if (!id) return;
    this.emit('dust', tx + 0.5, ty + 0.5, 5, '#ffe2a8');
    this.sfx('brittle');
  }

  collectCores() {
    const p = this.player;
    for (const c of this.world.cores) {
      if (c.taken) continue;
      if (this.world.at(c.tx, c.ty) !== 0) continue;
      if (dist2(p.cx, p.cy, c.x, c.y) > 2.3 * 2.3) continue;
      c.taken = true;
      const atFront = this.phases.phaseAt(c.band, c.tx) < 0.06;
      const res = this.stats.coreTaken();
      this.popup(`+${res.base}`, `SUN-CORE ${this.stats.cores}/6`, CFG.pal.goldBright, true, c.x, c.y - 1.8);
      if (res.bonus) this.popup(`+${res.bonus}`, `CHAIN x${res.chain}`, CFG.pal.amber, false, c.x + 5.4, c.y - 4.2);
      if (atFront) {
        this.stats.rider();
        this.flags.coreInWave = true;
        if (c.band === 3 && this.phases.doubleFront) this.flags.survivedDouble = true;
        this.popup(`+${CFG.scoring.waveRider}`, 'TAKEN AT THE FRONT', CFG.pal.amber, false, c.x - 5.4, c.y - 4.2);
      }
      this.emit('core', c.x, c.y, 18);
      this.shake = Math.max(this.shake, 0.5);
      this.sfx('chime');
      this.setCaption(`SUN-CORE ${this.stats.cores}/6 TAKEN - CHAIN x${this.stats.chainMultiplier}`, 3.2);
      this.evaluate();
      if (this.stats.cores >= CFG.maxCores) { this.finish('win'); return; }
    }
  }

  checkRider() {
    const b = this.playerBand();
    const x = Math.floor(this.player.cx);
    const p = this.phases.phaseAt(b, x);
    if (this.lastPhaseBand === b && this.lastPhase != null && p < this.lastPhase - 0.5) {
      this.stats.rider();
      this.popup(`+${CFG.scoring.waveRider}`, 'WAVE RIDER', CFG.pal.amber, false, this.player.cx, this.player.y - 1.8);
      this.sfx('rider');
      if (b === 3 && this.phases.doubleFront) this.flags.survivedDouble = true;
      this.evaluate();
    }
    this.lastPhase = p;
    this.lastPhaseBand = b;
  }

  hollowerEat(h) {
    const cx = Math.round(h.x);
    const cy = Math.round(h.y);
    const R = 3.2;
    let best = null;
    let bestD = Infinity;
    for (let y = cy - 3; y <= cy + 3; y++) {
      for (let x = cx - 3; x <= cx + 3; x++) {
        if (!this.world.inside(x, y) || this.world.lockedAt(x, y)) continue;
        const t = this.world.type[y * this.world.W + x];
        if (t === 0 || t === 10) continue;
        const d = dist2(x + 0.5, y + 0.5, h.x, h.y);
        if (d < bestD && d <= R * R) { bestD = d; best = { x, y }; }
      }
    }
    if (!best) return false;
    const id = this.world.breakTile(best.x, best.y);
    if (!id) return false;
    this.emit('ghost', best.x + 0.5, best.y + 0.5, 4);
    return true;
  }

  onHollowerDissolved(h) {
    this.stats.hollowerDissolved();
    this.popup(`+${CFG.scoring.hollower}`, 'HOLLOWER DISSOLVED', CFG.pal.violet, true, h.x, h.y - 1.5);
    this.emit('whoosh', h.x, h.y, 26, '#a690ff');
    this.shake = Math.max(this.shake, 0.7);
    this.sfx('whoosh');
    this.setCaption('HOLLOWER DISSOLVED - ITS OWN GROUND OPENED', 3.4);
    this.evaluate();
  }

  collapse() {
    if (this.overlay !== MODE.PLAY) return;
    this.stats.buried();
    this.popup(`${CFG.scoring.buried}`, 'BURIED BY THE WAVE', CFG.pal.red, true, this.player.cx, this.player.y - 1.5);
    this.shake = 1.1;
    this.sfx('collapse');
    this.setCaption('BURIED - THE WAVE CLOSED OVER YOU', 2.6);
    this.player.invuln = 2.2;
    this.evaluate();
    if (this.stats.collapses >= CFG.maxCollapses) { this.finish('collapsed'); return; }
    this.respawn();
  }

  respawn() {
    const p = this.player;
    let spot = null;
    if (this.safeSpot(p.lastSafe.x, p.lastSafe.y)) spot = { x: p.lastSafe.x, y: p.lastSafe.y };
    if (!spot) {
      const a = this.world.airNear(Math.floor(p.cx), Math.floor(p.cy), 14);
      if (a) spot = { x: a.x + 0.16, y: a.y + 0.35 };
    }
    if (spot) {
      p.x = spot.x;
      p.y = spot.y;
      p.vx = 0;
      p.vy = 0;
      p.onGround = false;
    }
    this.snapCamera();
  }

  warp(x, y) {
    const p = this.player;
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.onGround = false;
    p.lastSafe = { x, y };
    this.snapCamera();
  }

  finish(outcome) {
    if (this.overlay === MODE.END) return;
    this.outcome = outcome;
    this.overlay = MODE.END;
    this.endCycle = this.cycle;
    this.evaluate();
    this.save.runs = (this.save.runs || 0) + 1;
    if (this.stats.score > (this.save.bestScore || 0)) this.save.bestScore = Math.round(this.stats.score);
    if (this.trialId) {
      const prev = this.save.best[this.trialId] || 0;
      if (this.stats.score > prev) this.save.best[this.trialId] = Math.round(this.stats.score);
    }
    for (let b = 0; b < 4; b++) if (this.stats.cleared[b]) this.save.cleared[b] = true;
    persistSave(this.save);
    this.sfx(outcome === 'win' ? 'chime' : 'collapse');
  }

  // ---- per-frame --------------------------------------------------------

  updateAim(input) {
    const T = CFG.TILE;
    const mx = input.mx ?? this.view.w / 2;
    const my = input.my ?? this.view.h / 2;
    const tx = Math.floor((mx + this.camera.x) / T);
    const ty = Math.floor((my + this.camera.y) / T);
    const p = this.player;
    const d = Math.hypot(tx + 0.5 - p.cx, ty + 0.5 - p.cy);
    this.aim.mx = mx;
    this.aim.my = my;
    this.aim.tx = tx;
    this.aim.ty = ty;
    this.aim.inReach = d <= CFG.player.reach;
    this.aim.action = input.place ? 'place' : 'mine';
    if (this.aim.action === 'place') {
      this.aim.valid = this.aim.inReach && this.canPlace(tx, ty, HOTBAR[this.hotbarIndex]);
    } else {
      this.aim.valid = this.aim.inReach && this.world.at(tx, ty) !== 0 && !this.world.lockedAt(tx, ty);
    }
    this.aim.progress = this.digTarget.x === tx && this.digTarget.y === ty ? this.digTarget.p : 0;
  }

  update(dt, input = EMPTY_INPUT) {
    this.t += dt;
    if (this.overlay !== MODE.PLAY) return;
    dt = Math.min(dt, 0.05);
    this.stats.time += dt;
    this.stats.tickChain(dt);
    this.digCooldown = Math.max(0, this.digCooldown - dt);

    if (input.slot >= 0 && input.slot < HOTBAR.length) this.hotbarIndex = input.slot;
    this.updateAim(input);

    const p = this.player;
    p.update(dt, this, input);
    this.checkRider();

    const ev = this.phases.update(dt);
    if (ev.final) { this.finish('final'); return; }
    if (ev.cycleStart > 0) {
      this.setCaption(`CYCLE ${Math.min(CFG.CYCLES, ev.cycleStart + 1)} OF ${CFG.CYCLES} - THE WAVE SWEEPS`, 3);
      this.sfx('collapse');
    }

    const depth = BAND_OF_ROW[clamp(Math.floor(p.cy), 0, this.world.H - 1)] + 1;
    if (depth > this.stats.deepest) {
      const pts = this.stats.enterDepth(depth);
      if (pts) {
        this.popup(`+${pts}`, `${CFG.bands[depth - 1].name.toUpperCase()} REACHED`, CFG.pal.gold, true);
        this.sfx('chime');
        this.evaluate();
      }
    }

    this.hollowers.update(dt, this);

    // mining with the held button
    if (input.dig && this.aim.inReach && this.aim.valid && this.aim.action === 'mine' && this.digCooldown <= 0) {
      const t = this.digTarget;
      if (t.x !== this.aim.tx || t.y !== this.aim.ty) { t.x = this.aim.tx; t.y = this.aim.ty; t.p = 0; }
      const id = this.world.at(t.x, t.y);
      const dur = 0.12 + hardnessOf(id) * 0.85;
      t.p += dt / dur;
      this.player.mineSwing = 1;
      if (Math.random() < dt * 8) this.emit('dust', t.x + 0.5, t.y + 0.5, 1, blockDef(id)?.pal.speck);
      if (Math.random() < dt * 4) this.sfx('dig');
      if (t.p >= 1) {
        this.mineInstant(t.x, t.y);
        t.p = 0;
        this.digCooldown = CFG.mine.cooldown;
        this.sfx('dig');
      }
    } else if (this.digTarget.p > 0) {
      this.digTarget.p = Math.max(0, this.digTarget.p - dt * 3);
    }
    this.aim.progress = this.digTarget.x === this.aim.tx && this.digTarget.y === this.aim.ty ? this.digTarget.p : 0;

    if (input.place) this.placeAt(this.aim.tx, this.aim.ty);

    this.collectCores();
    if (this.overlay !== MODE.PLAY) return;

    if (this.player.invuln <= 0 && this.player.overlapsSolid(this)) this.collapse();
    if (this.overlay !== MODE.PLAY) return;

    if (this.stats.cores >= CFG.maxCores) { this.finish('win'); return; }

    this.followCamera(dt);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
    if (this.captionTimer > 0) {
      this.captionTimer -= dt;
      if (this.captionTimer <= 0) this.caption = '';
    }
    if (this.featToast) {
      this.featToast.life -= dt;
      if (this.featToast.life <= 0) this.featToast = null;
    }
    if (this.audio) this.audio.wave(this.phases.proximity(this.playerBand(), this.player.cx));
  }
}
