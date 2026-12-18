// Turns a "pick or place" description into a full game module: screen, touches, sounds, levels.
// A game gives: { id, title, nameLine, card, levels: [names], makeRound(level, rng, ctx),
//   drawItem(item, ctx) -> html, drawTarget(target, ctx) -> html, scene(round, ctx) -> html (optional),
//   on(event, api) (optional: voice lines and extra effects), preload(ctx) (optional) }.
import { createPickPlace } from './pickplace.js';

const PARTY = ['#ff5a5f', '#ffd23f', '#5cc46a', '#4a9df0', '#b06be0', '#fff'];
export const PRAISE = ['praise.1', 'praise.2', 'praise.3', 'praise.4', 'praise.5'];
const SPEAKER = { x: 590, y: 76, r: 46 };
const SPEAKER_SVG = `<svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="41" fill="#fff" stroke="#3b2a20" stroke-width="6"/>
  <path d="M25 38 H37 L51 25 V67 L37 54 H25 Z" fill="#4a9df0" stroke="#3b2a20" stroke-width="5" stroke-linejoin="round"/>
  <path d="M59 35 Q67 46 59 57 M66 28 Q78 46 66 64" fill="none" stroke="#3b2a20" stroke-width="5.5" stroke-linecap="round"/></svg>`;

