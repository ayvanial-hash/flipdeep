// Job: every pixel PHASEWELL draws. Owns the cached voxel layer (repainted only where the world was
// touched), the dusk backdrop, the luminous wavefront band with crystal dust trailing behind it, the
// phase state runs (solid / brittle / gone), sun-core halos, hollower afterimages, the delver, dust
// motes and the aim ring. No shadow maps, no post passes, no blur and no supersampling: flat, fast
// canvas drawing for a software GPU.

import { CFG, BAND_OF_ROW } from './config.js';
import { hash2, clamp } from './math.js';
import { BY_ID } from './blocks.js';
import { stateFromPhase, SOLID, BRITTLE, GONE } from './phases.js';

const T = CFG.TILE;

const COLORS = {
  dust: '#d8c9a8',
  gold: '#ffe1a6',
  amber: '#ffb45f',
  violet: '#a690ff',
  whoosh: '#c9b8ff',
  ghost: '#c6e2e8',
  spark: '#fff4d6',
  core: '#ffcf8a',
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.w = canvas.width;
    this.h = canvas.height;
    this.worldCanvas = document.createElement('canvas');
    this.wctx = this.worldCanvas.getContext('2d');
    this.world = null;
    this.phases = null;
    this.particles = [];
    this.t = 0;
    this.bg = null;
    this.vig = null;
    this.cam = { x: 0, y: 0 };
    this.stars = [];
    for (let i = 0; i < 110; i++) {
      this.stars.push({
        x: hash2(i, 3, 7) * 2600,
        y: hash2(i, 9, 2) * 760,
        s: hash2(i, 11, 5) > 0.82 ? 2 : 1,
        a: 0.10 + hash2(i, 13, 1) * 0.42,
        ph: hash2(i, 17, 3) * 6.28,
      });
    }
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx.imageSmoothingEnabled = false;
    const g = this.ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, CFG.pal.voidTop);
    g.addColorStop(0.46, CFG.pal.voidMid);
    g.addColorStop(1, CFG.pal.voidLow);
    this.bg = g;
    this.vig = this.makeVignette(w, h);
  }

  makeVignette(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.floor(w / 2));
    c.height = Math.max(2, Math.floor(h / 2));
    const g = c.getContext('2d');
    const rad = g.createRadialGradient(c.width / 2, c.height * 0.46, Math.min(c.width, c.height) * 0.24,
      c.width / 2, c.height * 0.5, Math.max(c.width, c.height) * 0.72);
    rad.addColorStop(0, 'rgba(3,4,9,0)');
    rad.addColorStop(0.7, 'rgba(3,4,9,0.14)');
    rad.addColorStop(1, 'rgba(3,4,9,0.56)');
    g.fillStyle = rad;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  setup(world, phases) {
    this.world = world;
    this.phases = phases;
    this.worldCanvas.width = world.W * T;
    this.worldCanvas.height = world.H * T;
    this.wctx = this.worldCanvas.getContext('2d');
    this.wctx.imageSmoothingEnabled = false;
    this.wctx.clearRect(0, 0, this.worldCanvas.width, this.worldCanvas.height);
    for (let y = 0; y < world.H; y++) for (let x = 0; x < world.W; x++) this.paintTile(x, y);
    this.particles.length = 0;
  }

  paintDirty() {
    const world = this.world;
    if (!world || world.dirty.size === 0) return;
    for (const i of world.dirty) this.paintTile(i % world.W, (i / world.W) | 0);
    world.dirty.clear();
  }

  // The cached layer is the bare voxel: the wave's overlays are drawn live on top.
  paintTile(x, y) {
    const ctx = this.wctx;
    const world = this.world;
    if (!world) return;
    const i = y * world.W + x;
    const px = x * T;
    const py = y * T;
    const type = world.type[i];
    ctx.clearRect(px, py, T, T);
    if (!type) return;
    const def = BY_ID.get(type);
    if (!def) return;
    const pal = def.pal;

    const above = y > 0 ? world.type[i - world.W] : 1;
    const below = y < world.H - 1 ? world.type[i + world.W] : 1;
    const left = x > 0 ? world.type[i - 1] : 1;
    const right = x < world.W - 1 ? world.type[i + 1] : 1;

    if (def.transparent) {
      ctx.fillStyle = 'rgba(7,10,16,0.42)';
      ctx.fillRect(px, py, T, T);
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = pal.base;
      ctx.fillRect(px, py, T, T);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = pal.hi;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 1.5, T - 3, T - 3);
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.fillRect(px + 4, py + 3, 4, 1);
      ctx.fillStyle = pal.speck;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(px + T - 6, py + T - 6, 2.4, 2.4);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = pal.base;
      ctx.fillRect(px, py, T, T);
      // fine texture inside the tile, never a full outline: only faces open to the air are lit
      ctx.fillStyle = pal.speck;
      for (let k = 0; k < 2; k++) {
        const sx = px + 3 + hash2(x, y, k + 1) * (T - 6);
        const sy = py + 3 + hash2(x, y, k + 7) * (T - 7);
        ctx.globalAlpha = 0.18 + 0.22 * hash2(x, y, k + 13);
        ctx.fillRect(sx, sy, 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(8,10,16,0.13)';
      ctx.fillRect(px, py + T * 0.5, T, 1);

      if (above === 0) {
        ctx.fillStyle = pal.hi;
        ctx.fillRect(px, py, T, 2.5);
        if (type === 1) {
          ctx.fillStyle = pal.top;
          ctx.fillRect(px, py, T, 3);
        }
      }
      if (left === 0) {
        ctx.fillStyle = pal.hi;
        ctx.globalAlpha = 0.7;
        ctx.fillRect(px, py, 1.6, T);
        ctx.globalAlpha = 1;
      }
      if (below === 0) {
        ctx.fillStyle = pal.lo;
        ctx.fillRect(px, py + T - 2.5, T, 2.5);
      }
      if (right === 0) {
        ctx.fillStyle = pal.lo;
        ctx.globalAlpha = 0.8;
        ctx.fillRect(px + T - 1.6, py, 1.6, T);
        ctx.globalAlpha = 1;
      }
      if (type === 4 || type === 5) {
        ctx.fillStyle = 'rgba(20,12,8,0.32)';
        ctx.fillRect(px + 2, py + T * 0.42, T - 4, 1.2);
      }
      if (type === 10) {
        ctx.strokeStyle = 'rgba(244,210,140,0.42)';
        ctx.strokeRect(px + 2.5, py + 2.5, T - 5, T - 5);
        ctx.fillStyle = 'rgba(244,210,140,0.9)';
        ctx.fillRect(px + T * 0.5 - 1.5, py + T * 0.5 - 1.5, 3, 3);
      }
      if (def.glow) {
        ctx.fillStyle = type === 7 ? '#ffb45f' : '#a8fff0';
        ctx.globalAlpha = 0.7;
        ctx.fillRect(px + 4 + hash2(x, y, 5) * (T - 8), py + 4 + hash2(x, y, 6) * (T - 8), 2, 2);
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---- effects ----------------------------------------------------------

  emit(kind, x, y, n = 6, color) {
    for (let i = 0; i < n; i++) {
      if (this.particles.length > 260) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = 0.4 + Math.random() * 2.3;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - (kind === 'dust' ? 1.1 : 0),
        life: 0.4 + Math.random() * 0.6,
        max: 1,
        color: color || COLORS[kind] || CFG.pal.gold,
        size: 1 + Math.random() * 2.2,
        g: kind === 'dust' ? 9 : kind === 'whoosh' ? -1.2 : 3,
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life -= dt;
      if (q.life <= 0) { this.particles.splice(i, 1); continue; }
      q.vy += q.g * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
  }

  // ---- frame ------------------------------------------------------------

  draw(game, dt = 1 / 60) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    this.t += dt;
    this.updateParticles(dt);
    const cam = game.camera;
    this.cam = cam;
    const shake = game.shake || 0;
    const sx = shake > 0 ? Math.sin(this.t * 62) * shake * 3 : 0;
    const sy = shake > 0 ? Math.cos(this.t * 71) * shake * 2 : 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.bg;
    ctx.fillRect(0, 0, w, h);
    this.drawBackdrop(ctx, w, h, cam);
    this.drawWorld(ctx, w, h, cam, sx, sy);
    this.drawPhaseRuns(ctx, w, h, game, cam);
    this.drawFronts(ctx, w, h, game, cam);
    this.drawAnchors(ctx, game, cam, w, h);
    this.drawCores(ctx, game, cam);
    this.drawHollowers(ctx, game, cam);
    this.drawPlayer(ctx, game, cam);
    this.drawAim(ctx, game, cam);
    this.drawParticles(ctx, cam);
    this.drawMotes(ctx, w, h, cam);
    if (this.vig) ctx.drawImage(this.vig, 0, 0, w, h);
  }

  drawWorld(ctx, w, h, cam, sx, sy) {
    const wc = this.worldCanvas;
    ctx.imageSmoothingEnabled = false;
    const srcW = Math.min(w, wc.width);
    const srcH = Math.min(h, wc.height);
    const sxp = clamp(Math.round(cam.x), 0, Math.max(0, wc.width - srcW));
    const syp = clamp(Math.round(cam.y), 0, Math.max(0, wc.height - srcH));
    const offX = Math.round(-cam.x + sxp) + sx;
    const offY = Math.round(-cam.y + syp) + sy;
    ctx.drawImage(wc, sxp, syp, srcW, srcH, offX, offY, srcW, srcH);
  }

  drawBackdrop(ctx, w, h, cam) {
    const t = this.t;
    const depthShift = clamp(cam.y * 0.5, 0, 300);
    for (const s of this.stars) {
      const x = ((s.x - cam.x * 0.05) % (w + 220) + w + 220) % (w + 220) - 110;
      const y = s.y - depthShift * 0.55 + Math.sin(t * 0.2 + s.ph) * 2;
      if (y < -10 || y > h * 0.62) continue;
      const a = s.a * (0.5 + 0.5 * Math.sin(t + s.ph));
      ctx.fillStyle = `rgba(244,224,180,${a.toFixed(3)})`;
      ctx.fillRect(x, y, s.s, s.s);
    }
    // far quarry silhouettes against the dusk
    for (let layer = 0; layer < 2; layer++) {
      const base = h * (0.30 + layer * 0.12) - cam.y * (0.05 + layer * 0.05);
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 10; x += 10) {
        const wx = x + cam.x * (0.08 + layer * 0.07);
        const y = base + Math.sin(wx * 0.004 + layer * 2.1) * 32 + Math.sin(wx * 0.011 - layer) * 11;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = layer === 0 ? 'rgba(15,20,34,0.62)' : 'rgba(10,13,24,0.85)';
      ctx.fill();
    }
    const g = ctx.createLinearGradient(0, h * 0.10, 0, h * 0.44);
    g.addColorStop(0, 'rgba(244,180,110,0)');
    g.addColorStop(0.7, 'rgba(244,180,110,0.06)');
    g.addColorStop(1, 'rgba(244,180,110,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, h * 0.10, w, h * 0.34);
  }

  // Solid / brittle / gone, drawn as runs because within a band the state depends only on x.
  drawPhaseRuns(ctx, w, h, game, cam) {
    const ph = game.phases;
    const world = game.world;
    const x0 = clamp(Math.floor(cam.x / T) - 1, 0, world.W - 1);
    const x1 = clamp(Math.ceil((cam.x + w) / T) + 1, 0, world.W - 1);
    const t = this.t;

    for (let b = 0; b < 4; b++) {
      const band = CFG.bands[b];
      const y0 = band.row0 * T - cam.y;
      const y1 = Math.min(band.row1, CFG.BEDROCK) * T - cam.y;
      if (y1 < -20 || y0 > h + 20) continue;
      const bh = Math.max(1, y1 - y0);
      let runStart = x0;
      let runState = -1;

      const flush = (xEnd) => {
        if (runState === -1) return;
        const px = runStart * T - cam.x;
        const pw = (xEnd - runStart) * T;
        if (pw <= 0) return;
        if (runState === GONE) {
          // Desaturated crystal dust where the wave has eaten the ground away: a ghost lattice of
          // the voxels that were, plus drifting motes.
          ctx.fillStyle = 'rgba(120,150,168,0.22)';
          ctx.fillRect(px, y0, pw, bh);
          const dg = ctx.createLinearGradient(0, y0, 0, y0 + bh);
          dg.addColorStop(0, 'rgba(190,220,230,0.10)');
          dg.addColorStop(0.5, 'rgba(150,185,200,0.03)');
          dg.addColorStop(1, 'rgba(190,220,230,0.10)');
          ctx.fillStyle = dg;
          ctx.fillRect(px, y0, pw, bh);
          ctx.strokeStyle = 'rgba(186,216,228,0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let sx2 = runStart; sx2 < xEnd; sx2++) {
            const gx = sx2 * T - cam.x + 0.5;
            ctx.moveTo(gx, y0 + 1);
            ctx.lineTo(gx, y0 + bh - 1);
          }
          for (let gy = y0 + T; gy < y0 + bh; gy += T) {
            ctx.moveTo(px, gy + 0.5);
            ctx.lineTo(px + pw, gy + 0.5);
          }
          ctx.stroke();
          ctx.fillStyle = 'rgba(232,250,248,0.55)';
          for (let k = runStart; k < xEnd; k += 2) {
            const gx = k * T - cam.x + 3 + hash2(k, b, 33) * 6;
            const gy = y0 + 4 + ((k * 37 + t * 11) % Math.max(6, bh - 8));
            ctx.fillRect(gx, gy, 1.5, 1.5);
          }
        } else if (runState === BRITTLE) {
          ctx.fillStyle = 'rgba(255,206,130,0.13)';
          ctx.fillRect(px, y0, pw, bh);
          ctx.fillStyle = 'rgba(255,233,182,0.5)';
          ctx.fillRect(px, y0, pw, 1.5);
          ctx.fillRect(px, y0 + bh - 1.5, pw, 1.5);
          ctx.strokeStyle = 'rgba(255,226,168,0.42)';
          ctx.lineWidth = 1;
          for (let sx2 = runStart; sx2 < xEnd; sx2 += 1) {
            const c1 = hash2(sx2, b, 41);
            const gx = sx2 * T - cam.x + 2 + c1 * 3;
            ctx.beginPath();
            ctx.moveTo(gx, y0 + 2);
            ctx.lineTo(gx + 4, y0 + bh * 0.42);
            ctx.lineTo(gx + 1, y0 + bh * 0.72);
            ctx.lineTo(gx + 5, y0 + bh - 2);
            ctx.stroke();
          }
        }
      };

      for (let x = x0; x <= x1; x++) {
        const s = ph.stateAt(b, x);
        if (s === SOLID) {
          // fatigue hairlines while the block is still solid but the front is close
          const p = ph.phaseAt(b, x);
          const near = p < band.brittle + band.gone + CFG.wave.fatigue;
          if (near) {
            const gx = x * T - cam.x;
            ctx.strokeStyle = 'rgba(255,206,130,0.16)';
            ctx.lineWidth = 1;
            const fy = y0 + bh * hash2(x, b, 7);
            ctx.beginPath();
            ctx.moveTo(gx + 2, fy);
            ctx.lineTo(gx + 6, fy + 5);
            ctx.lineTo(gx + 3, fy + 9);
            ctx.stroke();
          }
        }
        if (s !== runState) {
          flush(x);
          runStart = x;
          runState = s;
        }
      }
      flush(x1 + 1);
    }
  }

  drawFronts(ctx, w, h, game, cam) {
    const ph = game.phases;
    const t = this.t;
    for (let b = 0; b < 4; b++) {
      const band = CFG.bands[b];
      const y0 = band.row0 * T - cam.y;
      const y1 = Math.min(band.row1, CFG.BEDROCK) * T - cam.y;
      if (y1 < -40 || y0 > h + 40) continue;
      const fronts = [ph.fronts[b]];
      if (b === 3 && ph.doubleFront) fronts.push(ph.fronts2[b]);

      for (let fi = 0; fi < fronts.length; fi++) {
        const fx = fronts[fi] * T - cam.x;
        if (fx < -220 || fx > w + 240) continue;
        const strong = fi === 0 ? 1 : 0.56;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, y0, w, Math.max(1, y1 - y0));
        ctx.clip();

        // dust haze trailing behind the front (to the left, where the ground was taken)
        const goneW = band.gone * CFG.W * T;
        const dust = ctx.createLinearGradient(fx - goneW, 0, fx + 2, 0);
        dust.addColorStop(0, 'rgba(150,190,205,0)');
        dust.addColorStop(0.55, 'rgba(176,214,222,0.06)');
        dust.addColorStop(1, 'rgba(214,240,240,0.16)');
        ctx.fillStyle = dust;
        ctx.fillRect(fx - goneW, y0, goneW + 2, y1 - y0);

        // the luminous band itself
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(fx - T * 5, 0, fx + T * 8, 0);
        g.addColorStop(0, 'rgba(244,210,140,0)');
        g.addColorStop(0.34, `rgba(255,233,182,${0.10 * strong})`);
        g.addColorStop(0.48, `rgba(255,242,206,${0.30 * strong})`);
        g.addColorStop(0.56, `rgba(255,226,170,${0.16 * strong})`);
        g.addColorStop(1, 'rgba(244,210,140,0)');
        ctx.fillStyle = g;
        ctx.fillRect(fx - T * 5, y0, T * 13, y1 - y0);

        ctx.fillStyle = `rgba(255,248,224,${0.85 * strong})`;
        ctx.fillRect(fx - 1.1, y0, 2.2, y1 - y0);
        ctx.fillStyle = `rgba(255,236,186,${0.18 * strong})`;
        ctx.fillRect(fx - 4.5, y0, 9, y1 - y0);

        for (let k = 0; k < 16; k++) {
          const span = Math.max(1, y1 - y0);
          const hy = y0 + (((k * 71 + t * 30 + b * 37) % span));
          const hx = fx + Math.sin(k * 2.3 + t * 1.5 + b) * T * 1.8 + (hash2(k, b, 9) - 0.5) * T * 5;
          const a = 0.14 + 0.32 * hash2(k, b, 4);
          ctx.fillStyle = `rgba(255,226,170,${a.toFixed(3)})`;
          ctx.fillRect(hx, hy, 2, 3);
        }
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
      }
    }
  }

  // Anchorstone is the one voxel the wave never takes: redraw it over the dust so it reads permanent.
  drawAnchors(ctx, game, cam, w, h) {
    const world = game.world;
    const x0 = clamp(Math.floor(cam.x / T), 0, world.W - 1);
    const x1 = clamp(Math.ceil((cam.x + w) / T), 0, world.W - 1);
    const y0 = clamp(Math.floor(cam.y / T), 0, world.H - 1);
    const y1 = clamp(Math.ceil((cam.y + h) / T), 0, world.H - 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (world.type[y * world.W + x] !== 10) continue;
        const px = x * T - cam.x;
        const py = y * T - cam.y;
        ctx.fillStyle = '#252a33';
        ctx.fillRect(px, py, T, T);
        ctx.fillStyle = '#454d5b';
        ctx.fillRect(px, py, T, 2);
        ctx.fillRect(px, py, 2, T);
        ctx.fillStyle = '#151920';
        ctx.fillRect(px, py + T - 2, T, 2);
        ctx.fillRect(px + T - 2, py, 2, T);
        ctx.strokeStyle = 'rgba(244,210,140,0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 2.5, py + 2.5, T - 5, T - 5);
        ctx.fillStyle = 'rgba(244,210,140,0.9)';
        ctx.fillRect(px + T * 0.5 - 1.5, py + T * 0.5 - 1.5, 3, 3);
      }
    }
  }

  drawCores(ctx, game, cam) {
    const t = this.t;
    for (const c of game.world.cores) {
      if (c.taken) continue;
      const cx = c.x * T - cam.x;
      const cy = c.y * T - cam.y;
      if (cx < -80 || cx > this.w + 80 || cy < -80 || cy > this.h + 80) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + c.halo);
      const exposed = game.world.at(c.tx, c.ty) === 0;
      const a = exposed ? 1 : 0.55;
      ctx.save();
      ctx.globalAlpha = a;
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 34 + pulse * 10);
      g.addColorStop(0, 'rgba(255,206,130,0.62)');
      g.addColorStop(0.4, 'rgba(255,170,90,0.22)');
      g.addColorStop(1, 'rgba(255,150,70,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 34 + pulse * 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy + Math.sin(t * 1.6 + c.halo) * 2);
      ctx.rotate(0.18 + Math.sin(t + c.halo) * 0.05);
      ctx.fillStyle = '#ffcf8a';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(6.4, -1.4);
      ctx.lineTo(3.6, 8);
      ctx.lineTo(-4, 7);
      ctx.lineTo(-6.4, -2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff0c8';
      ctx.beginPath();
      ctx.moveTo(0, -5.6);
      ctx.lineTo(2.8, -0.6);
      ctx.lineTo(0.2, 5);
      ctx.lineTo(-2.4, -0.4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,214,150,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 13 + pulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      if (exposed) {
        for (let k = 0; k < 4; k++) {
          const ang = t * 0.8 + c.halo + k * 1.57;
          const rr = 17 + pulse * 3;
          ctx.fillStyle = 'rgba(255,233,182,0.7)';
          ctx.fillRect(Math.cos(ang) * rr - 0.8, Math.sin(ang) * rr - 0.8, 1.6, 1.6);
        }
      }
      ctx.restore();
    }
  }

  drawHollowers(ctx, game, cam) {
    const t = this.t;
    for (const h of game.hollowers.list) {
      if (h.dead) continue;
      const x = h.x * T - cam.x;
      const y = h.y * T - cam.y;
      if (x < -140 || x > this.w + 140 || y < -140 || y > this.h + 140) continue;
      const fade = h.dissolve > 0 ? Math.max(0, h.dissolve / 0.9) : 1;

      // violet afterimages: the trail is the hollower's own ghost, fading with age
      for (let i = h.trail.length - 1; i >= 1; i--) {
        const q = h.trail[i];
        const qx = q.x * T - cam.x;
        const qy = q.y * T - cam.y;
        const a = 0.22 * (1 - i / h.trail.length) * fade;
        ctx.globalAlpha = a;
        ctx.fillStyle = i % 2 === 0 ? '#8f7bff' : '#b9a8ff';
        ctx.beginPath();
        ctx.arc(qx, qy, Math.max(1.6, 6.4 - i * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = fade;
      const g = ctx.createRadialGradient(x, y, 1, x, y, 32);
      g.addColorStop(0, 'rgba(166,144,255,0.44)');
      g.addColorStop(1, 'rgba(120,96,220,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 32, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(x + Math.sin(t * 2.1 + h.id) * 2, y + Math.sin(t * 1.3 + h.id * 2) * 3);
      ctx.fillStyle = '#b9a8ff';
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, -3);
      ctx.lineTo(5, 6);
      ctx.lineTo(-2, 9);
      ctx.lineTo(-7, 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3b2a63';
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(4, -1);
      ctx.lineTo(2, 5);
      ctx.lineTo(-3, 4);
      ctx.lineTo(-4, -1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f6efff';
      ctx.fillRect(-3, -2, 1.7, 2);
      ctx.fillRect(1.4, -2, 1.7, 2);
      ctx.strokeStyle = 'rgba(185,168,255,0.5)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.moveTo(-4 + k * 4, 7);
        ctx.lineTo(-5 + k * 4 + Math.sin(t * 3 + k) * 2, 13 + Math.cos(t * 2 + k) * 2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  drawPlayer(ctx, game, cam) {
    if (game.overlay !== 'play') return;
    const t = this.t;
    const p = game.player;
    const x = p.cx * T - cam.x;
    const y = (p.y + p.h) * T - cam.y;
    const bob = p.onGround ? Math.sin(p.walk) * 1.2 : 0;

    const g = ctx.createRadialGradient(x, y - 16, 2, x, y - 16, 112);
    g.addColorStop(0, 'rgba(255,190,110,0.20)');
    g.addColorStop(0.4, 'rgba(255,170,95,0.08)');
    g.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 16, 112, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x + (p.facing > 0 ? 1 : -1) * 0.5, y + bob);
    if (p.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.55;
    const step = p.onGround ? Math.sin(p.walk) * 2.4 : 1.4;
    ctx.fillStyle = '#1b2232';
    ctx.fillRect(-4.6, -8, 3.6, 8 + step * 0.2);
    ctx.fillRect(1, -8, 3.6, 8 - step * 0.2);
    ctx.fillStyle = '#2c5d57';
    ctx.beginPath();
    ctx.moveTo(-5, -18);
    ctx.lineTo(5, -18);
    ctx.lineTo(6.2, -6);
    ctx.lineTo(2.5, -7.5);
    ctx.lineTo(0, -5.5);
    ctx.lineTo(-3, -7.5);
    ctx.lineTo(-6.4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3b7b70';
    ctx.fillRect(-5, -18, 3, 7);
    ctx.fillStyle = '#202a3a';
    ctx.fillRect(-4.5, -26, 9, 8.5);
    ctx.fillStyle = '#0e1420';
    ctx.fillRect(-4.5, -26, 9, 2);
    ctx.fillStyle = '#ffcf8a';
    ctx.fillRect(-1 + p.facing * 2, -23.5, 4.4, 3.4);
    ctx.fillStyle = '#fff2ce';
    ctx.fillRect(-1 + p.facing * 2, -23.5, 1.6, 1.2);
    const swing = p.mineSwing > 0 ? Math.sin((1 - p.mineSwing) * Math.PI) * 1.2 : 0.2;
    ctx.save();
    ctx.translate(p.facing * 5, -14);
    ctx.rotate(p.facing * (-0.7 + swing));
    ctx.strokeStyle = '#8d6b45';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(p.facing * 10, -2);
    ctx.stroke();
    ctx.fillStyle = '#b9c6ca';
    ctx.fillRect(p.facing * 8.4, -6, 3.4, 7);
    ctx.restore();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawAim(ctx, game, cam) {
    if (game.overlay !== 'play' || !game.aim) return;
    const { tx, ty, valid, progress, action, inReach } = game.aim;
    if (tx < 0 || ty < 0 || tx >= game.world.W || ty >= game.world.H) return;
    const x = tx * T - cam.x;
    const y = ty * T - cam.y;
    if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20) return;
    ctx.save();
    ctx.strokeStyle = action === 'place'
      ? (valid ? 'rgba(131,214,197,0.9)' : 'rgba(131,214,197,0.35)')
      : valid ? 'rgba(244,210,140,0.9)' : inReach ? 'rgba(232,121,106,0.55)' : 'rgba(238,230,210,0.2)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 1.5, y + 1.5, T - 3, T - 3);
    ctx.fillStyle = action === 'place' ? 'rgba(131,214,197,0.12)' : 'rgba(244,210,140,0.10)';
    ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
    if (progress > 0) {
      ctx.fillStyle = 'rgba(244,210,140,0.85)';
      ctx.fillRect(x, y + T - 3, T * progress, 2);
    }
    ctx.restore();
  }

  drawParticles(ctx, cam) {
    for (const q of this.particles) {
      ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
      ctx.fillStyle = q.color;
      ctx.fillRect(q.x * T - cam.x, q.y * T - cam.y, q.size, q.size);
    }
    ctx.globalAlpha = 1;
  }

  drawMotes(ctx, w, h, cam) {
    const t = this.t;
    for (let i = 0; i < 40; i++) {
      const x = ((hash2(i, 1, 3) * (w + 160) + Math.sin(t * 0.3 + i) * 30 + cam.x * 0.12) % (w + 160) + w + 160) % (w + 160) - 80;
      const y = ((hash2(i, 2, 5) * (h + 120) - t * (4 + hash2(i, 4, 2) * 8) + cam.y * 0.2) % (h + 120) + h + 120) % (h + 120) - 60;
      const a = 0.05 + hash2(i, 6, 1) * 0.14;
      ctx.fillStyle = `rgba(255,226,178,${a.toFixed(3)})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
}
