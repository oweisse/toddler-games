// Speaks a line id in the current language, at that language's speaking speed. Missing clips are skipped quietly.
// There is one clip per line; the speed is applied when it is spoken, so a new setting works at once.
export function createVoice(audio, settings) {
  const url = (id, lang = settings.lang) => `assets/audio/${lang}/normal/${id}.m4a`;
  let turn = 0;
  let pendingTimer = null, pendingDone = null;
  const clear = () => {
    if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; }
    if (pendingDone) { const d = pendingDone; pendingDone = null; d(); }
  };

  function say(id) {
    turn++;
    clear();
    if (settings.voice === false) return Promise.resolve(false);
    return audio.speak(url(id), settings.speed?.[settings.lang] ?? 1);
  }

  /** Say several lines one after another, paced by each clip's actual stretched duration. */
  async function sayAll(ids, gap = 180) {
    const mine = ++turn;
    clear();
    if (settings.voice === false || !ids?.length) return false;
    let spoke = false;
    for (let i = 0; i < ids.length; i++) {
      if (mine !== turn) return false;
      const secs = await audio.speak(url(ids[i]), settings.speed?.[settings.lang] ?? 1);
      if (mine !== turn) return false;
      if (secs) spoke = true;
      if (i < ids.length - 1 && typeof secs === 'number') {
        await new Promise((ok) => {
          pendingDone = ok;
          pendingTimer = setTimeout(() => { pendingTimer = null; pendingDone = null; ok(); }, secs * 1000 + gap);
        });
      }
    }
    return mine === turn && spoke;
  }

  function stop() {
    turn++;
    clear();
    audio.stopVoice?.();
  }

  return {
    say, sayAll, stop,
    /** For the grown-ups' screen: one line in a given language, at its speed, even with spoken words off. */
    sample: (id, lang) => { turn++; clear(); return audio.speak(url(id, lang), settings.speed?.[lang] ?? 1); },
    preload: (ids) => Promise.all(ids.map((id) => audio.load(url(id)))),
  };
}
