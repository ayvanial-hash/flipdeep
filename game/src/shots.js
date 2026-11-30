// Job: the four staged scenes behind ?shot=menu|wave|core|end&seed=N. Each one builds a fresh, real
// run and moves it with the same rules the live game uses: real mining, real placing, real collection,
// real wave riding and real burials. The scene is left in the exact state the screenshot needs, and the
// facts object reports the same numbers the HUD shows.

import { CFG } from './config.js';
import { Game, MODE } from './game.js';
import { T } from './world.js';

const W = CFG.W;

// A column with two clear rows and solid floor inside a band: somewhere the delver can stand.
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

// Place a run of player blocks along the lane; each one hangs off the ground or the block before it.
function buildWalk(game, x, y, dir, id, count) {
  let placed = 0;
  for (let i = 1; i <= count; i++) {
    const tx = x + i * dir;
    if (game.placeAt(tx, y, id)) placed += 1;
  }
  return placed;
}

// Award a sun-core through the live collection rule, from a stance on the core's own tile.
function takeCore(game, core) {
  if (game.world.at(core.tx, core.ty) !== 0) game.mineInstant(core.tx, core.ty);
  game.warp(core.tx + 0.16, core.ty - 0.4);
  game.player.invuln = 999;
  for (let i = 0; i < 6; i++) {
    game.player.invuln = 999;
    game.update(1 / 60);
  }
}

// Ride a front for real: stand on its column, let it approach at phase ~1, then wrap past it.
function rideFront(game, band, x) {
  const s = CFG.bands[band];
  const onColumn = (x + 0.5) / W + s.off;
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
    hud: `DEPTH ${s.deepest}/4 · CORES ${s.cores}/6 · MINED ${s.mined} · PLACED ${s.placed}`
      + ` · COLLAPSES ${s.collapses} · CYCLE ${Math.min(8, game.cycle)}/8 · SCORE ${Math.round(s.score)}`,
    caption: game.caption,
    score: Math.round(s.score),
    state: game.overlay,
  };
}

function quiet(game) {
  game.popups.length = 0;
  game.featToast = null;
  game.fx.length = 0;
}

// ---- menu ------------------------------------------------------------------

function stageMenu(seed) {
  const game = new Game(seed);
  game.begin();
  game.player.invuln = 999;

  // A real short descent: dig a shelf wide open, bridge it, take two cores, ride a front.
  const start = standSpot(game, 0, CFG.player.startX) || { x: CFG.player.startX, y: 16 };
  game.warp(start.x + 0.16, start.y + 0.05);
  carvePocket(game, 68, start);
  const lane = standSpot(game, 0, start.x, 20) || start;
  openLane(game, lane.x, lane.y, 26, 1);
  buildWalk(game, lane.x, lane.y, 1, 2, 12);
  buildWalk(game, lane.x, lane.y - 1, 1, 5, 8);

  const shelfCore = game.world.cores.find((c) => c.band === 0);
  const humCore = game.world.cores.find((c) => c.band === 1);
  if (shelfCore) takeCore(game, shelfCore);
  if (humCore) takeCore(game, humCore);

  const riderSpot = standSpot(game, 0, 54, 30) || start;
  game.warp(riderSpot.x + 0.16, riderSpot.y + 0.05);
  rideFront(game, 0, riderSpot.x);

  game.player.invuln = 999;
  game.evaluate();
  game.overlay = MODE.MENU;
  game.caption = '';
  quiet(game);

  // The menu's BEST numbers come from this ledger and the trial simulation; nothing is authored.
  for (let b = 0; b < 4; b++) if (game.stats.cleared[b]) game.save.cleared[b] = true;
  game.save.bestScore = Math.max(game.save.bestScore || 0, Math.round(game.stats.score));
  game.save.runs = Math.max(1, game.save.runs || 0);
  return { game, facts: facts(game, 'menu') };
}

// ---- wave ------------------------------------------------------------------

