// Registers the service worker and reports whether the offline copy is complete.
const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

export function initOffline({ force = false, canRestart = () => false } = {}) {
  // On the Mac the saved copy would hide code edits, so it is off unless ?sw=1.
  const enabled = 'serviceWorker' in navigator && (!isLocal || force);
  let reg = null;
  if (enabled) {
    // A newer version that finished downloading takes over right away, as long
    // as nobody is mid-game: the page restarts itself once, on the start screen.
    const hadController = !!navigator.serviceWorker.controller;
    let restarted = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController && !restarted && canRestart()) { restarted = true; location.reload(); }
    });
    const apply = (worker) => { if (worker && hadController && canRestart()) worker.postMessage('skipWaiting'); };
    navigator.serviceWorker.register('sw.js').then((r) => {
      reg = r;
      apply(r.waiting);
      r.addEventListener('updatefound', () => {
        const w = r.installing;
        w?.addEventListener('statechange', () => { if (w.state === 'installed') apply(w); });
      });
      r.update().catch(() => {});
    }).catch(() => {});
  }

  async function status(lang = 'en') {
    const he = lang === 'he';
    if (!enabled) {
      return {
        state: 'off',
        text: he ? 'לא נשמר למצב לא מקוון (רץ ישירות מהמחשב).' : 'Not saved for offline (running straight from the Mac).',
      };
    }
    try {
      const keys = (await caches.keys()).filter((k) => k.startsWith('tgh-'));
      const active = navigator.serviceWorker.controller;
      for (const key of keys.reverse()) {
        const cache = await caches.open(key);
        const res = await cache.match('precache.json');
        if (!res) continue;
        const list = await res.json();
        const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname));
        const base = new URL('.', location.href).pathname;
        const saved = list.files.filter((f) => have.has(base + f)).length;
        const ready = saved === list.files.length && !!active;
        const mb = (list.bytes / 1e6).toFixed(1);
        return {
          state: ready ? 'ready' : 'partial', version: list.version,
          text: ready
            ? (he ? `מוכן למצב טיסה: כל ${saved} הקבצים שמורים (${mb} MB). גרסה ${list.version}.`
              : `Ready for Airplane Mode: all ${saved} files saved (${mb} MB). Version ${list.version}.`)
            : (he ? `עדיין לא מוכן: ${saved} מתוך ${list.files.length} קבצים שמורים. הישארו על Wi-Fi ופתחו שוב.`
              : `Not ready yet: ${saved} of ${list.files.length} files saved. Stay on Wi-Fi and reopen the app.`),
        };
      }
      return {
        state: 'partial',
        text: he ? 'שומר קבצים למצב לא מקוון... הישארו על Wi-Fi ואז פתחו מחדש.'
          : 'Saving files for offline use... stay on Wi-Fi, then reopen the app.',
      };
    } catch (e) {
      return { state: 'error', text: he ? `לא ניתן לבדוק את העותק הלא מקוון: ${e.message}` : `Could not check the offline copy: ${e.message}` };
    }
  }

  /** Looks for a new version. Returns a message for the grown-ups' screen. */
  async function checkForUpdate(lang = 'en') {
    const he = lang === 'he';
    if (!reg) return he ? 'עדכונים זמינים רק באפליקציה המותקנת.' : 'Updates only apply to the installed app.';
    try { await reg.update(); } catch { return he ? 'אין גישה לאתר. יש חיבור Wi-Fi?' : 'Could not reach the website. Are you on Wi-Fi?'; }
    const pending = reg.installing || reg.waiting;
    if (!pending) return he ? 'זו הגרסה העדכנית ביותר.' : 'This is the latest version.';
    await new Promise((ok) => {
      const done = () => { if (pending.state === 'installed' || pending.state === 'redundant' || pending.state === 'activated') ok(); };
      pending.addEventListener('statechange', done);
      done();
    });
    if (pending.state === 'redundant') return he ? 'ההורדה נכשלה. הישארו על Wi-Fi ונסו שוב.' : 'The download failed. Stay on Wi-Fi and try again.';
    pending.postMessage('skipWaiting');
    setTimeout(() => location.reload(), 600);
    return he ? 'הגרסה החדשה ירדה. מפעיל מחדש...' : 'New version downloaded. Restarting...';
  }

  return { status, checkForUpdate, enabled };
}
