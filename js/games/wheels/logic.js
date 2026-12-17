// Muddy Wheels rules and geometry. No DOM or audio here, so it runs in Node tests.
//
// One wash: a muddy customer drives in, the child scrubs (sponge), rinses (hose) and dries (dryer),
// the customer shines, does a special move and drives out. Then the next one comes.
// "How clean" is a coarse grid over the customer: a cell is done once a finger passed near its
// center. A step ends well before every cell is done, and also after enough rubbing of any kind.

export const W = 1180, H = 820;

// --- Layout ---------------------------------------------------------------
/** The square the customer's picture is drawn in. */
export const BOX = { x: 330, y: 60, size: 520 };
export const TOOL = 150, TOOL_GAP = 60, TOOL_Y = H - 30 - TOOL, TOOL_PAD = 24;
export const HOME_ZONE = { x: 0, y: 0, w: 170, h: 170 };
export const GATE_ZONES = [{ x: W - 130, y: 0, w: 130, h: 130 }, { x: 0, y: H - 130, w: 130, h: 130 }];

export const STEPS = ['scrub', 'rinse', 'dry'];
export const TOOLS = ['sponge', 'hose', 'dryer'];      // TOOLS[i] is the tool for STEPS[i]
export const LEVELS = [
  { name: 'Easy: tools switch by themselves', pick: false },
  { name: 'Harder: touch the tool first', pick: true },
];

/** The three tool buttons along the bottom, in the order they are used. */
export function layout() {
  const rowW = TOOLS.length * TOOL + (TOOLS.length - 1) * TOOL_GAP;
  const tools = TOOLS.map((id, i) => ({ id, i, x: (W - rowW) / 2 + i * (TOOL + TOOL_GAP), y: TOOL_Y, w: TOOL, h: TOOL }));
  return { tools, box: BOX };
}

/** The tool button under a point (with generous padding), or null. */
export function hitTool(x, y, L = layout()) {
  for (const b of L.tools) {
    if (x >= b.x - TOOL_PAD && x <= b.x + b.w + TOOL_PAD && y >= b.y - TOOL_PAD && y <= b.y + b.h + TOOL_PAD) return b;
  }
  return null;
}

// --- Customers ------------------------------------------------------------
export const VEHICLES = ['car', 'firetruck', 'digger', 'tractor', 'bus', 'train', 'airplane', 'garbagetruck'];
export const ANIMALS = ['pig', 'elephant', 'dog'];
export const SURPRISE_EVERY = 3;                       // every third customer is an animal
/** What each customer does when it is clean. */
export const SPECIAL = {
  car: 'hop', firetruck: 'siren', digger: 'scoop', tractor: 'chug', bus: 'honk', train: 'whistle',
  airplane: 'spin', garbagetruck: 'tip', pig: 'roll', elephant: 'spray', dog: 'shake',
};
export const kindOf = (id) => (ANIMALS.includes(id) ? 'animal' : 'vehicle');
export const muddyLine = (id) => `wash.muddy.${id}`;

// Where the body sits inside BOX, as fractions of the box (the art leaves some air around it).
const BODY = { vehicle: [0.05, 0.14, 0.97, 0.88], animal: [0.05, 0.12, 0.95, 0.92] };

/** The rectangle (stage units) that holds the mud and the cleaning grid for a customer. */
export function regionOf(id) {
  const [x0, y0, x1, y1] = BODY[kindOf(id)];
  return { x: BOX.x + x0 * BOX.size, y: BOX.y + y0 * BOX.size, w: (x1 - x0) * BOX.size, h: (y1 - y0) * BOX.size };
}

/** Hands out ids in shuffled rounds; the first of a new round is never the last of the old one. */
export function makeBag(rng, ids) {
  let queue = [], last = null;
  return () => {
    if (!queue.length) {
      queue = rng.shuffle(ids);
      if (queue.length > 1 && queue[0] === last) queue.push(queue.shift());
    }
    last = queue.shift();
    return last;
  };
}

// --- Mud --------------------------------------------------------------------
export const MUD_MIN = 25, MUD_MAX = 40;

