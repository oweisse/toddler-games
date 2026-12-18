// Get Dressed: a child stands in underwear, and the clothes are dragged on. Each piece lands in
// its own place wherever it is dropped near the body. On the last level the weather picks the clothes.
import { makePickPlaceGame, PRAISE } from '../../core/pickplace-game.js';

const INK = '#3b2a20';
const BODY = { x: 380, y: 455, w: 420, h: 650 };          // the whole child; clothes dropped anywhere near it go on
// Every piece is drawn in the body's own units (0..420 x 0..650), then cut out by its box [x, y, w, h].
const svg = (box, inner) => `<svg viewBox="${box.join(' ')}" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;

export const CLOTHES = {
  hat: { box: [120, 20, 180, 110], say: 'name.hat', art: '<path d="M150 98 Q150 30 210 30 Q270 30 270 98 Z" fill="#ef5350"/><path d="M132 100 H288 Q296 100 292 112 Q210 126 128 112 Q124 100 132 100 Z" fill="#d93d3a"/><circle cx="210" cy="32" r="9" fill="#ffd23f"/>' },
  sunhat: { box: [86, 30, 248, 104], say: 'name.hat', art: '<ellipse cx="210" cy="108" rx="118" ry="20" fill="#ffe27a"/><path d="M150 106 Q150 40 210 40 Q270 40 270 106 Z" fill="#ffe27a"/><path d="M150 92 Q210 108 270 92 L270 106 Q210 122 150 106 Z" fill="#5cc46a"/>' },
  shirt: { box: [84, 232, 252, 176], say: 'name.shirt', art: '<path d="M150 240 Q210 262 270 240 L326 276 L302 322 L276 306 V400 H144 V306 L118 322 L94 276 Z" fill="#4a9df0"/><path d="M150 240 Q210 262 270 240 Q260 274 210 274 Q160 274 150 240 Z" fill="#fff"/><circle cx="210" cy="330" r="16" fill="#ffd23f"/>' },
  coat: { box: [72, 228, 276, 232], say: 'name.coat', art: '<path d="M150 236 Q210 258 270 236 L338 290 L312 352 L284 330 V452 H136 V330 L108 352 L82 290 Z" fill="#ffd23f"/><path d="M210 258 V452" fill="none"/><g fill="#3b2a20" stroke="none"><circle cx="226" cy="300" r="6"/><circle cx="226" cy="346" r="6"/><circle cx="226" cy="392" r="6"/></g><path d="M150 236 Q210 258 270 236 L250 276 L210 258 L170 276 Z" fill="#ffb300"/>' },
  trousers: { box: [130, 388, 160, 196], say: 'name.trousers', art: '<path d="M140 396 H280 V576 H218 L210 450 L202 576 H140 Z" fill="#6c63c9"/><path d="M140 414 H280" fill="none" stroke="#4d45a8" stroke-width="5"/>' },
  shorts: { box: [130, 388, 160, 116], say: 'name.shorts', art: '<path d="M140 396 H280 V494 H218 L210 450 L202 494 H140 Z" fill="#5cc46a"/><path d="M140 414 H280" fill="none" stroke="#3f9a4e" stroke-width="5"/>' },
  shoes: { box: [112, 566, 196, 74], say: 'name.shoes', art: '<path d="M122 630 V596 Q122 578 150 580 L172 584 Q198 596 198 630 Z" fill="#ef5350"/><path d="M298 630 V596 Q298 578 270 580 L248 584 Q222 596 222 630 Z" fill="#ef5350"/><path d="M122 620 H198 M222 620 H298" fill="none" stroke="#fff" stroke-width="7"/>' },
  boots: { box: [112, 500, 196, 140], say: 'name.boots', art: '<path d="M140 510 H182 V590 Q200 598 200 630 H122 V600 Q140 596 140 580 Z" fill="#ffb300"/><path d="M280 510 H238 V590 Q220 598 220 630 H298 V600 Q280 596 280 580 Z" fill="#ffb300"/><path d="M140 526 H182 M238 526 H280" fill="none" stroke="#e08f00" stroke-width="6"/>' },
};
// The order clothes are drawn on the body, bottom first.
const LAYER = ['trousers', 'shorts', 'shoes', 'boots', 'shirt', 'coat', 'hat', 'sunhat'];

const child = () => svg([0, 0, 420, 650], `
  <ellipse cx="210" cy="636" rx="120" ry="10" fill="${INK}" opacity=".12" stroke="none"/>
  <path d="M168 586 Q150 588 138 606 Q132 624 150 626 H196 V590 Z" fill="#f2c9a0"/><path d="M252 586 Q270 588 282 606 Q288 624 270 626 H224 V590 Z" fill="#f2c9a0"/>
  <rect x="158" y="440" width="42" height="160" rx="18" fill="#f2c9a0"/><rect x="220" y="440" width="42" height="160" rx="18" fill="#f2c9a0"/>
  <path d="M152 262 L104 300 Q92 318 104 332 L122 336 L160 300 Z" fill="#f2c9a0"/><path d="M268 262 L316 300 Q328 318 316 332 L298 336 L260 300 Z" fill="#f2c9a0"/>
  <circle cx="110" cy="330" r="15" fill="#f2c9a0"/><circle cx="310" cy="330" r="15" fill="#f2c9a0"/>
  <rect x="192" y="210" width="36" height="46" fill="#f2c9a0"/>
  <path d="M150 256 Q210 240 270 256 L276 400 Q210 414 144 400 Z" fill="#fff"/>
  <path d="M146 396 Q210 410 274 396 L270 462 H222 L210 440 L198 462 H150 Z" fill="#fff"/>
  <circle cx="210" cy="140" r="86" fill="#f2c9a0"/>
  <ellipse cx="122" cy="146" rx="13" ry="18" fill="#f2c9a0"/><ellipse cx="298" cy="146" rx="13" ry="18" fill="#f2c9a0"/>
  <path d="M128 132 Q118 56 210 54 Q302 56 292 132 Q262 92 210 96 Q158 92 128 132 Z" fill="#6b4226"/>
  <g stroke-width="4"><circle cx="178" cy="146" r="14" fill="#fff"/><circle cx="242" cy="146" r="14" fill="#fff"/></g>
  <circle cx="180" cy="148" r="8" fill="${INK}" stroke="none"/><circle cx="244" cy="148" r="8" fill="${INK}" stroke="none"/>
  <circle cx="183" cy="144" r="3" fill="#fff" stroke="none"/><circle cx="247" cy="144" r="3" fill="#fff" stroke="none"/>
  <path d="M184 184 Q210 206 236 184" fill="none" stroke-width="5"/>
  <g fill="#ff9fb5" stroke="none" opacity=".7"><ellipse cx="152" cy="176" rx="12" ry="8"/><ellipse cx="268" cy="176" rx="12" ry="8"/></g>`);

export const LEVELS = ['2 pieces', '4 pieces', 'weather'];
const SLOTS = [{ x: 780, y: 270 }, { x: 1020, y: 270 }, { x: 780, y: 570 }, { x: 1020, y: 570 }];
const OUTFITS = [['hat', 'shoes'], ['shirt', 'trousers'], ['hat', 'shirt'], ['trousers', 'shoes'], ['shirt', 'shoes']];
const WEATHER = {
  rain: { wear: ['coat', 'boots'], not: ['sunhat', 'shorts'], line: 'dress.rain' },
  sun: { wear: ['sunhat', 'shorts'], not: ['coat', 'boots'], line: 'dress.sun' },
};
let lastOutfit = -1;

function piece(id, slot, wear = true) {
  const [bx, by, bw, bh] = CLOTHES[id].box;
  const left = BODY.x - BODY.w / 2, top = BODY.y - BODY.h / 2;
  return {
    key: id, x: slot.x, y: slot.y, w: bw, h: bh, goal: wear ? 'child' : null,
    spot: { x: left + bx + bw / 2, y: top + by + bh / 2 }, layer: LAYER.indexOf(id),
  };
}

export function makeRound(level, rng) {
  const target = { key: 'child', x: BODY.x, y: BODY.y, w: BODY.w, h: BODY.h };
  if (level >= 2) {
    const sky = rng.pick(['rain', 'sun']);
    const w = WEATHER[sky];
    const ids = rng.shuffle([...w.wear, ...w.not]);
    return { mode: 'place', party: 3.4, sky, line: w.line, targets: [target], items: ids.map((id, i) => piece(id, SLOTS[i], w.wear.includes(id))) };
  }
  let ids;
  if (level <= 0) {
    let i = rng.int(0, OUTFITS.length - 1);
    if (i === lastOutfit) i = (i + 1) % OUTFITS.length;
    lastOutfit = i;
    ids = OUTFITS[i];
  } else ids = rng.shuffle(['hat', 'shirt', 'trousers', 'shoes']);
  const slots = ids.length === 2 ? [{ x: 900, y: 270 }, { x: 900, y: 570 }] : SLOTS;
  return { mode: 'place', party: 3.4, sky: null, line: 'dress.go', targets: [target], items: ids.map((id, i) => piece(id, slots[i])) };
}

const SKY = {
  sun: `<svg viewBox="0 0 200 200"><g stroke="#ffb300" stroke-width="12" stroke-linecap="round"><path d="M100 14 v24 M100 162 v24 M14 100 h24 M162 100 h24 M40 40 l17 17 M143 143 l17 17 M160 40 l-17 17 M57 143 l-17 17"/></g><circle cx="100" cy="100" r="50" fill="#ffd23f" stroke="${INK}" stroke-width="7"/></svg>`,
  rain: `<svg viewBox="0 0 200 200"><path d="M52 112 Q20 112 22 82 Q24 56 54 58 Q62 26 100 28 Q138 28 144 62 Q180 60 180 90 Q180 112 150 112 Z" fill="#b9c6d6" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><g stroke="#4a9df0" stroke-width="11" stroke-linecap="round"><path d="M64 136 l-10 26 M104 136 l-10 26 M144 136 l-10 26"/></g></svg>`,
};

export default makePickPlaceGame({
  id: 'dress',
  title: 'Get Dressed',
  nameLine: 'hub.dress',
  levels: LEVELS,
  card: {
    color: '#cfe4ff',
    html: `<svg viewBox="0 0 200 200">
      <g class="bob"><path d="M62 70 Q100 86 138 70 L176 96 L160 126 L142 116 V176 H58 V116 L40 126 L24 96 Z" fill="#4a9df0" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><circle cx="100" cy="128" r="12" fill="#ffd23f" stroke="${INK}" stroke-width="5"/></g>
      <g class="bob b2"><path d="M70 50 Q70 14 100 14 Q130 14 130 50 Z" fill="#ef5350" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M58 50 H142" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M58 50 H142" stroke="#d93d3a" stroke-width="5" stroke-linecap="round"/></g>
      <g class="twinkle" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M168 30 v20 M158 40 h20"/></g></svg>`,
  },
  makeRound,
  preload(ctx) {
    ctx.voice.preload([...PRAISE, 'dress.go', 'dress.rain', 'dress.sun', 'dress.done', ...Object.values(CLOTHES).map((c) => c.say)]);
  },
  scene: (round) => `<div class="dr-bg ${round.sky ? `dr-${round.sky}` : ''}"></div><div class="dr-floor"></div><div class="dr-rack"></div>` +
    (round.sky ? `<div class="dr-sky">${SKY[round.sky]}</div>` : ''),
  repeatLine: (round) => round.line,
  drawTarget: () => child(),
  drawItem: (it) => svg(CLOTHES[it.key].box, CLOTHES[it.key].art),
  on(e, api) {
    const { ctx, game } = api;
    const round = game.game?.state.round;
    switch (e.type) {
      case 'round':
        game.wrongWeatherPokes = 0;
        if (e.round.sky || e.n % 3 === 0) api.later(() => api.sayAll([e.round.line]), 450);
        break;
      case 'place': {
        api.el(e.item).style.zIndex = 5 + e.item.layer;        // a coat goes over trousers, a hat on top
        const lines = [CLOTHES[e.item.key].say];
        if (game.game.state.phase === 'party') lines.push('dress.done', ctx.rng.pick(PRAISE));
        api.sayAll(lines, 180);
        break;
      }
      case 'poke':
        game.wrongWeatherPokes = (game.wrongWeatherPokes || 0) + 1;
        // Not for this weather: say its name, and on the 2nd+ poke remind them of the weather.
        api.sayAll(round?.sky && game.wrongWeatherPokes >= 2 ? [CLOTHES[e.item.key].say, round.line] : [CLOTHES[e.item.key].say], 260);
        break;
    }
  },
});
