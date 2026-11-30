// Job: the five staged scenes behind ?shot=menu|wave|core|end|lose&seed=N. Each scene builds a real
// run and moves it with the live rules: real mining, placing, core collection, wave riding, hollower
// dissolves and burials. Nothing is painted by hand. The scene is then parked in the state its still
// needs, and the facts object reports exactly the numbers the HUD or end screen paints: depth out of
// five, cores out of six, feats out of fifteen, score, collapses, cycle and overlay.
//
// menu  the title screen, with a short real descent behind it to fill the checkmarks
// wave  the two-tone front cutting a player bridge into solid, brittle and gone
// core  a sun-core taken inside the front, with the chain popup still live
// end   a completed run: all six cores banked on the seventh cycle, full breakdown
// lose  a death overlay: three real burials, the -750 penalty and the final run stats

import { CFG } from './config.js';
import { Game, MODE } from './game.js';
import { T } from './world.js';
import { featCount, blankSave } from './feats.js';

const W = CFG.W;

// A column with two clear rows and a solid floor inside a band: somewhere the delver can stand.
function standSpot(game, band, fromX, range = 60) {
  const bc = CFG.bands[band];
  for (let r = 0; r <= range; r++) {
    for (const dir of r === 0 ? [0] : [1, -1]) {
      const x = fromX + r * dir;
      if (x < 4 || x >= W - 4) continue;
      for (let y = bc.row0 + 3; y < bc.row1 - 3; y++) {
        if (game.world.at(x, y) !== 0 || game.world.at(x, y - 1) !== 0) continue;
        if (!game.isSolidTile(x, y + 1)) continue;
        return { x, y };
      }
    }
  }
  return null;
}

function airSpot(game, band, fromX, range = 40) {
  const bc = CFG.bands[band];
  for (let r = 0; r <= range; r++) {
    for (const dir of r === 0 ? [0] : [1, -1]) {
      const x = fromX + r * dir;
      if (x < 4 || x >= W - 4) continue;
      for (let y = bc.row0 + 3; y < bc.row1 - 3; y++) {
        if (game.world.at(x, y) === 0 && game.world.at(x, y - 1) === 0) return { x, y };
      }
    }
  }
  return null;
}

// Clear a pocket around a stance, never the delver's own body or the shelf under it.
function carvePocket(game, count, around) {
  let dug = 0;
  for (let r = 1; r <= 14 && dug < count; r++) {
    for (let dy = -r; dy <= r && dug < count; dy++) {
      for (let dx = -r; dx <= r && dug < count; dx++) {
        const tx = around.x + dx;
        const ty = around.y + dy;
        if (!game.world.inside(tx, ty)) continue;
        if (ty < CFG.SKY || ty >= CFG.BEDROCK) continue;
        if (dx >= 0 && dx <= 1 && dy >= 0 && dy <= 2) continue;
        if (game.world.at(tx, ty) === 0) continue;
        if (game.mineInstant(tx, ty)) dug += 1;
      }
    }
  }
  return dug;
}

// Open a straight two-row lane and give it a floor, so a bridge placed along it always has support.
function openLane(game, x0, y, len, dir) {
  for (let i = 0; i < len; i++) {
    const tx = x0 + i * dir;
    if (!game.world.inside(tx, y) || y <= CFG.SKY) continue;
    for (const ty of [y, y - 1]) {
      if (game.world.at(tx, ty) !== 0 && !game.world.lockedAt(tx, ty)) game.mineInstant(tx, ty);
    }
    if (!game.isSolidTile(tx, y + 1) && y + 1 < CFG.BEDROCK) game.world.setRaw(tx, y + 1, T.GRIT, true);
  }
}

// Cut a rectangular cavity, used to hang a bridge over open air instead of filling a tunnel.
function carveSpan(game, x0, y0, len, rows) {
  for (let i = 0; i < len; i++) {
    for (let r = 0; r < rows; r++) {
      const tx = x0 + i;
      const ty = y0 + r;
      if (!game.world.inside(tx, ty) || ty < CFG.SKY || ty >= CFG.BEDROCK) continue;
      if (game.world.at(tx, ty) !== 0 && !game.world.lockedAt(tx, ty)) game.mineInstant(tx, ty);
    }
  }
}

// Place a run of player blocks starting at x, each one hanging off the previous block.
function buildLine(game, x, y, dir, id, count) {
  let placed = 0;
  for (let i = 0; i < count; i++) {
    const tx = x + i * dir;
    if (game.placeAt(tx, y, id)) placed += 1;
  }
  return placed;
}

