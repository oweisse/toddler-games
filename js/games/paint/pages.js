// Pictures drawn for Paint and Stamp: coloring-page outlines, shape stamps, pots, sponge, menu card.
// Every string is a complete SVG (with xmlns and a size) so it works both inline and as an image for the canvas.
const INK = '#3b2a20';
const NS = 'xmlns="http://www.w3.org/2000/svg"';

// --- Coloring pages: big outlines on the 1180 x 820 board, kept between the two button columns ---
const page = (body) => `<svg ${NS} width="1180" height="820" viewBox="0 0 1180 820" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const PAGE_SVG = {
  fish: page(`<ellipse cx="560" cy="420" rx="230" ry="170"/>
    <path d="M790 420 L905 295 Q872 420 905 545 Z"/>
    <path d="M500 256 Q570 150 660 267"/>
    <path d="M520 587 Q580 668 640 579"/>
    <path d="M580 370 Q660 420 580 480"/>
    <circle cx="430" cy="380" r="30"/><circle cx="424" cy="380" r="11" fill="${INK}"/>
    <path d="M352 460 Q385 480 410 462"/>
    <circle cx="318" cy="210" r="24"/><circle cx="372" cy="130" r="15"/>`),
  car: page(`<path d="M290 560 V450 Q290 410 330 410 H850 Q890 410 890 450 V560 H835 A85 85 0 0 0 665 560 H515 A85 85 0 0 0 345 560 Z"/>
    <path d="M400 410 L448 292 Q456 276 474 276 H690 Q708 276 716 292 L780 410"/>
    <path d="M472 386 L500 316 H570 V386 Z"/><path d="M604 316 H684 L716 386 H604 Z"/>
    <circle cx="430" cy="572" r="62"/><circle cx="430" cy="572" r="20"/>
    <circle cx="750" cy="572" r="62"/><circle cx="750" cy="572" r="20"/>
    <circle cx="848" cy="462" r="18"/><path d="M560 450 H600"/>`),
  house: page(`<path d="M370 380 V720 H810 V380"/>
    <path d="M330 380 L590 130 L850 380 Z"/>
    <path d="M700 236 V160 H770 V303"/>
    <path d="M540 720 V580 Q540 540 590 540 Q640 540 640 580 V720"/><circle cx="618" cy="640" r="7" fill="${INK}"/>
    <rect x="410" y="440" width="96" height="96" rx="10"/><path d="M458 440 V536 M410 488 H506"/>
    <rect x="674" y="440" width="96" height="96" rx="10"/><path d="M722 440 V536 M674 488 H770"/>
    <circle cx="590" cy="290" r="38"/>`),
  cat: page(`<ellipse cx="590" cy="450" rx="250" ry="220"/>
    <path d="M392 316 L380 140 L520 239"/><path d="M788 316 L800 140 L660 239"/>
    <circle cx="500" cy="410" r="32"/><circle cx="500" cy="410" r="12" fill="${INK}"/>
    <circle cx="680" cy="410" r="32"/><circle cx="680" cy="410" r="12" fill="${INK}"/>
    <path d="M568 482 H612 L590 508 Z" fill="${INK}"/>
    <path d="M590 508 V532 M590 532 Q560 568 524 542 M590 532 Q620 568 656 542"/>
    <path d="M450 492 L318 470 M450 522 L318 540 M730 492 L862 470 M730 522 L862 540"/>`),
};

// --- Shape stamps: thick dark outline, flat fill, one highlight ---
const shape = (body) => `<svg ${NS} width="200" height="200" viewBox="0 0 200 200" stroke="${INK}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const shine = (d) => `<path d="${d}" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="9"/>`;

export const SHAPE_SVG = {
  star: shape(`<path d="M100 14 L125 70 L186 77 L141 118 L153 178 L100 148 L47 178 L59 118 L14 77 L75 70 Z" fill="#ffd23f"/>${shine('M82 84 L92 62')}`),
  heart: shape(`<path d="M100 178 C40 136 14 100 14 66 C14 36 36 18 60 18 C78 18 92 28 100 44 C108 28 122 18 140 18 C164 18 186 36 186 66 C186 100 160 136 100 178 Z" fill="#ef5350"/>${shine('M44 70 Q44 46 62 42')}`),
  circle: shape(`<circle cx="100" cy="100" r="82" fill="#4a9df0"/>${shine('M48 92 Q54 56 86 46')}`),
  flower: shape(`<g fill="#ff7fb0"><circle cx="100" cy="46" r="32"/><circle cx="151" cy="83" r="32"/><circle cx="132" cy="144" r="32"/><circle cx="68" cy="144" r="32"/><circle cx="49" cy="83" r="32"/></g>
    <circle cx="100" cy="102" r="28" fill="#ffd23f"/>`),
  moon: shape(`<path d="M128 16 A86 86 0 1 0 184 128 A66 66 0 0 1 128 16 Z" fill="#ffe27a"/>${shine('M44 96 Q46 66 68 50')}`),
  cloud: shape(`<path d="M52 158 A38 38 0 0 1 44 84 A46 46 0 0 1 124 58 A40 40 0 0 1 166 100 A30 30 0 0 1 156 158 Z" fill="#bfe6ff"/>${shine('M62 96 Q70 76 90 74')}`),
};

