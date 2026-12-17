// Chunky Puzzles drawings: the shapes, the background of a cut picture and the menu card.
// These only build strings, so they can be checked in Node.

const INK = '#3b2a20';
const svg = (box, body, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} viewBox="${box}" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

const STAR = 'M100 16 L124 70 L184 76 L139 116 L152 176 L100 145 L48 176 L61 116 L16 76 L76 70 Z';
const SHAPE_BODY = {
  circle: '<circle cx="100" cy="100" r="82" fill="#ef5350"/><ellipse cx="70" cy="64" rx="24" ry="14" fill="#fff" opacity=".45" stroke="none" transform="rotate(-30 70 64)"/>',
  square: '<rect x="22" y="22" width="156" height="156" rx="20" fill="#4a9df0"/><rect x="40" y="38" width="62" height="20" rx="10" fill="#fff" opacity=".45" stroke="none"/>',
  triangle: '<path d="M100 20 L184 172 L16 172 Z" fill="#5cc46a"/><path d="M96 58 L70 106" stroke="#fff" stroke-width="14" opacity=".45" fill="none"/>',
  star: `<path d="${STAR}" fill="#ffd23f"/><path d="M88 60 L72 84" stroke="#fff" stroke-width="12" opacity=".55" fill="none"/>`,
};

/** A plain shape piece. */
export const shapeSvg = (kind, cls = 'pz-art') => svg('0 0 200 200', SHAPE_BODY[kind], cls);

/** What is behind the animal or vehicle in a cut picture: sky, sun, cloud, hill and grass, so that every part looks different. */
export const PICTURE_BG = svg('0 0 340 340', `
  <rect x="0" y="0" width="340" height="340" fill="#bfe6ff" stroke="none"/>
  <circle cx="276" cy="62" r="34" fill="#ffd23f"/>
  <path d="M40 84 q4 -30 34 -24 q14 -22 38 -6 q30 -2 26 30 Z" fill="#fff" stroke-width="5"/>
  <path d="M-10 250 Q90 170 200 236 Q280 200 350 244 L350 350 L-10 350 Z" fill="#8fd67c" stroke-width="5"/>
  <path d="M-10 292 Q170 262 350 292 L350 350 L-10 350 Z" fill="#5cc46a" stroke="none"/>
  <circle cx="44" cy="306" r="9" fill="#ff7fb0" stroke-width="4"/><circle cx="296" cy="312" r="9" fill="#fff" stroke-width="4"/>`, 'pz-sky');

export const CARD_HTML = svg('0 0 200 200', `
  <rect x="8" y="34" width="150" height="150" rx="22" fill="#e2b07a"/>
  <rect x="20" y="46" width="126" height="126" rx="14" fill="#f0c896" stroke="none"/>
  <circle cx="56" cy="84" r="26" fill="${INK}" opacity=".3" stroke="none"/>
  <circle cx="56" cy="84" r="24" fill="#ef5350"/>
  <path d="${STAR}" transform="translate(52 82) scale(.46)" fill="${INK}" opacity=".3" stroke="none"/>
  <g class="bob"><ellipse cx="150" cy="118" rx="30" ry="8" fill="${INK}" opacity=".16" stroke="none"/>
  <path d="${STAR}" transform="translate(98 16) scale(.5)" fill="#ffd23f" stroke-width="11"/></g>`);

export const allSvgs = () => [...Object.keys(SHAPE_BODY).map((k) => [k, shapeSvg(k)]), ['picture', PICTURE_BG], ['card', CARD_HTML]];
