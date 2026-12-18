// Peek-a-Boo scenes: pure data. A new scene needs no new code, only an entry here.
//
// scene = { id, background, spots, hiders }
//   background: an <svg viewBox="0 0 1180 820"> string covering the whole stage.
//   hiders:     catalog ids; each round picks 5 of them.
//   spot = { id, x, y, w, h, backSvg, coverSvg, open, origin?, at? }
//     x, y, w, h: the hit rectangle in stage units. Both SVGs use viewBox "0 0 w h".
//     backSvg:    what stays put (and what shows once the place is open).
//     coverSvg:   what moves away. For open: 'part' it is a list of two (left half, right half).
//     open:       'swing-left' | 'swing-right' | 'lift' | 'part' | 'slide' | 'squash'
//     origin:     CSS transform-origin of the cover (the hinge), default depends on `open`.
//     at:         [fx, fy] where the hider pops out, as fractions of the box (default centre).
//
// Layout rules (checked by layoutProblems in logic.js): at least 200 x 200, 40 apart,
// outside the outer 30 units, clear of the home button (x<170, y<170), of the two
// grown-up corners (top-right, bottom-left 130 x 130) and of the gathering row (y > 600).

const INK = '#3b2a20';
const O = `stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
const THIN = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`;
const stage = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1180 820" preserveAspectRatio="none">${body}</svg>`;

// The five boxes every scene uses: two up on the horizon, three in front.
const BOX = {
  topLeft: { x: 230, y: 75, w: 260, h: 245 },
  topRight: { x: 700, y: 75, w: 260, h: 245 },
  left: { x: 80, y: 370, w: 240, h: 230 },
  middle: { x: 470, y: 370, w: 240, h: 230 },
  right: { x: 860, y: 370, w: 240, h: 230 },
};

// --- small drawing helpers (they only build strings) ---
const fence = (x0, x1, y) => {
  let s = `<path d="M${x0} ${y + 18} H${x1} M${x0} ${y + 44} H${x1}" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
    <path d="M${x0} ${y + 18} H${x1} M${x0} ${y + 44} H${x1}" fill="none" stroke="#fff6e3" stroke-width="7" stroke-linecap="round"/>`;
  for (let x = x0 + 14; x < x1 - 10; x += 52) s += `<rect x="${x}" y="${y}" width="18" height="66" rx="8" fill="#fff6e3" ${THIN}/>`;
  return s;
};
const tuft = (x, y, c = '#5cc46a') => `<path d="M${x} ${y} l-10 -24 l12 14 l4 -24 l6 24 l12 -16 l-8 26 Z" fill="${c}" ${THIN}/>`;
const flower = (x, y, c) => `<path d="M${x} ${y + 26} V${y}" fill="none" ${THIN}/><circle cx="${x}" cy="${y}" r="11" fill="${c}" ${THIN}/><circle cx="${x}" cy="${y}" r="4" fill="#ffd23f"/>`;
const cloud = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#ffffff"><rect x="0" y="34" width="200" height="56" rx="28"/><circle cx="70" cy="40" r="40"/><circle cx="125" cy="46" r="30"/></g>`;
/** One reed: a leaning stalk with a brown head, plus a leaf blade. */
const reed = (x, top, lean, base, green = '#5cc46a') => {
  const tx = x + lean;
  return `<path d="M${x - 16} ${base} Q${x - 30} ${base - 70} ${x - 34 + lean} ${top + 60} Q${x - 10} ${base - 60} ${x + 2} ${base} Z" fill="${green}" ${THIN}/>
    <path d="M${x} ${base} Q${x} ${(base + top) / 2} ${tx} ${top + 50}" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round"/>
    <path d="M${x} ${base} Q${x} ${(base + top) / 2} ${tx} ${top + 50}" fill="none" stroke="${green}" stroke-width="7" stroke-linecap="round"/>
    <rect x="${tx - 13}" y="${top}" width="26" height="62" rx="13" fill="#8a5a2e" ${THIN}/>`;
};
const reedClump = (xs, tops, leans, green) => xs.map((x, i) => reed(x, tops[i], leans[i], 222, green)).join('');
const bushHalf = (d, fill, berries) => `<path d="${d}" fill="${fill}" ${O}/>${berries}`;
const berry = (x, y, c = '#ef5350') => `<circle cx="${x}" cy="${y}" r="8" fill="${c}" ${THIN}/>`;
const leaf = (x, y, r, c = '#8fd67c') => `<ellipse cx="${x}" cy="${y}" rx="13" ry="7" fill="${c}" ${THIN} transform="rotate(${r} ${x} ${y})"/>`;

