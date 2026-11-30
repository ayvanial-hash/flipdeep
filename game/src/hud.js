// Job: the live run HUD and the end screen. Every figure is real: depth out of five, cores, mined,
// placed, collapses, time, score and its breakdown, chain, feats out of fifteen, cycle, the beacon's
// nearest-core ping and the phase ring that plots the delver against the next front. Also draws the
// high-contrast caption band, floating score popups and the feat toast.
//
// The end screen serves both outcomes: a six-core win gets the full breakdown without a penalty,
// while a burial or final-collapse run gets an explicit red penalty line above the final score.

import { CFG } from './config.js';
import { clockText, scoreText } from './math.js';
import { featCount, FEATS } from './feats.js';
import { BLOCKS } from './blocks.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const HEAVY = '"Arial Black", Impact, system-ui, sans-serif';
const DEPTHS = CFG.bands.length;

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,15,25,0.90)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(244,210,140,0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(244,210,140,0.6)';
  ctx.fillRect(x, y, 2, h);
}

function signed(value) {
  return value < 0 ? `-${scoreText(-value)}` : scoreText(value);
}

function label(ctx, text, x, y, color, size = 9) {
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.letterSpacing = '1.6px';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

function keyName(index) {
  if (index < 10) return String((index + 1) % 10);
  return index === 10 ? '-' : '=';
}

export function drawHud(ctx, w, h, game, t) {
  const pal = CFG.pal;
  const s = game.stats;
  const depth = Math.max(1, Math.min(DEPTHS, s.deepest));
  const band = CFG.bands[depth - 1];

  // ---- left panel: the dive -------------------------------------------
  panel(ctx, 18, 16, 430, 176);
  label(ctx, 'DEPTH', 34, 38, pal.gold);
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${depth}/${DEPTHS}`, 34, 62);
  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(band.name.toUpperCase(), 108, 59);
  ctx.font = `500 9px ${FONT}`;
  ctx.fillStyle = pal.faint;
  ctx.fillText(band.mood, 108, 72);

  label(ctx, 'CORES', 34, 96, pal.gold);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i < s.cores ? pal.amber : 'rgba(255,180,95,0.14)';
    ctx.beginPath();
    ctx.arc(88 + i * 17, 92, 5.2, 0, Math.PI * 2);
    ctx.fill();
    if (i < s.cores) {
      ctx.strokeStyle = 'rgba(255,233,182,0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${s.cores}/6`, 196, 97);
  label(ctx, 'HOLLOWERS', 250, 96, pal.violet);
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = pal.violet;
  ctx.fillText(`${s.hollowers}/3`, 336, 97);

  label(ctx, 'MINED', 34, 126, pal.gold);
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(String(s.mined), 88, 127);
  label(ctx, 'PLACED', 150, 126, pal.gold);
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = pal.teal;
  ctx.fillText(String(s.placed), 212, 127);
  label(ctx, 'COLLAPSES', 278, 126, pal.gold);
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = s.collapses > 0 ? pal.red : pal.ink;
  ctx.fillText(`${s.collapses}/3`, 360, 127);

  label(ctx, 'CYCLE', 34, 158, pal.gold);
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${Math.min(8, game.cycle)}/8`, 82, 158);
  const barW = 150;
  const fraction = Math.min(1, game.phases.clock % 1);
  ctx.fillStyle = 'rgba(238,230,210,0.14)';
  ctx.fillRect(126, 148, barW, 8);
  ctx.fillStyle = pal.gold;
  ctx.fillRect(126, 148, barW * fraction, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(126 + barW * fraction - 1, 145, 2, 14);
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(clockText(s.time), 292, 158);
  ctx.font = `500 9px ${FONT}`;
  ctx.fillStyle = pal.faint;
  ctx.fillText('TIME', 340, 158);

  // ---- right panel: score and ledger ----------------------------------
  const rx = w - 414;
  panel(ctx, rx, 16, 396, 164);
  ctx.textAlign = 'right';
  label(ctx, 'SCORE', w - 34, 38, pal.gold);
  ctx.font = `800 40px ${HEAVY}`;
  ctx.fillStyle = pal.goldBright;
  ctx.fillText(scoreText(s.score), w - 34, 80);
  label(ctx, 'FEATS', w - 34, 102, pal.dim, 9);
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${featCount(game.save)}/${FEATS.length}`, w - 34, 116);
  ctx.textAlign = 'left';

  const pop = game.chainPop || 0;
  ctx.save();
  ctx.translate(w - 194, 101);
  ctx.scale(1 + pop * 0.45, 1 + pop * 0.45);
  ctx.font = `800 13px ${FONT}`;
  ctx.fillStyle = pop > 0.05 ? pal.goldBright : pal.ink;
  ctx.fillText(`CHAIN x${s.chainMultiplier}`, 0, 0);
  ctx.restore();

  ctx.font = `500 10px ${FONT}`;
  ctx.fillStyle = pal.dim;
  const rows = [
    `SUN-CORES ${scoreText(s.coreScore)}    CHAIN ${scoreText(s.chainScore)}    DEPTHS ${scoreText(s.depthScore)}`,
    `HOLLOWERS ${scoreText(s.hollowerScore)}    RIDER ${scoreText(s.riderScore)}    BURIED ${scoreText(s.buriedScore)}`,
    `MINED ${s.mined}    PLACED ${s.placed}    COLLAPSES ${s.collapses}    SEED ${game.seed}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, rx + 18, 132 + i * 15));

  // ---- hotbar: twelve slots, keys 1-0, - and = -----------------------
  const slot = 40;
  const gap = 4;
  const totalW = BLOCKS.length * slot + (BLOCKS.length - 1) * gap;
  const hx = 18;
  const hy = h - slot - 18;
  ctx.fillStyle = 'rgba(10,13,22,0.86)';
  ctx.fillRect(hx - 6, hy - 6, totalW + 12, slot + 12);
  ctx.strokeStyle = 'rgba(244,210,140,0.20)';
  ctx.strokeRect(hx - 5.5, hy - 5.5, totalW + 11, slot + 11);

  for (let i = 0; i < BLOCKS.length; i++) {
    const def = BLOCKS[i];
    const id = def.id;
    const x = hx + i * (slot + gap);
    const selected = game.hotbarIndex === i;
    ctx.fillStyle = selected ? 'rgba(244,210,140,0.16)' : 'rgba(255,255,255,0.035)';
    ctx.fillRect(x, hy, slot, slot);
    ctx.strokeStyle = selected ? pal.gold : 'rgba(238,230,210,0.14)';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(x + 0.5, hy + 0.5, slot - 1, slot - 1);
    ctx.fillStyle = def.pal.base;
    ctx.fillRect(x + 8, hy + 10, 24, 20);
    ctx.fillStyle = def.pal.hi;
    ctx.fillRect(x + 8, hy + 10, 24, 3);
    ctx.fillStyle = def.pal.speck;
    ctx.fillRect(x + 20, hy + 19, 5, 4);
    ctx.font = `700 8px ${FONT}`;
    ctx.fillStyle = selected ? pal.gold : pal.faint;
    ctx.fillText(keyName(i), x + 4, hy + 12);
    const count = game.inv[id] || 0;
    ctx.font = `800 10px ${FONT}`;
    ctx.fillStyle = count > 0 ? pal.ink : 'rgba(238,230,210,0.24)';
    ctx.textAlign = 'right';
    ctx.fillText(String(count), x + slot - 5, hy + slot - 5);
    ctx.textAlign = 'left';
  }
  ctx.font = `700 9px ${FONT}`;
  ctx.fillStyle = pal.dim;
  ctx.letterSpacing = '1.4px';
  ctx.fillText(
    `${BLOCKS[game.hotbarIndex].name.toUpperCase()} · ${BLOCKS[game.hotbarIndex].hard.toFixed(2)}S HARDNESS`,
    hx,
    hy - 12,
  );
  ctx.letterSpacing = '0px';

  drawPhaseRing(ctx, w, h, game);
  drawBeacon(ctx, w, h, game);

  // ---- floating score popups -----------------------------------------
  for (let i = 0; i < game.popups.length; i++) {
    const item = game.popups[i];
    const life = Math.max(0, item.life / item.max);
    const rise = (1 - life) * 22;
    ctx.globalAlpha = Math.min(1, life * 2.4);
    ctx.textAlign = 'center';
    ctx.font = `800 ${item.big ? 29 : 19}px ${FONT}`;
    ctx.fillStyle = item.color || pal.goldBright;
    ctx.strokeStyle = 'rgba(5,7,12,0.9)';
    ctx.lineWidth = 5;
    const x = item.cx;
    const y = item.cy - rise - i * 6;
    ctx.strokeText(item.text, x, y);
    ctx.fillText(item.text, x, y);
    if (item.sub) {
      ctx.font = `700 10px ${FONT}`;
      ctx.fillStyle = pal.ink;
      ctx.fillText(item.sub, x, y + 16);
    }
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // ---- feat toast -----------------------------------------------------
  if (game.featToast && game.featToast.life > 0) {
    const toast = game.featToast;
    ctx.globalAlpha = Math.min(1, toast.life);
    const tw = 320;
    const x = (w - tw) / 2;
    const y = 196;
    ctx.fillStyle = 'rgba(10,13,22,0.92)';
    ctx.fillRect(x, y, tw, 32);
    ctx.strokeStyle = 'rgba(244,210,140,0.5)';
    ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, 31);
    ctx.textAlign = 'center';
    ctx.font = `800 12px ${FONT}`;
    ctx.fillStyle = pal.gold;
    ctx.letterSpacing = '2px';
    ctx.fillText(`FEAT · ${toast.name}`, w / 2, y + 21);
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // ---- caption band: the biggest, highest-contrast text on screen -----
  if (game.caption) {
    ctx.textAlign = 'center';
    ctx.font = `800 28px ${HEAVY}`;
    const textW = ctx.measureText(game.caption).width;
    const cw = Math.min(w - 100, textW + 72);
    const cx = w / 2;
    const cy = h - 152;
    ctx.fillStyle = 'rgba(6,8,14,0.96)';
    ctx.fillRect(cx - cw / 2, cy - 32, cw, 52);
    ctx.strokeStyle = 'rgba(255,226,160,0.85)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - cw / 2 + 0.75, cy - 31.25, cw - 1.5, 50.5);
    ctx.fillStyle = pal.goldBright;
    ctx.strokeStyle = 'rgba(4,5,10,1)';
    ctx.lineWidth = 6;
    ctx.strokeText(game.caption, cx, cy + 4);
    ctx.fillText(game.caption, cx, cy + 4);
    ctx.textAlign = 'left';
  }
  void t;
}

function drawBeacon(ctx, w, h, game) {
  const ping = game.beaconPing;
  if (!ping || !ping.on) return;
  const pal = CFG.pal;
  const x = w - 172;
  const y = h - 166;
  ctx.fillStyle = 'rgba(10,13,22,0.9)';
  ctx.fillRect(x, y, 146, 30);
  ctx.strokeStyle = 'rgba(255,210,122,0.5)';
  ctx.strokeRect(x + 0.5, y + 0.5, 145, 29);

  ctx.save();
  ctx.translate(x + 20, y + 15);
  ctx.rotate(ping.angle);
  ctx.fillStyle = pal.beacon || pal.gold;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-4, -5);
  ctx.lineTo(-1, 0);
  ctx.lineTo(-4, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.font = `700 9px ${FONT}`;
  ctx.fillStyle = pal.beacon || pal.gold;
  ctx.letterSpacing = '1.2px';
  ctx.fillText('BEACON', x + 36, y + 12);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = pal.ink;
  ctx.font = `700 10px ${FONT}`;
  ctx.fillText(`${ping.dist.toFixed(0)}T · ${ping.label}`, x + 36, y + 24);
}

function drawPhaseRing(ctx, w, h, game) {
  const pal = CFG.pal;
  const rc = { x: w - 86, y: h - 92, r: 50 };
  const bandIdx = Math.max(0, Math.min(CFG.bands.length - 1, game.playerBand()));
  const bd = CFG.bands[bandIdx];
  const px = Math.floor(game.player.cx);
  const py = Math.floor(game.player.cy);
  const p = game.phases.phaseAt(bandIdx, px, game.phases.clock, py);
  const start = -Math.PI / 2;

  ctx.beginPath();
  ctx.arc(rc.x, rc.y, rc.r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,13,22,0.94)';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(238,230,210,0.10)';
  ctx.stroke();

  const seg = (a0, a1, color, width = 8) => {
    if (a1 <= a0) return;
    ctx.beginPath();
    ctx.arc(rc.x, rc.y, rc.r, start + a0 * Math.PI * 2, start + a1 * Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  // 0 = the front on you, then brittle, then gone, then the long solid wait.
  seg(0, bd.brittle, pal.gold);
  seg(bd.brittle, bd.brittle + bd.gone, '#4a3a52');
  seg(bd.brittle + bd.gone, 1, 'rgba(131,214,197,0.5)');

  const marker = start + p * Math.PI * 2;
  ctx.beginPath();
  ctx.arc(rc.x + Math.cos(marker) * rc.r, rc.y + Math.sin(marker) * rc.r, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9b6';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(rc.x, rc.y - rc.r - 10);
  ctx.lineTo(rc.x, rc.y - rc.r + 6);
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 2;
  ctx.stroke();

  const fd = game.phases.frontSeconds(bandIdx, game.player.cx, game.player.cy);
  const nextIn = ((fd % CFG.CYCLE) + CFG.CYCLE) % CFG.CYCLE;
  ctx.textAlign = 'center';
  ctx.font = `800 9px ${FONT}`;
  ctx.fillStyle = pal.faint;
  ctx.letterSpacing = '1.5px';
  ctx.fillText('PHASE', rc.x, rc.y - 11);
  ctx.letterSpacing = '0px';
  const status = game.phases.statusAt(px, py);
  ctx.font = `800 14px ${FONT}`;
  ctx.fillStyle = status === 'GONE' ? pal.red
    : status === 'BRITTLE' ? pal.gold
      : status === 'FATIGUE' ? pal.amber
        : status === 'PERMANENT' ? pal.goldBright : pal.teal;
  ctx.fillText(status, rc.x, rc.y + 8);
  ctx.font = `600 9px ${FONT}`;
  ctx.fillStyle = pal.dim;
  const when = nextIn < 0.8 ? 'FRONT ON YOU' : `FRONT IN ${Math.ceil(nextIn)}s`;
  ctx.fillText(when, rc.x, rc.y + 24);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, w, h, game) {
  const pal = CFG.pal;
  const s = game.stats;
  ctx.fillStyle = 'rgba(6,8,15,0.95)';
  ctx.fillRect(0, 0, w, h);

  const win = game.outcome === 'win';
  const headline = win ? 'ALL SIX CORES' : game.outcome === 'final' ? 'THE WORLD PHASED AWAY' : 'THE WAVE KEPT IT';
  ctx.textAlign = 'center';
  ctx.font = `800 15px ${FONT}`;
  ctx.fillStyle = pal.gold;
  ctx.letterSpacing = '4px';
  ctx.fillText(win ? 'RUN COMPLETE' : 'COLLAPSE', w / 2, 52);
  ctx.letterSpacing = '0px';
  ctx.font = `800 50px ${HEAVY}`;
  ctx.fillStyle = win ? pal.goldBright : pal.ink;
  ctx.fillText(headline, w / 2, 106);

  ctx.font = `700 13px ${FONT}`;
  ctx.fillStyle = pal.dim;
  const sub = win
    ? `SIX CORES BANKED ON CYCLE ${game.endCycle} OF 8`
    : game.outcome === 'final'
      ? `THE EIGHTH SWEEP ENDED WITH ${s.cores}/6 CORES`
      : `BURIED ${s.collapses} TIMES BY THE PHASE`;
  ctx.fillText(sub, w / 2, 132);

  // Death and collapse runs state the cost in the same red the HUD uses for a lost body.
  if (!win) {
    const penalty = game.outcome === 'final'
      ? `FINAL COLLAPSE · ${s.collapses}/${CFG.maxCollapses} BURIALS · PENALTY ${signed(s.buriedScore)}`
      : `PENALTY ${signed(s.buriedScore)} · ${s.collapses}/${CFG.maxCollapses} BURIALS END THE RUN`;
    ctx.font = `800 11px ${FONT}`;
    ctx.fillStyle = pal.red;
    ctx.letterSpacing = '2px';
    ctx.fillText(penalty, w / 2, 156);
    ctx.letterSpacing = '0px';
  }
  ctx.textAlign = 'left';

  const lx = Math.max(64, w * 0.075);
  label(ctx, 'FINAL SCORE', lx, 186, pal.gold, 10);
  ctx.font = `800 62px ${HEAVY}`;
  ctx.fillStyle = pal.goldBright;
  ctx.fillText(scoreText(s.score), lx, 246);
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = pal.faint;
  ctx.fillText(`SEED ${game.seed} · CYCLE ${game.endCycle}/8 · COLLAPSES ${s.collapses} · TIME ${clockText(s.time)}`, lx, 268);

  const by = 310;
  label(ctx, 'BREAKDOWN', lx, by, pal.gold, 10);
  const rowW = Math.min(430, w * 0.36);
  s.breakdown().forEach((line, i) => {
    const y = by + 28 + i * 27;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = pal.dim;
    ctx.fillText(line.label, lx, y);
    ctx.fillStyle = pal.faint;
    ctx.fillText(line.detail, lx + rowW * 0.5, y);
    ctx.font = `800 13px ${FONT}`;
    ctx.fillStyle = line.value < 0 ? pal.red : pal.ink;
    ctx.textAlign = 'right';
    ctx.fillText(signed(line.value), lx + rowW, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(238,230,210,0.07)';
    ctx.fillRect(lx, y + 8, rowW, 1);
  });

  const sx = w * 0.55;
  const sy = 190;
  const stats = [
    ['DEPTH', `${s.deepest}/${CFG.bands.length}`], ['CORES', `${s.cores}/6`],
    ['MINED', String(s.mined)], ['PLACED', String(s.placed)],
    ['COLLAPSES', String(s.collapses)], ['HOLLOWERS', `${s.hollowers}/3`],
    ['WAVE RIDERS', String(s.riders)], ['BEST CHAIN', `x${s.bestChain}`],
    ['TIME', clockText(s.time)], ['FEATS', `${featCount(game.save)}/${FEATS.length}`],
  ];
  const colW = Math.min(198, w * 0.19);
  stats.forEach((entry, i) => {
    const x = sx + (i % 2) * colW;
    const y = sy + Math.floor(i / 2) * 46;
    label(ctx, entry[0], x, y, pal.faint, 9);
    ctx.font = `800 20px ${FONT}`;
    ctx.fillStyle = pal.ink;
    ctx.fillText(entry[1], x, y + 21);
  });

  label(ctx, 'FEATS EARNED THIS RUN', sx, 452, pal.faint, 9);
  const earned = game.runFeats.slice(0, 14);
  if (!earned.length) {
    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = pal.faint;
    ctx.fillText('none yet', sx, 474);
  }
  earned.forEach((feat, i) => {
    const x = sx + (i % 2) * colW;
    const y = 474 + Math.floor(i / 2) * 18;
    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = pal.gold;
    ctx.fillText('+', x, y);
    ctx.fillStyle = pal.dim;
    ctx.fillText(feat.name, x + 14, y);
  });

  // ---- buttons --------------------------------------------------------
  const btnY = h - 108;
  const btn = { x: lx, y: btnY, w: 268, h: 54 };
  ctx.fillStyle = pal.gold;
  ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
  ctx.fillStyle = 'rgba(7,9,17,0.94)';
  ctx.fillRect(btn.x + 3, btn.y + 3, btn.w - 6, btn.h - 6);
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 1;
  ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1);
  ctx.font = `800 16px ${FONT}`;
  ctx.fillStyle = pal.goldBright;
  ctx.letterSpacing = '2px';
  ctx.textAlign = 'center';
  ctx.fillText('PLAY AGAIN', btn.x + btn.w / 2, btn.y + 33);
  ctx.letterSpacing = '0px';
  ctx.font = `600 10px ${FONT}`;
  ctx.fillStyle = pal.faint;
  ctx.fillText('PRESS R OR CLICK', btn.x + btn.w / 2, btn.y + 72);

  const menu = { x: btn.x + btn.w + 24, y: btnY, w: 140, h: 54 };
  ctx.strokeStyle = 'rgba(244,210,140,0.35)';
  ctx.strokeRect(menu.x + 0.5, menu.y + 0.5, menu.w - 1, menu.h - 1);
  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = pal.dim;
  ctx.fillText('MENU', menu.x + menu.w / 2, menu.y + 32);
  ctx.textAlign = 'left';
  game.endButtons = { again: btn, menu };
}
