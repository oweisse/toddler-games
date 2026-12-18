// "Pick or place": the rules shared by the learning games. No DOM and no audio, so it runs in Node.
//
// A game supplies makeRound(level, rng) which returns one round:
//   { mode: 'pick',  items: [{ key, x, y, w, h, answer: true|false, ... }] }
//       touch the one item that is the answer.
//   { mode: 'place', items: [{ key, x, y, w, h, goal: <target key> | null, ... }],
//                    targets: [{ key, x, y, w, h, spots?: [{x, y}], ... }], oneAtATime?: true }
//       (an item may carry its own `spot: {x, y}`, the exact place it lands on its target)
//       drag (or tap) every item that has a goal onto its target. Items without a goal are scenery.
// Extra fields on items, targets and the round are passed through untouched for the game's drawing.
//
// Nothing here can be failed: a wrong touch is reported (so the game can name what was touched),
// the right answer starts to hint after two wrong tries or a long pause, and levels move by themselves.

export const HIT_PAD = 20;        // the touch area extends this far beyond a picture
export const LIFT = 30;           // a carried picture sits this far above the finger
export const TAP_MOVE = 30;       // a touch that moved less than this is a tap
export const REACH = 150;         // let go this close to a target's edge and it counts as dropped there
export const HINT_WRONGS = 2;     // wrong tries before the right answer hints
export const IDLE_HINT = 7;       // s without a touch before the right answer hints
export const UP_AFTER = 3;        // clean rounds before the next level
export const DOWN_AFTER = 2;      // rounds in a row that needed hints before the level before
export const PARTY_TIME = 2.4;    // s of celebrating before the next round
export const LOCK_TIME = 0.5;     // s at the start of a round when touches are ignored (stray fingers)