// ---------------------------------------------------------------- farm ---
const farmBackground = stage(`
  <rect width="1180" height="820" fill="#bfe6ff"/>
  ${cloud(20, 190, 0.8)}${cloud(985, 150, 0.7)}
  <circle cx="595" cy="92" r="50" fill="#ffd23f" ${O}/>
  <ellipse cx="240" cy="345" rx="430" ry="130" fill="#a5dc8f"/>
  <ellipse cx="930" cy="350" rx="480" ry="150" fill="#9bd787"/>
  <path d="M-10 302 Q590 272 1190 302 V830 H-10 Z" fill="#8fd67c" ${O}/>
  ${fence(-10, 214, 262)}${fence(506, 688, 250)}${fence(976, 1190, 262)}
  <ellipse cx="982" cy="540" rx="186" ry="84" fill="#7cc8ff" ${O}/>
  <path d="M880 530 q22 -12 44 0 M1010 566 q22 -12 44 0 M1050 520 q18 -10 36 0" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
  <path d="M-10 642 Q590 616 1190 642 V830 H-10 Z" fill="#f1dca0" ${O}/>
  ${tuft(392, 470)}${tuft(770, 590)}${tuft(52, 352)}${tuft(1128, 372)}
  ${flower(372, 560, '#ff7fb0')}${flower(420, 598, '#ffffff')}${flower(782, 420, '#ff9838')}${flower(1136, 610, '#ff7fb0')}${flower(40, 620, '#ffffff')}
`);

