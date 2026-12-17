// Short sound effects made in code with Web Audio. No files.

// C major pentatonic, two octaves: any mix of these sounds pleasant.
export const PENTA = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export function createSfx(audio) {
  const ok = () => audio.ready;
  let noiseBuf = null;
  function noise() {
    const c = audio.ctx;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const n = c.createBufferSource();
    n.buffer = noiseBuf;
    return n;
  }
  function env(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function tone(freq, { type = 'sine', peak = 0.5, attack = 0.005, decay = 0.25, when = 0, slideTo = null } = {}) {
    const c = audio.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + attack + decay);
    env(g, t, peak, attack, decay);
    o.connect(g).connect(audio.group('fx'));
    o.start(t); o.stop(t + attack + decay + 0.05);
    audio.trackFx(o);
    return o;
  }

  return {
    /** A bubbly pop. step picks a note from the pentatonic scale. */
    pop(step = 0) {
      if (!ok()) return;
      const f = PENTA[((step % PENTA.length) + PENTA.length) % PENTA.length];
      tone(f * 2, { decay: 0.11, peak: 0.55, slideTo: f * 0.9 });
      const c = audio.ctx, t = c.currentTime;
      const n = noise(), g = c.createGain(), hp = c.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 1800;
      env(g, t, 0.25, 0.002, 0.05);
      n.connect(hp).connect(g).connect(audio.group('fx'));
      n.start(t); n.stop(t + 0.08);
    },
    tick() { if (ok()) tone(1400, { decay: 0.04, peak: 0.12 }); },
    boing() { if (ok()) tone(180, { type: 'triangle', decay: 0.35, peak: 0.5, slideTo: 520 }); },
    thud() { if (ok()) tone(140, { decay: 0.14, peak: 0.6, slideTo: 60 }); },
    chime(step = 5) { if (ok()) { tone(PENTA[step % PENTA.length] * 2, { decay: 0.7, peak: 0.3 }); tone(PENTA[step % PENTA.length] * 4, { decay: 0.4, peak: 0.1 }); } },
    wobble(n = 0) { if (ok()) tone(220 + n * 60, { type: 'triangle', decay: 0.3, peak: 0.45, slideTo: 330 + n * 90 }); },
    whoosh() {
      if (!ok()) return;
      const c = audio.ctx, t = c.currentTime;
      const n = noise(), g = c.createGain(), bp = c.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.3);
      env(g, t, 0.3, 0.1, 0.3);
      n.connect(bp).connect(g).connect(audio.group('fx'));
      n.start(t); n.stop(t + 0.45);
    },
    fanfare() {
      if (!ok()) return;
      [0, 2, 3, 5].forEach((s, i) => tone(PENTA[s] * 2, { type: 'triangle', decay: i === 3 ? 0.9 : 0.22, peak: 0.4, when: i * 0.13 }));
      [5, 7, 8].forEach((s) => tone(PENTA[s], { decay: 1.0, peak: 0.18, when: 0.39 }));
    },
  };
}
