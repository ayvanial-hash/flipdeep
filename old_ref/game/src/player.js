// The digger: a box that walks, jumps and falls through the block grid toward whichever way gravity
// points, stopped by solid cells on each axis in turn, plus the reach test for the aimed cell.
import { EMBER, PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, vx: 0, vy: 0, onGround: false, facing: 1, gravity: 1 };

  function spawn(x) {
    body.x = x + 0.5 - PLAYER.width / 2;
    body.y = world.groundAt(x) - PLAYER.height - 0.01;
    body.vx = 0;
    body.vy = 0;
    body.facing = 1;
    body.gravity = 1;
  }

  function blocked(x, y) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + PLAYER.width - 1e-4);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + PLAYER.height - 1e-4);
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (world.solid(cx, cy)) return true;
    return false;
  }

  /**
   * Advance one step with `move` (-1, 0, 1), `jump` and gravity's direction (`1` down, `-1` up);
   * returns true when the body touches ember.
   */
  function update(dt, move, jump, gravity) {
    body.gravity = gravity;
    body.vx = move * PLAYER.speed;
    if (move !== 0) body.facing = move;
    if (jump && body.onGround) body.vy = -gravity * PLAYER.jump;
    body.vy += gravity * PLAYER.gravity * dt;
    body.vy = Math.max(-PLAYER.maxFall, Math.min(PLAYER.maxFall, body.vy));

    const nx = body.x + body.vx * dt;
    if (!blocked(nx, body.y)) body.x = nx;
    else body.vx = 0;

    const ny = body.y + body.vy * dt;
    body.onGround = false;
    if (!blocked(body.x, ny)) body.y = ny;
    else {
      if (body.vy * gravity > 0) {
        // Landing: rest against the block that stopped the fall.
        body.y = gravity > 0 ? Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001 : Math.floor(ny) + 1.001;
        body.onGround = true;
      } else {
        // Bumping the far side (a jump against gravity ends here).
        body.y = gravity > 0 ? Math.floor(ny) + 1.001 : Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
      }
      body.vy = 0;
    }

    // A block can slip onto the digger: nudge it out, away from gravity.
    for (let tries = 0; blocked(body.x, body.y) && tries < 60; tries += 1) body.y -= gravity * 0.05;

    const cx = body.x + PLAYER.width / 2;
    const samples = [body.y + 0.15, body.y + PLAYER.height / 2, body.y + PLAYER.height - 0.15];
    return samples.some((py) => world.get(Math.floor(cx), Math.floor(py)) === EMBER);
  }

  /** Whether a cell is within reach of the digger's middle. */
  function reaches(cx, cy) {
    const mx = body.x + PLAYER.width / 2;
    const my = body.y + PLAYER.height / 2;
    return Math.hypot(cx + 0.5 - mx, cy + 0.5 - my) <= PLAYER.reach;
  }

  /** Whether a cell overlaps the digger's box (no placing a block inside yourself). */
  function overlaps(cx, cy) {
    return cx + 1 > body.x && cx < body.x + PLAYER.width && cy + 1 > body.y && cy < body.y + PLAYER.height;
  }

  return { body, spawn, update, reaches, overlaps };
}
