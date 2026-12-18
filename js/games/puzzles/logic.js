// Chunky Puzzles game rules. No DOM and no audio in here, so it can be tested in Node.
//
// The logic owns every piece's position (its centre, in stage units), so "a piece
// can never be left stranded off the tray" is a rule that tests can check.
//
// New boards are data only: add a list of item ids to a level's `boards`. An entry
// may also be { items, holes: [{x, y}, ...], tray: [{x, y}, ...], size } to place things by hand.

export const SHAPES = ['circle', 'square', 'triangle', 'star'];

/**
 * type: peg    - whole pictures, the hole shows a faint copy of the picture
 *       shape  - plain shapes
 *       shadow - whole pictures onto plain gray shadows that are never level with their piece
 *       halves - one picture cut into a left and a right half
 *       quads  - one picture cut into 2 x 2
 * drop: how far from its own hole a piece may be let go and still go in (when that hole is the nearest one).
 */
export const LEVELS = [
  { name: '2 pieces', type: 'peg', drop: 300,
    boards: [['cow', 'duck'], ['pig', 'cat'], ['dog', 'sheep'], ['horse', 'rooster'], ['car', 'elephant'], ['frog', 'train']] },
  { name: '3 vehicles', type: 'peg', drop: 240,
    boards: [['car', 'train', 'airplane'], ['firetruck', 'digger', 'tractor'], ['train', 'tractor', 'car'], ['airplane', 'firetruck', 'digger']] },
  { name: '4 animals', type: 'peg', drop: 200,
    boards: [['cow', 'pig', 'sheep', 'duck'], ['dog', 'cat', 'horse', 'rooster'], ['cow', 'horse', 'dog', 'duck'], ['pig', 'rooster', 'cat', 'sheep']] },
  { name: 'shapes', type: 'shape', drop: 200,
    boards: [['circle', 'square', 'triangle'], ['star', 'circle', 'square'], ['triangle', 'star', 'circle'],
      ['circle', 'square', 'triangle', 'star'], ['star', 'triangle', 'square', 'circle']] },
  { name: 'shadows', type: 'shadow', drop: 180,
    boards: [['lion', 'elephant', 'monkey'], ['snake', 'frog', 'owl'], ['parrot', 'cat', 'horse'], ['duck', 'elephant', 'snake'], ['owl', 'lion', 'pig'],
      ['cup', 'ball', 'hat'], ['shoe', 'spoon', 'cup'], ['ball', 'hat', 'spoon']] },
  { name: 'two halves', type: 'halves', drop: 150,
    boards: [['firetruck'], ['cow'], ['train'], ['elephant'], ['car'], ['horse'], ['tractor'], ['lion']] },
  { name: 'four pieces', type: 'quads', drop: 130,
    boards: [['lion'], ['firetruck'], ['cow'], ['tractor'], ['elephant'], ['airplane'], ['pig'], ['digger']] },
];

export const HIT_PAD = 20;        // the hit area extends this far beyond the piece
export const LIFT = 40;           // a held piece sits this far above the finger
export const SNAP = 110;          // while being carried, a piece this close to its own hole jumps in
export const WRONG_R = 140;       // let go this close to another piece's empty hole: a wrong drop
export const TAP_MOVE = 30;       // a touch that moved less than this is a tap, not a drag
export const HOPS_TO_PLACE = 2;   // taps that bring an untouched piece from the tray into its hole
export const HOP_REST = 8;        // s a hopped piece waits on the board before it slides back to the tray
export const HOLD_GLOW = 5;       // s a piece is carried before its hole glows
export const PULSE_AFTER = 2;     // wrong drops of one piece before its hole pulses
export const DRIFT_AFTER = 4;     // wrong drops of one piece before it drifts home from twice as far
export const UP_AFTER = 3;        // clean boards before the next level
export const CLEAN_WRONGS = 1;    // a clean board has at most this many wrong drops
export const DOWN_AFTER = 2;      // boards in a row that needed drifting before the level before
export const PARTY_TIME = 3.4;    // s the finished board dances
export const IDLE_NUDGE = 12;     // s without a touch before a piece wiggles
export const PICTURE = 340;       // size of a cut picture