const farmSpots = [
  {
    id: 'barn', ...BOX.topLeft, open: 'swing-left', origin: '29% 70%', at: [0.5, 0.7],
    backSvg: svg(260, 245, `
      <rect x="24" y="92" width="212" height="150" fill="#ef5350" ${O}/>
      <path d="M8 100 L130 12 L252 100 Z" fill="#c9433f" ${O}/>
      <circle cx="130" cy="66" r="17" fill="#fff6e3" ${THIN}/>
      <rect x="66" y="108" width="128" height="134" rx="6" fill="#fff6e3" ${O}/>
      <rect x="76" y="118" width="108" height="124" fill="#5a3a26"/>
      <path d="M76 214 Q130 196 184 214 V242 H76 Z" fill="#ffd23f"/>`),
    coverSvg: svg(260, 245, `
      <rect x="76" y="118" width="108" height="124" rx="4" fill="#a8703f" ${O}/>
      <path d="M82 124 L178 236 M178 124 L82 236 M76 180 H184" fill="none" stroke="#fff6e3" stroke-width="8" stroke-linecap="round"/>
      <circle cx="170" cy="184" r="7" fill="#ffd23f" ${THIN}/>`),
  },
  {
    id: 'shed', ...BOX.topRight, open: 'slide', at: [0.5, 0.68],
    backSvg: svg(260, 245, `
      <rect x="22" y="78" width="216" height="164" fill="#ffd23f" ${O}/>
      <path d="M94 78 V242 M166 78 V242" fill="none" stroke="#e0b12e" stroke-width="5"/>
      <path d="M6 84 L20 34 L250 54 L254 84 Z" fill="#4a9df0" ${O}/>
      <rect x="58" y="104" width="144" height="138" fill="#5a3a26" ${O}/>
      <path d="M58 220 Q130 204 202 220 V242 H58 Z" fill="#7a4a22"/>
      <path d="M36 98 H252" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`),
    coverSvg: svg(260, 245, `
      <rect x="54" y="102" width="152" height="140" rx="5" fill="#5cc46a" ${O}/>
      <path d="M92 104 V240 M130 104 V240 M168 104 V240" fill="none" stroke="#3f9a4e" stroke-width="5"/>
      <path d="M58 150 H202 M58 200 H202" fill="none" stroke="#fff6e3" stroke-width="8" stroke-linecap="round"/>
      <circle cx="76" cy="98" r="9" fill="#fff6e3" ${THIN}/><circle cx="184" cy="98" r="9" fill="#fff6e3" ${THIN}/>`),
  },
  {
    id: 'haystack', ...BOX.left, open: 'squash', at: [0.5, 0.56],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="212" rx="112" ry="16" fill="#6fb85f"/>
      <ellipse cx="120" cy="206" rx="98" ry="18" fill="#d9a53a" ${THIN}/>`),
    coverSvg: svg(240, 230, `
      <path d="M22 218 Q6 130 58 62 Q120 -2 182 62 Q234 130 218 218 Z" fill="#ffd23f" ${O}/>
      <path d="M70 92 q20 -22 44 -24 M150 84 q22 10 32 34 M52 150 q6 -22 22 -34 M118 130 q14 -8 30 0 M176 162 q10 14 10 30 M88 190 q16 -10 34 -2 M40 200 q8 -10 20 -12 M140 196 q14 -6 28 2"
        fill="none" stroke="#d9a53a" stroke-width="6" stroke-linecap="round"/>
      <path d="M100 14 l-10 -18 M124 8 l4 -20 M146 18 l16 -14" fill="none" ${THIN}/>`),
  },
  {
    id: 'bush', ...BOX.middle, open: 'part', at: [0.5, 0.58],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="212" rx="112" ry="16" fill="#6fb85f"/>
      <path d="M62 216 Q56 150 84 122 Q120 96 156 122 Q184 150 178 216 Z" fill="#3f9a4e"/>`),
    coverSvg: [
      svg(240, 230, bushHalf('M20 218 Q-2 176 24 142 Q8 96 56 84 Q72 38 116 60 Q150 72 140 124 Q152 174 134 218 Z', '#5cc46a',
        `${berry(52, 128)}${berry(96, 96)}${berry(78, 176)}<path d="M40 160 q10 -10 22 -4 M96 140 q10 -8 20 0" fill="none" stroke="#3f9a4e" stroke-width="6" stroke-linecap="round"/>`)),
      svg(240, 230, bushHalf('M220 218 Q242 176 216 142 Q232 96 184 84 Q168 38 124 60 Q90 72 100 124 Q88 174 106 218 Z', '#5cc46a',
        `${berry(186, 132)}${berry(146, 100)}${berry(164, 182)}<path d="M178 164 q10 -10 22 -4 M124 146 q10 -8 20 0" fill="none" stroke="#3f9a4e" stroke-width="6" stroke-linecap="round"/>`)),
    ],
  },
  {
    id: 'reeds', ...BOX.right, open: 'part', at: [0.5, 0.56],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="210" rx="108" ry="18" fill="#5fb4ee"/>
      <path d="M60 206 q20 -10 40 0 M140 214 q20 -10 40 0" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>`),
    coverSvg: [
      svg(240, 230, `<path d="M14 222 Q10 120 40 96 Q76 80 104 100 Q132 126 128 222 Z" fill="#8fd67c" ${O}/>${reedClump([40, 76, 112], [34, 6, 44], [-8, 0, 6])}`),
      svg(240, 230, `<path d="M226 222 Q230 120 200 96 Q164 80 136 100 Q108 126 112 222 Z" fill="#8fd67c" ${O}/>${reedClump([134, 168, 204], [40, 12, 30], [-6, 2, 8])}`),
    ],
  },
];

// -------------------------------------------------------------- jungle ---
const jungleBackground = stage(`
  <rect width="1180" height="820" fill="#d6f3c2"/>
  <rect x="566" y="-10" width="76" height="330" fill="#a8703f" ${O}/>
  <rect x="1046" y="-10" width="84" height="340" fill="#a8703f" ${O}/>
  <rect x="96" y="150" width="70" height="180" fill="#a8703f" ${O}/>
  <g fill="#4fa860" ${O}>
    <circle cx="130" cy="210" r="88"/><circle cx="10" cy="250" r="70"/>
    <circle cx="520" cy="20" r="96"/><circle cx="690" cy="10" r="90"/><circle cx="605" cy="-10" r="100"/>
    <circle cx="1010" cy="24" r="84"/><circle cx="1150" cy="40" r="96"/>
  </g>
  <g fill="#6cc05b" ${O}><circle cx="390" cy="-30" r="84"/><circle cx="860" cy="-36" r="92"/><circle cx="1090" cy="-20" r="74"/></g>
  <path d="M-10 312 Q590 284 1190 312 V830 H-10 Z" fill="#7bcb6a" ${O}/>
  <path d="M1190 470 Q1040 440 900 482 Q760 520 800 566 Q850 620 1190 600 Z" fill="#6fcbe8" ${O}/>
  <path d="M900 520 q22 -12 44 0 M1030 560 q22 -12 44 0 M1070 500 q18 -10 36 0" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/>
  <path d="M-10 642 Q590 616 1190 642 V830 H-10 Z" fill="#e8cf96" ${O}/>
  ${tuft(392, 480, '#4fa860')}${tuft(760, 430, '#4fa860')}${tuft(44, 356, '#4fa860')}${tuft(1132, 380, '#4fa860')}${tuft(410, 600, '#4fa860')}
  ${flower(368, 540, '#ef5350')}${flower(744, 596, '#ffd23f')}${flower(36, 616, '#ff7fb0')}${flower(1140, 618, '#ef5350')}
`);

const vinePanel = (x0, leaves) => {
  const x = (n) => x0 + n;
  return `<path d="M${x(0)} 22 H${x(120)} V212 Q${x(105)} 240 ${x(90)} 212 Q${x(75)} 240 ${x(60)} 212 Q${x(45)} 240 ${x(30)} 212 Q${x(15)} 240 ${x(0)} 212 Z" fill="#5cc46a" ${O}/>
    <path d="M${x(30)} 30 V204 M${x(60)} 30 V204 M${x(90)} 30 V204" fill="none" stroke="#3f9a4e" stroke-width="6" stroke-linecap="round"/>${leaves}`;
};

const jungleSpots = [
  {
    id: 'treehole', ...BOX.topLeft, open: 'swing-left', origin: '24% 58%', at: [0.5, 0.58],
    backSvg: svg(260, 245, `
      <path d="M48 -80 H212 V214 Q236 226 250 244 H10 Q24 226 48 214 Z" fill="#a8703f" ${O}/>
      <path d="M76 -60 V20 M184 -40 V40 M70 222 q10 -12 26 -12 M168 214 q14 0 24 12" fill="none" stroke="#7a4a22" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="130" cy="142" rx="66" ry="76" fill="#7a4a22" ${O}/>
      <ellipse cx="130" cy="146" rx="52" ry="62" fill="#4a2f1c"/>`),
    coverSvg: svg(260, 245, `
      <ellipse cx="130" cy="142" rx="68" ry="78" fill="#c98a4f" ${O}/>
      <ellipse cx="130" cy="142" rx="44" ry="52" fill="none" stroke="#a8703f" stroke-width="6"/>
      <ellipse cx="130" cy="142" rx="20" ry="25" fill="none" stroke="#a8703f" stroke-width="6"/>
      <circle cx="180" cy="142" r="8" fill="#ffd23f" ${THIN}/>`),
  },
  {
    id: 'vines', ...BOX.topRight, open: 'part', origin: '50% 0%', at: [0.5, 0.56],
    backSvg: svg(260, 245, `
      <rect x="26" y="26" width="208" height="196" rx="34" fill="#3f8f52"/>
      <rect x="-14" y="2" width="288" height="32" rx="16" fill="#a8703f" ${O}/>`),
    coverSvg: [
      svg(260, 245, vinePanel(10, `${leaf(26, 70, -30)}${leaf(56, 120, 25)}${leaf(86, 76, -20)}${leaf(42, 170, 30)}${leaf(100, 160, -25)}${berry(72, 190, '#ff7fb0')}`)),
      svg(260, 245, vinePanel(130, `${leaf(146, 84, 30)}${leaf(176, 140, -25)}${leaf(206, 80, 20)}${leaf(160, 186, -30)}${leaf(224, 150, 25)}${berry(192, 104, '#ff7fb0')}`)),
    ],
  },
  {
    id: 'rock', ...BOX.left, open: 'slide', at: [0.5, 0.56],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="212" rx="112" ry="16" fill="#62b455"/>
      <ellipse cx="120" cy="204" rx="92" ry="20" fill="#5a3a26" ${THIN}/>`),
    coverSvg: svg(240, 230, `
      <path d="M18 218 Q4 150 40 96 Q70 40 130 34 Q196 40 216 110 Q236 176 220 218 Z" fill="#b9b4ad" ${O}/>
      <path d="M62 96 Q86 62 126 60" fill="none" stroke="#e2ded8" stroke-width="10" stroke-linecap="round"/>
      <path d="M150 120 l18 22 l-10 24 M70 160 l16 14" fill="none" stroke="#8d8880" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M24 214 q16 -22 36 -6 q14 -20 30 0" fill="#6cc05b" ${THIN}/>`),
  },
  {
    id: 'bigleaf', ...BOX.middle, open: 'lift', at: [0.5, 0.58],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="212" rx="112" ry="16" fill="#62b455"/>
      <path d="M120 216 Q112 180 120 150" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
      <path d="M120 216 Q112 180 120 150" fill="none" stroke="#3f9a4e" stroke-width="8" stroke-linecap="round"/>
      <path d="M120 214 Q80 206 62 180 Q100 178 120 214 Z M120 214 Q160 206 178 180 Q140 178 120 214 Z" fill="#4fa860" ${THIN}/>`),
    coverSvg: svg(240, 230, `
      <path d="M120 8 Q238 56 218 168 Q204 226 120 222 Q36 226 22 168 Q2 56 120 8 Z" fill="#35c2b8" ${O}/>
      <path d="M120 26 V206 M120 78 L70 56 M120 78 L170 56 M120 124 L52 102 M120 124 L188 102 M120 170 L60 156 M120 170 L180 156"
        fill="none" stroke="#1f968d" stroke-width="6" stroke-linecap="round"/>`),
  },
  {
    id: 'riverreeds', ...BOX.right, open: 'squash', at: [0.5, 0.56],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="210" rx="108" ry="18" fill="#4fb6d8"/>
      <path d="M60 206 q20 -10 40 0 M140 214 q20 -10 40 0" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/>`),
    coverSvg: svg(240, 230, `
      <path d="M14 222 Q8 110 60 86 Q120 66 180 86 Q232 110 226 222 Z" fill="#6cc05b" ${O}/>
      ${reedClump([44, 84, 122, 160, 198], [40, 8, 30, 4, 44], [-8, -2, 0, 4, 8], '#8fd67c')}`),
  },
];