// --- Buttons ---
const btn = (body) => `<svg ${NS} viewBox="0 0 100 100" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const BUCKET = 'M12 34 L20 86 Q21 94 30 94 H70 Q79 94 80 86 L88 34';

/** A bucket full of paint in one color. */
export const potSvg = (color) => btn(`<path d="${BUCKET} Z" fill="${color}"/>
  <path d="M26 52 L29 76" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="7"/>
  <ellipse cx="50" cy="32" rx="40" ry="16" fill="${color}"/>
  <ellipse cx="50" cy="32" rx="27" ry="8" fill="rgba(255,255,255,.4)" stroke="none"/>
  <path d="M8 30 Q50 -22 92 30" fill="none" stroke-width="4"/>`);

/** The rainbow bucket: six stripes. */
export const rainbowPotSvg = () => {
  const colors = ['#ef5350', '#ff9838', '#ffd23f', '#5cc46a', '#4a9df0', '#9b6be0'];
  const top = (i) => 12 + (76 * i) / 6, bot = (i) => 21 + (58 * i) / 6;
  const stripes = colors.map((c, i) => `<path d="M${top(i)} 34 L${bot(i)} 93 H${bot(i + 1)} L${top(i + 1)} 34 Z" fill="${c}" stroke="none"/>`).join('');
  return btn(`${stripes}<path d="${BUCKET} Z" fill="none"/>
    <ellipse cx="50" cy="32" rx="40" ry="16" fill="#fff"/>
    <g stroke="none"><circle cx="30" cy="31" r="6" fill="#ef5350"/><circle cx="44" cy="37" r="6" fill="#ffd23f"/><circle cx="57" cy="28" r="6" fill="#5cc46a"/><circle cx="70" cy="34" r="6" fill="#4a9df0"/></g>
    <path d="M8 30 Q50 -22 92 30" fill="none" stroke-width="4"/>`);
};

export const SPONGE_SVG = btn(`<rect x="10" y="36" width="76" height="54" rx="14" fill="#ffd23f"/>
  <g fill="#e8a91c" stroke="none"><circle cx="30" cy="56" r="7"/><circle cx="56" cy="50" r="5"/><circle cx="70" cy="70" r="7"/><circle cx="44" cy="76" r="5"/></g>
  <path d="M22 46 H40" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="6"/>
  <g fill="#eaf7ff" stroke="#4a9df0" stroke-width="3.5"><circle cx="30" cy="22" r="13"/><circle cx="56" cy="14" r="9"/><circle cx="78" cy="26" r="11"/></g>
  <g fill="#fff" stroke="none"><circle cx="26" cy="18" r="3.5"/><circle cx="75" cy="22" r="3"/></g>`);

// --- Menu card: a brush painting a rainbow wave, and a star stamp ---
export const CARD_SVG = `<svg viewBox="0 0 200 200">
  <g fill="none" stroke-linecap="round" stroke-width="20">
    <path d="M22 96 Q52 56 82 96 T132 104" stroke="#ef5350"/>
    <path d="M22 122 Q52 82 82 122 T126 130" stroke="#ffd23f"/>
    <path d="M22 148 Q52 108 82 148 T120 156" stroke="#4a9df0"/>
  </g>
  <g class="bob"><g transform="rotate(38 150 60)">
    <rect x="139" y="-22" width="22" height="78" rx="11" fill="#ff9838" stroke="#3b2a20" stroke-width="6"/>
    <rect x="134" y="50" width="32" height="24" rx="5" fill="#cfd6e4" stroke="#3b2a20" stroke-width="6"/>
    <path d="M134 74 H166 Q170 100 150 122 Q130 100 134 74 Z" fill="#4a9df0" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/>
  </g></g>
  <g class="bob b2"><path d="M52 14 L62 34 L84 37 L68 52 L72 74 L52 63 L32 74 L36 52 L20 37 L42 34 Z" fill="#ffd23f" stroke="#3b2a20" stroke-width="6" stroke-linejoin="round"/></g>
  <g class="twinkle" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M170 150 v22 M159 161 h22"/><path d="M104 22 v16 M96 30 h16"/></g></svg>`;

// --- Picture buttons: a small copy of each outline, an empty sheet, and the mirror board ---
const thumb = (body) => `<svg ${NS} viewBox="0 0 100 100" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
export const CHOICE_SVG = {
  none: thumb(`<rect x="22" y="16" width="56" height="68" rx="8" fill="#fff"/>`),
  mirror: thumb(`<path d="M50 14 V86" stroke-dasharray="6 9"/><path d="M42 50 Q24 18 14 36 Q8 52 30 54 Q12 64 22 80 Q36 84 42 50 Z" fill="#ff9dbb"/><path d="M58 50 Q76 18 86 36 Q92 52 70 54 Q88 64 78 80 Q64 84 58 50 Z" fill="#ff9dbb"/>`),
};
export const SWAP_SVG = btn(`<circle cx="50" cy="50" r="40" fill="#fff"/>
  <path d="M72 44 A24 24 0 1 0 65 68" fill="none" stroke="#ff9838" stroke-width="9"/>
  <path d="M58 44 H76 V26" fill="none" stroke="#ff9838" stroke-width="8"/>`);

export const SAVE_SVG = btn(`<rect x="12" y="26" width="76" height="54" rx="14" fill="#fff"/>
  <path d="M34 26 L40 16 H60 L66 26" fill="#fff"/>
  <circle cx="50" cy="54" r="16" fill="#4a9df0"/><circle cx="45" cy="49" r="5" fill="#fff" stroke="none"/>
  <circle cx="74" cy="38" r="4" fill="#ef5350" stroke="none"/>`);

/** A coloring page shrunk to button size (the page's own SVG, with thicker lines so it still reads). */
export const pageThumb = (id) => PAGE_SVG[id].replace('width="1180" height="820"', '').replace('viewBox="0 0 1180 820"', 'viewBox="130 0 920 820"').replace('stroke-width="10"', 'stroke-width="46"');
