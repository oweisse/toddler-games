// Muddy Wheels. A muddy customer drives in; the child rubs it clean with the sponge,
// rinses the bubbles with the hose, dries the drops, and it drives off shining.
import { createWash, LEVELS, BOX, BRUSH_R, STEPS, TOOLS, ARRIVE, LEAVE, TADA, W, muddyLine } from './logic.js';
import { sceneSvg, TOOL_SVG, STAR_SVG, CARD_SVG } from './art.js';
import { createWashSfx } from './sfx.js';

const S = 1.5;                                   // canvas pixels per stage unit
const SIZE = BOX.size;
const MUD = ['#8a5a33', '#7a4a22', '#9c6b3f'];
const MUD_DARK = '#5e3817';
const WATER = ['#4a9df0', '#8fd4ff', '#bfeaff', '#ffffff'];
const SHINE = ['#ffffff', '#ffd23f', '#fff3b8'];
const STARS = [[0.2, 0.3], [0.5, 0.2], [0.8, 0.34], [0.32, 0.62], [0.68, 0.6]];   // where a clean customer twinkles
// Spots on the pictures (fractions of the box) that the special moves use.
const SPOT = {
  firetruck: [0.675, 0.22], train: [0.75, 0.13], tractor: [0.59, 0.13],
  elephant: [0.74, 0.8], dog: [0.5, 0.45],
};
const HAS_SOUND = new Set(['car', 'firetruck', 'digger', 'tractor', 'train', 'airplane', 'pig', 'elephant', 'dog']);

const div = (cls, html) => {
  const el = document.createElement('div');
  el.className = cls;
  if (html) el.innerHTML = html;
  return el;
};

