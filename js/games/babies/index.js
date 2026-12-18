// Moms and Babies: a baby animal calls, and the child brings it to its mother.
import { makePickPlaceGame, PRAISE } from '../../core/pickplace-game.js';
import { CATALOG } from '../../data/catalog.js';

const BABIES = Object.keys(CATALOG).filter((id) => CATALOG[id].kind === 'baby');
const momOf = (id) => CATALOG[id].mom;
export const LEVELS = ['1 baby', '2 babies', '3 babies'];
const MOMS = {
  2: { size: 250, at: [{ x: 350, y: 320 }, { x: 830, y: 320 }] },
  3: { size: 230, at: [{ x: 250, y: 320 }, { x: 590, y: 320 }, { x: 930, y: 320 }] },
};
const BABY = 150;
let last = null;

export function makeRound(level, rng) {
  const moms = level >= 2 ? 3 : 2, babies = level === 0 ? 1 : moms;
  let picked = rng.shuffle(BABIES).slice(0, moms);
  if (level === 0 && picked[0] === last) picked.reverse();        // not the same baby twice in a row
  last = picked[0];
  const { size, at } = MOMS[moms];
  const order = rng.shuffle(picked.map((_, i) => i));
  const xs = babies === 1 ? [590] : babies === 2 ? [400, 780] : [270, 590, 910];
  const kids = rng.shuffle(picked.slice(0, babies));
  return {
    mode: 'place', party: 4.2,
    targets: picked.map((b, i) => {
      const p = at[order[i]];
      return { key: momOf(b), art: momOf(b), x: p.x, y: p.y, w: size, h: size, spots: [{ x: p.x + size * 0.34, y: p.y + size * 0.34 }] };
    }),
    items: kids.map((b, i) => ({ key: b, art: b, goal: momOf(b), x: xs[i], y: 660, w: BABY, h: BABY })),
  };
}

export default makePickPlaceGame({
  id: 'babies',
  title: 'Moms and Babies',
  nameLine: 'hub.babies',
  levels: LEVELS,
  card: {
    color: '#ffd4de',
    html: `<svg viewBox="0 0 200 200">
      <g class="bob"><ellipse cx="74" cy="118" rx="46" ry="34" fill="#ffd23f" stroke="#3b2a20" stroke-width="6"/><circle cx="108" cy="78" r="28" fill="#ffd23f" stroke="#3b2a20" stroke-width="6"/><path d="M132 78 l24 6 -24 9z" fill="#ff9838" stroke="#3b2a20" stroke-width="5" stroke-linejoin="round"/><circle cx="114" cy="72" r="5" fill="#3b2a20"/></g>
      <g class="bob b2"><ellipse cx="146" cy="160" rx="22" ry="16" fill="#ffe066" stroke="#3b2a20" stroke-width="5"/><circle cx="162" cy="138" r="17" fill="#ffe066" stroke="#3b2a20" stroke-width="5"/><path d="M176 138 l14 4 -14 6z" fill="#ff9838" stroke="#3b2a20" stroke-width="4" stroke-linejoin="round"/><circle cx="166" cy="134" r="3.5" fill="#3b2a20"/></g>
      <path d="M40 40 c-10 -14 -30 0 -14 16 l14 12 14 -12 c16 -16 -4 -30 -14 -16z" class="twinkle" fill="#ff7fa0" stroke="#3b2a20" stroke-width="5" stroke-linejoin="round"/></svg>`,
  },
  makeRound,
  preload(ctx) {
    ctx.voice.preload([...PRAISE, ...BABIES.flatMap((b) => [`baby.${b}`, `baby.found.${b}`, `sound.${momOf(b)}`, `name.${momOf(b)}`])]);
    return ctx.art.preload([...BABIES, ...BABIES.map(momOf)]);
  },
  scene: () => '<div class="bb-bg"></div><div class="bb-hill"></div>',
  drawTarget: (t, ctx) => `<img src="${ctx.art.src(t.art)}" draggable="false" alt="">`,
  drawItem: (it, ctx) => `<img src="${ctx.art.src(it.art)}" draggable="false" alt="">`,
  on(e, api) {
    const { ctx, game } = api;
    switch (e.type) {
      case 'round':
        api.later(() => api.sayAll(e.round.items.slice(0, 1).map((i) => `baby.${i.key}`)), 500);
        break;
      case 'lift': api.sayAll([`baby.${e.item.key}`]); break;
      case 'place': {
        // "The calf found its mommy!" and the mother answers with her sound; add praise when all babies are placed.
        const lines = [`baby.found.${e.item.key}`, `name.${e.target.key}`, `sound.${e.target.key}`];
        if (game.game.state.phase === 'party') lines.push(ctx.rng.pick(PRAISE));
        api.sayAll(lines, 140);
        ctx.particles.burst(e.target.x, e.target.y - 60, { kind: 'confetti', count: 14, colors: ['#ff7fa0', '#ffd23f', '#fff'], speed: 300, size: 16 });
        break;
      }
      case 'wrong': if (e.target) api.sayAll([`name.${e.target.key}`]); break;     // "Pig!": not her mother
      case 'hint': if (e.target) api.say(`sound.${e.target.key}`); break;          // mother calls out to her baby
    }
  },
});
