// The Kite-9 courier plane: arcade flight model. One job: turn control inputs into a
// position, a heading, a speed and a fuel level, and say when the flight ends.
import { CONFIG } from './config.js';
import { groundHeight, isRunway } from './world.js';

export function createPlane() {
  return {
    x: 0, y: 8, z: -300, // parked on the runway, nose north
    heading: 0, pitch: 0, roll: 0,
    speed: 0, throttle: 0,
    fuel: CONFIG.fuelCapacity,
    verticalSpeed: 0,
    airborne: false,
    crashed: false, landed: false, crashReason: '',
    windX: 0, windZ: 0,
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// inputs: { pitch: -1..1 (nose up positive), roll: -1..1 (right positive),
//           throttleDelta: -1..1, brake: bool }
// Returns an event string when something notable happens: 'takeoff', 'crash', 'landed'.
export function updatePlane(plane, inputs, dt) {
  if (plane.crashed || plane.landed) return null;

  // Throttle.
  plane.throttle = clamp(plane.throttle + inputs.throttleDelta * dt * 0.6, 0, 1);
  if (inputs.brake) plane.throttle = Math.max(0, plane.throttle - dt * 0.8);

  // Fuel: empty tanks mean a glider.
  const drain = CONFIG.fuelDrainIdle + plane.throttle * (CONFIG.fuelDrainFull - CONFIG.fuelDrainIdle);
  plane.fuel = Math.max(0, plane.fuel - drain * dt);
  const effectiveThrottle = plane.fuel <= 0 ? 0 : plane.throttle;

  // Speed chases the throttle, with drag.
  const targetSpeed = CONFIG.minSpeed + effectiveThrottle * (CONFIG.maxSpeed - CONFIG.minSpeed);
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.55);

  // Attitude follows the stick, smoothed so the plane feels heavy, not twitchy.
  const targetPitch = inputs.pitch * CONFIG.maxPitch;
  const targetRoll = inputs.roll * CONFIG.maxRoll;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 3.2);
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 4.0);

  // A banked plane turns: coordinated turn, tighter when slow.
  const turnRate = (CONFIG.gravity * Math.tan(plane.roll)) / Math.max(plane.speed, 22);
  plane.heading += turnRate * dt;

  // Lift: climbing costs speed, and below stall speed the wing gives up.
  let vy = plane.speed * Math.sin(plane.pitch);
  if (plane.speed < CONFIG.stallSpeed) {
    const shortfall = (CONFIG.stallSpeed - plane.speed) / CONFIG.stallSpeed;
    vy -= shortfall * 14;
  }
  if (plane.speed < 12 && !plane.airborne) vy = 0; // still rolling on the ground
  plane.verticalSpeed = vy;
  plane.y += vy * dt;

  const forward = Math.cos(plane.pitch);
  plane.x += (Math.sin(plane.heading) * plane.speed * forward + plane.windX) * dt;
  plane.z += (Math.cos(plane.heading) * plane.speed * forward + plane.windZ) * dt;

  // Takeoff: wheels leave the ground once we are fast and climbing.
  if (!plane.airborne && plane.y > groundHeight(plane.x, plane.z) + 3 && plane.speed > 26) {
    plane.airborne = true;
    return 'takeoff';
  }

  // Ground contact.
  const ground = groundHeight(plane.x, plane.z);
  if (plane.y <= ground + 1.6) {
    plane.y = ground + 1.6;
    const onRunway = isRunway(plane.x, plane.z);
    const gentle = Math.abs(vy) < 5.5 && plane.speed < 48 && Math.abs(plane.roll) < 0.35;
    if (onRunway && gentle && plane.airborne) {
      plane.landed = true;
      plane.speed = Math.max(0, plane.speed - 20 * dt);
      return 'landed';
    }
    if (plane.airborne || plane.speed > 30) {
      plane.crashed = true;
      if (ground < 0) plane.crashReason = 'ditched in the sea';
      else if (Math.abs(vy) > 9) plane.crashReason = 'hit the ground too hard';
      else plane.crashReason = 'clipped the terrain';
      return 'crash';
    }
    // Still rolling on the runway: stay glued to it.
    plane.y = ground + 1.6;
  }

  // Ceiling.
  if (plane.y > CONFIG.maxAltitude) {
    plane.y = CONFIG.maxAltitude;
    plane.pitch = Math.min(plane.pitch, 0);
  }
  return null;
}

export function resetPlane(plane, sortie) {
  const fresh = createPlane();
  Object.assign(plane, fresh);
  if (sortie && sortie.wind) {
    plane.windX = sortie.wind.x;
    plane.windZ = sortie.wind.z;
  }
}
