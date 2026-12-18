// Where Is It? The voice asks for one of the pictures ("Where is the dog?") and the child touches it.
import { makePickPlaceGame, PRAISE } from '../../core/pickplace-game.js';
import { CATALOG } from '../../data/catalog.js';

const ANIMALS = Object.keys(CATALOG).filter((id) => CATALOG[id].kind === 'animal');
const VEHICLES = Object.keys(CATALOG).filter((id) => CATALOG[id].kind === 'vehicle');
const FOODS = Object.keys(CATALOG).filter((id) => CATALOG[id].kind === 'food');
const SEA = Object.keys(CATALOG).filter((id) => CATALOG[id].kind === 'sea');
const THINGS = Object.keys(CATALOG).filter((id) => CATALOG[id].kind === 'thing');
const FARM = ANIMALS.filter((id) => CATALOG[id].group === 'farm');
const ZOO = ANIMALS.filter((id) => CATALOG[id].group === 'zoo');
const GROUPS = [FARM, ZOO, VEHICLES, FOODS, SEA, THINGS];
const ALL = [...ANIMALS, ...VEHICLES, ...FOODS, ...SEA, ...THINGS];
// Items that have a "Who says moo?" line, for the listening level.
const BY_SOUND = ['cow', 'sheep', 'pig', 'horse', 'duck', 'rooster', 'lion', 'elephant', 'monkey', 'snake', 'frog', 'owl', 'train', 'firetruck', 'digger', 'airplane', 'car', 'tractor'];

const SPOTS = {
  2: { size: 330, at: [{ x: 350, y: 450 }, { x: 830, y: 450 }] },
  3: { size: 290, at: [{ x: 215, y: 470 }, { x: 590, y: 400 }, { x: 965, y: 470 }] },
};
export const LEVELS = ['2 pictures', '3 pictures', '3 of a kind', 'by sound'];
let lastAnswer = null;

/** One round: which pictures are shown and which one is asked for. */
export function makeRound(level, rng) {
  const n = level === 0 ? 2 : 3;
  let pool = ALL, ask = 'where';
  if (level === 0 || level === 1) {
    // Easy: pictures from different groups, so they look nothing alike.
    const chosen = rng.shuffle(GROUPS).slice(0, n);
    pool = chosen.map((g) => rng.pick(g));
  } else if (level === 2) {
    pool = rng.pick(GROUPS);
  } else {
    pool = rng.pick([FARM, ZOO, VEHICLES]).filter((id) => BY_SOUND.includes(id));
    ask = 'who';
  }
  let shown = rng.shuffle(pool).slice(0, n);
  let answer = rng.pick(shown);
  if (answer === lastAnswer) answer = shown.find((id) => id !== lastAnswer) || answer;   // not the same one twice
  lastAnswer = answer;
  shown = rng.shuffle(shown);
  const { size, at } = SPOTS[n];
  return {
    mode: 'pick', answer, line: `${ask}.${answer}`, party: 2.8,
    items: shown.map((id, i) => ({ key: id, x: at[i].x, y: at[i].y, w: size, h: size, answer: id === answer })),
  };
}

export default makePickPlaceGame({
  id: 'where',
  title: 'Where Is It?',
  nameLine: 'hub.where',
  levels: LEVELS,
  card: {
    color: '#bfe3a8',
    html: `<svg viewBox="0 0 200 200">
      <g class="bob"><ellipse cx="78" cy="118" rx="46" ry="34" fill="#ffd23f" stroke="#3b2a20" stroke-width="6"/><circle cx="112" cy="84" r="24" fill="#ffd23f" stroke="#3b2a20" stroke-width="6"/><path d="M132 84 l22 6 -22 8z" fill="#ff9838" stroke="#3b2a20" stroke-width="5" stroke-linejoin="round"/><circle cx="118" cy="78" r="5" fill="#3b2a20"/></g>
      <g class="bob b2"><circle cx="128" cy="96" r="50" fill="rgba(255,255,255,.35)" stroke="#3b2a20" stroke-width="9"/><path d="M164 134 L190 164" stroke="#3b2a20" stroke-width="16" stroke-linecap="round"/><path d="M96 74 q10 -18 30 -16" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></g>
      <g class="twinkle" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M34 34 v20 M24 44 h20"/></g></svg>`,
  },
  makeRound,
  preload(ctx) {
    ctx.voice.preload(PRAISE);
    return ctx.art.preload(ALL);
  },
  scene: () => '<div class="wh-bg"></div><div class="wh-hill"></div>',
  repeatLine: (round) => round.line,
  drawItem: (it, ctx) => `<div class="wh-plate"></div><img src="${ctx.art.src(it.key)}" draggable="false" alt="">`,
  on(e, api) {
    const { ctx, game } = api;
    const round = game.game?.state.round;
    switch (e.type) {
      case 'round':
        ctx.voice.preload([e.round.line, ...e.round.items.flatMap((i) => (CATALOG[i.key]?.fx ? [`name.${i.key}`, `sound.${i.key}`] : [`name.${i.key}`]))]);
        api.later(() => api.sayAll([e.round.line]), 450);
        break;
      case 'right': {
        // It answers with its own sound (when it has one), then its name, then praise.
        const lines = CATALOG[e.item.key]?.fx
          ? [`sound.${e.item.key}`, `name.${e.item.key}`, ctx.rng.pick(PRAISE)]
          : [`name.${e.item.key}`, ctx.rng.pick(PRAISE)];
        api.sayAll(lines, 180);
        break;
      }
      case 'wrong':
        // The correction is simply what was touched; then the question again.
        api.sayAll([`name.${e.item.key}`, round.line], 500);
        break;
      case 'idle':
        api.sayAll([round.line]);
        break;
    }
  },
});
