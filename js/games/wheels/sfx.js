// Muddy Wheels sounds, all made in code: three soft rubbing loops (scrub, spray, dryer) whose
// loudness and pitch follow the finger, and a few one-shot honks and whistles in C major.
const NOTE = { C4: 261.63, E4: 329.63, G4: 392.0, A4: 440.0, C5: 523.25, E5: 659.25, G5: 783.99 };

export function createWashSfx(audio) {
  let rig = null;           // the running loops, built on first use
  const ok = () => audio.ready;

  function build() {
    const c = audio.ctx;
    const out = c.createGain();
    out.gain.value = 1;
    out.connect(audio.group('fx'));
    const buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = c.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const gain = (to = out) => { const g = c.createGain(); g.gain.value = 0; g.connect(to); return g; };
    const filter = (type, freq, q = 1) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
    const sources = [noise];
    const osc = (type, freq) => { const o = c.createOscillator(); o.type = type; o.frequency.value = freq; sources.push(o); return o; };

    // scrub: a soft brushing hiss plus a little rubbery squeak
    const scrubG = gain();
    const brush = filter('bandpass', 2600, 1.4);
    noise.connect(brush).connect(scrubG);
    const squeak = osc('triangle', 700), squeakG = c.createGain();
    squeakG.gain.value = 0.22;
    const lfo = osc('sine', 13), lfoG = c.createGain();
    lfoG.gain.value = 45;
    lfo.connect(lfoG).connect(squeak.frequency);
    squeak.connect(squeakG).connect(scrubG);

    // rinse: water spray
    const sprayG = gain();
    const hiss = filter('highpass', 1800, 0.7);
    noise.connect(hiss).connect(sprayG);

    // dry: a low hum with moving air
    const dryG = gain();
    const hum = osc('sawtooth', 98), humLp = filter('lowpass', 420, 0.7), humG = c.createGain();
    humG.gain.value = 0.5;
    hum.connect(humLp).connect(humG).connect(dryG);
    const air = filter('bandpass', 800, 0.6);
    noise.connect(air).connect(dryG);

    for (const s of sources) s.start();
    rig = { c, out, sources, squeak, brush, air, gains: { scrub: scrubG, rinse: sprayG, dry: dryG } };
  }

  const PEAK = { scrub: 0.2, rinse: 0.26, dry: 0.3 };

  /** Call every frame. step is 'scrub' | 'rinse' | 'dry' or null for silence; speed is finger speed in units/s. */
  function set(step, speed = 0) {
    if (!ok()) return;
    if (!rig) { if (!step) return; build(); }
    const t = rig.c.currentTime;
    const k = Math.max(0, Math.min(1, speed / 1600));
    for (const name of Object.keys(rig.gains)) {
      const target = name === step ? PEAK[name] * (0.45 + 0.55 * k) : 0;
      rig.gains[name].gain.setTargetAtTime(target, t, name === step ? 0.04 : 0.09);
    }
    if (step === 'scrub') {
      rig.squeak.frequency.setTargetAtTime(560 + 620 * k, t, 0.05);
      rig.brush.frequency.setTargetAtTime(2000 + 1800 * k, t, 0.05);
    } else if (step === 'dry') rig.air.frequency.setTargetAtTime(650 + 500 * k, t, 0.08);
  }

  function stop() {
    if (!rig) return;
    const { c, out, sources } = rig;
    rig = null;
    try { out.gain.setTargetAtTime(0, c.currentTime, 0.02); } catch {}
    for (const s of sources) { try { s.stop(c.currentTime + 0.12); } catch {} }
    setTimeout(() => { try { out.disconnect(); } catch {} }, 300);
  }

  function tone(freq, { type = 'sine', peak = 0.3, attack = 0.01, hold = 0, decay = 0.25, when = 0, slideTo = null } = {}) {
    if (!ok()) return;
    const c = audio.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + attack + hold + decay);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + decay);
    o.connect(g).connect(audio.group('fx'));
    o.start(t); o.stop(t + attack + hold + decay + 0.05);
    audio.trackFx(o);
  }
  /** A horn: two triangle notes a third apart, like a toy car. */
  const beep = (f, when, len, peak = 0.22) => {
    tone(f, { type: 'triangle', peak, hold: len, decay: 0.08, when });
    tone(f * 1.25, { type: 'triangle', peak: peak * 0.6, hold: len, decay: 0.08, when });
  };

  return {
    set, stop,
    honkSad() { beep(NOTE.E4, 0, 0.16, 0.18); tone(NOTE.C4, { type: 'triangle', peak: 0.2, hold: 0.25, decay: 0.25, when: 0.26, slideTo: NOTE.C4 * 0.84 }); },
    honkHappy() { beep(NOTE.G4, 0, 0.09); beep(NOTE.G4, 0.17, 0.09); beep(NOTE.C5, 0.34, 0.22); },
    siren() { for (let i = 0; i < 6; i++) tone(i % 2 ? NOTE.G4 : NOTE.C5, { peak: 0.2, attack: 0.04, hold: 0.2, decay: 0.08, when: i * 0.3 }); },
    whistle() {
      for (const [when, len] of [[0, 0.22], [0.36, 0.6]]) {
        tone(NOTE.E5, { peak: 0.16, attack: 0.03, hold: len, decay: 0.2, when });
        tone(NOTE.G5, { peak: 0.12, attack: 0.03, hold: len, decay: 0.2, when });
      }
    },
    engine(n = 6, gap = 0.16) { for (let i = 0; i < n; i++) tone(110, { type: 'triangle', peak: 0.28, decay: 0.09, when: i * gap, slideTo: 80 }); },
    propeller() { tone(NOTE.C4, { type: 'triangle', peak: 0.2, attack: 0.3, hold: 0.7, decay: 0.5, slideTo: NOTE.C5 }); },
    trumpet() { tone(NOTE.G4, { type: 'triangle', peak: 0.26, attack: 0.05, hold: 0.25, decay: 0.3, slideTo: NOTE.E5 }); },
    giggle() { [NOTE.E5, NOTE.G5, NOTE.E5, NOTE.G5].forEach((f, i) => tone(f, { peak: 0.16, decay: 0.1, when: i * 0.1 })); },
    shine() { [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C5 * 2].forEach((f, i) => tone(f, { peak: 0.14, decay: 0.5, when: i * 0.07 })); },
  };
}
