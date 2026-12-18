// Animal Band rules, with no DOM or audio: where things are on the stage, what each touch plays,
// the backing loop, how lively the dancer is, song mode and freeze dance.
// One clock (state.t, in seconds) drives everything. The screen feeds it from the audio clock,
// so the sounds this file asks for land exactly on the beat.

export const W = 1180, H = 820;
export const BPM = 100;
export const BEAT = 60 / BPM;          // 0.6 s
export const STEP = BEAT / 4;          // a sixteenth note, 0.15 s
export const MAX_NUDGE = 0.06;         // a drum hit waits at most this long for the next sixteenth
export const LOOK = 0.12;              // sounds of the loop and of a song are asked for this far ahead

export const LEVELS = [{ name: 'Band' }, { name: 'Freeze dance' }];

// --- Notes. Everything free play can make is in C major pentatonic (C D E G A). ---
const G2 = 43, A2 = 45, C3 = 48, F3 = 53, G3 = 55, A3 = 57, B3 = 59;
const C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, A4 = 69, C5 = 72, D5 = 74, E5 = 76;
export const BAR_MIDI = [C4, D4, E4, G4, A4, C5, D5, E5];
export const PENTA_CLASSES = [0, 2, 4, 7, 9];
export const BASS_RUN = [C3, G3, A3, G3, C3, E4 - 12, G3, A3];   // the frog walks through these
export const HORN_RUN = [G4, C5, E5, C5, A4, C5, D5, C5];        // and the duck through these
export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

// --- Layout (stage units) ---
const BAR_W = 120, BAR_GAP = 10, BAR_X0 = 75, BAR_BOTTOM = 800;
export const BARS = BAR_MIDI.map((midi, i) => {
  const h = Math.round(340 - (i * 80) / 7);     // low notes are long bars: 340 down to 260
  return { i, midi, x: BAR_X0 + i * (BAR_W + BAR_GAP), y: BAR_BOTTOM - h, w: BAR_W, h };
});
export const SPOTS = {
  song: { x: 1020, y: 30, w: 130, h: 130 },
  drumLo: { x: 40, y: 318, w: 130, h: 120 },
  drumHi: { x: 185, y: 318, w: 130, h: 120 },
  cymbal: { x: 275, y: 165, w: 130, h: 135 },
  monkey: { x: 50, y: 150, w: 190, h: 160 },
  triangle: { x: 770, y: 175, w: 235, h: 145 },   // the cat and its triangle
  bass: { x: 765, y: 340, w: 190, h: 160 },       // the frog and its bass
  trumpet: { x: 965, y: 340, w: 185, h: 160 },    // the duck and its trumpet
  dancer: { x: 470, y: 160, w: 240, h: 300 },
};
const PAD = 20;
const SPOT_IDS = Object.keys(SPOTS);

function spotAt(x, y, pad) {
  let best = null, bestD = Infinity;
  for (const id of SPOT_IDS) {
    const r = SPOTS[id];
    if (x < r.x - pad || x > r.x + r.w + pad || y < r.y - pad || y > r.y + r.h + pad) continue;
    const d = Math.hypot(x - (r.x + r.w / 2), y - (r.y + r.h / 2));
    if (d < bestD) { bestD = d; best = id; }
  }
  return best;
}
/** The xylophone bar under a point, or -1. The gaps between bars belong to the nearer bar. */
export function barAt(x, y, pad = PAD) {
  const first = BARS[0], last = BARS[BARS.length - 1];
  if (x < first.x - pad || x > last.x + last.w + pad) return -1;
  const i = Math.max(0, Math.min(BARS.length - 1, Math.floor((x - first.x + BAR_GAP / 2) / (BAR_W + BAR_GAP))));
  return y >= BARS[i].y - pad ? i : -1;
}
/** What a touch at (x, y) lands on: {kind:'bar', i} | {kind:'spot', id} | null. */
export function targetAt(x, y) {
  for (const pad of [0, PAD]) {
    const id = spotAt(x, y, pad);
    if (id) return { kind: 'spot', id };
    const i = barAt(x, y, pad);
    if (i >= 0) return { kind: 'bar', i };
  }
  return null;
}

/** Seconds a drum hit at time t should wait so it lands on a sixteenth; 0 when that is too far away. */
export function nudge(t, step = STEP, max = MAX_NUDGE) {
  const d = Math.ceil(t / step - 1e-9) * step - t;
  return d > 1e-9 && d <= max ? d : 0;
}

