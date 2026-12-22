// Boot: stage, touch lockdown, shared services, start screen, game loop.
import { initStage } from './core/stage.js';
import { createPointers } from './core/pointers.js';
import { createParticles } from './core/particles.js';
import { createAudio } from './core/audio.js';
import { createSfx } from './core/sfx.js';
import { createVoice } from './core/voice.js';
import { createArt } from './core/art.js';
import { makeRng } from './core/rng.js';
import { loadSettings } from './core/settings.js';
import { createHub } from './hub/hub.js';
import { createParentGate, openParentScreen, levelLabel, gameTitle, optLabel } from './core/parent.js';
import { initOffline } from './core/offline.js';
import pop from './games/pop/index.js';
import sounds from './games/sounds/index.js';
import peekaboo from './games/peekaboo/index.js';
import paint from './games/paint/index.js';
import puzzles from './games/puzzles/index.js';
import wheels from './games/wheels/index.js';
import band from './games/band/index.js';
import feed from './games/feed/index.js';
import where from './games/where/index.js';
import sort from './games/sort/index.js';
import babies from './games/babies/index.js';
import dress from './games/dress/index.js';
import numbers from './games/numbers/index.js';

const GAME_LIST = [pop, sounds, peekaboo, feed, paint, band, wheels, puzzles, where, sort, babies, dress, numbers];              // menu order; fixed so the child learns it
const GAMES = { hub: createHub(GAME_LIST), ...Object.fromEntries(GAME_LIST.map((g) => [g.id, g])) };
const q = new URLSearchParams(location.search);
const num = (k) => (q.has(k) ? Number(q.get(k)) : undefined);
let started = false;   // false while Momo's start screen is showing
const offline = initOffline({ force: q.get('sw') === '1', canRestart: () => !started });
const opts = { debug: q.get('debug') === '1', seed: num('seed'), level: num('level'), speed: num('speed') || 1, game: q.get('game') };

const $ = (id) => document.getElementById(id);
const stageEl = $('stage'), gameEl = $('game'), uiEl = $('ui'), debugEl = $('debug');
if (opts.debug) document.documentElement.classList.add('debug-on');

// --- Browser lockdown: no zoom, scroll, selection or system menus ---
for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'dragstart', 'selectstart', 'dblclick']) {
  document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
}
// (the grown-ups' screen is the one place that scrolls)
document.addEventListener('touchmove', (e) => { if (!e.target.closest?.('.parent')) e.preventDefault(); }, { passive: false });
document.addEventListener('touchstart', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

// --- Shared services ---
const settings = loadSettings();
if (q.get('lang')) settings.lang = q.get('lang');
initStage(stageEl);
const audio = createAudio();
const ctx = {
  opts, settings, audio,
  rng: makeRng(opts.seed),
  pointers: createPointers(stageEl, { debug: opts.debug, debugLayer: debugEl }),
  particles: createParticles($('fx')),
  sfx: createSfx(audio),
  voice: createVoice(audio, settings),
  art: createArt(),
};

// Sound is blocked until a touch. Try on every kind of touch event, since
// iPadOS only accepts some of them as a "user gesture".
for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(type, () => { audio.unlock(); audio.setCap(settings.volume); }, { capture: true });
}

// --- Game switching ---
let current = null, switching = false;
async function startGame(id) {
  if (switching) return;
  switching = true;
  current?.unmount();
  current = null;
  gameEl.replaceChildren();
  ctx.particles.clear();
  const game = GAMES[id] || GAMES.hub;
  await game.mount(gameEl, ctx);
  current = game;
  homeEl.classList.toggle('on', game.id !== 'hub');
  optEl.classList.toggle('on', hasOptions(game));
  gearEl.classList.toggle('on', game.id === 'hub'); gearHold = null; setGearRing(0);
  Object.assign(OPT, game.optionsAt || OPT_HOME);
  optEl.style.left = OPT.x + 'px'; optEl.style.top = OPT.y + 'px';
  fsShow(game.id === 'hub');
  switching = false;
}
ctx.go = startGame;

// --- Home button: hold for half a second to go back to the menu ---
const HOME = { x: 30, y: 30, size: 110, pad: 15, holdMs: 500 };
const homeEl = document.createElement('div');
homeEl.className = 'home';
homeEl.innerHTML = `<svg viewBox="0 0 110 110"><circle cx="55" cy="55" r="50" fill="#fff" stroke="#3b2a20" stroke-width="6"/>
  <path d="M26 56 L55 28 L84 56" fill="none" stroke="#3b2a20" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M34 54 L34 82 L76 82 L76 54 L55 34 Z" fill="#ff9838" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/>
  <rect x="48" y="62" width="14" height="20" rx="3" fill="#7a4a22" stroke="#3b2a20" stroke-width="4"/>
  <circle class="ring" cx="55" cy="55" r="52"/></svg>`;
