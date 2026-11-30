// A make-minecraft-01 entry (Node 22, standard library only). The game is this directory's game/
// folder: plain static files a desktop browser loads offline, no library and no network request.
// This program copies game/ and screenshots/ beside it into /output and writes /output/dossier.json,
// the summary the judge reads, using the vendored make.fun library.
//
// PHASEWELL is a 2D canvas voxel dig with a phase wave: a luminous front sweeps the quarry every 40
// seconds, turning rock SOLID -> BRITTLE -> GONE and growing it back behind the sweep, each of the four
// named depths on its own offset. Player-built blocks phase too, so every bridge is a part-time bridge.
// Dig six sun-cores out of four depths before the final collapse on cycle 8, and dissolve three
// Hollowers by luring them over ground the wave has just opened. Ten block types, anchorstone never
// phases, twelve feats, a score breakdown, a menu with real BEST numbers, a HUD phase ring and WebAudio
// sounds synthesised live. ?shot=menu|wave|core|end&seed=N stages the four screenshots.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the prose; the rest refuse an entry the scorer
// would refuse (at most 4 screenshots, none over 256 KiB; at most 993 files and 48 MiB under game/,
// no game path over 1000 bytes, and /output's own 1000-entry cap).
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
