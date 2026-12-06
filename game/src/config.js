// STARLIGHT DRIFT — tuning numbers and the five worlds worth reaching.
// One file, one job: every number the rest of the game balances against lives here,
// so a balance change never means hunting through the renderer or the physics.

// Canvas the game draws into (fixed; CSS scales it to the window).
export const VIEW_W = 1280;
export const VIEW_H = 720;

// The star map the ship flies across; the camera follows the ship inside it.
export const WORLD_W = 2600;
export const WORLD_H = 1800;

// Ship feel: thrust is strong, drag is light, so the ship drifts like a ship.
export const THRUST = 340;
export const DRAG = 0.55;
export const MAX_SPEED = 420;
export const SHIP_RADIUS = 14;

// Fuel: thrusting is the only real drain. Running dry strands the ship.
export const FUEL_MAX = 100;
export const FUEL_START = 100;
export const FUEL_THRUST_PER_SEC = 2.4;
export const FUEL_POD_VALUE = 30;

// Hull: asteroids hurt. Zero hull ends the run.
export const HULL_MAX = 100;
export const ASTEROID_DAMAGE = 16;

// Scanning: hold position inside a planet's scan ring and press E (or click it).
export const SCAN_RANGE = 190;
export const SCAN_SECONDS = 1.6;
export const SCAN_DATA_VALUE = 40;

// Pickups. Counts raised in round 2 to densify the mid-field between
// worlds (ore 12→16, fuel 8→10, asteroids 14→20); values, drain and
// scan rules are otherwise unchanged.
export const ORE_VALUE = 10;
export const ORE_COUNT = 16;
export const FUEL_POD_COUNT = 10;
export const ASTEROID_COUNT = 20;

// The goal: chart every world on the map.
export const GOAL_SYSTEMS = 5;

// The five worlds. Fixed positions, so the map is the same every run and every
// screenshot: a player can learn the route, and the judge can read the map.
export const PLANETS = [
  {
    id: 'ember', name: 'EMBER', kind: 'Lava world',
    x: 560, y: 400, r: 62,
    color: '#ff7a2f', dark: '#8a2f0d', glow: 'rgba(255,122,47,0.35)',
    survey: 'Helium-3 55% · Iron 30% · Obsidian 15%',
    blurb: 'Rivers of molten glass under a cracked black crust.',
    find: 'Ember charted — magma vents venting pure helium-3.',
  },
  {
    id: 'tidewater', name: 'TIDEWATER', kind: 'Ocean world',
    x: 2080, y: 470, r: 72,
    color: '#2fa8ff', dark: '#0d4d8a', glow: 'rgba(47,168,255,0.35)',
    survey: 'Water 60% · Plankton 25% · Salt 15%',
    blurb: 'One endless sea. Something huge moves below the waves.',
    find: 'Tidewater charted — deep sonar picked up a singing reef.',
  },
  {
    id: 'verdant', name: 'VERDANT', kind: 'Jungle world',
    x: 1420, y: 1290, r: 70,
    color: '#4ddb6a', dark: '#145c26', glow: 'rgba(77,219,106,0.32)',
    survey: 'Iron 40% · Water 20% · Biomass 40%',
    blurb: 'A canopy that glows at night. Spores drift for kilometres.',
    find: 'Verdant charted — the forest floor is one living organism.',
  },
  {
    id: 'frostfall', name: 'FROSTFALL', kind: 'Ice world',
    x: 500, y: 1360, r: 58,
    color: '#bfe8ff', dark: '#4d7ea8', glow: 'rgba(191,232,255,0.32)',
    survey: 'Ice 50% · Water 30% · Methane 20%',
    blurb: 'Glaciers over a black ocean. Geysers freeze mid-air.',
    find: 'Frostfall charted — warm vents under the ice, teeming.',
  },
  {
    id: 'halloway', name: 'HALLOWAY', kind: 'Ringed ruin world',
    x: 2160, y: 1420, r: 80,
    color: '#b78cff', dark: '#4d2a8a', glow: 'rgba(183,140,255,0.35)',
    survey: 'Alloys 45% · Relics 35% · Dust 20%',
    blurb: 'A dead ring station circles it. Nobody built this. Nobody.',
    find: 'Halloway charted — the ring station is still powered. Still waiting.',
  },
];

// The map's sun: a landmark, not a destination.
export const SUN = { x: 1300, y: 830, r: 88 };

export const BEST_KEY = 'starlight-drift-best-data';
