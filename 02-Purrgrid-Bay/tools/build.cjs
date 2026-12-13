const fs = require('node:fs'),
  read = (p) => fs.readFileSync(p, 'utf8').replaceAll('\r\n', '\n');
const fonts = ['LilitaOne-Regular', 'BarlowCondensed-SemiBold']
  .map(
    (n, i) =>
      '@font-face{font-family:' +
      (i ? 'Barlow' : 'Lilita') +
      ';src:url(data:font/ttf;base64,' +
      fs.readFileSync('art/fonts/' + n + '.ttf').toString('base64') +
      ') format("truetype");font-display:swap}',
  )
  .join('\n');
const levels = JSON.parse(read('data/levels.json')).map(({ route, ...level }) => level);
function bundle({ target = 'basic', ads = 'off', debug = false } = {}) {
  if (!['on', 'off'].includes(ads) || (ads === 'on' && target !== 'crazygames'))
    throw Error('Invalid ad configuration');
  const full = ads === 'on';
  if (!['basic', 'crazygames'].includes(target)) throw Error('Invalid target');
  const online = target === 'crazygames';
  const packs = {};
  for (const code of ['en', 'es', 'pt', 'fr', 'de', 'tr', 'ru', 'it', 'pl']) {
    const pack = require('../src/i18n/' + code + '.js');
    const allow =
      code === 'ru'
        ? /^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Common}\p{Mark}\s]+$/u
        : /^[\p{Script=Latin}\p{Script=Common}\p{Mark}\s]+$/u;
    if (
      !allow.test(JSON.stringify(pack)) ||
      Object.keys(pack).join() !== Object.keys(packs.en || pack).join()
    )
      throw Error('Locale ' + code);
    packs[code] = { ...pack };
  }
  if (!full) for (const pack of Object.values(packs)) delete pack.watch;
  const data =
    'const WORDS=' + JSON.stringify(packs) + ';' + 'const LEVELS=' + JSON.stringify(levels) + ';';

  if (debug && online) throw Error('Debug is offline only');
  const sources = [
    'art',
    'mica',
    'engine',
    'solver',
    'rescue',
    'feedback',
    'sea',
    'sound',
    'state',
    'economy',
    'save',
    'platform',
    ...(online ? ['sdk'] : []),
    'bridge',
    'profile',
    'locale',
    'harbor',
    'audio',
    'render',
    'screens',
    'effects',
    'assist',
    'rewards',
    'choices',
    ...(full ? ['placements'] : []),
    'tutorial',
    'input',
    ...(debug ? ['debug'] : []),
    'main',
  ];
  const code =
    "(async()=>{'use strict';\n" +
    sources
      .map((k) =>
        read('src/' + k + '.js')
          .replace(/\/\* DEBUG \*\/[\s\S]*?\/\* END_DEBUG \*\//g, (block) => (debug ? block : ''))
          .replace(/\/\* FULL \*\/[\s\S]*?\/\* END_FULL \*\//g, (block) => (full ? block : ''))
          .replace(/^\s*debug\?\..*$/gm, (line) => (debug ? line : ''))
          .replace(/^[ \t]+/gm, ''),
      )
      .join('\n') +
    '\n})();';
  const licenses = ['lilitaone', 'barlowcondensed']
    .map((k) => read('art/fonts/' + k + '-OFL.txt'))
    .join('\n');
  let html = read('src/index.html');
  for (const [k, v] of Object.entries({
    FONTS: fonts,
    STYLE: read('src/style.css') + (full ? read('src/placements.css') : ''),
    DATA: data,
    CODE: code,
  }))
    html = html.replace('/*' + k + '*/', () => v);
  html += '\n<!--\n' + licenses.replaceAll('--', '- -') + '\n-->\n';
  if (Buffer.byteLength(html) >= 600000 || levels.length !== 503) throw Error('Invalid candidate');
  new Function(html.split('<script>')[1].split('</script>')[0]);
  return html;
}
module.exports = bundle;
if (require.main === module) {
  const flag = (name, defaultValue) =>
    process.argv.find((x) => x.startsWith('--' + name + '='))?.split('=')[1] ?? defaultValue;
  const target = flag('target', 'basic'),
    ads = flag('ads', 'off'),
    debug = process.argv.includes('--debug');
  const html = bundle({ target, ads, debug });
  const name = debug
    ? 'debug'
    : target === 'basic'
      ? 'basic'
      : ads === 'on'
        ? 'crazygames-full'
        : 'crazygames-basic';
  fs.mkdirSync('dist/' + name, { recursive: true });
  fs.writeFileSync('dist/' + name + '/index.html', html);
  fs.writeFileSync('Purrgrid-Bay.html', html);
  console.log(name, Buffer.byteLength(html), 'bytes');
}