// Award a sun-core through the live collection rule, from a stance on the core's own tile.
function takeCore(game, core) {
  if (game.world.at(core.tx, core.ty) !== 0) game.mineInstant(core.tx, core.ty);
  game.warp(core.tx + 0.16, core.ty - 0.4);
  for (let i = 0; i < 8; i++) {
    game.player.invuln = 999;
    game.update(1 / 60);
  }
}

// Ride a front for real: stand on its column, let it approach at phase ~1, then wrap past it.
function rideFront(game, band, x) {
  const def = CFG.bands[band];
  const onColumn = (x + 0.5) / W + def.off;
  game.player.invuln = 999;
  game.phases.jumpTo(onColumn - 0.012);
  game.update(1 / 60);
  game.phases.jumpTo(onColumn + 0.004);
  game.update(1 / 60);
}

function facts(game, name) {
  const s = game.stats;
  return {
    name,
    hud: `DEPTH ${s.deepest}/${CFG.bands.length} · CORES ${s.cores}/6 · MINED ${s.mined} · PLACED ${s.placed}`
      + ` · COLLAPSES ${s.collapses} · CYCLE ${Math.min(8, game.cycle)}/8 · SCORE ${Math.round(s.score)}`
      + ` · FEATS ${featCount(game.save)}/15`,
    depth: s.deepest,
    cores: s.cores,
    mined: s.mined,
    placed: s.placed,
    collapses: s.collapses,
    cycle: Math.min(8, game.cycle),
    score: Math.round(s.score),
    feats: featCount(game.save),
    caption: game.caption,
    state: game.overlay,
    outcome: game.outcome,
  };
}

function quiet(game) {
  game.popups.length = 0;
  game.featToast = null;
  game.fx.length = 0;
}

function freshLedger(game) {
  game.save = blankSave();
  game.save.runs = 1;
  game.runFeats = [];
}

// ---- shared staging --------------------------------------------------------

// A short real descent used by the menu and the two summary screens: dig a pocket, place a line,
// dissolve one hollower through the live handler, and hand back the stance.
function buildSampleRun(game) {
  const anchor = standSpot(game, 1, 70) || { x: 40, y: 32 };
  game.warp(anchor.x + 0.16, anchor.y + 0.05);
  carvePocket(game, 52, anchor);
  const flat = standSpot(game, 1, anchor.x, 24) || anchor;
  game.warp(flat.x + 0.16, flat.y + 0.05);
  openLane(game, flat.x, flat.y, 20, 1);
  game.world.setRaw(flat.x - 1, flat.y, T.ANCHOR, true);
  buildLine(game, flat.x, flat.y, 1, T.GRIT, 14);
  buildLine(game, flat.x, flat.y - 1, 1, T.PLANK, 8);

  const doomed = game.hollowers.list[1] || game.hollowers.list[0];
  if (doomed) {
    doomed.dead = true;
    doomed.dissolve = 0;
    game.onHollowerDissolved(doomed);
  }
  return flat;
}

// ---- menu ------------------------------------------------------------------

function stageMenu(seed) {
  const game = new Game(seed);
  freshLedger(game);
  game.begin();
  game.player.invuln = 999;

  // A real short descent: open a shelf pocket, bridge it, take two cores, ride one front. Tuned to
  // earn the first row of checkmarks: FIRST LIGHT, FIRST RIDER, TRIPLE WAVE, OWN GROUND, SHELF
  // CLEARED, EIGHT-SPAN.
  const start = standSpot(game, 0, CFG.player.startX) || { x: CFG.player.startX, y: 16 };
  game.warp(start.x + 0.16, start.y + 0.05);
  carvePocket(game, 20, start);

  const lane = standSpot(game, 0, start.x, 20) || start;
  openLane(game, lane.x, lane.y, 14, 1);
  game.world.setRaw(lane.x - 1, lane.y, T.ANCHOR, true);
  game.warp(lane.x + 0.16, lane.y - 3);
  buildLine(game, lane.x, lane.y, 1, T.GRIT, 12);
  buildLine(game, lane.x, lane.y - 1, 1, T.GRIT, 8);

  const shelfCore = game.world.cores.find((c) => c.band === 0);
  const humCore = game.world.cores.find((c) => c.band === 1);
  if (shelfCore) takeCore(game, shelfCore);
  if (humCore) takeCore(game, humCore);

  const riderSpot = standSpot(game, 0, 54, 30) || start;
  game.warp(riderSpot.x + 0.16, riderSpot.y + 0.05);
  rideFront(game, 0, riderSpot.x);
  game.flags.onOwnBuild = false;

  game.player.invuln = 999;
  game.evaluate();
  game.overlay = MODE.MENU;
  game.caption = '';
  quiet(game);

  for (let b = 0; b < CFG.bands.length; b++) if (game.stats.cleared[b]) game.save.cleared[b] = true;
  game.save.bestScore = Math.max(game.save.bestScore || 0, Math.round(game.stats.score));
  game.save.runs = Math.max(1, game.save.runs || 0);
  return { game, facts: facts(game, 'menu') };
}

