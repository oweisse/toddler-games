// Animal Band. Every touch plays an instrument, all in one key, and the bear dances to the energy.
import { createBand, targetAt, barAt, BARS, SPOTS, LEVELS } from './logic.js';
import { createBandSynth } from './synth.js';
import {
  BEAR_SVG, drumSvg, CYMBAL_SVG, TRIANGLE_SVG, BASS_SVG, TRUMPET_SVG, SONG_SVG, STAR_SVG, CARD_SVG, BAR_COLORS,
} from './art.js';

const PRAISE = ['praise.1', 'praise.2', 'praise.3', 'praise.4', 'praise.5'];
const VOICE = { song: 'band.song', freeze: 'band.freeze', dance: 'band.dance' };

// The players: catalog animal, where it stands, whether it is turned to face the middle,
// and where its mouth is (percent of its picture) for the "shh" finger during a freeze.
const WHO = {
  monkey: { x: 60, y: 146, size: 172, flip: false, shh: [66, 48] },
  cat: { x: 852, y: 172, size: 150, flip: true, shh: [24, 49] },
  frog: { x: 814, y: 350, size: 150, flip: true, shh: [33, 58] },
  duck: { x: 1012, y: 350, size: 150, flip: true, shh: [14, 46] },
};
// The instruments: picture, box on the stage, and the point it squashes towards when played.
const THINGS = {
  drumLo: { svg: drumSvg('#ef5350', '#ffd23f'), ...SPOTS.drumLo, origin: '50% 100%' },
  drumHi: { svg: drumSvg('#4a9df0', '#fff6e3'), ...SPOTS.drumHi, origin: '50% 100%' },
  cymbal: { svg: CYMBAL_SVG, ...SPOTS.cymbal, origin: '50% 32%' },
  triangle: { svg: TRIANGLE_SVG, x: 772, y: 186, w: 92, h: 110, origin: '50% 0%' },
  bass: { svg: BASS_SVG, x: 762, y: 338, w: 84, h: 160, origin: '50% 100%' },
  trumpet: { svg: TRUMPET_SVG, x: 936, y: 382, w: 104, h: 60, origin: '100% 50%' },
};
const HIT_ANIM = {
  drumLo: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.1,.82)' }, { transform: 'scale(.97,1.05)' }, { transform: 'scale(1,1)' }],
  drumHi: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.1,.82)' }, { transform: 'scale(.97,1.05)' }, { transform: 'scale(1,1)' }],
  cymbal: [{ transform: 'rotate(0deg)' }, { transform: 'rotate(-12deg)' }, { transform: 'rotate(9deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(0deg)' }],
  triangle: [{ transform: 'rotate(0deg)' }, { transform: 'rotate(14deg)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0deg)' }],
  bass: [{ transform: 'scale(1,1) rotate(0deg)' }, { transform: 'scale(1.12,.9) rotate(-5deg)' }, { transform: 'scale(.95,1.06) rotate(4deg)' }, { transform: 'scale(1,1) rotate(0deg)' }],
  trumpet: [{ transform: 'scale(1) rotate(0deg)' }, { transform: 'scale(1.25) rotate(8deg)' }, { transform: 'scale(1) rotate(0deg)' }],
};
const HIT_MS = { cymbal: 520, triangle: 600, bass: 380, trumpet: 260 };

let nextSong = 0;   // tunes take turns, also across visits to the game

