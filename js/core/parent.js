// The grown-ups' screen, and the two-corner hold that opens it.
import { W, H } from './stage.js';

const ZONE = 130, HOLD_MS = 3000;
const inTR = (p) => p.x > W - ZONE && p.y < ZONE;
const inBL = (p) => p.x < ZONE && p.y > H - ZONE;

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
  const choice = (label, key, options, get, set) => {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<label>${label}</label>`;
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
      };
      row.appendChild(b);
    }
    return row;
  };

  el.innerHTML = '<h1>For grown-ups</h1>';
  const head = (text, card) => {
    const h = document.createElement('div');
    h.className = 'sect';
    if (card) h.innerHTML = `<span class="pic" style="background:${card.color}">${card.html}</span>`;
    const t = document.createElement('span');
    t.textContent = text;
    h.appendChild(t);
    return h;
  };
  el.appendChild(head('All games:'));
  el.appendChild(choice('Language', 'lang', [['en', 'English'], ['he', 'עברית']], () => settings.lang, (v) => { settings.lang = v; }));
  // Speaking speed: a slider per language. Letting go plays a line at the new speed.
  for (const [lang, name] of [['en', 'English'], ['he', 'עברית']]) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML = `<label>Speaking speed: ${name}</label><input type="range" class="slide" min="0.5" max="2" step="0.05" data-key="speed.${lang}"><span class="val"></span><button class="try">▶</button>`;
    const slide = row.querySelector('input'), val = row.querySelector('.val');
    const show = () => { val.textContent = '×' + (+slide.value).toFixed(2); };
    const hear = () => voice?.sample('says.cow', lang);
    slide.value = settings.speed[lang]; show();
    slide.oninput = () => { settings.speed[lang] = +slide.value; show(); };
    slide.onchange = () => { settings.save(); onChange?.('speed.' + lang, +slide.value); hear(); };
    row.querySelector('.try').onclick = hear;
    el.appendChild(row);
  }
  el.appendChild(choice('Volume limit', 'volume', [['quiet', 'Quiet'], ['normal', 'Normal'], ['loud', 'Loud']], () => settings.volume, (v) => { settings.volume = v; }));
  el.appendChild(choice('Spoken words', 'voice', [[true, 'On'], [false, 'Off']], () => settings.voice, (v) => { settings.voice = v; }));
  for (const g of games) {
    el.appendChild(head(/[!?]$/.test(g.title || '') ? g.title : `${g.title || g.id}:`, g.card));          // the game's own menu picture, so it is clear whose settings these are
    el.appendChild(choice('On the menu', `show.${g.id}`, [[true, 'Shown'], [false, 'Hidden']],
      () => !settings.hidden.includes(g.id),
      (v) => { settings.hidden = settings.hidden.filter((id) => id !== g.id); if (!v) settings.hidden.push(g.id); }));
    if (g.levels) {
      el.appendChild(choice('Difficulty', `level.${g.id}`, [['auto', 'Auto'], ...g.levels.map((n, i) => [i, n])],
        () => settings.difficulty[g.id] ?? 'auto',
        (v) => { settings.difficulty[g.id] = v; }));
    }
    for (const o of g.options || []) {
      el.appendChild(choice(o.label, `opt.${g.id}.${o.key}`, o.values.map((v) => [v, String(v)]),
        () => settings.gameOpts[g.id]?.[o.key] ?? o.def,
        (v) => { (settings.gameOpts[g.id] ||= {})[o.key] = v; }));
    }
  }
  el.appendChild(head('All games:'));
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = '<label>Start over</label>';
  const reset = document.createElement('button');
  reset.className = 'danger';
  reset.textContent = 'Reset all settings';
  reset.onclick = () => { settings.reset(); location.reload(); };
  row.appendChild(reset);
  el.appendChild(row);

  // Offline copy: the thing to check before a flight.
  const off = document.createElement('div');
  off.className = 'row';
  off.innerHTML = '<label>Offline copy</label><span class="status">Checking...</span>';
  const statusEl = off.querySelector('.status');
  const showStatus = () => offline.status().then((st) => { statusEl.textContent = st.text; statusEl.dataset.state = st.state; });
  showStatus();
  if (offline.enabled) {
    const upd = document.createElement('button');
    upd.textContent = 'Check for update';
    upd.onclick = async () => { statusEl.textContent = 'Checking...'; statusEl.textContent = await offline.checkForUpdate(); };
    off.appendChild(upd);
  }
  el.appendChild(off);

  const close = document.createElement('button');
  close.className = 'close on';
  close.textContent = 'Done';
  close.onclick = () => { el.remove(); onClose?.(); };
  el.appendChild(close);
  const foot = document.createElement('div');
  foot.className = 'foot';
  foot.textContent = `To open this screen: hold the top-right and bottom-left corners together for 3 seconds, or press Shift+P on a keyboard.`;
  el.appendChild(foot);
  uiEl.appendChild(el);
  return el;
}