/** The quiet loop underneath: what sounds on sixteenth number `step`. Two bars, then it repeats. */
const LOOP_BASS = { 0: C3, 8: G2, 16: C3, 24: G2, 30: A2 };
export function backingAt(step) {
  const k = ((step % 32) + 32) % 32, out = [];
  if (LOOP_BASS[k] != null) out.push({ inst: 'loopBass', midi: LOOP_BASS[k] });
  if (k % 2 === 0) out.push({ inst: 'shaker', gain: k % 4 === 2 ? 1 : 0.5 });
  return out;
}

// --- Songs: public-domain children's tunes. A note is [pitch, beats, bar that lights up]. ---
// The lit bar plays the tune's real pitch, so tunes may use F or B, which the bars do not have.
const tune = (id, chords, notes, extra = {}) => ({ id, chords, notes, pickup: 0, ...extra });
const T = 1 / 3;
export const SONGS = [
  tune('twinkle', 'CCFCFCGC', [
    [C4, 1, 0], [C4, 1, 0], [G4, 1, 3], [G4, 1, 3], [A4, 1, 4], [A4, 1, 4], [G4, 2, 3],
    [F4, 1, 3], [F4, 1, 3], [E4, 1, 2], [E4, 1, 2], [D4, 1, 1], [D4, 1, 1], [C4, 2, 0]]),
  tune('macdonald', 'CCFCCGCC', [
    [C5, 1, 5], [C5, 1, 5], [C5, 1, 5], [G4, 1, 3], [A4, 1, 4], [A4, 1, 4], [G4, 2, 3],
    [E5, 1, 7], [E5, 1, 7], [D5, 1, 6], [D5, 1, 6], [C5, 4, 5]]),
  // One beat here is a dotted quarter; the child plays as far as "gently down the stream".
  tune('row', 'CCCCCCGC', [
    [C4, 1, 0], [C4, 1, 0], [C4, 2 * T, 0], [D4, T, 1], [E4, 1, 2],
    [E4, 2 * T, 2], [D4, T, 1], [E4, 2 * T, 2], [F4, T, 3], [G4, 2, 3],
    [C5, T, 5], [C5, T, 5], [C5, T, 5], [G4, T, 3], [G4, T, 3], [G4, T, 3],
    [E4, T, 2], [E4, T, 2], [E4, T, 2], [C4, T, 0], [C4, T, 0], [C4, T, 0],
    [G4, 2 * T, 3], [F4, T, 3], [E4, 2 * T, 2], [D4, T, 1], [C4, 2, 0]], { child: 10 }),
  tune('wheels', 'CCCCGGCC', [
    [G3, 1, 3], [C4, 1, 0], [C4, 0.5, 0], [C4, 0.5, 0], [C4, 1, 0], [E4, 1, 2], [G4, 1, 3], [E4, 1, 2], [C4, 2, 0],
    [D4, 1, 1], [B3, 1, 4], [G3, 2, 3], [G4, 1, 3], [E4, 1, 2], [C4, 2, 0]], { pickup: 1 }),
  tune('yonatan', 'CCGGCGCC', [
    [G4, 1, 3], [E4, 1, 2], [E4, 2, 2], [F4, 1, 3], [D4, 1, 1], [D4, 2, 1],
    [C4, 1, 0], [E4, 1, 2], [G4, 1, 3], [G4, 1, 3], [C4, 4, 0]]),
  tune('mary', 'CCCCGGCC', [
    [E4, 1, 2], [D4, 1, 1], [C4, 1, 0], [D4, 1, 1], [E4, 1, 2], [E4, 1, 2], [E4, 2, 2],
    [D4, 1, 1], [D4, 1, 1], [E4, 1, 2], [D4, 1, 1], [C4, 4, 0]]),
];
const CHORD = { C: { bass: C3, horn: C5 }, F: { bass: F3, horn: A4 }, G: { bass: G3, horn: G4 } };
const COUNT_IN = 2;   // two stick clicks before the band starts

