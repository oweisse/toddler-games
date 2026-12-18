// Parent settings, saved on the device.
const KEY = 'tgh.settings.v1';
const OLD_SPEEDS = { slowest: 0.75, slow: 0.85, normal: 1, fast: 1.15, fastest: 1.25 };
const DEFAULTS = { lang: 'en', speed: { en: 1, he: 1 }, volume: 'normal', voice: true, music: false, limitMin: 0, hidden: [], difficulty: {}, gameOpts: {}, holdHints: 0 };

export function loadSettings() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  const s = { ...DEFAULTS, ...saved };
  // Speaking speed is a number per language (1 = as recorded). Older saved settings were words.
  const num = (v) => (typeof v === 'number' ? Math.max(0.5, Math.min(2, v)) : OLD_SPEEDS[v] ?? 1);
  const old = typeof saved.speed === 'object' && saved.speed ? saved.speed : { en: saved.speed, he: saved.speed };
  s.speed = { en: num(old.en), he: num(old.he) };
  s.save = () => { const { save, reset, ...rest } = s; try { localStorage.setItem(KEY, JSON.stringify(rest)); } catch {} };
  s.reset = () => { try { localStorage.removeItem(KEY); } catch {} };
  return s;
}