// --------------------------------------------------------------- ocean ---
const starfish = (x, y, c = '#ff9838') => `<path d="M${x} ${y - 18} l5 12 13 1 -10 8 3 13 -11 -7 -11 7 3 -13 -10 -8 13 -1 Z" fill="${c}" ${THIN}/>`;
const oceanBackground = stage(`
  <rect width="1180" height="820" fill="#a8e6ff"/>
  ${cloud(30, 175, 0.78)}${cloud(965, 145, 0.72)}
  <circle cx="595" cy="92" r="48" fill="#ffd23f" ${O}/>
  <path d="M-10 278 Q295 256 590 278 T1190 278 V830 H-10 Z" fill="#57c0eb" ${O}/>
  <g fill="none" stroke="#b9eeff" stroke-width="7" stroke-linecap="round">
    <path d="M40 330 q32 -16 64 0 t64 0"/><path d="M510 318 q32 -16 64 0 t64 0"/>
    <path d="M970 336 q32 -16 64 0 t64 0"/><path d="M340 490 q28 -14 56 0 t56 0"/>
    <path d="M740 468 q28 -14 56 0 t56 0"/>
  </g>
  <path d="M-10 618 Q590 590 1190 618 V830 H-10 Z" fill="#f7dd9c" ${O}/>
  ${starfish(395, 588, '#ff7fb0')}${starfish(785, 594, '#ff9838')}${starfish(1126, 650, '#ef5350')}
  <circle cx="48" cy="660" r="10" fill="#fff6e3" ${THIN}/><circle cx="430" cy="650" r="8" fill="#ffb3c7" ${THIN}/>
`);

