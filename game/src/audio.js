// Audio: every sound is synthesized with WebAudio — thuds scaled by impact,
// a crack when a joint snaps, a boom for barrels, a chime for delivery.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx || muted) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      muted = true;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac) return;
    const t = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, lowpass) {
    const ac = ensure();
    if (!ac) return;
    const t = ac.currentTime;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t);
  }

  return {
    unlock() { const ac = ensure(); if (ac && ac.state === 'suspended') ac.resume(); },
    place() { tone(180, 0.08, 'triangle', 0.12, 120); },
    bolt() { tone(620, 0.06, 'square', 0.06, 480); },
    thud(strength) {
      const s = Math.min(1, strength / 10);
      noise(0.12 + s * 0.12, 0.1 + s * 0.22, 300 + s * 500);
      tone(70 + s * 40, 0.12, 'sine', 0.1 + s * 0.15, 45);
    },
    snap() { noise(0.09, 0.2, 2400); tone(900, 0.07, 'sawtooth', 0.05, 300); },
    boom() { noise(0.55, 0.5, 500); tone(120, 0.5, 'sine', 0.4, 32); },
    splash() { noise(0.25, 0.12, 1200); },
    win() {
      tone(523, 0.16, 'triangle', 0.14);
      setTimeout(() => tone(659, 0.16, 'triangle', 0.14), 120);
      setTimeout(() => tone(784, 0.3, 'triangle', 0.16), 240);
    },
  };
}