export default {
  id: 'wheels',
  title: 'Muddy Wheels',
  nameLine: 'hub.wheels',
  levels: LEVELS.map((l) => l.name),
  card: { color: '#a9defa', html: CARD_SVG },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    this.timers = new Set();
    this.clock = 0;
    this.serial = 0;            // counts customers, so late timers never touch the next one
    this.rubDist = 0;
    this.speed = 0;
    this.lastRub = -1;
    this.fxAt = 0;
    this.sparkAt = 0;
    this.hand = { x: 0, y: 0, on: false };
    this.carX = null;
    const set = ctx.opts.level ?? ctx.settings.difficulty?.wheels;
    this.level = Number.isInteger(set) ? Math.max(0, Math.min(LEVELS.length - 1, set)) : 0;
    this.game = createWash(ctx.rng, { level: this.level });
    this.wsfx = createWashSfx(ctx.audio);

    const el = div('wheels');
    el.appendChild(div('mw-bg', sceneSvg()));
    this.car = div('mw-car');
    this.car.style.cssText = `left:${BOX.x}px;top:${BOX.y}px;width:${SIZE}px;height:${SIZE}px`;
    this.body = div('mw-body');
    this.art = new Image();
    this.art.className = 'mw-art';
    this.art.draggable = false; this.art.alt = '';
    this.layers = div('mw-layers');
    const canvas = (cls) => {
      const c = document.createElement('canvas');
      c.className = `mw-layer ${cls}`;
      c.width = c.height = SIZE * S;
      this.layers.appendChild(c);
      const g = c.getContext('2d');
      g.scale(S, S);
      return { el: c, g };
    };
    this.mud = canvas('mw-mud');
    this.drops = canvas('mw-drops');
    this.soap = canvas('mw-soap');
    this.flash = div('mw-flash');
    this.stars = div('mw-stars', STARS.map(([x, y], i) =>
      `<div class="mw-star" style="left:${x * 100}%;top:${y * 100}%;animation-delay:${-i * 0.31}s">${STAR_SVG}</div>`).join(''));
    this.body.append(this.art, this.layers, this.flash, this.stars);
    this.car.appendChild(this.body);
    this.puffs = div('mw-puffs');
    el.append(this.car, this.puffs);

    this.toolEls = this.game.layout.tools.map((b) => {
      const t = div('mw-tool');
      t.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
      t.appendChild(div('mw-tool-in', TOOL_SVG[b.id]));
      el.appendChild(t);
      return t;
    });
    this.handEl = div('mw-hand');
    this.handIn = div('mw-hand-in');
    this.handEl.appendChild(this.handIn);
    el.appendChild(this.handEl);
    root.appendChild(el);
    this.el = el;

    // The soft round brush that wipes a layer, drawn once.
    const b = document.createElement('canvas');
    b.width = b.height = BRUSH_R * 2;
    const bg = b.getContext('2d');
    const grad = bg.createRadialGradient(BRUSH_R, BRUSH_R, 0, BRUSH_R, BRUSH_R, BRUSH_R);
    grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(0.62, 'rgba(0,0,0,1)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    bg.fillStyle = grad;
    bg.fillRect(0, 0, BRUSH_R * 2, BRUSH_R * 2);
    this.brush = b;

    ctx.voice.preload(['wash.clean', 'wash.rinse', 'wash.dry', ...[...HAS_SOUND].map((id) => `sound.${id}`)]);
    this.showTools();
    this.placeCar(-(BOX.x + SIZE + 60));

    this.offDown = ctx.pointers.on('down', (p) => this.handle(this.game.down(p.id, p.x, p.y)));
    this.offMove = ctx.pointers.on('move', (p) => this.handle(this.game.move(p.id, p.x, p.y)));
    this.offUp = ctx.pointers.on('up', (p) => this.handle(this.game.up(p.id)));
  },

  unmount() {
    this.offDown?.(); this.offMove?.(); this.offUp?.();
    this.timers?.forEach(clearTimeout);
    this.timers?.clear();
    this.wsfx?.stop();
    this.root?.replaceChildren();
    this.game = this.el = this.mud = this.soap = this.drops = this.brush = this.wsfx = null;
  },

  later(fn, ms) {
    const id = setTimeout(() => { this.timers.delete(id); if (this.game) fn(); }, ms / (this.ctx.opts.speed || 1));
    this.timers.add(id);
  },

  src(id) { return this.ctx.art.src(id); },

  // --- Drawing on the layers (all in box units, 0 to 520) -------------------
  clear(layer) { layer.g.clearRect(0, 0, SIZE, SIZE); layer.el.style.opacity = ''; },

  wipe(layer, x, y) {
    const g = layer.g;
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(this.brush, x - BRUSH_R, y - BRUSH_R);
    g.globalCompositeOperation = 'source-over';
  },

  drawMud(blobs) {
    const g = this.mud.g;
    this.clear(this.mud);
    for (const b of blobs) {
      const x = b.x * SIZE, y = b.y * SIZE, r = b.r * SIZE;
      g.fillStyle = MUD[b.tone];
      g.beginPath();
      // a lumpy blob: a ring of overlapping rounds around the middle
      g.arc(x, y, r * 0.8, 0, Math.PI * 2);
      for (let i = 0; i < 5; i++) {
        const a = b.turn + (i * Math.PI * 2) / 5, rr = r * (0.42 + 0.14 * ((i * 7) % 3));
        g.moveTo(x + Math.cos(a) * r * 0.62 + rr, y + Math.sin(a) * r * 0.62);
        g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, rr, 0, Math.PI * 2);
      }
      g.fill();
    }
    for (const b of blobs) {      // darker specks and a wet shine on top
      const x = b.x * SIZE, y = b.y * SIZE, r = b.r * SIZE;
      g.fillStyle = MUD_DARK;
      g.beginPath(); g.arc(x + Math.cos(b.turn) * r * 0.35, y + Math.sin(b.turn) * r * 0.35, r * 0.16, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.beginPath(); g.ellipse(x - r * 0.25, y - r * 0.35, r * 0.26, r * 0.12, -0.5, 0, Math.PI * 2); g.fill();
    }
  },

  bubble(x, y, spread = 52) {
    const g = this.soap.g;
    const a = Math.random() * Math.PI * 2, d = Math.random() * spread, r = 9 + Math.random() * 14;
    const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d;
    g.fillStyle = 'rgba(255,255,255,.93)';
    g.strokeStyle = '#8fd4ff';
    g.lineWidth = 2.5;
    g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#d6f1ff';
    g.beginPath(); g.arc(bx - r * 0.3, by - r * 0.3, r * 0.28, 0, Math.PI * 2); g.fill();
  },

  drop(x, y, spread = 52) {
    const g = this.drops.g;
    const a = Math.random() * Math.PI * 2, d = Math.random() * spread, r = 5 + Math.random() * 6;
    const dx = x + Math.cos(a) * d, dy = y + Math.sin(a) * d;
    g.fillStyle = 'rgba(74,157,240,.8)';
    g.beginPath(); g.moveTo(dx, dy - r * 1.7); g.quadraticCurveTo(dx + r * 1.2, dy, dx, dy + r); g.quadraticCurveTo(dx - r * 1.2, dy, dx, dy - r * 1.7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath(); g.arc(dx - r * 0.25, dy + r * 0.1, r * 0.28, 0, Math.PI * 2); g.fill();
  },

  /** One finger move: wipe the layer of this step and leave the next thing behind. */
  rub(e) {
    const { ctx } = this;
    const n = Math.max(1, Math.min(14, Math.ceil(e.d / 26)));
    for (let i = e.d === 0 ? n : 1; i <= n; i++) {
      const x = e.x0 + ((e.x1 - e.x0) * i) / n - BOX.x, y = e.y0 + ((e.y1 - e.y0) * i) / n - BOX.y;
      if (e.step === 'scrub') { this.wipe(this.mud, x, y); this.bubble(x, y); this.bubble(x, y); }
      else if (e.step === 'rinse') { this.wipe(this.soap, x, y); this.drop(x, y); }
      else this.wipe(this.drops, x, y);
    }
    this.rubDist += e.d;
    this.lastRub = this.clock;
    this.hand.x = e.x1; this.hand.y = e.y1; this.hand.on = true;
    if (this.clock >= this.fxAt) {
      this.fxAt = this.clock + 0.08;
      if (e.step === 'scrub') {
        if (e.added) ctx.particles.burst(e.x1, e.y1, { kind: 'drops', count: 2, colors: MUD, speed: 260, size: 22 });
        ctx.particles.burst(e.x1, e.y1, { kind: 'sparkle', count: 1, colors: ['#fff', '#d6f1ff'], speed: 120, size: 16 });
      } else if (e.step === 'rinse') {
        ctx.particles.burst(e.x1, e.y1, { kind: 'drops', count: 5, colors: WATER, speed: 380, size: 22 });
      } else {
        ctx.particles.burst(e.x1, e.y1, { kind: 'sparkle', count: 2, colors: SHINE, speed: 200, size: 24 });
        ctx.particles.burst(e.x1, e.y1, { kind: 'drops', count: 1, colors: WATER, speed: 420, size: 16 });
      }
    }
  },

  /** The step is done: what is left pops off by itself and the layer fades away. */
  stepDone(e) {
    const { ctx } = this;
    const layer = e.step === 'scrub' ? this.mud : e.step === 'rinse' ? this.soap : this.drops;
    const serial = this.serial;
    layer.el.style.opacity = '0';
    this.later(() => { if (serial === this.serial) this.clear(layer); }, 320);
    const pops = e.rest.filter((_, i) => i % 4 === 0).slice(0, 14);
    const look = e.step === 'scrub' ? { kind: 'drops', colors: MUD } : e.step === 'rinse' ? { kind: 'drops', colors: WATER } : { kind: 'sparkle', colors: SHINE };
    pops.forEach((p, i) => this.later(() => {
      ctx.particles.burst(p.x, p.y, { ...look, count: 4, speed: 300, size: 24 });
      if (i % 3 === 0) ctx.sfx.pop(4 + (i % 6));
    }, i * 30));
    for (const p of e.rest) {
      if (e.step === 'scrub') this.bubble(p.x - BOX.x, p.y - BOX.y, 16);
      else if (e.step === 'rinse' && Math.random() < 0.6) this.drop(p.x - BOX.x, p.y - BOX.y, 16);
    }
    ctx.sfx.chime(5 + e.i * 2);
    this.hand.on = false;
    const id = this.game.state.customer;
    if (e.step === 'rinse' && (id === 'dog' || id === 'elephant')) this.special(id === 'dog' ? 'shake' : 'spray', 700, true);
    if (e.last) this.el.classList.add('mw-clean');
    this.showTools();
  },

  // --- Tools ------------------------------------------------------------------
  showTools() {
    const s = this.game.state;
    const washing = s.phase === 'wash';
    this.toolEls.forEach((t, i) => {
      t.classList.toggle('mw-lit', washing && i === s.step);
      t.classList.toggle('mw-wait', washing && i === s.step && !s.picked);
    });
    if (washing) this.handIn.innerHTML = TOOL_SVG[TOOLS[s.step]];
  },

  jump(i, big = false) {
    this.toolEls[i].firstChild.animate?.(
      [{ transform: 'translateY(0) scale(1)' }, { transform: `translateY(${big ? -46 : -22}px) scale(1.15,.9)` },
        { transform: 'translateY(0) scale(.92,1.1)' }, { transform: 'translateY(0) scale(1)' }],
      { duration: 420 / (this.ctx.opts.speed || 1), easing: 'ease-out', composite: 'add' });
  },

  // --- The customer ------------------------------------------------------------
  placeCar(x, bob = 0) {
    const key = `${Math.round(x)}|${Math.round(bob * 2)}`;
    if (key === this.carX) return;
    this.carX = key;
    this.car.style.transform = `translate(${Math.round(x)}px, ${bob.toFixed(1)}px)`;
  },

  spot(id) {
    const [fx, fy] = SPOT[id] || [0.5, 0.4];
    return { x: BOX.x + fx * SIZE, y: BOX.y + fy * SIZE };
  },

  puff(x, y, color = '#fff') {
    const p = div('mw-puff');
    const size = 44 + Math.random() * 30;
    p.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;background:${color}`;
    this.puffs.appendChild(p);
    const dx = (Math.random() - 0.3) * 80;
    const a = p.animate?.(
      [{ transform: 'translate(0,0) scale(.4)', opacity: 0.95 }, { transform: `translate(${dx}px,-130px) scale(1.5)`, opacity: 0 }],
      { duration: 900 / (this.ctx.opts.speed || 1), easing: 'ease-out', fill: 'forwards' });
    if (a) a.onfinish = () => p.remove(); else p.remove();
  },

  /** The special move of a clean customer (or the wet shake of the dog, the spray of the elephant). */
  special(kind, ms, quiet = false) {
    const { ctx, wsfx } = this;
    const id = this.game.state.customer;
    const speed = ctx.opts.speed || 1;
    const move = (frames, opts = {}) => this.body.animate?.(frames, { duration: ms / speed, easing: 'ease-in-out', ...opts });
    const every = (gap, n, fn) => { for (let i = 0; i < n; i++) this.later(() => fn(i), i * gap); };
    const T = (s) => ({ transform: s });
    const at = this.spot(id);
    if (kind === 'siren') {
      wsfx.siren();
      this.flash.style.left = `${SPOT.firetruck[0] * 100}%`; this.flash.style.top = `${SPOT.firetruck[1] * 100}%`;
      this.flash.classList.add('mw-on');
      this.later(() => this.flash.classList.remove('mw-on'), ms);
      move([T('rotate(0)'), T('rotate(-2deg)'), T('rotate(2deg)'), T('rotate(-2deg)'), T('rotate(2deg)'), T('rotate(0)')]);
    } else if (kind === 'scoop') {
      wsfx.engine(5, 0.2);
      move([T('rotate(0)'), T('rotate(-9deg)'), T('rotate(5deg)'), T('rotate(-9deg)'), T('rotate(5deg)'), T('rotate(0)')]);
      every(ms / 3, 2, () => ctx.sfx.thud());
    } else if (kind === 'whistle') {
      wsfx.whistle();
      move([T('translateX(0)'), T('translateX(-14px)'), T('translateX(14px)'), T('translateX(-14px)'), T('translateX(14px)'), T('translateX(0)')]);
      every(140, Math.floor(ms / 140) - 3, () => this.puff(at.x, at.y));
    } else if (kind === 'spin') {
      wsfx.propeller();
      move([T('translateY(0) rotate(0)'), T('translateY(-70px) rotate(-12deg)'), T('translateY(-90px) rotate(-360deg)'), T('translateY(0) rotate(-360deg)')], { easing: 'ease-in-out' });
      this.later(() => ctx.sfx.whoosh(), ms * 0.3);
    } else if (kind === 'chug') {
      wsfx.engine(8, ms / 9000);
      move(Array.from({ length: 13 }, (_, i) => T(`translateY(${i % 2 ? -12 : 0}px)`)));
      every(200, Math.floor(ms / 200) - 2, () => this.puff(at.x, at.y, '#c9ced6'));
    } else if (kind === 'tip') {
      wsfx.engine(4, 0.22);
      move([T('rotate(0)'), T('rotate(-8deg)'), T('rotate(0)'), T('rotate(-8deg)'), T('rotate(0)')]);
      every(ms / 2, 2, () => ctx.sfx.thud());
    } else if (kind === 'honk') {
      wsfx.honkHappy();
      move([T('scale(1)'), T('scale(1.08,.94)'), T('scale(1)'), T('scale(1.08,.94)'), T('scale(1)'), T('scale(1.1,.92)'), T('scale(1)')]);
    } else if (kind === 'roll') {
      wsfx.giggle();
      move([T('translateY(0) rotate(0)'), T('translateY(-80px) rotate(180deg)'), T('translateY(0) rotate(360deg)'), T('translateY(-30px) rotate(360deg)'), T('translateY(0) rotate(360deg)')]);
      this.later(() => ctx.sfx.boing(), ms * 0.5);
    } else if (kind === 'spray') {
      if (!quiet) wsfx.trumpet(); else ctx.sfx.whoosh();
      move([T('rotate(0)'), T('rotate(-6deg)'), T('rotate(-6deg)'), T('rotate(0)')]);
      every(70, Math.floor(ms / 70) - 2, () => {
        ctx.particles.burst(at.x + 30, at.y - 10, { kind: 'drops', count: 5, colors: WATER, speed: 620, size: 26 });
      });
    } else if (kind === 'shake') {
      if (!quiet) wsfx.giggle();
      move(Array.from({ length: 15 }, (_, i) => T(`rotate(${i === 0 || i === 14 ? 0 : i % 2 ? -7 : 7}deg)`)), { easing: 'linear' });
      every(90, Math.floor(ms / 90) - 1, (i) => {
        ctx.particles.burst(at.x + Math.cos(i * 2.4) * 150, at.y + Math.sin(i * 2.4) * 110, { kind: 'drops', count: 6, colors: WATER, speed: 560, size: 24 });
        if (i % 2 === 0) ctx.sfx.pop(3 + (i % 5));
      });
    } else {   // hop
      move([T('translateY(0) scale(1)'), T('translateY(-70px) scale(.96,1.05)'), T('translateY(0) scale(1.06,.94)'),
        T('translateY(-45px) scale(.97,1.04)'), T('translateY(0) scale(1.04,.96)'), T('translateY(0) scale(1)')]);
      every(ms / 2.4, 2, () => ctx.sfx.boing());
    }
  },

  handle(events) {
    const { ctx, game, wsfx } = this;
    if (!game) return;
    for (const e of events) {
      if (e.type === 'rub') this.rub(e);
      else if (e.type === 'arrive') {
        this.serial++;
        this.el.classList.remove('mw-clean');
        const src = this.src(e.id);
        this.art.src = src;
        this.layers.style.webkitMaskImage = this.layers.style.maskImage = `url("${src}")`;
        this.clear(this.soap); this.clear(this.drops);
        this.drawMud(e.mud);
        this.showTools();
        ctx.sfx.whoosh();
        ctx.voice.say(muddyLine(e.id));
        this.later(() => wsfx.honkSad(), ARRIVE * 650);
      } else if (e.type === 'arrived') {
        ctx.particles.burst(BOX.x + SIZE / 2, BOX.y + SIZE * 0.85, { kind: 'drops', count: 10, colors: MUD, speed: 300, size: 24 });
        ctx.sfx.thud();
      } else if (e.type === 'step') {
        this.showTools();
        this.jump(e.i, true);
        if (e.i > 0) { ctx.sfx.boing(); ctx.voice.say(`wash.${e.step}`); }
      } else if (e.type === 'pick') {
        this.showTools();
        this.jump(e.i, true);
        ctx.sfx.pop(5 + e.i * 2);
      } else if (e.type === 'dim') {
        ctx.sfx.tick();
      } else if (e.type === 'needTool' || e.type === 'hint') {
        this.jump(e.i, true);
        if (e.type === 'needTool') ctx.sfx.wobble(2);
      } else if (e.type === 'stepDone') this.stepDone(e);
      else if (e.type === 'tada') {
        this.showTools();
        ctx.sfx.fanfare();
        wsfx.shine();
        ctx.voice.sayAll(HAS_SOUND.has(e.id) ? ['wash.clean', `sound.${e.id}`] : ['wash.clean'], 180);
        this.later(() => this.special(e.special, TADA * 1000 - 700), 500);
      } else if (e.type === 'leave') {
        wsfx.honkHappy();
        this.later(() => ctx.sfx.whoosh(), 350);
      }
    }
  },

  update(dt) {
    const { game, ctx } = this;
    if (!game) return;
    this.clock += dt;
    this.handle(game.update(dt));
    const s = game.state;

    // The customer drives in from the left and out to the right, bobbing as it rolls.
    if (s.phase === 'arrive') {
      const k = Math.min(1, s.t / ARRIVE), ease = 1 - (1 - k) ** 3;
      this.placeCar(-(BOX.x + SIZE + 60) * (1 - ease), k < 1 ? Math.sin(this.clock * 20) * 5 * (1 - k) : 0);
    } else if (s.phase === 'leave') {
      const k = Math.min(1, s.t / LEAVE);
      this.placeCar((W - BOX.x + 60) * k * k, Math.sin(this.clock * 20) * 4);
    } else this.placeCar(0);

    // Rubbing sound follows the finger speed; the tool picture rides on the finger.
    const rubbing = s.phase === 'wash' && this.clock - this.lastRub < 0.14;
    const now = dt > 0 ? this.rubDist / dt : 0;
    this.rubDist = 0;
    this.speed += (now - this.speed) * Math.min(1, dt * 12);
    this.wsfx.set(rubbing ? STEPS[s.step] : null, this.speed);
    const show = this.hand.on && s.phase === 'wash' && this.clock - this.lastRub < 0.5;
    if (show !== this.handShown) { this.handShown = show; this.handEl.classList.toggle('mw-on', show); }
    if (show) {
      const rock = rubbing ? Math.sin(this.clock * 26) * 10 : 0;
      this.handEl.style.transform = `translate(${this.hand.x.toFixed(0)}px, ${this.hand.y.toFixed(0)}px) rotate(${rock.toFixed(1)}deg)`;
    }

    if (s.phase === 'tada' && this.clock >= this.sparkAt) {
      this.sparkAt = this.clock + 0.14;
      ctx.particles.burst(BOX.x + SIZE * (0.15 + Math.random() * 0.7), BOX.y + SIZE * (0.2 + Math.random() * 0.6),
        { kind: 'sparkle', count: 3, colors: SHINE, speed: 160, size: 30 });
    }
  },

  debugInfo() {
    const s = this.game?.state;
    if (!s) return 'wheels';
    const share = s.grid ? `${Math.round((s.grid.clean / s.grid.total) * 100)}%` : '-';
    return `wheels: level ${this.level} customer ${s.count} ${s.customer} (${s.kind})\nphase ${s.phase} step ${STEPS[s.step] ?? '-'} picked ${s.picked}\nclean ${share} rub ${Math.round(s.rub)} taps ${s.taps} fingers ${s.pointers.size} washed ${s.washed}`;
  },
};
