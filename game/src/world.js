// Pulau Angin: the island chain the game flies over. One job: answer "how high is the
// ground here", "is this the runway", and where the clouds and rings live.
import { CONFIG, SORTIES, RING_RADIUS } from './config.js';
import { fbm, mulberry32 } from './rng.js';

const SEED = 20261126;

// Distance from a point to the main island's centre, with a wobbly coastline.
function islandFalloff(x, z) {
  const wobble = fbm(x * 0.0011, z * 0.0011, SEED + 31) * 260;
  const d = Math.hypot(x, z - 700) - wobble;
  return d;
}

// A second, smaller island far to the west for sortie 2.
function farIslandFalloff(x, z) {
  const d = Math.hypot(x + 1300, z - 1900);
  return d;
}

// Ground height in metres at world (x, z). Negative means open sea.
export function groundHeight(x, z) {
  const r = CONFIG.runway;
  // The runway is a flat table: the island is levelled there.
  if (Math.abs(x - r.x) < r.width / 2 + 26 && z > r.z0 - 26 && z < r.z1 + 26) {
    return 6;
  }
  const hills = fbm(x * 0.0016, z * 0.0016, SEED) * 0.5 + 0.5; // 0..1
  const main = islandFalloff(x, z);
  let h = -8; // sea floor
  if (main < 1500) {
    const coast = Math.max(0, 1 - main / 1500);
    h = -8 + coast * coast * (26 + hills * 150);
  }
  const far = farIslandFalloff(x, z);
  if (far < 700) {
    const coast = Math.max(0, 1 - far / 700);
    h = Math.max(h, -8 + coast * coast * (20 + hills * 90));
  }
  // Two peaks give the skyline its teeth.
  const peak1 = Math.hypot(x - 620, z - 1500);
  if (peak1 < 420) h = Math.max(h, 190 * (1 - peak1 / 420) ** 2 + hills * 30);
  const peak2 = Math.hypot(x + 540, z - 2100);
  if (peak2 < 380) h = Math.max(h, 165 * (1 - peak2 / 380) ** 2 + hills * 30);
  return h;
}

export function isRunway(x, z) {
  const r = CONFIG.runway;
  return Math.abs(x - r.x) <= r.width / 2 && z >= r.z0 && z <= r.z1;
}

export function isWater(x, z) {
  return groundHeight(x, z) < 0;
}

// Terrain colour for a tile, by height and a little noise so the ground reads as fields
// and forest rather than flat paint.
export function terrainColour(x, z, t) {
  const h = groundHeight(x, z);
  const n = fbm(x * 0.008, z * 0.008, SEED + 55);
  const shade = 1 + n * 0.1;
  let r, g, b;
  if (h < -1.5) {
    // Deep sea, darker further from shore.
    const depth = Math.min(1, -h / 14);
    r = 14 + depth * -4; g = 74 - depth * 22; b = 128 - depth * 28;
    const shimmer = Math.sin(x * 0.02 + t * 0.9) * Math.cos(z * 0.017 + t * 0.7);
    const s = 1 + shimmer * 0.06;
    return `rgb(${Math.round(r * s)},${Math.round(g * s)},${Math.round(b * s)})`;
  }
  if (h < 0.6) { r = 22; g = 96; b = 148; } // shallow turquoise
  else if (h < 4) { r = 214; g = 196; b = 138; } // beach sand
  else if (h < 55) { r = 96; g = 148; b = 74; } // grass
  else if (h < 115) { r = 58; g = 116; b = 62; } // forest
  else if (h < 150) { r = 122; g = 110; b = 96; } // rock
  else { r = 232; g = 234; b = 240; } // snow caps
  return `rgb(${Math.round(r * shade)},${Math.round(g * shade)},${Math.round(b * shade)})`;
}

// Clouds: fixed, seeded puffs drifting slowly east.
export const CLOUDS = (() => {
  const rand = mulberry32(777);
  const list = [];
  for (let i = 0; i < 26; i++) {
    list.push({
      x: (rand() - 0.5) * 5200,
      y: 260 + rand() * 170,
      z: (rand() - 0.5) * 5200 + 1200,
      s: 60 + rand() * 130,
      puffs: 3 + Math.floor(rand() * 3),
    });
  }
  return list;
})();

// Rings for a sortie, with their facing direction normalised.
export function sortieRings(sortieIndex) {
  const sortie = SORTIES[sortieIndex];
  return sortie.rings.map((r) => {
    const len = Math.hypot(r.nx, r.nz);
    return { x: r.x, y: r.y, z: r.z, nx: r.nx / len, nz: r.nz / len, radius: RING_RADIUS, passed: false };
  });
}

export function ringDistanceLabel(d) {
  return d >= 1000 ? `${(d / 1000).toFixed(2)} km` : `${Math.round(d)} m`;
}
