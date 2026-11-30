// Job: every pixel PHASEWELL draws. Owns the cached voxel layer (repainted only where the world was
// touched), the dusk backdrop whose hue walks across the sweep, the luminous two-tone wavefront (hot
// gold leading edge, soft violet afterglow), per-tile BRITTLE crack lines, drifting GONE dust outlines,
// prism lenses that bend the front, sun-core halos that brighten as a front approaches, hollower
// afterimages, the delver, particles and the aim ring.
// Cheap by design: no shadow maps, no post-processing, no blur, no supersampling. Flat canvas draws and
// small particle counts keep a software GPU at 60fps.

import { CFG, BAND_OF_ROW } from './config.js';
import { hash2, clamp } from './math.js';
import { BY_ID } from './blocks.js';
import { BRITTLE, GONE } from './phases.js';

const T = CFG.TILE;

const PARTICLE_COLOR = {
  dust: '#d8c9a8',
  puff: '#cbbd9f',
  gold: '#ffe1a6',
  amber: '#ffb45f',
  violet: '#a690ff',
  whoosh: '#c9b8ff',
  ghost: '#c6e2e8',
  spark: '#fff4d6',
  core: '#ffcf8a',
  beacon: '#ffd27a',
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
    this.vignette = null;
    this.cam = { x: 0, y: 0 };
    this.stars = [];
    for (let i = 0; i < 110; i++) {
      this.stars.push({
        x: hash2(i, 3, 7) * 2600,
        y: hash2(i, 9, 2) * 760,
        size: hash2(i, 11, 5) > 0.82 ? 2 : 1,
        alpha: 0.10 + hash2(i, 13, 1) * 0.42,
        phase: hash2(i, 17, 3) * 6.28,
      });
    }
  }

  resize(w, h) {
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx.imageSmoothingEnabled = false;
    const backdrop = this.ctx.createLinearGradient(0, 0, 0, h);
    backdrop.addColorStop(0, CFG.pal.voidTop);
    backdrop.addColorStop(0.46, CFG.pal.voidMid);
    backdrop.addColorStop(1, CFG.pal.voidLow);
    this.bg = backdrop;
    this.vignette = this.buildVignette(w, h);
  }

  buildVignette(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.floor(w / 2));
    canvas.height = Math.max(2, Math.floor(h / 2));
    const g = canvas.getContext('2d');
    const radius = g.createRadialGradient(
      canvas.width / 2, canvas.height * 0.46, Math.min(canvas.width, canvas.height) * 0.24,
      canvas.width / 2, canvas.height * 0.5, Math.max(canvas.width, canvas.height) * 0.72,
    );
    radius.addColorStop(0, 'rgba(3,4,9,0)');
    radius.addColorStop(0.7, 'rgba(3,4,9,0.13)');
    radius.addColorStop(1, 'rgba(3,4,9,0.54)');
    g.fillStyle = radius;
    g.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  }

  setup(world, phases) {
    this.world = world;
    this.phases = phases;
    this.worldCanvas.width = world.W * T;
    this.worldCanvas.height = world.H * T;
    this.wctx = this.worldCanvas.getContext('2d');
    this.wctx.imageSmoothingEnabled = false;
    this.wctx.clearRect(0, 0, this.worldCanvas.width, this.worldCanvas.height);
    for (let y = 0; y < world.H; y++) {
      for (let x = 0; x < world.W; x++) this.paintTile(x, y);
    }
    this.particles.length = 0;
  }

  paintDirty() {
    const world = this.world;
    if (!world || world.dirty.size === 0) return;
    for (const i of world.dirty) this.paintTile(i % world.W, (i / world.W) | 0);
    world.dirty.clear();
  }

  // The cached layer is the bare voxel; every phase overlay is drawn live on top of it.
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
      // Transparent blocks still read as glass: a dark bed, a tinted pane, then lit facets.
      ctx.fillStyle = 'rgba(7,10,16,0.42)';
      ctx.fillRect(px, py, T, T);
      ctx.globalAlpha = type === 11 ? 0.40 : 0.5;
      ctx.fillStyle = pal.base;
      ctx.fillRect(px, py, T, T);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = pal.hi;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 1.5, py + 1.5, T - 3, T - 3);
      if (type === 11) {
        // prism: two clean facets, so it reads as a lens even in a still
        ctx.strokeStyle = 'rgba(233,251,255,0.72)';
        ctx.beginPath();
        ctx.moveTo(px + 2.5, py + T - 3);
        ctx.lineTo(px + T - 3, py + 2.5);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(px + 4, py + 4);
        ctx.lineTo(px + T - 4, py + 4);
        ctx.lineTo(px + 4, py + T - 4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        ctx.fillRect(px + 4, py + 3, 4, 1);
        ctx.fillStyle = pal.speck;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(px + T - 6, py + T - 6, 2.4, 2.4);
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.fillStyle = pal.base;
      ctx.fillRect(px, py, T, T);

      // Fine speckle inside the tile; never a full outline, only open faces are lit.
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
      if (type === 6) {
        // rune: a violet sigil cut into the block; the shimmer is drawn live on top
        ctx.strokeStyle = 'rgba(217,198,255,0.85)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px + T * 0.5, py + T * 0.5, 3.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px + T * 0.5, py + 2.5);
        ctx.lineTo(px + T * 0.5, py + T - 2.5);
        ctx.moveTo(px + 2.5, py + T * 0.5);
        ctx.lineTo(px + T - 2.5, py + T * 0.5);
        ctx.stroke();
      }
      if (type === 12) {
        // beacon: dark housing, hot lamp
        ctx.fillStyle = '#2d2415';
        ctx.fillRect(px + 1, py + 1, T - 2, T - 2);
        ctx.fillStyle = '#6b542c';
        ctx.fillRect(px + 3, py + 3, T - 6, T - 6);
        ctx.fillStyle = '#ffd27a';
        ctx.fillRect(px + 5, py + 5, 2, 2);
        ctx.fillStyle = '#fff2cc';
        ctx.fillRect(px + T * 0.5 - 1.5, py + T * 0.5 - 1.5, 3, 3);
      }
      if (def.glow && type !== 6 && type !== 12) {
        ctx.fillStyle = type === 7 ? '#ffb45f' : type === 11 ? '#e9fbff' : '#a8fff0';
        ctx.globalAlpha = 0.7;
        ctx.fillRect(px + 4 + hash2(x, y, 5) * (T - 8), py + 4 + hash2(x, y, 6) * (T - 8), 2, 2);
        ctx.globalAlpha = 1;
      }
    }
  }

  // ---- particles -------------------------------------------------------

  emit(kind, x, y, n = 6, color) {
    for (let i = 0; i < n; i++) {
      if (this.particles.length > 300) this.particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.4 + Math.random() * 2.3;
      const puff = kind === 'puff';
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed * (puff ? 0.7 : 1),
        vy: Math.sin(angle) * speed - (kind === 'dust' || puff ? 1.1 : 0),
        life: (puff ? 0.7 : 0.4) + Math.random() * 0.6,
        max: 1,
        color: color || PARTICLE_COLOR[kind] || CFG.pal.gold,
        size: (puff ? 2.2 : 1) + Math.random() * (puff ? 3.4 : 2.2),
        gravity: kind === 'dust' || puff ? 9 : kind === 'whoosh' ? -1.2 : kind === 'core' ? -0.6 : 3,
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life -= dt;
      if (q.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      q.vy += q.gravity * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
    }
  }

  // ---- frame -----------------------------------------------------------

  draw(game, dt = 1 / 60) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    this.t += dt;
    this.updateParticles(dt);

    const cam = game.camera;
    this.cam = cam;
    const shake = game.shake || 0;
    const sx = shake > 0 ? Math.sin(this.t * 62) * shake * 3.4 : 0;
    const sy = shake > 0 ? Math.cos(this.t * 71) * shake * 2.3 : 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this.bg;
    ctx.fillRect(0, 0, w, h);

    this.drawBackdrop(ctx, w, h, cam, game);
    this.drawWorld(ctx, w, h, cam, sx, sy);
    this.drawPhaseOverlays(ctx, w, h, game, cam);
    this.drawFronts(ctx, w, h, game, cam);
    this.drawAnchors(ctx, game, cam, w, h);
    this.drawLiveBlocks(ctx, game, cam, w, h);
    this.drawPrisms(ctx, game, cam, w, h);
    this.drawCores(ctx, game, cam);
    this.drawHollowers(ctx, game, cam);
    this.drawPlayer(ctx, game, cam);
    this.drawAim(ctx, game, cam);
    this.drawParticles(ctx, cam);
    this.drawMotes(ctx, w, h, cam);
    if (this.vignette) ctx.drawImage(this.vignette, 0, 0, w, h);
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

  drawBackdrop(ctx, w, h, cam, game) {
    const t = this.t;
    const sweep = game.phases ? game.phases.clock % 1 : 0;
    const depthShift = clamp(cam.y * 0.5, 0, 300);

    for (const star of this.stars) {
      const x = ((star.x - cam.x * 0.05) % (w + 220) + w + 220) % (w + 220) - 110;
      const y = star.y - depthShift * 0.55 + Math.sin(t * 0.2 + star.phase) * 2;
      if (y < -10 || y > h * 0.62) continue;
      const alpha = star.alpha * (0.5 + 0.5 * Math.sin(t + star.phase));
      ctx.fillStyle = `rgba(244,224,180,${alpha.toFixed(3)})`;
      ctx.fillRect(x, y, star.size, star.size);
    }

    // Far quarry ridges, two parallax layers, as silhouettes against the dusk.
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

    // The sky's hue walks with the sweep: violet at the reset, warm gold mid-cycle, cool at the end.
    const hue = 250 + Math.sin(sweep * Math.PI * 2) * 95;
    const glow = 0.05 + 0.045 * (0.5 + 0.5 * Math.sin(sweep * Math.PI * 2 + 0.6));
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.46);
    sky.addColorStop(0, `hsla(${hue}, 68%, 52%, ${(glow * 0.7).toFixed(3)})`);
    sky.addColorStop(0.55, `hsla(${hue + 22}, 58%, 48%, ${glow.toFixed(3)})`);
    sky.addColorStop(1, `hsla(${hue + 40}, 50%, 46%, 0)`);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.46);

    const horizon = ctx.createLinearGradient(0, h * 0.10, 0, h * 0.44);
    horizon.addColorStop(0, 'rgba(244,180,110,0)');
    horizon.addColorStop(0.7, `rgba(244,180,110,${(0.05 + glow).toFixed(3)})`);
    horizon.addColorStop(1, 'rgba(244,180,110,0)');
    ctx.fillStyle = horizon;
    ctx.fillRect(0, h * 0.10, w, h * 0.34);
  }

  // Solid / brittle / gone. State depends only on x inside a horizontal band, so tints are run-based;
  // cracks and dust are per tile, applied only where a voxel actually stood, so nothing floats in air.
  drawPhaseOverlays(ctx, w, h, game, cam) {
    const ph = game.phases;
    const world = game.world;
    const t = this.t;
    const x0 = clamp(Math.floor(cam.x / T) - 1, 0, world.W - 1);
    const x1 = clamp(Math.ceil((cam.x + w) / T) + 1, 0, world.W - 1);

    for (let b = 0; b < CFG.bands.length; b++) {
      const band = CFG.bands[b];
      if (band.vertical) {
        this.drawMirrorOverlay(ctx, w, h, game, cam, b);
        continue;
      }
      const rowTop = band.row0;
      const rowBot = Math.min(band.row1, CFG.BEDROCK);
      const y0 = rowTop * T - cam.y;
      const y1 = rowBot * T - cam.y;
      if (y1 < -30 || y0 > h + 30) continue;
      const bandH = Math.max(1, y1 - y0);

      let runStart = x0;
      let runState = -1;
      const isRock = (x, y) => world.type[y * world.W + x] !== 0;

      const flush = (xEnd) => {
        if (runState === -1 || xEnd <= runStart) return;
        const px = runStart * T - cam.x;
        const pw = (xEnd - runStart) * T;

        if (runState === GONE) {
          ctx.fillStyle = 'rgba(104,134,156,0.24)';
          ctx.fillRect(px, y0, pw, bandH);
          const wash = ctx.createLinearGradient(0, y0, 0, y0 + bandH);
          wash.addColorStop(0, 'rgba(190,220,230,0.10)');
          wash.addColorStop(0.5, 'rgba(150,185,200,0.03)');
          wash.addColorStop(1, 'rgba(190,220,230,0.10)');
          ctx.fillStyle = wash;
          ctx.fillRect(px, y0, pw, bandH);

          // Drifting dust outlines: the shapes of voxels the wave has taken, lifting and fading.
          for (let tx2 = runStart; tx2 < xEnd; tx2 += 1) {
            for (let row = rowTop; row < rowBot; row++) {
              if (isRock(tx2, row)) continue;
              if (hash2(tx2, row, 11) > 0.46) continue;
              const drift = Math.sin(t * 1.1 + tx2 * 0.6 + row * 0.9 + b) * 2.6;
              const gx = tx2 * T - cam.x + 1.5;
              const gy = row * T - cam.y + 1.5 - drift;
              const alpha = 0.15 + 0.12 * (0.5 + 0.5 * Math.sin(t * 1.7 + row + tx2));
              ctx.strokeStyle = `rgba(212,242,244,${alpha.toFixed(3)})`;
              ctx.lineWidth = 1;
              ctx.strokeRect(gx, gy, T - 3, T - 3);
              if (hash2(tx2, row, 23) > 0.62) {
                ctx.fillStyle = 'rgba(236,252,250,0.5)';
                ctx.fillRect(gx + 3, gy - 2 - drift * 0.4, 1.5, 1.5);
              }
            }
          }
        } else if (runState === BRITTLE) {
          ctx.fillStyle = 'rgba(255,203,124,0.16)';
          ctx.fillRect(px, y0, pw, bandH);
          ctx.fillStyle = 'rgba(255,233,182,0.6)';
          ctx.fillRect(px, y0, pw, 1.5);
          ctx.fillRect(px, y0 + bandH - 1.5, pw, 1.5);

          // Animated crack lines, only on tiles that still have matter in them.
          for (let tx2 = runStart; tx2 < xEnd; tx2 += 1) {
            const baseX = tx2 * T - cam.x;
            for (let row = Math.max(rowTop, Math.floor(cam.y / T) - 1); row < Math.min(rowBot, Math.ceil((cam.y + h) / T) + 1); row++) {
              if (!isRock(tx2, row)) continue;
              const cy = row * T - cam.y;
              const wobble = Math.sin(t * 2.8 + tx2 * 0.7 + row * 1.3) * 1.6;
              const seed = hash2(tx2, row, 41);
              ctx.strokeStyle = `rgba(255,232,178,${(0.52 + 0.28 * (0.5 + 0.5 * Math.sin(t * 3 + tx2 + row))).toFixed(3)})`;
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(baseX + 2 + seed * 3, cy + 2);
              ctx.lineTo(baseX + 6 + wobble, cy + T * 0.4);
              ctx.lineTo(baseX + 3 - wobble, cy + T * 0.68);
              ctx.lineTo(baseX + 7, cy + T - 2.5);
              ctx.stroke();
              if (seed > 0.6) {
                ctx.fillStyle = 'rgba(255,246,214,0.72)';
                ctx.fillRect(baseX + 4 + wobble, cy + T * 0.4, 1.5, 1.5);
              }
            }
          }
        }
      };

      for (let x = x0; x <= x1; x++) {
        const state = ph.stateAt(b, x);
        if (state !== runState) {
          flush(x);
          runStart = x;
          runState = state;
        }
      }
      flush(x1 + 1);
    }
  }

  // The Mirror Seam's state depends only on the row, so its runs are horizontal.
  drawMirrorOverlay(ctx, w, h, game, cam, b) {
    const band = CFG.bands[b];
    const ph = game.phases;
    const world = game.world;
    const t = this.t;
    const rowTop = band.row0;
    const rowBot = Math.min(band.row1, CFG.BEDROCK);
    const topY = rowTop * T - cam.y;
    const botY = rowBot * T - cam.y;
    if (botY < -30 || topY > h + 30) return;

    const r0 = clamp(Math.floor(cam.y / T) - 1, rowTop, rowBot - 1);
    const r1 = clamp(Math.ceil((cam.y + h) / T) + 1, rowTop, rowBot - 1);
    const px = 0;
    const fullW = this.w;

    let runStart = r0;
    let runState = -1;

    const flush = (rEnd) => {
      if (runState === -1 || rEnd <= runStart) return;
      const py = runStart * T - cam.y;
      const runH = (rEnd - runStart) * T;

      if (runState === GONE) {
        ctx.fillStyle = 'rgba(104,134,156,0.24)';
        ctx.fillRect(px, py, fullW, runH);
        const wash = ctx.createLinearGradient(0, py, 0, py + runH);
        wash.addColorStop(0, 'rgba(190,220,230,0.10)');
        wash.addColorStop(0.5, 'rgba(150,185,200,0.03)');
        wash.addColorStop(1, 'rgba(190,220,230,0.10)');
        ctx.fillStyle = wash;
        ctx.fillRect(px, py, fullW, runH);

        for (let row = runStart; row < rEnd; row++) {
          const cy = row * T - cam.y;
          for (let x = 0; x < world.W; x++) {
            const sx = x * T - cam.x;
            if (sx < -T || sx > this.w) continue;
            if (world.type[row * world.W + x] !== 0) continue;
            if (hash2(x, row, 31) > 0.32) continue;
            const drift = Math.sin(t * 1.1 + row * 1.1 + x * 0.4) * 3;
            const alpha = 0.14 + 0.11 * (0.5 + 0.5 * Math.sin(t * 1.6 + x * 0.7 + row));
            ctx.strokeStyle = `rgba(212,242,244,${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(sx + 1.5, cy + 1.5 - drift, T - 3, T - 3);
            if (hash2(x, row, 37) > 0.7) {
              ctx.fillStyle = 'rgba(236,252,250,0.5)';
              ctx.fillRect(sx + 4, cy + 3 - drift, 1.5, 1.5);
            }
          }
        }
      } else if (runState === BRITTLE) {
        ctx.fillStyle = 'rgba(255,203,124,0.16)';
        ctx.fillRect(px, py, fullW, runH);
        ctx.fillStyle = 'rgba(255,233,182,0.6)';
        ctx.fillRect(px, py, fullW, 1.5);
        ctx.fillRect(px, py + runH - 1.5, fullW, 1.5);

        for (let row = runStart; row < rEnd; row++) {
          const cy = row * T - cam.y;
          for (let x = 0; x < world.W; x++) {
            const sx = x * T - cam.x;
            if (sx < -T || sx > this.w) continue;
            if (world.type[row * world.W + x] === 0) continue;
            const wobble = Math.sin(t * 3 + x * 0.6 + row) * 2;
            ctx.strokeStyle = `rgba(255,232,178,${(0.46 + 0.24 * (0.5 + 0.5 * Math.sin(t * 2.6 + x))).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(sx + 2, cy + 2);
            ctx.lineTo(sx + 5 + wobble, cy + T * 0.5);
            ctx.lineTo(sx + 2 - wobble, cy + T - 2);
            ctx.stroke();
          }
        }
      }
    };

    for (let row = r0; row <= r1; row++) {
      const state = ph.stateAt(b, 0, row);
      if (state !== runState) {
        flush(row);
        runStart = row;
        runState = state;
      }
    }
    flush(r1 + 1);
  }

  drawFronts(ctx, w, h, game, cam) {
    const ph = game.phases;
    for (let b = 0; b < CFG.bands.length; b++) {
      const band = CFG.bands[b];
      if (band.vertical) {
        this.drawMirrorFront(ctx, w, h, game, cam, b);
        continue;
      }
      const y0 = band.row0 * T - cam.y;
      const y1 = Math.min(band.row1, CFG.BEDROCK) * T - cam.y;
      if (y1 < -40 || y0 > h + 40) continue;

      const fronts = [ph.fronts[b]];
      if (b === 3 && ph.doubleFront) fronts.push(ph.fronts2[b]);
      for (let fi = 0; fi < fronts.length; fi++) {
        const fx = fronts[fi] * T - cam.x;
        if (fx < -260 || fx > w + 280) continue;
        const strength = fi === 0 ? 1 : 0.56;
        this.drawFrontBand(ctx, w, h, game, cam, b, fx, y0, y1, strength, band);
      }
    }
  }

  drawFrontBand(ctx, w, h, game, cam, b, fx, y0, y1, strength, band) {
    const t = this.t;
    const bandH = Math.max(1, y1 - y0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y0, w, bandH);
    ctx.clip();

    // Soft violet afterglow trailing where the ground has just been taken.
    const goneW = Math.max(T * 4, band.gone * CFG.W * T);
    const violet = ctx.createLinearGradient(fx - goneW, 0, fx + 3, 0);
    violet.addColorStop(0, 'rgba(150,110,255,0)');
    violet.addColorStop(0.35, `rgba(150,110,255,${(0.12 * strength).toFixed(3)})`);
    violet.addColorStop(0.78, `rgba(176,140,255,${(0.28 * strength).toFixed(3)})`);
    violet.addColorStop(1, `rgba(198,170,255,${(0.20 * strength).toFixed(3)})`);
    ctx.fillStyle = violet;
    ctx.fillRect(fx - goneW, y0, goneW + 3, bandH);

    // Hot gold leading edge: a narrow white-hot core inside an amber flare.
    ctx.globalCompositeOperation = 'lighter';
    const gold = ctx.createLinearGradient(fx - T * 3.5, 0, fx + T * 6, 0);
    gold.addColorStop(0, 'rgba(255,226,170,0)');
    gold.addColorStop(0.30, `rgba(255,206,110,${(0.26 * strength).toFixed(3)})`);
    gold.addColorStop(0.46, `rgba(255,233,150,${(0.55 * strength).toFixed(3)})`);
    gold.addColorStop(0.52, `rgba(255,250,222,${(0.92 * strength).toFixed(3)})`);
    gold.addColorStop(0.60, `rgba(255,214,120,${(0.40 * strength).toFixed(3)})`);
    gold.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = gold;
    ctx.fillRect(fx - T * 3.5, y0, T * 9.5, bandH);

    ctx.fillStyle = `rgba(255,250,228,${(0.94 * strength).toFixed(3)})`;
    ctx.fillRect(fx - 1.3, y0, 2.6, bandH);
    ctx.fillStyle = `rgba(255,228,150,${(0.24 * strength).toFixed(3)})`;
    ctx.fillRect(fx - 5, y0, 10, bandH);

    for (let k = 0; k < 18; k++) {
      const hy = y0 + ((k * 71 + t * 30 + b * 37) % bandH);
      const hx = fx + Math.sin(k * 2.3 + t * 1.5 + b) * T * 1.8 + (hash2(k, b, 9) - 0.5) * T * 6;
      const alpha = 0.14 + 0.32 * hash2(k, b, 4);
      ctx.fillStyle = `rgba(255,226,170,${alpha.toFixed(3)})`;
      ctx.fillRect(hx, hy, 2, 3);
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }

  drawMirrorFront(ctx, w, h, game, cam, b) {
    const band = CFG.bands[b];
    const ph = game.phases;
    const span = band.row1 - band.row0;
    const fraction = ((ph.clock - band.off) % 1 + 1) % 1;
    const fy = (band.row1 - fraction * span) * T - cam.y;
    const bandTop = band.row0 * T - cam.y;
    const bandBot = Math.min(band.row1, CFG.BEDROCK) * T - cam.y;
    if (bandBot < -60 || bandTop > h + 60) return;
    if (fy < bandTop - 90 || fy > bandBot + 90) return;

    const t = this.t;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, Math.max(0, bandTop), w, Math.max(1, bandBot - Math.max(0, bandTop)));
    ctx.clip();

    // Afterglow trails below the climbing front; untouched rock is above.
    const goneH = Math.max(T * 5, band.gone * span * T);
    const violet = ctx.createLinearGradient(0, fy, 0, fy + goneH + 5);
    violet.addColorStop(0, 'rgba(198,166,255,0.30)');
    violet.addColorStop(0.30, 'rgba(150,110,255,0.16)');
    violet.addColorStop(1, 'rgba(150,110,255,0)');
    ctx.fillStyle = violet;
    ctx.fillRect(0, fy, w, goneH + 5);

    ctx.globalCompositeOperation = 'lighter';
    const gold = ctx.createLinearGradient(0, fy - T * 3, 0, fy + T * 6.5);
    gold.addColorStop(0, 'rgba(255,214,120,0)');
    gold.addColorStop(0.30, 'rgba(255,214,130,0.32)');
    gold.addColorStop(0.48, 'rgba(255,240,175,0.70)');
    gold.addColorStop(0.52, 'rgba(255,252,230,0.96)');
    gold.addColorStop(0.66, 'rgba(255,206,110,0.42)');
    gold.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = gold;
    ctx.fillRect(0, fy - T * 3, w, T * 9.5);
    ctx.fillStyle = 'rgba(255,250,228,0.96)';
    ctx.fillRect(0, fy - 1.3, w, 2.6);
    ctx.fillStyle = 'rgba(255,228,150,0.26)';
    ctx.fillRect(0, fy - 5, w, 10);

    for (let k = 0; k < 22; k++) {
      const hx = ((k * 97 + t * 26) % w + w) % w;
      const alpha = 0.14 + 0.34 * hash2(k, b, 7);
      ctx.fillStyle = `rgba(255,226,170,${alpha.toFixed(3)})`;
      ctx.fillRect(hx, fy - 2 + Math.sin(k + t) * 4, 2, 3);
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }

  // Prism lenses: a soft refraction disc, plus a bent arc where the front meets the glass.
  drawPrisms(ctx, game, cam, w, h) {
    const world = game.world;
    if (!world) return;
    const x0 = clamp(Math.floor(cam.x / T) - 1, 0, world.W - 1);
    const x1 = clamp(Math.ceil((cam.x + w) / T) + 1, 0, world.W - 1);
    const y0 = clamp(Math.floor(cam.y / T) - 1, 0, world.H - 1);
    const y1 = clamp(Math.ceil((cam.y + h) / T) + 1, 0, world.H - 1);
    const t = this.t;

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = y * world.W + x;
        if (world.type[i] !== 11) continue;
        const b = BAND_OF_ROW[y];
        const band = CFG.bands[b];
        const px = x * T - cam.x + T * 0.5;
        const py = y * T - cam.y + T * 0.5;
        const near = game.phases.proximityAt(b, x, y);
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + x * 0.7 + y);
        const radius = 15 + near * 16 + pulse * 3;

        const lens = ctx.createRadialGradient(px, py, 2, px, py, radius);
        lens.addColorStop(0, 'rgba(158,216,255,0.18)');
        lens.addColorStop(0.55, 'rgba(166,144,255,0.11)');
        lens.addColorStop(1, 'rgba(120,100,255,0)');
        ctx.fillStyle = lens;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();

        if (near > 0.18) {
          ctx.strokeStyle = `rgba(233,251,255,${(0.18 + near * 0.4).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(px, py, 9 + pulse * 2, -1.35, 1.35);
          ctx.stroke();

          // The bent front: a bright arc that curves around the lens instead of cutting through it.
          if (!band.vertical) {
            const fx = game.phases.fronts[b] * T - cam.x;
            if (Math.abs(fx - px) < T * 12) {
              const bend = Math.sin(t * 1.8 + y) * 6;
              ctx.strokeStyle = `rgba(255,233,150,${(0.28 + near * 0.45).toFixed(3)})`;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(px - 13, py - 22);
              ctx.quadraticCurveTo(px + bend, py, px - 13, py + 22);
              ctx.stroke();
            }
          }
        }
      }
    }
  }

  // Anchorstone is the one voxel the wave never takes: redraw it above the dust so it reads permanent.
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

  // Runes shimmer and beacons ping: both are live overlays, never baked into the cached layer.
  drawLiveBlocks(ctx, game, cam, w, h) {
    const world = game.world;
    if (!world) return;
    const x0 = clamp(Math.floor(cam.x / T), 0, world.W - 1);
    const x1 = clamp(Math.ceil((cam.x + w) / T), 0, world.W - 1);
    const y0 = clamp(Math.floor(cam.y / T), 0, world.H - 1);
    const y1 = clamp(Math.ceil((cam.y + h) / T), 0, world.H - 1);
    const t = this.t;

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const type = world.type[y * world.W + x];
        if (type !== 6 && type !== 12) continue;
        const px = x * T - cam.x + T * 0.5;
        const py = y * T - cam.y + T * 0.5;
        const pulse = Math.sin(t * 2 + x * 0.4 + y * 0.7);

        if (type === 6) {
          const radius = 8 + pulse * 2;
          const glow = ctx.createRadialGradient(px, py, 1, px, py, radius);
          glow.addColorStop(0, 'rgba(217,198,255,0.26)');
          glow.addColorStop(1, 'rgba(140,110,255,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(229,219,255,0.6)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(px, py, 4 + pulse * 1.2, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const ping = (t * 0.7 + x * 0.13 + y * 0.09) % 1;
          ctx.strokeStyle = `rgba(255,210,122,${(0.42 * (1 - ping)).toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(px, py, 7 + ping * 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,242,204,0.9)';
          ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
        }
      }
    }
  }

  drawCores(ctx, game, cam) {
    const t = this.t;
    for (const core of game.world.cores) {
      if (core.taken) continue;
      const cx = core.x * T - cam.x;
      const cy = core.y * T - cam.y;
      if (cx < -90 || cx > this.w + 90 || cy < -90 || cy > this.h + 90) continue;

      const near = game.phases.proximityAt(core.band, core.tx, core.ty);
      const pulse = 0.5 + 0.5 * Math.sin(t * (2.2 + near * 3.6) + core.halo);
      const exposed = game.world.at(core.tx, core.ty) === 0;
      const alpha = exposed ? 1 : 0.55;
      const boost = 1 + near * 1.1;
      const radius = (30 + pulse * 12) * boost;

      ctx.save();
      ctx.globalAlpha = alpha;
      const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, radius);
      halo.addColorStop(0, `rgba(255,206,130,${(0.62 + near * 0.22).toFixed(3)})`);
      halo.addColorStop(0.4, 'rgba(255,170,90,0.24)');
      halo.addColorStop(1, 'rgba(255,150,70,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy + Math.sin(t * 1.6 + core.halo) * 2);
      ctx.rotate(0.18 + Math.sin(t + core.halo) * 0.05);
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
      ctx.strokeStyle = `rgba(255,214,150,${(0.55 + near * 0.4).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, (13 + pulse * 3) * (1 + near * 0.35), 0, Math.PI * 2);
      ctx.stroke();
      if (exposed) {
        const sparks = 4 + Math.round(near * 5);
        for (let k = 0; k < sparks; k++) {
          const angle = t * (0.8 + near * 1.8) + core.halo + k * 1.57;
          const rr = (17 + pulse * 3) * (1 + near * 0.45);
          ctx.fillStyle = `rgba(255,233,182,${(0.55 + near * 0.35).toFixed(3)})`;
          ctx.fillRect(Math.cos(angle) * rr - 0.8, Math.sin(angle) * rr - 0.8, 1.8, 1.8);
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

      for (let i = h.trail.length - 1; i >= 1; i--) {
        const q = h.trail[i];
        const qx = q.x * T - cam.x;
        const qy = q.y * T - cam.y;
        ctx.globalAlpha = 0.22 * (1 - i / h.trail.length) * fade;
        ctx.fillStyle = i % 2 === 0 ? '#8f7bff' : '#b9a8ff';
        ctx.beginPath();
        ctx.arc(qx, qy, Math.max(1.6, 6.4 - i * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = fade;
      const aura = ctx.createRadialGradient(x, y, 1, x, y, 34);
      aura.addColorStop(0, 'rgba(166,144,255,0.44)');
      aura.addColorStop(1, 'rgba(120,96,220,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, Math.PI * 2);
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

    const lamp = ctx.createRadialGradient(x, y - 16, 2, x, y - 16, 112);
    lamp.addColorStop(0, 'rgba(255,190,110,0.20)');
    lamp.addColorStop(0.4, 'rgba(255,170,95,0.08)');
    lamp.addColorStop(1, 'rgba(255,160,80,0)');
    ctx.fillStyle = lamp;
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
      if (q.size > 2.5) {
        ctx.beginPath();
        ctx.arc(q.x * T - cam.x, q.y * T - cam.y, q.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(q.x * T - cam.x, q.y * T - cam.y, q.size, q.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawMotes(ctx, w, h, cam) {
    const t = this.t;
    for (let i = 0; i < 40; i++) {
      const x = ((hash2(i, 1, 3) * (w + 160) + Math.sin(t * 0.3 + i) * 30 + cam.x * 0.12) % (w + 160) + w + 160) % (w + 160) - 80;
      const y = ((hash2(i, 2, 5) * (h + 120) - t * (4 + hash2(i, 4, 2) * 8) + cam.y * 0.2) % (h + 120) + h + 120) % (h + 120) - 60;
      const alpha = 0.05 + hash2(i, 6, 1) * 0.14;
      ctx.fillStyle = `rgba(255,226,178,${alpha.toFixed(3)})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
}
