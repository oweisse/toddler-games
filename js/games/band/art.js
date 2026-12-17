// Code-drawn pictures for Animal Band: the dancing bear, the instruments, the song button, the menu card.
// Same flat style as the rest of the app: thick dark outline, flat fills, shared eye design.
const INK = '#3b2a20';
const FUR = '#b5763c', CREAM = '#f2cfa5';

export const BAR_COLORS = ['#ef5350', '#ff9838', '#ffd23f', '#5cc46a', '#35c2b8', '#4a9df0', '#9b6be0', '#ff7fb0'];

const eye = (cx, cy) => `<g class="bd-eye" stroke-width="4"><circle cx="${cx}" cy="${cy}" r="13" fill="#fff"/>
  <circle cx="${cx + 1.5}" cy="${cy + 1}" r="7.2" fill="${INK}" stroke="none"/><circle cx="${cx + 4.5}" cy="${cy - 3}" r="2.6" fill="#fff" stroke="none"/></g>`;
// A limb is a fat rounded line drawn twice: dark underneath, fur on top.
const limb = (cls, d, w = 30) => `<g class="${cls}"><path d="${d}" fill="none" stroke-width="${w + 12}"/><path d="${d}" fill="none" stroke="${FUR}" stroke-width="${w}"/></g>`;

/** The dancer. Parts have their own classes so CSS can swing arms, kick legs and nod the head. */
export const BEAR_SVG = `<svg class="bd-bear" viewBox="0 0 240 300" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
  ${limb('bd-leg bd-legL', 'M98 232 L92 272')}
  ${limb('bd-leg bd-legR', 'M142 232 L148 272')}
  ${limb('bd-arm bd-armL', 'M74 160 L44 204', 26)}
  ${limb('bd-arm bd-armR', 'M166 160 L196 204', 26)}
  <g class="bd-body">
    <ellipse cx="120" cy="192" rx="60" ry="62" fill="${FUR}"/>
    <ellipse cx="120" cy="202" rx="36" ry="38" fill="${CREAM}" stroke="none"/>
    <path d="M120 150 L96 136 L96 164 Z M120 150 L144 136 L144 164 Z" fill="#ef5350" stroke-width="5"/>
    <circle cx="120" cy="150" r="8" fill="#ffd23f" stroke-width="5"/>
  </g>
  <g class="bd-head">
    <circle cx="76" cy="44" r="22" fill="${FUR}"/><circle cx="76" cy="44" r="10" fill="${CREAM}" stroke="none"/>
    <circle cx="164" cy="44" r="22" fill="${FUR}"/><circle cx="164" cy="44" r="10" fill="${CREAM}" stroke="none"/>
    <circle cx="120" cy="84" r="58" fill="${FUR}"/>
    <ellipse cx="120" cy="106" rx="28" ry="21" fill="${CREAM}" stroke="none"/>
    <circle cx="80" cy="104" r="9" fill="#ff9dbb" stroke="none"/><circle cx="160" cy="104" r="9" fill="#ff9dbb" stroke="none"/>
    <ellipse cx="120" cy="96" rx="10" ry="7" fill="${INK}" stroke="none"/>
    <path class="bd-smile" d="M106 108 Q120 124 134 108" fill="none" stroke-width="5"/>
    <ellipse class="bd-ooh" cx="120" cy="114" rx="8" ry="9" fill="${INK}" stroke="none"/>
    ${eye(98, 76)}${eye(142, 76)}
  </g>
</svg>`;

export const drumSvg = (color, rim) => `<svg viewBox="0 0 130 120" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
  <path d="M10 40 V84 Q65 116 120 84 V40 Z" fill="${color}"/>
  <path d="M10 60 L32 92 L54 66 L76 98 L98 66 L120 84" fill="none" stroke="${rim}" stroke-width="5"/>
  <ellipse class="bd-skin" cx="65" cy="40" rx="55" ry="24" fill="#fff6e3"/>
  <ellipse cx="65" cy="40" rx="30" ry="12" fill="rgba(59,42,32,.08)" stroke="none"/></svg>`;

export const CYMBAL_SVG = `<svg viewBox="0 0 130 135" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
  <path d="M65 44 V124 M40 130 L65 112 L90 130" fill="none" stroke-width="7"/>
  <g class="bd-plate"><ellipse cx="65" cy="42" rx="58" ry="17" fill="#ffd23f"/>
  <ellipse cx="65" cy="38" rx="16" ry="7" fill="#ffe680"/><path d="M22 44 Q40 54 62 55" fill="none" stroke="#e6a800" stroke-width="4"/></g></svg>`;

