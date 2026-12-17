// Pop! game rules. No DOM and no audio in here, so it can be tested in Node.

export const LEVELS = [
  { name: 'easy', d: 190, speed: 50, max: 5, sway: 20, passenger: 1 / 3 },
  { name: 'normal', d: 160, speed: 75, max: 7, sway: 35, passenger: 1 / 4 },
  { name: 'harder', d: 130, speed: 105, max: 9, sway: 50, passenger: 1 / 4 },
];
export const POPS_FOR_GIANT = 15;
export const GIANT_TAPS = 5;
export const HIT_PAD = 20;        // hit area extends this far beyond the picture
const MIN_GAP = 180;              // spacing between floaters near the bottom
const HISTORY = 20;

export function createPop(rng, { level = 0, W = 1180, H = 820, margin = 30, passengers = [], colors = 6 } = {}) {
  const cfg = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level))];
  const s = {
    cfg, level, W, H, floaters: [], giant: null, pops: 0, phase: 'play', // play -> giant -> done
    history: [], spawnIn: 0.2, nextId: 1, time: 0,
  };

  function spawn() {
    const r = cfg.d / 2;
    for (let attempt = 0; attempt < 8; attempt++) {
      const x = rng.range(margin + r + cfg.sway, W - margin - r - cfg.sway);
      const clash = s.floaters.some((f) => f.y > H - 220 && Math.abs(f.baseX - x) < MIN_GAP);
      if (clash) continue;
      const f = {
        id: s.nextId++, baseX: x, x, y: H + r + 10, r, speed: cfg.speed * rng.range(0.85, 1.15),
        phase: rng.range(0, 6.28), freq: rng.range(0.6, 1.1), color: rng.int(0, colors - 1),
        passenger: passengers.length && rng.chance(cfg.passenger) ? rng.pick(passengers) : null,
      };
      s.floaters.push(f);
      return f;
    }
    return null;
  }

  /** Advance time. Returns a list of things that happened. */
  function update(dt) {
    const events = [];
    s.time += dt;
    for (let i = s.floaters.length - 1; i >= 0; i--) {
      const f = s.floaters[i];
      f.y -= f.speed * dt;
      f.x = f.baseX + Math.sin(s.time * f.freq + f.phase) * cfg.sway;
      if (f.y < -f.r - 10) {
        s.floaters.splice(i, 1);
        s.history.push(0);
        events.push({ type: 'escape', f });
      }
    }
    if (s.giant) {
      const g = s.giant;
      if (g.y > H / 2) g.y = Math.max(H / 2, g.y - 150 * dt);
      g.x = W / 2 + Math.sin(s.time * 0.8) * 30;
    }
    if (s.phase === 'play') {
      s.spawnIn -= dt;
      if (s.spawnIn <= 0 && s.floaters.length < cfg.max) {
        const f = spawn();
        if (f) events.push({ type: 'spawn', f });
        s.spawnIn = rng.range(0.35, 0.9);
      }
    }
    while (s.history.length > HISTORY) s.history.shift();
    return events;
  }

  const within = (o, x, y) => Math.hypot(o.x - x, o.y - y) <= o.r + HIT_PAD;

  function popFloater(f, events) {
    s.floaters.splice(s.floaters.indexOf(f), 1);
    s.pops++;
    s.history.push(1);
    events.push({ type: 'pop', f, step: s.pops });
    if (s.phase === 'play' && s.pops >= POPS_FOR_GIANT) {
      s.phase = 'giant';
      const r = Math.min(240, cfg.d * 1.5);
      s.giant = { id: s.nextId++, x: W / 2, y: H + r + 10, r, taps: 0, color: rng.int(0, colors - 1) };
      events.push({ type: 'giant', g: s.giant });
    }
  }

  /** A finger moving or resting on the stage: pops ordinary floaters only. */
  function sweep(x, y) {
    const events = [];
    for (let i = s.floaters.length - 1; i >= 0; i--) {
      if (within(s.floaters[i], x, y)) { popFloater(s.floaters[i], events); break; }
    }
    return events;
  }

  /** A fresh touch. Can also hit the giant. */
  function tap(x, y) {
    const events = sweep(x, y);
    if (events.length) return events;
    if (s.giant && s.phase === 'giant' && within(s.giant, x, y)) {
      s.giant.taps++;
      if (s.giant.taps >= GIANT_TAPS) {
        events.push({ type: 'giantPop', g: s.giant });
        s.giant = null;
        s.phase = 'done';
      } else events.push({ type: 'giantTap', g: s.giant, n: s.giant.taps });
      return events;
    }
    events.push({ type: 'miss', x, y });
    return events;
  }

  /** Level for the next round: at most one step up or down. */
  function nextLevel() {
    if (s.history.length < 10) return s.level;
    const rate = s.history.reduce((a, b) => a + b, 0) / s.history.length;
    if (rate > 0.8) return Math.min(LEVELS.length - 1, s.level + 1);
    if (rate < 0.4) return Math.max(0, s.level - 1);
    return s.level;
  }

  return { state: s, update, tap, sweep, nextLevel };
}
