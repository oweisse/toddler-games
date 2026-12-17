// Peek-a-Boo rules. No DOM and no audio in here, so it can be tested in Node.
//
// A round has some hiding places ("spots"), each holding exactly one hider.
// Touching a closed spot finds its hider, which takes a place in the row at
// the bottom. When every hider is in the row the round is complete.
// "Hide again": touching a hider in the row sends it back to an open, empty spot.

export const PER_ROUND = 5;
export const ROW = { y: 720, size: 140, first: 230, step: 180, pad: 10 };   // row of found animals
export const HINT_FIRST = [3, 5];      // seconds before the first hint
export const HINT_IDLE = [6, 10];      // seconds of no touching before a hint
export const HINT_REPEAT = [5, 9];     // seconds between hints while still idle

/** Centre of row place number i. */
export const slotPos = (i) => ({ x: ROW.first + i * ROW.step, y: ROW.y });

const inRect = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

/**
 * spots: [{ id, x, y, w, h }] in stage units (the rectangle is the hit area).
 * hiders: list of catalog ids; `perRound` of them are picked, never more than there are spots.
 */
export function createPeekaboo(rng, { spots = [], hiders = [], perRound = PER_ROUND, hideAgain = true } = {}) {
  const n = Math.min(perRound, spots.length, hiders.length);
  const cast = rng.shuffle(hiders).slice(0, n);
  const s = {
    // closed + hider: somebody is hiding. open + no hider: found, empty.
    spots: spots.slice(0, n).map((sp, i) => ({ id: sp.id, x: sp.x, y: sp.y, w: sp.w, h: sp.h, hider: cast[i], open: false })),
    cast,
    row: Array(n).fill(null),          // hider id per row place, or null
    phase: 'play',                     // play -> done
    hideAgain, opens: 0, hintIn: rng.range(...HINT_FIRST), time: 0,
  };

  const spotAt = (x, y) => s.spots.find((sp) => inRect(sp, x, y)) || null;
  function slotAt(x, y) {
    const half = ROW.size / 2 + ROW.pad;
    for (let i = 0; i < s.row.length; i++) {
      const p = slotPos(i);
      if (s.row[i] && Math.abs(x - p.x) <= half && Math.abs(y - p.y) <= half) return i;
    }
    return -1;
  }

  /** Touch a hiding place. An open, empty one is harmless. */
  function open(spotId) {
    const sp = s.spots.find((k) => k.id === spotId);
    if (!sp) return [];
    if (sp.open || !sp.hider) return [{ type: 'empty', spot: sp }];
    const hider = sp.hider;
    const slot = s.row.indexOf(null);
    sp.hider = null;
    sp.open = true;
    s.row[slot] = hider;
    s.opens++;
    const events = [{ type: 'found', spot: sp, hider, slot, n: s.opens }];
    if (s.row.every(Boolean)) {
      s.phase = 'done';
      events.push({ type: 'complete', hiders: s.row.slice() });
    }
    return events;
  }

  /** Touch a found hider in the row. It runs back to an empty hiding place. */
  function hide(hider) {
    const slot = s.row.indexOf(hider);
    if (slot < 0) return [];
    const free = s.spots.filter((sp) => sp.open && !sp.hider);
    if (s.phase !== 'play' || !s.hideAgain || !free.length) return [{ type: 'poke', hider, slot }];
    const sp = rng.pick(free);
    sp.hider = hider;
    sp.open = false;
    s.row[slot] = null;
    return [{ type: 'hide', hider, spot: sp, slot }];
  }

  /** A fresh touch anywhere on the stage. */
  function tap(x, y) {
    s.hintIn = rng.range(...HINT_IDLE);
    const sp = spotAt(x, y);
    if (sp) return open(sp.id);
    const slot = slotAt(x, y);
    if (slot >= 0) return hide(s.row[slot]);
    return [{ type: 'miss', x, y }];
  }

  /** Advance time. Now and then a spot with somebody inside gives a hint. */
  function update(dt) {
    s.time += dt;
    if (s.phase !== 'play') return [];
    s.hintIn -= dt;
    if (s.hintIn > 0) return [];
    s.hintIn = rng.range(...HINT_REPEAT);
    const hiding = s.spots.filter((sp) => sp.hider && !sp.open);
    if (!hiding.length) return [];
    const sp = rng.pick(hiding);
    return [{ type: 'hint', spot: sp, hider: sp.hider }];
  }

  /** Where every hider is right now: { id: { spot } } or { id: { slot } }. */
  function whereabouts() {
    const out = {};
    for (const sp of s.spots) if (sp.hider) out[sp.hider] = { spot: sp.id };
    s.row.forEach((h, i) => { if (h) out[h] = { slot: i }; });
    return out;
  }

  return { state: s, open, hide, tap, update, whereabouts };
}

/** Layout rules every scene must obey. Returns a list of problems (empty when fine). */
export function layoutProblems(spots, { W = 1180, H = 820, margin = 30, min = 200, gap = 40 } = {}) {
  const bad = [];
  const hits = (sp, r) => sp.x < r.x + r.w && sp.x + sp.w > r.x && sp.y < r.y + r.h && sp.y + sp.h > r.y;
  const zones = {
    'home button': { x: 0, y: 0, w: 170, h: 170 },
    'top-right corner': { x: W - 130, y: 0, w: 130, h: 130 },
    'bottom-left corner': { x: 0, y: H - 130, w: 130, h: 130 },
    'gathering row': { x: 0, y: ROW.y - ROW.size / 2 - ROW.pad - gap, w: W, h: H },
  };
  spots.forEach((sp, i) => {
    if (sp.w < min || sp.h < min) bad.push(`${sp.id}: smaller than ${min}x${min}`);
    if (sp.x < margin || sp.y < margin || sp.x + sp.w > W - margin || sp.y + sp.h > H - margin) bad.push(`${sp.id}: inside the outer ${margin} units`);
    for (const [name, r] of Object.entries(zones)) if (hits(sp, r)) bad.push(`${sp.id}: overlaps the ${name} zone`);
    for (const o of spots.slice(i + 1)) {
      const dx = Math.max(o.x - (sp.x + sp.w), sp.x - (o.x + o.w));
      const dy = Math.max(o.y - (sp.y + sp.h), sp.y - (o.y + o.h));
      if (Math.max(dx, dy) < gap) bad.push(`${sp.id} and ${o.id}: closer than ${gap}`);
    }
  });
  return bad;
}
