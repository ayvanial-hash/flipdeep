// Job: boot PHASEWELL and drive its single loop. Sizes the canvas, builds or stages a run, reads input,
// advances play in fixed 1/60 s steps and paints the right layer: menu, world + HUD, or the end screen.
// Routes menu and end-screen clicks.
//
// ?seed=N fixes the quarry. ?shot=menu|wave|core|end|lose&seed=N stages one of the five screenshots at
// 1042x726, paints a few frames so every glow and particle has settled, then sets window.__shotReady
// and window.__shotFacts for the capture tool.

import { STEP } from './config.js';
import { Game, MODE } from './game.js';
import { createInput } from './input.js';
import { Renderer } from './render.js';
import { Audio } from './audio.js';
import { Menu } from './menu.js';
import { drawHud, drawEnd } from './hud.js';
import { TRIALS, trialBests } from './trials.js';
import { stageShot } from './shots.js';

const SHOT_W = 1042;
const SHOT_H = 726;
const SHOT_NAMES = new Set(['menu', 'wave', 'core', 'end', 'lose']);

const params = new URLSearchParams(window.location.search);
const requestedShot = params.get('shot');
const shot = requestedShot && SHOT_NAMES.has(requestedShot) ? requestedShot : null;
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261129;

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const audio = new Audio();
const menu = new Menu();
const input = createInput(canvas);
const bests = trialBests();

let game;
let shotFacts = null;
if (shot) {
  const staged = stageShot(shot, seed);
  game = staged.game;
  shotFacts = staged.facts;
} else {
  game = new Game(seed, { audio });
}

let worldRef = null;

function applySize() {
  const w = Math.max(720, Math.floor(window.innerWidth));
  const h = Math.max(520, Math.floor(window.innerHeight));
  renderer.resize(w, h);
  game.setView(w, h);
}
applySize();

function ensureWorld() {
  if (game.world !== worldRef) {
    renderer.setup(game.world, game.phases);
    worldRef = game.world;
  }
}
ensureWorld();

function startRun(runSeed, trialId = '') {
  game.trialId = trialId;
  game.newRun(runSeed);
  game.begin();
  ensureWorld();
  input.clearPointer();
  input.takeConfirm();
}

function paint(dt) {
  const ctx = renderer.ctx;
  for (const effect of game.drainFx()) {
    renderer.emit(effect.kind, effect.x, effect.y, effect.n, effect.color);
  }

  if (game.overlay === MODE.MENU) {
    menu.draw(ctx, renderer.w, renderer.h, {
      t: game.t,
      save: game.save,
      bests,
      muted: audio.muted,
      seed: game.seed,
    });
    return;
  }
  renderer.paintDirty();
  renderer.draw(game, dt);
  if (game.overlay === MODE.PLAY) drawHud(ctx, renderer.w, renderer.h, game, game.t);
  else drawEnd(ctx, renderer.w, renderer.h, game);
}

// ---- pointer routing --------------------------------------------------

function insideRect(px, py, rect) {
  return !!rect && px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

canvas.addEventListener('pointerdown', () => {
  audio.init();
  const px = input.pointer.x;
  const py = input.pointer.y;

  if (game.overlay === MODE.MENU) {
    const id = menu.hit(px, py, renderer.w, renderer.h);
    if (id === 'start') startRun(game.seed);
    else if (id === 'mute') audio.toggleMute();
    else if (id && id.startsWith('trial:')) {
      const trial = TRIALS[Number(id.slice(6))];
      if (trial) startRun(trial.seed, trial.id);
    }
  } else if (game.overlay === MODE.END) {
    const buttons = game.endButtons || {};
    if (insideRect(px, py, buttons.again)) startRun(game.seed);
    else if (insideRect(px, py, buttons.menu)) {
      game.newRun(game.seed);
      ensureWorld();
    }
  }
  input.takeConfirm();
});

canvas.addEventListener('pointermove', () => {
  if (game.overlay === MODE.MENU) {
    menu.hover = menu.hit(input.pointer.x, input.pointer.y, renderer.w, renderer.h);
  }
});

window.addEventListener('keydown', () => audio.init());
window.addEventListener('resize', () => {
  if (shotFacts) return;
  applySize();
});

// ---- loop --------------------------------------------------------------

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (input.takeMute()) audio.toggleMute();
  const confirm = input.takeConfirm();
  const restart = input.takeRestart();

  if (game.overlay === MODE.MENU && confirm) startRun(game.seed);
  else if (game.overlay === MODE.END && (confirm || restart)) startRun(game.seed);

  if (game.overlay === MODE.PLAY) {
    accumulator += dt;
    const frameInput = input.read();
    let steps = 0;
    while (accumulator >= STEP && steps < 4 && game.overlay === MODE.PLAY) {
      game.update(STEP, frameInput);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps >= 4) accumulator = 0;
    if (game.overlay !== MODE.PLAY) {
      accumulator = 0;
      input.takeConfirm();
    }
  } else {
    accumulator = 0;
    game.t += dt;
  }

  paint(dt);
}

// A staged shot is static: resize to the hand-in size, let the clock advance three frames, then
// publish the readiness flag and the same facts the HUD reads.
if (shotFacts) {
  renderer.resize(SHOT_W, SHOT_H);
  game.setView(SHOT_W, SHOT_H);
  ensureWorld();
  let painted = 0;
  const paintShot = () => {
    paint(1 / 60);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paintShot);
    else {
      window.__shotFacts = shotFacts;
      window.__shotReady = true;
    }
  };
  requestAnimationFrame(paintShot);
} else {
  requestAnimationFrame(frame);
}

window.__game = game;