uiEl.appendChild(homeEl);
const ring = homeEl.querySelector('.ring');
let homeHold = null;
const setRing = (k) => { ring.style.strokeDashoffset = 327 * (1 - k); };
ctx.pointers.setGuard((p) => {
  const on = homeEl.classList.contains('on');
  const inside = p.x >= HOME.x - HOME.pad && p.x <= HOME.x + HOME.size + HOME.pad && p.y >= HOME.y - HOME.pad && p.y <= HOME.y + HOME.size + HOME.pad;
  if (on && inside) return 'home';
  const o = optEl.classList.contains('on') && p.x >= OPT.x - OPT.pad && p.x <= OPT.x + OPT.size + OPT.pad && p.y >= OPT.y - OPT.pad && p.y <= OPT.y + OPT.size + OPT.pad;
  if (o) return 'opts';
  const g = gearEl.classList.contains('on') && Math.hypot(p.x - (GEAR.x + GEAR.size / 2), p.y - (GEAR.y + GEAR.size / 2)) <= GEAR.size / 2 + GEAR.pad;
  return g ? 'gear' : null;
});

// --- Grown-ups button (top right of the menu): hold it for three seconds. A short touch does nothing.
const GEAR = { x: 1180 - 16 - 72, y: 14, size: 72, pad: 10, holdMs: 3000 };
const gearEl = document.createElement('div');
gearEl.className = 'gear';
gearEl.innerHTML = `<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#fff" stroke="#3b2a20" stroke-width="5"/>
  <g fill="#8a7a6e" stroke="#3b2a20" stroke-width="3" stroke-linejoin="round">
  <path d="M36 14h8l2 7 5 2 6-4 6 6-4 6 2 5 7 2v8l-7 2-2 5 4 6-6 6-6-4-5 2-2 7h-8l-2-7-5-2-6 4-6-6 4-6-2-5-7-2v-8l7-2 2-5-4-6 6-6 6 4 5-2z"/>
  <circle cx="40" cy="40" r="9" fill="#fff"/></g><circle class="ring" cx="40" cy="40" r="38"/></svg>`;
uiEl.appendChild(gearEl);
const gearRing = gearEl.querySelector('.ring');
let gearHold = null;
const setGearRing = (k) => { gearRing.style.strokeDashoffset = 239 * (1 - k); };
ctx.pointers.on('uidown', (p) => { if (p.ui === 'gear' && !gearHold) gearHold = { id: p.id, at: performance.now() }; });
ctx.pointers.on('uiup', (p) => {
  if (!gearHold || gearHold.id !== p.id) return;
  gearHold = null; setGearRing(0);
  gearEl.classList.remove('wobble'); void gearEl.offsetWidth; gearEl.classList.add('wobble');
});
ctx.pointers.on('uicancel', (p) => {
  if (gearHold && gearHold.id === p.id) { gearHold = null; setGearRing(0); }
  if (optDown === p.id) optDown = null;
  if (homeHold && homeHold.id === p.id) { homeHold = null; setRing(0); }
});
function updateGear(now) {
  if (!gearHold) return;
  const k = (now - gearHold.at) / GEAR.holdMs;
  setGearRing(Math.min(1, k));
  if (k >= 1) { gearHold = null; setGearRing(0); ctx.sfx.tick(); openParent(); }
}

// --- Options button (top right, in every game with levels): opens a sheet of level cards.
// It is the same setting as "Difficulty" on the grown-ups' screen, only easier to find.
const OPT_HOME = { x: 1180 - 16 - 72, y: 14 };       // a game may move it with `optionsAt: { x, y }`
const OPT = { ...OPT_HOME, size: 72, pad: 8 };
const hasOptions = (game) => !!game.levels && !game.ownChooser && game.id !== 'hub';
const optEl = document.createElement('div');
optEl.className = 'opt';
optEl.innerHTML = `<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="36" fill="#fff" stroke="#3b2a20" stroke-width="5"/>
  <rect x="21" y="21" width="16" height="16" rx="4" fill="#ef5350"/><rect x="43" y="21" width="16" height="16" rx="4" fill="#ffd23f"/>
  <rect x="21" y="43" width="16" height="16" rx="4" fill="#5cc46a"/><rect x="43" y="43" width="16" height="16" rx="4" fill="#4a9df0"/></svg>`;
