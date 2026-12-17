// Parent settings, saved on the device.
const KEY = 'tgh.settings.v1';
const DEFAULTS = { lang: 'en', speed: 'normal', volume: 'normal', voice: true, music: false, limitMin: 0, hidden: [], difficulty: {}, holdHints: 0 };

export function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  const s = { ...DEFAULTS, ...saved };
  s.save = () => { const { save, reset, ...rest } = s; try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch {} };
  s.reset = () => { try { localStorage.removeItem(KEY); } catch {} };
  return s;
}