export const TRIANGLE_SVG = `<svg viewBox="0 0 100 120" stroke-linejoin="round" stroke-linecap="round" fill="none">
  <path d="M50 0 V22" stroke="${INK}" stroke-width="4"/>
  <path d="M40 104 H12 L50 24 L88 104 H62" stroke="${INK}" stroke-width="17"/>
  <path d="M40 104 H12 L50 24 L88 104 H62" stroke="#dfe5ee" stroke-width="7"/>
  <g class="bd-beater"><path d="M72 46 L94 20" stroke="${INK}" stroke-width="12"/><path d="M72 46 L94 20" stroke="#ff9838" stroke-width="4"/></g></svg>`;

export const BASS_SVG = `<svg viewBox="0 0 90 170" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
  <rect x="38" y="14" width="14" height="72" rx="5" fill="#7a4a22"/>
  <circle cx="45" cy="13" r="10" fill="#7a4a22"/>
  <path d="M45 62 C22 62 16 84 28 98 C4 108 4 164 45 164 C86 164 86 108 62 98 C74 84 68 62 45 62 Z" fill="#e08a37"/>
  <path d="M28 126 q-6 10 2 18 M62 126 q6 10 -2 18" fill="none" stroke-width="4"/>
  <path class="bd-string" d="M45 18 V146" fill="none" stroke="#fff6e3" stroke-width="3"/>
  <rect x="34" y="144" width="22" height="7" rx="3" fill="#7a4a22" stroke-width="4"/></svg>`;

// Points left: bell on the left, mouthpiece on the right.
export const TRUMPET_SVG = `<svg viewBox="0 0 110 64" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
  <rect x="56" y="12" width="9" height="16" rx="3" fill="#fff6e3"/><rect x="69" y="12" width="9" height="16" rx="3" fill="#fff6e3"/><rect x="82" y="12" width="9" height="16" rx="3" fill="#fff6e3"/>
  <path d="M5 8 Q26 28 44 28 H100 V40 H44 Q26 40 5 60 Z" fill="#ffd23f"/>
  <path d="M52 40 Q52 54 70 54 Q88 54 88 40" fill="none"/>
  <rect x="99" y="26" width="8" height="16" rx="3" fill="#ffe680"/></svg>`;

export const SONG_SVG = `<svg viewBox="0 0 130 130"><circle class="bd-disc" cx="65" cy="65" r="60" fill="#fff" stroke="${INK}" stroke-width="6"/>
  <g stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
  <path d="M52 88 V40 L94 30 V78" fill="none" stroke-width="7"/><path d="M52 40 L94 30 V42 L52 52 Z" fill="${INK}"/>
  <ellipse cx="41" cy="90" rx="14" ry="11" fill="#9b6be0" transform="rotate(-18 41 90)"/>
  <ellipse cx="83" cy="80" rx="14" ry="11" fill="#9b6be0" transform="rotate(-18 83 80)"/></g></svg>`;

export const STAR_SVG = `<svg viewBox="0 0 100 100"><path d="M50 6 L62 36 L94 38 L69 59 L77 91 L50 73 L23 91 L31 59 L6 38 L38 36 Z" fill="#ffd23f" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></svg>`;

export const CARD_SVG = `<svg viewBox="0 0 200 200" stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
  ${BAR_COLORS.slice(0, 6).map((c, i) => `<rect x="${14 + i * 30}" y="${96 + i * 8}" width="24" height="${92 - i * 8}" rx="8" fill="${c}"/>`).join('')}
  <g class="bob"><path d="M92 62 V22 L128 14 V54" fill="none" stroke-width="7"/><path d="M92 22 L128 14 V24 L92 32 Z" fill="${INK}"/>
  <ellipse cx="82" cy="64" rx="12" ry="9" fill="#fff" transform="rotate(-18 82 64)"/><ellipse cx="118" cy="56" rx="12" ry="9" fill="#fff" transform="rotate(-18 118 56)"/></g>
  <g class="bob b2"><path d="M168 78 V44" fill="none" stroke-width="7"/><path d="M168 44 Q186 48 184 64" fill="none" stroke-width="6"/><ellipse cx="158" cy="80" rx="12" ry="9" fill="#fff" transform="rotate(-18 158 80)"/></g>
  <g class="twinkle" stroke="#fff"><path d="M34 34 v22 M23 45 h22"/><path d="M176 122 v16 M168 130 h16"/></g></svg>`;
