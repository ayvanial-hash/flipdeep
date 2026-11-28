// The screenshot scenes behind ?shot=start|play|end. Each starts a fresh world from the seed and
// plays the real rules forward, so the same seed always gives the same frame: the title, a digger
// riding the rift after a gravity flip with grit slipping past, and a run that ends in the ember.
import { EMBER, STEP, WORLD } from './config.js';
import { MODE_PLAY, MODE_TITLE } from './game.js';

/** Hold controls for `seconds` of play. */
function play(game, seconds, controls) {
  for (let t = 0; t < seconds; t += STEP) {
    game.step(STEP, { move: 0, jump: false, slot: -1, dig: false, place: false, mouse: { x: 0, y: 0 }, ...controls });
  }
}

/** Dig the two columns the digger stands on, one tile down at a time, following it as it falls. */
function digDown(game, depth) {
  for (let i = 0; i < depth; i += 1) {
    const b = game.player.body;
    const y = Math.floor(b.y + 1.75);
    game.digAt(Math.floor(b.x), y);
    game.digAt(Math.floor(b.x + 0.74), y);
    play(game, 0.28, {});
  }
}

/** Walk `steps` columns toward `side`, cutting a two-tile-high tunnel ahead of the digger. */
function tunnel(game, side, steps) {
  for (let i = 0; i < steps; i += 1) {
    const b = game.player.body;
    const x = Math.floor(b.x + 0.35) + side;
    const y = Math.floor(b.y + 1.2);
    game.digAt(x, y);
    game.digAt(x, y - 1);
    play(game, 0.1, { move: side });
  }
}

/** The x of the ember cell nearest the digger. */
function nearestEmber(game) {
  let best = -1;
  for (let x = 0; x < game.world.width; x += 1) {
    for (let y = game.world.height - 4; y < game.world.height; y += 1) {
      if (game.world.get(x, y) !== EMBER) continue;
      if (best < 0 || Math.abs(x - game.player.body.x) < Math.abs(best - game.player.body.x)) best = x;
    }
  }
  return best;
}

/**
 * Set `game` to the named scene (start, play or end; any other name is start), returning the best
 * time the screen shows.
 */
export function stageShot(name, game) {
  game.reset();
  if (name !== 'play' && name !== 'end') {
    game.run.mode = MODE_TITLE;
    return 0;
  }
  game.run.mode = MODE_PLAY;
  play(game, 0.4, {});
  digDown(game, 4);

  if (name === 'play') {
    // Build a ledge beside the shaft, then flip: the digger falls up into the rift while the
    // grit it uncovered slips the other way.
    game.run.slot = 2;
    game.placeAt(Math.floor(game.player.body.x + 1), Math.floor(game.player.body.y + 1));
    game.run.slot = 1;
    game.placeAt(Math.floor(game.player.body.x - 1), Math.floor(game.player.body.y + 1));
    play(game, 0.8, {});
    game.flipGravity();
    play(game, 0.75, { move: 1 });
    game.run.time += 47;
    game.run.message = 'Gravity pulls up';
    game.run.messageTime = 99;
    return 0;
  }

  // end: tunnel to the nearest ember pool and dig down into it.
  const target = nearestEmber(game);
  if (target >= 0) {
    const way = target > game.player.body.x ? 1 : -1;
    for (let i = 0; i < 120 && (target + 0.5 - (game.player.body.x + 0.375)) * way > 0.5; i += 1) tunnel(game, way, 1);
    for (let i = 0; i < 60 && game.run.mode === MODE_PLAY; i += 1) digDown(game, 1);
  }
  if (game.run.mode === MODE_PLAY) {
    // No pool within reach of a straight dig: end the scene at the anchor row instead.
    digDown(game, Math.max(1, WORLD.height - 6 - Math.floor(game.player.body.y)));
  }
  game.run.time += 83;
  return 0;
}
