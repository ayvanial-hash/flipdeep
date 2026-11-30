# PHASEWELL

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/ayvanial-hash/flipdeep/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/ayvanial-hash/flipdeep/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

PHASEWELL is a voxel dig where the quarry has a pulse. Every 40 seconds a luminous phase wave crosses
each of five named depths, turning rock solid, brittle, then gone before growing it back behind the
front. In the final depth, The Mirror Seam, the sweep climbs upward from the bedrock instead of running
across. Dig six sun-cores out of the depths before the final collapse on cycle 8.

Player-built blocks phase too, so every bridge is only a part-time bridge, and the only way to dissolve
a Hollower is to lure it over ground the wave has just opened. Twelve block types include anchorstone
that never phases, a prism that bends the front, a beacon that pings the nearest core, and a rune that
holds its own tile solid one extra beat. Fifteen feats, a live phase ring, real trial BEST numbers and
sounds synthesised live in WebAudio.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Move with A/D, jump with Space, left-click to
mine, right-click to place, digits 1-0 plus `-` and `=` to pick a block, M to mute.

## Screenshots

`shots.json` lists all five staged scenes. The same seed stages each one:

```text
?shot=menu&seed=20261129   title, depths, blocks, feats, trial BEST
?shot=wave&seed=20261129   two-tone wavefront cutting a player bridge
?shot=core&seed=20261129   sun-core taken in the front, chain bonus
?shot=end&seed=20261129    six-core win summary and score breakdown
?shot=lose&seed=20261129   death overlay, burial penalty and final stats
```

Each capture is about 1042x726, under 256 KiB, and sets `window.__shotReady` plus `window.__shotFacts`.

## Hand in

```sh
rm -rf out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
