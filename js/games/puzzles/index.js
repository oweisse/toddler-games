// Chunky Puzzles. Drag (or tap) the big pieces from the tray into their holes on the board.
import { createPuzzles, LEVELS, SHAPES, PICTURE } from './logic.js';
import { shapeSvg, PICTURE_BG, CARD_HTML } from './art.js';
import { CATALOG } from '../../data/catalog.js';

const PARTY = ['#ef5350', '#ff9838', '#ffd23f', '#5cc46a', '#4a9df0', '#9b6be0', '#ff7fb0'];
const PRAISE = ['praise.1', 'praise.2', 'praise.3', 'praise.4', 'praise.5'];
const CHOOSE = { x: 726, y: 746, r: 38 };      // the "which puzzle?" button, bottom right of the board
const CARD = 210;                              // picture cards on the chooser sheet: four on top, four below (7 puzzles + Auto)
const CARDS = [0, 1, 2, 3].map((i) => ({ x: 215 + i * 250, y: 280 })).concat([0, 1, 2, 3].map((i) => ({ x: 215 + i * 250, y: 540 })));
const SAVE_KEY = 'tgh.puzzles.v1';             // where the auto level is remembered between visits
const isShape = (kind) => SHAPES.includes(kind);
const groupOf = (kind) => (isShape(kind) ? 'shape' : CATALOG[kind]?.kind || 'animal');
const KINDS = [...new Set(LEVELS.flatMap((l) => l.boards.flatMap((b) => (Array.isArray(b) ? b : b.items))))];

/**
 * Every sound effect of this game, in one place. The wooden clack and the soft boop are made here;
 * the rest come from the shared code-made effects. `later(fn, ms)` is the game's speed-aware timer.
 */
const makeFx = (audio, sfx, later) => {
  const ok = () => audio.ready;
  function tone(freq, { type = 'sine', peak = 0.4, attack = 0.004, decay = 0.1, slideTo = null, when = 0 } = {}) {
    const c = audio.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + attack + decay);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    o.connect(g).connect(audio.group('fx'));
    o.start(t); o.stop(t + attack + decay + 0.05);
    audio.trackFx(o);
  }
  return {
    /** Wood on wood: two short knocks tuned to G and D. n lifts the pitch a little with every piece. */
    clack(n = 0) {
      if (!ok()) return;
      const up = 1 + Math.min(n, 4) * 0.06;
      tone(392 * up, { type: 'triangle', peak: 0.55, attack: 0.002, decay: 0.07, slideTo: 300 * up });
      tone(1174.66 * up, { peak: 0.16, attack: 0.001, decay: 0.035 });
      tone(196 * up, { peak: 0.3, attack: 0.002, decay: 0.09, when: 0.012 });
    },
    /** A soft, low "not here": two round notes going down, never a buzzer. */
    boop() {
      if (!ok()) return;
      tone(261.63, { peak: 0.32, attack: 0.01, decay: 0.16, slideTo: 246 });
      tone(196, { peak: 0.28, attack: 0.01, decay: 0.22, when: 0.13 });
    },
    happy: (n) => later(() => sfx.chime(4 + (n % 5)), 90),
    pick: () => sfx.tick(),
    drop: () => sfx.tick(),
    hop: () => sfx.boing(),
    slide: () => sfx.whoosh(),
    board: () => sfx.whoosh(),
    appear: (i) => sfx.pop(3 + i),
    glow: () => sfx.chime(7),
    poke: (i) => sfx.pop(4 + i),
    miss: () => sfx.tick(),
    cheer: (i) => sfx.chime(5 + (i % 5)),
    done: () => sfx.fanfare(),
  };
};

const div = (cls, html) => {
  const el = document.createElement('div');
  el.className = cls;
  if (html) el.innerHTML = html;
  return el;
};
const px = (n) => `${n}px`;

