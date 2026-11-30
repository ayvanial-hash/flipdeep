// Job: the live run HUD and the end screen. Real numbers only: depth, cores, mined, placed,
// collapses, time, score with its breakdown, chain, feats, cycle and hollowers, plus the phase ring
// that plots the player against the wavefront. Also draws the caption band, floating score popups and
// feat toasts.

import { CFG } from './config.js';
import { clockText, scoreText } from './math.js';
import { featCount } from './feats.js';
import { BLOCKS } from './blocks.js';

const F = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const FB = '"Arial Black", Impact, system-ui, sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12,15,25,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(244,210,140,0.20)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(244,210,140,0.55)';
  ctx.fillRect(x, y, 2, h);
}

function signed(n) {
  return n < 0 ? `-${scoreText(-n)}` : scoreText(n);
}

function label(ctx, text, x, y, color, size = 9) {
  ctx.font = `700 ${size}px ${F}`;
  ctx.fillStyle = color;
  ctx.letterSpacing = '1.6px';
  ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

export function drawHud(ctx, w, h, game, t) {
  const pal = CFG.pal;
  const s = game.stats;
  const depth = Math.max(1, Math.min(4, s.deepest));
  const band = CFG.bands[depth - 1];

  // ---- left panel: the dive --------------------------------------------
  panel(ctx, 18, 16, 430, 176);
  label(ctx, 'DEPTH', 34, 38, pal.gold);
  ctx.font = `800 20px ${F}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${depth}/4`, 34, 62);
  ctx.font = `700 13px ${F}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(band.name.toUpperCase(), 108, 59);
  ctx.font = `500 9px ${F}`;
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
  ctx.font = `800 13px ${F}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${s.cores}/6`, 196, 97);
  label(ctx, 'HOLLOWERS', 250, 96, pal.violet);
  ctx.font = `800 13px ${F}`;
  ctx.fillStyle = pal.violet;
  ctx.fillText(`${s.hollowers}/3`, 336, 97);

  label(ctx, 'MINED', 34, 126, pal.gold);
  ctx.font = `800 15px ${F}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(String(s.mined), 88, 127);
  label(ctx, 'PLACED', 150, 126, pal.gold);
  ctx.font = `800 15px ${F}`;
  ctx.fillStyle = pal.teal;
  ctx.fillText(String(s.placed), 212, 127);
  label(ctx, 'COLLAPSES', 278, 126, pal.gold);
  ctx.font = `800 15px ${F}`;
  ctx.fillStyle = s.collapses > 0 ? pal.red : pal.ink;
  ctx.fillText(`${s.collapses}/3`, 360, 127);

  label(ctx, 'CYCLE', 34, 158, pal.gold);
  ctx.font = `800 14px ${F}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`${Math.min(8, game.cycle)}/8`, 82, 158);
  const cw = 150;
  const frac = Math.min(1, game.phases.clock % 1);
  ctx.fillStyle = 'rgba(238,230,210,0.14)';
  ctx.fillRect(126, 148, cw, 8);
  ctx.fillStyle = pal.gold;
  ctx.fillRect(126, 148, cw * frac, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillRect(126 + cw * frac - 1, 145, 2, 14);
  ctx.font = `800 13px ${F}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(clockText(s.time), 292, 158);
  ctx.font = `500 9px ${F}`;
  ctx.fillStyle = pal.faint;
  ctx.fillText('TIME', 340, 158);

  // ---- right panel: score and ledger ------------------------------------
  const rx = w - 414;
  panel(ctx, rx, 16, 396, 164);
  ctx.textAlign = 'right';
  label(ctx, 'SCORE', w - 34, 38, pal.gold);
  ctx.font = `800 40px ${FB}`;
  ctx.fillStyle = pal.goldBright;
  ctx.fillText(scoreText(s.score), w - 34, 80);
  ctx.font = `700 12px ${F}`;
  ctx.fillStyle = pal.ink;
  ctx.fillText(`CHAIN x${s.chainMultiplier}`, w - 170, 102);
  ctx.fillStyle = pal.dim;
  ctx.fillText(`FEATS ${featCount(game.save)}/12`, w - 34, 102);
  ctx.textAlign = 'left';

  ctx.font = `500 10px ${F}`;
  ctx.fillStyle = pal.dim;
  const rows = [
    `SUN-CORES ${scoreText(s.coreScore)}    CHAIN ${scoreText(s.chainScore)}    DEPTHS ${scoreText(s.depthScore)}`,
    `HOLLOWERS ${scoreText(s.hollowerScore)}    RIDER ${scoreText(s.riderScore)}    BURIED ${scoreText(s.buriedScore)}`,
    `MINED ${s.mined}    PLACED ${s.placed}    COLLAPSES ${s.collapses}    SEED ${game.seed}`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, rx + 18, 126 + i * 16));

  // ---- hotbar ----------------------------------------------------------
  const slot = 44;
  const gap = 4;
  const totalW = 10 * slot + 9 * gap;
  const hx = 18;
  const hy = h - slot - 18;
  ctx.fillStyle = 'rgba(10,13,22,0.84)';
  ctx.fillRect(hx - 6, hy - 6, totalW + 12, slot + 12);
  ctx.strokeStyle = 'rgba(244,210,140,0.18)';
  ctx.strokeRect(hx - 5.5, hy - 5.5, totalW + 11, slot + 11);
  for (let i = 0; i < 10; i++) {
    const def = BLOCKS[i];
    const id = def.id;
    const x = hx + i * (slot + gap);
    const sel = game.hotbarIndex === i;
    ctx.fillStyle = sel ? 'rgba(244,210,140,0.15)' : 'rgba(255,255,255,0.035)';
    ctx.fillRect(x, hy, slot, slot);
    ctx.strokeStyle = sel ? pal.gold : 'rgba(238,230,210,0.14)';
    ctx.lineWidth = sel ? 2 : 1;
    ctx.strokeRect(x + 0.5, hy + 0.5, slot - 1, slot - 1);
    ctx.fillStyle = def.pal.base;
    ctx.fillRect(x + 9, hy + 9, 26, 22);
    ctx.fillStyle = def.pal.hi;
    ctx.fillRect(x + 9, hy + 9, 26, 3);
    ctx.fillStyle = def.pal.speck;
    ctx.fillRect(x + 22, hy + 18, 5, 4);
    ctx.font = `700 8px ${F}`;
    ctx.fillStyle = pal.faint;
    ctx.fillText(String((i + 1) % 10), x + 4, hy + 12);
    const count = game.inv[id] || 0;
    ctx.font = `800 10px ${F}`;
    ctx.fillStyle = count > 0 ? pal.ink : 'rgba(238,230,210,0.24)';
    ctx.textAlign = 'right';
    ctx.fillText(String(count), x + slot - 5, hy + slot - 5);
    ctx.textAlign = 'left';
  }
  ctx.font = `700 9px ${F}`;
  ctx.fillStyle = pal.dim;
  ctx.letterSpacing = '1.4px';
  ctx.fillText(`${BLOCKS[game.hotbarIndex].name.toUpperCase()} · ${BLOCKS[game.hotbarIndex].hard.toFixed(2)}S HARDNESS`, hx, hy - 12);
  ctx.letterSpacing = '0px';

  // ---- phase ring -------------------------------------------------------
  drawPhaseRing(ctx, w, h, game);

  // ---- score popups -----------------------------------------------------
  for (let i = 0; i < game.popups.length; i++) {
    const pop = game.popups[i];
    const life = Math.max(0, pop.life / pop.max);
    const rise = (1 - life) * 22;
    ctx.globalAlpha = Math.min(1, life * 2.4);
    ctx.textAlign = 'center';
    ctx.font = `800 ${pop.big ? 27 : 18}px ${F}`;
    ctx.fillStyle = pop.color || pal.goldBright;
    ctx.strokeStyle = 'rgba(5,7,12,0.88)';
    ctx.lineWidth = 4;
    const x = pop.cx;
    const y = pop.cy - rise - i * 6;
    ctx.strokeText(pop.text, x, y);
    ctx.fillText(pop.text, x, y);
    if (pop.sub) {
      ctx.font = `700 10px ${F}`;
      ctx.fillStyle = pal.dim;
      ctx.fillText(pop.sub, x, y + 15);
    }
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // ---- feat toast -------------------------------------------------------
  if (game.featToast && game.featToast.life > 0) {
    const ft = game.featToast;
    ctx.globalAlpha = Math.min(1, ft.life);
    const tw = 280;
    const x = (w - tw) / 2;
    const y = 196;
    ctx.fillStyle = 'rgba(10,13,22,0.9)';
    ctx.fillRect(x, y, tw, 30);
    ctx.strokeStyle = 'rgba(244,210,140,0.5)';
    ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, 29);
    ctx.textAlign = 'center';
    ctx.font = `800 11px ${F}`;
    ctx.fillStyle = pal.gold;
    ctx.letterSpacing = '2px';
    ctx.fillText(`FEAT · ${ft.name}`, w / 2, y + 20);
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // ---- caption band ------------------------------------------------------
  if (game.caption) {
    ctx.textAlign = 'center';
    ctx.font = `800 21px ${FB}`;
    const cw = Math.min(w - 240, ctx.measureText(game.caption).width + 52);
    const cx = w / 2;
    const cy = h - 128;
    ctx.fillStyle = 'rgba(9,12,20,0.9)';
    ctx.fillRect(cx - cw / 2, cy - 24, cw, 38);
    ctx.strokeStyle = 'rgba(244,210,140,0.5)';
    ctx.strokeRect(cx - cw / 2 + 0.5, cy - 23.5, cw - 1, 37);
    ctx.fillStyle = pal.goldBright;
    ctx.fillText(game.caption, cx, cy + 2);
    ctx.textAlign = 'left';
  }
}