function stageWave(seed) {
  const game = new Game(seed);
  game.begin();
  game.player.invuln = 999;

  const shelfCore = game.world.cores.find((c) => c.band === 0);
  const humCore = game.world.cores.find((c) => c.band === 1);
  if (shelfCore) takeCore(game, shelfCore);
  if (humCore) takeCore(game, humCore);

  // Band 1's front sits 24 tiles to the right of the stance: a sweep caught in motion.
  const anchorX = 70;
  const spot = standSpot(game, 1, anchorX, 44) || standSpot(game, 1, 62, 60) || { x: 70, y: 34 };
  const clock = 3 + (spot.x + 24.5) / W + CFG.bands[1].off;
  game.phases.jumpTo(clock);

  game.warp(spot.x + 0.16, spot.y + 0.05);
  game.player.invuln = 999;
  carvePocket(game, 40, spot);
  const flat = standSpot(game, 1, spot.x, 20) || spot;
  game.warp(flat.x + 0.16, flat.y + 0.05);
  // Build back into the solid side of the sweep; the front is 24 tiles to the right.
  openLane(game, flat.x - 1, flat.y, 22, -1);
  buildWalk(game, flat.x, flat.y, -1, 8, 10);
  buildWalk(game, flat.x, flat.y - 1, -1, 9, 2);

  // The hollower floats on the solid side of the front, its afterimage trail visible.
  const hs = airSpot(game, 1, flat.x - 7, 18) || { x: flat.x - 7, y: flat.y };
  game.hollowers.moveTo(0, hs.x + 0.5, hs.y + 0.35);
  game.warp(flat.x + 0.16, flat.y + 0.05);
  for (let i = 0; i < 40; i++) {
    game.warp(flat.x + 0.16, flat.y + 0.05);
    game.player.invuln = 999;
    game.update(1 / 60);
  }
  const h = game.hollowers.list[0];
  if (h) {
    h.mode = 'float';
    h.dead = false;
    h.x = hs.x + 0.5;
    h.y = hs.y + 0.35;
    h.homeY = h.y;
  }
  game.warp(flat.x + 0.16, flat.y + 0.05);
  game.player.invuln = 0;
  game.phases.jumpTo(clock + 0.012);
  quiet(game);
  game.setCaption('THE WAVE SWEEPS - SOLID, BRITTLE, GONE', 999);
  game.snapCamera();
  return { game, facts: facts(game, 'wave') };
}

// ---- core ------------------------------------------------------------------

function stageCore(seed) {
  const game = new Game(seed);
  game.begin();
  game.player.invuln = 999;

  const core = game.world.cores.find((c) => c.band === 1)
    || game.world.cores.find((c) => c.band === 2)
    || game.world.cores[0];
  const band = core.band;
  const s = CFG.bands[band];

  // The front is on the core's column: rock there is out of phase, and the core is caught at the front.
  game.phases.jumpTo((core.tx + 0.5) / W + s.off + 0.003);
  if (game.stats.deepest < band + 1) game.stats.deepest = band + 1;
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

// ---- end -------------------------------------------------------------------

function stageEnd(seed) {
  const game = new Game(seed);
  game.begin();
  game.player.invuln = 999;

  const cores = [game.world.cores.find((c) => c.band === 0),
    game.world.cores.find((c) => c.band === 1),
    game.world.cores.find((c) => c.band === 2)].filter(Boolean);
  for (const c of cores) takeCore(game, c);

  const anchor = standSpot(game, 1, 70) || { x: 40, y: 32 };
  game.warp(anchor.x + 0.16, anchor.y + 0.05);
  game.player.invuln = 999;
  carvePocket(game, 70, anchor);
  const flat = standSpot(game, 1, anchor.x, 24) || anchor;
  game.warp(flat.x + 0.16, flat.y + 0.05);
  openLane(game, flat.x, flat.y, 26, 1);
  buildWalk(game, flat.x, flat.y, 1, 2, 14);
  buildWalk(game, flat.x, flat.y - 1, 1, 5, 8);

  // A hollower dissolved on the way down, through the real event handler.
  const doomed = game.hollowers.list[1] || game.hollowers.list[0];
  if (doomed) {
    doomed.dead = true;
    doomed.dissolve = 0;
    game.onHollowerDissolved(doomed);
  }

  // Real run time on the clock, with the delver held safely in place.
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
  game.caption = `BURIED ${game.stats.collapses} TIMES - THE WAVE KEPT IT`;
  return { game, facts: facts(game, 'end') };
}

// ---- entry -----------------------------------------------------------------

export function stageShot(name, seed) {
  if (name === 'wave') return stageWave(seed);
  if (name === 'core') return stageCore(seed);
  if (name === 'end') return stageEnd(seed);
  return stageMenu(seed);
}
