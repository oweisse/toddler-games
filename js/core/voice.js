// Speaks a line id in the current language, at that language's speaking speed. Missing clips are skipped quietly.
// There is one clip per line; the speed is applied when it is spoken, so a new setting works at once.
export function createVoice(audio, settings) {
  const url = (id, lang = settings.lang) => `assets/audio/${lang}/normal/${id}.m4a`;
  return {
    say: (id) => (settings.voice === false ? Promise.resolve(false) : audio.speak(url(id), settings.speed?.[settings.lang] ?? 1)),
    /** For the grown-ups' screen: one line in a given language, at its speed, even with spoken words off. */
    sample: (id, lang) => audio.speak(url(id, lang), settings.speed?.[lang] ?? 1),
    preload: (ids) => Promise.all(ids.map((id) => audio.load(url(id)))),
  };
}
