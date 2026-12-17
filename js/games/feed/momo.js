// Feed Momo pictures: Momo in parts (so the game can move them), the picnic
// scene, the thought bubble and the menu card. These only build strings.
//
// Momo is the same character as assets/svg/ui/momo.svg. Every moving part is
// drawn around (0, 0) inside a <g transform="translate(...)">, so a CSS transform
// on the inner group turns or scales it about the right point in every browser.

const INK = '#3b2a20';
const O = `stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
const THIN = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

/** Where Momo's box sits on the stage. The SVG is 200 units wide, so 1 unit = MOMO.size / 200. */
export const MOMO = { x: 590, y: 230, size: 540, mouth: { x: 100, y: 146 }, eyes: [{ x: 74, y: 90 }, { x: 126, y: 90 }] };

const eye = (x) => `<g transform="translate(${x} 90)">
    <circle r="17" fill="#fff"/>
    <g class="m-pupil"><circle cy="1" r="8" fill="${INK}" stroke="none"/><circle cx="3" cy="-3" r="3" fill="#fff" stroke="none"/></g>
    <g class="m-lid"><circle r="17" fill="#9b6be0"/><path d="M-12 4 Q0 12 12 4" fill="none"/></g>
  </g>`;

export const momoSvg = () => `<svg viewBox="0 0 200 200" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
  <ellipse cx="74" cy="186" rx="18" ry="9" fill="#7c4fc4"/><ellipse cx="126" cy="186" rx="18" ry="9" fill="#7c4fc4"/>
  <path d="M62 52 L50 22 L82 42 Z" fill="#ffd23f"/><path d="M138 52 L150 22 L118 42 Z" fill="#ffd23f"/>
  <g transform="translate(100 184)"><g class="m-body">
    <g transform="translate(-72 -62)"><g class="m-arm m-arm-l"><ellipse rx="12" ry="18" fill="#9b6be0"/></g></g>
    <g transform="translate(72 -62)"><g class="m-arm m-arm-r"><ellipse rx="12" ry="18" fill="#9b6be0"/></g></g>
    <ellipse cx="0" cy="-72" rx="78" ry="72" fill="#9b6be0"/>
    <clipPath id="feedBodyClip"><ellipse cx="0" cy="-72" rx="76.7" ry="70.7"/></clipPath>
    <g clip-path="url(#feedBodyClip)"><g transform="translate(0 -34)"><g class="m-tummy"><ellipse rx="46" ry="26" fill="#c3a4f2" stroke="none"/></g></g></g>
  </g></g>
  <ellipse cx="46" cy="66" rx="9" ry="15" fill="#fff" stroke="none" opacity=".35" transform="rotate(35 46 66)"/>
  <g class="m-eyes" stroke-width="2">${eye(74)}${eye(126)}</g>
  <g transform="translate(100 121)">
    <path class="m-smile" d="M-36 2 Q0 36 36 2" fill="none" stroke-width="3.4"/>
    <g class="m-jaw">
      <path d="M-47 -2 Q-44 52 0 54 Q44 52 47 -2 Z" fill="#7a2c3d"/>
      <path d="M-24 40 Q0 16 24 40 Q14 51 0 51 Q-14 51 -24 40 Z" fill="#ff7fb0" stroke="none"/>
      <path d="M-28 -1 l9 13 l9 -13 Z M10 -1 l9 13 l9 -13 Z" fill="#fff" stroke-width="1.8"/>
    </g>
    <g class="m-bleh">
      <path d="M-30 6 Q0 -6 30 6" fill="none" stroke-width="3.4"/>
      <path d="M-13 3 Q-16 40 0 42 Q16 40 13 3 Z" fill="#ff7fb0"/><path d="M0 8 V28" fill="none" stroke-width="1.8"/>
    </g>
  </g>
</svg>`;

/** The cloud Momo thinks in. The wanted food's picture is laid over its middle. */
export const bubbleSvg = () => `<svg viewBox="0 0 220 260">
  <path d="M60 176 Q20 176 20 140 Q4 122 20 100 Q12 62 50 56 Q62 18 104 28 Q140 8 164 40 Q204 44 198 86 Q218 108 198 132 Q204 172 162 174 Q140 194 112 180 Q88 194 60 176 Z" fill="#fff" ${O}/>
  <circle cx="150" cy="214" r="13" fill="#fff" ${THIN}/><circle cx="166" cy="242" r="8" fill="#fff" ${THIN}/>