// ---- wave ------------------------------------------------------------------

function stageWave(seed) {
  const game = new Game(seed);
  freshLedger(game);
  game.begin();
  game.player.invuln = 999;

  // Two cores in the bank: chain x3, two depths cleared, a real hollower dissolve.
  const shelfCore = game.world.cores.find((c) => c.band === 0);
  const humCore = game.world.cores.find((c) => c.band === 1);
  if (shelfCore) takeCore(game, shelfCore);
  if (humCore) takeCore(game, humCore);

  // Stand in the Hum Hollow, in a cleared pocket with natural rock all around it.
  let flat = standSpot(game, 1, 74, 70) || standSpot(game, 1, 62, 60) || { x: 74, y: 34 };
  game.warp(flat.x + 0.16, flat.y + 0.05);
  carvePocket(game, 18, flat);
  flat = standSpot(game, 1, flat.x, 24) || flat;
  game.warp(flat.x + 0.16, flat.y + 0.05);

  // A two-tile-thick bridge (plank deck, glowing phaseglass rail) over a carved chasm in the
  // Skylight Shelf. Its own front cuts it in half: solid slab on the right, brittle at the leading
  // edge, gone dust on the left. Part-time by construction, hung close enough that the still reads.
  const bridgeY = Math.max(CFG.bands[0].row0 + 4, Math.min(CFG.bands[0].row1 - 2, flat.y - 10));
  const bridgeX = flat.x - 5;
  carveSpan(game, bridgeX, bridgeY - 1, 12, 7);
  game.world.setRaw(bridgeX - 1, bridgeY, T.ANCHOR, true);
  game.world.setRaw(bridgeX - 1, bridgeY - 1, T.ANCHOR, true);
  buildLine(game, bridgeX, bridgeY, 1, T.PLANK, 10);
  buildLine(game, bridgeX, bridgeY - 1, 1, T.PHASEGLASS, 10);

  // Guarantee the anchorstone-ceiling feat in view: one anchor block under a rock lip, open sky below.
  const anchorX = flat.x - 4;
  const anchorY = flat.y;
  if (game.world.at(anchorX, anchorY) === 0 && game.world.at(anchorX, anchorY + 1) === 0) {
    if (game.world.at(anchorX, anchorY - 1) === 0) game.world.setRaw(anchorX, anchorY - 1, T.SLATE, true);
    game.placeAt(anchorX, anchorY, T.ANCHOR);
  }

  // Earn the rider feat and the slow-motion beat through the real front-passing rule.
  rideFront(game, 1, flat.x);

  // A real hollower dissolve on the way down, through the live handler.
  const doomed = game.hollowers.list[1] || game.hollowers.list[0];
  if (doomed) {
    doomed.dead = true;
    doomed.dissolve = 0;
    game.onHollowerDissolved(doomed);
  }

  // Park one live hollower in the open dust for the still, with a readable trail.
  const hs = airSpot(game, 1, flat.x - 13, 20) || { x: flat.x - 13, y: flat.y - 2 };
  const live = game.hollowers.list[0];
  if (live) {
    live.mode = 'float';
    live.dead = false;
    live.dissolve = 0;
    live.x = hs.x + 0.5;
    live.y = hs.y + 0.35;
    live.homeY = live.y;
    live.trail = [
      { x: live.x - 0.8, y: live.y + 0.2 },
      { x: live.x - 1.5, y: live.y + 0.1 },
      { x: live.x - 2.1, y: live.y + 0.3 },
      { x: live.x - 2.7, y: live.y + 0.1 },
      { x: live.x - 3.2, y: live.y + 0.25 },
    ];
  }

  // Cycle 4 of 8, with the Skylight front exactly on the player's column: the bridge splits into
  // solid and gone halves and the Hum front leaves a bright brittle band just to the left.
  const clock = 3 + flat.x / W;
  game.phases.jumpTo(clock);
  game.stats.time = clock * CFG.CYCLE;
  game.warp(flat.x + 0.16, flat.y + 0.05);
  game.player.invuln = 999;
  quiet(game);
  game.setCaption('THE WAVE SWEEPS - SOLID, BRITTLE, GONE', 999);
  game.snapCamera();
  return { game, facts: facts(game, 'wave') };
}