uiEl.appendChild(optEl);
let optDown = null, optOpen = false;
ctx.pointers.on('uidown', (p) => { if (p.ui === 'opts') optDown = p.id; });
ctx.pointers.on('uiup', (p) => { if (optDown === p.id) { optDown = null; if (p.ui === 'opts') openOptions(); } });
function openOptions() {
  const game = current;
  if (optOpen || parentOpen || !game || !hasOptions(game)) return;
  optOpen = true;
  paused = true;
  ctx.sfx.tick();
  const lang = settings.lang === 'he' ? 'he' : 'en';
  const now = Number.isInteger(settings.difficulty[game.id]) ? settings.difficulty[game.id] : 'auto';
  const n = game.levels.length;
  const el = document.createElement('div');
  el.className = 'lv';
  el.dir = lang === 'he' ? 'rtl' : 'ltr';
  const steps = (k) => `<span class="lv-steps">${game.levels.map((_, i) => `<i class="${i <= k ? 'on' : ''}" style="height:${18 + (i + 1) * (46 / n)}px"></i>`).join('')}</span>`;
  const auto = `<span class="lv-auto"><svg viewBox="0 0 80 80" fill="none" stroke="#3b2a20" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M62 40 A22 22 0 1 1 52 21"/><path d="M50 8 L54 22 L40 26"/></svg></span>`;
  el.innerHTML = `<div class="lv-box"><div class="lv-head"><span class="pic" style="background:${game.card.color}">${game.card.html}</span><span class="lv-title"></span></div><div class="lv-cards"></div></div>`;
  el.querySelector('.lv-title').textContent = gameTitle(game, lang);
  const cards = el.querySelector('.lv-cards');
  const close = (restart) => {
    el.remove();
    optOpen = false; paused = false; last = performance.now();
    if (restart) startGame(game.id);
  };
  const autoName = lang === 'he' ? 'אוטומטי: עולה ברמה לבד' : 'Auto: gets harder by itself';
  for (const [value, name, pic] of [['auto', autoName, auto], ...game.levels.map((name, i) => [i, levelLabel(name, lang), steps(i)])]) {
    const b = document.createElement('button');
    b.className = 'lv-card' + (value === now ? ' on' : '');
    b.dataset.level = value;
    b.innerHTML = pic + '<span class="lv-name"></span>';
    b.querySelector('.lv-name').textContent = lang === 'he' ? name : name.charAt(0).toUpperCase() + name.slice(1);
    b.onclick = (e) => { e.stopPropagation(); settings.difficulty[game.id] = value; settings.save(); close(true); };
    cards.appendChild(b);
  }
  for (const o of game.options || []) {                             // the game's other choices, e.g. "Count up to"
    const row = document.createElement('div');
    row.className = 'lv-opt';
    row.innerHTML = '<span class="lv-opt-name"></span>';
    row.querySelector('span').textContent = optLabel(o.label, lang);
    const cur = settings.gameOpts[game.id]?.[o.key] ?? o.def;
    for (const v of o.values) {
      const b = document.createElement('button');
      b.className = 'lv-pill' + (v === cur ? ' on' : '');
      b.dataset.opt = `${o.key}.${v}`;
      b.textContent = v;
      b.onclick = (e) => { e.stopPropagation(); (settings.gameOpts[game.id] ||= {})[o.key] = v; settings.save(); close(true); };
      row.appendChild(b);
    }
    el.querySelector('.lv-box').appendChild(row);
  }
  el.onclick = (e) => { if (e.target === el) close(false); };       // a touch outside the box closes it
  uiEl.appendChild(el);
}
ctx.pointers.on('uidown', (p) => { if (p.ui === 'home' && !homeHold) homeHold = { id: p.id, at: performance.now() }; });
ctx.pointers.on('uiup', (p) => {
  if (!homeHold || homeHold.id !== p.id) return;
  homeHold = null;
  setRing(0);
  // Let go too early: wobble, and explain the first few times.
  homeEl.classList.remove('wobble'); void homeEl.offsetWidth; homeEl.classList.add('wobble');
  ctx.sfx.tick();
  if (settings.holdHints < 3) { settings.holdHints++; settings.save(); ctx.voice.say('ui.hold'); }
});
function updateHome(now) {
  if (!homeHold) return;
  const k = (now - homeHold.at) / HOME.holdMs;
  setRing(Math.min(1, k));
  if (k >= 1) { homeHold = null; setRing(0); ctx.sfx.whoosh(); startGame('hub'); }
}