export function createPickPlace(rng, { levels = 1, makeRound, fixedLevel, startLevel = 0 } = {}) {
  const clamp = (n) => Math.max(0, Math.min(levels - 1, n));
  let fixed = Number.isInteger(fixedLevel) ? clamp(fixedLevel) : undefined;
  const s = {
    level: fixed ?? clamp(Number.isInteger(startLevel) ? startLevel : 0),
    phase: 'play', round: null, items: [], targets: [],
    rounds: 0, clean: 0, helpedRun: 0,
    wrongs: 0, helped: false, hinted: false, idle: 0, lock: 0, partyT: 0, nextId: 1,
  };
  let ev = [];
  const flush = () => { const out = ev; ev = []; return out; };
  const targetOf = (key) => s.targets.find((t) => t.key === key);
  const inBox = (o, x, y, pad = 0) => Math.abs(x - o.x) <= o.w / 2 + pad && Math.abs(y - o.y) <= o.h / 2 + pad;
  const open = (it) => it.state === 'home';
  const todo = () => s.items.filter((it) => it.goal != null && it.state !== 'placed');

  function startRound() {
    const round = makeRound(s.level, rng);
    s.round = round; s.phase = 'play';
    s.wrongs = 0; s.helped = false; s.hinted = false; s.idle = 0; s.lock = s.rounds ? LOCK_TIME : 0;
    s.targets = (round.targets || []).map((t) => ({ ...t, count: 0 }));
    s.items = round.items.map((it) => ({
      ...it, id: s.nextId++, homeX: it.x, homeY: it.y, state: 'home', holder: null, wrongs: 0, moved: 0, downX: 0, downY: 0, pickX: 0, pickY: 0,
    }));
    if (round.mode === 'place' && round.oneAtATime) {
      const queue = s.items.filter((it) => it.goal != null);
      queue.slice(1).forEach((it) => { it.state = 'wait'; });
    }
    ev.push({ type: 'round', round, level: s.level, items: s.items, targets: s.targets, n: s.rounds });
  }

  function hint() {
    if (s.round.mode === 'pick') {
      const it = s.items.find((i) => i.answer);
      if (it) ev.push({ type: 'hint', item: it });
    } else {
      const it = todo().find(open) || todo()[0];
      if (it) ev.push({ type: 'hint', item: it, target: targetOf(it.goal) });
    }
    s.hinted = true;
  }

  function finish() {
    s.phase = 'party'; s.partyT = s.round.party ?? PARTY_TIME;
    s.rounds++;
    ev.push({ type: 'done', round: s.round, wrongs: s.wrongs, helped: s.helped });
    if (fixed !== undefined) return;
    const from = s.level;
    const hard = s.helped || s.wrongs >= HINT_WRONGS * 2;
    s.helpedRun = hard ? s.helpedRun + 1 : 0;
    if (!s.helped && s.wrongs === 0) s.clean++;
    if (s.helpedRun >= DOWN_AFTER && s.level > 0) s.level--;
    else if (s.clean >= UP_AFTER && s.level < levels - 1) s.level++;
    if (s.level !== from) { s.clean = 0; s.helpedRun = 0; ev.push({ type: 'level', from, to: s.level }); }
    else if (s.helpedRun >= DOWN_AFTER) s.helpedRun = 0;
  }

  function wrong(it, target) {
    s.wrongs++; it.wrongs++;
    ev.push({ type: 'wrong', item: it, target: target || null });
    if (it.wrongs >= HINT_WRONGS || s.wrongs >= HINT_WRONGS) hint();
  }

  function place(it, how) {
    const t = targetOf(it.goal);
    const spot = it.spot || t.spots?.[Math.min(t.count, t.spots.length - 1)] || { x: t.x, y: t.y };
    it.x = spot.x; it.y = spot.y; it.state = 'placed'; it.holder = null;
    t.count++;
    if (how === 'tap') s.helped = true;
    ev.push({ type: 'place', item: it, target: t, how });
    const left = todo();
    if (!left.length) return finish();
    if (s.round.oneAtATime) {
      const next = left.find((i) => i.state === 'wait');
      if (next) { next.state = 'home'; ev.push({ type: 'show', item: next }); }
    }
  }

  function goHome(it) {
    it.x = it.homeX; it.y = it.homeY; it.state = 'home'; it.holder = null;
    ev.push({ type: 'back', item: it });
  }

  /** A finger went down. */
  function down(id, x, y) {
    s.idle = 0;
    if (s.phase !== 'play' || s.lock > 0) return flush();
    const hits = s.items.filter((it) => open(it) && inBox(it, x, y, HIT_PAD));
    const it = hits.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (!it) { ev.push({ type: 'miss', x, y }); return flush(); }
    if (s.round.mode === 'pick') {
      if (it.answer) { it.state = 'placed'; ev.push({ type: 'right', item: it }); finish(); }
      else wrong(it);
      return flush();
    }
    if (it.goal == null) { ev.push({ type: 'poke', item: it }); return flush(); }
    it.state = 'held'; it.holder = id; it.moved = 0; it.downX = x; it.downY = y; it.pickX = it.x - x; it.pickY = it.y - y;
    ev.push({ type: 'lift', item: it });
    return flush();
  }

  function move(id, x, y) {
    const it = s.items.find((i) => i.state === 'held' && i.holder === id);
    if (!it) return flush();
    s.idle = 0;
    it.moved = Math.max(it.moved, Math.hypot(x - it.downX, y - it.downY));
    // The picture slides up from under the finger as it starts to move, so the child can see it.
    const lift = Math.min(1, it.moved / 60) * LIFT;
    it.x = x + it.pickX; it.y = y + it.pickY - lift;
    return flush();
  }

  function up(id) {
    const it = s.items.find((i) => i.state === 'held' && i.holder === id);
    if (!it) return flush();
    if (it.moved < TAP_MOVE) { place(it, 'tap'); return flush(); }      // a tap sends it to the right place
    // Dropped: the nearest target within reach decides.
    let best = null, bestD = Infinity;
    for (const t of s.targets) {
      const dx = Math.max(0, Math.abs(it.x - t.x) - t.w / 2), dy = Math.max(0, Math.abs(it.y - t.y) - t.h / 2);
      const d = Math.hypot(dx, dy);
      if (d <= REACH && d < bestD) { best = t; bestD = d; }
    }
    if (best && best.key === it.goal) place(it, 'drop');
    else if (best) { wrong(it, best); goHome(it); }
    else goHome(it);
    return flush();
  }

  /** A touch was taken away by the system: put the piece back. */
  function cancel(id) {
    const it = s.items.find((i) => i.state === 'held' && i.holder === id);
    if (it) goHome(it);
    return flush();
  }

  function update(dt) {
    if (s.lock > 0) s.lock -= dt;
    if (s.phase === 'party') {
      s.partyT -= dt;
      if (s.partyT <= 0) startRound();
      return flush();
    }
    if (!s.items.some((it) => it.state === 'held')) {
      s.idle += dt;
      if (s.idle >= IDLE_HINT) { s.idle = 0; ev.push({ type: 'idle' }); hint(); }
    }
    return flush();
  }

  /** The child (or a grown-up) picked a level: a fresh round of it now, and it stays there. */
  function choose(level) {
    fixed = clamp(level);
    s.level = fixed; s.clean = 0; s.helpedRun = 0;
    startRound();
    return flush();
  }

  startRound();
  return { state: s, down, move, up, cancel, update, choose, start: flush };
}
