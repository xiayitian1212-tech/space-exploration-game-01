// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused, win and game-over screens.
//
// ?seed=N fixes the starfield and asteroid scatter. ?shot=start|play|scan|log
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import {
  SCREEN_CODEX, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN,
  createWorld, nearestScannable, resetWorld, stepWorld,
  EVENT_FUEL, EVENT_HIT, EVENT_ORE, EVENT_OVER, EVENT_SCAN_DONE, EVENT_WIN,
} from './world.js';
import {
  ACTION_CODEX, ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN,
  createInput,
} from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { playSound } from './sound.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

state.bestData = readBest();

function runShot(name) {
  stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) {
  runShot(shot);
} else {
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    acc += elapsed;

    const confirm = input.wasPressed(ACTION_CONFIRM);
    const scanKey = input.wasPressed(ACTION_SCAN);
    const pauseKey = input.wasPressed(ACTION_PAUSE);
    const restartKey = input.wasPressed(ACTION_RESTART);
    const codexKey = input.wasPressed(ACTION_CODEX);
    if (input.wasPressed(ACTION_MUTE)) state.muted = !state.muted;

    // Clicks: on the title / end screens they start the game; in play, a click
    // on a planet targets it, a click on empty space drops a nav marker.
    if (input.mouse.clicked && state.screen === SCREEN_PLAY) {
      handleClick();
    }

    if (state.screen === SCREEN_TITLE) {
      if (confirm) state.screen = SCREEN_PLAY;
    } else if (state.screen === SCREEN_CODEX) {
      // The codex is a reference screen over a frozen flight: any of L,
      // Esc/P or Enter drops back to flying; the world does not advance.
      if (codexKey || pauseKey || confirm) state.screen = SCREEN_PLAY;
      if (restartKey) restart();
    } else if (state.screen === SCREEN_PLAY) {
      if (pauseKey) {
        state.screen = SCREEN_PAUSED;
      } else if (codexKey) {
        state.screen = SCREEN_CODEX;
      } else {
        let firstStep = true;
        while (acc >= STEP) {
          const events = stepWorld(state, STEP, input.thrustDirection(), { scan: scanKey && firstStep });
          firstStep = false;
          handleEvents(events);
          acc -= STEP;
          if (state.screen !== SCREEN_PLAY) break;
        }
        if (state.screen === SCREEN_PLAY && state.data > state.bestData) {
          state.bestData = state.data;
          saveBest(state.bestData);
        }
      }
    } else if (state.screen === SCREEN_PAUSED) {
      if (pauseKey || confirm) state.screen = SCREEN_PLAY;
      if (restartKey) restart();
    } else if (state.screen === SCREEN_WIN || state.screen === SCREEN_OVER) {
      if (restartKey || confirm) restart();
    }

    input.drain();
    renderer.draw(state);
    updateStatus();
    requestAnimationFrame(frame);
  }

  function handleEvents(events) {
    for (const e of events) {
      if (e === EVENT_ORE) playSound('ore', state.muted);
      else if (e === EVENT_FUEL) playSound('fuel', state.muted);
      else if (e === EVENT_SCAN_DONE) playSound('scan', state.muted);
      else if (e === EVENT_HIT) playSound('hit', state.muted);
      else if (e === EVENT_WIN) playSound('win', state.muted);
      else if (e === EVENT_OVER) playSound('over', state.muted);
    }
  }

  function handleClick() {
    // Convert the click from screen pixels to world coordinates.
    const camX = Math.min(2600 - 1280, Math.max(0, state.ship.x - 640));
    const camY = Math.min(1800 - 720, Math.max(0, state.ship.y - 360));
    const wx = input.mouse.clickX + camX;
    const wy = input.mouse.clickY + camY;
    let hit = null;
    for (const p of state.planets) {
      if (Math.hypot(wx - p.x, wy - p.y) < p.r + 24) {
        hit = p;
        break;
      }
    }
    if (hit) {
      state.selectedId = hit.id;
      state.nav = null;
      if (!hit.charted && Math.hypot(state.ship.x - hit.x, state.ship.y - hit.y) < 190) {
        state.scan = { planetId: hit.id, progress: 0 };
      }
    } else {
      state.selectedId = null;
      state.nav = { x: wx, y: wy };
    }
  }

  function restart() {
    resetWorld(state);
    state.bestData = readBest();
  }

  function updateStatus() {
    const target = nearestScannable(state);
    status.textContent = state.screen === SCREEN_PLAY
      ? `Fuel ${Math.ceil(state.fuel)}, ore ${state.ore}, data ${state.data}, ${state.charted} of 5 systems charted.`
        + (target ? ` ${target.name} in scan range — press E.` : '')
      : state.screen === SCREEN_WIN
        ? 'Mission complete: all 5 systems charted.'
        : state.screen === SCREEN_OVER
          ? 'Mission lost.'
          : 'Starlight Drift. Press Enter to launch.';
  }

  requestAnimationFrame(frame);
}
