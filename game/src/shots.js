// Deterministic staged scenes for screenshots: ?shot=start|play|scan|log&seed=1
// paints a fixed, legible frame and sets window.__shotReady. Each scene is a
// real game state (not a mock-up), staged by moving the ship and pre-filling
// the log, so the screenshots are honest renders of the game itself.

import { SCREEN_CODEX, SCREEN_PLAY, SCREEN_TITLE, planetById } from './world.js';

export function stageShot(name, state) {
  const ember = planetById(state, 'ember');
  const tide = planetById(state, 'tidewater');
  const verdant = planetById(state, 'verdant');
  const frost = planetById(state, 'frostfall');
  const hollow = planetById(state, 'halloway');

  if (name === 'start') {
    state.screen = SCREEN_TITLE;
    // Ship parked just below Ember, nose toward it: the title camera
    // (320, 100) puts Ember left of the panel and the ship under it.
    state.ship.x = 700;
    state.ship.y = 520;
    state.ship.angle = -2.56;
    state.ship.thrusting = true;
    state.time = 4;
    return;
  }

  if (name === 'play') {
    state.screen = SCREEN_PLAY;
    // Ship mid-flight toward Ember, the lava world, with the sun in frame.
    state.ship.x = 950;
    state.ship.y = 560;
    state.ship.vx = -170;
    state.ship.vy = -110;
    state.ship.angle = -2.56;
    state.ship.thrusting = true;
    state.fuel = 78;
    state.hull = 92;
    state.ore = 20;
    state.data = 0;
    state.selectedId = 'ember';
    state.time = 74;
    state.charted = 0;
    state.log = [
      { kind: 'good', text: 'Ore crystal secured — +10 ore (total 20).' },
      { kind: 'info', text: 'Target locked: EMBER, lava world, 430 km ahead.' },
      { kind: 'info', text: 'Fuel pods glow orange. Ore crystals glow gold.' },
    ];
    return;
  }

  if (name === 'scan') {
    state.screen = SCREEN_PLAY;
    // Ship parked in Verdant's scan ring, scan bar at 62%.
    state.ship.x = verdant.x - 150;
    state.ship.y = verdant.y - 60;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = 0.35;
    state.ship.thrusting = false;
    state.fuel = 61;
    state.hull = 84;
    state.ore = 50;
    state.data = 80;
    state.selectedId = 'verdant';
    state.scan = { planetId: 'verdant', progress: 0.62 };
    state.time = 163;
    ember.charted = true;
    tide.charted = true;
    state.charted = 2;
    state.log = [
      { kind: 'find', text: 'Tidewater charted — deep sonar picked up a singing reef.' },
      { kind: 'find', text: 'Ember charted — magma vents venting pure helium-3.' },
      { kind: 'good', text: 'Fuel pod collected — +30 fuel (now 61).' },
      { kind: 'info', text: 'Scanning VERDANT — hold position inside the ring…' },
    ];
    return;
  }

  if (name === 'log') {
    state.screen = SCREEN_CODEX;
    // The codex screen itself: three worlds charted, Verdant open in the
    // detail panel, Frostfall still a question mark. The flight scene stays
    // dimmed behind it, so it reads as an interface you open, not a hint.
    state.ship.x = hollow.x - 190;
    state.ship.y = hollow.y - 110;
    state.ship.vx = 60;
    state.ship.vy = 30;
    state.ship.angle = 0.5;
    state.ship.thrusting = true;
    state.fuel = 44;
    state.hull = 76;
    state.ore = 90;
    state.data = 120;
    state.selectedId = 'verdant';
    state.time = 288;
    ember.charted = true;
    tide.charted = true;
    verdant.charted = true;
    state.charted = 3;
    state.log = [
      { kind: 'find', text: 'Verdant charted — the forest floor is one living organism.' },
      { kind: 'find', text: 'Tidewater charted — deep sonar picked up a singing reef.' },
      { kind: 'find', text: 'Ember charted — magma vents venting pure helium-3.' },
      { kind: 'good', text: 'Ore crystal secured — +10 ore (total 90).' },
      { kind: 'good', text: 'Fuel pod collected — +30 fuel (now 44).' },
    ];
    // Frostfall sits just off-frame right; keep it uncharted so the goal reads.
    void frost;
    return;
  }

  // Unknown shot name: fall back to the title.
  state.screen = SCREEN_TITLE;
}
