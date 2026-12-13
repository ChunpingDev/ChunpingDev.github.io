const languages = {
  en: 'English',
  es: 'Español',
  pt: 'Português',
  fr: 'Français',
  de: 'Deutsch',
  tr: 'Türkçe',
  ru: 'Русский',
  it: 'Italiano',
  pl: 'Polski',
};
let T, stages, buildings, cats, wares, names, heading;
function chooseLanguage() {
  const code = [pref.language, platform.locale, navigator.language, 'en']
    .map((v) => String(v).split('-')[0])
    .find((v) => Object.hasOwn(languages, v));
  document.documentElement.lang = code;
  T = WORDS[code];
  stages = T.places;
  wares = {
    skin: [...T.styles.skin, T.mint, T.peach, T.bloom],
    outfit: [...T.styles.outfit, T.dawn, T.peach, T.moon, T.golden],
    boat: [...T.styles.boat, T.mint, T.bloom],
    sky: [T.dawn, T.day, T.sunset, T.moon],
  };
  buildings = [T.lighthouse, T.cannery, T.ferry, T.market, T.boatyard, T.light, ...stages.slice(6, 10)];
  cats = T.cats.map((name) => [name, T[name.toLowerCase()]]);
  names = {
    A: T.wave,
    B: T.diamond,
    C: T.sun,
    D: T.star,
    '*': T.barnacle,
    '#': T.reef,
    '.': T.water,
    X: T.gold,
    Y: T.blue,
  };
  heading = { D: T.south, L: T.west, U: T.north, R: T.east };
  for (const k of ['map', 'help', 'settings']) {
    $(k).title = T[k];
    $(k).setAttribute('aria-label', T[k]);
  }
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', T.board);
  document.querySelector('.power label').textContent = T.charge;
  document.querySelector('.forecast label').textContent = T.current;
  $('cells').setAttribute('aria-label', T.charge);
  $('temporary').textContent = T.temporary;
}
function labels() {
  placeDocks();
  $('tag').textContent = mode() + '  /  ' + l.id.slice(1);
  $('name').textContent = ix >= 0 && ix < voyageCount ? stages[ix >> 3] : mode();
  $('skipGuide').textContent = T.skip;
  set(
    'expert',
    I(storm() ? 'map' : 'storm') +
      (storm() ? T.voyage : T.expert) +
      '<span>' +
      (storm() ? T.chart : T.runs) +
      ' ' + I('next') + '</span>',
  );
  set('undo', I(storm() ? 'lock' : 'undo') + T.undo);
  set('hint', I(storm() || endless() ? 'lock' : 'hint') + T.hint);
  set('retry', I('restart') + T.restart);
}
chooseLanguage();
