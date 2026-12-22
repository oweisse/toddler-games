// Count 1–9 game rules. No DOM and no audio in here, so it can be tested in Node.
//
// Tiles 1..N are placed in shuffled order on the stage. The game always asks for
// each number in order 1..N. Touching the target tile paints it and advances;
// touching a wrong unpainted tile wiggles it; after two wrong touches or an idle
// pause, the right tile hints. Nothing can be failed.

export const W = 1180, H = 820;
export const LEVELS = [
  { name: '1–3', max: 3 },
  { name: '1–5', max: 5 },
  { name: '1–9', max: 9 },
];
export const DEFAULT_LEVEL = 2;    // starts directly on 1–9 unless changed
export const HIT_PAD = 8;
export const HINT_WRONGS = 2;      // wrong taps before the target tile hints
export const IDLE_HINT = 8;        // seconds without a touch before hinting + repeating
export const LOCK_TIME = 0.45;     // seconds at round start when stray touches are ignored
export const PARTY_TIME = 3.2;     // seconds of finale dance before a fresh board
export const UP_AFTER = 3;         // clean rounds before stepping up a level
export const DOWN_AFTER = 2;       // rounds in a row with heavy help before stepping down
export const HEAVY_WRONGS = 4;     // wrong taps in one round that count as needing help

// Protected app zones: home button (top-left), top-right and bottom-left parent corners, top-center speaker.
export const SAFE_ZONES = {
  'home button': { x: 0, y: 0, w: 170, h: 170 },
  'top-right corner': { x: W - 130, y: 0, w: 130, h: 130 },
  'bottom-left corner': { x: 0, y: H - 130, w: 130, h: 130 },
  'speaker button': { x: 530, y: 20, w: 120, h: 112 },
};

/** Tile rectangles for `count` tiles (3, 5, or 9), centered and clear of all app zones. */
export function tileRects(count) {
  if (count <= 3) {
    const w = 260, h = 270, gap = 36;
    const total = count * w + (count - 1) * gap;
    const x0 = (W - total) / 2, y0 = 290;
    return Array.from({ length: count }, (_, i) => ({ x: x0 + i * (w + gap), y: y0, w, h }));
  }
  if (count <= 5) {
    const w = 236, h = 230, gx = 32, gy = 30;
    const topN = 3, botN = count - topN;
    const topX = (W - (topN * w + (topN - 1) * gx)) / 2;
    const botX = (W - (botN * w + (botN - 1) * gx)) / 2;
    const y0 = 190;
    const out = [];
    for (let i = 0; i < topN; i++) out.push({ x: topX + i * (w + gx), y: y0, w, h });
    for (let i = 0; i < botN; i++) out.push({ x: botX + i * (w + gx), y: y0 + h + gy, w, h });
    return out;
  }
  const cols = 3, w = 230, h = 200, gx = 28, gy = 22;
  const x0 = (W - (cols * w + (cols - 1) * gx)) / 2, y0 = 146;
  return Array.from({ length: count }, (_, i) => ({
    x: x0 + (i % cols) * (w + gx),
    y: y0 + Math.floor(i / cols) * (h + gy),
    w, h,
  }));
}

const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const inside = (r, x, y, pad = HIT_PAD) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** Checks layout rules for all levels. Returns a list of problems (empty when fine). */
export function layoutProblems(rects, { margin = 30, minW = 180, minH = 170 } = {}) {
  const bad = [];
  rects.forEach((r, i) => {
    if (r.w < minW || r.h < minH) bad.push(`tile ${i}: smaller than ${minW}x${minH}`);
    if (r.x < margin || r.y < margin || r.x + r.w > W - margin || r.y + r.h > H - margin) bad.push(`tile ${i}: inside outer ${margin} margin`);
    for (const [name, z] of Object.entries(SAFE_ZONES)) if (overlap(r, z)) bad.push(`tile ${i}: overlaps ${name}`);
    for (const o of rects.slice(i + 1)) {
      if (overlap(r, o)) bad.push(`tile ${i}: overlaps another tile`);
    }
  });
  return bad;
}

/** Dice / subitizing dot coordinates in a 0..100 x 0..100 box for numbers 1..9. */
export const DOT_POS = {
  1: [[50, 50]],
  2: [[28, 30], [72, 70]],
  3: [[24, 24], [50, 50], [76, 76]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[24, 24], [76, 24], [50, 50], [24, 76], [76, 76]],
  6: [[28, 22], [72, 22], [28, 50], [72, 50], [28, 78], [72, 78]],
  7: [[24, 20], [76, 20], [24, 50], [50, 50], [76, 50], [24, 80], [76, 80]],
  8: [[22, 22], [50, 22], [78, 22], [36, 50], [64, 50], [22, 78], [50, 78], [78, 78]],
  9: [[22, 22], [50, 22], [78, 22], [22, 50], [50, 50], [78, 50], [22, 78], [50, 78], [78, 78]],
};

