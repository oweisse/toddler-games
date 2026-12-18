// Feed Momo game rules. No DOM and no audio in here, so it can be tested in Node.
//
// The logic owns every food's position (its centre, in stage units), so "a food
// can never be lost off-screen" is a rule that tests can check.

export const LEVELS = [{ name: 'free' }, { name: 'momo asks' }, { name: 'momo counts' }];
export const COUNT_MAX = 10;      // on 'momo counts' he wants a few foods and each one is counted aloud; this is the most there are words for
export const COUNT_DEFAULT = 5;   // how far he counts unless the grown-up chose otherwise (`countMax`)
export const FOODS = ['apple', 'banana', 'strawberry', 'orange', 'grapes', 'watermelon', 'carrot', 'cucumber',
  'tomato', 'corn', 'bread', 'cheese', 'egg', 'cookie', 'icecream'];
export const SILLY = ['sock', 'shoe', 'toycar'];

export const FOOD_SIZE = 150;     // picture size
export const HIT_PAD = 20;        // the hit area extends this far beyond the picture
export const LIFT = 40;           // a held food sits this far above the finger
export const SNAP = 110;          // a food this close to the mouth centre snaps in
export const TAP_MOVE = 30;       // a touch that moved less than this is a tap, not a drag
export const HOPS_TO_FEED = 3;    // taps that bring an untouched food from the table to the mouth
export const GOAL = 6;            // foods eaten until Momo is full
export const DROP_REST = 4;       // s a dropped food waits before it floats home
export const HOP_REST = 8;        // s a hopped food waits (longer: tapping children are slow)
export const FULL_TIME = 5;       // s of "I'm full" celebration before the next round
export const AUTO_ASK_AFTER = 5;  // on 'auto', Momo starts asking after this many finished rounds
export const SILLY_SPITS = 2;     // a silly item leaves the table after being spat out this often
export const HINT_AFTER = 2;      // misses before the wanted food wiggles
export const IDLE_NUDGE = 12;     // s without a touch before something wiggles

const SPAWN_DELAY = 1.0, ASK_DELAY = 1.9, FIRST_ASK = 1.3, HOP_TIME = 0.34, HOME_TIME = 1.1, BACK_TIME = 0.65;

/** Everything about where things are. Slots are the foods' places on the table (centres). */
export const LAYOUT = {
  W: 1180, H: 820, margin: 30,
  slots: [{ x: 270, y: 285 }, { x: 270, y: 525 }, { x: 510, y: 645 }],
  mouth: { x: 860, y: 600, w: 380, h: 300 },     // hit rectangle is centred on x, y
  momo: { x: 860, y: 530, r: 215 },              // Momo's body, for pokes
};

/** Which level to play. `fixed` is a level index (from the parent screen or ?level=), anything else means auto. */
export function levelFor(fixed, roundsDone) {
  if (Number.isInteger(fixed)) return Math.max(0, Math.min(LEVELS.length - 1, fixed));
  if (roundsDone < AUTO_ASK_AFTER) return 0;
  return (roundsDone - AUTO_ASK_AFTER) % 3 === 2 ? 2 : 1;       // every third round after that is a counting round
}

const zonesOf = ({ W, H }) => ({
  'home button': { x: 0, y: 0, w: 170, h: 170 },
  'top-right corner': { x: W - 130, y: 0, w: 130, h: 130 },
  'bottom-left corner': { x: 0, y: H - 130, w: 130, h: 130 },
});
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const hitRect = (c, size = FOOD_SIZE, pad = HIT_PAD) => ({ x: c.x - size / 2 - pad, y: c.y - size / 2 - pad, w: size + pad * 2, h: size + pad * 2 });

/** Layout rule check, used by the tests. Returns a list of problems (empty when fine). */
export function layoutProblems(L = LAYOUT, { gap = 40, min = 120 } = {}) {
  const bad = [];
  const { W, H, margin } = L;
  const targets = L.slots.map((s, i) => ({ id: `slot ${i}`, ...hitRect(s) }));
  targets.push({ id: 'mouth', x: L.mouth.x - L.mouth.w / 2, y: L.mouth.y - L.mouth.h / 2, w: L.mouth.w, h: L.mouth.h });
  if (FOOD_SIZE < min) bad.push(`food smaller than ${min}`);
  targets.forEach((t, i) => {
    if (t.x < margin || t.y < margin || t.x + t.w > W - margin || t.y + t.h > H - margin) bad.push(`${t.id}: inside the outer ${margin} units`);
    for (const [name, z] of Object.entries(zonesOf(L))) if (overlap(t, z)) bad.push(`${t.id}: overlaps the ${name} zone`);
    for (const o of targets.slice(i + 1)) {
      const dx = Math.max(o.x - (t.x + t.w), t.x - (o.x + o.w));
      const dy = Math.max(o.y - (t.y + t.h), t.y - (o.y + o.h));
      if (Math.max(dx, dy) < gap) bad.push(`${t.id} and ${o.id}: closer than ${gap}`);
    }
  });
  return bad;
}