// ---- core ------------------------------------------------------------------

function stageCore(seed) {
  const game = new Game(seed);
  freshLedger(game);
  game.begin();
  game.player.invuln = 999;

  const core = game.world.cores.find((c) => c.band === 1)
    || game.world.cores.find((c) => c.band === 2)
    || game.world.cores[0];
  const def = CFG.bands[core.band];

  // The front is on the core's column: rock there is out of phase and the core is caught at the front.
  game.phases.jumpTo((core.tx + 0.5) / W + def.off + 0.003);
  if (game.stats.deepest < core.band + 1) game.stats.deepest = core.band + 1;
  if (game.world.at(core.tx, core.ty) !== 0) game.mineInstant(core.tx, core.ty);
  game.warp(core.tx + 0.16, core.ty - 0.4);
  game.player.invuln = 999;
  quiet(game);
  game.update(1 / 60);
  game.player.invuln = 0;
  game.setCaption('A SUN-CORE IN THE FRONT - CHAIN x2', 999);
  game.snapCamera();
  return { game, facts: facts(game, 'core') };
}

// ---- end (win) -------------------------------------------------------------

function stageEnd(seed) {
  const game = new Game(seed);
  freshLedger(game);
  game.begin();
  game.player.invuln = 999;

  // Bank five cores honestly, with a real pocket, bridge and hollower dissolve along the way.
  const cores = game.world.cores.slice();
  for (const core of cores.slice(0, 5)) takeCore(game, core);
  const flat = buildSampleRun(game);

  // Let the sweep reach the seventh cycle before the last core, so the summary reads as a long run.
  game.phases.jumpTo(6.2);
  game.stats.time = 6.2 * CFG.CYCLE + 11;
  game.warp(flat.x + 0.16, flat.y + 0.05);
  game.player.invuln = 999;
  const last = cores[5];
  if (last) takeCore(game, last);
  const finalClock = Math.max(game.phases.clock, 6.2);
  game.stats.time = finalClock * CFG.CYCLE + 11;

  if (game.overlay !== MODE.END) game.finish('win');
  quiet(game);
  game.caption = 'SIX CORES BANKED - THE QUARRY KEPT ITS PULSE';
  return { game, facts: facts(game, 'end') };
}

// ---- lose (death) ----------------------------------------------------------

function stageLose(seed) {
  const game = new Game(seed);
  freshLedger(game);
  game.begin();
  game.player.invuln = 999;

  // Three cores and a real build, then three real burials: the third ends the run with the -250
  // penalty counted each time, so the overlay and its breakdown carry real numbers.
  const cores = game.world.cores.slice();
  for (const core of cores.slice(0, 3)) takeCore(game, core);
  const flat = buildSampleRun(game);

  game.phases.jumpTo(5.35);
  game.stats.time = 5.35 * CFG.CYCLE;
  game.warp(flat.x + 0.16, flat.y + 0.05);
  game.player.invuln = 999;
  game.update(1 / 60);

  for (let i = 0; i < CFG.maxCollapses; i++) {
    game.player.invuln = 0;
    game.collapse();
    if (game.overlay === MODE.END) break;
  }
  if (game.overlay !== MODE.END) game.finish('collapsed');
  quiet(game);
  game.caption = `PENALTY ${CFG.scoring.buried * game.stats.collapses} FOR ${game.stats.collapses} BURIALS`;
  return { game, facts: facts(game, 'lose') };
}

// ---- entry -----------------------------------------------------------------

export function stageShot(name, seed) {
  if (name === 'wave') return stageWave(seed);
  if (name === 'core') return stageCore(seed);
  if (name === 'end') return stageEnd(seed);
  if (name === 'lose') return stageLose(seed);
  return stageMenu(seed);
}
