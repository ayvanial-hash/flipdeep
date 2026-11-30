// Job: the delver's body. Acceleration, variable-height jumping, tile collision against the live phase
// grid, brittle floor giving way, cloudwool cushioning and the remembered safe spot a burial respawns
// at. Mining and placing live in game.js so every score point stays on one ledger.

import { CFG } from './config.js';
import { clamp } from './math.js';

export class Player {
  constructor() {
    this.w = CFG.player.w;
    this.h = CFG.player.h;
    this.reset(CFG.player.startX, 4);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.facing = 1;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.walk = 0;
    this.mineSwing = 0;
    this.brittleTime = 0;
    this.fallFrom = y;
    this.cushion = 0;
    this.invuln = 1.0;
    this.lastSafe = { x, y };
    this.safeTimer = 0;
  }

  get cx() { return this.x + this.w * 0.5; }
  get cy() { return this.y + this.h * 0.5; }

  update(dt, game, input) {
    this.invuln = Math.max(0, this.invuln - dt);
    this.cushion = Math.max(0, this.cushion - dt);
    this.mineSwing = Math.max(0, this.mineSwing - dt * 4.2);

    const P = CFG.player;
    let dir = 0;
    if (input.left) dir -= 1;
    if (input.right) dir += 1;
    if (dir !== 0) {
      this.facing = dir;
      this.vx = clamp(this.vx + dir * P.accel * dt, -P.run, P.run);
      this.walk += Math.abs(this.vx) * dt * 2.2;
    } else {
      const drag = P.friction * dt;
      this.vx = Math.abs(this.vx) <= drag ? 0 : this.vx - Math.sign(this.vx) * drag;
    }

    // Jump buffering and coyote time: both are forgiving, neither is a cheat.
    if (input.jump) this.jumpBuffer = P.jumpBuffer;
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    this.coyote = this.onGround ? P.coyote : Math.max(0, this.coyote - dt);

    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = -P.jump;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this.onGround = false;
      game.sfx('jump');
    }
    if (!input.jumpHeld && this.vy < 0) this.vy += P.gravity * 1.6 * dt; // releasing early = short hop

    this.vy = Math.min(P.maxFall, this.vy + P.gravity * dt);
    if (input.down && !this.onGround) this.vy = Math.min(P.maxFall, this.vy + P.gravity * 0.6 * dt);
    if (this.cushion > 0) this.vy = Math.min(7.5, this.vy);

    const wasGround = this.onGround;
    this.moveX(this.vx * dt, game);
    this.onGround = false;
    this.moveY(this.vy * dt, game);

    if (this.onGround && !wasGround) {
      if (this.y - this.fallFrom > 2) game.sfx('land');
      this.fallFrom = this.y;
    }
    if (!this.onGround) this.fallFrom = Math.min(this.fallFrom, this.y);

    if (this.onGround) {
      const support = this.supportTile(game);
      if (support) {
        const status = game.phases.statusAt(support.x, support.y);
        if (status === 'BRITTLE') {
          // A cracked tile cannot carry you for long.
          this.brittleTime += dt;
          if (this.brittleTime > 0.24) {
            game.shatterBrittle(support.x, support.y);
            this.brittleTime = 0;
            this.vy = Math.max(this.vy, 1.5);
            this.onGround = false;
          }
        } else {
          this.brittleTime = 0;
        }
        if (game.world.at(support.x, support.y) === 9) this.cushion = 1.4;
        if (game.world.placedAt(support.x, support.y)) game.flags.onOwnBuild = true;
        this.safeTimer += dt;
        if (this.safeTimer > 0.5) {
          this.safeTimer = 0;
          if (game.safeSpot(this.x, this.y)) this.lastSafe = { x: this.x, y: this.y };
        }
      }
    } else {
      this.safeTimer = 0;
    }

    if (this.cushion > 0 && this.overlapsSolid(game)) this.nudgeOut(game);
    this.x = clamp(this.x, 0.2, game.world.W - this.w - 0.2);
    if (this.y > game.world.H - 2) this.y = game.world.H - 2;
  }

  overlapsSolid(game) {
    const x0 = Math.floor(this.x);
    const x1 = Math.floor(this.x + this.w - 0.01);
    const y0 = Math.floor(this.y);
    const y1 = Math.floor(this.y + this.h - 0.01);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (game.isSolidTile(x, y)) return true;
      }
    }
    return false;
  }

  moveX(dx, game) {
    if (dx === 0) return;
    this.x += dx;
    const y0 = Math.floor(this.y);
    const y1 = Math.floor(this.y + this.h - 0.01);
    if (dx > 0) {
      const edge = Math.floor(this.x + this.w - 0.01);
      for (let y = y0; y <= y1; y++) {
        if (game.isSolidTile(edge, y)) {
          this.x = edge - this.w;
          this.vx = 0;
          break;
        }
      }
    } else {
      const edge = Math.floor(this.x);
      for (let y = y0; y <= y1; y++) {
        if (game.isSolidTile(edge, y)) {
          this.x = edge + 1;
          this.vx = 0;
          break;
        }
      }
    }
  }

  moveY(dy, game) {
    if (dy === 0) return;
    this.y += dy;
    const x0 = Math.floor(this.x);
    const x1 = Math.floor(this.x + this.w - 0.01);
    if (dy > 0) {
      const edge = Math.floor(this.y + this.h - 0.01);
      for (let x = x0; x <= x1; x++) {
        if (game.isSolidTile(x, edge)) {
          this.y = edge - this.h;
          this.vy = 0;
          this.onGround = true;
          break;
        }
      }
    } else {
      const edge = Math.floor(this.y);
      for (let x = x0; x <= x1; x++) {
        if (game.isSolidTile(x, edge)) {
          this.y = edge + 1;
          this.vy = 0;
          break;
        }
      }
    }
  }

  supportTile(game) {
    const y = Math.floor(this.y + this.h + 0.05);
    const xs = [Math.floor(this.x + 0.12), Math.floor(this.x + this.w - 0.12)];
    for (const x of xs) {
      if (game.isSolidTile(x, y)) return { x, y };
    }
    return null;
  }

  nudgeOut(game) {
    for (let r = 1; r <= 3; r++) {
      for (const [dx, dy] of [[0, -r], [r, 0], [-r, 0], [0, r]]) {
        if (!this.overlapsAt(this.x + dx * 0.4, this.y + dy * 0.4, game)) {
          this.x += dx * 0.4;
          this.y += dy * 0.4;
          return;
        }
      }
    }
  }

  overlapsAt(x, y, game) {
    const x0 = Math.floor(x);
    const x1 = Math.floor(x + this.w - 0.01);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + this.h - 0.01);
    for (let yy = y0; yy <= y1; yy++) {
      for (let xx = x0; xx <= x1; xx++) {
        if (game.isSolidTile(xx, yy)) return true;
      }
    }
    return false;
  }
}