function loadLevel() {
  try { const v = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}').level; return Number.isInteger(v) ? v : 0; } catch { return 0; }
}
function saveLevel(level) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level })); } catch {}
}

export default {
  id: 'puzzles',
  ownChooser: true,      // it has its own picture chooser on the board
  title: 'Chunky Puzzles',
  nameLine: 'hub.puzzles',
  levels: LEVELS.map((l) => l.name),
  card: { color: '#d9c7f5', html: CARD_HTML },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    this.timers = [];
    this.els = new Map();
    this.holes = new Map();
    this.shown = new Map();
    this.z = 10;
    this.cheers = 0;
    this.alive = true;
    this.fx = makeFx(ctx.audio, ctx.sfx, (fn, ms) => this.later(fn, ms));
    const set = ctx.opts.level ?? ctx.settings.difficulty?.puzzles;
    this.fixedLevel = Number.isInteger(set) ? Math.max(0, Math.min(LEVELS.length - 1, set)) : undefined;

    const el = div('puzzles');
    el.append(div('pz-bg'), div('pz-tray'));
    this.el = el;
    this.set = null;

    // Warm up the pictures (never longer than a moment) and the voice lines.
    const srcs = KINDS.filter((k) => !isShape(k)).map((k) => ctx.art.src(k));
    this.warm = srcs.map((src) => { const img = new Image(); img.src = src; return img; });
    await Promise.race([
      Promise.all(this.warm.map((img) => (img.complete ? null : new Promise((ok) => { img.onload = img.onerror = ok; })))),
      new Promise((ok) => setTimeout(ok, 700)),
    ]);
    if (!this.alive) return;
    ctx.voice.preload([...KINDS.map((k) => `name.${k}`), ...KINDS.filter((k) => CATALOG[k]?.fx).map((k) => `sound.${k}`), ...PRAISE]);

    root.replaceChildren(el);
    this.game = createPuzzles(ctx.rng, { fixedLevel: this.fixedLevel, startLevel: loadLevel() });
    this.buildChooser(el);
    this.offDown = ctx.pointers.on('down', (p) => {
      if (this.pickerOpen) return this.pickAt(p.x, p.y);
      if (Math.hypot(p.x - CHOOSE.x, p.y - CHOOSE.y) <= CHOOSE.r + 14) return this.openPicker(true);
      this.handle(this.game.down(p.id, p.x, p.y));
    });
    this.offMove = ctx.pointers.on('move', (p) => { if (!p.resting) this.handle(this.game.move(p.id, p.x, p.y)); });
    this.offUp = ctx.pointers.on('up', (p) => this.handle(this.game.up(p.id)));
    this.offCancel = ctx.pointers.on('cancel', (p) => this.handle(this.game.cancel(p.id)));
    this.handle(this.game.start());
  },

  /** A round button on the board opens a sheet of seven picture cards, one per kind of puzzle. */
  buildChooser(el) {
    const { ctx } = this;
    const btn = div('pz-choose');
    btn.style.cssText = `left:${CHOOSE.x - CHOOSE.r}px;top:${CHOOSE.y - CHOOSE.r}px;width:${CHOOSE.r * 2}px;height:${CHOOSE.r * 2}px`;
    btn.innerHTML = '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#fff" stroke="#3b2a20" stroke-width="5"/><rect x="20" y="20" width="17" height="17" rx="4" fill="#ef5350"/><rect x="43" y="20" width="17" height="17" rx="4" fill="#ffd23f"/><rect x="20" y="43" width="17" height="17" rx="4" fill="#5cc46a"/><rect x="43" y="43" width="17" height="17" rx="4" fill="#4a9df0"/></svg>';
    const sheet = div('pz-sheet');
    const pic = (id, extra = '') => `<img src="${ctx.art.src(id)}" style="${extra}" draggable="false">`;
    const shape = { circle: '<circle cx="50" cy="50" r="38" fill="#ef5350" stroke="#3b2a20" stroke-width="6"/>', square: '<rect x="14" y="14" width="72" height="72" rx="8" fill="#4a9df0" stroke="#3b2a20" stroke-width="6"/>', triangle: '<path d="M50 12 L90 86 L10 86 Z" fill="#5cc46a" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/>' };
    const faces = [
      `<div class="pz-mini pz-m2">${pic('cow')}${pic('duck')}</div>`,
      `<div class="pz-mini pz-m3">${pic('car')}${pic('train')}${pic('airplane')}</div>`,
      `<div class="pz-mini pz-m4">${pic('cow')}${pic('pig')}${pic('sheep')}${pic('duck')}</div>`,
      `<div class="pz-mini pz-m3">${Object.values(shape).map((g) => `<svg viewBox="0 0 100 100">${g}</svg>`).join('')}</div>`,
      `<div class="pz-mini pz-m2">${pic('lion', 'filter:brightness(0);opacity:.38')}${pic('lion')}</div>`,
      `<div class="pz-mini pz-cut pz-cut2">${pic('firetruck')}</div>`,
      `<div class="pz-mini pz-cut pz-cut4">${pic('lion')}</div>`,
      `<div class="pz-mini pz-auto"><svg viewBox="0 0 80 80" fill="none" stroke="#3b2a20" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M62 40 A22 22 0 1 1 52 21"/><path d="M50 8 L54 22 L40 26"/></svg></div>`,
    ];
    this.cards = CARDS.map((c, i) => {
      const card = div('pz-card');
      card.style.cssText = `left:${c.x - CARD / 2}px;top:${c.y - CARD / 2}px;width:${CARD}px;height:${CARD}px`;
      card.innerHTML = faces[i];
      sheet.appendChild(card);
      return card;
    });
    el.append(btn, sheet);
    this.sheet = sheet;
    this.pickerOpen = false;
  },

  openPicker(on) {
    this.pickerOpen = on;
    this.sheet.classList.toggle('is-open', on);
    const isAuto = this.fixedLevel === undefined;
    this.cards.forEach((c, i) => c.classList.toggle('is-on', i === LEVELS.length ? isAuto : (!isAuto && i === this.game.state.level)));
    this.ctx.sfx.tick();
  },

  pickAt(x, y) {
    const i = CARDS.findIndex((c) => Math.abs(x - c.x) <= CARD / 2 + 10 && Math.abs(y - c.y) <= CARD / 2 + 10);
    this.openPicker(false);
    if (i < 0) return;
    if (i === LEVELS.length) {
      if (this.fixedLevel === undefined) return;
      this.fixedLevel = undefined;
      this.ctx.settings.difficulty.puzzles = 'auto';
      this.ctx.settings.save();
      this.timers.forEach(clearTimeout); this.timers = [];
      this.ctx.sfx.chime(7);
      this.handle(this.game.choose('auto'));
      return;
    }
    if (this.fixedLevel === i && i === this.game.state.level) return;
    this.fixedLevel = i;
    this.ctx.settings.difficulty.puzzles = i;
    this.ctx.settings.save();
    this.timers.forEach(clearTimeout); this.timers = [];
    saveLevel(i);
    this.ctx.sfx.chime(i);
    this.handle(this.game.choose(i));
  },

  unmount() {
    this.alive = false;
    this.offDown?.(); this.offMove?.(); this.offUp?.(); this.offCancel?.();
    this.timers?.forEach(clearTimeout);
    this.timers = [];
    this.els?.clear();
    this.holes?.clear();
    this.shown?.clear();
    this.root?.replaceChildren();
    this.game = null;
    this.set = null;
  },

  /** A timer that respects ?speed= and is cleared on unmount. */
  later(fn, ms) {
    const id = setTimeout(() => {
      const i = this.timers.indexOf(id);
      if (i >= 0) this.timers.splice(i, 1);
      if (this.alive) fn();
    }, ms / (this.ctx.opts.speed || 1));
    this.timers.push(id);
    return id;
  },

  /** (Re)start a CSS animation class on an element; take it off again after ms. */
  flash(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    const key = el.pzKey || (el.pzKey = {});
    clearTimeout(key[cls]);
    if (ms) key[cls] = this.later(() => el.classList.remove(cls), ms);
  },

  /** The picture of one piece, as HTML. The same picture is used (darkened) for its hole. */
  artHtml(it) {
    if (isShape(it.kind)) return shapeSvg(it.kind);
    const img = `<img class="pz-art" draggable="false" alt="" src="${this.ctx.art.src(it.kind)}">`;
    if (!it.part) return img;
    return `<div class="pz-crop"><div class="pz-full" style="width:${PICTURE}px;height:${PICTURE}px;left:${-it.part.col * it.w}px;top:${-it.part.row * it.h}px">${PICTURE_BG}${img}</div></div>`;
  },

  /** Build the board, its holes and its pieces; the board before slides away. */
  buildBoard(board) {
    const old = this.set;
    if (old) {
      old.classList.remove('is-party');
      old.classList.add('is-out');
      this.later(() => old.remove(), 600);
    }
    this.els.clear(); this.holes.clear(); this.shown.clear();

    const cut = board.type === 'halves' || board.type === 'quads';
    const set = div(`pz-set pz-type-${board.type}${cut ? ' pz-cut' : ''}`);
    const box = div('pz-box');
    const holes = div('pz-holes');
    const layer = div('pz-pieces');
    box.append(div('pz-wood'), holes);
    set.append(box, layer);
    board.pieces.forEach((it, i) => {
      const art = this.artHtml(it);
      const hole = div('pz-hole');
      hole.style.cssText = `left:${px(it.holeX - it.w / 2)};top:${px(it.holeY - it.h / 2)};width:${px(it.w)};height:${px(it.h)}`;
      hole.append(div('pz-ring'), div('pz-dark', cut ? '' : art));
      if (board.type === 'peg' || cut) hole.append(div('pz-ghost', art));
      holes.appendChild(hole);
      this.holes.set(it.id, hole);

      const el = div(`pz-piece pz-is-${groupOf(it.kind)}`);
      el.style.cssText = `width:${px(it.w)};height:${px(it.h)};margin:${px(-it.h / 2)} 0 0 ${px(-it.w / 2)};--pz-i:${i}`;
      el.append(div('pz-shade'), div('pz-pic', art));
      el.style.transform = `translate(${it.x}px, ${it.y}px)`;
      layer.appendChild(el);
      this.els.set(it.id, el);
      this.later(() => this.fx.appear(it.slot ?? i), 420 + (it.slot ?? i) * 110);
    });
    this.flash(set, 'is-in', 1500);
    this.el.appendChild(set);
    this.set = set;
    this.fx.board();
  },

  say(id) { return this.ctx.voice.say(id); },

  handle(events) {
    const { ctx, fx } = this;
    for (const e of events) {
      const el = e.item && this.els.get(e.item.id);
      const hole = e.item && this.holes.get(e.item.id);
      switch (e.type) {
        case 'board':
          this.buildBoard(e.board);
          break;
        case 'pick':
          if (el) { el.classList.add('is-held'); el.classList.remove('is-wobble', 'is-land'); el.style.zIndex = ++this.z; }
          fx.pick();
          break;
        case 'drop':
          el?.classList.remove('is-held');
          fx.drop();
          break;
        case 'snap':
          el?.classList.remove('is-held');
          if (e.how === 'drift') fx.slide();
          break;
        case 'hop':
          el?.classList.remove('is-held');
          fx.hop();
          break;
        case 'land':
        case 'home':
          this.flash(el, 'is-land', 320);
          break;
        case 'place':
          if (el) { el.classList.remove('is-held', 'is-wobble', 'is-wiggle'); el.classList.add('is-placed'); el.style.zIndex = 1; }
          hole?.classList.remove('is-pulse', 'is-glow');
          hole?.classList.add('is-filled');
          this.flash(el, 'is-happy', 650);
          fx.clack(e.n - 1);
          fx.happy(e.n);
          ctx.particles.burst(e.item.holeX, e.item.holeY, { kind: 'sparkle', count: 12, colors: ['#fff', '#ffd23f', '#ff7fb0'], speed: 300, size: 24 });
          // A whole picture is named when it goes in; a cut picture when it is complete.
          if (!e.item.part || e.n === e.total) this.say(`name.${e.item.kind}`);
          break;
        case 'wrong': {
          el?.classList.remove('is-held');
          this.flash(el, 'is-wobble', 800);
          this.flash(this.holes.get(e.hole.id), 'is-boop', 500);
          fx.boop();
          if (e.pulse) hole?.classList.add('is-pulse');     // after a few tries the right hole shows itself
          break;
        }
        case 'slide':
          el?.classList.remove('is-wobble');
          break;
        case 'glow':
          this.flash(hole, 'is-glow', 3200);
          fx.glow();
          break;
        case 'nudge':
          this.flash(el, 'is-wiggle', 1300);
          this.flash(hole, 'is-glow', 2400);
          fx.slide();
          break;
        case 'poke':
          this.flash(el, 'is-happy', 650);
          fx.poke(e.item.slot ?? 0);
          ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: 6, colors: ['#fff', '#ffd23f'], speed: 200, size: 18 });
          if (CATALOG[e.item.kind]?.fx) this.say(`sound.${e.item.kind}`);
          else this.say(`name.${e.item.kind}`);
          break;
        case 'done': {
          const set = this.set, cut = !!e.board.pieces[0].part;
          this.later(() => {
            if (this.set !== set) return;
            set.classList.add('is-party');
            fx.done();
            ctx.particles.shower(PARTY);
          }, 450);
          this.later(() => { if (this.set === set) this.say(ctx.rng.pick(PRAISE)); }, cut ? 1700 : 1300);
          break;
        }
        case 'level':
          saveLevel(e.to);
          break;
        case 'cheer':
          fx.cheer(this.cheers++);
          ctx.particles.burst(e.x, e.y, { kind: 'confetti', count: 10, colors: PARTY, speed: 320, size: 14 });
          break;
        case 'miss':
          fx.miss();
          ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: 5, colors: ['#fff', '#ffe9a8'], speed: 160, size: 16 });
          break;
      }
    }
  },

  update(dt) {
    const { game } = this;
    if (!game) return;
    // A hand that just lies on a piece (a "resting" pointer) lets go of it, so the piece is never blocked.
    const holders = game.holders();
    if (holders.length) {
      const live = new Set(this.ctx.pointers.live().map((p) => p.id));
      for (const id of holders) if (!live.has(id)) this.handle(game.cancel(id));
    }
    this.handle(game.update(dt));
    for (const it of game.state.items) {
      const el = this.els.get(it.id);
      if (!el) continue;
      const t = `translate(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px)`;
      if (this.shown.get(it.id) !== t) { this.shown.set(it.id, t); el.style.transform = t; }
    }
  },

  debugInfo() {
    const s = this.game?.state;
    if (!s) return 'puzzles';
    return `puzzles: ${s.level + 1} ${LEVELS[s.level].name}${this.fixedLevel === undefined ? ' (auto)' : ''} board ${s.boards} ${s.phase}\n`
      + `wrong ${s.wrongs} taps ${s.hops} drifts ${s.drifts} clean ${s.clean} driftRun ${s.driftRun}\n`
      + s.items.map((it) => `${it.kind}:${it.state}${it.wrongs ? ' w' + it.wrongs : ''}`).join(' ');
  },
};
