// Who Says What? A soundboard: touch a character, it dances, makes its sound and says its name.
import { createSounds, pickLevel, tileRects, tabRects, PAGES, LEVELS } from './logic.js';

const PRAISE = ['praise.1', 'praise.2', 'praise.3', 'praise.4', 'praise.5'];
const PLATES = ['#ffe08a', '#bfe6ff', '#ffc4d6', '#c9f0b4', '#e0ccff', '#ffd2a6'];
const PARTY = ['#ef5350', '#ff9838', '#ffd23f', '#5cc46a', '#4a9df0', '#9b6be0'];
const IMG = 220;

// --- Touch animations: whole-picture moves only, so they work with any art. ---
const MOVES = {
  hop: { ms: 520, t: ['translateY(0) scale(1,1)', 'translateY(10px) scale(1.14,.84)', 'translateY(-48px) scale(.93,1.1)', 'translateY(0) scale(1.1,.88)', 'translateY(0) scale(1,1)'] },
  hop2: { ms: 760, t: ['translateY(0)', 'translateY(-40px) rotate(-6deg)', 'translateY(0) scale(1.08,.9)', 'translateY(-28px) rotate(6deg)', 'translateY(0) scale(1.06,.92)', 'translateY(0)'] },
  squash: { ms: 620, t: ['scale(1,1)', 'scale(1.18,.8)', 'scale(.94,1.08)', 'scale(1.12,.86)', 'scale(.97,1.04)', 'scale(1,1)'] },
  stretch: { ms: 640, t: ['scale(1,1)', 'scale(1.1,.86)', 'translateY(-26px) scale(.86,1.2)', 'translateY(-26px) scale(.9,1.16)', 'scale(1.06,.94)', 'scale(1,1)'] },
  tilt: { ms: 700, t: ['rotate(0deg)', 'rotate(-14deg)', 'rotate(12deg)', 'rotate(-8deg)', 'rotate(5deg)', 'rotate(0deg)'] },
  wiggle: { ms: 560, t: ['translateX(0)', 'translateX(-16px) rotate(-5deg)', 'translateX(16px) rotate(5deg)', 'translateX(-12px) rotate(-4deg)', 'translateX(12px) rotate(4deg)', 'translateX(-6px)', 'translateX(0)'] },
  shake: { ms: 480, t: ['rotate(0deg) scale(1)', 'rotate(-9deg) scale(1.1)', 'rotate(9deg) scale(1.1)', 'rotate(-9deg) scale(1.1)', 'rotate(9deg) scale(1.1)', 'rotate(-5deg) scale(1.05)', 'rotate(0deg) scale(1)'] },
  roll: { ms: 760, t: ['translateX(0) rotate(0deg)', 'translateX(-22px) rotate(-3deg)', 'translateX(34px) translateY(-4px) rotate(2deg)', 'translateX(34px) translateY(2px) rotate(-1deg)', 'translateX(-10px) rotate(-2deg)', 'translateX(0) rotate(0deg)'] },
  bump: { ms: 640, t: ['translateY(0)', 'translateY(-14px) rotate(-3deg)', 'translateY(0) scale(1.04,.95)', 'translateY(-14px) rotate(3deg)', 'translateY(0) scale(1.04,.95)', 'translateY(-8px)', 'translateY(0)'] },
  fly: { ms: 820, t: ['translate(0,0) rotate(0deg)', 'translate(-14px,6px) rotate(6deg)', 'translate(26px,-44px) rotate(-14deg)', 'translate(34px,-50px) rotate(-6deg)', 'translate(10px,-14px) rotate(6deg)', 'translate(0,0) rotate(0deg)'] },
  slither: { ms: 720, t: ['translateX(0) skewX(0deg)', 'translateX(-18px) skewX(10deg)', 'translateX(14px) skewX(-10deg)', 'translateX(-10px) skewX(8deg)', 'translateX(8px) skewX(-6deg)', 'translateX(0) skewX(0deg)'] },
  spin: { ms: 620, t: ['rotate(0deg) scale(1)', 'rotate(180deg) scale(1.1)', 'rotate(360deg) scale(1)'] },
};
// Two or three moves per item; each touch uses the next one.
const DANCE = {
  cow: ['squash', 'tilt', 'hop'], sheep: ['hop', 'wiggle'], pig: ['wiggle', 'squash', 'spin'],
  horse: ['hop2', 'stretch'], duck: ['tilt', 'hop', 'wiggle'], rooster: ['stretch', 'shake'],
  lion: ['shake', 'stretch', 'hop'], elephant: ['squash', 'tilt'], monkey: ['hop2', 'spin', 'wiggle'],
  snake: ['slither', 'stretch'], frog: ['hop', 'squash', 'hop2'], owl: ['tilt', 'stretch'],
  train: ['roll', 'bump'], firetruck: ['shake', 'roll'], digger: ['tilt', 'bump', 'stretch'],
  airplane: ['fly', 'tilt'], car: ['roll', 'bump', 'wiggle'], tractor: ['bump', 'roll'],
};