export default {
  id: 'band',
  optionsAt: { x: 956, y: 14 },      // the song button has the top right corner
  title: 'Animal Band',
  nameLine: 'hub.band',
  levels: LEVELS.map((l) => l.name),
  card: { color: '#c9b6f2', html: CARD_SVG },

  async mount(root, ctx) {
    this.ctx = ctx;
    this.root = root;
    this.timers = new Set();
    this.lastAudio = null;
    this.alive = true;
    const fixed = ctx.opts.level ?? (Number.isInteger(ctx.settings.difficulty.band) ? ctx.settings.difficulty.band : 0);
    this.game = createBand(ctx.rng, { level: Math.max(0, Math.min(LEVELS.length - 1, fixed)), songIndex: nextSong });
    this.synth = createBandSynth(ctx.audio);

    const el = document.createElement('div');
    el.className = 'band';
    el.dataset.pose = 'sway';
    el.innerHTML = `<div class="bd-bg"></div><div class="bd-curtain"></div><div class="bd-spot"></div>
      <div class="bd-lights"><i></i><i></i><i></i><i></i></div><div class="bd-floor"></div>`;
    this.el = el;

    this.who = {};
    for (const [id, w] of Object.entries(WHO)) {
      const box = document.createElement('div');
      box.className = `bd-who bd-who-${id}`;
      box.style.cssText = `left:${w.x}px;top:${w.y}px;width:${w.size}px;height:${w.size}px`;
      const img = ctx.art.img(id);
      if (w.flip) img.classList.add('bd-flip');
      const shh = document.createElement('i');
      shh.className = 'bd-shh';
      shh.style.cssText = `left:${w.shh[0]}%;top:${w.shh[1]}%`;
      box.append(img, shh);
      el.appendChild(box);
      this.who[id] = box;
    }
    this.things = {};
    for (const [id, t] of Object.entries(THINGS)) {
      const box = document.createElement('div');
      box.className = `bd-thing bd-thing-${id}`;
      box.style.cssText = `left:${t.x}px;top:${t.y}px;width:${t.w}px;height:${t.h}px;transform-origin:${t.origin}`;
      box.innerHTML = t.svg;
      el.appendChild(box);
      this.things[id] = box;
    }

    const d = SPOTS.dancer;
    this.dancer = document.createElement('div');
    this.dancer.className = 'bd-dancer';
    this.dancer.style.cssText = `left:${d.x}px;top:${d.y}px;width:${d.w}px;height:${d.h}px`;
    this.dancer.innerHTML = `<div class="bd-shadow"></div><div class="bd-hop">${BEAR_SVG}</div>`;
    el.appendChild(this.dancer);

    this.bars = BARS.map((b) => {
      const bar = document.createElement('div');
      bar.className = 'bd-bar';
      bar.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;background-color:${BAR_COLORS[b.i]}`;
      el.appendChild(bar);
      return bar;
    });
    this.star = document.createElement('div');
    this.star.className = 'bd-star';
    this.star.innerHTML = STAR_SVG;
    el.appendChild(this.star);

    const s = SPOTS.song;
    this.songBtn = document.createElement('div');
    this.songBtn.className = 'bd-song';
    this.songBtn.style.cssText = `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px`;
    this.songBtn.innerHTML = SONG_SVG;
    el.appendChild(this.songBtn);

    await ctx.art.preload(Object.keys(WHO));
    if (!this.alive) return;
    root.appendChild(el);
    ctx.voice.preload([...Object.values(VOICE), ...PRAISE]);

    this.offDown = ctx.pointers.on('down', (p) => this.onDown(p));
    this.offMove = ctx.pointers.on('move', (p) => this.onMove(p));
  },

  unmount() {
    this.alive = false;
    this.offDown?.(); this.offMove?.();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.synth?.dispose();
    this.synth = null;
    if (this.game) nextSong = this.game.state.songIndex;
    this.root.replaceChildren();
  },

  later(fn, ms) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
  },

  onDown(p) {
    const tg = targetAt(p.x, p.y);
    p.data.bar = tg?.kind === 'bar' ? tg.i : -1;
    this.handle(this.game.touch(tg), p);
  },

  /** Sliding a finger along the xylophone plays a run of notes. */
  onMove(p) {
    if (p.resting) return;
    const i = barAt(p.x, p.y, 0);
    if (i === p.data.bar) return;
    p.data.bar = i;
    if (i >= 0) this.handle(this.game.touch({ kind: 'bar', i }), p);
  },

  handle(events, p = null) {
    const { ctx } = this;
    for (const e of events) {
      if (e.type === 'sound') {
        this.synth.play(e.inst, e.midi, e.in, e.gain, e.dur);
        if (e.by === 'loop') continue;
        if (e.in > 0.02) this.later(() => this.show(e), e.in * 1000); else this.show(e);
        if (p && e.by === 'child') {
          const color = e.bar != null ? BAR_COLORS[e.bar] : '#ffd23f';
          ctx.particles.burst(p.x, p.y, { kind: 'sparkle', count: 5, colors: [color, '#fff'], speed: 240, size: 22 });
        }
      } else if (e.type === 'pose') this.el.dataset.pose = e.pose;
      else if (e.type === 'miss') {
        ctx.sfx.tick();
        if (p) ctx.particles.burst(p.x, p.y, { kind: 'sparkle', count: 5, colors: ['#fff', '#ffe9a8'], speed: 160, size: 16 });
      } else if (e.type === 'muted') {
        // Freeze: no sound at all, only a tiny shimmer so the screen is not dead.
        if (p) ctx.particles.burst(p.x, p.y, { kind: 'sparkle', count: 3, colors: ['#fff'], speed: 90, size: 14 });
      } else if (e.type === 'twirl') {
        ctx.sfx.chime(5);
        this.dancer.animate([{ transform: 'rotateY(0deg) translateY(0)' }, { transform: 'rotateY(180deg) translateY(-40px)' }, { transform: 'rotateY(360deg) translateY(0)' }],
          { duration: 520, easing: 'ease-in-out' });
        const d = SPOTS.dancer;
        ctx.particles.burst(d.x + d.w / 2, d.y + d.h / 2, { kind: 'sparkle', count: 12, colors: ['#fff', '#ffd23f', '#ff7fb0'], speed: 380, size: 26 });
      } else if (e.type === 'songStart') {
        this.el.classList.add('bd-songmode');
        this.pop(this.songBtn);
        ctx.sfx.chime(7);
        ctx.voice.say(VOICE.song);
        this.light(e.bar);
      } else if (e.type === 'lit') this.light(e.bar);
      else if (e.type === 'learned') {
        this.light(-1);
        this.later(() => ctx.sfx.chime(5), 180);
        for (const b of BARS) ctx.particles.burst(b.x + b.w / 2, b.y + 20, { kind: 'sparkle', count: 4, colors: [BAR_COLORS[b.i], '#fff'], speed: 260, size: 24 });
      } else if (e.type === 'songEnd') {
        this.el.classList.remove('bd-songmode');
        this.light(-1);
        if (e.done) {
          ctx.particles.shower(BAR_COLORS);
          ctx.voice.say(ctx.rng.pick(PRAISE));
        } else this.pop(this.songBtn);
      } else if (e.type === 'bounce') { this.pop(this.songBtn); ctx.sfx.tick(); }
      else if (e.type === 'freeze') {
        this.synth.setMuted(true);
        this.el.classList.add('bd-frozen');
        ctx.voice.say(VOICE.freeze);
      } else if (e.type === 'unfreeze') {
        this.synth.setMuted(false);
        this.el.classList.remove('bd-frozen');
        ctx.voice.say(VOICE.dance);
        ctx.sfx.fanfare();
        const d = SPOTS.dancer;
        ctx.particles.burst(d.x + d.w / 2, d.y + d.h / 2, { kind: 'confetti', count: 40, colors: BAR_COLORS, speed: 560, size: 14 });
      } else if (e.type === 'nudge') {
        this.synth.play('xylo', BARS[e.bar].midi, 0, 0.3);
        this.bars[e.bar].animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(-3deg)' }, { transform: 'rotate(0deg)' }],
          { duration: 700, easing: 'ease-in-out' });
      }
    }
  },

  /** The moving half of a sound: the bar dips, the instrument shakes, its animal bobs. */
  show(e) {
    if (!this.el?.isConnected) return;
    if (e.bar != null) {
      this.bars[e.bar].animate([
        { transform: 'translateY(0) scale(1,1)', filter: 'brightness(1.45)' },
        { transform: 'translateY(10px) scale(1.03,.96)', filter: 'brightness(1.25)', offset: 0.25 },
        { transform: 'translateY(0) scale(1,1)', filter: 'brightness(1)' },
      ], { duration: 260, easing: 'ease-out' });
      if (e.by === 'band') {
        const b = BARS[e.bar];
        this.ctx.particles.burst(b.x + b.w / 2, b.y + 30, { kind: 'sparkle', count: 3, colors: [BAR_COLORS[e.bar], '#fff'], speed: 200, size: 22 });
      }
    }
    if (e.spot && this.things[e.spot]) this.things[e.spot].animate(HIT_ANIM[e.spot], { duration: HIT_MS[e.spot] || 200, easing: 'ease-out' });
    if (e.who && this.who[e.who]) {
      this.who[e.who].animate([{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(-14px) scale(.96,1.07)' }, { transform: 'translateY(0) scale(1.05,.95)' }, { transform: 'translateY(0) scale(1,1)' }],
        { duration: 240, easing: 'ease-out' });
    }
  },

  /** Song mode: which bar is asking to be played (-1 for none). */
  light(i) {
    this.bars.forEach((b, k) => b.classList.toggle('bd-lit', k === i));
    this.star.classList.toggle('bd-on', i >= 0);
    if (i < 0) return;
    const b = BARS[i];
    this.star.style.transform = `translate(${b.x + b.w / 2 - 45}px, ${b.y + 62}px)`;
    this.pop(this.star.firstElementChild);
  },

  pop(el) {
    el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(.92)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  },

  update(dt) {
    // Music time comes from the audio clock when sound is on, so scheduled notes land on the beat.
    const { audio } = this.ctx;
    const a = audio.ready ? audio.ctx.currentTime : null;
    const step = a != null && this.lastAudio != null ? Math.min(0.1, Math.max(0, a - this.lastAudio)) : dt;
    this.lastAudio = a;
    this.handle(this.game.update(step));
  },

  debugInfo() {
    const s = this.game.state;
    return `band: ${LEVELS[s.level].name} ${s.mode} pose ${s.pose}\ntouches/s ${this.game.rate().toFixed(1)}  notes ${this.synth.liveCount()}\n${s.song ? `${s.song.id} ${s.step}/${s.song.child ?? s.song.notes.length} lit ${s.lit}` : `freeze in ${s.freezeIn.toFixed(0)}`}`;
  },
};
