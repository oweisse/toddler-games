// Count 1–9: shuffled number tiles with digits and matching circles.
// The voice asks to press each number from 1 to 9; correct tiles paint with color and confetti.
import { createNumbers, LEVELS, DEFAULT_LEVEL, DOT_POS } from './logic.js';

const SAVE_KEY = 'tgh.numbers.v1';
const PRAISE = ['praise.1', 'praise.2', 'praise.3', 'praise.4', 'praise.5'];
const PARTY = ['#ef5350', '#ff9838', '#ffd23f', '#5cc46a', '#35c2b8', '#4a9df0', '#9b6be0', '#ff7fb0'];
// One cheerful paint color per digit 1..9 (index 0 unused).
const COLORS = [null, '#ef5350', '#ff9838', '#f5b800', '#5cc46a', '#35c2b8', '#4a9df0', '#7e6be0', '#ff7fb0', '#e0569c'];
const SPEAKER = { x: 590, y: 74, r: 44 };
const SPEAKER_SVG = `<svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="41" fill="#fff" stroke="#3b2a20" stroke-width="6"/>
  <path d="M25 38 H37 L51 25 V67 L37 54 H25 Z" fill="#4a9df0" stroke="#3b2a20" stroke-width="5" stroke-linejoin="round"/>
  <path d="M59 35 Q67 46 59 57 M66 28 Q78 46 66 64" fill="none" stroke="#3b2a20" stroke-width="5.5" stroke-linecap="round"/></svg>`;

const loadLevel = () => {
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}').level;
    return Number.isInteger(v) ? v : DEFAULT_LEVEL;
  } catch { return DEFAULT_LEVEL; }
};
const saveLevel = (level) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level })); } catch {} };

function dotsSvg(n, fill) {
  const pts = DOT_POS[n] || [];
  const r = n <= 3 ? 13 : n <= 6 ? 11.5 : 9.5;
  const circles = pts.map(([cx, cy], i) =>
    `<circle class="nm-dot" style="animation-delay:${i * 45}ms" cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="#3b2a20" stroke-width="4.5"/>`
  ).join('');
  return `<svg class="nm-dots" viewBox="0 0 100 100">${circles}</svg>`;
}