export function createNumbers(rng, { fixedLevel, startLevel = DEFAULT_LEVEL } = {}) {
  const clamp = (n) => Math.max(0, Math.min(LEVELS.length - 1, n));
  const fixed = Number.isInteger(fixedLevel) ? clamp(fixedLevel) : undefined;
  const s = {
    level: fixed ?? clamp(Number.isInteger(startLevel) ? startLevel : DEFAULT_LEVEL),
    phase: 'play',          // play | party
    tiles: [],              // [{ n, x, y, w, h, done }]
    order: [],              // target sequence of numbers to press
    step: 0,                // index into order
    wrongsOnStep: 0,
    roundWrongs: 0,
    rounds: 0,
    clean: 0,
    hardRun: 0,
    idle: 0,
    lock: 0,
    partyT: 0,
  };
  let ev = [];
  const flush = () => { const out = ev; ev = []; return out; };
  const target = () => s.order[s.step] ?? null;

  function startRound() {
    const cfg = LEVELS[s.level];
    const nums = Array.from({ length: cfg.max }, (_, i) => i + 1);
    const shuffled = rng.shuffle(nums);
    const rects = tileRects(cfg.max);
    s.tiles = shuffled.map((n, i) => ({ n, ...rects[i], done: false }));
    s.order = nums;
    s.step = 0;
    s.phase = 'play';
    s.wrongsOnStep = 0;
    s.roundWrongs = 0;
    s.idle = 0;
    s.lock = s.rounds ? LOCK_TIME : 0;
    ev.push({ type: 'round', level: s.level, tiles: s.tiles, target: target(), n: s.rounds });
  }

  function finish() {
    s.phase = 'party';
    s.partyT = PARTY_TIME;
    s.rounds++;
    ev.push({ type: 'done', wrongs: s.roundWrongs, max: LEVELS[s.level].max });
    if (fixed !== undefined) return;
    const from = s.level;
    const hard = s.roundWrongs >= HEAVY_WRONGS;
    s.hardRun = hard ? s.hardRun + 1 : 0;
    if (s.roundWrongs <= 1) s.clean++; else s.clean = 0;
    if (s.hardRun >= DOWN_AFTER && s.level > 0) s.level--;
    else if (s.clean >= UP_AFTER && s.level < LEVELS.length - 1) s.level++;
    if (s.level !== from) { s.clean = 0; s.hardRun = 0; ev.push({ type: 'level', from, to: s.level }); }
    else if (s.hardRun >= DOWN_AFTER) s.hardRun = 0;
  }

  function tap(x, y) {
    s.idle = 0;
    if (s.phase !== 'play' || s.lock > 0) return flush();
    const tile = s.tiles.find((t) => inside(t, x, y));
    if (!tile) { ev.push({ type: 'miss', x, y }); return flush(); }
    if (tile.done) { ev.push({ type: 'poke', tile }); return flush(); }
    const want = target();
    if (tile.n === want) {
      tile.done = true;
      s.step++;
      s.wrongsOnStep = 0;
      const done = s.step >= s.order.length;
      const praise = !done && s.step % 3 === 0;
      ev.push({ type: 'right', tile, step: s.step, total: s.order.length, next: done ? null : target(), praise });
      if (done) finish();
    } else {
      s.wrongsOnStep++;
      s.roundWrongs++;
      ev.push({ type: 'wrong', tile, target: want });
      if (s.wrongsOnStep >= HINT_WRONGS) {
        const rightTile = s.tiles.find((t) => t.n === want);
        if (rightTile) ev.push({ type: 'hint', tile: rightTile });
      }
    }
    return flush();
  }

  function update(dt) {
    if (s.lock > 0) s.lock -= dt;
    if (s.phase === 'party') {
      s.partyT -= dt;
      if (s.partyT <= 0) startRound();
      return flush();
    }
    s.idle += dt;
    if (s.idle >= IDLE_HINT) {
      s.idle = 0;
      const rightTile = s.tiles.find((t) => t.n === target());
      if (rightTile) ev.push({ type: 'hint', tile: rightTile, idle: true });
    }
    return flush();
  }

  startRound();
  return { state: s, tap, update, target, start: flush };
}
