const fs = require('fs');
// Parse Unicode BMP format 4 cmap segments from the two supplied TTFs.
function font(file) {
  const bytes = fs.readFileSync('art/fonts/' + file + '.ttf');
  const word = (i) => bytes.readUInt16BE(i),
    long = (i) => bytes.readUInt32BE(i);
  let cmap;
  for (let i = 12; i < 12 + 16 * word(4); i += 16)
    if (bytes.toString('ascii', i, i + 4) === 'cmap') cmap = long(i + 8);
  for (let i = cmap + 4; i < cmap + 4 + 8 * word(cmap + 2); i += 8) {
    const table = cmap + long(i + 4);
    if (word(table) !== 4 || ![0, 3].includes(word(i))) continue;
    const n = word(table + 6) / 2,
      end = table + 14,
      start = end + 2 * n + 2,
      delta = start + 2 * n,
      offset = delta + 2 * n;
    return (c) => {
      const k = c.codePointAt(0);
      for (let j = 0; j < n * 2; j += 2)
        if (k <= word(end + j)) {
          const from = word(start + j);
          if (k < from) return false;
          const base = word(offset + j);
          const glyph = base ? word(offset + j + base + 2 * (k - from)) : k;
          return !!glyph && ((glyph + word(delta + j)) & 65535) !== 0;
        }
      return false;
    };
  }
  throw Error(file);
}
const fonts = ['LilitaOne-Regular', 'BarlowCondensed-SemiBold'].map(font);
for (const code of ['en', 'es', 'pt', 'fr', 'de', 'tr', 'ru', 'it', 'pl']) {
  const letters = [
    ...new Set(JSON.stringify(require('../src/i18n/' + code + '.js')).match(/\p{Letter}/gu)),
  ];
  console.log(code, ...fonts.map((f) => letters.filter((x) => !f(x)).join('') || 'OK'));
}