</svg>`;

export const burpSvg = () => `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="rgba(255,255,255,.45)" stroke="#fff" stroke-width="5"/>
  <ellipse cx="34" cy="32" rx="8" ry="13" fill="#fff" opacity=".9" transform="rotate(30 34 32)"/></svg>`;

const cloud = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#ffffff"><rect x="0" y="34" width="200" height="56" rx="28"/><circle cx="70" cy="40" r="40"/><circle cx="125" cy="46" r="30"/></g>`;
const tuft = (x, y, c = '#5cc46a') => `<path d="M${x} ${y} l-10 -24 l12 14 l4 -24 l6 24 l12 -16 l-8 26 Z" fill="${c}" ${THIN}/>`;
const flower = (x, y, c) => `<path d="M${x} ${y + 26} V${y}" fill="none" ${THIN}/><circle cx="${x}" cy="${y}" r="11" fill="${c}" ${THIN}/><circle cx="${x}" cy="${y}" r="4" fill="#ffd23f"/>`;
const plate = ({ x, y }) => `<ellipse cx="${x}" cy="${y + 8}" rx="100" ry="96" fill="rgba(59,42,32,.14)"/>
  <circle cx="${x}" cy="${y}" r="96" fill="#ffffff" ${O}/><circle cx="${x}" cy="${y}" r="70" fill="none" stroke="#dfe9f2" stroke-width="5"/>`;

/** A picnic: a blanket on the grass with one plate per table slot, and a spot for Momo. */
export const sceneSvg = (slots) => `<svg viewBox="0 0 1180 820" preserveAspectRatio="none">
  <defs><pattern id="feedCheck" width="80" height="80" patternUnits="userSpaceOnUse">
    <rect width="80" height="80" fill="#ffe3e0"/><rect width="40" height="40" fill="#ff9d94"/><rect x="40" y="40" width="40" height="40" fill="#ff9d94"/></pattern></defs>
  <rect width="1180" height="820" fill="#bfe6ff"/>
  ${cloud(420, 10, 0.8)}${cloud(900, 40, 0.6)}
  <path d="M-10 150 Q150 70 330 130 Q520 60 720 126 Q940 60 1190 140 V830 H-10 Z" fill="#a5e08f" ${O}/>
  <path d="M-10 250 Q300 200 600 236 Q900 196 1190 240 V830 H-10 Z" fill="#8fd67c" stroke="none"/>
  ${flower(660, 300, '#ff7fb0')}${flower(1100, 330, '#ffffff')}${flower(1040, 760, '#ffd23f')}${flower(720, 770, '#ff7fb0')}
  ${tuft(600, 420)}${tuft(1090, 520)}${tuft(690, 250)}${tuft(980, 290)}
  <path d="M150 158 Q270 146 392 160 Q404 330 398 506 Q520 498 622 510 Q634 640 624 772 Q380 786 142 770 Q130 460 150 158 Z" fill="url(#feedCheck)" ${O}/>
  ${slots.map(plate).join('')}
  <ellipse cx="860" cy="742" rx="190" ry="26" fill="rgba(59,42,32,.18)"/>
</svg>`;

export const CARD_HTML = `<svg viewBox="0 0 200 200">
  <g class="bob" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M78 66 L70 40 L96 56 Z" fill="#ffd23f"/><path d="M162 66 L170 40 L144 56 Z" fill="#ffd23f"/>
    <ellipse cx="120" cy="124" rx="70" ry="64" fill="#9b6be0"/>
    <circle cx="96" cy="100" r="15" fill="#fff" stroke-width="4"/><circle cx="144" cy="100" r="15" fill="#fff" stroke-width="4"/>
    <circle cx="92" cy="98" r="7" fill="${INK}" stroke="none"/><circle cx="140" cy="98" r="7" fill="${INK}" stroke="none"/>
    <circle cx="94" cy="95" r="2.5" fill="#fff" stroke="none"/><circle cx="142" cy="95" r="2.5" fill="#fff" stroke="none"/>
    <path d="M80 126 Q84 172 120 174 Q156 172 160 126 Z" fill="#7a2c3d"/>
    <path d="M100 162 Q120 142 140 162 Q130 171 120 171 Q110 171 100 162 Z" fill="#ff7fb0" stroke="none"/>
    <path d="M96 127 l8 12 l8 -12 Z M128 127 l8 12 l8 -12 Z" fill="#fff" stroke-width="3"/>
  </g>
  <g class="bob b2" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M44 44 C34 34 12 38 12 64 C12 87 29 100 44 95 C59 100 76 87 76 64 C76 38 54 34 44 44 Z" fill="#ef5350"/>
    <path d="M44 44 Q44 32 49 24" fill="none"/><path d="M49 30 Q60 18 72 26 Q62 40 49 30 Z" fill="#5cc46a"/>
    <ellipse cx="26" cy="60" rx="4.5" ry="8" fill="#fff" stroke="none" opacity=".75" transform="rotate(20 26 60)"/>
  </g>
  <g class="twinkle" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M176 20 v20 M166 30 h20"/><path d="M28 150 v16 M20 158 h16"/></g></svg>`;

/** Every inline SVG string, for checks. */
export const allSvgs = (slots) => [['momo', momoSvg()], ['bubble', bubbleSvg()], ['burp', burpSvg()], ['scene', sceneSvg(slots)], ['card', CARD_HTML]];
