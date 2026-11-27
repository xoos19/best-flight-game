// The glass: HUD instruments, compass tape, mission panel, flash messages and the
// menu / pause / crash / landed screens. Everything the pilot reads lives here.
import { CONFIG } from './config.js';
import { ringDistanceLabel } from './world.js';

const TAU = Math.PI * 2;

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let flash = null; // { text, sub, until, color }

  function resize(w, h) {
    W = w;
    H = h;
  }

  function showFlash(text, sub, color, seconds) {
    flash = { text, sub: sub || '', color: color || '#ffd34d', until: performance.now() + seconds * 1000 };
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(8, 16, 28, 0.72)';
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
  }

  function label(text, x, y, size, color, align) {
    ctx.fillStyle = color || '#9fc4e0';
    ctx.font = `600 ${size}px sans-serif`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
  }

  function value(text, x, y, size, color, align) {
    ctx.fillStyle = color || '#f2f8ff';
    ctx.font = `bold ${size}px "SF Mono", "Consolas", monospace`;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
  }

  // Artificial horizon: a lit disc, sky above the line, ground below, rolled with the bank.
  function drawAttitude(plane, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    ctx.translate(x, y);
    ctx.rotate(-plane.roll);
    const pitchPx = plane.pitch * r * 1.6;
    ctx.fillStyle = '#3f8fd2';
    ctx.fillRect(-r, -r - pitchPx, r * 2, r + pitchPx);
    ctx.fillStyle = '#8a6b46';
    ctx.fillRect(-r, -pitchPx, r * 2, r + pitchPx);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r, -pitchPx);
    ctx.lineTo(r, -pitchPx);
    ctx.stroke();
    // Pitch ladder.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (const deg of [-20, -10, 10, 20]) {
      const py = -pitchPx - (deg * Math.PI / 180) * r * 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, py);
      ctx.lineTo(r * 0.35, py);
      ctx.stroke();
    }
    ctx.restore();
    // Fixed wings marker.
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y);
    ctx.lineTo(x - r * 0.2, y);
    ctx.moveTo(x + r * 0.2, y);
    ctx.lineTo(x + r * 0.55, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, TAU);
    ctx.fillStyle = '#ffd34d';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
  }

  // Heading tape across the top: N E S W ticks scrolling with the heading.
  function drawCompass(plane) {
    const headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
    const cx = W / 2;
    const y = 30;
    ctx.fillStyle = 'rgba(8, 16, 28, 0.66)';
    ctx.beginPath();
    ctx.roundRect(cx - 210, 8, 420, 44, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.35)';
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(cx - 210, 8, 420, 44, 9);
    ctx.clip();
    const pxPerDeg = 3.2;
    for (let d = -60; d <= 60; d += 5) {
      const deg = Math.round((headingDeg + d) / 5) * 5;
      const off = (deg - headingDeg) * pxPerDeg;
      if (Math.abs(off) > 205) continue;
      const major = deg % 30 === 0;
      ctx.strokeStyle = major ? '#e8f4ff' : 'rgba(232, 244, 255, 0.4)';
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + off, y - 8);
      ctx.lineTo(cx + off, y + (major ? 10 : 4));
      ctx.stroke();
      if (major) {
        const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
        const deg360 = ((deg % 360) + 360) % 360;
        const text = names[deg360] || String(deg360).padStart(3, '0');
        ctx.fillStyle = '#e8f4ff';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(text, cx + off, y + 24);
      }
    }
    ctx.restore();
    // Centre caret + digital heading.
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath();
    ctx.moveTo(cx - 7, 8);
    ctx.lineTo(cx + 7, 8);
    ctx.lineTo(cx, 18);
    ctx.closePath();
    ctx.fill();
    value(`${Math.round(headingDeg).toString().padStart(3, '0')}°`, cx, 74, 15, '#ffd34d', 'center');
    label('HDG', cx - 34, 74, 11, '#9fc4e0', 'right');
  }

  function drawGaugeBar(x, y, w, h, frac, color, labelText) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    const fh = h * Math.max(0, Math.min(1, frac));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y + h - fh, w, fh, 4);
    ctx.fill();
    label(labelText, x + w / 2, y + h + 15, 10, '#9fc4e0', 'center');
  }

  // The instrument panel along the bottom: attitude, altitude, speed, fuel, throttle.
  function drawPanel(plane) {
    const pw = Math.min(760, W * 0.72);
    const ph = 108;
    const px = (W - pw) / 2;
    const py = H - ph - 14;
    panel(px, py, pw, ph);

    drawAttitude(plane, px + 62, py + ph / 2, 40);

    const altM = Math.max(0, Math.round(plane.y));
    const altFt = Math.round(plane.y * 3.281);
    label('ALTITUDE', px + 128, py + 24, 11);
    value(`${altM} m`, px + 128, py + 52, 26);
    label(`${altFt} ft`, px + 128, py + 74, 11, '#7fb2e8');

    const spdKmh = Math.round(plane.speed * 3.6);
    label('AIRSPEED', px + 268, py + 24, 11);
    value(`${spdKmh}`, px + 268, py + 52, 26);
    label('km/h', px + 268, py + 74, 11, '#7fb2e8');

    const hdg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
    label('HEADING', px + 392, py + 24, 11);
    value(`${Math.round(hdg).toString().padStart(3, '0')}°`, px + 392, py + 52, 26);

    const vs = Math.round(plane.verticalSpeed * 3.281 * 10) / 10;
    label('CLIMB', px + 392, py + 88, 11);
    value(`${vs >= 0 ? '+' : ''}${vs} ft/s`, px + 500, py + 88, 13, vs >= 0 ? '#8fd6a0' : '#ff9a7a');

    // Fuel and throttle bars on the right.
    const fuelColor = plane.fuel < 20 ? '#ff6a4d' : '#4fc3f7';
    drawGaugeBar(px + pw - 96, py + 16, 16, 62, plane.fuel / CONFIG.fuelCapacity, fuelColor, 'FUEL');
    drawGaugeBar(px + pw - 62, py + 16, 16, 62, plane.throttle, '#ffd34d', 'THR');
    value(`${Math.round(plane.fuel)}`, px + pw - 88, py + 30, 12, '#f2f8ff', 'center');

    // Stall warning.
    if (plane.speed < CONFIG.stallSpeed && plane.airborne) {
      ctx.fillStyle = '#ff6a4d';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ STALL — NOSE DOWN, FULL THROTTLE', W / 2, py - 14);
    }
  }

  // Top-left mission card.
  function drawMission(sortie, ringsLeft, nextRing, plane, score, timeLeft) {
    const x = 16;
    const y = 14;
    const w = 310;
    const h = 132;
    panel(x, y, w, h);
    label(sortie.name, x + 14, y + 22, 13, '#ffd34d');
    // Wrap the brief to the panel width so it never runs under the compass.
    ctx.fillStyle = '#cfe3f2';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'left';
    const words = sortie.brief.split(' ');
    const lines = [''];
    for (const word of words) {
      const trial = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
      if (ctx.measureText(trial).width > w - 28 && lines[lines.length - 1]) lines.push(word);
      else lines[lines.length - 1] = trial;
    }
    lines.slice(0, 2).forEach((line, i) => ctx.fillText(line, x + 14, y + 42 + i * 16));
    label(`RINGS  ${ringsLeft.done}/${ringsLeft.total}`, x + 14, y + 84, 13, '#f2f8ff');
    if (nextRing) {
      const d = Math.hypot(nextRing.x - plane.x, nextRing.y - plane.y, nextRing.z - plane.z);
      label(`NEXT RING  ${ringDistanceLabel(d)}`, x + 14, y + 103, 12, '#8fd6a0');
    } else {
      label('ALL RINGS DONE — LAND ON RUNWAY 09', x + 14, y + 103, 12, '#8fd6a0');
    }
    value(`SCORE ${score}`, x + 14, y + 124, 13, '#ffd34d');
  }

  // Crosshair + flight-path marker at screen centre.
  function drawReticle() {
    const cx = W / 2;
    const cy = H / 2 - 10;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 13, cy);
    ctx.moveTo(cx + 13, cy); ctx.lineTo(cx + 20, cy);
    ctx.moveTo(cx, cy - 20); ctx.lineTo(cx, cy - 13);
    ctx.moveTo(cx, cy + 13); ctx.lineTo(cx, cy + 20);
    ctx.stroke();
  }

  function drawFlash(now) {
    if (!flash || now > flash.until) return;
    const age = (flash.until - now) / 1000;
    const alpha = Math.min(1, age / 0.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = flash.color;
    ctx.font = 'bold 34px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(flash.text, W / 2, H * 0.3);
    if (flash.sub) {
      ctx.fillStyle = '#f2f8ff';
      ctx.font = '16px sans-serif';
      ctx.fillText(flash.sub, W / 2, H * 0.3 + 30);
    }
    ctx.restore();
  }

  function drawLowFuel(plane) {
    if (plane.fuel >= 20 || plane.fuel <= 0) return;
    if (Math.floor(performance.now() / 500) % 2 === 0) return;
    ctx.fillStyle = '#ff6a4d';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LOW FUEL — LAND SOON', W / 2, 96);
  }

  function overlay(title, lines, accent, footer) {
    ctx.fillStyle = 'rgba(6, 12, 22, 0.55)';
    ctx.fillRect(0, 0, W, H);
    const bw = Math.min(620, W - 60);
    const bh = 120 + lines.length * 30 + 70;
    const bx = (W - bw) / 2;
    const by = (H - bh) / 2;
    panel(bx, by, bw, bh);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent || '#ffd34d';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(title, W / 2, by + 58);
    ctx.fillStyle = '#dbe9f5';
    ctx.font = '16px sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, W / 2, by + 96 + i * 30));
    if (footer) {
      ctx.fillStyle = '#ffd34d';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(footer, W / 2, by + bh - 26);
    }
  }

  function drawMenu(bestScore) {
    overlay('SKY COURIER', [
      'Pulau Angin — Island Air Mail',
      'Fly the Kite-9 through the golden rings, then land on Runway 09.',
      'Arrows / WASD — pitch & bank · Shift / Ctrl or wheel — throttle',
      'Mouse — steer toward the cursor · Space — airbrake · P — pause · M — sound',
      'Three sorties. Fuel is real. The sea is not a runway.',
    ], '#ffd34d', bestScore > 0 ? `BEST SCORE ${bestScore} — PRESS ENTER OR CLICK TO FLY` : 'PRESS ENTER OR CLICK TO FLY');
  }

  function drawPaused() {
    overlay('PAUSED', ['Take a breath. The islands will wait.'], '#9fc4e0', 'P OR ESC TO RESUME · R TO RESTART');
  }

  function drawCrashed(reason, score) {
    overlay('CRASHED', [
      `The Kite-9 ${reason}.`,
      'The mail is soggy, but the pilot walked away.',
      `Score ${score}`,
    ], '#ff6a4d', 'PRESS R TO TRY AGAIN');
  }

  function drawLanded(sortieName, points, totalScore, isCampaignDone) {
    overlay(isCampaignDone ? 'MAIL DELIVERED!' : 'DELIVERED!', [
      `${sortieName} complete — smooth touchdown on Runway 09.`,
      `Landing bonus +${points}`,
      `Total score ${totalScore}`,
    ], '#8fd6a0', isCampaignDone ? 'PRESS ENTER FOR THE FINAL SCORE' : 'PRESS ENTER FOR THE NEXT SORTIE');
  }

  function drawCampaignDone(totalScore) {
    overlay('CAMPAIGN COMPLETE', [
      'All three sorties flown. Every letter delivered.',
      'Pulau Angin thanks you, courier.',
      `Final score ${totalScore}`,
    ], '#ffd34d', 'PRESS R TO FLY AGAIN');
  }

  return {
    resize, showFlash, drawPanel, drawCompass, drawMission, drawReticle,
    drawFlash, drawLowFuel, drawMenu, drawPaused, drawCrashed, drawLanded,
    drawCampaignDone,
  };
}