/** The whole band playing a song: [{t (seconds), inst, midi?, bar?, who?, spot?, gain?}] and how long it lasts. */
export function playbackEvents(song) {
  const ev = [];
  for (let i = 0; i < COUNT_IN; i++) ev.push({ t: i, inst: 'stick', who: 'monkey' });
  let b = COUNT_IN;
  for (const [midi, beats, bar] of song.notes) { ev.push({ t: b, inst: 'xylo', midi, bar }); b += beats; }
  const body = COUNT_IN + song.pickup;
  [...song.chords].forEach((c, k) => {
    const t = body + k * 2, ch = CHORD[c], last = k === song.chords.length - 1;
    ev.push({ t, inst: 'bass', midi: ch.bass, who: 'frog', spot: 'bass', gain: 0.8 });
    ev.push({ t, inst: 'drumLo', who: 'monkey', spot: 'drumLo', gain: 0.7 });
    if (!last) {
      ev.push({ t: t + 1, inst: 'bass', midi: ch.bass, who: 'frog', spot: 'bass', gain: 0.6 });
      ev.push({ t: t + 1, inst: 'drumHi', who: 'monkey', spot: 'drumHi', gain: 0.6 });
    }
    if (k % 2 === 1) ev.push({ t, inst: 'triangle', who: 'cat', spot: 'triangle', gain: 0.7 });
    if (k % 2 === 0 || last) ev.push({ t, inst: 'trumpet', midi: last ? C5 : ch.horn, who: 'duck', spot: 'trumpet', gain: 0.6, dur: last ? 0.8 : 0.4 });
    if (last) ev.push({ t, inst: 'cymbal', who: 'monkey', spot: 'cymbal', gain: 0.7 });
  });
  ev.sort((a, c) => a.t - c.t);
  for (const e of ev) e.t *= BEAT;
  return { events: ev, duration: (body + song.chords.length * 2) * BEAT };
}

// --- The dancer ---
export const MOODS = ['sway', 'step', 'jump', 'wild'];
const ENERGY_WINDOW = 2;      // seconds of touches that count
const DROP_EVERY = 0.7;       // winding down: one mood lower this often
const BOW_TIME = 1.8;
/** Touches per second -> mood number. */
export function moodFor(rate) { return rate > 5 ? 3 : rate >= 3 ? 2 : rate > 0 ? 1 : 0; }

const FREEZE_TIME = 3;
const LEARN_TIMEOUT = 30;     // a lit bar nobody touches for this long ends song mode quietly
const NUDGE_FIRST = 12, NUDGE_AGAIN = 20;
const PLAYBACK_GAP = 0.9;     // a breath between the child's last note and the band