const oceanSpots = [
  {
    id: 'sandcastle', ...BOX.topLeft, open: 'swing-left', origin: '31% 72%', at: [0.5, 0.68],
    backSvg: svg(260, 245, `
      <rect x="24" y="96" width="212" height="146" rx="8" fill="#f3c978" ${O}/>
      <rect x="24" y="64" width="52" height="46" fill="#f3c978" ${O}/>
      <rect x="104" y="42" width="52" height="68" fill="#f3c978" ${O}/>
      <rect x="184" y="64" width="52" height="46" fill="#f3c978" ${O}/>
      <path d="M130 42 V10 L166 22 L130 32" fill="#ef5350" ${THIN}/>
      <path d="M78 242 V154 Q78 112 130 112 Q182 112 182 154 V242 Z" fill="#6b4a2b" ${O}/>`),
    coverSvg: svg(260, 245, `
      <path d="M80 242 V156 Q80 116 130 116 Q180 116 180 156 V242 Z" fill="#c98a4b" ${O}/>
      <path d="M108 122 V240 M152 122 V240 M82 178 H178" fill="none" stroke="#8a5a2e" stroke-width="6"/>
      <circle cx="164" cy="184" r="7" fill="#ffd23f" ${THIN}/>`),
  },
  {
    id: 'chest', ...BOX.topRight, open: 'lift', origin: '50% 54%', at: [0.5, 0.58],
    backSvg: svg(260, 245, `
      <rect x="26" y="114" width="208" height="126" rx="12" fill="#a8703f" ${O}/>
      <rect x="44" y="114" width="172" height="46" fill="#4a2f1c"/>
      <rect x="64" y="114" width="18" height="126" fill="#ffd23f" ${THIN}/>
      <rect x="178" y="114" width="18" height="126" fill="#ffd23f" ${THIN}/>
      <rect x="112" y="156" width="36" height="34" rx="8" fill="#ffd23f" ${THIN}/>`),
    coverSvg: svg(260, 245, `
      <path d="M22 124 Q24 44 130 44 Q236 44 238 124 Z" fill="#c4864b" ${O}/>
      <path d="M72 52 V124 M188 52 V124" fill="none" stroke="#ffd23f" stroke-width="16"/>
      <path d="M22 124 H238" fill="none" ${O}/>`),
  },
  {
    id: 'shell', ...BOX.left, open: 'lift', origin: '50% 80%', at: [0.5, 0.58],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="208" rx="108" ry="18" fill="#46a8d4"/>
      <path d="M30 198 Q120 144 210 198 Q170 222 120 222 Q70 222 30 198 Z" fill="#ffd9e6" ${O}/>`),
    coverSvg: svg(240, 230, `
      <path d="M20 184 Q14 78 68 48 Q120 20 172 48 Q226 78 220 184 Q170 212 120 212 Q70 212 20 184 Z" fill="#ff9dbb" ${O}/>
      <path d="M120 206 L52 68 M120 206 L88 46 M120 206 L120 38 M120 206 L152 46 M120 206 L188 68" fill="none" stroke="#e57699" stroke-width="6" stroke-linecap="round"/>`),
  },
  {
    id: 'coral', ...BOX.middle, open: 'part', at: [0.5, 0.56],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="212" rx="110" ry="16" fill="#46a8d4"/>
      <path d="M62 214 Q68 144 120 132 Q172 144 178 214 Z" fill="#7c56b8"/>`),
    coverSvg: [
      svg(240, 230, `<path d="M26 218 Q18 144 42 110 Q28 74 52 60 Q72 52 78 88 Q92 40 116 48 Q134 56 124 108 Q138 158 128 218 Z" fill="#ff7a6b" ${O}/>
        <circle cx="60" cy="148" r="8" fill="#ffd23f" ${THIN}/><circle cx="96" cy="116" r="8" fill="#ffd23f" ${THIN}/>`),
      svg(240, 230, `<path d="M214 218 Q222 144 198 110 Q212 74 188 60 Q168 52 162 88 Q148 40 124 48 Q106 56 116 108 Q102 158 112 218 Z" fill="#ff9838" ${O}/>
        <circle cx="176" cy="150" r="8" fill="#fff6e3" ${THIN}/><circle cx="144" cy="116" r="8" fill="#fff6e3" ${THIN}/>`),
    ],
  },
  {
    id: 'kelp', ...BOX.right, open: 'part', at: [0.5, 0.56],
    backSvg: svg(240, 230, `
      <ellipse cx="120" cy="210" rx="108" ry="18" fill="#46a8d4"/>
      <circle cx="84" cy="134" r="10" fill="#d9f4ff" ${THIN}/><circle cx="152" cy="96" r="13" fill="#d9f4ff" ${THIN}/>`),
    coverSvg: [
      svg(240, 230, `<path d="M24 222 Q6 164 34 114 Q16 62 46 20 Q74 44 68 96 Q88 54 108 26 Q132 76 116 144 Q128 186 124 222 Z" fill="#35c2b8" ${O}/>
        <path d="M46 42 Q34 114 54 210 M98 54 Q88 126 98 210" fill="none" stroke="#1f968d" stroke-width="6" stroke-linecap="round"/>`),
      svg(240, 230, `<path d="M216 222 Q234 164 206 114 Q224 62 194 20 Q166 44 172 96 Q152 54 132 26 Q108 76 124 144 Q112 186 116 222 Z" fill="#5cc46a" ${O}/>
        <path d="M194 42 Q206 114 186 210 M142 54 Q152 126 142 210" fill="none" stroke="#3f9a4e" stroke-width="6" stroke-linecap="round"/>`),
    ],
  },
];

export const SCENES = [
  { id: 'farm', background: farmBackground, spots: farmSpots, hiders: ['cow', 'pig', 'sheep', 'duck', 'rooster', 'horse'] },
  { id: 'jungle', background: jungleBackground, spots: jungleSpots, hiders: ['monkey', 'lion', 'snake', 'frog', 'parrot', 'elephant'] },
  { id: 'ocean', background: oceanBackground, spots: oceanSpots, hiders: ['fish', 'crab', 'whale', 'octopus', 'turtle', 'duck'] },
];

/** Every inline SVG string in the scenes, for checks. */
export function allSvgs() {
  const out = [];
  for (const sc of SCENES) {
    out.push([`${sc.id}/background`, sc.background]);
    for (const sp of sc.spots) {
      out.push([`${sc.id}/${sp.id}/back`, sp.backSvg]);
      [].concat(sp.coverSvg).forEach((c, i) => out.push([`${sc.id}/${sp.id}/cover${i}`, c]));
    }
  }
  return out;
}
