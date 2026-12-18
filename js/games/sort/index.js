// Sorting: things arrive one at a time and the child drops each where it belongs.
// Colours first (matching, not naming), then big and small, then animals and vehicles, then farm and sea.
import { makePickPlaceGame, PRAISE } from '../../core/pickplace-game.js';
import { CATALOG } from '../../data/catalog.js';

export const COLORS = {
  red: '#ef5350', blue: '#4a9df0', yellow: '#ffd23f', green: '#5cc46a', orange: '#ff9838', pink: '#ff8fc0',
};
const COLOR_IDS = Object.keys(COLORS);
const ANIMALS = Object.keys(CATALOG).filter((id) => CATALOG[id].kind === 'animal');
const VEHICLES = Object.keys(CATALOG).filter((id) => CATALOG[id].kind === 'vehicle');
const SEA = Object.keys(CATALOG).filter((id) => CATALOG[id].group === 'sea');
const FARM = ANIMALS.filter((id) => CATALOG[id].group === 'farm');
// Big and small use animals whose Hebrew name is masculine, so "גדול" and "קטן" are always right.
const SIZE_ANIMALS = ['dog', 'cat', 'pig', 'horse', 'lion', 'elephant', 'monkey', 'duck'];

export const LEVELS = ['2 colours', '3 colours', 'big and small', 'animals and cars', 'farm and sea'];
const START = { x: 590, y: 665 };            // where each new thing appears

const spots = (x, y, n, gap) => Array.from({ length: n }, (_, i) => ({ x: x + (i - (n - 1) / 2) * gap, y }));

function colourRound(n, rng) {
  const cols = rng.shuffle(COLOR_IDS).slice(0, n);
  const xs = n === 2 ? [340, 840] : [250, 590, 930];
  const w = n === 2 ? 330 : 280;
  const per = n === 2 ? 2 : 2;
  const balls = rng.shuffle(cols.flatMap((c) => Array.from({ length: per }, () => c)));
  return {
    mode: 'place', oneAtATime: true, kind: 'colour', line: 'sort.colors',
    targets: cols.map((c, i) => ({ key: c, kind: 'bucket', color: c, x: xs[i], y: 330, w, h: 280, spots: spots(xs[i], 285, per, 110) })),
    items: balls.map((c, i) => ({ key: `${c}${i}`, kind: 'ball', color: c, say: `color.${c}`, goal: c, x: START.x, y: START.y, w: 140, h: 140 })),
  };
}

function sizeRound(rng) {
  const who = rng.pick(SIZE_ANIMALS);
  const flip = rng.chance(0.5);
  const big = { key: 'big', kind: 'house', size: 'big', x: flip ? 800 : 380, y: 330, w: 400, h: 330, spots: spots(flip ? 800 : 380, 395, 2, 150) };
  const small = { key: 'small', kind: 'house', size: 'small', x: flip ? 330 : 850, y: 395, w: 250, h: 200, spots: spots(flip ? 330 : 850, 435, 2, 90) };
  const order = rng.shuffle(['big', 'small', 'big', 'small']);
  return {
    mode: 'place', oneAtATime: true, kind: 'size', line: 'sort.sizes',
    targets: [big, small],
    items: order.map((sz, i) => ({
      key: `${sz}${i}`, kind: 'pic', art: who, size: sz, say: `size.${sz}`, goal: sz,
      x: START.x, y: START.y, w: sz === 'big' ? 230 : 115, h: sz === 'big' ? 230 : 115,
    })),
  };
}

function kindRound(rng, a, b, line) {
  const flip = rng.chance(0.5);
  const xa = flip ? 830 : 350, xb = flip ? 350 : 830;
  const picks = rng.shuffle([...rng.shuffle(a.ids).slice(0, 2).map((id) => [id, a.key]), ...rng.shuffle(b.ids).slice(0, 2).map((id) => [id, b.key])]);
  return {
    mode: 'place', oneAtATime: true, kind: 'kind', line,
    targets: [
      { key: a.key, kind: 'place', place: a.key, x: xa, y: 330, w: 400, h: 320, spots: spots(xa, 400, 2, 160) },
      { key: b.key, kind: 'place', place: b.key, x: xb, y: 330, w: 400, h: 320, spots: spots(xb, 400, 2, 160) },
    ],
    items: picks.map(([id, goal]) => ({ key: id, kind: 'pic', art: id, say: `name.${id}`, goal, x: START.x, y: START.y, w: 170, h: 170 })),
  };
}

export function makeRound(level, rng) {
  if (level <= 0) return colourRound(2, rng);
  if (level === 1) return colourRound(3, rng);
  if (level === 2) return sizeRound(rng);
  if (level === 3 || !SEA.length) return kindRound(rng, { key: 'barn', ids: ANIMALS }, { key: 'garage', ids: VEHICLES }, 'sort.kinds');
  return kindRound(rng, { key: 'farm', ids: FARM }, { key: 'sea', ids: SEA }, 'sort.homes');
}

const INK = '#3b2a20';
const bucket = (c) => `<svg viewBox="0 0 280 280"><path d="M40 96 Q140 20 240 96" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>
  <path d="M34 110 H246 L222 256 Q140 272 58 256 Z" fill="${c}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
  <ellipse cx="140" cy="110" rx="106" ry="24" fill="rgba(0,0,0,.28)" stroke="${INK}" stroke-width="8"/>
  <path d="M70 150 L82 236" stroke="rgba(255,255,255,.5)" stroke-width="12" stroke-linecap="round"/></svg>`;
