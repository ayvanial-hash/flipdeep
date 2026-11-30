// A make-minecraft-01 entry (Node 22, standard library only). Everything the browser runs lives in the
// neighbouring game/ directory as plain static files: one HTML page, ES modules, no library, no network
// request. This program copies game/ and screenshots/ next to itself inside /output and writes
// /output/dossier.json, the summary the judge reads, through the vendored make.fun library.
//
// PHASEWELL is a 2D canvas voxel dig with a pulse. Every 40 seconds a luminous phase wave sweeps each of
// the five named depths, turning rock SOLID -> BRITTLE -> GONE and growing it back behind the front; the
// final depth, The Mirror Seam, runs the same wave upward from the bedrock instead. Player-built blocks
// phase too, so every bridge is only a part-time bridge, and a Hollower only dissolves when the wave
// opens the ground under it. Dig six sun-cores across five depths before the final collapse on cycle 8.
// Twelve block types (prism bends the front, beacon pings the nearest core, a rune holds its tile solid
// one extra beat), fifteen feats, a live phase ring, a score breakdown, real trial BEST numbers computed
// by a boot simulation, and WebAudio sounds synthesised live.
//
// ?shot=menu|wave|core|end|lose&seed=N stages the five screenshots.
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

// The scorer's limits passed in explicitly, so a hand-in the scorer would refuse fails here first:
// only text_max_bytes shapes the prose; the rest bound screenshots, game file count and path length.
// This entry hands in five renders (menu, wave, core, win end, lose), each under 256 KiB.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 5, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
