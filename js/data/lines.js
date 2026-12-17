// Every spoken line, in both languages. The single source for the voice tools.
// Optional sayEn / sayHe: a spelling used only by the speech engine when the
// normal spelling is pronounced wrongly (for Hebrew, add vowel marks here).
// Optional ipaHe: the exact Hebrew sounds, for when even vowel marks are not enough.
// Run `tools/.venv-he/bin/python tools/narrate_he.py --show` to see the sounds of every line.
export const LINES = {
  'name.cow': { en: 'Cow!', he: 'פרה!' },
  'name.pig': { en: 'Pig!', he: 'חזיר!' },
  'name.sheep': { en: 'Sheep!', he: 'כבשה!', sayHe: 'כִּבְשָׂה!' },
  'name.duck': { en: 'Duck!', he: 'ברווז!' },
  'name.dog': { en: 'Dog!', he: 'כלב!' },
  'name.cat': { en: 'Cat!', he: 'חתול!' },
  'name.car': { en: 'Car!', he: 'מכונית!' },
  'name.train': { en: 'Train!', he: 'רכבת!' },
  'name.firetruck': { en: 'Fire truck!', he: 'כבאית!' },
  'name.airplane': { en: 'Airplane!', he: 'מטוס!' },

  'says.cow': { en: 'The cow says moo!', he: 'הפרה עושה מו!', sayHe: 'הַפָּרָה עוֹשָׂה מוּ!' },
  'says.pig': { en: 'The pig says oink!', he: 'החזיר עושה אוינק אוינק!', ipaHe: 'haχazˈiʁ ʔosˈe ʔˈojnk ʔˈojnk!' },
  'says.sheep': { en: 'The sheep says baa!', he: 'הכבשה עושה מה!', sayHe: 'הַכִּבְשָׂה עוֹשָׂה מֶה!' },
  'says.duck': { en: 'The duck says quack!', he: 'הברווז עושה גע גע!' },
  'says.dog': { en: 'The dog says woof!', he: 'הכלב עושה הב הב!' },
  'says.cat': { en: 'The cat says meow!', he: 'החתול עושה מיאו!', ipaHe: 'haχatˈul ʔosˈe mjˈaʔu!' },
  'says.car': { en: 'The car says beep beep!', he: 'המכונית עושה ביפ ביפ!', ipaHe: 'hameχonˈit ʔosˈa bˈip bˈip!' },
  'says.train': { en: 'The train says choo choo!', he: 'הרכבת עושה טו טו!', ipaHe: 'haʁakˈevet ʔosˈa tˈu tˈu!' },
  'says.firetruck': { en: 'The fire truck says nee naw!', he: 'הכבאית עושה ויו ויו!', ipaHe: 'hakabaʔˈit ʔosˈa wˈiju wˈiju!' },
  'says.airplane': { en: 'The airplane says zoom!', he: 'המטוס עושה זום!' },

  'praise.1': { en: 'Wow!', he: 'וואו!', ipaHe: 'ʔuʔˈaʔu!' },
  'praise.2': { en: 'Yay!', he: 'יש!' },
  'praise.3': { en: 'Great job!', he: 'כל הכבוד!' },
  'praise.4': { en: 'Hooray!', he: 'הידד!', ipaHe: 'hejdˈad!' },
  'praise.5': { en: 'So much fun!', he: 'איזה כיף!' },
  'hub.pop': { en: 'Pop!', he: 'בלונים!' },
  'ui.hold': { en: 'Hold the house!', he: 'להחזיק את הבית!' },
  'pop.giant': { en: 'Big one! Pop it!', he: 'אחד ענק! לפוצץ!' },
};
