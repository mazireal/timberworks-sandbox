# Timberworks — a physics sandbox workshop

[![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mazireal/timberworks-sandbox/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/mazireal/timberworks-sandbox/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

Build bridges, towers, carts and catapults from beams, blocks, wheels, ropes
and powder barrels, then press Run and watch your construction hold — or
collapse. Timberworks is a complete physics sandbox game that runs offline in
a desktop browser from static files, played with keyboard and mouse.

## Play

Serve the `game/` folder with any static HTTP server and open `index.html`:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

## How it plays

- **Build mode** — physics paused. Pick a part from the toolbar, aim with the
  mouse, rotate with the wheel or Q/E, click to place. Snap to the grid with
  G, switch material (wood, stone, steel) with M.
- **Run mode** — physics live. Drive motor wheels with A/D, grab and fling
  parts with the hand tool, detonate barrels, hold Shift for slow motion.
- **Three challenges** — bridge the gorge and drive the crate cart to the
  flag; raise a crate into the beacon ring and hold it there; fling a crate
  into the basket. Each scores stars for delivery, efficiency and style.
- **Free sandbox** — an open yard with ramps and a pit for pure building.

Joints strain and snap under load, barrels explode on hard impacts, and every
construction can be broken, improved and tested again.

## Layout

- `game/` — the playable game (static files, no build step, no network)
- `game/vendor/matter.min.js` — the vendored Matter.js physics engine
- `screenshots/` — renders of the game taken by its maker
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output and writes the dossier with `vendor/makefun-game.ts`

Entered in the make.fun bounty
[Make the best physics sandbox game](https://make.fun/c/best-physics-sandbox-game-20261129-0300).