export function createBand(rng, { level = 0, songIndex = 0 } = {}) {
  const s = {
    t: 0, level, mode: 'jam',            // jam | learn | playback | freeze
    mood: 0, pose: 'sway', peak: 0, downAt: 0, bowUntil: 0, boostUntil: 0,
    touches: [], nextNudge: NUDGE_FIRST,
    nextStep: 1, bassN: 0, hornN: 0, monkeyN: 0,
    songIndex, song: null, step: 0, lit: -1, litAt: 0, play: null,
    freezeIn: rng.range(12, 18), freezeLeft: 0,
  };
  const rate = () => s.touches.length / ENERGY_WINDOW;
  const sound = (inst, extra = {}) => ({ type: 'sound', in: 0, gain: 1, by: 'child', inst, ...extra });

  function setPose(ev, pose) {
    if (pose !== s.pose) { s.pose = pose; ev.push({ type: 'pose', pose }); }
  }
  function endSong(ev, done) {
    ev.push({ type: 'songEnd', done, song: s.song?.id });
    s.mode = 'jam'; s.song = null; s.lit = -1; s.play = null;
    s.nextNudge = s.t + NUDGE_FIRST;
  }
  function pressSong(ev) {
    if (s.mode === 'jam') {
      s.song = SONGS[s.songIndex++ % SONGS.length];
      s.mode = 'learn'; s.step = 0; s.lit = s.song.notes[0][2]; s.litAt = s.t;
      ev.push({ type: 'songStart', song: s.song.id, bar: s.lit });
    } else if (s.mode === 'learn') endSong(ev, false);
    else ev.push({ type: 'bounce' });
    return ev;
  }
  function playBar(ev, i) {
    if (s.mode === 'learn' && i === s.lit) {
      ev.push(sound('xylo', { midi: s.song.notes[s.step][0], bar: i, song: true }));
      s.step++; s.litAt = s.t;
      const count = s.song.child ?? s.song.notes.length;
      if (s.step >= count) {
        s.lit = -1; s.mode = 'playback';
        s.play = { ...playbackEvents(s.song), i: 0, t0: s.t + PLAYBACK_GAP };
        ev.push({ type: 'learned', song: s.song.id });
      } else {
        s.lit = s.song.notes[s.step][2];
        ev.push({ type: 'lit', bar: s.lit });
      }
    } else ev.push(sound('xylo', { midi: BAR_MIDI[i], bar: i }));
  }

  /** One touch on a target from targetAt() (or null for empty stage). Returns what happens. */
  function touch(tg) {
    const ev = [];
    s.nextNudge = s.t + NUDGE_FIRST;
    if (!tg) { ev.push({ type: 'miss' }); return ev; }
    if (s.mode === 'freeze') { ev.push({ type: 'muted', target: tg }); return ev; }   // no penalty, just hush
    if (tg.kind === 'spot' && tg.id === 'song') return pressSong(ev);
    s.touches.push(s.t);
    if (tg.kind === 'bar') playBar(ev, tg.i);
    else if (tg.id === 'dancer') ev.push({ type: 'twirl' });
    else if (tg.id === 'bass') ev.push(sound('bass', { midi: BASS_RUN[s.bassN++ % BASS_RUN.length], who: 'frog', spot: 'bass' }));
    else if (tg.id === 'trumpet') ev.push(sound('trumpet', { midi: HORN_RUN[s.hornN++ % HORN_RUN.length], who: 'duck', spot: 'trumpet' }));
    else if (tg.id === 'triangle') ev.push(sound('triangle', { who: 'cat', spot: 'triangle' }));
    else {
      // Drums and cymbal: nudged onto the beat. Touching the monkey itself plays the two drums in turn.
      const id = tg.id === 'monkey' ? (s.monkeyN++ % 2 ? 'drumLo' : 'drumHi') : tg.id;
      ev.push(sound(id, { in: nudge(s.t), who: 'monkey', spot: id }));
    }
    updateMood(ev);
    return ev;
  }

  function updateMood(ev) {
    while (s.touches.length && s.touches[0] < s.t - ENERGY_WINDOW) s.touches.shift();
    if (s.mode === 'freeze') return setPose(ev, 'freeze');
    let want = moodFor(rate());
    if (s.mode === 'playback' || s.t < s.boostUntil) want = Math.max(want, 2);
    if (want > s.mood) { s.mood = want; s.downAt = s.t + DROP_EVERY; s.bowUntil = 0; }
    else if (want < s.mood && s.t >= s.downAt) {
      s.mood--; s.downAt = s.t + DROP_EVERY;
      if (s.mood === 0 && s.peak >= 2) s.bowUntil = s.t + BOW_TIME;     // after a real dance: take a bow
      if (s.mood === 0) s.peak = 0;
    } else if (want === s.mood) s.downAt = s.t + DROP_EVERY;
    s.peak = Math.max(s.peak, s.mood);
    setPose(ev, s.mood === 0 && s.t < s.bowUntil ? 'bow' : MOODS[s.mood]);
  }

  function update(dt) {
    const ev = [];
    s.t += dt;

    // The quiet loop plays whenever the band is free.
    const loopOn = s.mode === 'jam' || s.mode === 'learn';
    if (!loopOn || s.nextStep * STEP < s.t - STEP) s.nextStep = Math.ceil((s.t + (loopOn ? 0 : LOOK)) / STEP);
    while (loopOn && s.nextStep * STEP < s.t + LOOK) {
      for (const b of backingAt(s.nextStep)) ev.push({ type: 'sound', by: 'loop', gain: 1, ...b, in: Math.max(0, s.nextStep * STEP - s.t) });
      s.nextStep++;
    }

    if (s.mode === 'playback') {
      const p = s.play;
      while (p.i < p.events.length && p.t0 + p.events[p.i].t < s.t + LOOK) {
        const e = p.events[p.i++];
        ev.push({ type: 'sound', by: 'band', gain: 1, ...e, in: Math.max(0, p.t0 + e.t - s.t) });
      }
      if (s.t >= p.t0 + p.duration) {
        endSong(ev, true);
        s.mood = 0; s.peak = 0; s.touches.length = 0; s.bowUntil = s.t + BOW_TIME;
      }
    } else if (s.mode === 'learn' && s.t - s.litAt > LEARN_TIMEOUT) endSong(ev, false);

    if (s.mode === 'freeze') {
      s.freezeLeft -= dt;
      if (s.freezeLeft <= 0) {
        s.mode = 'jam'; s.freezeIn = rng.range(20, 32); s.boostUntil = s.t + 2.5; s.nextNudge = s.t + NUDGE_FIRST;
        ev.push({ type: 'unfreeze' });
      }
    } else if (s.level >= 1 && s.mode === 'jam' && s.mood > 0) {
      s.freezeIn -= dt;                      // only counts down while the child is playing
      if (s.freezeIn <= 0) { s.mode = 'freeze'; s.freezeLeft = FREEZE_TIME; s.touches.length = 0; s.mood = 0; s.peak = 0; ev.push({ type: 'freeze' }); }
    }

    if (loopOn && s.mode !== 'freeze' && s.t >= s.nextNudge) {
      s.nextNudge = s.t + NUDGE_AGAIN;
      ev.push({ type: 'nudge', bar: s.lit >= 0 ? s.lit : rng.int(0, BARS.length - 1) });
    }
    updateMood(ev);
    return ev;
  }

  return { state: s, touch, update, rate };
}
