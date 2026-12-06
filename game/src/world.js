// The world: ship physics, planets, pickups, asteroids, scanning, the log and
// the win / lose conditions. It knows nothing about drawing or input keys —
// main.js feeds it a thrust vector and actions, render.js paints the state.

import {
  ASTEROID_COUNT, ASTEROID_DAMAGE, FUEL_MAX, FUEL_POD_COUNT, FUEL_POD_VALUE,
  FUEL_START, FUEL_THRUST_PER_SEC, GOAL_SYSTEMS, HULL_MAX, MAX_SPEED,
  ORE_COUNT, ORE_VALUE, PLANETS, SCAN_DATA_VALUE, SCAN_RANGE, SCAN_SECONDS,
  SHIP_RADIUS, SUN, THRUST, DRAG, WORLD_H, WORLD_W,
} from './config.js';
import { createRandom, pick, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CODEX = 'codex';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

export const EVENT_SCAN_DONE = 'scan-done';
export const EVENT_ORE = 'ore';
export const EVENT_FUEL = 'fuel';
export const EVENT_HIT = 'hit';
export const EVENT_WIN = 'win';
export const EVENT_OVER = 'over';

export function createWorld(rng) {
  // Dense starfield: ~900 stars across the map (~175 visible per frame),
  // most small, ~1 in 10 bright, colours from cool white to warm gold with
  // a few pale blue / pink / mint stars so the black never reads as empty.
  const STAR_COLORS = ['#dfeaff', '#dfeaff', '#dfeaff', '#ffd9a0', '#bcd8ff', '#ffc4d6', '#c8ffe0'];
  const stars = [];
  for (let i = 0; i < 900; i++) {
    const bright = rng() < 0.1;
    stars.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      r: bright ? range(rng, 2.0, 3.2) : range(rng, 0.6, 1.8),
      tw: range(rng, 0, Math.PI * 2),
      color: pick(rng, STAR_COLORS),
    });
  }
  // Dust motes: hundreds of faint specks between the stars, the finest
  // texture layer — dim enough to never fight the HUD or the pickups.
  const dust = [];
  for (let i = 0; i < 420; i++) {
    dust.push({
      x: rng() * WORLD_W, y: rng() * WORLD_H,
      r: range(rng, 0.5, 1.4), a: range(rng, 0.18, 0.45),
      tw: range(rng, 0, Math.PI * 2),
    });
  }
  // Nebula clouds: 18, larger and softer than before, six hues, still dim
  // (max alpha 0.13) so planets, pickups and the HUD stay the brightest thing.
  const NEBULA_COLORS = [
    'rgba(90,60,180,0.13)', 'rgba(30,110,160,0.13)', 'rgba(180,70,110,0.11)',
    'rgba(40,140,110,0.11)', 'rgba(140,60,200,0.12)', 'rgba(200,110,60,0.09)',
  ];
  const nebulas = [];
  for (let i = 0; i < 18; i++) {
    nebulas.push({
      x: range(rng, 150, WORLD_W - 150), y: range(rng, 150, WORLD_H - 150),
      r: range(rng, 220, 520),
      color: pick(rng, NEBULA_COLORS),
    });
  }
  // One fixed wash on the map's west edge: the title camera frames this
  // region left of the panel, and the seeded clouds never landed there.
  nebulas.push({ x: 420, y: 700, r: 400, color: 'rgba(90,60,180,0.12)' });
  const ores = [];
  for (let i = 0; i < ORE_COUNT; i++) {
    ores.push(scatterPickup(rng, ores, 'ore'));
  }
  const fuelPods = [];
  for (let i = 0; i < FUEL_POD_COUNT; i++) {
    fuelPods.push(scatterPickup(rng, [...ores, ...fuelPods], 'fuel'));
  }
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    asteroids.push({
      x: range(rng, 120, WORLD_W - 120), y: range(rng, 120, WORLD_H - 120),
      r: range(rng, 12, 26), vx: range(rng, -18, 18), vy: range(rng, -18, 18),
      rot: range(rng, 0, Math.PI * 2), spin: range(rng, -0.4, 0.4),
    });
  }

  const state = {
    screen: SCREEN_TITLE,
    time: 0,
    ship: { x: 1300, y: 1180, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    fuel: FUEL_START,
    hull: HULL_MAX,
    ore: 0,
    data: 0,
    charted: 0,
    planets: PLANETS.map((p) => ({ ...p, charted: false })),
    ores, fuelPods, asteroids, stars, dust, nebulas,
    scan: null, // { planetId, progress } while a scan is running
    selectedId: null, // planet the player clicked as a target
    nav: null, // { x, y } marker where the player clicked empty space
    log: [
      { kind: 'info', text: 'Launched from Drift Station. Chart all 5 systems.' },
      { kind: 'info', text: 'Fuel pods glow orange. Ore crystals glow gold.' },
    ],
    particles: [],
    flash: null, // { text, until } — a big centre-screen announcement
    muted: false,
    bestData: 0,
  };
  return state;
}

