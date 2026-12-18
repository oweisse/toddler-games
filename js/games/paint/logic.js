// Paint and Stamp rules and geometry. No DOM or audio here, so it runs in Node tests.

export const W = 1180, H = 820;
export const LINE_W = 34;          // paint line width, stage units
export const MIN_STEP = 3;         // moves shorter than this do not add a point

// --- Layout ---------------------------------------------------------------
export const BTN = 104, GAP = 12, EDGE = 30, TOP = 170, SPONGE = 130;
export const HIT_PAD = GAP / 2;    // hit areas grow by this, so the gaps between buttons are covered too
// Places that belong to the app: the home button corner and the two parent-gesture corners.
export const HOME_ZONE = { x: 0, y: 0, w: 170, h: 170 };
export const GATE_ZONES = [{ x: W - 130, y: 0, w: 130, h: 130 }, { x: 0, y: H - 130, w: 130, h: 130 }];

export const POTS = [
  { id: 'red', color: '#ef5350' }, { id: 'orange', color: '#ff9838' },
  { id: 'yellow', color: '#ffd23f' }, { id: 'green', color: '#5cc46a' },
  { id: 'blue', color: '#4a9df0' }, { id: 'purple', color: '#9b6be0' },
  { id: 'rainbow', color: null },
];
export const RAINBOW = POTS.length - 1;

export const STAMP_SETS = {
  animals: ['cow', 'pig', 'duck', 'cat', 'frog', 'lion'],
  vehicles: ['car', 'train', 'firetruck', 'airplane', 'digger', 'tractor'],
  shapes: ['star', 'heart', 'circle', 'flower', 'moon', 'cloud'],
};
export const SET_ORDER = ['animals', 'vehicles', 'shapes'];
export const PAGES = ['fish', 'car', 'house', 'cat'];
// The picture buttons along the bottom, in order: empty board, the four outlines, the mirror board.
export const CHOICES = [
  { id: 'none', page: null, mirror: false }, { id: 'fish', page: 'fish', mirror: false },
  { id: 'car', page: 'car', mirror: false }, { id: 'house', page: 'house', mirror: false },
  { id: 'cat', page: 'cat', mirror: false }, { id: 'mirror', page: null, mirror: true },
];
export const CHOICE_W = 96;
export const choiceOf = (mode) => Math.max(0, CHOICES.findIndex((c) => c.page === mode.page && c.mirror === mode.mirror));

/** Button rectangles: two columns of pots on the left, two of stamps on the right, sponge bottom-right. */
export function layout() {
  const step = BTN + GAP;
  const pots = [], stamps = [];
  for (let i = 0; i < 6; i++) {
    pots.push({ kind: 'pot', i, x: EDGE + (i % 2) * step, y: TOP + Math.floor(i / 2) * step, w: BTN, h: BTN });
    stamps.push({ kind: 'stamp', i, x: W - EDGE - BTN - (1 - (i % 2)) * step, y: TOP + Math.floor(i / 2) * step, w: BTN, h: BTN });
  }
  pots.push({ kind: 'pot', i: RAINBOW, x: EDGE + step / 2, y: TOP + 3 * step, w: BTN, h: BTN });
  const swap = { kind: 'swap', i: 0, x: W - EDGE - BTN - step / 2, y: TOP + 3 * step, w: BTN, h: BTN };
  const save = { kind: 'save', i: 0, x: W - 130 - 12 - 88, y: 36, w: 88, h: 88 };
  const sponge = { kind: 'sponge', i: 0, x: W - EDGE - SPONGE, y: H - EDGE - SPONGE, w: SPONGE, h: SPONGE };
  const rowW = CHOICES.length * CHOICE_W + (CHOICES.length - 1) * GAP;
  const choices = CHOICES.map((c, i) => ({ kind: 'choice', i, x: (W - rowW) / 2 + i * (CHOICE_W + GAP), y: H - EDGE - CHOICE_W, w: CHOICE_W, h: CHOICE_W }));
  return { pots, stamps, swap, save, sponge, choices, all: [...pots, ...stamps, swap, save, sponge, ...choices] };
}

/** The button under a point, or null. */
export function hitButton(x, y, L = layout()) {
  for (const b of L.all) {
    if (x >= b.x - HIT_PAD && x <= b.x + b.w + HIT_PAD && y >= b.y - HIT_PAD && y <= b.y + b.h + HIT_PAD) return b;
  }
  return null;
}

