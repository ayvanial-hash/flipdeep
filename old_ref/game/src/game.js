// The rules of a run: the world and the digger, the direction gravity pulls, the blocks carried, the
// shards dug, the clock, and how a run ends (every shard found, or the digger in ember). One step
// advances the twist's slipping blocks, the body, and the dig or place the mouse asked for.
import {
  AIR, BLOCKS, GRIT, HOTBAR, LOAM, MESSAGE_TIME, SHARD, SHARDS, SLATE, TILE, VIEW,
} from './config.js';
import { createWorld } from './world.js';
import { createPlayer } from './player.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

export function createGame(random) {
  const world = createWorld(random);
  const player = createPlayer(world);
  const run = {
    mode: MODE_TITLE, time: 0, shards: 0, slot: 0, dug: 0, placed: 0, flips: 0,
    carried: { [LOAM]: 8, [GRIT]: 4, [SLATE]: 0 },
    message: '', messageTime: 0,
  };
  const camera = { x: 0, y: 0 };
  let gravity = 1;
  const events = [];

  function say(text) {
    run.message = text;
    run.messageTime = MESSAGE_TIME;
  }

  function emit(name) {
    events.push(name);
  }

  function reset() {
    world.generate();
    player.spawn(Math.floor(world.width / 2));
    gravity = 1;
    player.body.gravity = 1;
    Object.assign(run, {
      time: 0, shards: 0, slot: 0, dug: 0, placed: 0, flips: 0,
      carried: { [LOAM]: 8, [GRIT]: 4, [SLATE]: 0 },
      message: '', messageTime: 0,
    });
    events.length = 0;
    follow(1);
  }

  /** Flip which way gravity pulls: the twist, free to use at any moment of play. */
  function flipGravity() {
    gravity *= -1;
    player.body.gravity = gravity;
    run.flips += 1;
    say(gravity > 0 ? 'Gravity pulls down' : 'Gravity pulls up');
    emit('flip');
  }

  /** Ease the camera toward the digger, kept inside the world. */
  function follow(rate) {
    const b = player.body;
    const tx = (b.x + 0.4) * TILE - VIEW.width / 2;
    const ty = (b.y + 0.8) * TILE - VIEW.height / 2;
    camera.x += (tx - camera.x) * rate;
    camera.y += (ty - camera.y) * rate;
    camera.x = Math.max(0, Math.min(world.width * TILE - VIEW.width, camera.x));
    camera.y = Math.max(0, Math.min(world.height * TILE - VIEW.height, camera.y));
  }

  /** The cell under a point of the screen. */
  function cellAt(px, py) {
    return { x: Math.floor((px + camera.x) / TILE), y: Math.floor((py + camera.y) / TILE) };
  }

  function digAt(cx, cy) {
    if (!player.reaches(cx, cy)) return false;
    const id = world.dig(cx, cy);
    if (id === AIR) return false;
    run.dug += 1;
    emit('dig');
    if (id === SHARD) {
      run.shards += 1;
      say(run.shards === SHARDS ? 'The last shard!' : `Shard ${run.shards} of ${SHARDS}`);
      emit('shard');
      if (run.shards === SHARDS) {
        run.mode = MODE_WON;
        say('Every shard found');
        emit('win');
      }
    } else if (id in run.carried) {
      run.carried[id] += 1;
      if (id === SLATE) say('Slate — build a ledge to flip from');
    }
    return true;
  }

  function placeAt(cx, cy) {
    const id = HOTBAR[run.slot];
    if (run.carried[id] <= 0 || !player.reaches(cx, cy) || player.overlaps(cx, cy)) return false;
    if (!world.place(cx, cy, id)) return false;
    run.carried[id] -= 1;
    run.placed += 1;
    emit('place');
    return true;
  }

  /** One step of play. */
  function step(dt, controls) {
    if (run.mode !== MODE_PLAY) return;
    run.time += dt;
    if (run.messageTime > 0) run.messageTime = Math.max(0, run.messageTime - dt);
    world.settle(dt, gravity);
    if (player.update(dt, controls.move, controls.jump, gravity)) {
      run.mode = MODE_LOST;
      say('The ember took you');
      emit('lose');
    }
    if (controls.slot >= 0) run.slot = controls.slot;
    const cell = cellAt(controls.mouse.x, controls.mouse.y);
    if (controls.dig) digAt(cell.x, cell.y);
    if (controls.place) placeAt(cell.x, cell.y);
    follow(0.12);
  }

  reset();
  return {
    world, player, run, camera, reset, step, flipGravity, follow, cellAt, digAt, placeAt,
    gravity: () => gravity,
    blockName: (id) => BLOCKS[id].name,
    drainEvents: () => events.splice(0, events.length),
  };
}
