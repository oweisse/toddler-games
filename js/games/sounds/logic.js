// Who Says What? game rules. No DOM and no audio in here, so it can be tested in Node.

export const PAGES = [
  { name: 'farm', items: ['cow', 'sheep', 'pig', 'horse', 'duck', 'rooster'] },
  { name: 'zoo', items: ['lion', 'elephant', 'monkey', 'snake', 'frog', 'owl'] },
  { name: 'vehicles', items: ['train', 'firetruck', 'digger', 'airplane', 'car', 'tractor'] },
];

// 'who' (Who is it?) only ever appears at the harder level.
export const LEVELS = [
  { name: 'normal', specials: [{ mode: 'sleepy', after: 10 }] },
  { name: 'harder', specials: [{ mode: 'who', after: 6 }, { mode: 'sleepy', after: 10 }] },
];

export const SAYS_EVERY = 3;      // every third touch of the same item says the long line
export const WHO_CHOICES = 3;
export const WHO_HINT_AFTER = 2;  // wrong touches before the right tile starts to bounce
export const WHO_REASK = 9;       // seconds without a touch before the question repeats
export const WHO_TIMEOUT = 45;    // seconds before an unanswered question quietly goes away
export const SPECIAL_DELAY = 1.6; // seconds between the last touch and a special mode starting
export const CHEER_TIME = 3;      // seconds of celebration after a right answer
export const NUDGE_AFTER = 12;    // seconds of nothing before one tile wiggles

// --- Layout, in stage units (stage is 1180 x 820) ---
export const TILE = { w: 250, h: 280, gap: 40, left: 175, top: 40 };
export const TAB = { w: 200, h: 110, gap: 60, left: 230, top: 680 };
export const HIT_PAD = 5;

/** Where the tiles go: six in a 3 x 2 grid, three in one centered row. */
export function tileRects(n) {
  const rects = [];
  const rows = Math.ceil(n / 3);
  const top = rows === 2 ? TILE.top : TILE.top + (TILE.h + TILE.gap) / 2;
  for (let i = 0; i < n; i++) {
    rects.push({ x: TILE.left + (i % 3) * (TILE.w + TILE.gap), y: top + Math.floor(i / 3) * (TILE.h + TILE.gap), w: TILE.w, h: TILE.h });
  }
  return rects;
}
export function tabRects() {
  return PAGES.map((_, i) => ({ x: TAB.left + i * (TAB.w + TAB.gap), y: TAB.top, w: TAB.w, h: TAB.h }));
}
const inside = (r, x, y, pad) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;

/** Which level to play. 'auto' (or anything unknown) is always the default level. */
export function pickLevel(setting, forced) {
  const v = Number.isInteger(forced) ? forced : Number.isInteger(setting) ? setting : 0;
  return Math.max(0, Math.min(LEVELS.length - 1, v));
}