// Stand-in sounds until real recordings exist: [delay ms, sfx name, argument].
const SOUNDS = {
  cow: [[0, 'wobble', 0]], sheep: [[0, 'wobble', 3], [150, 'wobble', 2]], pig: [[0, 'boing'], [170, 'boing']],
  horse: [[0, 'thud'], [110, 'thud'], [260, 'thud'], [370, 'thud']], duck: [[0, 'wobble', 5], [140, 'wobble', 5]],
  rooster: [[0, 'chime', 5], [130, 'chime', 7], [260, 'chime', 9]],
  lion: [[0, 'thud'], [40, 'wobble', 0], [200, 'whoosh']], elephant: [[0, 'wobble', 1], [160, 'wobble', 6]],
  monkey: [[0, 'pop', 6], [100, 'pop', 8], [200, 'pop', 6], [300, 'pop', 9]], snake: [[0, 'whoosh'], [260, 'whoosh']],
  frog: [[0, 'boing']], owl: [[0, 'chime', 2], [300, 'chime', 2]],
  train: [[0, 'whoosh'], [200, 'whoosh'], [400, 'chime', 6]], firetruck: [[0, 'chime', 8], [180, 'chime', 5], [360, 'chime', 8], [540, 'chime', 5]],
  digger: [[0, 'thud'], [150, 'wobble', 0], [330, 'thud']], airplane: [[0, 'whoosh'], [120, 'wobble', 4]],
  car: [[0, 'pop', 7], [170, 'pop', 7]], tractor: [[0, 'thud'], [120, 'thud'], [240, 'thud'], [360, 'pop', 2]],
};

const TAB_SVG = {
  farm: `<svg viewBox="0 0 200 110"><path d="M52 104 V52 L68 26 L100 12 L132 26 L148 52 V104 Z" fill="#e2483d" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/>
    <path d="M46 54 L68 24 L100 10 L132 24 L154 54" fill="none" stroke="#fff6e3" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M46 54 L68 24 L100 10 L132 24 L154 54" fill="none" stroke="#3b2a20" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -6)"/>
    <rect x="80" y="62" width="40" height="42" fill="#7a4a22" stroke="#3b2a20" stroke-width="5"/><path d="M80 62 L120 104 M120 62 L80 104" stroke="#fff6e3" stroke-width="4"/>
    <circle cx="100" cy="38" r="9" fill="#fff6e3" stroke="#3b2a20" stroke-width="4"/></svg>`,
  zoo: `<svg viewBox="0 0 200 110"><rect x="90" y="58" width="20" height="46" rx="6" fill="#a8703f" stroke="#3b2a20" stroke-width="5"/>
    <circle cx="74" cy="50" r="26" fill="#5cc46a" stroke="#3b2a20" stroke-width="6"/><circle cx="126" cy="50" r="26" fill="#5cc46a" stroke="#3b2a20" stroke-width="6"/>
    <circle cx="100" cy="32" r="28" fill="#6fd47c" stroke="#3b2a20" stroke-width="6"/><circle cx="100" cy="54" r="22" fill="#5cc46a"/>
    <circle cx="82" cy="44" r="6" fill="#ef5350"/><circle cx="118" cy="30" r="6" fill="#ffd23f"/><circle cx="106" cy="58" r="6" fill="#ef5350"/></svg>`,
  vehicles: `<svg viewBox="0 0 200 110"><path d="M78 10 H122 L168 104 H32 Z" fill="#6b6f7c" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/>
    <path d="M100 18 V32 M100 46 V64 M100 78 V98" stroke="#ffd23f" stroke-width="8" stroke-linecap="round"/></svg>`,
};
const ZZ_SVG = `<svg viewBox="0 0 100 100"><g fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
  <path class="z z1" d="M14 62 H38 L14 88 H38"/><path class="z z2" d="M44 34 H62 L44 54 H62"/><path class="z z3" d="M70 12 H84 L70 28 H84"/></g></svg>`;
