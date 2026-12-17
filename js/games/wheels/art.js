// Muddy Wheels pictures drawn in code: the wash bay, the three tools, the menu card.
const INK = '#3b2a20';

/** The wash bay: tiled wall, wet floor, a drain. */
export function sceneSvg() {
  let tiles = '';
  for (let x = 118; x < 1180; x += 118) tiles += `<path d="M${x} 0 V450"/>`;
  for (let y = 90; y < 450; y += 90) tiles += `<path d="M0 ${y} H1180"/>`;
  return `<svg viewBox="0 0 1180 820" preserveAspectRatio="none">
  <rect width="1180" height="450" fill="#cfeefb"/>
  <g fill="none" stroke="#b6e0f3" stroke-width="5">${tiles}</g>
  <rect y="0" width="1180" height="26" fill="#4a9df0"/>
  <g fill="#fff">${Array.from({ length: 10 }, (_, i) => `<rect x="${i * 118 + 59}" y="0" width="59" height="26"/>`).join('')}</g>
  <rect y="450" width="1180" height="370" fill="#a9bccf"/>
  <rect y="450" width="1180" height="14" fill="#8ea4ba"/>
  <rect y="486" width="1180" height="92" fill="#b9cadb"/>
  <g fill="#d9ecfa" opacity=".8"><ellipse cx="250" cy="560" rx="120" ry="16"/><ellipse cx="930" cy="604" rx="150" ry="18"/><ellipse cx="610" cy="612" rx="90" ry="10"/></g>
  <g stroke="#8ea4ba" stroke-width="6" stroke-linecap="round"><path d="M1050 720 h70 M1050 740 h70 M1050 760 h70"/></g>
</svg>`;
}

const plate = (inner) => `<svg viewBox="0 0 100 100" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;

const SPONGE = `<rect x="12" y="40" width="76" height="48" rx="14" fill="#ffd23f"/>
  <g fill="#e8a91c" stroke="none"><circle cx="30" cy="58" r="6"/><circle cx="56" cy="54" r="4.5"/><circle cx="72" cy="70" r="6"/><circle cx="44" cy="76" r="4.5"/></g>
  <g fill="#eaf7ff" stroke="#4a9df0" stroke-width="3.5"><circle cx="30" cy="26" r="13"/><circle cx="56" cy="18" r="9"/><circle cx="78" cy="30" r="11"/></g>
  <g fill="#fff" stroke="none"><circle cx="26" cy="22" r="3.5"/><circle cx="75" cy="26" r="3"/></g>`;

const HOSE = `<path d="M10 90 Q6 58 34 56" fill="none" stroke="#3f9a4c" stroke-width="13"/><path d="M10 90 Q6 58 34 56" fill="none" stroke="#5cc46a" stroke-width="6"/>
  <path d="M30 44 L62 38 L66 62 L34 68 Z" fill="#ff9838"/>
  <path d="M60 34 L76 28 L82 60 L66 66 Z" fill="#ffd23f"/>
  <g fill="#4a9df0" stroke="none"><circle cx="88" cy="34" r="5"/><circle cx="92" cy="50" r="4"/><circle cx="84" cy="64" r="4.5"/><circle cx="96" cy="22" r="3.5"/><circle cx="97" cy="66" r="3"/></g>`;

const DRYER = `<path d="M40 62 L32 92 L52 94 L56 66 Z" fill="#9b6be0"/>
  <path d="M16 30 Q16 14 36 14 L62 18 L86 10 L86 66 L62 58 L36 62 Q16 62 16 46 Z" fill="#ff7fb0"/>
  <path d="M86 10 L86 66" stroke-width="7"/>
  <circle cx="36" cy="38" r="11" fill="#fff" stroke-width="4"/>
  <g fill="none" stroke="#4a9df0" stroke-width="4"><path d="M92 24 h6"/><path d="M92 38 h7"/><path d="M92 52 h6"/></g>`;

export const TOOL_SVG = { sponge: plate(SPONGE), hose: plate(HOSE), dryer: plate(DRYER) };

export const STAR_SVG = `<svg viewBox="-20 -20 40 40"><path d="M0 -18 Q3 -3 18 0 Q3 3 0 18 Q-3 3 -18 0 Q-3 -3 0 -18 Z" fill="#fff" stroke="#ffd23f" stroke-width="2.5" stroke-linejoin="round"/></svg>`;

/** Menu card: a muddy car, a sponge and bubbles. */
export const CARD_SVG = `<svg viewBox="0 0 200 200">
  <g stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M14 150 L14 118 Q14 106 28 104 L48 100 Q62 60 96 60 L128 60 Q152 60 164 98 L176 102 Q188 106 188 120 L188 150 Z" fill="#ef5350"/>
    <path d="M62 100 Q72 72 96 72 L104 72 L104 100 Z" fill="#cfeeff" stroke-width="4"/><path d="M116 72 L128 72 Q142 72 150 100 L116 100 Z" fill="#cfeeff" stroke-width="4"/>
    <circle cx="56" cy="152" r="22" fill="#4a4a55"/><circle cx="56" cy="152" r="7" fill="#d9dde3" stroke-width="4"/>
    <circle cx="146" cy="152" r="22" fill="#4a4a55"/><circle cx="146" cy="152" r="7" fill="#d9dde3" stroke-width="4"/>
  </g>
  <g fill="#8a5a33"><path d="M22 112 q14 -12 26 0 q10 14 -4 22 q-18 6 -24 -6 q-4 -10 2 -16 Z"/><path d="M112 112 q16 -8 24 6 q4 14 -10 18 q-16 2 -20 -10 q-2 -10 6 -14 Z"/><circle cx="170" cy="126" r="9"/><circle cx="84" cy="134" r="7"/></g>
  <g class="bob"><g transform="translate(118 2) scale(.62) rotate(-12 50 50)" stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${SPONGE}</g></g>
  <g class="bob b2" fill="#eaf7ff" stroke="#4a9df0" stroke-width="3.5"><circle cx="40" cy="52" r="13"/><circle cx="66" cy="30" r="9"/><circle cx="24" cy="24" r="7"/></g>
  <path class="twinkle" d="M96 18 Q98 28 108 30 Q98 32 96 42 Q94 32 84 30 Q94 28 96 18 Z" fill="#fff" stroke="#ffd23f" stroke-width="2"/>
</svg>`;
