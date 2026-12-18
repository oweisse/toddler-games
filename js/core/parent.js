// The grown-ups' screen, and the two-corner hold that opens it.
import { W, H } from './stage.js';
import { GAME_INFO } from '../data/gameinfo.js';

const ZONE = 130, HOLD_MS = 3000;
const inTR = (p) => p.x > W - ZONE && p.y < ZONE;
const inBL = (p) => p.x < ZONE && p.y > H - ZONE;

const LEVEL_HE = {
  easy: 'קל', normal: 'רגיל', harder: 'קשה יותר',
  find: 'מוצאים', 'hide again': 'מתחבאים שוב',
  free: 'חופשי', 'momo asks': 'מומו מבקש', 'momo counts': 'מומו סופר',
  Band: 'להקה', 'Freeze dance': 'ריקוד הפסל',
  'Easy: tools switch by themselves': 'קל: הכלים מתחלפים לבד',
  'Harder: touch the tool first': 'קשה: בוחרים את הכלי',
  '2 pieces': '2 חלקים', '3 vehicles': '3 כלי רכב', '4 animals': '4 חיות',
  shapes: 'צורות', shadows: 'צלליות', 'two halves': 'שני חצאים', 'four pieces': '4 חלקים',
  '2 pictures': '2 תמונות', '3 pictures': '3 תמונות', '3 of a kind': '3 מאותו סוג', 'by sound': 'לפי קול',
  '2 colours': '2 צבעים', '3 colours': '3 צבעים', 'big and small': 'גדול וקטן', 'animals and cars': 'חיות ורכב', 'farm and sea': 'חווה וים',
  '1 baby': 'גור אחד', '2 babies': '2 גורים', '3 babies': '3 גורים',
  '4 pieces': '4 בגדים', weather: 'מזג אוויר',
};

const OPT_LABEL_HE = { 'Count up to': 'לספור עד' };

export const levelLabel = (name, lang) => (lang === 'he' ? (LEVEL_HE[name] || name) : name);
export const gameTitle = (g, lang) => GAME_INFO[g.id]?.[lang === 'he' ? 'he' : 'en']?.title || g.title || g.id;
export const optLabel = (label, lang) => (lang === 'he' ? (OPT_LABEL_HE[label] || label) : label);

function savedAutoLevel(game) {
  try {
    const raw = JSON.parse(localStorage.getItem(`tgh.${game.id}.v1`) || 'null');
    if (!raw || !game.levels) return null;
    if (Number.isInteger(raw.level) && raw.level >= 0 && raw.level < game.levels.length) return raw.level;
    if (game.id === 'feed' && Number.isInteger(raw.roundsDone)) {
      return raw.roundsDone < 5 ? 0 : ((raw.roundsDone - 5) % 3 === 2 ? 2 : 1);
    }
  } catch {}
  return null;
}

const UI_TEXT = {
  en: {
    title: 'For grown-ups', allGames: 'All games:', language: 'Language',
    speedEn: 'Speaking speed: English', speedHe: 'Speaking speed: עברית',
    volume: 'Volume limit', quiet: 'Quiet', normal: 'Normal', loud: 'Loud',
    spoken: 'Spoken words', on: 'On', off: 'Off',
    onMenu: 'On the menu', shown: 'Shown', hidden: 'Hidden',
    difficulty: 'Difficulty', auto: 'Auto', now: 'now',
    startOver: 'Start over', reset: 'Reset all settings',
    offline: 'Offline copy', checking: 'Checking...', checkUpdate: 'Check for update',
    done: 'Done',
    foot: 'To open this screen: hold the gear button on the menu for 3 seconds, hold the top-right and bottom-left corners together for 3 seconds, or press Shift+P on a keyboard.',
  },
  he: {
    title: 'למבוגרים', allGames: 'כל המשחקים:', language: 'שפה',
    speedEn: 'מהירות דיבור: English', speedHe: 'מהירות דיבור: עברית',
    volume: 'עוצמת שמע', quiet: 'שקט', normal: 'רגיל', loud: 'חזק',
    spoken: 'דיבור קולי', on: 'פעיל', off: 'כבוי',
    onMenu: 'בתפריט', shown: 'מוצג', hidden: 'מוסתר',
    difficulty: 'רמת קושי', auto: 'אוטומטי', now: 'כרגע',
    startOver: 'התחלה מחדש', reset: 'איפוס כל ההגדרות',
    offline: 'עותק לא מקוון', checking: 'בודק...', checkUpdate: 'בדיקת עדכון',
    done: 'סיום',
    foot: 'כדי לפתוח מסך זה: לחצו 3 שניות על כפתור ההגדרות בתפריט, החזיקו יחד את הפינה הימנית-עליונה והשמאלית-תחתונה ל-3 שניות, או לחצו Shift+P במקלדת.',
  },
};

/** Watches for top-right + bottom-left held together for 3 s. Call update() each frame. */
export function createParentGate(pointers, uiEl, onOpen) {
  const tr = document.createElement('div'); tr.className = 'gate tr';
  const bl = document.createElement('div'); bl.className = 'gate bl';
  uiEl.append(tr, bl);
  let since = 0;
  return {
    update(now) {
      const all = [...pointers.active.values()];
      const both = all.some(inTR) && all.some(inBL);
      if (!both) since = 0; else if (!since) since = now;
      const k = since ? Math.min(1, (now - since) / HOLD_MS) : 0;
      for (const el of [tr, bl]) { el.style.opacity = k ? 0.3 + k * 0.7 : 0; el.style.transform = `scale(${0.4 + k * 0.6})`; }
      if (k >= 1) { since = 0; onOpen(); }
    },
  };
}

