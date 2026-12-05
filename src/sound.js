// Optional sound, off until the visitor turns it on. Everything is synthesised, no audio files.
export function createSound() {
  let ctx = null, master, wind, windGain, hum, humGain, on = false;
  const ensure = () => {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    // wind: looped filtered noise
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6; }
    wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    windGain = ctx.createGain(); windGain.gain.value = 0.2;
    wind.connect(f); f.connect(windGain); windGain.connect(master); wind.start();
    // motor hum for SPARK
    hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 90;
    const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 400;
    humGain = ctx.createGain(); humGain.gain.value = 0;
    hum.connect(hf); hf.connect(humGain); humGain.connect(master); hum.start();
  };
  const tone = (freq, dur, vol = 0.2, type = 'sine') => {
    if (!on) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + dur);
  };
  return {
    get enabled() { return on; },
    toggle() {
      ensure();
      on = !on;
      if (ctx.state === 'suspended') ctx.resume();
      master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.15);
      if (on) tone(660, 0.12, 0.15);
      return on;
    },
    /** altitude 0..1 (wind fades in space), speed 0..1 (robot motors) */
    mix(alt, speed) {
      if (!on) return;
      windGain.gain.setTargetAtTime(0.28 * (1 - Math.min(1, alt * 4)), ctx.currentTime, 0.3);
      humGain.gain.setTargetAtTime(0.05 * speed, ctx.currentTime, 0.2);
      hum.frequency.setTargetAtTime(70 + 120 * speed, ctx.currentTime, 0.2);
    },
    lock() { tone(880, 0.18, 0.18); setTimeout(() => tone(1320, 0.3, 0.16), 150); },
    poke() { tone(110, 0.25, 0.4, 'triangle'); setTimeout(() => tone(70, 0.4, 0.25, 'sine'), 40); },
    recovered() { tone(520, 0.14, 0.12); },
  };
}
