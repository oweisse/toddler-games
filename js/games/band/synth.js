// The band's instruments, made in code with Web Audio (no files, so a touch sounds at once).
// Everything is tuned from note numbers, so whatever is played stays in one key.
// Many notes at once are turned down a little each and the oldest fade out, so ten fingers never crackle.
import { midiToFreq } from './logic.js';

const MAX_VOICES = 22;

export function createBandSynth(audio) {
  let inst = null, back = null, noiseBuf = null, muted = false;
  const live = [];   // {g, end}

  function setup() {
    if (!audio.ready) return false;
    if (!inst) {
      const c = audio.ctx;
      inst = c.createGain(); inst.connect(audio.group('fx'));
      back = c.createGain(); back.connect(audio.group('music'));
    }
    return true;
  }
  function noise() {
    const c = audio.ctx;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const n = c.createBufferSource();
    n.buffer = noiseBuf;
    n.loop = true;
    return n;
  }
  /** A gain node for one note. Thins out the crowd: quieter when busy, oldest notes fade first. */
  function voice(t, length, dest = inst) {
    const c = audio.ctx, now = c.currentTime;
    for (let i = live.length - 1; i >= 0; i--) if (live[i].end < now) live.splice(i, 1);
    while (live.length >= MAX_VOICES) {
      const old = live.shift();
      try { old.g.gain.cancelScheduledValues(now); old.g.gain.setTargetAtTime(0, now, 0.012); } catch {}
    }
    const g = c.createGain();
    g.gain.value = 0;
    g.connect(dest);
    if (dest === inst) live.push({ g, end: t + length });
    return g;
  }
  const crowd = () => 1 / Math.sqrt(1 + live.length / 4);
  /** Quick attack, smooth exponential decay. */
  function pluck(g, t, peak, attack, decay) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }
  function osc(type, freq, t, stopAt, dest) {
    const o = audio.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.connect(dest);
    o.start(t); o.stop(stopAt);
    return o;
  }
  function hiss(t, length, peak, filterType, freq, dest, q = 0.8) {
    const c = audio.ctx, n = noise(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q;
    pluck(g, t, peak, 0.002, length);
    n.connect(f).connect(g).connect(dest);
    n.start(t, Math.random() * 0.5); n.stop(t + length + 0.05);
  }

  const I = {
    /** Wooden bar: a sine, a soft overtone two octaves up, and a tiny mallet click. */
    xylo(midi, t, gain) {
      const f = midiToFreq(midi), k = gain * crowd();
      const g = voice(t, 0.75);
      pluck(g, t, 0.42 * k, 0.003, 0.62);
      osc('sine', f, t, t + 0.75, g);
      const g2 = audio.ctx.createGain();
      pluck(g2, t, 0.22, 0.002, 0.12);
      g2.connect(g);
      osc('sine', f * 4, t, t + 0.2, g2);
      hiss(t, 0.02, 0.1 * k, 'bandpass', 2600, inst, 1.2);
    },
    /** The frog's bass: a round low note that slides up into place. Boing! */
    bass(midi, t, gain) {
      const f = midiToFreq(midi), k = gain * crowd();
      const g = voice(t, 0.6);
      pluck(g, t, 0.5 * k, 0.008, 0.5);
      for (const [type, mult, vol] of [['triangle', 1, 1], ['sine', 2, 0.35]]) {
        const v = audio.ctx.createGain();
        v.gain.value = vol;
        v.connect(g);
        const o = osc(type, f * mult * 0.55, t, t + 0.6, v);
        o.frequency.exponentialRampToValueAtTime(f * mult * 1.04, t + 0.07);
        o.frequency.exponentialRampToValueAtTime(f * mult, t + 0.16);
      }
    },
    /** The duck's trumpet: a soft, rounded toot. */
    trumpet(midi, t, gain, dur = 0.26) {
      const c = audio.ctx, f = midiToFreq(midi), k = gain * crowd();
      const len = dur * 1 + 0.2;
      const g = voice(t, len);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 0.9;
      lp.frequency.setValueAtTime(500, t);
      lp.frequency.exponentialRampToValueAtTime(1700, t + 0.05);
      lp.frequency.exponentialRampToValueAtTime(1100, t + dur);
      lp.connect(g);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.17 * k, t + 0.03);
      g.gain.setValueAtTime(0.15 * k, t + dur);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.14);
      osc('sawtooth', f, t, t + len, lp);
      osc('sawtooth', f * 1.004, t, t + len, lp);
    },
    /** The cat's triangle: a long, soft ting (C and G, very high). */
    triangle(_m, t, gain) {
      const k = gain * crowd();
      const g = voice(t, 1.3);
      pluck(g, t, 0.13 * k, 0.002, 1.2);
      osc('sine', midiToFreq(96), t, t + 1.3, g);
      const g2 = audio.ctx.createGain();
      g2.gain.value = 0.45; g2.connect(g);
      osc('sine', midiToFreq(103), t, t + 1.3, g2);
      osc('sine', midiToFreq(108) * 1.003, t, t + 1.3, g2);
    },
    drumLo(_m, t, gain) {
      const k = gain * crowd();
      const g = voice(t, 0.3);
      pluck(g, t, 0.75 * k, 0.003, 0.24);
      const o = osc('sine', 165, t, t + 0.3, g);
      o.frequency.exponentialRampToValueAtTime(midiToFreq(36), t + 0.13);   // lands on a low C
      hiss(t, 0.015, 0.12 * k, 'lowpass', 900, inst);
    },
    drumHi(_m, t, gain) {
      const k = gain * crowd();
      const g = voice(t, 0.22);
      pluck(g, t, 0.5 * k, 0.002, 0.16);
      const o = osc('sine', 300, t, t + 0.22, g);
      o.frequency.exponentialRampToValueAtTime(midiToFreq(55), t + 0.09);   // lands on G
      hiss(t, 0.1, 0.16 * k, 'bandpass', 1900, inst, 0.7);
    },
    cymbal(_m, t, gain) {
      const k = gain * crowd();
      hiss(t, 0.7, 0.16 * k, 'highpass', 5200, inst);
      hiss(t, 0.25, 0.08 * k, 'bandpass', 3200, inst, 0.6);
    },
    stick(_m, t, gain) {
      const g = voice(t, 0.08);
      pluck(g, t, 0.3 * gain, 0.001, 0.05);
      osc('sine', midiToFreq(84), t, t + 0.08, g);
      hiss(t, 0.012, 0.08 * gain, 'bandpass', 2400, inst, 1.5);
    },
    // --- the quiet loop underneath ---
    loopBass(midi, t, gain) {
      const f = midiToFreq(midi);
      const g = voice(t, 0.4, back);
      pluck(g, t, 0.5 * gain, 0.01, 0.34);
      osc('triangle', f, t, t + 0.4, g);
      const g2 = audio.ctx.createGain();
      g2.gain.value = 0.3; g2.connect(g);
      osc('sine', f * 2, t, t + 0.4, g2);
    },
    shaker(_m, t, gain) { hiss(t, 0.035, 0.14 * gain, 'highpass', 6500, back); },
  };

  return {
    /** Play an instrument `when` seconds from now (0 = this instant). */
    play(name, midi, when = 0, gain = 1, dur) {
      if (muted || !I[name] || !setup()) return;
      I[name](midi, audio.ctx.currentTime + Math.max(0, when), gain, dur);
    },
    /** Hush everything, tails included (freeze dance), or let it play again. */
    setMuted(on) {
      muted = on;
      if (!inst) return;
      const t = audio.ctx.currentTime;
      for (const bus of [inst, back]) { bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(on ? 0 : 1, t, on ? 0.03 : 0.01); }
    },
    liveCount: () => live.length,
    dispose() {
      if (!inst) return;
      const t = audio.ctx.currentTime, a = inst, b = back;
      for (const bus of [a, b]) bus.gain.setTargetAtTime(0, t, 0.03);
      setTimeout(() => { try { a.disconnect(); b.disconnect(); } catch {} }, 300);
      inst = back = null;
      live.length = 0;
    },
  };
}
