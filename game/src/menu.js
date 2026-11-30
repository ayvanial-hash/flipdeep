// Job: PHASEWELL's title screen, painted into the game canvas. Masthead and content row, the rule in
// three cards, the five named depths (the Mirror Seam as its own highlighted intro card), fifteen feats
// with real checkboxes, the four trial cards with BEST numbers from the boot simulation, the controls,
// the run record and the start button. Also owns hit-testing for every clickable region.

import { CFG } from './config.js';
import { FEATS, featCount } from './feats.js';
import { scoreText } from './math.js';

const BASE_W = 1042;
const BASE_H = 726;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
const HEAVY = '"Arial Black", Impact, system-ui, sans-serif';

export class Menu {
  constructor() {
    this.hover = '';
    this.regions = [];
    this.t = 0;
  }

  metrics(w, h) {
    const scale = Math.min(w / BASE_W, h / BASE_H);
    return { scale, ox: (w - BASE_W * scale) / 2, oy: (h - BASE_H * scale) / 2 };
  }

  toBase(px, py, w, h) {
    const { scale, ox, oy } = this.metrics(w, h);
    return { x: (px - ox) / scale, y: (py - oy) / scale };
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
    const { scale, ox, oy } = this.metrics(w, h);
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    this.regions = [];

    // Opaque dusk backdrop with a far ridge and a slow starfield.
    const sky = ctx.createLinearGradient(0, 0, 0, BASE_H);
    sky.addColorStop(0, '#070a13');
    sky.addColorStop(0.58, '#0d1220');
    sky.addColorStop(1, '#191a2a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    for (let i = 0; i < 62; i++) {
      const x = (i * 181) % BASE_W;
      const y = 18 + ((i * 67) % 300);
      const alpha = 0.07 + 0.16 * (0.5 + 0.5 * Math.sin(this.t * 0.6 + i));
      ctx.fillStyle = `rgba(244,210,140,${alpha.toFixed(3)})`;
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

    // Masthead and the content row the game actually ships.
    ctx.font = `800 72px ${HEAVY}`;
    ctx.fillStyle = pal.ink;
    ctx.fillText('PHASE', 56, 100);
    const phaseW = ctx.measureText('PHASE').width;
    ctx.fillStyle = pal.gold;
    ctx.fillText('WELL', 56 + phaseW + 5, 100);
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = pal.dim;
    ctx.letterSpacing = '3px';
    ctx.fillText('MINE THE WAVE BEFORE THE WAVE MINES YOU', 58, 126);
    ctx.letterSpacing = '0px';
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = pal.gold;
    ctx.letterSpacing = '2px';
    ctx.fillText('5 DEPTHS · 12 BLOCKS · 6 CORES · 3 HOLLOWERS · 15 FEATS · 8 CYCLES', 58, 150);
    ctx.letterSpacing = '0px';

    const mute = { x: 878, y: 30, w: 108, h: 26, id: 'mute' };
    this.regions.push(mute);
    this.chip(ctx, mute, data.muted ? 'SOUND OFF' : 'SOUND ON', this.hover === 'mute');
    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = pal.faint;
    ctx.textAlign = 'right';
    ctx.fillText(`SEED ${data.seed}`, 986, 76);
    ctx.textAlign = 'left';

    // The rule in three cards.
    const cards = [
      { label: 'GOAL', body: 'ALL 6 SUN-CORES', sub: 'buried across five named depths', tint: pal.gold },
      { label: 'WIN', body: 'CORES 6/6, SCORED', sub: 'banked before cycle 8 ends', tint: pal.teal },
      { label: 'LOSE', body: 'BURIED 3 TIMES', sub: 'or the eighth sweep ends the world', tint: pal.red },
    ];
    cards.forEach((card, i) => {
      const x = 56 + i * 314;
      this.card(ctx, x, 180, 298, 82);
      ctx.font = `800 11px ${FONT}`;
      ctx.fillStyle = card.tint;
      ctx.letterSpacing = '2px';
      ctx.fillText(card.label, x + 16, 202);
      ctx.letterSpacing = '0px';
      ctx.font = `800 15px ${FONT}`;
      ctx.fillStyle = pal.ink;
      ctx.fillText(card.body, x + 16, 227);
      ctx.font = `500 11px ${FONT}`;
      ctx.fillStyle = pal.dim;
      ctx.fillText(card.sub, x + 16, 246);
    });

    // Depths: four horizontal seams, then the Mirror Seam as a highlighted intro card.
    this.section(ctx, 'DEPTHS', 56, 292, 250);
    const nextRow = data.save.cleared.findIndex((v) => !v);
    const nextDepth = data.save.cleared.every(Boolean) ? -1 : nextRow;
    CFG.bands.forEach((band, i) => {
      if (i === 4) return;
      const y = 306 + i * 26;
      const state = data.save.cleared[i] ? 'CLEARED' : i === nextDepth ? 'NEXT' : 'UNSEEN';
      ctx.font = `700 12px ${FONT}`;
      ctx.fillStyle = state === 'NEXT' ? pal.ink : state === 'CLEARED' ? pal.dim : pal.faint;
      ctx.fillText(`${i + 1}. ${band.name.toUpperCase()}`, 56, y + 10);
      ctx.textAlign = 'right';
      ctx.font = `700 9px ${FONT}`;
      ctx.fillStyle = state === 'CLEARED' ? pal.teal : state === 'NEXT' ? pal.gold : '#5b564d';
      ctx.fillText(state, 306, y + 10);
      ctx.textAlign = 'left';
      ctx.font = `500 9px ${FONT}`;
      ctx.fillStyle = pal.faint;
      ctx.fillText(band.mood, 56, y + 20);
      ctx.fillStyle = state === 'CLEARED' ? 'rgba(131,214,197,0.4)' : 'rgba(238,230,210,0.10)';
      ctx.fillRect(56, y + 23, 250, 1);
    });

    const mirror = CFG.bands[4];
    const mirrorState = data.save.cleared[4] ? 'CLEARED' : nextDepth === 4 ? 'NEXT' : 'UNSEEN';
    this.card(ctx, 56, 412, 250, 44, nextDepth === 4);
    ctx.fillStyle = pal.violet;
    ctx.fillRect(56, 412, 3, 44);
    ctx.font = `800 11px ${FONT}`;
    ctx.fillStyle = pal.violet;
    ctx.letterSpacing = '1px';
    ctx.fillText('5. THE MIRROR SEAM', 70, 427);
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'right';
    ctx.font = `700 8px ${FONT}`;
    ctx.fillStyle = mirrorState === 'CLEARED' ? pal.teal : mirrorState === 'NEXT' ? pal.gold : '#5b564d';
    ctx.fillText(mirrorState, 296, 427);
    ctx.textAlign = 'left';
    ctx.font = `500 9px ${FONT}`;
    ctx.fillStyle = pal.dim;
    ctx.fillText('THE WAVE CLIMBS FROM BELOW · TWO CORES', 70, 443);
    void mirror;

    // Feats: three columns of five, every one with a real checkbox.
    const count = featCount(data.save);
    this.section(ctx, `FEATS ${count}/${FEATS.length}`, 56, 472, 540);
    const cols = [56, 244, 432];
    FEATS.forEach((feat, i) => {
      const x = cols[i % 3];
      const y = 490 + Math.floor(i / 3) * 18;
      const on = !!(data.save.feats && data.save.feats[feat.id]);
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
      ctx.font = `600 10px ${FONT}`;
      ctx.fillStyle = on ? pal.ink : pal.faint;
      ctx.fillText(feat.name, x + 18, y);
    });

    // Trials with the real computed BEST for each seed.
    this.section(ctx, 'TRIALS', 620, 292, 160);
    CFG.trials.forEach((trial, i) => {
      const x = 620 + (i % 2) * 192;
      const y = 306 + Math.floor(i / 2) * 96;
      const id = `trial:${i}`;
      this.regions.push({ x, y, w: 180, h: 86, id });
      const hovered = this.hover === id;
      this.card(ctx, x, y, 180, 86, hovered);
      ctx.font = `800 11px ${FONT}`;
      ctx.fillStyle = hovered ? pal.gold : pal.ink;
      ctx.letterSpacing = '1px';
      ctx.fillText(trial.name, x + 12, y + 20);
      ctx.letterSpacing = '0px';
      ctx.font = `500 9px ${FONT}`;
      ctx.fillStyle = pal.dim;
      ctx.fillText(trial.blurb, x + 12, y + 35);
      const best = Math.max(data.bests[trial.id] || 0, data.save.best[trial.id] || 0);
      ctx.font = `800 15px ${FONT}`;
      ctx.fillStyle = pal.gold;
      ctx.fillText(`BEST ${scoreText(best)}`, x + 12, y + 62);
      ctx.font = `600 8px ${FONT}`;
      ctx.fillStyle = pal.faint;
      ctx.fillText(`SEED ${trial.seed} · DEPTH ${trial.band + 1}`, x + 12, y + 76);
    });

    // Controls.
    this.section(ctx, 'HOW TO PLAY', 620, 516, 230);
    ctx.font = `500 11px ${FONT}`;
    ctx.fillStyle = pal.dim;
    ctx.fillText('A/D walk, SPACE jump, left-click digs, right-click builds.', 620, 538);
    ctx.fillText('The gold front cracks rock, eats it, then grows it back.', 620, 556);
    ctx.fillText('12 block types phase too; anchorstone alone never does.', 620, 574);
    ctx.fillText('Keys 1-0, - and = pick. Beacon pings the nearest core.', 620, 592);
    ctx.fillText('Mirror Seam: the final wave climbs from the bedrock.', 620, 610);

    const start = { x: 56, y: 580, w: 354, h: 50, id: 'start' };
    this.regions.push(start);
    this.button(ctx, start, 'BEGIN THE DESCENT', this.hover === 'start');
    ctx.font = `600 10px ${FONT}`;
    ctx.fillStyle = pal.faint;
    ctx.fillText('PRESS ENTER · WALK WITH A/D · MINE WITH THE MOUSE', 58, 654);

    ctx.font = `600 9px ${FONT}`;
    ctx.fillStyle = pal.faint;
    ctx.fillText('BLOCKS  loam grit slate timber plank rune emberbrick phaseglass cloudwool anchorstone prism beacon', 56, 672);
    ctx.textAlign = 'right';
    ctx.fillText(`BEST RUN ${scoreText(data.save.bestScore || 0)} · RUNS ${data.save.runs || 0}`, 986, 672);
    ctx.fillText('A QUARRY LIT BY ITS OWN COLLAPSE · EVERY SOUND SYNTHESISED LIVE', 986, 654);
    ctx.fillText('MAKE.FUN · MAKE-MINECRAFT-01', 986, 692);
    ctx.textAlign = 'left';

    ctx.restore();
  }

  section(ctx, text, x, y, lineW) {
    const pal = CFG.pal;
    ctx.font = `800 11px ${FONT}`;
    ctx.fillStyle = pal.gold;
    ctx.letterSpacing = '2px';
    ctx.fillText(text, x, y);
    ctx.letterSpacing = '0px';
    const width = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(244,210,140,0.18)';
    ctx.fillRect(x + width + 12, y - 4, lineW, 1);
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
    ctx.font = `700 9px ${FONT}`;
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
    ctx.font = `800 17px ${FONT}`;
    ctx.fillStyle = hot ? '#ffe9b6' : '#f4d28c';
    ctx.letterSpacing = '2px';
    ctx.fillText(text, r.x + 22, r.y + 33);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = 'rgba(244,210,140,0.25)';
    ctx.fillRect(r.x + r.w - 52, r.y + 15, 32, 22);
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = '#f4d28c';
    ctx.textAlign = 'center';
    ctx.fillText('↵', r.x + r.w - 36, r.y + 30);
    ctx.textAlign = 'left';
  }
}