export function createSounds(rng, { level = 0, page = 0 } = {}) {
  const cfg = LEVELS[pickLevel(level)];
  const s = {
    level: pickLevel(level), page: ((page % PAGES.length) + PAGES.length) % PAGES.length,
    mode: 'play',            // play | sleepy | who | cheer
    tiles: [],               // item ids on screen, in slot order
    counts: {},              // touches per item, for the every-third-touch rule
    touches: 0,              // touches since the last special mode
    specialIdx: 0,
    pending: null,           // { what, in } something that starts by itself a moment later
    asleep: [],
    who: null,               // { answer, wrong, hint, age }
    lastAnswer: null,
    idle: 0, quiet: 0,
  };
  s.tiles = PAGES[s.page].items.slice();

  const special = () => cfg.specials[s.specialIdx % cfg.specials.length];

  function lineFor(id) {
    s.counts[id] = (s.counts[id] || 0) + 1;
    return s.counts[id] % SAYS_EVERY === 0 ? `says.${id}` : `name.${id}`;
  }

  function backToPlay(events, type = 'resume') {
    s.mode = 'play';
    s.tiles = PAGES[s.page].items.slice();
    s.asleep = []; s.who = null; s.pending = null; s.touches = 0;
    events.push({ type, page: s.page, name: PAGES[s.page].name, tiles: s.tiles.slice() });
  }

  function startSpecial(events) {
    const sp = special();
    s.specialIdx++;
    s.touches = 0;
    if (sp.mode === 'sleepy') {
      s.mode = 'sleepy';
      s.asleep = s.tiles.slice();
      events.push({ type: 'sleep', tiles: s.tiles.slice() });
    } else {
      const items = PAGES[s.page].items;
      const pool = items.filter((id) => id !== s.lastAnswer);
      const answer = rng.pick(pool);
      const others = rng.shuffle(items.filter((id) => id !== answer)).slice(0, WHO_CHOICES - 1);
      s.mode = 'who';
      s.lastAnswer = answer;
      s.tiles = rng.shuffle([answer, ...others]);
      s.who = { answer, wrong: 0, hint: false, age: 0 };
      events.push({ type: 'ask', answer, tiles: s.tiles.slice(), line: `who.${answer}` });
    }
  }

  function touchItem(id, slot, events) {
    const line = lineFor(id);
    if (s.mode === 'sleepy') {
      const i = s.asleep.indexOf(id);
      if (i < 0) { events.push({ type: 'touch', id, slot, line }); return; }
      s.asleep.splice(i, 1);
      events.push({ type: 'wake', id, slot, line, left: s.asleep.length });
      if (!s.asleep.length) {
        s.mode = 'play'; s.touches = 0;
        events.push({ type: 'allAwake' });
      }
    } else if (s.mode === 'who') {
      if (id === s.who.answer) {
        s.mode = 'cheer';
        s.pending = { what: 'resume', in: CHEER_TIME };
        events.push({ type: 'right', id, slot, line: `says.${id}` });
      } else {
        s.who.wrong++;
        if (s.who.wrong >= WHO_HINT_AFTER) s.who.hint = true;
        events.push({ type: 'wrong', id, slot, line, hint: s.who.hint, answer: s.who.answer });
      }
    } else {
      events.push({ type: 'touch', id, slot, line });
      if (s.mode === 'play') {
        s.touches++;
        if (!s.pending && s.touches >= special().after) s.pending = { what: 'special', in: SPECIAL_DELAY };
      }
    }
  }

  /** A fresh touch at a stage position. Returns a list of things that happened. */
  function tap(x, y) {
    const events = [];
    s.idle = 0; s.quiet = 0;
    const tab = tabRects().findIndex((r) => inside(r, x, y, HIT_PAD));
    if (tab >= 0) {
      const same = tab === s.page && s.mode === 'play';
      s.page = tab;
      if (same) events.push({ type: 'page', same: true, page: tab, name: PAGES[tab].name, tiles: s.tiles.slice() });
      else backToPlay(events, 'page');
      return events;
    }
    const slot = tileRects(s.tiles.length).findIndex((r) => inside(r, x, y, HIT_PAD));
    if (slot >= 0) touchItem(s.tiles[slot], slot, events);
    else events.push({ type: 'miss', x, y });
    return events;
  }

  /** Advance time. Returns a list of things that happened. */
  function update(dt) {
    const events = [];
    s.idle += dt; s.quiet += dt;
    if (s.pending) {
      s.pending.in -= dt;
      if (s.pending.in <= 0) {
        const { what } = s.pending;
        s.pending = null;
        if (what === 'special') startSpecial(events);
        else backToPlay(events);
        s.idle = 0;
      }
    }
    if (s.mode === 'who') {
      s.who.age += dt;
      if (s.who.age >= WHO_TIMEOUT) backToPlay(events);
      else if (s.idle >= WHO_REASK) {
        s.idle = 0;
        s.who.hint = true;      // nobody is answering: show which one it is
        events.push({ type: 'ask', again: true, answer: s.who.answer, tiles: s.tiles.slice(), line: `who.${s.who.answer}`, hint: true });
      }
    } else if (s.mode !== 'cheer' && s.idle >= NUDGE_AFTER) {
      s.idle = 0;
      const pool = s.mode === 'sleepy' ? s.asleep : s.tiles;
      const id = rng.pick(pool);
      events.push({ type: 'nudge', id, slot: s.tiles.indexOf(id) });
    }
    return events;
  }

  return { state: s, tap, update };
}
