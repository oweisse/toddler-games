// Paint and Stamp. A free drawing board: every finger paints, stamps leave pictures, the sponge wipes.
import {
  createPaint, nextStampSet, mirrorSeg, mirrorX, rainbowColor, isDot, shouldPaint,
  POTS, RAINBOW, STAMP_SETS, LINE_W, WIPE_W, W, H, CHOICES, choiceOf,
} from './logic.js';
import { PAGE_SVG, SHAPE_SVG, potSvg, rainbowPotSvg, SPONGE_SVG, SWAP_SVG, SAVE_SVG, CARD_SVG, CHOICE_SVG, pageThumb } from './pages.js';

const SCALE = 2;                      // canvas pixels per stage unit
const INK = 'rgba(59,42,32,.22)';
const SETTLE_MS = 220;                // a new stamp squashes for this long, then becomes part of the picture
const NAME_GAP = 1.5;                 // seconds between spoken stamp names
// Crayon look: three passes, each a little narrower and nudged sideways, at 85 percent opacity.
const PASSES = [{ dx: 0, dy: 0, w: LINE_W }, { dx: 2.5, dy: -2, w: LINE_W - 7 }, { dx: -2, dy: 2.5, w: LINE_W - 13 }];
const dataUrl = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);

let lastSet = null;                   // stamp sets take turns each time the game is opened

