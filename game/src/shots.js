// Screenshot presets: ?shot=start|cruise|approach|ring stages the game so a headless
// browser can capture a real render of the flight. These are the same code paths the
// player flies — no staged art, just a chosen moment. Also honoured: ?seed (ignored,
// the world has one fixed seed) so the starter's shots.json shape still works.
import { CONFIG } from './config.js';

export function shotPreset() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot') || null;
}

// Place the plane and campaign for a named shot. Returns the state the game should
// start in: 'menu' or 'flying'.
export function applyShot(shot, plane, campaign) {
  if (!shot) return 'menu';
  if (shot === 'start') return 'menu';

  if (shot === 'cruise') {
    // Mid-route on sortie 1, ring 1 dead ahead over the lagoon.
    plane.x = 120; plane.y = 118; plane.z = 620;
    plane.heading = 0.28; plane.pitch = 0.02; plane.roll = 0.08;
    plane.speed = 56; plane.throttle = 0.72; plane.fuel = 82;
    plane.airborne = true;
    return 'flying';
  }

  if (shot === 'approach') {
    // Final approach to Runway 09, low over the sea, all rings already flown.
    campaign.nextRing = campaign.rings.length;
    campaign.rings.forEach((r) => { r.passed = true; });
    plane.x = 6; plane.y = 34; plane.z = -650;
    plane.heading = 0; plane.pitch = -0.05; plane.roll = 0;
    plane.speed = 46; plane.throttle = 0.45; plane.fuel = 46;
    plane.airborne = true;
    return 'flying';
  }

  if (shot === 'ring') {
    // A heartbeat from threading ring 2 of sortie 1, mountains behind it.
    const ring = campaign.rings[1];
    plane.x = ring.x - ring.nx * 70;
    plane.y = ring.y + 4;
    plane.z = ring.z - ring.nz * 70;
    plane.heading = Math.atan2(ring.nx, ring.nz);
    plane.pitch = 0.03; plane.roll = -0.12;
    plane.speed = 62; plane.throttle = 0.85; plane.fuel = 71;
    plane.airborne = true;
    campaign.nextRing = 1;
    campaign.rings[0].passed = true;
    return 'flying';
  }

  return 'menu';
}

export { CONFIG };