export function makePickPlaceGame(def) {
  const SAVE_KEY = `tgh.${def.id}.v1`;
  const loadLevel = () => { try { const v = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}').level; return Number.isInteger(v) ? v : 0; } catch { return 0; } };
  const saveLevel = (level) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level })); } catch {} };

  return {
    id: def.id, title: def.title, nameLine: def.nameLine, levels: def.levels, card: def.card,

    async mount(root, ctx) {
      this.ctx = ctx; this.root = root; this.timers = []; this.alive = true;
      this.els = new Map(); this.tels = new Map();
      const set = ctx.opts.level ?? ctx.settings.difficulty?.[def.id];
      this.fixedLevel = Number.isInteger(set) ? Math.max(0, Math.min(def.levels.length - 1, set)) : undefined;
      const el = document.createElement('div');
      el.className = `pp pp-${def.id}`;
      el.innerHTML = '<div class="pp-scene"></div><div class="pp-layer"></div>';
      this.el = el; this.sceneEl = el.firstChild; this.layer = el.lastChild;
      this.speakerEl = null;
      if (def.repeatLine) {
        const sp = document.createElement('div');
        sp.className = 'pp-speaker';
        sp.style.cssText = `left:${SPEAKER.x - SPEAKER.r}px;top:${SPEAKER.y - SPEAKER.r}px;width:${SPEAKER.r * 2}px;height:${SPEAKER.r * 2}px`;
        sp.innerHTML = SPEAKER_SVG;
        el.appendChild(sp);
        this.speakerEl = sp;
      }
      await Promise.race([Promise.resolve(def.preload?.(ctx)), new Promise((ok) => setTimeout(ok, 800))]);
      if (!this.alive) return;
      root.replaceChildren(el);
      this.api = {
        ctx, game: this,
        say: (line) => ctx.voice.say(line),
        /** Say several lines one after another; a newer call replaces a waiting one. */
        sayAll: (lines, gap = 180) => this.sayAll(lines, gap),
        later: (fn, ms) => this.later(fn, ms),
        el: (item) => this.els.get(item.id),
        targetEl: (target) => this.tels.get(target.key),
      };
      this.game = createPickPlace(ctx.rng, {
        levels: def.levels.length, fixedLevel: this.fixedLevel, startLevel: loadLevel(),
        makeRound: (level, rng) => def.makeRound(level, rng, ctx),
      });
      this.offDown = ctx.pointers.on('down', (p) => {
        if (this.speakerEl && this.game.state.phase === 'play' && Math.hypot(p.x - SPEAKER.x, p.y - SPEAKER.y) <= SPEAKER.r + 14) {
          const line = def.repeatLine(this.game.state.round);
          if (line) {
            this.flash(this.speakerEl, 'is-pulse', 500);
            ctx.sfx.tick();
            ctx.voice.sayAll([].concat(line));
            return;
          }
        }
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
      this.timers?.forEach(clearTimeout); this.timers = [];
      this.ctx?.voice.stop?.();
      this.root?.replaceChildren();
      this.els?.clear(); this.tels?.clear();
    },

    later(fn, ms) { this.timers.push(setTimeout(() => { if (this.alive) fn(); }, ms / (this.ctx.opts.speed || 1))); },

    sayAll(lines, gap = 180) { return this.ctx.voice.sayAll(lines, gap); },

    place(el, o) { el.style.transform = `translate(${o.x - o.w / 2}px, ${o.y - o.h / 2}px)`; },

    build(e) {
      const { ctx } = this;
      this.els.clear(); this.tels.clear();
      this.sceneEl.innerHTML = def.scene?.(e.round, ctx) || '';
      const layer = document.createElement('div');
      layer.className = 'pp-layer pp-in';
      for (const t of e.targets) {
        const el = document.createElement('div');
        el.className = 'pp-target';
        el.style.width = t.w + 'px'; el.style.height = t.h + 'px';
        el.innerHTML = def.drawTarget?.(t, ctx) || '';
        // Targets never move, so they sit by left/top: their hint and "happy" animations use transform.
        el.style.left = (t.x - t.w / 2) + 'px'; el.style.top = (t.y - t.h / 2) + 'px';
        layer.appendChild(el);
        this.tels.set(t.key, el);
      }
      e.items.forEach((it, i) => {
        const el = document.createElement('div');
        el.className = 'pp-item' + (it.state === 'wait' ? ' is-wait' : '');
        el.style.width = it.w + 'px'; el.style.height = it.h + 'px';
        el.innerHTML = `<div class="pp-pic" style="animation-delay:${i * 90}ms">${def.drawItem(it, ctx)}</div>`;
        this.place(el, it);
        layer.appendChild(el);
        this.els.set(it.id, el);
      });
      const old = this.layer;
      old.classList.add('pp-out');
      this.later(() => old.remove(), 350);
      this.el.appendChild(layer);
      this.layer = layer;
    },

    flash(el, cls, ms = 600) {
      if (!el) return;
      el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
      this.later(() => el.classList.remove(cls), ms);
    },

    handle(events) {
      const { ctx } = this;
      for (const e of events) {
        const el = e.item && this.els.get(e.item.id);
        switch (e.type) {
          case 'round': this.build(e); ctx.sfx.whoosh(); break;
          case 'lift': el.classList.add('is-held'); el.style.zIndex = 20; ctx.sfx.tick(); break;
          case 'back': el.classList.remove('is-held'); el.style.zIndex = ''; this.place(el, e.item); break;
          case 'place':
            el.classList.remove('is-held'); el.classList.add('is-placed'); el.style.zIndex = 5;
            this.place(el, e.item);
            this.flash(el, 'is-land', 500);
            this.flash(this.tels.get(e.target.key), 'is-happy', 600);
            ctx.sfx.chime(3 + e.target.count);
            ctx.particles.burst(e.item.x, e.item.y, { kind: 'sparkle', count: 10, colors: ['#fff', '#ffd23f'], speed: 280, size: 22 });
            break;
          case 'show': el.classList.remove('is-wait'); this.flash(el, 'is-arrive', 500); ctx.sfx.pop(2); break;
          case 'right':
            el.classList.add('is-right');
            ctx.sfx.chime(5);
            ctx.particles.burst(e.item.x, e.item.y, { kind: 'confetti', count: 30, colors: PARTY, speed: 480, size: 14 });
            break;
          case 'wrong':
            this.flash(el, 'is-wrong', 600);
            if (e.target) this.flash(this.tels.get(e.target.key), 'is-no', 600);
            ctx.sfx.wobble(1);
            break;
          case 'hint':
            this.flash(el, 'is-hint', 1800);
            if (e.target) this.flash(this.tels.get(e.target.key), 'is-hint', 1800);
            break;
          case 'poke': this.flash(el, 'is-wrong', 500); ctx.sfx.tick(); break;
          case 'miss':
            ctx.sfx.tick();
            ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: 4, colors: ['#fff'], speed: 140, size: 14 });
            break;
          case 'done':
            this.later(() => { ctx.sfx.fanfare(); ctx.particles.shower(PARTY, 90); this.layer.classList.add('is-party'); }, 350);
            break;
          case 'level': saveLevel(e.to); break;
        }
        def.on?.(e, this.api);
      }
    },

    update(dt) {
      if (!this.game) return;
      this.handle(this.game.update(dt));
      for (const it of this.game.state.items) if (it.state === 'held') this.place(this.els.get(it.id), it);
    },

    debugInfo() {
      const s = this.game?.state;
      if (!s) return def.id;
      return `${def.id}: level ${s.level + 1} ${def.levels[s.level]}${this.fixedLevel === undefined ? ' (auto)' : ''} round ${s.rounds} ${s.phase}\n` +
        `wrongs ${s.wrongs} clean ${s.clean} helpedRun ${s.helpedRun}\n${s.items.map((i) => `${i.key}:${i.state}`).join(' ')}`;
    },
  };
}
