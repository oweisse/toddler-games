// Speaks a line id in the current language. Missing clips are skipped quietly.
export function createVoice(audio, settings) {
  const url = (id) => `assets/audio/${settings.lang}/${settings.speed || 'normal'}/${id}.m4a`;
  return {
    say: (id) => (settings.voice === false ? Promise.resolve(false) : audio.speak(url(id))),
    preload: (ids) => Promise.all(ids.map((id) => audio.load(url(id)))),
  };
}