function scatterPickup(rng, others, kind) {
  for (let tries = 0; tries < 40; tries++) {
    const x = range(rng, 140, WORLD_W - 140);
    const y = range(rng, 140, WORLD_H - 140);
    if (Math.hypot(x - SUN.x, y - SUN.y) < SUN.r + 120) continue;
    if (PLANETS.some((p) => Math.hypot(x - p.x, y - p.y) < p.r + 90)) continue;
    if (others.some((o) => Math.hypot(x - o.x, y - o.y) < 120)) continue;
    return { x, y, kind, taken: false, phase: range(rng, 0, Math.PI * 2) };
  }
  return { x: 1300, y: 300, kind, taken: false, phase: 0 };
}

export function planetById(state, id) {
  return state.planets.find((p) => p.id === id);
}

export function nearestScannable(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.charted) continue;
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y);
    if (d < SCAN_RANGE && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

function addLog(state, kind, text) {
  state.log.unshift({ kind, text });
  if (state.log.length > 7) state.log.length = 7;
}

function burst(state, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.5 + Math.random() * 0.4, max: 0.9, color, r: 1.5 + Math.random() * 2.5,
    });
  }
}

// One fixed step of the simulation. Returns the events that happened, so the
// caller can play sounds and update the status line.
export function stepWorld(state, dt, thrust, actions) {
  const events = [];
  state.time += dt;

  // --- ship flight: thrust, drag, clamp to the map ---
  const ship = state.ship;
  ship.thrusting = (thrust.x !== 0 || thrust.y !== 0) && state.fuel > 0;
  if (ship.thrusting) {
    ship.vx += thrust.x * THRUST * dt;
    ship.vy += thrust.y * THRUST * dt;
    state.fuel = Math.max(0, state.fuel - FUEL_THRUST_PER_SEC * dt);
    if (Math.hypot(ship.vx, ship.vy) > 0.5) {
      ship.angle = Math.atan2(ship.vy, ship.vx);
    }
    state.particles.push({
      x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16,
      vx: -Math.cos(ship.angle) * 60 + (Math.random() - 0.5) * 30,
      vy: -Math.sin(ship.angle) * 60 + (Math.random() - 0.5) * 30,
      life: 0.35, max: 0.35, color: '#ffb347', r: 2.5,
    });
  }
  const dragK = Math.exp(-DRAG * dt);
  ship.vx *= dragK;
  ship.vy *= dragK;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x = Math.min(WORLD_W - 20, Math.max(20, ship.x + ship.vx * dt));
  ship.y = Math.min(WORLD_H - 20, Math.max(20, ship.y + ship.vy * dt));

  // --- asteroids drift and hurt ---
  for (const a of state.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < 20 || a.x > WORLD_W - 20) a.vx *= -1;
    if (a.y < 20 || a.y > WORLD_H - 20) a.vy *= -1;
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < a.r + SHIP_RADIUS - 2) {
      state.hull = Math.max(0, state.hull - ASTEROID_DAMAGE);
      const push = Math.atan2(ship.y - a.y, ship.x - a.x);
      ship.vx += Math.cos(push) * 260;
      ship.vy += Math.sin(push) * 260;
      a.vx *= -1;
      a.vy *= -1;
      burst(state, ship.x, ship.y, '#ff5a4d', 14);
      addLog(state, 'bad', `Hull hit by an asteroid — ${state.hull} hull left.`);
      events.push(EVENT_HIT);
      if (state.hull <= 0) {
        state.screen = SCREEN_OVER;
        state.flash = { text: 'SHIP DESTROYED', until: state.time + 999 };
        events.push(EVENT_OVER);
        return events;
      }
    }
  }

  // --- pickups: fly through them to collect ---
  for (const o of state.ores) {
    if (o.taken) continue;
    if (Math.hypot(ship.x - o.x, ship.y - o.y) < SHIP_RADIUS + 16) {
      o.taken = true;
      state.ore += ORE_VALUE;
      burst(state, o.x, o.y, '#ffd34d', 10);
      addLog(state, 'good', `Ore crystal secured — +${ORE_VALUE} ore (total ${state.ore}).`);
      events.push(EVENT_ORE);
    }
  }
  for (const f of state.fuelPods) {
    if (f.taken) continue;
    if (Math.hypot(ship.x - f.x, ship.y - f.y) < SHIP_RADIUS + 16) {
      f.taken = true;
      state.fuel = Math.min(FUEL_MAX, state.fuel + FUEL_POD_VALUE);
      burst(state, f.x, f.y, '#ff8a3d', 10);
      addLog(state, 'good', `Fuel pod collected — +${FUEL_POD_VALUE} fuel (now ${Math.round(state.fuel)}).`);
      events.push(EVENT_FUEL);
    }
  }

  // --- scanning: start with E (or a click on the planet), finish after a delay ---
  if (actions.scan) {
    const target = nearestScannable(state);
    if (target && !state.scan) {
      state.scan = { planetId: target.id, progress: 0 };
      state.selectedId = target.id;
    } else if (!target && !state.scan) {
      addLog(state, 'info', 'No uncharted world in scan range — fly closer.');
    }
  }
  if (state.scan) {
    const planet = planetById(state, state.scan.planetId);
    const d = Math.hypot(ship.x - planet.x, ship.y - planet.y);
    if (d > SCAN_RANGE + 30) {
      state.scan = null;
      addLog(state, 'info', 'Scan broken — drifted out of range.');
    } else {
      state.scan.progress += dt / SCAN_SECONDS;
      if (state.scan.progress >= 1) {
        planet.charted = true;
        state.charted += 1;
        state.data += SCAN_DATA_VALUE;
        state.scan = null;
        burst(state, planet.x, planet.y, planet.color, 26);
        addLog(state, 'find', planet.find);
        events.push(EVENT_SCAN_DONE);
        if (state.charted >= GOAL_SYSTEMS) {
          state.screen = SCREEN_WIN;
          state.flash = { text: 'ALL 5 SYSTEMS CHARTED', until: state.time + 999 };
          events.push(EVENT_WIN);
          return events;
        }
        state.flash = { text: `${planet.name} CHARTED  ·  ${state.charted}/5`, until: state.time + 2.2 };
      }
    }
  }

  // --- running dry strands the ship ---
  if (state.fuel <= 0) {
    state.screen = SCREEN_OVER;
    state.flash = { text: 'OUT OF FUEL — ADRIFT', until: state.time + 999 };
    events.push(EVENT_OVER);
    return events;
  }

  // --- particles age out ---
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  return events;
}

// Fresh run, same map: keep the log's opening lines and the best-data record.
export function resetWorld(state) {
  const fresh = createWorld(createRandom(1));
  const best = state.bestData;
  Object.keys(state).forEach((k) => delete state[k]);
  Object.assign(state, fresh);
  state.bestData = best;
  state.screen = SCREEN_PLAY;
}

export { createRandom };
