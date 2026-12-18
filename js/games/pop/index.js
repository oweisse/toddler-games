// Pop! Things float up; touch them and they pop. Some carry a passenger.
import { createPop, LEVELS } from './logic.js';
import { W, H } from '../../core/stage.js';
import { idsOfKind } from '../../data/catalog.js';

const SCENES = ['bubbles', 'balloons', 'night'];
// The child picks the scene with three picture buttons on the ground, bottom right.
const PICK = { size: 78, y: 820 - 48, xs: [1180 - 250, 1180 - 156, 1180 - 62] };
const PICK_SVG = {
  bubbles: '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="35" fill="#bfeaff" stroke="#3b2a20" stroke-width="5"/><circle cx="33" cy="44" r="17" fill="none" stroke="#fff" stroke-width="5"/><circle cx="55" cy="26" r="9" fill="none" stroke="#fff" stroke-width="4"/></svg>',
  balloons: '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="35" fill="#8fdcf0" stroke="#3b2a20" stroke-width="5"/><path d="M40 52 Q36 60 41 68" fill="none" stroke="#3b2a20" stroke-width="3"/><ellipse cx="40" cy="34" rx="15" ry="19" fill="#ef5350" stroke="#3b2a20" stroke-width="4"/></svg>',
  night: '<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="35" fill="#2a2f63" stroke="#3b2a20" stroke-width="5"/><path d="M40 18 l6 14 15 1 -12 10 4 15 -13 -8 -13 8 4 -15 -12 -10 15 -1z" fill="#ffd23f" stroke="#3b2a20" stroke-width="3" stroke-linejoin="round"/></svg>',
};
function pickAt(x, y) {
  if (Math.abs(y - PICK.y) > PICK.size / 2 + 8) return -1;
  return PICK.xs.findIndex((px) => Math.abs(x - px) <= PICK.size / 2 + 8);
}
const COLORS = ['#ef5350', '#ff9838', '#ffd23f', '#5cc46a', '#4a9df0', '#9b6be0'];
const GROUND_Y = H - 120;
const PRAISE = ['praise.1', 'praise.2', 'praise.3', 'praise.4', 'praise.5'];
const SAVE_KEY = 'tgh.pop.v1';
const loadLevel = () => { try { const v = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}').level; return Number.isInteger(v) ? Math.max(0, Math.min(LEVELS.length - 1, v)) : 0; } catch { return 0; } };
const saveLevel = (level) => { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level })); } catch {} };

const balloonSvg = (c) => `<svg viewBox="0 0 100 100"><path d="M50 92 Q44 110 52 128 Q58 142 50 156" fill="none" stroke="#3b2a20" stroke-width="2.5"/>
<path d="M50 4 C82 4 92 34 86 54 C80 76 62 86 50 90 C38 86 20 76 14 54 C8 34 18 4 50 4 Z" fill="${c}" stroke="#3b2a20" stroke-width="3.5"/>
<path d="M44 90 L56 90 L52 98 L48 98 Z" fill="${c}" stroke="#3b2a20" stroke-width="3"/>
<ellipse cx="34" cy="28" rx="8" ry="13" fill="rgba(255,255,255,.55)" transform="rotate(25 34 28)"/></svg>`;
const starSvg = () => `<svg viewBox="0 0 100 100"><path d="M50 5 L62 36 L95 38 L69 59 L78 92 L50 73 L22 92 L31 59 L5 38 L38 36 Z" fill="#ffd23f" stroke="#fff6c9" stroke-width="5" stroke-linejoin="round"/></svg>`;