const house = (big) => `<svg viewBox="0 0 400 330" preserveAspectRatio="none"><path d="M24 150 L200 22 L376 150" fill="#e8674f" stroke="${INK}" stroke-width="${big ? 8 : 13}" stroke-linejoin="round"/>
  <rect x="52" y="146" width="296" height="168" rx="12" fill="#ffe2b8" stroke="${INK}" stroke-width="${big ? 8 : 13}"/>
  <path d="M96 314 V214 Q96 176 200 176 Q304 176 304 214 V314 Z" fill="#7a4a22" opacity=".85"/></svg>`;
const PLACES = {
  barn: `<svg viewBox="0 0 400 320"><path d="M40 150 L110 60 L290 60 L360 150 V304 H40 Z" fill="#d9483b" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
    <path d="M40 150 L110 60 L290 60 L360 150" fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>
    <rect x="96" y="176" width="208" height="128" rx="8" fill="#5b2f1f" opacity=".9"/><circle cx="200" cy="112" r="24" fill="#ffe9a8" stroke="${INK}" stroke-width="6"/></svg>`,
  garage: `<svg viewBox="0 0 400 320"><rect x="36" y="70" width="328" height="234" rx="14" fill="#8fb4d9" stroke="${INK}" stroke-width="8"/>
    <rect x="36" y="70" width="328" height="60" rx="14" fill="#5f86b3" stroke="${INK}" stroke-width="8"/>
    <rect x="82" y="162" width="236" height="142" rx="8" fill="#39424f" opacity=".9"/>
    <g stroke="#ffd23f" stroke-width="9" stroke-linecap="round"><path d="M120 100 h30 M185 100 h30 M250 100 h30"/></g></svg>`,
  farm: `<svg viewBox="0 0 400 320"><rect x="20" y="170" width="360" height="136" rx="30" fill="#9bd47f" stroke="${INK}" stroke-width="8"/>
    <path d="M250 150 L290 100 L340 100 L380 150 V230 H250 Z" fill="#d9483b" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <g stroke="#a26a35" stroke-width="10" stroke-linecap="round"><path d="M40 190 v60 M100 190 v60 M160 190 v60 M24 212 h160"/></g>
    <circle cx="70" cy="70" r="34" fill="#ffd23f" stroke="${INK}" stroke-width="7"/></svg>`,
  sea: `<svg viewBox="0 0 400 320"><rect x="20" y="90" width="360" height="216" rx="30" fill="#57b6e6" stroke="${INK}" stroke-width="8"/>
    <g fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"><path d="M50 130 q25 -22 50 0 t50 0 t50 0 t50 0 t50 0"/><path d="M70 180 q20 -16 40 0 t40 0"/><path d="M230 210 q20 -16 40 0 t40 0"/></g>
    <path d="M60 300 q10 -50 26 -8 q10 -60 26 0" fill="#3f9a5a" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></svg>`,
};

export default makePickPlaceGame({
  id: 'sort',
  title: 'Sorting',
  nameLine: 'hub.sort',
  levels: LEVELS,
  card: {
    color: '#ffe0a3',
    html: `<svg viewBox="0 0 200 200">
      <g class="bob"><circle cx="52" cy="48" r="26" fill="#ef5350" stroke="${INK}" stroke-width="6"/><circle cx="43" cy="39" r="7" fill="rgba(255,255,255,.6)"/></g>
      <g class="bob b2"><circle cx="150" cy="56" r="26" fill="#4a9df0" stroke="${INK}" stroke-width="6"/><circle cx="141" cy="47" r="7" fill="rgba(255,255,255,.6)"/></g>
      <path d="M22 112 H92 L84 184 Q57 192 30 184 Z" fill="#ef5350" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><ellipse cx="57" cy="112" rx="35" ry="9" fill="rgba(0,0,0,.28)" stroke="${INK}" stroke-width="6"/>
      <path d="M110 112 H180 L172 184 Q145 192 118 184 Z" fill="#4a9df0" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><ellipse cx="145" cy="112" rx="35" ry="9" fill="rgba(0,0,0,.28)" stroke="${INK}" stroke-width="6"/></svg>`,
  },
  makeRound,
  preload(ctx) {
    ctx.voice.preload([...PRAISE, 'sort.colors', 'sort.sizes', 'sort.kinds', 'sort.homes', ...COLOR_IDS.map((c) => `color.${c}`), 'size.big', 'size.small']);
    return ctx.art.preload([...ANIMALS, ...VEHICLES, ...SEA]);
  },
  scene: (round) => `<div class="so-bg so-${round.kind}"></div><div class="so-floor"></div><div class="so-mat"></div>`,
  drawTarget(t) {
    if (t.kind === 'bucket') return bucket(COLORS[t.color]);
    if (t.kind === 'house') return house(t.size === 'big');
    return PLACES[t.place];
  },
  drawItem(it, ctx) {
    if (it.kind === 'ball') {
      return `<svg viewBox="0 0 140 140"><circle cx="70" cy="70" r="60" fill="${COLORS[it.color]}" stroke="${INK}" stroke-width="8"/><ellipse cx="48" cy="46" rx="14" ry="20" fill="rgba(255,255,255,.6)" transform="rotate(30 48 46)"/></svg>`;
    }
    return `<img src="${ctx.art.src(it.art)}" draggable="false" alt="">`;
  },
  on(e, api) {
    const { ctx, game } = api;
    switch (e.type) {
      case 'round':
        ctx.voice.preload(e.round.items.map((i) => i.say));
        if (e.n % 3 === 0) api.later(() => api.sayAll([e.round.line]), 450);     // the instruction now and then, not every round
        break;
      case 'place': api.sayAll([e.item.say]); break;
      case 'wrong': api.sayAll([e.item.say]); break;       // naming what she is holding is the correction
      case 'done':
        api.later(() => { if (game.game.state.phase === 'party') api.say(ctx.rng.pick(PRAISE)); }, 1500);
        break;
    }
  },
});