export function openParentScreen(uiEl, { settings, games, offline, voice, onClose, onChange }) {
  const el = document.createElement('div');
  el.className = 'parent';

  function render() {
    const lang = settings.lang === 'he' ? 'he' : 'en';
    const T = UI_TEXT[lang];
    el.dir = lang === 'he' ? 'rtl' : 'ltr';
    el.replaceChildren();

    const choice = (label, key, options, get, set, after) => {
      const row = document.createElement('div');
      row.className = 'row';
      const lbl = document.createElement('label');
      lbl.textContent = label;
      row.appendChild(lbl);
      for (const [value, text] of options) {
        const b = document.createElement('button');
        b.textContent = text;
        b.dataset.key = key;
        b.classList.toggle('on', get() === value);
        b.onclick = () => {
          set(value);
          settings.save();
          row.querySelectorAll('button').forEach((o) => o.classList.toggle('on', o === b));
          onChange?.(key, value);
          after?.(value);
        };
        row.appendChild(b);
      }
      return row;
    };

    const h1 = document.createElement('h1');
    h1.textContent = T.title;
    el.appendChild(h1);

    const head = (text, card) => {
      const h = document.createElement('div');
      h.className = 'sect';
      if (card) h.innerHTML = `<span class="pic" style="background:${card.color}">${card.html}</span>`;
      const t = document.createElement('span');
      t.textContent = text;
      h.appendChild(t);
      return h;
    };

    el.appendChild(head(T.allGames));
    el.appendChild(choice(T.language, 'lang', [['en', 'English'], ['he', 'עברית']], () => settings.lang, (v) => { settings.lang = v; }, render));

    for (const [l, label] of [['en', T.speedEn], ['he', T.speedHe]]) {
      const row = document.createElement('div');
      row.className = 'row';
      row.innerHTML = `<label></label><input type="range" class="slide" min="0.5" max="2" step="0.05" data-key="speed.${l}"><span class="val"></span><button class="try">▶</button>`;
      row.querySelector('label').textContent = label;
      const slide = row.querySelector('input'), val = row.querySelector('.val');
      const show = () => { val.textContent = '×' + (+slide.value).toFixed(2); };
      const hear = () => voice?.sample('says.cow', l);
      slide.value = settings.speed[l]; show();
      slide.oninput = () => { settings.speed[l] = +slide.value; show(); };
      slide.onchange = () => { settings.save(); onChange?.('speed.' + l, +slide.value); hear(); };
      row.querySelector('.try').onclick = hear;
      el.appendChild(row);
    }
    el.appendChild(choice(T.volume, 'volume', [['quiet', T.quiet], ['normal', T.normal], ['loud', T.loud]], () => settings.volume, (v) => { settings.volume = v; }));
    el.appendChild(choice(T.spoken, 'voice', [[true, T.on], [false, T.off]], () => settings.voice, (v) => { settings.voice = v; }));

    for (const g of games) {
      const title = gameTitle(g, lang);
      el.appendChild(head(/[!?]$/.test(title) ? title : `${title}:`, g.card));
      el.appendChild(choice(T.onMenu, `show.${g.id}`, [[true, T.shown], [false, T.hidden]],
        () => !settings.hidden.includes(g.id),
        (v) => { settings.hidden = settings.hidden.filter((id) => id !== g.id); if (!v) settings.hidden.push(g.id); }));
      if (g.levels) {
        const curAuto = savedAutoLevel(g);
        const autoText = curAuto != null ? `${T.auto} (${T.now}: ${levelLabel(g.levels[curAuto], lang)})` : T.auto;
        el.appendChild(choice(T.difficulty, `level.${g.id}`, [['auto', autoText], ...g.levels.map((n, i) => [i, levelLabel(n, lang)])],
          () => settings.difficulty[g.id] ?? 'auto',
          (v) => { settings.difficulty[g.id] = v; }));
      }
      for (const o of g.options || []) {
        el.appendChild(choice(optLabel(o.label, lang), `opt.${g.id}.${o.key}`, o.values.map((v) => [v, String(v)]),
          () => settings.gameOpts[g.id]?.[o.key] ?? o.def,
          (v) => { (settings.gameOpts[g.id] ||= {})[o.key] = v; }));
      }
    }

    el.appendChild(head(T.allGames));
    const row = document.createElement('div');
    row.className = 'row';
    const rl = document.createElement('label'); rl.textContent = T.startOver;
    const reset = document.createElement('button');
    reset.className = 'danger';
    reset.textContent = T.reset;
    reset.onclick = () => { settings.reset(); location.reload(); };
    row.append(rl, reset);
    el.appendChild(row);

    const off = document.createElement('div');
    off.className = 'row';
    const ol = document.createElement('label'); ol.textContent = T.offline;
    const statusEl = document.createElement('span'); statusEl.className = 'status'; statusEl.textContent = T.checking;
    off.append(ol, statusEl);
    offline.status(lang).then((st) => { statusEl.textContent = st.text; statusEl.dataset.state = st.state; });
    if (offline.enabled) {
      const upd = document.createElement('button');
      upd.textContent = T.checkUpdate;
      upd.onclick = async () => { statusEl.textContent = T.checking; statusEl.textContent = await offline.checkForUpdate(lang); };
      off.appendChild(upd);
    }
    el.appendChild(off);

    const close = document.createElement('button');
    close.className = 'close on';
    close.textContent = T.done;
    close.onclick = () => { el.remove(); onClose?.(); };
    el.appendChild(close);

    const foot = document.createElement('div');
    foot.className = 'foot';
    foot.textContent = T.foot;
    el.appendChild(foot);
  }

  render();
  uiEl.appendChild(el);
  return el;
}