export default {
  id: 'pop',
  title: 'Pop!',
  nameLine: 'hub.pop',
  levels: LEVELS.map((l) => l.name),
  card: {
    color: '#8fdcf0',
    html: `<svg viewBox="0 0 200 200">
      <g class="bob"><path d="M70 120 Q64 140 72 160" fill="none" stroke="#3b2a20" stroke-width="4"/><ellipse cx="70" cy="76" rx="38" ry="46" fill="#ef5350" stroke="#3b2a20" stroke-width="6"/><ellipse cx="56" cy="58" rx="8" ry="13" fill="rgba(255,255,255,.55)" transform="rotate(25 56 58)"/></g>
      <g class="bob b2"><path d="M138 142 Q132 160 140 178" fill="none" stroke="#3b2a20" stroke-width="4"/><ellipse cx="138" cy="102" rx="34" ry="41" fill="#ffd23f" stroke="#3b2a20" stroke-width="6"/><ellipse cx="126" cy="86" rx="7" ry="11" fill="rgba(255,255,255,.55)" transform="rotate(25 126 86)"/></g>
      <g class="twinkle" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M150 26 v22 M139 37 h22"/><path d="M28 150 v16 M20 158 h16"/></g></svg>`,
  },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    this.passengers = idsOfKind('animal', 'vehicle');
    this.fixedLevel = ctx.opts.level ?? (Number.isInteger(ctx.settings.difficulty.pop) ? ctx.settings.difficulty.pop : undefined);
    this.level = this.fixedLevel ?? loadLevel();
    this.sceneIdx = ctx.rng.int(0, SCENES.length - 1);
    this.els = new Map();
    this.landed = new Set();
    this.timers = [];
    this.alive = true;
    await ctx.art.preload([...this.passengers, 'parachute']);
    if (!this.alive) return;
    ctx.voice.preload(this.passengers.flatMap((id) => [`name.${id}`, `sound.${id}`]));

    this.offDown = ctx.pointers.on('down', (p) => {
      const pick = pickAt(p.x, p.y);
      if (pick >= 0) return this.choose(pick);
      if (this.pokeLanded(p.x, p.y)) return;
      this.handle(this.game.tap(p.x, p.y));
    });
    this.offMove = ctx.pointers.on('move', (p) => { if (!p.resting) this.handle(this.game.sweep(p.x, p.y)); });
    this.startRound();
  },

  unmount() {
    this.alive = false;
    this.offDown?.(); this.offMove?.();
    this.timers.forEach(clearTimeout);
    this.root.replaceChildren();
    this.els.clear();
    this.landed?.clear();
  },

  later(fn, ms) { this.timers.push(setTimeout(fn, ms / (this.ctx.opts.speed || 1))); },

  /** The child touched a scene button: switch now, and stay there for the next rounds too. */
  choose(i) {
    this.ctx.sfx.tick();
    if (SCENES[i] === this.scene) return;
    this.chosen = SCENES[i];
    this.timers.forEach(clearTimeout); this.timers = [];
    this.startRound();
  },

  startRound() {
    const { ctx } = this;
    this.scene = this.chosen || SCENES[this.sceneIdx++ % SCENES.length];
    this.root.replaceChildren();
    this.els.clear();
    this.landed.clear();
    const el = document.createElement('div');
    el.className = `pop ${this.scene}`;
    el.innerHTML = `<div class="bg"></div><div class="cloud" style="top:70px"></div>
      <div class="cloud" style="top:210px;animation-delay:-34s;transform:scale(.7)"></div>
      <div class="layer"></div><div class="ground"></div><div class="drops"></div>` +
      SCENES.map((sc, i) => `<div class="pop-pick${sc === this.scene ? ' pop-on' : ''}" style="left:${PICK.xs[i] - PICK.size / 2}px;top:${PICK.y - PICK.size / 2}px;width:${PICK.size}px;height:${PICK.size}px">${PICK_SVG[sc]}</div>`).join('');
    this.root.appendChild(el);
    this.layer = el.querySelector('.layer');
    this.drops = el.querySelector('.drops');
    this.game = createPop(ctx.rng, { level: this.level, passengers: this.passengers, colors: COLORS.length });
  },

  makeEl(f, giant = false) {
    const el = document.createElement('div');
    el.className = 'floater in' + (giant ? ' giant' : '');
    const d = f.r * 2;
    el.style.width = el.style.height = d + 'px';
    const skin = document.createElement('div');
    skin.className = 'skin';
    if (this.scene === 'balloons') skin.innerHTML = balloonSvg(COLORS[f.color]);
    else if (this.scene === 'night') skin.innerHTML = starSvg();
    if (f.passenger) {
      const rider = this.ctx.art.img(f.passenger);
      rider.className = 'rider';
      skin.appendChild(rider);
    }
    el.appendChild(skin);
    this.layer.appendChild(el);
    this.els.set(f.id, el);
    return el;
  },

  burst(x, y, f, big = false) {
    const p = this.ctx.particles;
    const n = big ? 60 : 14;
    if (this.scene === 'bubbles') p.burst(x, y, { kind: 'drops', count: n, colors: ['#fff', '#bfeaff', '#8fd4ff'], speed: big ? 600 : 340 });
    else if (this.scene === 'balloons') p.burst(x, y, { kind: 'confetti', count: n, colors: [COLORS[f.color], '#fff'], speed: big ? 650 : 380, size: 14 });
    else p.burst(x, y, { kind: 'sparkle', count: n, colors: ['#ffd23f', '#fff6c9', '#fff'], speed: big ? 520 : 300, size: 26 });
  },

  handle(events) {
    const { ctx } = this;
    for (const e of events) {
      if (e.type === 'spawn') this.makeEl(e.f);
      else if (e.type === 'escape') { this.els.get(e.f.id)?.remove(); this.els.delete(e.f.id); }
      else if (e.type === 'pop') {
        const el = this.els.get(e.f.id);
        this.els.delete(e.f.id);
        if (el) {
          el.firstChild.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 70, fill: 'forwards' })
            .onfinish = () => el.remove();
        }
        // Bigger floaters pop lower; pitch also walks up the scale as pops add up.
        ctx.sfx.pop(e.step % 10);
        this.burst(e.f.x, e.f.y, e.f);
        if (e.f.passenger) this.drop(e.f);
      } else if (e.type === 'giant') {
        this.makeEl(e.g, true);
        ctx.sfx.whoosh();
        ctx.voice.say('pop.giant');
      } else if (e.type === 'giantTap') {
        ctx.sfx.wobble(e.n);
        const k = 0.06 + e.n * 0.04;
        this.els.get(e.g.id)?.animate(
          [{ rotate: '0deg', scale: 1 }, { rotate: `${-8 * e.n}deg`, scale: 1 + k }, { rotate: `${8 * e.n}deg`, scale: 1 - k / 2 }, { rotate: '0deg', scale: 1 }],
          { duration: 420, easing: 'ease-out' });
        this.burst(e.g.x, e.g.y - e.g.r * 0.6, e.g);
      } else if (e.type === 'giantPop') {
        this.els.get(e.g.id)?.remove();
        this.els.delete(e.g.id);
        this.burst(e.g.x, e.g.y, e.g, true);
        ctx.particles.shower(COLORS);
        ctx.sfx.pop(0); ctx.sfx.fanfare();
        ctx.voice.say(ctx.rng.pick(PRAISE));
        this.level = this.fixedLevel ?? this.game.nextLevel();
        if (this.fixedLevel === undefined) saveLevel(this.level);
        this.later(() => this.startRound(), 2800);
      } else if (e.type === 'miss') {
        ctx.sfx.tick();
        ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: 5, colors: ['#fff', '#ffe9a8'], speed: 160, size: 16 });
      }
    }
  },

  /** Tapping a landed passenger makes it bounce and play its sound word. */
  pokeLanded(x, y) {
    for (const d of this.landed) {
      if (!d.el.isConnected) { this.landed.delete(d); continue; }
      if (Math.hypot(x - d.x, y - d.y) <= 95) {
        this.ctx.sfx.boing();
        this.ctx.particles.burst(d.x, d.y - 20, { kind: 'sparkle', count: 10, colors: ['#fff', '#ffd23f', '#ff7fb0'], speed: 280, size: 22 });
        d.who.animate([{ transform: 'translateY(0) scale(1.15,.85)' }, { transform: 'translateY(-54px) scale(.94,1.1)' }, { transform: 'translateY(0) scale(1,1)' }], { duration: 420, easing: 'ease-out' });
        this.ctx.voice.say(`sound.${d.passenger}`).then((ok) => { if (!ok && this.alive) this.ctx.voice.say(`name.${d.passenger}`); });
        return true;
      }
    }
    return false;
  },

  /** A popped passenger parachutes to the ground, says its name, and leaves. */
  drop(f) {
    const { ctx } = this;
    const el = document.createElement('div');
    el.className = 'dropper';
    const chute = ctx.art.img('parachute'); chute.className = 'chute';
    const who = ctx.art.img(f.passenger); who.className = 'who';
    el.append(chute, who);
    this.drops.appendChild(el);
    const x = Math.max(110, Math.min(W - 110, f.x));
    const y0 = Math.min(f.y, GROUND_Y - 40);
    const fall = Math.max(350, (GROUND_Y - y0) * 2.2);
    el.animate([
      { transform: `translate(${x}px, ${y0}px) rotate(-6deg)` },
      { transform: `translate(${x + 14}px, ${(y0 + GROUND_Y) / 2}px) rotate(6deg)` },
      { transform: `translate(${x}px, ${GROUND_Y}px) rotate(0deg)` },
    ], { duration: fall, easing: 'ease-in-out', fill: 'forwards' }).onfinish = () => {
      if (!el.isConnected) return;
      el.classList.add('landed');
      const rec = { passenger: f.passenger, el, who, x, y: GROUND_Y };
      this.landed.add(rec);
      ctx.sfx.thud();
      ctx.voice.say(`name.${f.passenger}`);
      const dir = x < W / 2 ? -1 : 1;
      this.later(() => {
        this.landed.delete(rec);
        if (!el.isConnected) return;
        const dist = dir < 0 ? x + 120 : W - x + 120;
        const hops = Math.ceil(dist / 110);
        const frames = [];
        for (let i = 0; i <= hops * 2; i++) {
          frames.push({ transform: `translate(${x + (dir * dist * i) / (hops * 2)}px, ${GROUND_Y - (i % 2 ? 26 : 0)}px) scaleX(${dir})` });
        }
        el.animate(frames, { duration: hops * 260, fill: 'forwards' }).onfinish = () => el.remove();
      }, 2400);
    };
  },

  update(dt) {
    const { game, ctx } = this;
    this.handle(game.update(dt));
    // A finger held still pops whatever floats into it (until it counts as resting).
    for (const p of ctx.pointers.live()) if (!p.fake || !p.resting) this.handle(game.sweep(p.x, p.y));
    for (const f of game.state.floaters) {
      const el = this.els.get(f.id);
      if (el) el.style.transform = `translate(${f.x - f.r}px, ${f.y - f.r}px)`;
    }
    const g = game.state.giant;
    if (g) { const el = this.els.get(g.id); if (el) el.style.transform = `translate(${g.x - g.r}px, ${g.y - g.r}px)`; }
  },

  debugInfo() {
    const s = this.game.state;
    return `pop: ${this.scene} ${LEVELS[s.level].name}\npops ${s.pops} phase ${s.phase}\nfloaters ${s.floaters.length}`;
  },
};