/** 25 to 40 blobs, positions and sizes as fractions of BOX.size. The view clips them to the outline. */
export function mudBlobs(rng, id) {
  const r = regionOf(id);
  const n = rng.int(MUD_MIN, MUD_MAX);
  const out = [];
  for (let i = 0; i < n; i++) {
    out.push({
      x: (rng.range(r.x, r.x + r.w) - BOX.x) / BOX.size,
      y: (rng.range(r.y, r.y + r.h) - BOX.y) / BOX.size,
      r: rng.range(0.07, 0.125),
      tone: rng.int(0, 2),
      turn: rng.range(0, Math.PI * 2),
    });
  }
  return out;
}

// --- The cleaning grid ---------------------------------------------------------
export const COLS = 24, ROWS = 14;
export const BRUSH_R = 70;        // what the finger visibly wipes
export const MARK_R = 76;         // what counts as cleaned: a little more than what is wiped
export const REACH = 80;          // rubbing this close to the customer still counts
export const DONE = 0.8;          // share of cells that ends a step; the rest pops off by itself
export const MAX_RUB = 7000;      // ...and so does this much finger travel, whatever it covered
export const MAX_TAPS = 40;       // ...or this many separate touches

export function makeGrid(region) {
  return { region, cells: new Uint8Array(COLS * ROWS), clean: 0, total: COLS * ROWS };
}

export const cellCenter = (g, c, r) => ({
  x: g.region.x + ((c + 0.5) / COLS) * g.region.w,
  y: g.region.y + ((r + 0.5) / ROWS) * g.region.h,
});

/** Mark every cell whose center is within `radius` of (x, y). Returns how many were new. */
export function markAt(g, x, y, radius = MARK_R) {
  const { region: R } = g;
  const cw = R.w / COLS, ch = R.h / ROWS;
  const c0 = Math.max(0, Math.floor((x - radius - R.x) / cw)), c1 = Math.min(COLS - 1, Math.floor((x + radius - R.x) / cw));
  const r0 = Math.max(0, Math.floor((y - radius - R.y) / ch)), r1 = Math.min(ROWS - 1, Math.floor((y + radius - R.y) / ch));
  let added = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const i = r * COLS + c;
      if (g.cells[i]) continue;
      const p = cellCenter(g, c, r);
      if (Math.hypot(p.x - x, p.y - y) <= radius) { g.cells[i] = 1; added++; }
    }
  }
  g.clean += added;
  return added;
}

/** Mark along a finger move, stepping so that no cell on the way is skipped. */
export function markSegment(g, x0, y0, x1, y1, radius = MARK_R) {
  const d = Math.hypot(x1 - x0, y1 - y0);
  const n = Math.max(1, Math.ceil(d / (radius / 2)));
  let added = 0;
  for (let i = 0; i <= n; i++) added += markAt(g, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, radius);
  return added;
}

export const cleanShare = (g) => g.clean / g.total;

/** Centers of the cells nobody reached: where the leftovers pop off. */
export function restOf(g) {
  const out = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!g.cells[r * COLS + c]) out.push(cellCenter(g, c, r));
  return out;
}

export const inReach = (region, x, y, reach = REACH) =>
  x >= region.x - reach && x <= region.x + region.w + reach && y >= region.y - reach && y <= region.y + region.h + reach;

// --- The wash ------------------------------------------------------------------
export const ARRIVE = 1.7, BETWEEN = 0.8, TADA = 2.8, LEAVE = 1.3;
export const HINT = 6;            // seconds without rubbing before the tool waves
export const AUTO_PICK = 12;      // harder level: the tool picks itself up after this long, so nothing gets stuck
export const NAG_GAP = 1.2;       // harder level: rubbing without the tool points at the tool, this often

