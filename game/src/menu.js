// Job: PHASEWELL's title screen, drawn in the game canvas. Masthead, the rules in three cards, the four
// named depths, twelve feats with their real checkmarks, four trial cards with BEST numbers computed by
// the boot simulation, the controls, the run record and the start button. Also owns hit-testing.

import { CFG } from './config.js';
import { FEATS, featCount } from './feats.js';
import { scoreText } from './math.js';

const BASE_W = 1042;
const BASE_H = 726;
const F = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const FB = '"Arial Black", Impact, system-ui, sans-serif';

export class Menu {
  constructor() {
    this.hover = '';
    this.regions = [];
    this.t = 0;
  }

  metrics(w, h) {
    const s = Math.min(w / BASE_W, h / BASE_H);
    return { s, ox: (w - BASE_W * s) / 2, oy: (h - BASE_H * s) / 2 };
  }

  toBase(px, py, w, h) {
    const { s, ox, oy } = this.metrics(w, h);
    return { x: (px - ox) / s, y: (py - oy) / s };
  }

  hit(px, py, w, h) {
    const p = this.toBase(px, py, w, h);
    for (const r of this.regions) {
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r.id;
    }
    return '';
  }

  draw(ctx, w, h, data) {
    this.t = data.t || 0;
    const pal = CFG.pal;
    const { s, ox, oy } = this.metrics(w, h);
    ctx.save();
    ctx.setTransform(s, 0, 0, s, ox, oy);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    this.regions = [];

    // opaque dusk backdrop with a far quarry ridge and a slow starfield
    const g = ctx.createLinearGradient(0, 0, 0, BASE_H);
    g.addColorStop(0, '#070a13');
    g.addColorStop(0.58, '#0d1220');
    g.addColorStop(1, '#191a2a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, BASE_W, BASE_H);
    for (let i = 0; i < 62; i++) {
      const x = (i * 181) % BASE_W;
      const y = 18 + ((i * 67) % 300);
      const a = 0.07 + 0.16 * (0.5 + 0.5 * Math.sin(this.t * 0.6 + i));
      ctx.fillStyle = `rgba(244,210,140,${a.toFixed(3)})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    ctx.fillStyle = 'rgba(10,14,24,0.72)';
    ctx.beginPath();
    ctx.moveTo(0, 176);
    for (let x = 0; x <= BASE_W; x += 12) {
      const y = 166 + Math.sin(x * 0.008 + 1.4) * 9 + Math.sin(x * 0.021) * 3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(BASE_W, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // masthead
    ctx.font = `800 72px ${FB}`;
    ctx.fillStyle = pal.ink;
    ctx.fillText('PHASE', 56, 100);
    const phaseW = ctx.measureText('PHASE').width;
    ctx.fillStyle = pal.gold;
    ctx.fillText('WELL', 56 + phaseW + 5, 100);
    ctx.font = `600 14px ${F}`;
    ctx.fillStyle = pal.dim;
    ctx.letterSpacing = '3px';
    ctx.fillText('MINE THE WAVE BEFORE THE WAVE MINES YOU', 58, 126);
    ctx.letterSpacing = '0px';
    ctx.font = `700 12px ${F}`;
    ctx.fillStyle = pal.gold;
    ctx.letterSpacing = '2px';
    ctx.fillText('4 DEPTHS · 10 BLOCKS · 6 CORES · 3 HOLLOWERS · 12 FEATS · 8 CYCLES', 58, 150);
    ctx.letterSpacing = '0px';

    const mute = { x: 878, y: 30, w: 108, h: 26, id: 'mute' };
    this.regions.push(mute);
    this.chip(ctx, mute, data.muted ? 'SOUND OFF' : 'SOUND ON', this.hover === 'mute');
    ctx.font = `600 10px ${F}`;
    ctx.fillStyle = pal.faint;
    ctx.textAlign = 'right';
    ctx.fillText(`SEED ${data.seed}`, 986, 76);
    ctx.textAlign = 'left';

    // the rule in three cards
    const cards = [
      { label: 'GOAL', body: 'ALL 6 SUN-CORES', sub: 'buried across four named depths', tint: pal.gold },
      { label: 'WIN', body: 'CORES 6/6, SCORED', sub: 'banked before cycle 8 ends', tint: pal.teal },
      { label: 'LOSE', body: 'BURIED 3 TIMES', sub: 'or the eighth sweep ends the world', tint: pal.red },
    ];
    cards.forEach((c, i) => {
      const x = 56 + i * 314;
      this.card(ctx, x, 180, 298, 82);
      ctx.font = `800 11px ${F}`;
      ctx.fillStyle = c.tint;
      ctx.letterSpacing = '2px';
      ctx.fillText(c.label, x + 16, 202);
      ctx.letterSpacing = '0px';
      ctx.font = `800 15px ${F}`;
      ctx.fillStyle = pal.ink;
      ctx.fillText(c.body, x + 16, 227);
      ctx.font = `500 11px ${F}`;
      ctx.fillStyle = pal.dim;
      ctx.fillText(c.sub, x + 16, 246);
    });

    // depths
    this.section(ctx, 'DEPTHS', 56, 292, 250);
    const next = data.save.cleared.findIndex((v) => !v);
    const nextDepth = data.save.cleared.every(Boolean) ? -1 : next;
    CFG.bands.forEach((b, i) => {
      const y = 306 + i * 30;
      const state = data.save.cleared[i] ? 'CLEARED' : i === nextDepth ? 'NEXT' : 'UNSEEN';
      ctx.font = `700 12px ${F}`;
      ctx.fillStyle = state === 'NEXT' ? pal.ink : state === 'CLEARED' ? pal.dim : pal.faint;
      ctx.fillText(`${i + 1}. ${b.name.toUpperCase()}`, 56, y + 11);
      ctx.textAlign = 'right';
      ctx.font = `700 9px ${F}`;
      ctx.fillStyle = state === 'CLEARED' ? pal.teal : state === 'NEXT' ? pal.gold : '#5b564d';
      ctx.fillText(state, 306, y + 11);
      ctx.textAlign = 'left';
      ctx.font = `500 9px ${F}`;
      ctx.fillStyle = pal.faint;
      ctx.fillText(b.mood, 56, y + 22);
      ctx.fillStyle = state === 'CLEARED' ? 'rgba(131,214,197,0.4)' : 'rgba(238,230,210,0.10)';
      ctx.fillRect(56, y + 26, 250, 1);
    });

    // feats
    const fc = featCount(data.save);
    this.section(ctx, `FEATS ${fc}/12`, 56, 438, 228);
    const cols = [56, 320];
    FEATS.forEach((f, i) => {
      const x = cols[i % 2];
      const y = 458 + Math.floor(i / 2) * 19;
      const on = !!(data.save.feats && data.save.feats[f.id]);
      ctx.strokeStyle = on ? pal.gold : 'rgba(238,230,210,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y - 9.5, 10, 10);
      if (on) {
        ctx.strokeStyle = pal.gold;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x + 2.5, y - 4.5);
        ctx.lineTo(x + 4.6, y - 1.6);
        ctx.lineTo(x + 8.6, y - 7.3);
        ctx.stroke();
      }
      ctx.font = `600 10px ${F}`;
      ctx.fillStyle = on ? pal.ink : pal.faint;
      ctx.fillText(f.name, x + 18, y);
    });

    // trials, with the real computed best for each
    this.section(ctx, 'TRIALS', 620, 292, 160);
    CFG.trials.forEach((tr, i) => {
      const x = 620 + (i % 2) * 192;
      const y = 306 + Math.floor(i / 2) * 96;
      const id = `trial:${i}`;
      this.regions.push({ x, y, w: 180, h: 86, id });
      const hov = this.hover === id;
      this.card(ctx, x, y, 180, 86, hov);
      ctx.font = `800 11px ${F}`;
      ctx.fillStyle = hov ? pal.gold : pal.ink;
      ctx.letterSpacing = '1px';
      ctx.fillText(tr.name, x + 12, y + 20);
      ctx.letterSpacing = '0px';
      ctx.font = `500 9px ${F}`;
      ctx.fillStyle = pal.dim;
      ctx.fillText(tr.blurb, x + 12, y + 35);
      const best = Math.max(data.bests[tr.id] || 0, data.save.best[tr.id] || 0);
      ctx.font = `800 15px ${F}`;
      ctx.fillStyle = pal.gold;
      ctx.fillText(`BEST ${scoreText(best)}`, x + 12, y + 62);
      ctx.font = `600 8px ${F}`;
      ctx.fillStyle = pal.faint;
      ctx.fillText(`SEED ${tr.seed} · DEPTH ${tr.band + 1}`, x + 12, y + 76);
    });

    // controls
    this.section(ctx, 'HOW TO PLAY', 620, 516, 230);
    ctx.font = `500 11px ${F}`;
    ctx.fillStyle = pal.dim;
    ctx.fillText('A/D walk, SPACE jump, left-click digs, right-click builds.', 620, 538);
    ctx.fillText('The gold front cracks rock, eats it, then grows it back.', 620, 556);
    ctx.fillText('10 block types phase too: anchorstone alone never does.', 620, 574);
    ctx.fillText('6 cores, 8 sweeps. Lure a hollower into its own gone patch.', 620, 592);

    const start = { x: 56, y: 566, w: 354, h: 58, id: 'start' };
    this.regions.push(start);
    this.button(ctx, start, 'BEGIN THE DESCENT', this.hover === 'start');
    ctx.font = `600 10px ${F}`;
    ctx.fillStyle = pal.faint;
    ctx.fillText('PRESS ENTER · WALK WITH A/D · MINE WITH THE MOUSE', 58, 648);

    ctx.font = `600 9px ${F}`;
    ctx.fillStyle = pal.faint;
    ctx.fillText('BLOCKS  loam grit slate timber plank glass emberbrick phaseglass cloudwool anchorstone', 56, 666);
    ctx.textAlign = 'right';
    ctx.fillText(`BEST RUN ${scoreText(data.save.bestScore || 0)} · RUNS ${data.save.runs || 0}`, 986, 666);
    ctx.fillText('MAKE.FUN · MAKE-MINECRAFT-01', 986, 686);
    ctx.fillText('A QUARRY LIT BY ITS OWN COLLAPSE · EVERY SOUND SYNTHESISED LIVE', 986, 648);
    ctx.textAlign = 'left';

    ctx.restore();
  }

  section(ctx, text, x, y, lineW) {
    const pal = CFG.pal;
    ctx.font = `800 11px ${F}`;
    ctx.fillStyle = pal.gold;
    ctx.letterSpacing = '2px';
    ctx.fillText(text, x, y);
    ctx.letterSpacing = '0px';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(244,210,140,0.18)';
    ctx.fillRect(x + tw + 12, y - 4, lineW, 1);
  }

  card(ctx, x, y, w, h, hot = false) {
    ctx.fillStyle = hot ? 'rgba(29,33,49,0.96)' : 'rgba(17,20,31,0.9)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = hot ? 'rgba(244,210,140,0.64)' : 'rgba(244,210,140,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = hot ? 'rgba(244,210,140,0.9)' : 'rgba(244,210,140,0.28)';
    ctx.fillRect(x, y, 3, h);
  }

  chip(ctx, r, text, hot) {
    ctx.fillStyle = hot ? 'rgba(244,210,140,0.16)' : 'rgba(255,255,255,0.03)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = hot ? 'rgba(244,210,140,0.6)' : 'rgba(238,230,210,0.2)';
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    ctx.font = `700 9px ${F}`;
    ctx.fillStyle = hot ? CFG.pal.gold : CFG.pal.dim;
    ctx.textAlign = 'center';
    ctx.fillText(text, r.x + r.w / 2, r.y + 17);
    ctx.textAlign = 'left';
  }

  button(ctx, r, text, hot) {
    ctx.fillStyle = hot ? '#f6d999' : '#efcf8b';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(7,9,17,0.92)';
    ctx.fillRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
    ctx.strokeStyle = 'rgba(244,210,140,0.9)';
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    ctx.font = `800 17px ${F}`;
    ctx.fillStyle = hot ? '#ffe9b6' : '#f4d28c';
    ctx.letterSpacing = '2px';
    ctx.fillText(text, r.x + 22, r.y + 36);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = 'rgba(244,210,140,0.25)';
    ctx.fillRect(r.x + r.w - 52, r.y + 18, 32, 22);
    ctx.font = `700 13px ${F}`;
    ctx.fillStyle = '#f4d28c';
    ctx.textAlign = 'center';
    ctx.fillText('↵', r.x + r.w - 36, r.y + 33);
    ctx.textAlign = 'left';
  }
}