// --- Stroke smoothing -----------------------------------------------------
// A stroke is a chain of quadratic curves that join at the midpoints between
// touch points; each touch point is the control point of one curve.
// A segment is { x0, y0, cx, cy, x1, y1 }. A dot has all three points equal.
const seg = (x0, y0, cx, cy, x1, y1) => ({ x0, y0, cx, cy, x1, y1 });

export function strokeStart(x, y) {
  return { stroke: { n: 1, px: x, py: y, mx: x, my: y }, segs: [seg(x, y, x, y, x, y)] };
}

export function strokeExtend(s, x, y) {
  if (Math.hypot(x - s.px, y - s.py) < MIN_STEP) return [];
  const mx = (s.px + x) / 2, my = (s.py + y) / 2;
  const out = s.n === 1
    ? [seg(s.px, s.py, (s.px + mx) / 2, (s.py + my) / 2, mx, my)]
    : [seg(s.mx, s.my, s.px, s.py, mx, my)];
  s.n++; s.px = x; s.py = y; s.mx = mx; s.my = my;
  return out;
}

/** The last half step, from the last midpoint to where the finger lifted. */
export function strokeEnd(s) {
  if (s.n < 2) return [];
  return [seg(s.mx, s.my, (s.mx + s.px) / 2, (s.my + s.py) / 2, s.px, s.py)];
}

export const isDot = (g) => g.x0 === g.x1 && g.y0 === g.y1 && g.x0 === g.cx && g.y0 === g.cy;

// --- Mirror mode ------------------------------------------------------------
export const mirrorX = (x) => W - x;
export const mirrorSeg = (g) => seg(W - g.x0, g.y0, W - g.cx, g.cy, W - g.x1, g.y1);

// --- Rainbow pot ------------------------------------------------------------
/** Hue (0 to 360) for a position: one full rainbow about every 800 units of diagonal travel. */
export const rainbowHue = (x, y) => ((((x + y) * 0.45) % 360) + 360) % 360;
export const rainbowColor = (x, y) => `hsl(${Math.round(rainbowHue(x, y))} 90% 55%)`;

// --- Stamps -----------------------------------------------------------------
export const STAMP_ANGLE = 15, STAMP_MIN = 110, STAMP_MAX = 150, TRAIL_STEP = 90;

export function stampPlacement(rng, x, y) {
  return { x, y, angle: rng.range(-STAMP_ANGLE, STAMP_ANGLE), size: rng.range(STAMP_MIN, STAMP_MAX) };
}

export const trailStart = (x, y) => ({ x, y, left: TRAIL_STEP });

/** Move the trail to (x, y); returns the points where a stamp falls, one every TRAIL_STEP of travel. */
export function trailAdvance(t, x, y) {
  const out = [];
  let d = Math.hypot(x - t.x, y - t.y);
  while (d >= t.left && d > 0) {
    const k = t.left / d;
    t.x += (x - t.x) * k; t.y += (y - t.y) * k;
    out.push({ x: t.x, y: t.y });
    d -= t.left;
    t.left = TRAIL_STEP;
  }
  t.left -= d; t.x = x; t.y = y;
  return out;
}

// --- What kind of board opens -------------------------------------------------
/** One time in three a coloring page, one time in five mirror mode, never both. */
export function chooseMode(rng) {
  const r = rng.next();
  if (r < 1 / 3) return { page: PAGES[Math.min(PAGES.length - 1, Math.floor(rng.next() * PAGES.length))], mirror: false };
  if (r < 1 / 3 + 1 / 5) return { page: null, mirror: true };
  return { page: null, mirror: false };
}

/** Stamp sets take turns: a random one the first time, then the next in order. */
export function nextStampSet(rng, last = null) {
  const i = SET_ORDER.indexOf(last);
  return i < 0 ? rng.pick(SET_ORDER) : SET_ORDER[(i + 1) % SET_ORDER.length];
}

// --- The sponge ---------------------------------------------------------------
export const WIPE_TIME = 1.2, WIPE_W = 300;
const WIPE_ROWS = [H - 137, H / 2, 137], WIPE_OVER = 170;

/** Sponge center at k (0 to 1): three sweeps, bottom to top, starting from the right. */
export function wipePos(k) {
  const u = Math.max(0, Math.min(1, k)) * WIPE_ROWS.length;
  const row = Math.min(WIPE_ROWS.length - 1, Math.floor(u));
  const f = u - row;
  const a = W + WIPE_OVER, b = -WIPE_OVER;
  return { x: row % 2 === 0 ? a + (b - a) * f : b + (a - b) * f, y: WIPE_ROWS[row], row };
}

