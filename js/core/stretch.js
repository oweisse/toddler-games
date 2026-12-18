// Changes how fast a spoken clip runs without changing the voice's pitch (the "WSOLA" method):
// the clip is cut into short overlapping pieces which are laid down again closer together or
// further apart, each one nudged a little so its waves line up with the piece before it.
// No DOM and no audio objects in here, so it can be tested in Node.

export const MIN_RATE = 0.5, MAX_RATE = 2;
export const clampRate = (r) => (Number.isFinite(+r) ? Math.max(MIN_RATE, Math.min(MAX_RATE, +r)) : 1);

/** samples: Float32Array (mono). rate 2 = twice as fast, 0.5 = half speed. Returns a new Float32Array. */
export function stretch(samples, sampleRate, rate) {
  rate = clampRate(rate);
  const n = samples.length;
  const win = Math.round(sampleRate * 0.03) & ~1;         // 30 ms pieces
  if (Math.abs(rate - 1) < 0.01 || n < win * 2) return samples.slice();
  const hop = win / 2;                                    // pieces are laid down half a piece apart
  const seek = Math.round(sampleRate * 0.012);            // how far a piece may be nudged
  const step = Math.max(1, Math.round(sampleRate / 11025));    // compare every few samples only: fast, and plenty for speech
  const outLen = Math.max(win, Math.round(n / rate));
  const out = new Float32Array(outLen + win);
  const hann = new Float32Array(win);
  for (let i = 0; i < win; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / win);
  const at = (i) => (i >= 0 && i < n ? samples[i] : 0);

  let pos = 0;                                            // where the last piece was taken from
  for (let k = 0; k * hop < outLen; k++) {
    let from = Math.round(k * hop * rate);
    if (k > 0) {
      // The piece that would follow the last one naturally starts at pos + hop: find the spot near `from` most like it.
      const want = pos + hop;
      let best = 0, bestScore = -Infinity;
      for (let d = -seek; d <= seek; d += step) {
        const start = from + d;
        if (start < 0 || start + win > n + win) continue;
        let score = 0;
        for (let i = 0; i < win; i += step) score += at(want + i) * at(start + i);
        if (score > bestScore) { bestScore = score; best = d; }
      }
      from += best;
    }
    pos = from;
    const o = k * hop;
    for (let i = 0; i < win; i++) out[o + i] += at(from + i) * hann[i];
  }
  // The first half piece has no partner to overlap with: undo its fade-in.
  for (let i = 0; i < hop; i++) { const w = hann[i]; if (w > 0.05) out[i] /= w; else out[i] = at(i); }
  return out.subarray(0, outLen);
}
