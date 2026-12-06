# starlight-drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/xiayitian1212-tech/space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/xiayitian1212-tech/space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

STARLIGHT DRIFT is a complete 2D space exploration game for the browser: pilot a lone survey ship across the Solara star map, chart all five worlds — the lava world Ember, the ocean world Tidewater, the jungle world Verdant, the ice world Frostfall and the ringed ruin world Halloway — and write every discovery into the ship's log.

It is original, built from scratch in vanilla JavaScript on a 2D canvas — no libraries, no downloaded assets, all art drawn in code and all sound synthesised live with WebAudio. Thrust with WASD or the arrow keys and feel the drift, scan planets with E (or click one to target it), collect ore crystals and fuel pods, dodge the asteroid field, and watch the fuel gauge: running dry between the stars ends the run. Every scan changes the next move — a charted world pays out data, and the route to the last uncharted world is always a decision about fuel.

## Run it

```sh
node serve.ts, then open http://localhost:8080
```

No build step, no network: `game/index.html` opens in desktop Chrome and plays offline.

## How it plays

- **Fly** — WASD / arrow keys thrust, the ship drifts with real momentum; click empty space to drop a nav marker, click a planet to target it.
- **Scan** — fly inside a world's dashed scan ring and press E; hold position while the scan ring fills, and the discovery lands in the log with +40 data. While scanning, the HUD switches to SCAN MODE and a readout shows the world's survey (e.g. Verdant: iron 40%, water 20%).
- **Codex** — press L any time to open the ship's codex: every discovered world on the left with its one-line find, and the selected world big on the right — planet art, blurb, discovery and survey. L, Esc or Enter closes it and the flight resumes where it froze.
- **Collect** — gold ore crystals (+10 ore) and orange fuel pods (+30 fuel) are scattered across the map; asteroids cost 16 hull on impact.
- **Win / lose** — chart all 5 systems to complete the mission; run out of fuel or hull and the mission is lost. Press R to launch again. Best data is saved on the machine.
- **Read the map** — the HUD always shows fuel, hull, ore, data, systems charted and time; the right-hand Discovery Log keeps every find; the minimap shows all five worlds and your ship; L opens the full codex.

## Screenshots

Four deterministic scenes, staged by `game/src/shots.js` and taken with headless Chromium (`?shot=start|play|scan|log&seed=1`): the title over the star map with Ember and the ship beside the panel, a flight between Ember and Tidewater, a scan in progress at Verdant (SCAN MODE strip + survey readout), and the ship's codex open on three charted worlds with Verdant in the detail panel. The same seed always produces the same frame.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