// --- Grown-ups' screen ---
let parentOpen = false;
function openParent() {
  if (parentOpen) return;
  parentOpen = true;
  paused = true;
  openParentScreen(uiEl, {
    settings, games: GAME_LIST, offline, voice: ctx.voice,
    onChange: (key) => { if (key === 'volume') audio.setCap(settings.volume); },
    onClose: () => {
      parentOpen = false;
      paused = false;
      last = performance.now();
      startGame(current?.id === 'hub' || !current ? 'hub' : current.id);   // apply the new settings
    },
  });
}
const gate = createParentGate(ctx.pointers, uiEl, openParent);
// With a keyboard attached, Shift+P opens the same screen (no debug mode needed).
window.addEventListener('keydown', (e) => {
  if (e.shiftKey && e.code === 'KeyP' && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); openParent(); }
});

// --- Full screen button: top middle of the window, on the start screen and the menu only ---
// Only where the browser can do it (Android and Fire tablets, desktop). An installed iPad app is already full screen.
const fsRoot = document.documentElement;
const fsEnter = fsRoot.requestFullscreen || fsRoot.webkitRequestFullscreen;
const fsExit = document.exitFullscreen || document.webkitExitFullscreen;
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const fsEl = document.createElement('button');
fsEl.className = 'fs-btn'; fsEl.setAttribute('aria-label', 'Full screen');
const fsDraw = () => {
  fsEl.innerHTML = isFull()
    ? '<svg viewBox="0 0 48 48"><path d="M19 8v11H8M29 8v11h11M19 40V29H8M29 40V29h11" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    : '<svg viewBox="0 0 48 48"><path d="M8 18V8h10M40 18V8H30M8 30v10h10M40 30v10H30" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
};
const fsShow = (on) => { fsEl.style.display = on ? '' : 'none'; };
if (fsEnter && fsExit && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches && !matchMedia('(display-mode: fullscreen)').matches) {
  fsDraw();
  document.body.appendChild(fsEl);
  for (const type of ['pointerdown', 'pointerup', 'touchstart']) fsEl.addEventListener(type, (e) => e.stopPropagation());
  fsEl.addEventListener('click', (e) => {
    e.stopPropagation();
    try { Promise.resolve(isFull() ? fsExit.call(document) : fsEnter.call(fsRoot, { navigationUI: 'hide' })).catch(() => {}); } catch {}
  });
  document.addEventListener('fullscreenchange', fsDraw);
  document.addEventListener('webkitfullscreenchange', fsDraw);
}

// --- Start screen: wake up Momo. This first touch also unlocks sound. ---
function showStart() {
  const el = document.createElement('div');
  el.className = 'start';
  el.innerHTML = '<div class="ring"></div>';
  el.appendChild(ctx.art.img('momo'));
  gameEl.appendChild(el);
  const off = ctx.pointers.on('down', (p) => {
    off();
    started = true;
    audio.unlock();
    ctx.sfx.boing();
    ctx.particles.burst(p.x, p.y, { kind: 'sparkle', count: 20, colors: ['#fff', '#ffd23f', '#ff7fb0'], speed: 420, size: 30 });
    el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 350, fill: 'forwards' })
      .onfinish = () => { el.remove(); startGame(opts.game || 'hub'); };
  });
}

// --- One loop for the whole app ---
let last = performance.now(), paused = false, fps = 60;
function frame(now) {
  const raw = (now - last) / 1000;
  last = now;
  if (!paused) {
    const dt = Math.min(0.05, raw) * opts.speed;
    ctx.pointers.update(now);
    updateHome(now);
    updateGear(now);
    gate.update(now);
    current?.update?.(dt);
    ctx.particles.update(dt);
    if (opts.debug) {
      fps += (1 / Math.max(raw, 0.001) - fps) * 0.05;
      hud.textContent = `${fps.toFixed(0)} fps  particles ${ctx.particles.count()}\nfingers ${ctx.pointers.active.size} (live ${ctx.pointers.live().length})\nsounds ${audio.liveCount()}  lang ${settings.lang}\n${current?.debugInfo?.() ?? ''}`;
    }
  }
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  paused = document.hidden || parentOpen || optOpen;
  if (document.hidden) audio.suspend(); else { last = performance.now(); audio.resume(); }
});

let hud = null;
if (opts.debug) {
  debugEl.innerHTML = '<div class="margin"></div><div class="hud"></div>';
  hud = debugEl.querySelector('.hud');
  window.addEventListener('keydown', (e) => {
    if (e.key === 'l' || e.key === 'L') settings.lang = settings.lang === 'en' ? 'he' : 'en';
    if (e.key === 'p') openParent();
    if (e.key === 'h' || e.key === 'H') startGame('hub');
    const n = Number(e.key);
    if (n >= 1 && n <= GAME_LIST.length) startGame(GAME_LIST[n - 1].id);
  });
  window.__tgh = { ctx, get current() { return current; }, startGame, openParent, openOptions };
}

showStart();
requestAnimationFrame(frame);