const SUN_SVG = `<svg viewBox="0 0 110 110"><g stroke="#ffb400" stroke-width="7" stroke-linecap="round"><path d="M55 4 V16 M55 94 V106 M4 55 H16 M94 55 H106 M19 19 L27 27 M83 83 L91 91 M19 91 L27 83 M83 27 L91 19"/></g>
  <circle cx="55" cy="55" r="30" fill="#ffd23f" stroke="#3b2a20" stroke-width="5"/></svg>`;
const MOON_SVG = `<svg viewBox="0 0 110 110"><path d="M70 14 A44 44 0 1 0 98 76 A36 36 0 0 1 70 14 Z" fill="#fff3b8" stroke="#3b2a20" stroke-width="5" stroke-linejoin="round"/></svg>`;
const SPEAKER = { x: 590, y: 82, r: 44 };
const SPEAKER_SVG = `<svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="41" fill="#fff" stroke="#3b2a20" stroke-width="6"/>
  <path d="M25 38 H37 L51 25 V67 L37 54 H25 Z" fill="#4a9df0" stroke="#3b2a20" stroke-width="5" stroke-linejoin="round"/>
  <path d="M59 35 Q67 46 59 57 M66 28 Q78 46 66 64" fill="none" stroke="#3b2a20" stroke-width="5.5" stroke-linecap="round"/></svg>`;