const SNAP_TIME = 0.14, DRIFT_TIME = 0.55, HOP_TIME = 0.36, BACK_TIME = 0.6, WOBBLE_GO = 0.14, WOBBLE_TIME = 0.6, LOCK_TIME = 0.6;

/** Where things are. Holes and tray slots are centres. */
export const LAYOUT = {
  W: 1180, H: 820, margin: 30,
  board: { x: 26, y: 26, w: 748, h: 768 },
  tray: { x: 792, y: 26, w: 362, h: 768 },
  center: { x: 400, y: 420 },                    // middle of a cut picture
  sets: {
    2: { size: 230, holes: [{ x: 225, y: 310 }, { x: 565, y: 545 }], tray: [{ x: 950, y: 275 }, { x: 950, y: 560 }] },
    3: { size: 200, holes: [{ x: 205, y: 300 }, { x: 570, y: 225 }, { x: 400, y: 600 }], tray: [{ x: 930, y: 170 }, { x: 930, y: 410 }, { x: 930, y: 650 }] },
    4: { size: 170, holes: [{ x: 215, y: 285 }, { x: 565, y: 235 }, { x: 245, y: 595 }, { x: 595, y: 565 }],
      tray: [{ x: 882, y: 300 }, { x: 1062, y: 300 }, { x: 882, y: 570 }, { x: 1062, y: 570 }] },
    column: { size: 200, holes: [{ x: 330, y: 170 }, { x: 500, y: 410 }, { x: 330, y: 650 }], tray: [{ x: 930, y: 170 }, { x: 930, y: 410 }, { x: 930, y: 650 }] },
    halves: { tray: [{ x: 880, y: 410 }, { x: 1064, y: 410 }] },
    quads: { tray: [{ x: 882, y: 300 }, { x: 1062, y: 300 }, { x: 882, y: 570 }, { x: 1062, y: 570 }] },
  },
};

const clampLevel = (n) => Math.max(0, Math.min(LEVELS.length - 1, n));
const zonesOf = ({ W, H }) => ({
  'home button': { x: 0, y: 0, w: 170, h: 170 },
  'top-right corner': { x: W - 130, y: 0, w: 130, h: 130 },
  'bottom-left corner': { x: 0, y: H - 130, w: 130, h: 130 },
});
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const rectOf = (x, y, w, h, pad = 0) => ({ x: x - w / 2 - pad, y: y - h / 2 - pad, w: w + pad * 2, h: h + pad * 2 });

/**
 * Turn one board entry into pieces. `order` is the pieces' order on the tray (indexes into the holes).
 * Each piece: { kind, part, w, h, holeX, holeY, homeX, homeY }. `part` is null for a whole
 * picture, else { col, row, cols, rows }.
 */
export function buildBoard(level, entry, rng, L = LAYOUT) {
  const def = LEVELS[level];
  const items = Array.isArray(entry) ? entry : entry.items;
  const custom = Array.isArray(entry) ? {} : entry;
  let specs, tray;
  if (def.type === 'halves' || def.type === 'quads') {
    const cols = 2, rows = def.type === 'quads' ? 2 : 1;
    const w = PICTURE / cols, h = PICTURE / rows;
    specs = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        specs.push({
          kind: items[0], part: { col, row, cols, rows }, w, h,
          holeX: L.center.x - PICTURE / 2 + w * (col + 0.5), holeY: L.center.y - PICTURE / 2 + h * (row + 0.5),
        });
      }
    }
    tray = custom.tray || L.sets[def.type].tray;
  } else {
    const set = L.sets[def.type === 'shadow' ? 'column' : items.length];
    const size = custom.size || set.size, holes = custom.holes || set.holes;
    const kinds = custom.holes ? items : rng.shuffle(items);         // which picture gets which hole
    specs = kinds.map((kind, i) => ({ kind, part: null, w: size, h: size, holeX: holes[i].x, holeY: holes[i].y }));
    tray = custom.tray || set.tray;
  }
  // Tray order. Shadows are never level with their own piece; the others are just mixed.
  const n = specs.length;
  let order;
  if (def.type === 'shadow') {
    const k = rng.int(1, n - 1);
    order = specs.map((_, i) => (i + k) % n);
  } else order = rng.shuffle(specs.map((_, i) => i));
  order.forEach((holeIndex, slot) => { specs[holeIndex].homeX = tray[slot].x; specs[holeIndex].homeY = tray[slot].y; specs[holeIndex].slot = slot; });
  return { level, type: def.type, kinds: items.slice(), pieces: specs };
}

