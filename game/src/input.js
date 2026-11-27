// Keyboard and mouse. One job: turn what the pilot does into the numbers physics wants,
// and report the one-shot actions (start, pause, restart, mute).
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    pitch: 0, roll: 0, throttleDelta: 0, brake: false,
    mouseX: 0, mouseY: 0, mouseActive: false, mouseBoost: false,
    pressed: {}, // one-shot actions, consumed by main.js
  };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(k)) {
      if (k === 'Enter' || k === ' ') input.pressed.start = true;
      if (k === 'p' || k === 'Escape') input.pressed.pause = true;
      if (k === 'r') input.pressed.restart = true;
      if (k === 'm') input.pressed.mute = true;
    }
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    input.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    input.mouseY = (e.clientY / window.innerHeight) * 2 - 1;
    input.mouseActive = true;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.mouseBoost = true;
    input.pressed.start = true;
  });
  canvas.addEventListener('mouseup', () => { input.mouseBoost = false; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    input.wheelDelta = (input.wheelDelta ?? 0) - Math.sign(e.deltaY);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Merge keyboard and mouse into one control vector each frame.
  input.poll = function poll() {
    let pitch = 0;
    let roll = 0;
    if (keys.has('ArrowUp') || keys.has('w')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('s')) pitch -= 1;
    if (keys.has('ArrowLeft') || keys.has('a')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) roll += 1;
    // Mouse steering: push the nose toward the cursor. Keyboard wins when it is used.
    if (input.mouseActive && pitch === 0 && roll === 0) {
      const dead = 0.06;
      if (Math.abs(input.mouseX) > dead) roll = Math.max(-1, Math.min(1, input.mouseX * 1.4));
      if (Math.abs(input.mouseY) > dead) pitch = -Math.max(-1, Math.min(1, input.mouseY * 1.4));
    }
    let throttleDelta = 0;
    if (keys.has('Shift')) throttleDelta += 1;
    if (keys.has('Control')) throttleDelta -= 1;
    if (input.mouseBoost) throttleDelta += 1;
    if (input.wheelDelta) {
      throttleDelta += input.wheelDelta * 0.9;
      input.wheelDelta = 0;
    }
    input.pitch = pitch;
    input.roll = roll;
    input.throttleDelta = throttleDelta;
    input.brake = keys.has(' ') || keys.has('b');
    return input;
  };

  input.consume = function consume(name) {
    const v = !!input.pressed[name];
    input.pressed[name] = false;
    return v;
  };

  return input;
}
