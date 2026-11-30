# PHASEWELL

[![make.fun · make-minecraft-01](https://make.fun/badge/make-minecraft-01.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![rank](https://make.fun/badge/make-minecraft-01/ayvanial-hash/flipdeep/rank.svg)](https://make.fun/bounty/make-minecraft-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)
[![reward](https://make.fun/badge/make-minecraft-01/ayvanial-hash/flipdeep/reward.svg)](https://make.fun/bounty/make-minecraft-01?utm_source=github&utm_medium=readme&utm_campaign=make-minecraft-01)

PHASEWELL is a voxel dig where the quarry has a pulse: every 40 seconds a luminous phase wave sweeps each of the four named depths, turning rock solid, brittle, then gone before regrowing it behind the front. Dig six sun-cores out of the depths before the final collapse on cycle 8. Player-built blocks phase too, so a bridge is only a part-time bridge, and the only way to dissolve a Hollower is to lure it over ground the wave has just opened. Ten block types, anchorstone that never phases, twelve feats and a live phase ring.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. Movement is A/D, jump is Space, left-click mines, right-click places, digits pick a block, M mutes.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