/** Every board of every level, built once. Used by the tests and by layoutProblems. */
export function allBoards(rng, L = LAYOUT) {
  return LEVELS.flatMap((def, level) => def.boards.map((entry) => buildBoard(level, entry, rng, L)));
}

/** Layout rule check, used by the tests. Returns a list of problems (empty when fine). */
export function layoutProblems(board, L = LAYOUT, { min = 170 } = {}) {
  const bad = [];
  const { W, H, margin } = L;
  const zones = Object.entries(zonesOf(L));
  const inside = (r, box) => r.x >= box.x && r.y >= box.y && r.x + r.w <= box.x + box.w && r.y + r.h <= box.y + box.h;
  board.pieces.forEach((p, i) => {
    const name = `${p.kind}${p.part ? ` ${p.part.col},${p.part.row}` : ''}`;
    const home = rectOf(p.homeX, p.homeY, p.w, p.h), hole = rectOf(p.holeX, p.holeY, p.w, p.h);
    if (Math.max(p.w, p.h) < min || Math.min(p.w, p.h) < min) bad.push(`${name}: smaller than ${min}`);
    if (!inside(home, { x: margin, y: margin, w: W - margin * 2, h: H - margin * 2 })) bad.push(`${name}: tray place inside the outer ${margin} units`);
    if (!inside(home, L.tray)) bad.push(`${name}: tray place is off the tray`);
    if (!inside(hole, L.board)) bad.push(`${name}: hole is off the board`);
    for (const [zone, z] of zones) {
      if (overlap(home, z)) bad.push(`${name}: tray place overlaps the ${zone} zone`);
      if (overlap(hole, z)) bad.push(`${name}: hole overlaps the ${zone} zone`);
    }
    for (const o of board.pieces.slice(i + 1)) {
      if (overlap(home, rectOf(o.homeX, o.homeY, o.w, o.h))) bad.push(`${name} and ${o.kind}: tray places overlap`);
      if (overlap(hole, rectOf(o.holeX, o.holeY, o.w, o.h))) bad.push(`${name} and ${o.kind}: holes overlap`);
    }
  });
  return bad;
}

/**
 * fixedLevel: a level index, or undefined for auto (which starts at startLevel).
 * Every call (down, move, up, cancel, update) returns the list of things that happened.
 */
