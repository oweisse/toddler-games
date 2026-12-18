// Audio engine: one AudioContext, three volume groups, a limiter, a voice queue.
// Clips are fetched as plain files and decoded (never <audio> tags), which keeps
// them working from the service worker cache.

import { stretch, clampRate } from './stretch.js';

const CAPS = { quiet: 0.35, normal: 0.7, loud: 1.0 };
const MAX_FX = 12;

export function createAudio() {
  let ctx = null, master, limiter;
  const groups = {};
  const buffers = new Map();   // url -> AudioBuffer | null (missing)
  const paced = new Map();     // url@rate -> the same clip at another speaking speed
  const liveFx = [];
  let voiceNode = null;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC({ latencyHint: 'interactive' });
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
      limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3; limiter.knee.value = 3; limiter.ratio.value = 12;
      limiter.attack.value = 0.003; limiter.release.value = 0.15;
      master = ctx.createGain();
      master.gain.value = CAPS.normal;
      limiter.connect(master).connect(ctx.destination);
      for (const [name, vol] of [['fx', 0.6], ['voice', 0.8], ['music', 0.4]]) {
        groups[name] = ctx.createGain();
        groups[name].gain.value = vol;
        groups[name].connect(limiter);
      }
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  async function load(url) {
    if (buffers.has(url)) return buffers.get(url);
    let buf = null;
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.arrayBuffer();
        buf = await new Promise((ok, fail) => ctx.decodeAudioData(data, ok, fail));
      }
    } catch {}
    buffers.set(url, buf);
    return buf;
  }

  function play(buf, { group = 'fx', gain = 1, rate = 1, when = 0 } = {}) {
    if (!ctx || !buf) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(groups[group]);
    src.start(ctx.currentTime + when);
    src.stopSoft = (t = 0.06) => {
      try {
        g.gain.setTargetAtTime(0, ctx.currentTime, t / 3);
        src.stop(ctx.currentTime + t);
      } catch {}
    };
    return src;
  }

  /** Track a code-made effect so we never have more than MAX_FX at once. */
  function trackFx(node) {
    liveFx.push(node);
    node.addEventListener?.('ended', () => { const i = liveFx.indexOf(node); if (i >= 0) liveFx.splice(i, 1); });
    while (liveFx.length > MAX_FX) { const old = liveFx.shift(); try { old.stop(ctx.currentTime + 0.03); } catch {} }
  }

  /** Speak one clip. A new line replaces the one playing. Returns false if the clip is missing, else its length in seconds. */
  /** The clip at another speed, same pitch. Made once per speed and kept. */
  function atRate(url, buf, rate) {
    rate = Math.round(clampRate(rate) * 20) / 20;
    if (rate === 1) return buf;
    const key = `${url}@${rate}`;
    if (!paced.has(key)) {
      if (paced.size > 400) paced.clear();                 // the grown-up tried many speeds
      const out = stretch(buf.getChannelData(0), buf.sampleRate, rate);
      const b = ctx.createBuffer(1, out.length, buf.sampleRate);
      b.getChannelData(0).set(out);
      paced.set(key, b);
    }
    return paced.get(key);
  }

  async function speak(url, rate = 1) {
    if (!ctx) return false;
    const raw = await load(url);
    if (!raw) return false;
    const buf = atRate(url, raw, rate);
    voiceNode?.stopSoft();
    voiceNode = play(buf, { group: 'voice' });
    if (groups.music) {
      groups.music.gain.setTargetAtTime(0.25, ctx.currentTime, 0.05);
      groups.music.gain.setTargetAtTime(0.5, ctx.currentTime + buf.duration, 0.2);
    }
    return buf.duration || true;      // truthy: how long the clip runs, in seconds
  }

  return {
    unlock, load, play, speak, trackFx,
    get ctx() { return ctx; },
    get ready() { return !!ctx && ctx.state === 'running'; },
    group: (name) => groups[name],
    setCap: (name) => { if (master) master.gain.value = CAPS[name] ?? CAPS.normal; },
    suspend: () => ctx?.suspend().catch(() => {}),
    resume: () => ctx?.resume().catch(() => {}),
    liveCount: () => liveFx.length,
  };
}
