// Feed Momo. Drag (or tap) food from the picnic blanket into Momo's mouth.
import { createFeed, LEVELS, FOODS, SILLY, LAYOUT, GOAL, COUNT_DEFAULT } from './logic.js';
import { MOMO, momoSvg, sceneSvg, bubbleSvg, burpSvg, CARD_HTML } from './momo.js';

const UNIT = MOMO.size / 200;                                    // one Momo drawing unit in stage units
const MOUTH = { x: MOMO.x + MOMO.mouth.x * UNIT, y: MOMO.y + MOMO.mouth.y * UNIT };
const EYES = MOMO.eyes.map((e) => ({ x: MOMO.x + e.x * UNIT, y: MOMO.y + e.y * UNIT }));
const PARTY = ['#ef5350', '#ff9838', '#ffd23f', '#5cc46a', '#4a9df0', '#9b6be0', '#ff7fb0'];
const CRUMBS = ['#fff6e3', '#ffd23f', '#ff9838', '#ffffff'];
const SAVE_KEY = 'tgh.feed.v1';
const loadRounds = () => { try { const v = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}').roundsDone; return Number.isInteger(v) && v >= 0 ? v : 0; } catch { return 0; } };
const saveRounds = (roundsDone) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ roundsDone })); } catch {} };

/**
 * Every sound effect of this game, in one place. They are built from the shared
 * code-made effects for now; swap in real munch / burp / rumble / bleh sounds here.
 * `later(fn, ms)` is the game's speed-aware timer.
 */
const makeFx = (sfx, later) => {
  const seq = (calls, gap) => calls.forEach((fn, i) => (i ? later(fn, i * gap) : fn()));
  return {
    rumble: () => seq([() => sfx.wobble(3), () => sfx.wobble(2), () => sfx.wobble(3), () => sfx.wobble(2)], 130),
    munch: () => seq([() => sfx.pop(3), () => sfx.pop(4), () => sfx.pop(5)], 300),
    burp: () => seq([() => sfx.wobble(1), () => sfx.wobble(5)], 150),
    burpPop: () => sfx.pop(8),
    bleh: () => seq([() => sfx.wobble(6), () => sfx.wobble(3), () => sfx.wobble(1)], 140),
    giggle: () => seq([() => sfx.chime(6), () => sfx.chime(8), () => sfx.chime(7)], 110),
    nope: () => seq([() => sfx.wobble(4), () => sfx.wobble(3)], 150),
    right: () => seq([() => sfx.chime(5), () => sfx.chime(7), () => sfx.chime(9)], 100),
    appear: (slot) => sfx.pop(5 + slot),
    pick: () => sfx.tick(),
    drop: () => sfx.tick(),
    hop: () => sfx.boing(),
    ask: () => sfx.chime(7),
    psst: () => sfx.whoosh(),
    poke: () => sfx.boing(),
    miss: () => sfx.tick(),
    full: () => sfx.fanfare(),
  };
};

const div = (cls, html) => {
  const el = document.createElement('div');
  el.className = cls;
  if (html) el.innerHTML = html;
  return el;
};