/**
 * fixedLevel: a level index, or undefined for auto.
 * Every call (down, move, up, update) returns the list of things that happened.
 */
export function createFeed(rng, { fixedLevel, layout = LAYOUT, roundsDone = 0, countMax = COUNT_DEFAULT } = {}) {
  const most = Math.max(1, Math.min(COUNT_MAX, Math.round(countMax) || COUNT_DEFAULT));
  const L = layout;
  const half = FOOD_SIZE / 2;
  const lo = { x: L.margin + half, y: L.margin + half }, hi = { x: L.W - L.margin - half, y: L.H - L.margin - half };
  const zones = Object.values(zonesOf(L));
  const s = {
    level: 0, phase: 'play',          // play -> full -> play ...
    items: [], pending: [],           // foods on the stage; spawns that are on their way
    eaten: 0, goal: GOAL, rounds: roundsDone, askRounds: 0, choices: 3,
    request: null, misses: 0, askIn: 0, fullT: 0,
    sillyAt: 1, sillyDone: false, idle: 0, time: 0, nextId: 1, bag: [], lastAsk: null,
  };
  let ev = [];
  const flush = () => { const out = ev; ev = []; return out; };

  const clampTo = (it) => {
    it.x = Math.max(lo.x, Math.min(hi.x, it.x));
    it.y = Math.max(lo.y, Math.min(hi.y, it.y));
  };
  const inMouth = (x, y) => (Math.abs(x - L.mouth.x) <= L.mouth.w / 2 && Math.abs(y - L.mouth.y) <= L.mouth.h / 2)
    || Math.hypot(x - L.mouth.x, y - L.mouth.y) <= SNAP;
  const edible = (it) => !it.silly;
  const onStage = (kind) => s.items.some((it) => it.kind === kind) || s.pending.some((p) => p.kind === kind);

  function nextKind() {
    for (let tries = 0; tries < FOODS.length * 2 + 2; tries++) {
      if (!s.bag.length) s.bag = rng.shuffle(FOODS);
      const k = s.bag.pop();
      if (!onStage(k)) return k;
    }
    return FOODS.find((k) => !onStage(k)) || FOODS[0];
  }

  function spawn(slot, wantSilly = false) {
    const silly = wantSilly;
    const home = L.slots[slot];
    const kind = silly ? rng.pick(SILLY) : nextKind();
    const it = {
      id: s.nextId++, kind, silly, slot, x: home.x, y: home.y, homeX: home.x, homeY: home.y,
      state: 'table',                 // table | held | dropped | hop | home | back
      holder: null, hops: 0, spits: 0, rest: 0, tw: null, moved: 0, downX: 0, downY: 0, pickX: 0, pickY: 0,
    };
    s.items.push(it);
    ev.push({ type: 'spawn', item: it });
    return it;
  }

  function tween(it, x1, y1, dur, arc, state) {
    it.tw = { x0: it.x, y0: it.y, x1, y1, t: 0, dur, arc };
    it.state = state;
  }

  function startRound() {
    s.level = levelFor(fixedLevel, s.rounds);
    s.phase = 'play';
    s.items = []; s.pending = [];
    s.eaten = 0; s.misses = 0; s.request = null; s.idle = 0;
    s.goal = s.level === 2 ? rng.int(1, most) : GOAL;
    s.choices = s.level === 1 && s.askRounds < 1 ? 2 : 3;
    s.sillyDone = !(s.level === 0 || s.choices === 3);
    s.sillyAt = rng.int(1, 3);
    s.askIn = s.level === 1 ? FIRST_ASK : 0;
    ev.push({ type: 'round', level: s.level, round: s.rounds, goal: s.goal });
    const slots = s.choices === 2 ? [1, 2] : [0, 1, 2];
    for (const slot of slots) spawn(slot);
  }

  function ask() {
    const options = s.items.filter(edible);
    if (!options.length) return false;
    const fresh = options.filter((it) => it.kind !== s.lastAsk);
    const it = rng.pick(fresh.length ? fresh : options);
    s.request = it.kind; s.lastAsk = it.kind; s.misses = 0;
    ev.push({ type: 'ask', kind: it.kind, item: it });
    return true;
  }

  function sendBack(it, type) {
    it.holder = null; it.hops = 0;
    tween(it, it.homeX, it.homeY, BACK_TIME, type === 'bleh' ? 190 : 110, 'back');
    ev.push({ type, item: it });
  }

  /** A food has reached Momo's mouth. */
  function arrive(it) {
    if (s.phase !== 'play') return sendBack(it, 'wait');
    if (it.silly) {
      it.spits++;
      return sendBack(it, 'bleh');
    }
    if (s.level === 1) {
      if (!s.request) return sendBack(it, 'wait');
      if (it.kind !== s.request) {
        s.misses++;
        sendBack(it, 'wrong');
        const wanted = s.items.find((o) => o.kind === s.request);
        if (s.misses >= HINT_AFTER && wanted) ev.push({ type: 'hint', item: wanted });
        return;
      }
    }
    s.items.splice(s.items.indexOf(it), 1);
    s.eaten++;
    ev.push({ type: 'eat', item: it, n: s.eaten, asked: s.level === 1, counted: s.level === 2 });
    if (s.eaten >= s.goal) {
      s.phase = 'full'; s.fullT = FULL_TIME; s.request = null; s.pending = [];
      ev.push({ type: 'clear', items: s.items.slice() });
      s.items = [];
      ev.push({ type: 'full', round: s.rounds });
      return;
    }
    s.pending.push({ slot: it.slot, t: SPAWN_DELAY, kind: null });
    if (s.level === 1) { s.request = null; s.askIn = ASK_DELAY; }
  }

  /** Where the next tap-hop lands: part of the way, and never inside the mouth until the last hop. */
  function hopTarget(it) {
    const far = Math.hypot(L.mouth.x - it.homeX, L.mouth.y - it.homeY) || 1;
    const dist = Math.hypot(L.mouth.x - it.x, L.mouth.y - it.y);
    const left = Math.min(HOPS_TO_FEED - it.hops, Math.max(1, Math.ceil(dist / (far / HOPS_TO_FEED) - 0.01)));
    if (left <= 1) return { x: L.mouth.x, y: L.mouth.y, last: true };
    let edge = 0;                      // furthest point on the way that is still outside the mouth
    for (let t = 0; t <= 1; t += 0.02) {
      if (inMouth(it.x + (L.mouth.x - it.x) * t, it.y + (L.mouth.y - it.y) * t)) break;
      edge = t;
    }
    const k = Math.max(0, edge - 0.04) / (left - 1);
    return { x: it.x + (L.mouth.x - it.x) * k, y: it.y + (L.mouth.y - it.y) * k, last: false };
  }

  const pickable = (it) => it.state !== 'back' && it.state !== 'held';
  function itemAt(x, y) {
    let best = null, bestD = Infinity;
    for (const it of s.items) {
      if (!pickable(it)) continue;
      if (Math.abs(it.x - x) > half + HIT_PAD || Math.abs(it.y - y) > half + HIT_PAD) continue;
      const d = Math.hypot(it.x - x, it.y - y);
      if (d < bestD) { best = it; bestD = d; }
    }
    return best;
  }

  /** A new finger. */
  function down(pid, x, y) {
    s.idle = 0;
    const it = s.phase === 'play' ? itemAt(x, y) : null;
    if (it) {
      it.pickX = it.x; it.pickY = it.y; it.downX = x; it.downY = y; it.moved = 0;
      it.state = 'held'; it.holder = pid; it.tw = null;
      it.x = x; it.y = y - LIFT;
      clampTo(it);
      ev.push({ type: 'pick', item: it });
      if (inMouth(it.x, it.y) && !inMouth(it.pickX, it.pickY)) arrive(it);
    } else if (Math.hypot(x - L.momo.x, y - L.momo.y) <= L.momo.r) ev.push({ type: 'poke', x, y });
    else ev.push({ type: 'miss', x, y });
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
    if (it.moved >= TAP_MOVE && inMouth(it.x, it.y)) arrive(it);
    return flush();
  }

  /** A finger lifted. */
  function up(pid) {
    const it = s.items.find((o) => o.holder === pid && o.state === 'held');
    if (!it) return flush();
    it.holder = null;
    if (it.moved < TAP_MOVE) {
      // A tap: hop towards Momo from where the food was before the touch.
      it.x = it.pickX; it.y = it.pickY;
      const to = hopTarget(it);
      it.hops++;
      tween(it, to.x, to.y, HOP_TIME, 90, 'hop');
      ev.push({ type: 'hop', item: it, n: it.hops, last: to.last });
    } else if (inMouth(it.x, it.y)) arrive(it);
    else {
      it.state = 'dropped';
      // Never leave a target lying on the home button or in the grown-ups' corners.
      it.rest = zones.some((z) => overlap(hitRect(it), z)) ? 0 : DROP_REST;
      ev.push({ type: 'drop', item: it });
    }
    return flush();
  }

  /** The finger turned out to be a resting palm: put the food back where it was, no hop. */
  function cancel(pid) {
    const it = s.items.find((o) => o.holder === pid && o.state === 'held');
    if (!it) return flush();
    it.holder = null;
    it.x = it.pickX; it.y = it.pickY;
    it.state = 'dropped';
    it.rest = it.x === it.homeX && it.y === it.homeY ? 0 : DROP_REST;
    ev.push({ type: 'drop', item: it });
    return flush();
  }

  function update(dt) {
    s.time += dt;
    if (s.phase === 'full') {
      s.fullT -= dt;
      if (s.fullT <= 0) {
        s.rounds++;
        if (s.level === 1) s.askRounds++;
        startRound();
      }
      return flush();
    }

    for (let i = s.pending.length - 1; i >= 0; i--) {
      const p = s.pending[i];
      p.t -= dt;
      if (p.t > 0) continue;
      s.pending.splice(i, 1);
      const silly = !p.noSilly && !s.sillyDone && s.eaten >= s.sillyAt && !s.items.some((it) => it.silly);
      if (silly) s.sillyDone = true;
      spawn(p.slot, silly);
    }

    for (const it of s.items.slice()) {
      if (it.tw) {
        const tw = it.tw;
        tw.t = Math.min(tw.dur, tw.t + dt);
        const k = tw.t / tw.dur, e = k * k * (3 - 2 * k);
        it.x = tw.x0 + (tw.x1 - tw.x0) * e;
        it.y = tw.y0 + (tw.y1 - tw.y0) * e - tw.arc * 4 * k * (1 - k);
        clampTo(it);
        if (k >= 1) {
          it.tw = null;
          if (it.state === 'hop') {
            if (inMouth(it.x, it.y)) arrive(it);
            else { it.state = 'dropped'; it.rest = HOP_REST; ev.push({ type: 'land', item: it }); }
          } else {
            const was = it.state;
            it.state = 'table'; it.hops = 0;
            ev.push({ type: 'home', item: it, was });
            if (it.silly && it.spits >= SILLY_SPITS) {
              s.items.splice(s.items.indexOf(it), 1);
              ev.push({ type: 'leave', item: it });
              s.pending.push({ slot: it.slot, t: SPAWN_DELAY * 0.6, noSilly: true });
            }
          }
        }
      } else if (it.state === 'dropped') {
        it.rest -= dt;
        if (it.rest <= 0) tween(it, it.homeX, it.homeY, HOME_TIME, 0, 'home');
      }
    }

    if (s.level === 1 && !s.request) {
      s.askIn -= dt;
      if (s.askIn <= 0 && !ask()) s.askIn = 0.2;
    }

    s.idle += dt;
    if (s.idle >= IDLE_NUDGE) {
      s.idle = 0;
      const wanted = s.request && s.items.find((o) => o.kind === s.request);
      const options = s.items.filter((it) => edible(it) && it.state !== 'held');
      const item = wanted || (options.length ? rng.pick(options) : null);
      if (item) ev.push({ type: 'nudge', item, kind: s.request });
    }
    return flush();
  }

  /** The newest held food (Momo watches it), or null. */
  const watched = () => {
    let best = null;
    for (const it of s.items) if (it.state === 'held' || it.tw) best = it;
    return best;
  };

  /** Pointer ids that are carrying a food right now. */
  const holders = () => s.items.filter((it) => it.state === 'held').map((it) => it.holder);

  startRound();
  return { state: s, layout: L, down, move, up, cancel, update, watched, holders, inMouth, start: flush };
}