function drawPhaseRing(ctx, w, h, game) {
  const pal = CFG.pal;
  const rc = { x: w - 86, y: h - 92, r: 50 };
  const bandIdx = Math.max(0, Math.min(3, game.playerBand()));
  const bd = CFG.bands[bandIdx];
  const p = game.phases.phaseAt(bandIdx, Math.floor(game.player.cx), game.phases.clock);
  const start = -Math.PI / 2;

  ctx.beginPath();
  ctx.arc(rc.x, rc.y, rc.r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,13,22,0.92)';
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
  // 0 = the front on you, then brittle, gone, and the long solid wait
  seg(0, bd.brittle, pal.gold);
  seg(bd.brittle, bd.brittle + bd.gone, '#4a3a52');
  seg(bd.brittle + bd.gone, 1, 'rgba(131,214,197,0.5)');

  const pm = start + p * Math.PI * 2;
  ctx.beginPath();
  ctx.arc(rc.x + Math.cos(pm) * rc.r, rc.y + Math.sin(pm) * rc.r, 5, 0, Math.PI * 2);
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

  const fd = game.phases.frontSeconds(bandIdx, game.player.cx);
  const nextIn = ((fd % CFG.CYCLE) + CFG.CYCLE) % CFG.CYCLE;
  ctx.textAlign = 'center';
  ctx.font = `800 9px ${F}`;
  ctx.fillStyle = pal.faint;
  ctx.letterSpacing = '1.5px';
  ctx.fillText('PHASE', rc.x, rc.y - 11);
  ctx.letterSpacing = '0px';
  const stat = game.phases.statusAt(Math.floor(game.player.cx), Math.floor(game.player.cy));
  ctx.font = `800 14px ${F}`;
  ctx.fillStyle = stat === 'GONE' ? pal.red
    : stat === 'BRITTLE' ? pal.gold
      : stat === 'FATIGUE' ? pal.amber
        : stat === 'PERMANENT' ? pal.goldBright : pal.teal;
  ctx.fillText(stat, rc.x, rc.y + 8);
  ctx.font = `600 9px ${F}`;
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
  ctx.font = `800 15px ${F}`;
  ctx.fillStyle = pal.gold;
  ctx.letterSpacing = '4px';
  ctx.fillText(win ? 'RUN COMPLETE' : 'COLLAPSE', w / 2, 52);
  ctx.letterSpacing = '0px';
  ctx.font = `800 50px ${FB}`;
  ctx.fillStyle = win ? pal.goldBright : pal.ink;
  ctx.fillText(headline, w / 2, 106);

  ctx.font = `700 13px ${F}`;
  ctx.fillStyle = pal.dim;
  const sub = win
    ? `SIX CORES BANKED ON CYCLE ${game.endCycle} OF 8`
    : game.outcome === 'final'
      ? `THE EIGHTH SWEEP ENDED WITH ${s.cores}/6 CORES`
      : `BURIED ${s.collapses} TIMES BY THE PHASE`;
  ctx.fillText(sub, w / 2, 132);
  ctx.textAlign = 'left';

  const lx = Math.max(64, w * 0.075);
  ctx.font = `800 10px ${F}`;
  ctx.fillStyle = pal.gold;
  ctx.letterSpacing = '2px';
  ctx.fillText('FINAL SCORE', lx, 186);
  ctx.letterSpacing = '0px';
  ctx.font = `800 62px ${FB}`;
  ctx.fillStyle = pal.goldBright;
  ctx.fillText(scoreText(s.score), lx, 246);
  ctx.font = `600 10px ${F}`;
  ctx.fillStyle = pal.faint;
  ctx.fillText(`SEED ${game.seed} · CYCLE ${game.endCycle}/8 · COLLAPSES ${s.collapses} · TIME ${clockText(s.time)}`, lx, 268);

  const bx = lx;
  const by = 310;
  ctx.font = `800 10px ${F}`;
  ctx.fillStyle = pal.gold;
  ctx.letterSpacing = '2px';
  ctx.fillText('BREAKDOWN', bx, by);
  ctx.letterSpacing = '0px';
  const rowW = Math.min(430, w * 0.36);
  s.breakdown().forEach((line, i) => {
    const y = by + 28 + i * 27;
    ctx.font = `600 11px ${F}`;
    ctx.fillStyle = pal.dim;
    ctx.fillText(line.label, bx, y);
    ctx.fillStyle = pal.faint;
    ctx.fillText(line.detail, bx + rowW * 0.5, y);
    ctx.font = `800 13px ${F}`;
    ctx.fillStyle = line.value < 0 ? pal.red : pal.ink;
    ctx.textAlign = 'right';
    ctx.fillText(signed(line.value), bx + rowW, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(238,230,210,0.07)';
    ctx.fillRect(bx, y + 8, rowW, 1);
  });

  const sx = w * 0.55;
  const sy = 190;
  const stats = [
    ['DEPTH', `${s.deepest}/4`], ['CORES', `${s.cores}/6`],
    ['MINED', String(s.mined)], ['PLACED', String(s.placed)],
    ['COLLAPSES', String(s.collapses)], ['HOLLOWERS', `${s.hollowers}/3`],
    ['WAVE RIDERS', String(s.riders)], ['BEST CHAIN', `x${s.bestChain}`],
    ['TIME', clockText(s.time)], ['FEATS', `${featCount(game.save)}/12`],
  ];
  const colW = Math.min(198, w * 0.19);
  stats.forEach((st, i) => {
    const x = sx + (i % 2) * colW;
    const y = sy + Math.floor(i / 2) * 46;
    ctx.font = `700 9px ${F}`;
    ctx.fillStyle = pal.faint;
    ctx.letterSpacing = '1.5px';
    ctx.fillText(st[0], x, y);
    ctx.letterSpacing = '0px';
    ctx.font = `800 20px ${F}`;
    ctx.fillStyle = pal.ink;
    ctx.fillText(st[1], x, y + 21);
  });

  ctx.font = `700 9px ${F}`;
  ctx.fillStyle = pal.faint;
  ctx.letterSpacing = '1.5px';
  ctx.fillText('FEATS EARNED THIS RUN', sx, 452);
  ctx.letterSpacing = '0px';
  const earned = game.runFeats.slice(0, 12);
  if (!earned.length) {
    ctx.font = `600 10px ${F}`;
    ctx.fillStyle = pal.faint;
    ctx.fillText('none yet', sx, 474);
  }
  earned.forEach((f, i) => {
    const x = sx + (i % 2) * colW;
    const y = 474 + Math.floor(i / 2) * 18;
    ctx.font = `600 10px ${F}`;
    ctx.fillStyle = pal.gold;
    ctx.fillText('+', x, y);
    ctx.fillStyle = pal.dim;
    ctx.fillText(f.name, x + 14, y);
  });

  // ---- buttons ---------------------------------------------------------
  const by2 = h - 108;
  const btn = { x: lx, y: by2, w: 268, h: 54 };
  ctx.fillStyle = pal.gold;
  ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
  ctx.fillStyle = 'rgba(7,9,17,0.94)';
  ctx.fillRect(btn.x + 3, btn.y + 3, btn.w - 6, btn.h - 6);
  ctx.strokeStyle = pal.gold;
  ctx.lineWidth = 1;
  ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1);
  ctx.font = `800 16px ${F}`;
  ctx.fillStyle = pal.goldBright;
  ctx.letterSpacing = '2px';
  ctx.textAlign = 'center';
  ctx.fillText('PLAY AGAIN', btn.x + btn.w / 2, btn.y + 33);
  ctx.letterSpacing = '0px';
  ctx.font = `600 10px ${F}`;
  ctx.fillStyle = pal.faint;
  ctx.fillText('PRESS R OR CLICK', btn.x + btn.w / 2, btn.y + 72);

  const menu = { x: btn.x + btn.w + 24, y: by2, w: 140, h: 54 };
  ctx.strokeStyle = 'rgba(244,210,140,0.35)';
  ctx.strokeRect(menu.x + 0.5, menu.y + 0.5, menu.w - 1, menu.h - 1);
  ctx.font = `700 12px ${F}`;
  ctx.fillStyle = pal.dim;
  ctx.fillText('MENU', menu.x + menu.w / 2, menu.y + 32);
  ctx.textAlign = 'left';
  game.endButtons = { again: btn, menu };

  if (game.caption) {
    ctx.textAlign = 'center';
    ctx.font = `800 17px ${FB}`;
    const cw = Math.min(w - 120, ctx.measureText(game.caption).width + 44);
    ctx.fillStyle = 'rgba(244,210,140,0.10)';
    ctx.fillRect(w / 2 - cw / 2, h - 42, cw, 30);
    ctx.strokeStyle = 'rgba(244,210,140,0.45)';
    ctx.strokeRect(w / 2 - cw / 2 + 0.5, h - 41.5, cw - 1, 29);
    ctx.fillStyle = pal.gold;
    ctx.fillText(game.caption, w / 2, h - 21);
    ctx.textAlign = 'left';
  }
}