export function createPuzzles(rng, { fixedLevel, startLevel = 0, layout = LAYOUT } = {}) {
  const L = layout;
  let fixed = Number.isInteger(fixedLevel) ? clampLevel(fixedLevel) : undefined;
  const s = {
    level: fixed ?? clampLevel(Number.isInteger(startLevel) ? startLevel : 0),
    phase: 'play',                    // play -> party -> play ...
    board: null, items: [],
    boards: 0,                        // boards finished
    clean: 0, driftRun: 0,            // auto difficulty counters
    wrongs: 0, hops: 0, drifts: 0,    // on this board: wrong drops, pieces placed by tapping, pieces that needed the drifting help
    partyT: 0, lock: 0, idle: 0, time: 0, nextId: 1, magnet: SNAP,
    bags: LEVELS.map(() => []), lastBoard: LEVELS.map(() => null),
  };
  let ev = [];
  const flush = () => { const out = ev; ev = []; return out; };

  const clampTo = (it) => {
    it.x = Math.max(L.margin + it.w / 2, Math.min(L.W - L.margin - it.w / 2, it.x));
    it.y = Math.max(L.margin + it.h / 2, Math.min(L.H - L.margin - it.h / 2, it.y));
  };
  const toHole = (it, x = it.x, y = it.y) => Math.hypot(x - it.holeX, y - it.holeY);
  const atHome = (it) => it.x === it.homeX && it.y === it.homeY;
  const free = (it) => it.state !== 'placed' && it.state !== 'snap';   // its hole is still empty
  const dropReach = (it) => LEVELS[s.level].drop * (it.wrongs >= DRIFT_AFTER ? 2 : 1);

  function tween(it, x1, y1, dur, arc, state) {
    it.tw = { x0: it.x, y0: it.y, x1, y1, t: 0, dur, arc };
    it.state = state;
  }

  function nextEntry(level) {
    const list = LEVELS[level].boards;
    if (!s.bags[level].length) {
      s.bags[level] = rng.shuffle(list.map((_, i) => i));
      // never the same board twice in a row
      if (list.length > 1 && s.bags[level][s.bags[level].length - 1] === s.lastBoard[level]) s.bags[level].reverse();
    }
    const i = s.bags[level].pop();
    s.lastBoard[level] = i;
    return list[i];
  }

  function startBoard() {
    const board = buildBoard(s.level, nextEntry(s.level), rng, L);
    s.board = board;
    s.phase = 'play';
    s.wrongs = 0; s.hops = 0; s.drifts = 0; s.idle = 0; s.lock = s.boards ? LOCK_TIME : 0;
    s.items = board.pieces.map((p) => ({
      ...p, id: s.nextId++, x: p.homeX, y: p.homeY,
      state: 'tray',                  // tray | held | back | hop | rest | wobble | snap | placed
      holder: null, wrongs: 0, hops: 0, heldT: 0, glowed: false, rest: 0, tw: null, how: null,
      moved: 0, downX: 0, downY: 0, pickX: 0, pickY: 0,
    }));
    board.pieces = s.items;
    // A carried piece jumps in from SNAP away, but never from so far that it could be nearer to a neighbour's hole.
    let gap = Infinity;
    s.items.forEach((a, i) => s.items.slice(i + 1).forEach((b) => { gap = Math.min(gap, Math.hypot(a.holeX - b.holeX, a.holeY - b.holeY)); }));
    s.magnet = Math.min(SNAP, gap * 0.45);
    ev.push({ type: 'board', board, level: s.level, n: s.boards });
  }

  /** The piece is on its way into its hole; nothing can stop it now. */
  function goIn(it, how) {
    it.holder = null; it.how = how;
    if (how === 'hop') s.hops++;
    tween(it, it.holeX, it.holeY, how === 'drift' ? DRIFT_TIME : SNAP_TIME, 0, 'snap');
    ev.push({ type: 'snap', item: it, how });
  }

  function sendBack(it, type) {
    it.holder = null;
    if (atHome(it)) { it.state = 'tray'; it.tw = null; it.hops = 0; }
    else tween(it, it.homeX, it.homeY, BACK_TIME, 0, 'back');
    if (type) ev.push({ type, item: it });
  }

  function finishBoard() {
    s.phase = 'party'; s.partyT = PARTY_TIME;
    ev.push({ type: 'done', board: s.board, wrongs: s.wrongs, hops: s.hops, drifts: s.drifts });
    if (fixed !== undefined) return;
    const from = s.level;
    s.driftRun = s.drifts > 0 ? s.driftRun + 1 : 0;
    // A board finished by tapping alone says nothing about matching, so it does not count as clean.
    if (s.wrongs <= CLEAN_WRONGS && !s.hops && !s.drifts) s.clean++;
    if (s.driftRun >= DOWN_AFTER && s.level > 0) s.level--;
    else if (s.clean >= UP_AFTER && s.level < LEVELS.length - 1) s.level++;
    if (s.level !== from) { s.clean = 0; s.driftRun = 0; ev.push({ type: 'level', from, to: s.level }); }
    else if (s.driftRun >= DOWN_AFTER) s.driftRun = 0;
  }

  function landed(it) {
    it.state = 'placed'; it.x = it.holeX; it.y = it.holeY;
    const placed = s.items.filter((o) => o.state === 'placed').length;
    ev.push({ type: 'place', item: it, how: it.how, n: placed, total: s.items.length });
    if (placed === s.items.length) finishBoard();
  }

  /** The nearest empty hole of another piece, as { item, d }. */
  function otherHole(it) {
    let best = null;
    for (const o of s.items) {
      if (o === it || !free(o)) continue;
      const d = Math.hypot(it.x - o.holeX, it.y - o.holeY);
      if (!best || d < best.d) best = { item: o, d };
    }
    return best;
  }

  /** A carried piece was let go. */
  function release(it) {
    const own = toHole(it), other = otherHole(it);
    const nearest = !other || own <= other.d;
    const helped = it.wrongs >= DRIFT_AFTER;
    if (own <= s.magnet || (nearest && own <= LEVELS[s.level].drop)) return goIn(it, 'drop');
    if (helped && own <= dropReach(it)) return goIn(it, 'drift');
    if (other && other.d <= WRONG_R) {
      it.wrongs++; s.wrongs++;
      if (it.wrongs === DRIFT_AFTER) s.drifts++;          // this board needed the drifting help
      it.holder = null;
      tween(it, other.item.holeX, other.item.holeY, WOBBLE_GO, 0, 'wobble');
      ev.push({ type: 'wrong', item: it, hole: other.item, n: it.wrongs, pulse: it.wrongs >= PULSE_AFTER, drift: it.wrongs >= DRIFT_AFTER });
      return;
    }
    sendBack(it, 'drop');
  }

  const pickable = (it) => it.state !== 'held' && it.state !== 'snap' && it.state !== 'placed';
  function itemAt(x, y, test) {
    let best = null, bestD = Infinity;
    for (const it of s.items) {
      if (!test(it)) continue;
      if (Math.abs(it.x - x) > it.w / 2 + HIT_PAD || Math.abs(it.y - y) > it.h / 2 + HIT_PAD) continue;
      const d = Math.hypot(it.x - x, it.y - y);
      if (d < bestD) { best = it; bestD = d; }
    }
    return best;
  }

  /** A new finger. */
  function down(pid, x, y) {
    s.idle = 0;
    if (s.phase !== 'play') { ev.push({ type: 'cheer', x, y }); return flush(); }
    if (s.lock > 0) return flush();
    // (a finger id that is somehow still carrying a piece lets go of it first, so no piece can be orphaned)
    const before = s.items.find((o) => o.holder === pid && o.state === 'held');
    if (before) sendBack(before, 'drop');
    const it = itemAt(x, y, pickable);
    if (it) {
      it.pickX = it.x; it.pickY = it.y; it.downX = x; it.downY = y; it.moved = 0;
      it.state = 'held'; it.holder = pid; it.tw = null; it.heldT = 0; it.glowed = false;
      it.x = x; it.y = y - LIFT;
      clampTo(it);
      ev.push({ type: 'pick', item: it });
      return flush();
    }
    const done = itemAt(x, y, (o) => o.state === 'placed');
    ev.push(done ? { type: 'poke', item: done, x, y } : { type: 'miss', x, y });
    return flush();
  }

  /** A finger moved. */
  function move(pid, x, y) {
    const it = s.items.find((o) => o.holder === pid && o.state === 'held');
    if (!it) return flush();
    s.idle = 0;
    it.moved = Math.max(it.moved, Math.hypot(x - it.downX, y - it.downY));
    it.x = x; it.y = y - LIFT;
    clampTo(it);
    if (it.moved >= TAP_MOVE && toHole(it) <= s.magnet) goIn(it, 'drag');
    return flush();
  }

  /** A finger lifted. */
  function up(pid) {
    const it = s.items.find((o) => o.holder === pid && o.state === 'held');
    if (!it) return flush();
    it.holder = null;
    if (it.moved < TAP_MOVE) {
      // A tap: hop towards the hole from where the piece was before the touch.
      it.x = it.pickX; it.y = it.pickY;
      it.hops++;
      const last = it.hops >= HOPS_TO_PLACE || toHole(it) <= LEVELS[s.level].drop * 0.6;
      if (last) {
        it.how = 'hop'; s.hops++;
        tween(it, it.holeX, it.holeY, HOP_TIME, 90, 'snap');
      } else {
        const k = 1 / (HOPS_TO_PLACE - it.hops + 1);
        tween(it, it.x + (it.holeX - it.x) * k, it.y + (it.holeY - it.y) * k, HOP_TIME, 90, 'hop');
      }
      ev.push({ type: 'hop', item: it, n: it.hops, last });
    } else release(it);
    return flush();
  }

  /** The finger turned out to be a resting palm: the piece goes back where it was, no hop. */
  function cancel(pid) {
    const it = s.items.find((o) => o.holder === pid && o.state === 'held');
    if (!it) return flush();
    it.x = it.pickX; it.y = it.pickY;
    sendBack(it, 'drop');
    return flush();
  }

  function update(dt) {
    s.time += dt;
    if (s.phase === 'party') {
      s.partyT -= dt;
      if (s.partyT <= 0) { s.boards++; startBoard(); }
      return flush();
    }
    if (s.lock > 0) s.lock -= dt;

    for (const it of s.items) {
      if (it.tw) {
        const tw = it.tw;
        tw.t = Math.min(tw.dur, tw.t + dt);
        const k = tw.t / tw.dur, e = k * k * (3 - 2 * k);
        it.x = tw.x0 + (tw.x1 - tw.x0) * e;
        it.y = tw.y0 + (tw.y1 - tw.y0) * e - tw.arc * 4 * k * (1 - k);
        clampTo(it);
        if (k >= 1) {
          it.tw = null;
          if (it.state === 'snap') landed(it);
          else if (it.state === 'hop') { it.state = 'rest'; it.rest = HOP_REST; ev.push({ type: 'land', item: it }); }
          else if (it.state === 'wobble') it.rest = WOBBLE_TIME;
          else { it.state = 'tray'; it.hops = 0; it.x = it.homeX; it.y = it.homeY; ev.push({ type: 'home', item: it }); }
        }
      } else if (it.state === 'rest' || it.state === 'wobble') {
        it.rest -= dt;
        if (it.rest <= 0) sendBack(it, it.state === 'wobble' ? 'slide' : null);
      } else if (it.state === 'held') {
        it.heldT += dt;
        if (!it.glowed && it.heldT >= HOLD_GLOW) { it.glowed = true; ev.push({ type: 'glow', item: it }); }
      }
    }

    if (s.phase === 'play') {
      s.idle += dt;
      if (s.idle >= IDLE_NUDGE) {
        s.idle = 0;
        const options = s.items.filter((it) => it.state === 'tray');
        if (options.length) ev.push({ type: 'nudge', item: rng.pick(options) });
      }
    }
    return flush();
  }

  /** Pointer ids that are carrying a piece right now. */
  const holders = () => s.items.filter((it) => it.state === 'held').map((it) => it.holder);

  /** The child picked a kind of puzzle: a fresh board of that level now, and it stays at that level. Pass 'auto' to unpin. */
  function choose(level) {
    if (level === 'auto') { fixed = undefined; s.clean = 0; s.driftRun = 0; startBoard(); return flush(); }
    fixed = clampLevel(level);
    s.level = fixed; s.clean = 0; s.driftRun = 0;
    startBoard();
    return flush();
  }

  startBoard();
  return { state: s, layout: L, down, move, up, cancel, update, holders, choose, start: flush };
}