export default {
  id: 'numbers',
  title: 'Count 1–9',
  nameLine: 'hub.numbers',
  levels: LEVELS.map((l) => l.name),
  card: {
    color: '#ffe29a',
    html: `<svg viewBox="0 0 200 200" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
      <g class="bob"><rect x="14" y="28" width="76" height="76" rx="18" fill="#ef5350"/>
        <path d="M48 48 L56 44 V86 M46 86 H66" fill="none" stroke="#fff" stroke-width="9"/></g>
      <g class="bob b2"><rect x="108" y="28" width="76" height="76" rx="18" fill="#4a9df0"/>
        <circle cx="132" cy="54" r="10" fill="#fff" stroke-width="4"/><circle cx="160" cy="78" r="10" fill="#fff" stroke-width="4"/></g>
      <g class="bob"><rect x="58" y="114" width="84" height="72" rx="18" fill="#5cc46a"/>
        <circle cx="80" cy="150" r="9" fill="#fff" stroke-width="4"/><circle cx="100" cy="150" r="9" fill="#fff" stroke-width="4"/><circle cx="120" cy="150" r="9" fill="#fff" stroke-width="4"/></g>
      <g class="twinkle" stroke="#fff" stroke-width="6"><path d="M26 140 v18 M17 149 h18"/><path d="M174 134 v18 M165 143 h18"/></g></svg>`,
  },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    this.timers = [];
    this.alive = true;
    this.tileEls = new Map();
    const set = ctx.opts.level ?? ctx.settings.difficulty?.numbers;
    this.fixedLevel = Number.isInteger(set) ? Math.max(0, Math.min(LEVELS.length - 1, set)) : undefined;

    const el = document.createElement('div');
    el.className = 'numbers';
    el.innerHTML = `<div class="nm-bg"></div><div class="nm-board"></div>
      <div class="nm-speaker" style="left:${SPEAKER.x - SPEAKER.r}px;top:${SPEAKER.y - SPEAKER.r}px;width:${SPEAKER.r * 2}px;height:${SPEAKER.r * 2}px">${SPEAKER_SVG}</div>`;
    this.el = el;
    this.boardEl = el.querySelector('.nm-board');
    this.speakerEl = el.querySelector('.nm-speaker');
    root.replaceChildren(el);

    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    ctx.voice.preload([...PRAISE, ...nums.flatMap((n) => [`count.${n}`, `press.${n}`])]);

    this.game = createNumbers(ctx.rng, { fixedLevel: this.fixedLevel, startLevel: loadLevel() });
    this.offDown = ctx.pointers.on('down', (p) => {
      if (this.game.state.phase === 'play' && Math.hypot(p.x - SPEAKER.x, p.y - SPEAKER.y) <= SPEAKER.r + 14) {
        const want = this.game.target();
        if (want) {
          this.flash(this.speakerEl, 'is-pulse', 450);
          ctx.sfx.tick();
          ctx.voice.say(`press.${want}`);
        }
        return;
      }
      this.handle(this.game.tap(p.x, p.y));
    });
    this.handle(this.game.start());
  },

  unmount() {
    this.alive = false;
    this.offDown?.();
    this.timers?.forEach(clearTimeout);
    this.timers = [];
    this.ctx?.voice.stop?.();
    this.tileEls?.clear();
    this.root?.replaceChildren();
    this.game = null;
  },

  later(fn, ms) {
    const id = setTimeout(() => { if (this.alive) fn(); }, ms / (this.ctx.opts.speed || 1));
    this.timers.push(id);
  },

  flash(el, cls, ms = 600) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    this.later(() => el.classList.remove(cls), ms);
  },

  buildBoard(tiles) {
    this.tileEls.clear();
    const next = document.createElement('div');
    next.className = 'nm-board nm-in';
    tiles.forEach((t, i) => {
      const color = COLORS[t.n];
      const card = document.createElement('div');
      card.className = 'nm-tile';
      card.style.cssText = `left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px;--nm-c:${color};animation-delay:${i * 45}ms`;
      card.innerHTML = `<div class="nm-face"><span class="nm-num">${t.n}</span>${dotsSvg(t.n, color)}</div>`;
      next.appendChild(card);
      this.tileEls.set(t.n, card);
    });
    const old = this.boardEl;
    old.classList.add('nm-out');
    this.later(() => old.remove(), 350);
    this.el.insertBefore(next, this.speakerEl);
    this.boardEl = next;
  },

  handle(events) {
    const { ctx } = this;
    for (const e of events) {
      const el = e.tile && this.tileEls.get(e.tile.n);
      switch (e.type) {
        case 'round':
          this.buildBoard(e.tiles);
          ctx.sfx.whoosh();
          this.later(() => { if (this.game?.state.phase === 'play') ctx.voice.say(`press.${e.target}`); }, 480);
          break;
        case 'right': {
          const cx = e.tile.x + e.tile.w / 2, cy = e.tile.y + e.tile.h / 2;
          if (el) {
            el.classList.remove('is-hint', 'is-wrong');
            el.classList.add('is-done');
            this.flash(el, 'is-pop', 600);
          }
          ctx.sfx.chime(e.step - 1);
          ctx.particles.burst(cx, cy, { kind: 'confetti', count: 26, colors: [COLORS[e.tile.n], '#fff', '#ffd23f', '#ff7fb0'], speed: 460, size: 14 });
          const lines = [`count.${e.tile.n}`];
          if (e.praise) lines.push(ctx.rng.pick(PRAISE));
          if (e.next) lines.push(`press.${e.next}`);
          else lines.push(ctx.rng.pick(PRAISE));
          ctx.voice.sayAll(lines, 180);
          break;
        }
        case 'wrong':
          this.flash(el, 'is-wrong', 550);
          ctx.sfx.wobble(1);
          ctx.voice.sayAll([`count.${e.tile.n}`, `press.${e.target}`], 320);
          break;
        case 'hint':
          this.flash(el, 'is-hint', 1800);
          if (e.idle) ctx.voice.say(`press.${e.tile.n}`);
          break;
        case 'poke': {
          this.flash(el, 'is-pop', 450);
          ctx.sfx.pop(e.tile.n);
          const cx = e.tile.x + e.tile.w / 2, cy = e.tile.y + e.tile.h / 2;
          ctx.particles.burst(cx, cy, { kind: 'sparkle', count: 8, colors: ['#fff', '#ffd23f'], speed: 240, size: 20 });
          ctx.voice.say(`count.${e.tile.n}`);
          break;
        }
        case 'miss':
          ctx.sfx.tick();
          ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: 4, colors: ['#fff', '#ffe9a8'], speed: 140, size: 15 });
          break;
        case 'done': {
          const board = this.boardEl;
          this.later(() => {
            if (this.boardEl !== board) return;
            ctx.sfx.fanfare();
            ctx.particles.shower(PARTY, 130);
            for (let n = 1; n <= e.max; n++) {
              const tEl = this.tileEls.get(n);
              if (tEl) this.later(() => { this.flash(tEl, 'is-dance', 700); ctx.sfx.pop(n); }, (n - 1) * 140);
            }
          }, 350);
          break;
        }
        case 'level':
          saveLevel(e.to);
          break;
      }
    }
  },

  update(dt) {
    if (!this.game) return;
    this.handle(this.game.update(dt));
  },

  debugInfo() {
    const s = this.game?.state;
    if (!s) return 'numbers';
    return `numbers: ${LEVELS[s.level].name}${this.fixedLevel === undefined ? ' (auto)' : ''} ${s.phase} round ${s.rounds}\n` +
      `target ${this.game.target() ?? '-'} step ${s.step}/${s.order.length} wrongs ${s.roundWrongs}`;
  },
};