/** A finger that has rested (a palm) paints again only after it clearly travels. */
export const PALM_ESCAPE = 60;
export const shouldPaint = (p) => !p.resting || Math.hypot(p.x - p.startX, p.y - p.startY) > PALM_ESCAPE;

// --- The board: turns pointer events into things to draw ---------------------
// The board opens empty; the child picks a picture with the buttons, and the sponge keeps it.
export function createPaint(rng, { mode = { page: null, mirror: false }, reroll = false } = {}) {
  const L = layout();
  const state = {
    tool: 'paint', pot: rng.int(0, 5), stamp: -1, mode, wipe: null,
    pointers: new Map(), strokes: 0, stamps: 0, wipes: 0,
  };

  function down(id, x, y) {
    const b = hitButton(x, y, L);
    if (b) {
      state.pointers.set(id, { kind: 'ui' });
      if (b.kind === 'pot') { state.tool = 'paint'; state.pot = b.i; return [{ type: 'pot', i: b.i }]; }
      if (b.kind === 'stamp') { state.tool = 'stamp'; state.stamp = b.i; return [{ type: 'pick', i: b.i }]; }
      if (b.kind === 'swap') return [{ type: 'swap' }];
      if (b.kind === 'save') return [{ type: 'save' }];
      if (b.kind === 'choice') { const c = CHOICES[b.i]; state.mode = { page: c.page, mirror: c.mirror }; return [{ type: 'choice', i: b.i }]; }
      if (state.wipe) return [{ type: 'busy' }];
      state.wipe = { t: 0, ...wipePos(0) };
      state.wipes++;
      return [{ type: 'wipeStart', x: state.wipe.x, y: state.wipe.y }];
    }
    if (state.tool === 'stamp') {
      state.pointers.set(id, { kind: 'trail', trail: trailStart(x, y), i: state.stamp });
      state.stamps++;
      return [{ type: 'stamp', id, i: state.stamp, first: true, ...stampPlacement(rng, x, y) }];
    }
    const { stroke, segs } = strokeStart(x, y);
    state.pointers.set(id, { kind: 'stroke', stroke, pot: state.pot });
    state.strokes++;
    return [{ type: 'strokeStart', id, x, y }, { type: 'paint', id, pot: state.pot, segs }];
  }

  function move(id, x, y) {
    const p = state.pointers.get(id);
    if (!p || p.kind === 'ui') return [];
    if (p.kind === 'trail') {
      const pts = trailAdvance(p.trail, x, y);
      state.stamps += pts.length;
      return pts.map((q) => ({ type: 'stamp', id, i: p.i, first: false, ...stampPlacement(rng, q.x, q.y) }));
    }
    const segs = strokeExtend(p.stroke, x, y);
    return segs.length ? [{ type: 'paint', id, pot: p.pot, segs }] : [];
  }

  function up(id) {
    const p = state.pointers.get(id);
    state.pointers.delete(id);
    if (!p || p.kind !== 'stroke') return [];
    const segs = strokeEnd(p.stroke);
    return segs.length ? [{ type: 'paint', id, pot: p.pot, segs }] : [];
  }

  function update(dt) {
    const w = state.wipe;
    if (!w) return [];
    const from = { x: w.x, y: w.y, row: w.row };
    w.t = Math.min(WIPE_TIME, w.t + dt);
    const to = wipePos(w.t / WIPE_TIME);
    Object.assign(w, to);
    const out = [];
    // Between sweeps the sponge jumps rows off screen: finish the old row, then start the new one.
    if (to.row !== from.row) {
      const end = wipePos((from.row + 1) / WIPE_ROWS.length - 1e-9);
      out.push({ type: 'wipe', x0: from.x, y0: from.y, x1: end.x, y1: end.y });
      const start = wipePos(to.row / WIPE_ROWS.length);
      out.push({ type: 'wipe', x0: start.x, y0: start.y, x1: to.x, y1: to.y });
    } else out.push({ type: 'wipe', x0: from.x, y0: from.y, x1: to.x, y1: to.y });
    if (w.t >= WIPE_TIME) {
      state.wipe = null;
      if (reroll) state.mode = chooseMode(rng);
      out.push({ type: 'wipeEnd', mode: state.mode });
    }
    return out;
  }

  return { state, layout: L, down, move, up, update };
}