export default {
  id: 'paint',
  title: 'Paint and Stamp',
  nameLine: 'hub.paint',
  card: { color: '#ffc4d6', html: CARD_SVG },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    this.timers = new Set();
    this.token = (this.token || 0) + 1;
    this.clock = 0;
    this.lastName = -NAME_GAP;
    this.popStep = 0;
    this.bubbleAt = 0;
    this.game = createPaint(ctx.rng);
    lastSet = nextStampSet(ctx.rng, lastSet);
    this.setName = lastSet;
    this.stampIds = STAMP_SETS[lastSet];
    this.isShapes = lastSet === 'shapes';

    const el = document.createElement('div');
    el.className = 'paint';
    el.innerHTML = `<canvas class="pt-layer pt-ink" width="${W * SCALE}" height="${H * SCALE}"></canvas>
      <canvas class="pt-layer pt-lines" width="${W * SCALE}" height="${H * SCALE}"></canvas>
      <div class="pt-fresh"></div><div class="pt-ui"></div>`;
    root.appendChild(el);
    this.el = el;
    this.fresh = el.querySelector('.pt-fresh');
    this.inkEl = el.querySelector('.pt-ink');
    this.linesEl = el.querySelector('.pt-lines');
    this.ink = this.inkEl.getContext('2d');
    this.lines = this.linesEl.getContext('2d');
    for (const g of [this.ink, this.lines]) { g.scale(SCALE, SCALE); g.lineCap = 'round'; g.lineJoin = 'round'; }

    // Preload paint color voice lines so tapping a pot speaks its color immediately.
    ctx.voice.preload(POTS.filter((p) => p.color).map((p) => `color.${p.id}`));

    // Buttons. They are pictures only: all touches are hit-tested by the rules in logic.js.
    const ui = el.querySelector('.pt-ui');
    const button = (b, cls, inner) => {
      const d = document.createElement('div');
      d.className = `pt-btn ${cls}`;
      d.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
      const face = document.createElement('div');
      face.className = 'pt-in';
      if (typeof inner === 'string') face.innerHTML = inner; else face.appendChild(inner);
      d.appendChild(face);
      ui.appendChild(d);
      return d;
    };
    const L = this.game.layout;
    this.potEls = L.pots.map((b) => button(b, 'pt-pot', b.i === RAINBOW ? rainbowPotSvg() : potSvg(POTS[b.i].color)));
    this.stampEls = L.stamps.map((b) => button(b, 'pt-stamp', ''));
    this.swapEl = button(L.swap, 'pt-swap', SWAP_SVG);
    this.saveEl = button(L.save, 'pt-save', SAVE_SVG);
    this.spongeEl = button(L.sponge, 'pt-sponge', SPONGE_SVG);
    this.choiceEls = L.choices.map((b) => { const c = CHOICES[b.i]; return button(b, 'pt-choice', c.page ? pageThumb(c.page) : CHOICE_SVG[c.id]); });
    this.spongeFace = this.spongeEl.firstChild;
    this.loadStampSet(lastSet);
    this.showSelection();
    this.drawLines();

    this.offDown = ctx.pointers.on('down', (p) => this.handle(this.game.down(p.id, p.x, p.y)));
    this.offMove = ctx.pointers.on('move', (p) => { if (shouldPaint(p)) this.handle(this.game.move(p.id, p.x, p.y)); });
    this.offUp = ctx.pointers.on('up', (p) => this.handle(this.game.up(p.id)));
  },

  unmount() {
    this.offDown?.(); this.offMove?.(); this.offUp?.();
    this.timers?.forEach(clearTimeout);
    this.timers?.clear();
    this.token = (this.token || 0) + 1;      // late image loads are ignored
    this.root?.replaceChildren();
    this.ink = this.lines = this.stampImgs = this.game = this.el = null;
  },

  later(fn, ms) {
    const id = setTimeout(() => { this.timers.delete(id); fn(); }, ms / (this.ctx.opts.speed || 1));
    this.timers.add(id);
  },

  /** An image record whose `ok` turns true once it can be drawn on a canvas. */
  loadImage(src, onReady) {
    const rec = { img: new Image(), ok: false };
    const token = this.token;
    const ready = () => { if (rec.ok || token !== this.token) return; rec.ok = true; onReady?.(rec); };
    rec.img.onload = ready;
    rec.img.src = src;
    try { rec.img.decode?.().then(ready, () => {}); } catch { /* onload still fires */ }
    return rec;
  },

  loadStampSet(name) {
    lastSet = name;
    this.setName = name;
    this.stampIds = STAMP_SETS[name];
    this.isShapes = name === 'shapes';
    const stampSrc = (id) => (this.isShapes ? dataUrl(SHAPE_SVG[id]) : this.ctx.art.src(id));
    this.stampImgs = this.stampIds.map((id) => this.loadImage(stampSrc(id)));
    if (!this.isShapes) this.ctx.voice.preload(this.stampIds.map((id) => `name.${id}`));
    this.stampEls.forEach((btn, i) => {
      const face = btn.firstChild;
      if (this.isShapes) face.innerHTML = SHAPE_SVG[this.stampIds[i]];
      else {
        const img = new Image();
        img.src = stampSrc(this.stampIds[i]);
        img.draggable = false; img.alt = '';
        face.replaceChildren(img);
      }
    });
  },

  saveDrawing() {
    const out = document.createElement('canvas');
    out.width = W * SCALE; out.height = H * SCALE;
    const g = out.getContext('2d');
    g.fillStyle = '#fffdf6';
    g.fillRect(0, 0, out.width, out.height);
    g.drawImage(this.inkEl, 0, 0);
    g.drawImage(this.linesEl, 0, 0);
    try {
      const a = document.createElement('a');
      a.download = `momo-painting-${new Date().toISOString().slice(0, 10)}.png`;
      a.href = out.toDataURL('image/png');
      a.click();
    } catch {}
  },

  showSelection() {
    const s = this.game.state;
    this.potEls.forEach((e, i) => e.classList.toggle('pt-sel', s.tool === 'paint' && s.pot === i));
    this.stampEls.forEach((e, i) => e.classList.toggle('pt-sel', s.tool === 'stamp' && s.stamp === i));
    this.choiceEls?.forEach((e, i) => e.classList.toggle('pt-on', i === choiceOf(s.mode)));
  },

  press(el) {
    el.firstChild.animate?.(
      [{ transform: 'scale(1,1)' }, { transform: 'scale(1.22,.8)' }, { transform: 'scale(.92,1.1)' }, { transform: 'scale(1,1)' }],
      { duration: 320 / (this.ctx.opts.speed || 1), easing: 'ease-out' });
  },

  /** Top layer: the coloring-page outline, or the fold line of mirror mode. */
  drawLines() {
    const g = this.lines, mode = this.game.state.mode;
    this.linesToken = (this.linesToken || 0) + 1;
    const mine = this.linesToken;
    g.clearRect(0, 0, W, H);
    if (mode.mirror) {
      g.save();
      g.strokeStyle = INK; g.lineWidth = 6;
      g.setLineDash([16, 26]);
      g.beginPath(); g.moveTo(W / 2, 24); g.lineTo(W / 2, H - 24); g.stroke();
      g.restore();
    }
    if (mode.page) {
      this.loadImage(dataUrl(PAGE_SVG[mode.page]), (rec) => {
        if (mine !== this.linesToken || !this.lines) return;
        try { this.lines.drawImage(rec.img, 0, 0, W, H); } catch { /* a broken picture just leaves a plain board */ }
        this.linesEl.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      });
    }
  },

  paintSeg(s, color) {
    const g = this.ink;
    g.globalAlpha = 0.85;
    g.strokeStyle = g.fillStyle = color;
    const dot = isDot(s);
    for (const p of PASSES) {
      g.beginPath();
      if (dot) { g.arc(s.x0 + p.dx, s.y0 + p.dy, p.w / 2, 0, Math.PI * 2); g.fill(); continue; }
      g.lineWidth = p.w;
      g.moveTo(s.x0 + p.dx, s.y0 + p.dy);
      g.quadraticCurveTo(s.cx + p.dx, s.cy + p.dy, s.x1 + p.dx, s.y1 + p.dy);
      g.stroke();
    }
    g.globalAlpha = 1;
  },

  /** Draw one stamp into the picture. */
  inkStamp(i, x, y, size, angle, flip) {
    const rec = this.stampImgs?.[i], g = this.ink;
    if (!rec?.ok || !g) return;
    g.save();
    g.translate(x, y);
    g.rotate((angle * Math.PI) / 180);
    if (flip) g.scale(-1, 1);
    try { g.drawImage(rec.img, -size / 2, -size / 2, size, size); } catch { /* skip a picture that cannot be drawn */ }
    g.restore();
  },

  /** A new stamp lands as a picture that squashes and settles, then it is drawn into the canvas. */
  placeStamp(e, flip) {
    const x = flip ? mirrorX(e.x) : e.x, angle = flip ? -e.angle : e.angle;
    const rec = this.stampImgs[e.i];
    const speed = this.ctx.opts.speed || 1;
    let el = null;
    if (rec.ok) {
      el = new Image();
      el.src = rec.img.src;
      el.draggable = false; el.alt = '';
      el.style.cssText = `left:${x - e.size / 2}px;top:${e.y - e.size / 2}px;width:${e.size}px;height:${e.size}px`;
      const base = `rotate(${angle}deg) scaleX(${flip ? -1 : 1})`;
      el.style.transform = base;
      this.fresh.appendChild(el);
      el.animate?.(
        [{ transform: `${base} scale(1.4,.62)` }, { transform: `${base} scale(.9,1.12)` }, { transform: `${base} scale(1,1)` }],
        { duration: SETTLE_MS / speed, easing: 'ease-out' });
    }
    this.later(() => { this.inkStamp(e.i, x, e.y, e.size, angle, flip); el?.remove(); }, SETTLE_MS);
  },

  handle(events) {
    const { ctx, game } = this;
    if (!game) return;
    const mirror = game.state.mode.mirror;
    for (const e of events) {
      if (e.type === 'paint') {
        for (const s of e.segs) {
          const color = e.pot === RAINBOW ? rainbowColor(s.x1, s.y1) : POTS[e.pot].color;
          this.paintSeg(s, color);
          if (mirror) this.paintSeg(mirrorSeg(s), color);
        }
      } else if (e.type === 'strokeStart') {
        ctx.sfx.tick();
      } else if (e.type === 'stamp') {
        this.placeStamp(e, false);
        if (mirror) this.placeStamp(e, true);
        if (this.isShapes) ctx.sfx.pop(this.popStep++ % 10); else ctx.sfx.thud();
        ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: e.first ? 7 : 4, colors: ['#fff', '#ffd23f', '#ff7fb0'], speed: 240, size: 20 });
        this.sayName(e.i);
      } else if (e.type === 'pot') {
        this.showSelection();
        this.press(this.potEls[e.i]);
        ctx.sfx.pop(e.i + 2);
        if (POTS[e.i]?.color) ctx.voice.say(`color.${POTS[e.i].id}`);
      } else if (e.type === 'pick') {
        this.showSelection();
        this.press(this.stampEls[e.i]);
        ctx.sfx.boing();
        this.sayName(e.i);
      } else if (e.type === 'swap') {
        this.press(this.swapEl);
        ctx.sfx.whoosh();
        this.loadStampSet(nextStampSet(ctx.rng, this.setName));
        this.showSelection();
      } else if (e.type === 'save') {
        this.press(this.saveEl);
        ctx.sfx.chime(8);
        ctx.particles.burst(this.game.layout.save.x + 44, this.game.layout.save.y + 44, { kind: 'sparkle', count: 14, colors: ['#fff', '#ffd23f', '#4a9df0'], speed: 300, size: 22 });
        this.saveDrawing();
      } else if (e.type === 'choice') {
        this.showSelection();
        this.press(this.choiceEls[e.i]);
        ctx.sfx.chime(e.i + 2);
        this.drawLines();
      } else if (e.type === 'wipeStart') {
        this.spongeEl.classList.add('pt-wiping');
        ctx.sfx.whoosh();
      } else if (e.type === 'busy') {
        ctx.sfx.tick();
      } else if (e.type === 'wipe') {
        const g = this.ink;
        g.save();
        g.globalCompositeOperation = 'destination-out';
        g.lineWidth = WIPE_W;
        g.beginPath(); g.moveTo(e.x0, e.y0); g.lineTo(e.x1, e.y1); g.stroke();
        g.restore();
      } else if (e.type === 'wipeEnd') {
        this.spongeEl.classList.remove('pt-wiping');
        this.spongeFace.style.transform = '';
        this.press(this.spongeEl);
        ctx.sfx.chime(7);
        this.drawLines();          // the clean board may bring a new coloring page or the mirror
      }
    }
  },

  /** Animal and vehicle stamps say their name, but not more often than every 1.5 s. */
  sayName(i) {
    if (this.isShapes || this.clock - this.lastName < NAME_GAP) return;
    this.lastName = this.clock;
    this.ctx.voice.say(`name.${this.stampIds[i]}`);
  },

  update(dt) {
    const { game, ctx } = this;
    if (!game) return;
    this.clock += dt;
    this.handle(game.update(dt));
    const w = game.state.wipe;
    if (w) {
      // The sponge picture rides along the wipe, rocking as it scrubs.
      const b = game.layout.sponge;
      const rock = Math.sin(w.t * 30) * 14, dy = Math.sin(w.t * 22) * 26;
      this.spongeFace.style.transform = `translate(${w.x - (b.x + b.w / 2)}px, ${w.y + dy - (b.y + b.h / 2)}px) rotate(${rock}deg) scale(1.9)`;
      if (this.clock >= this.bubbleAt) {
        this.bubbleAt = this.clock + 0.07;
        ctx.particles.burst(w.x, w.y + dy, { kind: 'drops', count: 5, colors: ['#fff', '#bfeaff', '#8fd4ff'], speed: 380, size: 26 });
        if (ctx.rng.chance(0.35)) ctx.sfx.pop(ctx.rng.int(5, 9));
      }
    }
  },

  debugInfo() {
    const s = this.game?.state;
    if (!s) return 'paint';
    const mode = s.mode.page ? `page ${s.mode.page}` : s.mode.mirror ? 'mirror' : 'plain';
    return `paint: ${mode}, stamps ${this.setName}\ntool ${s.tool} pot ${POTS[s.pot].id} stamp ${s.stamp}\nstrokes ${s.strokes} stamped ${s.stamps} wipes ${s.wipes} fingers ${s.pointers.size}`;
  },
};
