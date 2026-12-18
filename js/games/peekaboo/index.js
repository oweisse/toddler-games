// Peek-a-Boo. A scene full of hiding places; touch one and somebody pops out.
import { createPeekaboo, slotPos, ROW } from './logic.js';
import { SCENES } from './scenes.js';

const SIZE = 170;                       // hider picture when it pops out (see game.css)
const ROW_SCALE = ROW.size / SIZE;      // and when it stands in the row
const PRAISE = ['praise.1', 'praise.2', 'praise.3', 'praise.4', 'praise.5'];
const PARTY = ['#ef5350', '#ff9838', '#ffd23f', '#5cc46a', '#4a9df0', '#9b6be0', '#ff7fb0'];
const LEVEL_NAMES = ['find', 'hide again'];
const T = (x, y, s = 1) => `translate(${x}px, ${y}px) scale(${s})`;

export default {
  id: 'peekaboo',
  title: 'Peek-a-Boo',
  nameLine: 'hub.peekaboo',
  levels: LEVEL_NAMES,
  card: {
    color: '#ffd98a',
    html: `<svg viewBox="0 0 200 200">
      <g class="bob"><circle cx="66" cy="62" r="17" fill="#ff9fc0" stroke="#3b2a20" stroke-width="6"/><circle cx="134" cy="62" r="17" fill="#ff9fc0" stroke="#3b2a20" stroke-width="6"/>
        <circle cx="100" cy="98" r="50" fill="#ff9fc0" stroke="#3b2a20" stroke-width="6"/>
        <circle cx="82" cy="90" r="13" fill="#fff" stroke="#3b2a20" stroke-width="4"/><circle cx="118" cy="90" r="13" fill="#fff" stroke="#3b2a20" stroke-width="4"/>
        <circle cx="84" cy="92" r="7" fill="#3b2a20"/><circle cx="120" cy="92" r="7" fill="#3b2a20"/><circle cx="87" cy="89" r="2.5" fill="#fff"/><circle cx="123" cy="89" r="2.5" fill="#fff"/></g>
      <path d="M12 192 Q-6 152 24 134 Q26 100 60 110 Q82 88 104 112 Q132 94 150 120 Q188 114 180 152 Q206 172 188 192 Z" fill="#5cc46a" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/>
      <circle cx="48" cy="158" r="8" fill="#ef5350" stroke="#3b2a20" stroke-width="4"/><circle cx="150" cy="160" r="8" fill="#ef5350" stroke="#3b2a20" stroke-width="4"/><circle cx="102" cy="148" r="8" fill="#ef5350" stroke="#3b2a20" stroke-width="4"/>
      <g class="twinkle" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M172 30 v22 M161 41 h22"/><path d="M26 46 v16 M18 54 h16"/></g></svg>`,
  },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    const set = ctx.opts.level ?? ctx.settings.difficulty.peekaboo;
    this.fixedLevel = Number.isInteger(set) ? Math.max(0, Math.min(LEVEL_NAMES.length - 1, set)) : undefined;
    this.sceneIdx = ctx.rng.int(0, SCENES.length - 1);
    this.rounds = 0;
    this.timers = [];
    this.spots = new Map();
    this.hiders = new Map();
    this.game = null;
    this.alive = true;
    await ctx.art.preload([...new Set(SCENES.flatMap((s) => s.hiders))]);
    if (!this.alive) return;
    this.offDown = ctx.pointers.on('down', (p) => { if (this.game) this.handle(this.game.tap(p.x, p.y)); });
    this.startRound();
  },

  unmount() {
    this.alive = false;
    this.offDown?.();
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.hiders?.forEach((h) => h.anim?.cancel());
    this.root?.replaceChildren();
    this.spots?.clear();
    this.hiders?.clear();
    this.game = null;
  },

  /** A timer that respects ?speed=. Give the hider it belongs to, so a new order for that hider cancels it. */
  later(fn, ms, h) {
    const id = setTimeout(() => {
      const i = this.timers.indexOf(id);
      if (i >= 0) this.timers.splice(i, 1);
      fn();
    }, ms / (this.ctx.opts.speed || 1));
    this.timers.push(id);
    h?.timers.push(id);
    return id;
  },

  startRound() {
    const { ctx } = this;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.scene = SCENES[this.sceneIdx++ % SCENES.length];
    this.spots.clear();
    this.hiders.clear();
    this.z = 1;

    const el = document.createElement('div');
    el.className = `peekaboo ${this.scene.id}`;
    el.innerHTML = `<div class="bg">${this.scene.background}</div><div class="places"></div><div class="hiders"></div>`;
    const places = el.querySelector('.places');
    this.layer = el.querySelector('.hiders');

    // Places further down the stage are drawn in front.
    for (const def of [...this.scene.spots].sort((a, b) => a.y - b.y)) {
      const s = document.createElement('div');
      s.className = 'spot';
      s.style.cssText = `left:${def.x}px;top:${def.y}px;width:${def.w}px;height:${def.h}px`;
      const covers = [].concat(def.coverSvg);
      const kinds = def.open === 'part' ? ['part-l', 'part-r'] : [def.open];
      s.innerHTML = `<div class="back">${def.backSvg}</div><div class="covers">${
        covers.map((c, i) => `<div class="cover ${kinds[i] || kinds[0]}"${def.origin ? ` style="transform-origin:${def.origin}"` : ''}>${c}</div>`).join('')}</div>`;
      places.appendChild(s);
      const at = def.at || [0.5, 0.5];
      this.spots.set(def.id, { def, el: s, covers: s.querySelector('.covers'), x: def.x + def.w * at[0], y: def.y + def.h * at[1] });
    }

    const hideAgain = this.fixedLevel !== undefined ? this.fixedLevel >= 1 : this.rounds >= 1;
    this.game = createPeekaboo(ctx.rng, { spots: this.scene.spots, hiders: this.scene.hiders, hideAgain });
    for (const sp of this.game.state.spots) {
      const at = this.spots.get(sp.id);
      const h = { id: sp.hider, el: document.createElement('div'), img: ctx.art.img(sp.hider), timers: [], anim: null, x: 0, y: 0, s: 1 };
      h.el.className = 'hider';
      h.el.appendChild(h.img);
      this.layer.appendChild(h.el);
      this.put(h, at.x, at.y, 0.4, 0);
      this.hiders.set(h.id, h);
    }
    ctx.voice.preload(this.game.state.cast.flatMap((id) => [`peek.${id}`, `name.${id}`, `sound.${id}`]));

    this.root.replaceChildren(el);
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
  },

  /** Where a hider rests when no animation is running. */
  put(h, x, y, s, opacity) {
    h.x = x; h.y = y; h.s = s;
    h.el.style.transform = T(x, y, s);
    if (opacity !== undefined) h.el.style.opacity = opacity;
  },

  /** Drop whatever this hider was in the middle of. */
  halt(h) {
    h.timers.forEach((id) => { clearTimeout(id); const i = this.timers.indexOf(id); if (i >= 0) this.timers.splice(i, 1); });
    h.timers = [];
    h.anim?.cancel();
    h.anim = null;
    h.el.classList.remove('atrow', 'dance');
    h.el.style.zIndex = ++this.z;
  },

  /** Hop from where the hider is to (x, y), ending at scale s. */
  hopTo(h, x, y, s, { hops = 3, ms = 700, height = 44 } = {}, done) {
    const frames = [];
    for (let i = 0; i <= hops * 2; i++) {
      const k = i / (hops * 2);
      frames.push({ transform: T(h.x + (x - h.x) * k, h.y + (y - h.y) * k - (i % 2 ? height : 0), h.s + (s - h.s) * k) });
    }
    this.put(h, x, y, s, 1);
    h.anim = h.el.animate(frames, { duration: ms, easing: 'linear' });
    const mine = h.anim;
    mine.onfinish = () => { if (h.anim === mine && h.el.isConnected) done?.(); };
  },

  squash(h) {
    h.img.animate([{ transform: 'scale(1.25, .7)' }, { transform: 'scale(.92, 1.1)', offset: 0.6 }, { transform: 'scale(1, 1)' }],
      { duration: 420, easing: 'ease-out' });
  },

  handle(events) {
    const { ctx } = this;
    for (const e of events) {
      if (e.type === 'found') this.found(e);
      else if (e.type === 'hide') this.hideAgain(e);
      else if (e.type === 'complete') this.later(() => this.dance(), 2200);
      else if (e.type === 'hint') {
        const sp = this.spots.get(e.spot.id);
        sp.covers.animate(['0deg', '-4deg', '4deg', '-3deg', '3deg', '0deg'].map((r) => ({ transform: `rotate(${r})` })), { duration: 620, easing: 'ease-in-out' });
        ctx.sfx.tick();
        this.later(() => ctx.sfx.tick(), 160);
        this.later(() => ctx.sfx.tick(), 320);
        // Play a soft sound clue if this animal has one (silently skipped if not).
        ctx.voice.say(`sound.${e.hider}`);
      } else if (e.type === 'empty') {
        const sp = this.spots.get(e.spot.id);
        sp.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04, .96)' }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
        ctx.sfx.tick();
        ctx.particles.burst(sp.x, sp.y, { kind: 'sparkle', count: 5, colors: ['#fff', '#ffe9a8'], speed: 160, size: 16 });
      } else if (e.type === 'poke') {
        const h = this.hiders.get(e.hider);
        h.img.animate([{ transform: 'translateY(0) scale(1.1, .85)' }, { transform: 'translateY(-60px) scale(.95, 1.08)', offset: 0.45 }, { transform: 'translateY(0) scale(1, 1)' }],
          { duration: 420, easing: 'ease-out' });
        ctx.sfx.boing();
        // A found animal that gets poked makes its sound ("Moo! Moo!"); its name if that clip is missing.
        ctx.voice.say(`sound.${e.hider}`).then((ok) => { if (!ok) ctx.voice.say(`name.${e.hider}`); });
        ctx.particles.burst(h.x, h.y - 40, { kind: 'sparkle', count: 8, colors: ['#fff', '#ffd23f'], speed: 220, size: 20 });
      } else if (e.type === 'miss') {
        ctx.sfx.tick();
        ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: 5, colors: ['#fff', '#ffe9a8'], speed: 160, size: 16 });
      }
    }
  },

  /** The place opens at once, the hider springs out, waves, then hops to the row. */
  found(e) {
    const { ctx } = this;
    const sp = this.spots.get(e.spot.id);
    const h = this.hiders.get(e.hider);
    sp.el.classList.add('open');
    this.halt(h);
    this.put(h, sp.x, sp.y, 1, 1);
    h.anim = h.el.animate([
      { transform: T(sp.x, sp.y + 30, 0.3), opacity: 0 },
      { transform: T(sp.x, sp.y - 40, 1.18), opacity: 1, offset: 0.55 },
      { transform: T(sp.x, sp.y, 1), opacity: 1 },
    ], { duration: 380, easing: 'ease-out' });
    ctx.sfx.boing();
    ctx.particles.burst(sp.x, sp.y, { kind: 'sparkle', count: 16, colors: ['#fff', '#ffd23f', '#ff7fb0'], speed: 380, size: 26 });
    // If the peek line has no clip yet, at least say who it is.
    ctx.voice.say(`peek.${e.hider}`).then((ok) => { if (!ok) ctx.voice.say(`name.${e.hider}`); });
    this.later(() => {
      h.img.animate(['0deg', '-12deg', '12deg', '-8deg', '0deg'].map((r) => ({ transform: `rotate(${r})` })), { duration: 520, easing: 'ease-in-out' });
    }, 460, h);
    this.later(() => {
      const to = slotPos(e.slot);
      this.hopTo(h, to.x, to.y, ROW_SCALE, {}, () => {
        h.el.classList.add('atrow');
        this.squash(h);
        ctx.sfx.thud();
      });
    }, 1150, h);
  },

  /** A found hider runs back to an empty place, which closes behind it. */
  hideAgain(e) {
    const { ctx } = this;
    const sp = this.spots.get(e.spot.id);
    const h = this.hiders.get(e.hider);
    this.halt(h);
    ctx.sfx.whoosh();
    this.hopTo(h, sp.x, sp.y, 0.9, { ms: 620 }, () => {
      sp.el.classList.remove('open');
      ctx.sfx.tick();
      this.put(h, sp.x, sp.y, 0.4, 0);
      h.anim = h.el.animate([{ transform: T(sp.x, sp.y, 0.9), opacity: 1 }, { transform: T(sp.x, sp.y + 20, 0.4), opacity: 0 }], { duration: 220, easing: 'ease-in' });
    });
  },

  /** Everybody found: a dance, then the next scene. */
  dance() {
    const { ctx } = this;
    let i = 0;
    for (const h of this.hiders.values()) {
      h.el.classList.remove('atrow');
      h.img.style.animationDelay = `${-(i++ % 2) * 0.28}s`;
      h.el.classList.add('dance');
    }
    ctx.sfx.fanfare();
    ctx.particles.shower(PARTY);
    ctx.particles.burst(590, 700, { kind: 'confetti', count: 40, colors: PARTY, speed: 620, size: 14 });
    ctx.voice.say(ctx.rng.pick(PRAISE));
    this.rounds++;
    this.later(() => this.startRound(), 3200);
  },

  update(dt) {
    if (this.game) this.handle(this.game.update(dt));
  },

  debugInfo() {
    if (!this.game) return 'peekaboo: loading';
    const s = this.game.state;
    const hiding = s.spots.map((sp) => `${sp.id}:${sp.hider || '-'}`).join(' ');
    return `peekaboo: ${this.scene.id} ${s.phase} round ${this.rounds}${s.hideAgain ? ' (hide again)' : ''}\n${hiding}\nrow ${s.row.map((h) => h || '-').join(' ')}\nhint in ${s.hintIn.toFixed(1)}s`;
  },
};
