// Sky Courier — Pulau Angin. Bootstraps the game: the loop, the state machine
// (menu / flying / paused / crashed / landed / campaign done) and the wiring between
// input, physics, missions, rendering, HUD and sound.
import { createRenderer } from './render.js';
import { createHud } from './hud.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createPlane, updatePlane, resetPlane } from './physics.js';
import {
  createCampaign, currentSortie, updateCampaign, ringsLeft, nextRingTarget,
  allRingsDone, scoreLanding, advanceSortie, resetCampaign,
} from './missions.js';
import { shotPreset, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const renderer = createRenderer(canvas);
const hud = createHud(canvas);
const input = createInput(canvas);
const audio = createAudio();
const plane = createPlane();
const campaign = createCampaign();

let state = 'menu';
let time = 0;
let scoreAtSortieStart = 0;
let lastLandingPoints = 0;
let paused = false;

function setStatus(text) {
  statusEl.textContent = text;
}

function startSortie() {
  resetPlane(plane, currentSortie(campaign));
  scoreAtSortieStart = campaign.score;
  state = 'flying';
  setStatus(`${currentSortie(campaign).name}: ${currentSortie(campaign).brief}`);
}

function restartSortie() {
  campaign.rings.forEach((r) => { r.passed = false; });
  campaign.nextRing = 0;
  campaign.sortieScore = 0;
  campaign.score = scoreAtSortieStart;
  campaign.prevSide = null;
  startSortie();
}

// Screenshot presets stage a real moment of the game (see shots.js).
const shot = shotPreset();
if (shot) {
  state = applyShot(shot, plane, campaign);
  if (state === 'flying') {
    scoreAtSortieStart = campaign.score;
    setStatus('Flying — screenshot preset');
  }
}

function onEvent(event) {
  if (event === 'takeoff') {
    hud.showFlash('AIRBORNE!', 'Gear up — the islands are yours', '#8fd6a0', 2.2);
    audio.takeoff();
  } else if (event === 'crash') {
    state = 'crashed';
    audio.crash();
    setStatus(`Crashed — ${plane.crashReason}`);
  } else if (event === 'landed') {
    lastLandingPoints = scoreLanding(campaign, plane);
    state = 'landed';
    audio.land();
    setStatus(`Landed on Runway 09 — +${lastLandingPoints} points`);
  }
}

function step(dt) {
  input.poll();
  if (input.consume('mute')) {
    const muted = audio.toggleMute();
    setStatus(muted ? 'Sound off' : 'Sound on');
  }
  if (input.consume('pause') && (state === 'flying' || state === 'paused')) {
    paused = !paused;
    state = paused ? 'paused' : 'flying';
    setStatus(paused ? 'Paused' : 'Flying');
  }
  if (input.consume('restart') && (state === 'crashed' || state === 'paused' || state === 'campaignDone')) {
    paused = false;
    if (state === 'campaignDone') {
      resetCampaign(campaign);
      startSortie();
    } else {
      restartSortie();
    }
    return;
  }
  if (state === 'menu' && input.consume('start')) {
    audio.unlock();
    resetCampaign(campaign);
    startSortie();
    return;
  }
  if (state === 'landed' && input.consume('start')) {
    if (advanceSortie(campaign)) {
      startSortie();
    } else {
      state = 'campaignDone';
      setStatus(`Campaign complete — final score ${campaign.score}`);
    }
    return;
  }
  if (state === 'campaignDone' && input.consume('start')) {
    resetCampaign(campaign);
    startSortie();
    return;
  }
  if (state === 'crashed' && input.consume('start')) {
    restartSortie();
    return;
  }
  if (state !== 'flying') return;

  audio.unlock();
  const event = updatePlane(plane, input, dt);
  if (event) onEvent(event);
  if (state !== 'flying') return;

  const ringEvent = updateCampaign(campaign, plane);
  if (ringEvent === 'ring') {
    const left = ringsLeft(campaign);
    if (left.done >= left.total) {
      hud.showFlash('ALL RINGS DONE!', 'Bring her home — land on Runway 09', '#8fd6a0', 2.6);
    } else {
      hud.showFlash(`RING ${left.done}/${left.total}  +100`, 'Nice flying, courier', '#ffd34d', 1.8);
    }
    audio.ring();
  }
  audio.update(plane, true);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  time += dt;
  step(dt);

  const view = renderer.render({
    plane,
    rings: campaign.rings,
    nextRing: allRingsDone(campaign) ? -1 : campaign.nextRing,
    time,
    menuCamera: state === 'menu',
  });
  hud.resize(view.width, view.height);

  if (state === 'flying' || state === 'paused') {
    hud.drawCompass(plane);
    hud.drawMission(currentSortie(campaign), ringsLeft(campaign), nextRingTarget(campaign), plane, campaign.score);
    hud.drawPanel(plane);
    hud.drawReticle();
    hud.drawLowFuel(plane);
    hud.drawFlash(now);
    if (state === 'paused') hud.drawPaused();
  } else if (state === 'menu') {
    hud.drawMenu(campaign.bestScore);
  } else if (state === 'crashed') {
    hud.drawCompass(plane);
    hud.drawPanel(plane);
    hud.drawCrashed(plane.crashReason, campaign.score);
  } else if (state === 'landed') {
    hud.drawCompass(plane);
    hud.drawPanel(plane);
    hud.drawLanded(currentSortie(campaign).name, lastLandingPoints, campaign.score, campaign.sortieIndex >= 2 && allRingsDone(campaign));
  } else if (state === 'campaignDone') {
    hud.drawCampaignDone(campaign.score);
  }
}

requestAnimationFrame(frame);