export function createWash(rng, { level = 0 } = {}) {
  const L = layout();
  const needPick = !!LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level))].pick;
  const bags = { vehicle: makeBag(rng, VEHICLES), animal: makeBag(rng, ANIMALS) };
  const state = {
    phase: 'arrive', t: 0, clock: 0, count: 0, customer: null, kind: null, step: -1,
    picked: false, grid: null, rub: 0, taps: 0, idle: 0, wait: 0, nagAt: -Infinity,
    pointers: new Map(), washed: 0,
  };

  function nextCustomer() {
    const kind = state.count % SURPRISE_EVERY === SURPRISE_EVERY - 1 ? 'animal' : 'vehicle';
    state.customer = bags[kind]();
    state.kind = kind;
    state.count++;
    state.phase = 'arrive'; state.t = 0; state.step = -1; state.grid = null; state.picked = false;
    return { type: 'arrive', id: state.customer, kind, special: SPECIAL[state.customer], mud: mudBlobs(rng, state.customer) };
  }

  function startStep(i) {
    state.phase = 'wash'; state.t = 0; state.step = i;
    state.grid = makeGrid(regionOf(state.customer));
    state.rub = 0; state.taps = 0; state.idle = 0; state.wait = 0; state.nagAt = -Infinity;
    state.picked = !needPick;
    return { type: 'step', step: STEPS[i], i, tool: TOOLS[i], needPick: !state.picked };
  }

  function finishStep() {
    const i = state.step;
    state.phase = 'between'; state.t = 0;
    return { type: 'stepDone', step: STEPS[i], i, last: i === STEPS.length - 1, rest: restOf(state.grid) };
  }

  /** A finger went from (x0, y0) to (x1, y1). */
  function rub(x0, y0, x1, y1, tap) {
    if (state.phase !== 'wash') return [];
    const R = state.grid.region;
    if (!inReach(R, x0, y0) && !inReach(R, x1, y1)) return [];      // rubbing beside the customer does nothing
    if (!state.picked) {
      if (state.clock - state.nagAt < NAG_GAP) return [];
      state.nagAt = state.clock;
      return [{ type: 'needTool', tool: TOOLS[state.step], i: state.step }];
    }
    state.idle = 0;
    const d = Math.hypot(x1 - x0, y1 - y0);
    state.rub += d;
    if (tap) state.taps++;
    const added = markSegment(state.grid, x0, y0, x1, y1);
    const out = [{ type: 'rub', step: STEPS[state.step], x0, y0, x1, y1, d, added, share: cleanShare(state.grid) }];
    if (cleanShare(state.grid) >= DONE || state.rub >= MAX_RUB || state.taps >= MAX_TAPS) out.push(finishStep());
    return out;
  }

  function down(id, x, y) {
    state.pointers.set(id, { x, y });
    const b = hitTool(x, y, L);
    if (b) {
      if (state.phase === 'wash' && b.i === state.step) {
        const first = !state.picked;
        state.picked = true;
        state.idle = 0;
        return [{ type: 'pick', tool: b.id, i: b.i, first, auto: false }];
      }
      return [{ type: 'dim', tool: b.id, i: b.i }];
    }
    return rub(x, y, x, y, true);
  }

  function move(id, x, y) {
    const p = state.pointers.get(id);
    if (!p) return [];
    const out = rub(p.x, p.y, x, y, false);
    p.x = x; p.y = y;
    return out;
  }

  function up(id) {
    state.pointers.delete(id);
    return [];
  }

  function update(dt) {
    const out = [];
    state.clock += dt;
    state.t += dt;
    if (!state.customer) { out.push(nextCustomer()); return out; }
    if (state.phase === 'arrive') {
      if (state.t >= ARRIVE) { out.push({ type: 'arrived', id: state.customer }); out.push(startStep(0)); }
    } else if (state.phase === 'wash') {
      if (!state.picked) {
        state.wait += dt;
        if (state.wait >= AUTO_PICK) {
          state.picked = true;
          out.push({ type: 'pick', tool: TOOLS[state.step], i: state.step, first: true, auto: true });
        }
      }
      state.idle += dt;
      if (state.idle >= HINT) { state.idle = 0; out.push({ type: 'hint', tool: TOOLS[state.step], i: state.step, needPick: !state.picked }); }
    } else if (state.phase === 'between') {
      if (state.t >= BETWEEN) {
        if (state.step < STEPS.length - 1) out.push(startStep(state.step + 1));
        else {
          state.phase = 'tada'; state.t = 0; state.washed++;
          out.push({ type: 'tada', id: state.customer, kind: state.kind, special: SPECIAL[state.customer] });
        }
      }
    } else if (state.phase === 'tada') {
      if (state.t >= TADA) { state.phase = 'leave'; state.t = 0; out.push({ type: 'leave', id: state.customer }); }
    } else if (state.phase === 'leave') {
      if (state.t >= LEAVE) out.push(nextCustomer());
    }
    return out;
  }

  return { state, layout: L, needPick, down, move, up, update };
}
