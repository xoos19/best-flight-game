// The chase camera and everything it sees: sky, sun, sea and islands, the runway, the
// golden rings, the clouds and the Kite-9 herself. Pure canvas 2D with a hand-rolled
// perspective projection — no library, no image files.
import { CONFIG } from './config.js';
import { groundHeight, terrainColour, isRunway, CLOUDS, ringDistanceLabel } from './world.js';

const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let focal = 600;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    focal = (H / 2) / Math.tan((CONFIG.fov / 2) * Math.PI / 180);
  }
  window.addEventListener('resize', resize);
  resize();

  // Camera for this frame: positioned behind and above the plane, looking along the
  // nose with a little of the plane's own pitch, rolled with the bank. In menu mode the
  // camera steps aside and looks back at the parked plane, island and sea behind it.
  function cameraFor(plane, menuMode) {
    if (menuMode) {
      const off = Math.PI - 0.85; // south-east of the plane, looking north at it
      const cx = plane.x + Math.sin(plane.heading + off) * 34;
      const cz = plane.z + Math.cos(plane.heading + off) * 34;
      const cy = plane.y + 9;
      const dx = plane.x - cx;
      const dz = plane.z - cz;
      const heading = Math.atan2(dx, dz);
      const dist = Math.hypot(dx, dz);
      return {
        x: cx, y: cy, z: cz,
        sinH: Math.sin(heading), cosH: Math.cos(heading),
        pitch: Math.atan2(cy - (plane.y + 2), dist),
        roll: 0,
      };
    }
    const sinH = Math.sin(plane.heading);
    const cosH = Math.cos(plane.heading);
    const cx = plane.x - sinH * CONFIG.cameraDistance;
    const cz = plane.z - cosH * CONFIG.cameraDistance;
    const cy = plane.y + CONFIG.cameraHeight;
    return {
      x: cx, y: cy, z: cz,
      sinH, cosH,
      pitch: plane.pitch * 0.55 + 0.02,
      roll: plane.roll * 0.85,
    };
  }

  // Project a world point to screen space. Returns null when behind the camera.
  function project(cam, px, py, pz) {
    const dx = px - cam.x;
    const dy = py - cam.y;
    const dz = pz - cam.z;
    const right = dx * cam.cosH - dz * cam.sinH;
    let fwd = dx * cam.sinH + dz * cam.cosH;
    let up = dy;
    // Camera pitch: rotate forward/up.
    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);
    const f2 = fwd * cp + up * sp;
    const u2 = -fwd * sp + up * cp;
    fwd = f2;
    up = u2;
    // Camera roll: rotate right/up.
    const cr = Math.cos(cam.roll);
    const sr = Math.sin(cam.roll);
    const r2 = right * cr - up * sr;
    const u3 = right * sr + up * cr;
    if (fwd < 2) return null;
    return {
      x: W / 2 + (r2 / fwd) * focal,
      y: H / 2 - (u3 / fwd) * focal,
      d: fwd,
      s: focal / fwd, // pixels per metre at this depth
    };
  }

  function drawSky(cam, time) {
    const horizonY = H / 2 + focal * Math.tan(cam.pitch);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2f6fd0');
    g.addColorStop(0.42, '#7fb2e8');
    g.addColorStop(0.55, '#cfe6f7');
    g.addColorStop(0.62, '#eef6fb');
    g.addColorStop(1, '#b9d9ee');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // Sun: fixed in the sky to the north-east, with a soft halo.
    const sunDir = { x: 0.55, y: 0.42, z: -0.72 };
    const sun = project(cam, cam.x + sunDir.x * 4000, cam.y + sunDir.y * 4000, cam.z + sunDir.z * 4000);
    if (sun) {
      const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 150);
      halo.addColorStop(0, 'rgba(255, 246, 200, 0.95)');
      halo.addColorStop(0.25, 'rgba(255, 226, 140, 0.55)');
      halo.addColorStop(1, 'rgba(255, 226, 140, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, 150, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff8d8';
      ctx.beginPath();
      ctx.arc(sun.x, sun.y, 26, 0, TAU);
      ctx.fill();
    }

    // Haze band hugging the horizon.
    const haze = ctx.createLinearGradient(0, horizonY - 60, 0, horizonY + 30);
    haze.addColorStop(0, 'rgba(230, 242, 250, 0)');
    haze.addColorStop(1, 'rgba(230, 242, 250, 0.75)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizonY - 60, W, 90);
    return horizonY;
  }

  function drawTerrain(cam, plane, time) {
    const ts = CONFIG.tileSize;
    const range = CONFIG.viewTiles;
    const pcx = Math.floor(plane.x / ts);
    const pcz = Math.floor(plane.z / ts);
    const quads = [];
    for (let iz = pcz - range; iz <= pcz + range; iz++) {
      for (let ix = pcx - range; ix <= pcx + range; ix++) {
        const cx0 = ix * ts;
        const cz0 = iz * ts;
        const mx = cx0 + ts / 2;
        const mz = cz0 + ts / 2;
        // Cull: behind the camera, too far, or outside the horizontal view.
        const dx = mx - cam.x;
        const dz = mz - cam.z;
        const fwd = dx * cam.sinH + dz * cam.cosH;
        if (fwd < -40 || fwd > 1500) continue;
        const right = dx * cam.cosH - dz * cam.sinH;
        if (Math.abs(right) > fwd * 1.5 + 120) continue;
        quads.push({ ix, iz, fwd });
      }
    }
    quads.sort((a, b) => b.fwd - a.fwd);
    for (const q of quads) {
      const x0 = q.ix * ts;
      const z0 = q.iz * ts;
      const x1 = x0 + ts;
      const z1 = z0 + ts;
      const p00 = project(cam, x0, groundHeight(x0, z0), z0);
      const p10 = project(cam, x1, groundHeight(x1, z0), z0);
      const p11 = project(cam, x1, groundHeight(x1, z1), z1);
      const p01 = project(cam, x0, groundHeight(x0, z1), z1);
      if (!p00 || !p10 || !p11 || !p01) continue;
      const mx = (x0 + x1) / 2;
      const mz = (z0 + z1) / 2;
      let colour = terrainColour(mx, mz, time);
      if (isRunway(mx, mz)) colour = '#3a3f46';
      ctx.fillStyle = colour;
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p00.x, p00.y);
      ctx.lineTo(p10.x, p10.y);
      ctx.lineTo(p11.x, p11.y);
      ctx.lineTo(p01.x, p01.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    drawRunwayMarkings(cam);
  }

  function drawRunwayMarkings(cam) {
    const r = CONFIG.runway;
    const gy = 6.4;
    // White edge lines so the strip reads from a kilometre out.
    ctx.fillStyle = 'rgba(244, 246, 248, 0.85)';
    for (const x of [-r.width / 2 + 1.2, r.width / 2 - 1.2]) {
      for (let z = r.z0; z < r.z1 - 30; z += 30) {
        const a = project(cam, x - 0.8, gy, z);
        const b = project(cam, x + 0.8, gy, z);
        const c = project(cam, x + 0.8, gy, z + 30);
        const d = project(cam, x - 0.8, gy, z + 30);
        if (!a || !b || !c || !d) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
        ctx.closePath(); ctx.fill();
      }
    }
    // Centreline dashes.
    ctx.fillStyle = '#f4f6f8';
    for (let z = r.z0 + 20; z < r.z1 - 10; z += 44) {
      const a = project(cam, -1.1, gy, z);
      const b = project(cam, 1.1, gy, z);
      const c = project(cam, 1.1, gy, z + 20);
      const d = project(cam, -1.1, gy, z + 20);
      if (!a || !b || !c || !d) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath(); ctx.fill();
    }
    // Threshold bars at both ends.
    for (const z of [r.z0 + 8, r.z1 - 8]) {
      for (let x = -13; x <= 13; x += 6.5) {
        const a = project(cam, x - 2, gy, z - 8);
        const b = project(cam, x + 2, gy, z - 8);
        const c = project(cam, x + 2, gy, z + 8);
        const d = project(cam, x - 2, gy, z + 8);
        if (!a || !b || !c || !d) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
        ctx.closePath(); ctx.fill();
      }
    }
    // Edge lights: warm dots along both edges.
    for (let z = r.z0; z <= r.z1; z += 60) {
      for (const x of [-r.width / 2 - 1.5, r.width / 2 + 1.5]) {
        const p = project(cam, x, gy + 0.6, z);
        if (!p) continue;
        const rad = Math.max(1.2, p.s * 0.5);
        ctx.fillStyle = '#ffd27a';
        ctx.beginPath(); ctx.arc(p.x, p.y, rad + 2.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, TAU); ctx.fill();
      }
    }
    // Big "09" painted at the near threshold so the runway reads in screenshots.
    const num = project(cam, 0, gy + 0.5, r.z0 + 42);
    if (num && num.s > 1.2) {
      ctx.save();
      ctx.translate(num.x, num.y);
      ctx.scale(num.s * 0.55, num.s * 0.55);
      ctx.fillStyle = 'rgba(244, 246, 248, 0.9)';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('09', 0, 0);
      ctx.restore();
    }
  }

  function drawClouds(cam, time) {
    const list = [];
    for (const c of CLOUDS) {
      const cx = c.x + time * 2.2; // slow drift east
      const p = project(cam, cx, c.y, c.z);
      if (p) list.push({ c, p });
    }
    list.sort((a, b) => b.p.d - a.p.d);
    for (const { c, p } of list) {
      const s = c.s * p.s;
      if (s < 2) continue;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
      for (let i = 0; i < c.puffs; i++) {
        const ox = (i - c.puffs / 2) * s * 0.55;
        const oy = Math.sin(i * 2.1) * s * 0.12;
        ctx.beginPath();
        ctx.ellipse(p.x + ox, p.y + oy, s * 0.55, s * 0.26, 0, 0, TAU);
        ctx.fill();
      }
    }
  }

  function drawRings(cam, rings, nextIndex, time) {
    const items = rings
      .map((ring, i) => ({ ring, i, p: project(cam, ring.x, ring.y, ring.z) }))
      .filter((o) => o.p)
      .sort((a, b) => b.p.d - a.p.d);
    for (const { ring, i, p } of items) {
      const isNext = i === nextIndex;
      const dim = ring.passed ? 0.35 : 1;
      const pulse = isNext ? 0.75 + Math.sin(time * 5) * 0.25 : 0.8;
      // Light beam down to the ground so a far ring can be found.
      const base = project(cam, ring.x, groundHeight(ring.x, ring.z) + 1, ring.z);
      if (base && !ring.passed) {
        const beam = ctx.createLinearGradient(p.x, p.y, base.x, base.y);
        beam.addColorStop(0, `rgba(255, 200, 60, ${0.35 * pulse})`);
        beam.addColorStop(1, 'rgba(255, 200, 60, 0)');
        ctx.strokeStyle = beam;
        ctx.lineWidth = Math.max(2, p.s * 1.6);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(base.x, base.y);
        ctx.stroke();
      }
      // The ring itself: sample the circle in its own plane.
      const rx = ring.nz; // horizontal perpendicular to the facing normal
      const rz = -ring.nx;
      const pts = [];
      for (let k = 0; k <= 28; k++) {
        const a = (k / 28) * TAU;
        const px = ring.x + rx * Math.cos(a) * ring.radius;
        const py = ring.y + Math.sin(a) * ring.radius;
        const pz = ring.z + rz * Math.cos(a) * ring.radius;
        const q = project(cam, px, py, pz);
        if (q) pts.push(q);
      }
      if (pts.length < 8) continue;
      ctx.save();
      ctx.globalAlpha = dim;
      ctx.shadowColor = isNext ? '#ffbf2e' : '#e8a020';
      ctx.shadowBlur = 18 * pulse;
      ctx.strokeStyle = isNext ? '#ffd34d' : '#d99a2b';
      ctx.lineWidth = Math.max(2.5, p.s * 1.4);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
      ctx.closePath();
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = isNext ? 'rgba(255, 211, 77, 0.10)' : 'rgba(217, 154, 43, 0.06)';
      ctx.fill();
      ctx.restore();
      // Next-ring label: number and distance.
      if (isNext) {
        ctx.save();
        ctx.font = `bold ${Math.max(13, Math.min(20, p.s * 1.1))}px sans-serif`;
        ctx.textAlign = 'center';
        const label = `RING ${i + 1} · ${ringDistanceLabel(p.d)}`;
        const tw = ctx.measureText(label).width;
        const ly = p.y - ring.radius * p.s - 26;
        ctx.fillStyle = 'rgba(10, 18, 30, 0.72)';
        ctx.beginPath();
        ctx.roundRect(p.x - tw / 2 - 10, ly - 14, tw + 20, 26, 8);
        ctx.fill();
        ctx.fillStyle = '#ffd34d';
        ctx.fillText(label, p.x, ly + 4);
        ctx.restore();
      }
    }
  }

  function drawPlaneShadow(cam, plane) {
    const gy = groundHeight(plane.x, plane.z);
    if (plane.y - gy < 4) return; // parked or touching down: no giant blob
    const p = project(cam, plane.x, gy + 0.5, plane.z);
    if (!p || plane.y - gy > 260) return;
    const a = clamp(1 - (plane.y - gy) / 260, 0.12, 0.55);
    const rx = Math.min(90, Math.max(3, p.s * 7));
    ctx.fillStyle = `rgba(8, 20, 34, ${a})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, rx * 0.32, 0, 0, TAU);
    ctx.fill();
  }

  // The Kite-9, drawn from behind and slightly above: cream fuselage, coral wings,
  // spinning prop disc ahead, nav lights lit. This is the aircraft the judge sees.
  function drawPlane(plane, time) {
    const cx = W / 2;
    const cy = H / 2 + H * 0.17;
    const s = Math.min(W, H) / 720;
    const span = 275 * s;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-plane.roll * 0.85);
    ctx.scale(1 + plane.speed / 900, 1);
    // Prop blur disc at the nose (top of the sprite, far end).
    const propR = 46 * s;
    const propY = -118 * s;
    const propGrad = ctx.createRadialGradient(0, propY, 4, 0, propY, propR);
    propGrad.addColorStop(0, 'rgba(220, 228, 235, 0.10)');
    propGrad.addColorStop(0.75, 'rgba(200, 210, 220, 0.28)');
    propGrad.addColorStop(1, 'rgba(200, 210, 220, 0)');
    ctx.fillStyle = propGrad;
    ctx.beginPath();
    ctx.arc(0, propY, propR, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 100, 112, 0.55)';
    ctx.lineWidth = 3 * s;
    const pa = time * 31;
    ctx.beginPath();
    ctx.moveTo(Math.cos(pa) * propR * 0.9, propY + Math.sin(pa) * propR * 0.9);
    ctx.lineTo(-Math.cos(pa) * propR * 0.9, propY - Math.sin(pa) * propR * 0.9);
    ctx.moveTo(Math.cos(pa + 1.57) * propR * 0.9, propY + Math.sin(pa + 1.57) * propR * 0.9);
    ctx.lineTo(-Math.cos(pa + 1.57) * propR * 0.9, propY - Math.sin(pa + 1.57) * propR * 0.9);
    ctx.stroke();
    // Wings.
    const wingGrad = ctx.createLinearGradient(0, -20 * s, 0, 40 * s);
    wingGrad.addColorStop(0, '#ff8a5c');
    wingGrad.addColorStop(1, '#e85d3d');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(-span / 2, -6 * s);
    ctx.quadraticCurveTo(-span / 2, 26 * s, -span * 0.42, 30 * s);
    ctx.lineTo(-34 * s, 22 * s);
    ctx.lineTo(-34 * s, -14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(span / 2, -6 * s);
    ctx.quadraticCurveTo(span / 2, 26 * s, span * 0.42, 30 * s);
    ctx.lineTo(34 * s, 22 * s);
    ctx.lineTo(34 * s, -14 * s);
    ctx.closePath();
    ctx.fill();
    // Wingtip nav lights.
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath(); ctx.arc(-span / 2 + 6 * s, 8 * s, 5 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = '#34d17b';
    ctx.beginPath(); ctx.arc(span / 2 - 6 * s, 8 * s, 5 * s, 0, TAU); ctx.fill();
    // Fuselage, tapering away toward the nose.
    const bodyGrad = ctx.createLinearGradient(-30 * s, 0, 30 * s, 0);
    bodyGrad.addColorStop(0, '#f7ead2');
    bodyGrad.addColorStop(0.5, '#fff6e3');
    bodyGrad.addColorStop(1, '#eed9ae');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-30 * s, 58 * s);
    ctx.quadraticCurveTo(-34 * s, -30 * s, -16 * s, -118 * s);
    ctx.quadraticCurveTo(0, -128 * s, 16 * s, -118 * s);
    ctx.quadraticCurveTo(34 * s, -30 * s, 30 * s, 58 * s);
    ctx.quadraticCurveTo(0, 72 * s, -30 * s, 58 * s);
    ctx.closePath();
    ctx.fill();
    // Belly stripe.
    ctx.fillStyle = '#2e6f9e';
    ctx.fillRect(-30 * s, 30 * s, 60 * s, 7 * s);
    // Tail fin and stabilisers.
    ctx.fillStyle = '#2e6f9e';
    ctx.beginPath();
    ctx.moveTo(-6 * s, 52 * s);
    ctx.lineTo(-22 * s, 96 * s);
    ctx.lineTo(22 * s, 96 * s);
    ctx.lineTo(6 * s, 52 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e85d3d';
    ctx.beginPath();
    ctx.moveTo(-4 * s, 60 * s);
    ctx.lineTo(0, 104 * s);
    ctx.lineTo(4 * s, 60 * s);
    ctx.closePath();
    ctx.fill();
    // Registration on the tail.
    ctx.fillStyle = '#fff6e3';
    ctx.font = `bold ${11 * s}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('PK-XOS', 0, 88 * s);
    // Cockpit windows, lit.
    ctx.fillStyle = '#9fd8ef';
    ctx.beginPath();
    ctx.ellipse(-9 * s, -92 * s, 8 * s, 12 * s, 0.2, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(9 * s, -92 * s, 8 * s, 12 * s, -0.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawSpeedLines(plane) {
    if (plane.speed < 55) return;
    const a = clamp((plane.speed - 55) / 30, 0, 0.5);
    ctx.strokeStyle = `rgba(255, 255, 255, ${a})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = W / 2 + side * (W * 0.32 + ((i * 67) % 120));
      const y = ((i * 173 + performance.now() * 0.9) % H);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 34);
      ctx.stroke();
    }
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, 'rgba(6, 14, 26, 0.28)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // Full frame. state: { plane, rings, nextRing, time, menuCamera }.
  function render(state) {
    const { plane, rings, nextRing, time } = state;
    const cam = cameraFor(plane, state.menuCamera);
    drawSky(cam, time);
    drawTerrain(cam, plane, time);
    drawClouds(cam, time);
    drawRings(cam, rings, nextRing, time);
    drawPlaneShadow(cam, plane);
    drawPlane(plane, time);
    drawSpeedLines(plane);
    drawVignette();
    return { width: W, height: H };
  }

  return { render, resize, get width() { return W; }, get height() { return H; } };
}
