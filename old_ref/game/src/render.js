// Drawing: the night sky and the rift's glow, the visible tiles (slate faces, glowing shards,
// pulsing ember), the digger, the aimed cell, the HUD, and the title, pause, win and lost screens.
import {
  AIR, ANCHOR, BLOCKS, EMBER, HOTBAR, PLAYER, SHARD, SHARDS, TILE, VIEW, WORLD,
} from './config.js';
import { createRandom } from './random.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const INK = '#eef3ff';
const DIM = '#9fb0cc';
const CYAN = '#7ce7ff';

export function formatTime(seconds) {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** A stable 0..1 value for a cell, so its shading does not flicker as the camera moves. */
function shadeOf(x, y) {
  let n = Math.imul(x + 1013, 374761393) ^ Math.imul(y + 7919, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function roundRect(g, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0b1024');
  sky.addColorStop(0.45, '#16203c');
  sky.addColorStop(1, '#0d1b26');

  const starRandom = createRandom(0x5eed);
  const stars = Array.from({ length: 110 }, () => ({
    x: starRandom() * 1800,
    y: starRandom() * 1200,
    r: 0.5 + starRandom() * 1.4,
    a: 0.2 + starRandom() * 0.55,
  }));

  function drawSky(game) {
    g.fillStyle = sky;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const star of stars) {
      const sx = ((star.x - game.camera.x * 0.08) % 1800 + 1800) % 1800 - 160;
      const sy = ((star.y - game.camera.y * 0.08) % 1200 + 1200) % 1200 - 120;
      g.fillStyle = `rgba(210,235,255,${star.a})`;
      g.fillRect(sx, sy, star.r, star.r);
    }
    // The rift: a soft cyan breath of light between the two islands.
    const riftY = (((WORLD.ceiling + WORLD.floor) / 2) * TILE - game.camera.y);
    const glow = g.createRadialGradient(VIEW.width / 2, riftY, 20, VIEW.width / 2, riftY, 520);
    glow.addColorStop(0, 'rgba(96,214,255,0.16)');
    glow.addColorStop(0.55, 'rgba(96,214,255,0.06)');
    glow.addColorStop(1, 'rgba(96,214,255,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawShard(sx, sy, clock) {
    const pulse = 0.55 + 0.45 * Math.sin(clock * 2.4 + sx * 0.05);
    g.save();
    g.shadowColor = CYAN;
    g.shadowBlur = 10 + pulse * 10;
    g.fillStyle = '#a9f2ff';
    g.beginPath();
    g.moveTo(sx + TILE / 2, sy + 3);
    g.lineTo(sx + TILE - 6, sy + TILE / 2);
    g.lineTo(sx + TILE / 2, sy + TILE - 3);
    g.lineTo(sx + 6, sy + TILE / 2);
    g.closePath();
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(30,120,150,0.9)';
    g.lineWidth = 2;
    g.stroke();
  }

  function drawTiles(game, clock) {
    const { world, camera } = game;
    const x0 = Math.floor(camera.x / TILE);
    const y0 = Math.floor(camera.y / TILE);
    for (let y = y0; y <= y0 + VIEW.height / TILE + 1; y += 1) {
      for (let x = x0; x <= x0 + VIEW.width / TILE + 1; x += 1) {
        const id = world.get(x, y);
        if (id === AIR) continue;
        const sx = Math.round(x * TILE - camera.x);
        const sy = Math.round(y * TILE - camera.y);
        const block = BLOCKS[id];
        if (id === SHARD) {
          g.fillStyle = '#1c3b4a';
          g.fillRect(sx, sy, TILE, TILE);
          drawShard(sx, sy, clock);
          continue;
        }
        if (id === EMBER) {
          const heat = 0.5 + 0.5 * Math.sin(clock * 3 + x * 0.9 + y * 0.4);
          g.fillStyle = heat > 0.5 ? '#f86a34' : '#dd4020';
          g.fillRect(sx, sy, TILE, TILE);
          g.fillStyle = `rgba(255,214,120,${0.18 + heat * 0.25})`;
          g.fillRect(sx + 4, sy + 6 + heat * 6, TILE - 8, 4);
          continue;
        }
        g.fillStyle = block.face;
        g.fillRect(sx, sy, TILE, TILE);
        // A little per-cell texture so a wall of slate does not read as one flat sheet.
        g.fillStyle = `rgba(0,0,0,${0.02 + shadeOf(x, y) * 0.1})`;
        g.fillRect(sx, sy, TILE, TILE);
        g.fillStyle = block.edge;
        g.fillRect(sx, sy + TILE - 4, TILE, 4);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(sx, sy, TILE, 2);
        if (id === ANCHOR) {
          g.strokeStyle = 'rgba(255,255,255,0.05)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(sx + 4, sy + 4);
          g.lineTo(sx + TILE - 4, sy + TILE - 4);
          g.moveTo(sx + TILE - 4, sy + 4);
          g.lineTo(sx + 4, sy + TILE - 4);
          g.stroke();
        }
      }
    }
  }

  function drawPlayer(game) {
    const b = game.player.body;
    const w = PLAYER.width * TILE;
    const h = PLAYER.height * TILE;
    g.save();
    g.translate(b.x * TILE - game.camera.x + w / 2, b.y * TILE - game.camera.y + h / 2);
    if (b.gravity < 0) g.rotate(Math.PI);
    const bw = w * 0.92;
    const bh = h * 0.94;
    // The scarf trails away from gravity.
    g.fillStyle = '#e2604a';
    g.fillRect(-bw / 2 + 3, -bh / 2 - 4, bw * 0.5, 6);
    g.fillStyle = '#f6d05a';
    roundRect(g, -bw / 2, -bh / 2, bw, bh, 8);
    g.fill();
    g.strokeStyle = '#b98a2a';
    g.lineWidth = 2;
    g.stroke();
    // A backpack behind the body, on the side it faces away from.
    g.fillStyle = '#3b4a63';
    g.fillRect(-bw / 2 - 5, -bh / 2 + 10, 6, bh * 0.5);
    // Visor and two glowing eyes.
    g.fillStyle = '#132030';
    roundRect(g, -bw / 2 + 5, -bh / 2 + 8, bw - 10, bh * 0.3, 5);
    g.fill();
    g.fillStyle = CYAN;
    const eyeX = b.facing >= 0 ? 4 : -10;
    g.fillRect(eyeX, -bh / 2 + 13, 5, 6);
    g.fillRect(eyeX + (b.facing >= 0 ? 9 : -9), -bh / 2 + 13, 5, 6);
    g.restore();
  }

  function drawAim(game, mouse) {
    const cell = game.cellAt(mouse.x, mouse.y);
    const near = game.player.reaches(cell.x, cell.y);
    g.strokeStyle = near ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.14)';
    g.lineWidth = 2;
    g.strokeRect(cell.x * TILE - game.camera.x + 1, cell.y * TILE - game.camera.y + 1, TILE - 2, TILE - 2);
  }

  function pip(x, y, filled) {
    g.beginPath();
    g.moveTo(x, y - 6);
    g.lineTo(x + 6, y);
    g.lineTo(x, y + 6);
    g.lineTo(x - 6, y);
    g.closePath();
    g.fillStyle = filled ? CYAN : 'rgba(124,231,255,0.18)';
    g.fill();
  }

  function panel(x, y, w, h, radius = 10) {
    g.fillStyle = 'rgba(9,14,26,0.62)';
    roundRect(g, x, y, w, h, radius);
    g.fill();
    g.strokeStyle = 'rgba(124,231,255,0.22)';
    g.lineWidth = 1;
    g.stroke();
  }

  function drawHud(game, best, clock) {
    const { run } = game;
    panel(20, 18, 300, 82);
    g.textAlign = 'left';
    g.fillStyle = DIM;
    g.font = `bold 12px ${FONT}`;
    g.fillText('SHARDS', 36, 42);
    for (let i = 0; i < SHARDS; i += 1) pip(112 + i * 24, 38, i < run.shards);
    g.fillStyle = INK;
    g.font = `bold 22px ${FONT}`;
    g.fillText(formatTime(run.time), 36, 76);
    g.fillStyle = DIM;
    g.font = `13px ${FONT}`;
    g.fillText(`${run.shards} / ${SHARDS} found   ·   ${run.flips} flips`, 138, 76);

    const up = game.gravity() < 0;
    panel(VIEW.width - 216, 18, 196, 82);
    g.textAlign = 'left';
    g.fillStyle = up ? CYAN : '#f6d05a';
    g.font = `bold 13px ${FONT}`;
    g.fillText('GRAVITY', VIEW.width - 198, 42);
    g.save();
    g.translate(VIEW.width - 178, 74);
    if (up) g.scale(1, -1);
    g.beginPath();
    g.moveTo(0, -12);
    g.lineTo(10, 4);
    g.lineTo(-10, 4);
    g.closePath();
    g.fill();
    g.restore();
    g.fillStyle = INK;
    g.font = `bold 18px ${FONT}`;
    g.fillText(up ? 'UP' : 'DOWN', VIEW.width - 156, 80);
    g.fillStyle = DIM;
    g.font = `13px ${FONT}`;
    g.fillText(best > 0 ? `best ${formatTime(best)}` : 'G flips', VIEW.width - 198, 94);

    if (run.message && run.messageTime > 0) {
      const alpha = Math.min(1, run.messageTime * 2.5);
      g.globalAlpha = alpha;
      g.textAlign = 'center';
      g.fillStyle = INK;
      g.font = `bold 22px ${FONT}`;
      g.fillText(run.message, VIEW.width / 2, 118);
      g.globalAlpha = 1;
    }

    // Hotbar.
    const slotW = 148;
    const startX = VIEW.width / 2 - (HOTBAR.length * slotW) / 2;
    HOTBAR.forEach((id, i) => {
      const x = startX + i * slotW;
      const y = VIEW.height - 82;
      panel(x + 4, y, slotW - 8, 62, 8);
      if (i === run.slot) {
        g.strokeStyle = CYAN;
        g.lineWidth = 2;
        roundRect(g, x + 4, y, slotW - 8, 62, 8);
        g.stroke();
      }
      g.fillStyle = BLOCKS[id].face;
      g.fillRect(x + 18, y + 14, 30, 30);
      g.fillStyle = BLOCKS[id].edge;
      g.fillRect(x + 18, y + 38, 30, 6);
      g.textAlign = 'left';
      g.fillStyle = INK;
      g.font = `bold 14px ${FONT}`;
      g.fillText(BLOCKS[id].name, x + 58, y + 30);
      g.fillStyle = run.carried[id] > 0 ? CYAN : DIM;
      g.font = `13px ${FONT}`;
      g.fillText(`×${run.carried[id]}`, x + 58, y + 48);
      g.fillStyle = DIM;
      g.font = `12px ${FONT}`;
      g.fillText(String(i + 1), x + 14, y + 56);
    });
  }

  function card(alpha = 0.72) {
    g.fillStyle = `rgba(6,10,20,${alpha})`;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function centered(text, size, y, color = INK, weight = '') {
    g.textAlign = 'center';
    g.fillStyle = color;
    g.font = `${weight ? `${weight} ` : ''}${size}px ${FONT}`;
    g.fillText(text, VIEW.width / 2, y);
  }

  function spaced(text, size, y, gap) {
    g.textAlign = 'center';
    g.fillStyle = INK;
    g.font = `bold ${size}px ${FONT}`;
    const widths = [...text].map((ch) => g.measureText(ch).width);
    const total = widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1);
    let x = VIEW.width / 2 - total / 2;
    [...text].forEach((ch, i) => {
      g.fillText(ch, x + widths[i] / 2, y);
      x += widths[i] + gap;
    });
  }

  function drawTitle(game, best, clock) {
    card(0.68);
    spaced('FLIPDEEP', 78, 232, 10);
    centered('A voxel dig where gravity is a tool, not a rule', 22, 276, DIM);
    panel(VIEW.width / 2 - 340, 314, 680, 196, 14);
    const lines = [
      ['A / D  walk      W or Space  jump      G  flip gravity', 300],
      ['Left click  dig      Right click  place      1 – 3  pick a block', 332],
      ['Dig all six shards out of the floor island and the upside-down island above.', 376],
      ['Grit slips the way gravity pulls. Flip mid-fall to ride the rift upward.', 404],
      ['Ember pools at the bottom end a run. M mutes.', 432],
    ];
    g.textAlign = 'center';
    lines.forEach(([text, y], i) => {
      g.fillStyle = i < 2 ? INK : DIM;
      g.font = `${i < 2 ? 'bold 17px' : '16px'} ${FONT}`;
      g.fillText(text, VIEW.width / 2, y);
    });
    const blink = 0.55 + 0.45 * Math.sin(clock * 3.4);
    g.globalAlpha = blink;
    centered('Press Space or click to drop in', 24, 566, CYAN, 'bold');
    g.globalAlpha = 1;
    if (best > 0) centered(`Best time ${formatTime(best)}`, 16, 604, DIM);
  }

  /** Paint the whole frame for `game` in its mode; `best` is the best time kept (0 for none). */
  function draw(game, mouse, best, clock = 0) {
    drawSky(game);
    drawTiles(game, clock);
    drawPlayer(game);
    const { run } = game;
    if (run.mode === MODE_PLAY) {
      drawAim(game, mouse);
      drawHud(game, best, clock);
    } else if (run.mode === MODE_TITLE) {
      drawTitle(game, best, clock);
    } else if (run.mode === MODE_PAUSED) {
      drawHud(game, best, clock);
      card(0.55);
      centered('Paused', 52, 330, INK, 'bold');
      centered('Press P or Space to go on', 22, 382, DIM);
    } else if (run.mode === MODE_WON) {
      drawHud(game, best, clock);
      card(0.62);
      centered('Every shard found', 54, 288, CYAN, 'bold');
      centered(`Time ${formatTime(run.time)}`, 32, 348);
      centered(`${run.dug} blocks dug, ${run.placed} placed, ${run.flips} flips${best > 0 ? `  ·  best ${formatTime(best)}` : ''}`, 19, 390, DIM);
      const blink = 0.55 + 0.45 * Math.sin(clock * 3.4);
      g.globalAlpha = blink;
      centered('Press Space to sink into a new deep', 22, 452, INK);
      g.globalAlpha = 1;
    } else if (run.mode === MODE_LOST) {
      drawHud(game, best, clock);
      card(0.62);
      centered(run.message || 'Run over', 52, 288, '#ff9a72', 'bold');
      centered(`${run.shards} of ${SHARDS} shards in ${formatTime(run.time)}`, 28, 350);
      const blink = 0.55 + 0.45 * Math.sin(clock * 3.4);
      g.globalAlpha = blink;
      centered('Press Space to try a new deep', 22, 424, INK);
      g.globalAlpha = 1;
    }
  }

  return { draw };
}
