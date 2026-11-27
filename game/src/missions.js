// The campaign: three sorties, rings in order, then a landing. One job: know which ring
// is next, notice when the plane threads it, and score the flight.
import { CONFIG, SORTIES } from './config.js';
import { sortieRings } from './world.js';

export function createCampaign() {
  return {
    sortieIndex: 0,
    rings: sortieRings(0),
    nextRing: 0,
    score: 0,
    bestScore: 0,
    sortieScore: 0,
    done: false,
    prevSide: null, // signed distance to the next ring's plane, for crossing detection
  };
}

export function currentSortie(campaign) {
  return SORTIES[campaign.sortieIndex];
}

// Signed distance from the plane to the next ring's plane; the sign flips on crossing.
function ringPlaneDistance(plane, ring) {
  return (plane.x - ring.x) * ring.nx + (plane.z - ring.z) * ring.nz;
}

function lateralDistance(plane, ring) {
  const dx = plane.x - ring.x;
  const dy = plane.y - ring.y;
  const dz = plane.z - ring.z;
  const along = dx * ring.nx + dz * ring.nz;
  const lx = dx - ring.nx * along;
  const lz = dz - ring.nz * along;
  return Math.hypot(lx, dy, lz);
}

// Call every frame while flying. Returns 'ring' when a ring is threaded.
export function updateCampaign(campaign, plane) {
  if (campaign.nextRing >= campaign.rings.length) return null;
  const ring = campaign.rings[campaign.nextRing];
  const side = ringPlaneDistance(plane, ring);
  // The ring faces the approach: a valid thread crosses from the negative side
  // (behind the ring) to the positive side, inside the hoop.
  if (campaign.prevSide !== null && campaign.prevSide < 0 && side >= 0) {
    if (lateralDistance(plane, ring) < ring.radius) {
      ring.passed = true;
      campaign.nextRing += 1;
      campaign.score += CONFIG.ringPoints;
      campaign.sortieScore += CONFIG.ringPoints;
      campaign.prevSide = side;
      return 'ring';
    }
  }
  campaign.prevSide = side;
  return null;
}

export function ringsLeft(campaign) {
  return { done: campaign.nextRing, total: campaign.rings.length };
}

export function nextRingTarget(campaign) {
  return campaign.nextRing < campaign.rings.length ? campaign.rings[campaign.nextRing] : null;
}

export function allRingsDone(campaign) {
  return campaign.nextRing >= campaign.rings.length;
}

// Landing closes the sortie: landing points plus a fuel bonus, then the next sortie.
export function scoreLanding(campaign, plane) {
  const fuelBonus = Math.round(plane.fuel) * CONFIG.fuelBonusPerUnit;
  const points = CONFIG.landingPoints + fuelBonus;
  campaign.score += points;
  campaign.sortieScore += points;
  return points;
}

export function advanceSortie(campaign) {
  campaign.sortieIndex += 1;
  if (campaign.sortieIndex >= SORTIES.length) {
    campaign.done = true;
    campaign.bestScore = Math.max(campaign.bestScore, campaign.score);
    return false;
  }
  campaign.rings = sortieRings(campaign.sortieIndex);
  campaign.nextRing = 0;
  campaign.sortieScore = 0;
  campaign.prevSide = null;
  return true;
}

export function resetCampaign(campaign) {
  campaign.sortieIndex = 0;
  campaign.rings = sortieRings(0);
  campaign.nextRing = 0;
  campaign.score = 0;
  campaign.sortieScore = 0;
  campaign.done = false;
  campaign.prevSide = null;
}