export default {
  id: 'sounds',
  title: 'Who Says What?',
  nameLine: 'hub.sounds',
  levels: LEVELS.map((l) => l.name),
  card: {
    color: '#ffd98a',
    html: `<svg viewBox="0 0 200 200">
      <g class="bob"><ellipse cx="88" cy="112" rx="62" ry="56" fill="#fff" stroke="#3b2a20" stroke-width="6"/>
        <path d="M40 78 Q22 60 34 48 Q50 54 56 72 Z" fill="#fff" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/>
        <path d="M136 78 Q154 60 142 48 Q126 54 120 72 Z" fill="#fff" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/>
        <path d="M60 80 Q76 66 92 84 Q84 104 66 100 Z" fill="#3b2a20"/>
        <ellipse cx="88" cy="140" rx="40" ry="26" fill="#ffb3c7" stroke="#3b2a20" stroke-width="6"/>
        <circle cx="74" cy="140" r="5" fill="#3b2a20"/><circle cx="102" cy="140" r="5" fill="#3b2a20"/>
        <circle cx="68" cy="100" r="7" fill="#3b2a20"/><circle cx="110" cy="100" r="7" fill="#3b2a20"/></g>
      <g class="twinkle" fill="none" stroke="#3b2a20" stroke-width="7" stroke-linecap="round">
        <path d="M158 96 Q170 112 158 128"/><path d="M172 80 Q194 112 172 144"/></g>
      <g class="bob b2"><path d="M150 30 v26 M150 30 l18 -6 v24" fill="none" stroke="#e2483d" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <ellipse cx="142" cy="57" rx="9" ry="7" fill="#e2483d"/><ellipse cx="160" cy="49" rx="9" ry="7" fill="#e2483d"/></g></svg>`,
  },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    this.timers = [];
    this.voiceTimer = null;
    this.tiles = [];
    this.danceStep = {};
    this.alive = true;
    this.level = pickLevel(ctx.settings.difficulty?.sounds, ctx.opts.level);
    this.game = createSounds(ctx.rng, { level: this.level, page: 0 });

    const all = PAGES.flatMap((p) => p.items);
    await ctx.art.preload(PAGES[0].items);
    if (!this.alive) return;
    ctx.art.preload(all);
    ctx.voice.preload([...PAGES.map((p) => `sounds.${p.name}`), ...PAGES[0].items.flatMap((id) => [`sound.${id}`, `name.${id}`])]);

    const el = document.createElement('div');
    el.className = 'sounds';
    el.innerHTML = `<div class="bg farm"></div><div class="bg zoo"></div><div class="bg vehicles"></div>
      <div class="sky"></div><div class="sun">${SUN_SVG}</div><div class="moon">${MOON_SVG}</div>
      <div class="spot"></div><div class="tiles"></div><div class="tabs"></div>
      <div class="replay" style="left:${SPEAKER.x - SPEAKER.r}px;top:${SPEAKER.y - SPEAKER.r}px;width:${SPEAKER.r * 2}px;height:${SPEAKER.r * 2}px">${SPEAKER_SVG}</div>`;
    root.appendChild(el);
    this.el = el;
    this.replayEl = el.querySelector('.replay');
    this.tilesEl = el.querySelector('.tiles');
    this.tabs = tabRects().map((r, i) => {
      const tab = document.createElement('div');
      tab.className = 'tab';
      tab.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
      tab.innerHTML = `<div class="face">${TAB_SVG[PAGES[i].name]}</div>`;
      el.querySelector('.tabs').appendChild(tab);
      return tab;
    });
    this.showPage(this.game.state.page);
    this.buildTiles(this.game.state.tiles);

    this.offDown = ctx.pointers.on('down', (p) => {
      if (this.game.state.mode === 'who' && Math.hypot(p.x - SPEAKER.x, p.y - SPEAKER.y) <= SPEAKER.r + 14) {
        this.replayEl.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 360 });
        this.playSound(this.game.state.who.answer, `who.${this.game.state.who.answer}`, 250);
        return;
      }
      this.handle(this.game.tap(p.x, p.y));
    });
  },

  unmount() {
    this.alive = false;
    this.offDown?.();
    this.timers.forEach(clearTimeout);
    clearTimeout(this.voiceTimer);
    this.root.replaceChildren();
    this.tiles = [];
  },

  later(fn, ms) { this.timers.push(setTimeout(fn, ms / (this.ctx.opts.speed || 1))); },

  /** The stand-in noise for an item, used only when its spoken sound word is missing. */
  standIn(id) {
    const { sfx } = this.ctx;
    for (const [delay, name, arg] of SOUNDS[id] || [[0, 'boing']]) {
      if (delay) this.later(() => sfx[name](arg), delay);
      else sfx[name](arg);
    }
  },

  /** The one place sounds are made: the voice says the sound word ("Moo! Moo!"), then `line` if given. */
  playSound(id, line, gap = 150) {
    clearTimeout(this.voiceTimer);
    const turn = this.turn = (this.turn || 0) + 1;
    this.ctx.voice.say(`sound.${id}`).then((secs) => {
      if (turn !== this.turn) return;                    // a newer touch took over
      if (!secs) this.standIn(id);
      if (line) this.sayLater(line, secs ? secs * 1000 + gap : 260);
    });
  },

  /** Speak a moment after the sound. A newer line always replaces a waiting one. */
  sayLater(line, ms = 260) {
    clearTimeout(this.voiceTimer);
    this.voiceTimer = setTimeout(() => this.ctx.voice.say(line), ms / (this.ctx.opts.speed || 1));
  },

  showPage(page) {
    const name = PAGES[page].name;
    this.el.className = `sounds page-${name}`;
    this.tabs.forEach((t, i) => t.classList.toggle('on', i === page));
    this.ctx.voice.preload(PAGES[page].items.flatMap((id) => [`sound.${id}`, `name.${id}`, `says.${id}`]));
  },

  buildTiles(ids) {
    const rects = tileRects(ids.length);
    this.tilesEl.replaceChildren();
    this.tiles = ids.map((id, i) => {
      const r = rects[i];
      const el = document.createElement('div');
      el.className = 'tile';
      el.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`;
      el.innerHTML = `<div class="plate" style="background:${PLATES[PAGES[this.game.state.page].items.indexOf(id) % PLATES.length]}"></div><div class="pose"></div><div class="zz">${ZZ_SVG}</div>`;
      const img = this.ctx.art.img(id, IMG);
      el.querySelector('.pose').appendChild(img);
      this.tilesEl.appendChild(el);
      el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }],
        { duration: 320, delay: i * 50, fill: 'backwards', easing: 'ease-out' });
      return { id, el, img, cx: r.x + r.w / 2, cy: r.y + r.h / 2 };
    });
  },

  /** The tile jumps forward and the picture does its next dance move. */
  dance(tile, moveName) {
    if (!tile) return;
    const list = DANCE[tile.id] || ['hop', 'tilt'];
    const n = this.danceStep[tile.id] = (this.danceStep[tile.id] ?? -1) + 1;
    const move = MOVES[moveName || list[n % list.length]];
    tile.imgAnim?.cancel();
    tile.imgAnim = tile.img.animate(move.t.map((transform) => ({ transform })), { duration: move.ms, easing: 'ease-in-out' });
    tile.el.style.zIndex = 3;
    tile.tileAnim?.cancel();
    tile.tileAnim = tile.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)', offset: 0.25 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
    tile.tileAnim.onfinish = () => { tile.el.style.zIndex = ''; };
  },

  handle(events) {
    const { ctx } = this;
    for (const e of events) {
      const tile = e.slot != null ? this.tiles[e.slot] : null;
      if (e.type === 'touch' || e.type === 'wrong') {
        this.dance(tile);
        this.playSound(e.id, e.line);
        if (tile) ctx.particles.burst(tile.cx, tile.cy, { kind: 'sparkle', count: 6, colors: ['#fff', '#ffe9a8'], speed: 260, size: 20 });
        if (e.hint) this.tiles.find((t) => t.id === e.answer)?.el.classList.add('hint');
      } else if (e.type === 'page') {
        const tab = this.tabs[e.page];
        tab.firstChild.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18) rotate(-4deg)' }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
        ctx.sfx.boing();
        this.sayLater(`sounds.${e.name}`, 0);
        if (!e.same) { this.showPage(e.page); this.buildTiles(e.tiles); }
      } else if (e.type === 'sleep') {
        this.el.classList.add('night');
        this.tiles.forEach((t) => t.el.classList.add('asleep'));
        ctx.sfx.chime(4);
        this.later(() => ctx.sfx.chime(2), 300);
        this.later(() => ctx.sfx.chime(0), 600);
        this.sayLater('sounds.sleep', 500);
      } else if (e.type === 'wake') {
        tile?.el.classList.remove('asleep');
        this.dance(tile, 'stretch');
        this.playSound(e.id, e.line);
        if (tile) ctx.particles.burst(tile.cx, tile.cy, { kind: 'sparkle', count: 12, colors: ['#fff', '#ffd23f'], speed: 320, size: 24 });
      } else if (e.type === 'allAwake') {
        this.el.classList.remove('night');
        // Let the last one say its name first, then everybody cheers.
        this.later(() => {
          if (this.game.state.mode !== 'play') return;
          ctx.sfx.fanfare();
          ctx.particles.shower(PARTY);
          this.tiles.forEach((t, i) => { t.el.classList.remove('asleep'); this.later(() => this.dance(t, 'hop'), i * 70); });
          this.sayLater('sounds.morning', 0);
        }, 1300);
      } else if (e.type === 'ask') {
        if (!e.again) { this.buildTiles(e.tiles); ctx.sfx.whoosh(); }
        this.el.classList.add('quiz');
        this.later(() => this.playSound(e.answer, e.line, 250), e.again ? 0 : 350);
        if (e.hint) this.tiles.find((t) => t.id === e.answer)?.el.classList.add('hint');
      } else if (e.type === 'right') {
        tile?.el.classList.remove('hint');
        this.dance(tile, 'hop2');
        ctx.sfx.fanfare();
        ctx.particles.shower(PARTY);
        if (tile) ctx.particles.burst(tile.cx, tile.cy, { kind: 'confetti', count: 40, colors: PARTY, speed: 560, size: 14 });
        clearTimeout(this.voiceTimer);
        this.turn = (this.turn || 0) + 1;
        ctx.voice.sayAll([`sound.${e.id}`, e.line, ctx.rng.pick(PRAISE)], 180);
      } else if (e.type === 'resume') {
        this.el.classList.remove('quiz', 'night');
        this.buildTiles(e.tiles);
      } else if (e.type === 'nudge') {
        const t = this.tiles[e.slot];
        if (t) {
          t.el.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(0deg)' }], { duration: 600 });
          ctx.sfx.tick();
        }
      } else if (e.type === 'miss') {
        ctx.sfx.tick();
        ctx.particles.burst(e.x, e.y, { kind: 'sparkle', count: 5, colors: ['#fff', '#ffe9a8'], speed: 160, size: 16 });
      }
    }
  },

  update(dt) {
    this.handle(this.game.update(dt));
  },

  debugInfo() {
    const s = this.game.state;
    const extra = s.mode === 'who' ? ` answer ${s.who.answer} wrong ${s.who.wrong}` : s.mode === 'sleepy' ? ` asleep ${s.asleep.length}` : '';
    return `sounds: ${PAGES[s.page].name} ${LEVELS[s.level].name}\nmode ${s.mode}${extra}\ntouches ${s.touches}${s.pending ? ` next ${s.pending.what} in ${s.pending.in.toFixed(1)}` : ''}`;
  },
};
