// Sky Courier — Pulau Angin: tuning constants for the flight model, world and missions.
// One job: every number the rest of the game agrees on lives here.
export const CONFIG = {
  // World: metres. The main island sits near the origin; the sea runs to the horizon.
  tileSize: 50,
  viewTiles: 26, // tiles drawn each way from the plane
  seaLevel: 0,
  maxAltitude: 900,

  // Flight model.
  minSpeed: 18, // m/s, below this the Kite-9 sinks
  maxSpeed: 78, // m/s at full throttle
  stallSpeed: 27,
  maxPitch: 0.38, // radians, nose up/down
  maxRoll: 1.05, // radians of bank
  gravity: 9.81,
  fuelCapacity: 100,
  fuelDrainIdle: 0.12, // per second
  fuelDrainFull: 0.42, // per second at full throttle

  // Runway: a flat strip on the main island, heading north (+z).
  runway: { x: 0, z0: -420, z1: 420, width: 34, heading: 0 },

  // Scoring.
  ringPoints: 100,
  landingPoints: 200,
  fuelBonusPerUnit: 2,

  // Look.
  fov: 62, // degrees, vertical
  cameraDistance: 15, // metres behind the plane
  cameraHeight: 4.2, // metres above the plane
  planeDrawScale: 1,
};

// The three sorties of the campaign. Rings are {x, y, z} centres; the ring faces
// the direction the pilot should be flying when they pass through it (nx, nz).
export const SORTIES = [
  {
    name: 'SORTIE 1 — RING RUN',
    brief: 'Fly the mail route: thread all five golden rings, then bring her home to Runway 09.',
    rings: [
      { x: 260, y: 110, z: 850, nx: 0.3, nz: 0.95 },
      { x: -480, y: 150, z: 1500, nx: -0.55, nz: 0.84 },
      { x: 120, y: 120, z: 2250, nx: 0.35, nz: 0.94 },
      { x: 820, y: 170, z: 1750, nx: 0.9, nz: -0.44 },
      { x: 420, y: 100, z: 900, nx: 0.35, nz: -0.94 },
    ],
  },
  {
    name: 'SORTIE 2 — ISLAND HOP',
    brief: 'The far islands need their post. Four rings over open water, then land — mind the fuel.',
    rings: [
      { x: -900, y: 130, z: 700, nx: -0.95, nz: 0.3 },
      { x: -1500, y: 160, z: 1700, nx: -0.6, nz: 0.8 },
      { x: -700, y: 140, z: 2600, nx: 0.5, nz: 0.87 },
      { x: 900, y: 120, z: 2300, nx: 0.95, nz: -0.3 },
    ],
  },
  {
    name: 'SORTIE 3 — STORM COURIER',
    brief: 'Last run before the squall line. Six rings, low and fast, with a crosswind all the way.',
    wind: { x: 6, z: -3 },
    rings: [
      { x: 500, y: 90, z: 600, nx: 0.6, nz: 0.8 },
      { x: 1100, y: 130, z: 1300, nx: 0.7, nz: 0.7 },
      { x: 300, y: 160, z: 2100, nx: -0.3, nz: 0.95 },
      { x: -800, y: 110, z: 1900, nx: -0.9, nz: 0.45 },
      { x: -1100, y: 150, z: 900, nx: -0.8, nz: -0.6 },
      { x: -200, y: 90, z: 500, nx: -0.2, nz: -0.98 },
    ],
  },
];

export const RING_RADIUS = 20;
