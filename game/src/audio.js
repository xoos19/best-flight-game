// Synthesised sound: no audio files, everything is built with the Web Audio API when
// the pilot first touches a control. Engine hum follows the throttle, wind follows speed.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
      return;
    }
    // Engine: a sawtooth plus a sub-octave square, low-passed.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    engineOsc2 = ctx.createOscillator();
    engineOsc2.type = 'square';
    engineOsc2.frequency.value = 31;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter);
    engineOsc2.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(ctx.destination);
    engineOsc.start();
    engineOsc2.start();

    // Wind: looped noise through a low-pass filter.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);
    noise.start();
  }

  function tone(freq, dur, type, gainValue, delay) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gainValue || 0.15, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    update(plane, flying) {
      if (!ctx) return;
      const target = muted || !flying ? 0 : 0.05 + plane.throttle * 0.075;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      const rpm = 52 + plane.throttle * 68 + plane.speed * 0.25;
      engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.1);
      engineOsc2.frequency.setTargetAtTime(rpm / 2, ctx.currentTime, 0.1);
      const wind = muted || !flying ? 0 : Math.max(0, (plane.speed - 20) / 70) * 0.09;
      windGain.gain.setTargetAtTime(wind, ctx.currentTime, 0.2);
    },
    ring() { tone(880, 0.35, 'sine', 0.18); tone(1318, 0.5, 'sine', 0.14, 0.09); },
    takeoff() { tone(523, 0.3, 'triangle', 0.14); tone(784, 0.45, 'triangle', 0.12, 0.12); },
    crash() {
      if (!ctx || muted) return;
      const t0 = ctx.currentTime;
      const len = ctx.sampleRate * 0.5;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const g = ctx.createGain();
      g.gain.value = 0.4;
      src.connect(g);
      g.connect(ctx.destination);
      src.start(t0);
      tone(70, 0.6, 'sine', 0.35);
    },
    land() { tone(392, 0.3, 'triangle', 0.15); tone(523, 0.4, 'triangle', 0.15, 0.1); tone(659, 0.6, 'triangle', 0.15, 0.2); },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
      return muted;
    },
  };
}
