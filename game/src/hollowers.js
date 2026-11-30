// Job: the three Hollowers. They hover, follow the delver, eat the solid state out of nearby voxels,
// and lose their lift when the phase wave opens the ground beneath them. Drop far enough into a phase
// pit and they dissolve: the only weapon is timing the wave against their own meal.

import { CFG } from './config.js';
import { clamp } from './math.js';

export class Hollower {
  constructor(spawn, i) {
    this.id = i;
    this.x = spawn.x;
    this.y = spawn.y;
    this.homeY = spawn.y;
    this.band = spawn.band;
    this.vx = 0;
    this.vy = 0;
    this.mode = 'float';
    this.fallStart = spawn.y;
    this.eatT = 0.4 + i * 0.17;
    this.t = i * 1.7;
    this.dead = false;
    this.dissolve = 0;
    this.trail = [];
    this.eroded = 0;
  }
}

export class Hollowers {
  constructor(spawns) {
    this.list = spawns.map((s, i) => new Hollower(s, i));
    this.dissolves = 0;
  }

  get aliveCount() { return this.list.filter((h) => !h.dead).length; }

  update(dt, game) {
    const P = game.player;
    for (const h of this.list) {
      if (h.dead) continue;

      if (h.dissolve > 0) {
        h.dissolve -= dt;
        h.trail.unshift({ x: h.x, y: h.y });
        h.trail.length = Math.min(8, h.trail.length);
        if (h.dissolve <= 0) h.dead = true;
        continue;
      }

      h.t += dt;
      h.trail.unshift({ x: h.x, y: h.y });
      h.trail.length = Math.min(9, h.trail.length);

      const dx = P.cx - h.x;
      const dy = P.cy - h.y;
      const d = Math.hypot(dx, dy);
      const chase = clamp((18 - d) / 11, 0, 1);

      if (h.mode === 'float') {
        const wantX = h.x + clamp(dx, -1, 1) * chase * 0.9;
        h.vx += clamp(wantX - h.x, -1, 1) * CFG.hollower.chase * dt * (0.3 + chase * 1.2);
        h.vx *= Math.pow(0.2, dt);
        h.x = clamp(h.x + h.vx * dt, 1, game.world.W - 1);

        const bob = Math.sin(h.t * 1.7 + h.id) * 0.35;
        h.homeY += clamp(dy, -2, 2) * chase * dt * 0.22;
        const band = CFG.bands[h.band];
        h.homeY = clamp(h.homeY, band.row0 + 1, band.row1 - 1);
        h.y += (h.homeY + bob - h.y) * Math.min(1, dt * 2.2);

        h.eatT -= dt;
        if (h.eatT <= 0) {
          h.eatT = CFG.hollower.eatEvery;
          if (game.hollowerEat(h)) h.eroded++;
        }

        // The wave opening the ground under it takes its lift away.
        const belowGone = game.phaseGONE(Math.floor(h.x), Math.floor(h.y + 0.9));
        const atGone = game.phaseGONE(Math.floor(h.x), Math.floor(h.y));
        if (belowGone || atGone) {
          h.mode = 'fall';
          h.fallStart = h.y;
          h.vy = 0.6;
          game.sfx('hollowerFall');
        }
      } else if (h.mode === 'fall') {
        h.vy = Math.min(22, h.vy + 26 * dt);
        h.y += h.vy * dt;
        h.x = clamp(h.x, 1, game.world.W - 1);
        if (h.y - h.fallStart > CFG.hollower.fallAfter) {
          h.mode = 'dissolve';
          h.dissolve = 0.9;
          this.dissolves++;
          game.onHollowerDissolved(h);
          continue;
        }
        if (game.isSolidTile(Math.floor(h.x), Math.floor(h.y + 0.6))) {
          h.mode = 'float';
          h.homeY = h.y;
          h.vy = 0;
        }
      }
    }
  }

  // Place a hollower for a staged scene (same entity, same rules).
  moveTo(index, x, y) {
    const h = this.list[index];
    if (!h) return null;
    h.x = x;
    h.y = y;
    h.homeY = y;
    h.mode = 'float';
    h.dead = false;
    h.dissolve = 0;
    h.trail.length = 0;
    return h;
  }
}