export default {
  id: 'feed',
  title: 'Feed Momo',
  nameLine: 'hub.feed',
  levels: LEVELS.map((l) => l.name),
  options: [{ key: 'countMax', label: 'Count up to', values: [3, 5, 7, 10], def: COUNT_DEFAULT }],     // shown on the options sheet and the grown-ups' screen
  card: { color: '#b9eaa5', html: CARD_HTML },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    this.timers = [];
    this.poses = new Map();
    this.els = new Map();
    this.z = 1;
    this.look = { x: 0, y: 0 };
    this.voiceSeq = 0;
    this.alive = true;
    this.fx = makeFx(ctx.sfx, (fn, ms) => this.later(fn, ms));
    const set = ctx.opts.level ?? ctx.settings.difficulty?.feed;
    this.fixedLevel = Number.isInteger(set) ? Math.max(0, Math.min(LEVELS.length - 1, set)) : undefined;
    this.countMax = ctx.settings.gameOpts?.feed?.countMax ?? COUNT_DEFAULT;

    const el = div('feed');
    this.bg = div('fd-bg', sceneSvg(LAYOUT.slots));
    this.momo = div('fd-momo');
    this.momoIn = div('fd-momo-in', momoSvg());
    this.momo.appendChild(this.momoIn);
    this.burp = div('fd-burp', burpSvg());
    this.bubble = div('fd-bubble', bubbleSvg());
    this.bubbleImg = document.createElement('img');
    this.bubbleImg.alt = '';
    this.bubble.appendChild(this.bubbleImg);
    this.layer = div('fd-foods');
    el.append(this.bg, this.momo, this.burp, this.bubble, this.layer);
    if (ctx.opts.debug) {
      const m = LAYOUT.mouth, zone = div('fd-zone');
      zone.style.cssText = `left:${m.x - m.w / 2}px;top:${m.y - m.h / 2}px;width:${m.w}px;height:${m.h}px`;
      el.appendChild(zone);
    }
    this.el = el;
    this.pupils = [...(this.momoIn.querySelectorAll?.('.m-pupil') || [])];
    this.body = this.momoIn.querySelector?.('.m-body');
    this.tummy = this.momoIn.querySelector?.('.m-tummy');

    // Warm up the pictures (never longer than a moment) and the voice lines.
    const ids = [...FOODS, ...SILLY];
    await Promise.race([ctx.art.preload(ids), new Promise((ok) => setTimeout(ok, 700))]);
    if (!this.alive) return;
    ctx.voice.preload(['momo.yum', 'momo.full', 'momo.bleh', ...FOODS.map((id) => `name.${id}`), ...FOODS.map((id) => `momo.wants.${id}`),
      ...Array.from({ length: this.countMax }, (_, i) => [`count.${i + 1}`, `momo.count.${i + 1}`]).flat()]);

    root.replaceChildren(el);
    this.game = createFeed(ctx.rng, { fixedLevel: this.fixedLevel, roundsDone: loadRounds(), countMax: this.countMax });
    this.offDown = ctx.pointers.on('down', (p) => {
      if (this.tryReplay(p.x, p.y)) return;
      this.handle(this.game.down(p.id, p.x, p.y));
    });
    this.offMove = ctx.pointers.on('move', (p) => { if (!p.resting) this.handle(this.game.move(p.id, p.x, p.y)); });
    this.offUp = ctx.pointers.on('up', (p) => this.handle(this.game.up(p.id)));
    this.offCancel = ctx.pointers.on('cancel', (p) => this.handle(this.game.cancel(p.id)));
    this.handle(this.game.start());
  },

  unmount() {
    this.alive = false;
    this.offDown?.(); this.offMove?.(); this.offUp?.(); this.offCancel?.();
    this.timers?.forEach(clearTimeout);
    this.timers = [];
    this.poses?.clear();
    this.els?.clear();
    this.root?.replaceChildren();
    this.game = null;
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
    const key = el.fdKey || (el.fdKey = {});
    clearTimeout(key[cls]);
    if (ms) key[cls] = this.later(() => el.classList.remove(cls), ms);
  },
  pose(cls, ms) { this.flash(this.momo, cls, ms); },

  makeFood(it) {
    const el = div('fd-food');
    const pic = div('fd-pic');
    pic.appendChild(this.ctx.art.img(it.kind));
    el.append(div('fd-shade'), pic);
    el.style.transform = `translate(${it.x}px, ${it.y}px)`;
    this.layer.appendChild(el);
    this.els.set(it.id, el);
    this.flash(el, 'is-in', 400);
    return el;
  },

  /** Take a food's picture off the stage with a small animation. */
  vanish(it, cls, ms, transform) {
    const el = this.els.get(it.id);
    if (!el) return;
    this.els.delete(it.id);
    el.classList.remove('is-held');
    el.classList.add(cls);
    if (transform) el.style.transform = transform;
    this.later(() => el.remove(), ms);
  },

  grow(n) {
    if (this.body) this.body.style.transform = `scale(${1 + 0.03 * n}, ${1 + 0.006 * n})`;
    if (this.tummy) this.tummy.style.transform = `scale(${1 + 0.05 * n})`;
  },

  /** "Yum!" and then the food's name, paced by the real speaking speed. */
  sayYum(kind) {
    this.voiceSeq++;
    this.ctx.voice.sayAll(['momo.yum', `name.${kind}`], 140);
  },

  /** Tapping Momo's thought bubble or the counting dots replays what Momo asked for. */
  tryReplay(x, y) {
    const s = this.game?.state;
    if (!s || s.phase !== 'play') return false;
    if (s.level === 1 && s.request && x >= 690 && x <= 930 && y >= 10 && y <= 270) {
      this.flash(this.bubble, 'is-pulse', 1100);
      this.fx.ask();
      this.ctx.voice.say(`momo.wants.${s.request}`);
      return true;
    }
    if (s.level === 2 && this.dots && x >= 220 && x <= 960 && y >= 16 && y <= 130) {
      this.flash(this.dots, 'is-pulse', 600);
      this.fx.ask();
      this.ctx.voice.say(`momo.count.${s.goal}`);
      return true;
    }
    return false;
  },

  showWant(kind) {
    this.bubbleImg.src = this.ctx.art.src(kind);
    this.bubble.classList.add('is-show');
    this.flash(this.bubble, 'is-pulse', 1100);
  },

  handle(events) {
    const { ctx, fx } = this;
    for (const e of events) {
      const el = e.item && this.els.get(e.item.id);
      switch (e.type) {
        case 'round':
          for (const old of this.els.values()) old.remove();
          this.els.clear();
          this.momo.classList.remove('is-full', 'is-dance', 'is-open');
          this.bubble.classList.remove('is-show');
          this.grow(0);
          this.dots?.remove(); this.dots = null;
          if (e.level === 2) {                              // "Two, please!" and as many empty dots
            this.dots = div('fd-dots' + (e.goal > 5 ? ' is-many' : ''));
            for (let i = 0; i < e.goal; i++) this.dots.appendChild(div('fd-dot'));
            this.el.appendChild(this.dots);
            this.later(() => { if (this.game?.state.phase === 'play') ctx.voice.say(`momo.count.${e.goal}`); }, 900);
          }
          // Tummy rumbles, then the mouth opens.
          fx.rumble();
          this.pose('is-rumble', 800);
          this.later(() => { if (this.game?.state.phase === 'play') this.momo.classList.add('is-open'); }, 500);
          break;
        case 'spawn':
          this.makeFood(e.item);
          fx.appear(e.item.slot);
          break;
        case 'pick':
          if (el) { el.classList.add('is-held'); el.style.zIndex = ++this.z; }
          fx.pick();
          break;
        case 'drop':
          el?.classList.remove('is-held');
          fx.drop();
          break;
        case 'hop':
          el?.classList.remove('is-held');
          fx.hop();
          break;
        case 'land':
          this.flash(el, 'is-land', 320);
          break;
        case 'home':
          if (e.was === 'back' && e.item.silly) {           // the sock is back on the table: Momo giggles
            fx.giggle();
            this.pose('is-poke', 450);
            ctx.particles.burst(e.item.x, e.item.y, { kind: 'sparkle', count: 8, colors: ['#fff', '#ffd23f'], speed: 220, size: 20 });
          }
          this.flash(el, 'is-land', 320);
          break;
        case 'eat': {
          this.vanish(e.item, 'is-eaten', 220, `translate(${MOUTH.x}px, ${MOUTH.y}px) scale(.25)`);
          this.momo.classList.remove('is-wide');
          this.pose('is-chew', 900);
          fx.munch();
          this.grow(e.n);
          ctx.particles.burst(MOUTH.x, MOUTH.y, { kind: 'drops', count: 12, colors: CRUMBS, speed: 300, size: 14 });
          this.later(() => ctx.particles.burst(MOUTH.x, MOUTH.y, { kind: 'drops', count: 8, colors: CRUMBS, speed: 260, size: 12 }), 300);
          if (e.counted) {                                  // counting round: the number, aloud, and a dot fills with the food picture
            this.voiceSeq++;
            ctx.voice.say(`count.${e.n}`);
            const dot = this.dots?.children[e.n - 1];
            if (dot) {
              dot.classList.add('is-on');
              dot.replaceChildren(ctx.art.img(e.item.kind));
            }
          } else this.sayYum(e.item.kind);
          if (e.asked) {                                    // the food Momo asked for: extra celebration
            fx.right();
            this.bubble.classList.remove('is-show');
            ctx.particles.burst(MOUTH.x, MOUTH.y - 120, { kind: 'confetti', count: 30, colors: PARTY, speed: 460, size: 14 });
          }
          break;
        }
        case 'clear':
          for (const it of e.items) this.vanish(it, 'is-out', 320);
          break;
        case 'full':
          saveRounds(e.round + 1);
          this.momo.classList.remove('is-open', 'is-wide');
          this.bubble.classList.remove('is-show');
          this.later(() => {                                // pats the tummy
            this.voiceSeq++;
            this.pose('is-full', 1500);
            ctx.voice.say('momo.full');
          }, 1700);
          this.later(() => {                                // a big happy burp, with a bubble
            this.momo.classList.add('is-open');
            fx.burp();
            this.flash(this.burp, 'is-go', 1200);
            this.later(() => this.momo.classList.remove('is-open'), 450);
            this.later(() => {
              fx.burpPop();
              ctx.particles.burst(MOUTH.x - 90, MOUTH.y - 330, { kind: 'sparkle', count: 14, colors: ['#fff', '#bfeaff'], speed: 260, size: 22 });
            }, 950);
          }, 2800);
          this.later(() => {                                // and a dance
            this.momo.classList.add('is-dance');
            fx.full();
            ctx.particles.shower(PARTY);
          }, 3700);
          break;
        case 'bleh':
          el?.classList.remove('is-held');
          this.flash(el, 'is-spin', 700);
          this.momo.classList.remove('is-wide');
          this.pose('is-bleh', 1000);
          fx.bleh();
          this.voiceSeq++;
          ctx.voice.say('momo.bleh');
          ctx.particles.burst(MOUTH.x, MOUTH.y, { kind: 'drops', count: 10, colors: ['#bfeaff', '#fff'], speed: 320, size: 12 });
          break;
        case 'leave':
          this.vanish(e.item, 'is-out', 320);
          break;
        case 'wrong':
          el?.classList.remove('is-held');
          this.momo.classList.remove('is-wide');
          this.pose('is-no', 750);                          // shakes its head, still smiling
          fx.nope();
          this.flash(this.bubble, 'is-pulse', 1100);
          break;
        case 'wait':
          el?.classList.remove('is-held');
          fx.hop();
          break;
        case 'hint':
          this.flash(el, 'is-wiggle', 1300);
          break;
        case 'ask':
          this.showWant(e.kind);
          fx.ask();
          this.voiceSeq++;
          ctx.voice.say(`momo.wants.${e.kind}`);
          break;
        case 'nudge':
          this.flash(el, 'is-wiggle', 1300);
          fx.psst();
          if (e.kind) { this.flash(this.bubble, 'is-pulse', 1100); ctx.voice.say(`momo.wants.${e.kind}`); }
          break;
        case 'poke':
          this.pose('is-poke', 450);
          fx.poke();
          ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: 8, colors: ['#fff', '#ffd23f', '#ff7fb0'], speed: 220, size: 20 });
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
    // A hand that just lies on a food (a "resting" pointer) lets go of it, so the food is never blocked.
    const holders = game.holders();
    if (holders.length) {
      const live = new Set(this.ctx.pointers.live().map((p) => p.id));
      for (const id of holders) if (!live.has(id)) this.handle(game.cancel(id));
    }
    this.handle(game.update(dt));
    for (const it of game.state.items) {
      const el = this.els.get(it.id);
      if (el) el.style.transform = `translate(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px)`;
    }

    // Momo watches the food that is being carried, and opens wide when it is close.
    const seen = game.watched();
    let tx = 0, ty = 0, near = false;
    if (seen) {
      const dx = seen.x - (EYES[0].x + EYES[1].x) / 2, dy = seen.y - EYES[0].y;
      const d = Math.hypot(dx, dy) || 1, reach = Math.min(1, d / 160) * 7;
      tx = (dx / d) * reach; ty = (dy / d) * reach;
      near = seen.state === 'held' && Math.hypot(seen.x - MOUTH.x, seen.y - MOUTH.y) < 330;
    }
    const k = Math.min(1, dt * 12);
    this.look.x += (tx - this.look.x) * k;
    this.look.y += (ty - this.look.y) * k;
    const t = `translate(${this.look.x.toFixed(2)}px, ${this.look.y.toFixed(2)}px)`;
    if (t !== this.lookT) { this.lookT = t; for (const p of this.pupils) p.style.transform = t; }
    if (near !== this.near) { this.near = near; this.momo.classList.toggle('is-wide', near); }
  },

  debugInfo() {
    const s = this.game?.state;
    if (!s) return 'feed';
    return `feed: ${LEVELS[s.level].name} round ${s.rounds} ${s.phase}\neaten ${s.eaten}/${s.goal} wants ${s.request || '-'} misses ${s.misses}\n`
      + s.items.map((it) => `${it.kind}:${it.state}${it.hops ? ' h' + it.hops : ''}`).join(' ');
  },
};
