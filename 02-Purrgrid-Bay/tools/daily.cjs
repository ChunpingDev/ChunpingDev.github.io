const fs = require('node:fs'),
  prove = require('./search.cjs');
const book = require('../data/levels.json').filter((l) => l.id[0] !== 'N' || +l.id.slice(1) <= 14);
let seed = 8675309;
function random(n) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return (seed >>> 8) % n;
}
const seen = new Set(book.map((l) => l.rows.join('')));
for (let i = 14; i < 371; i++) {
  const target = [4, 5, 6, 6, 3, 4, 5][i % 7];
  for (let j = 0; ; j++) {
    if (j > 12000) throw Error('No board ' + i);
    const n = 5,
      port = 1 + random(3),
      cells = Array.from({ length: n * n }, () => 'ABCD'[random(4)]);
    cells[random(15)] = 'X';
    const tide = ['DLDR', 'DRDL', 'DDLR', 'DRD', 'DLD', 'DDRDL'][random(6)];
    const l = {
      rows: cells.join('').match(/.{5}/g),
      port,
      tide,
      energy: target,
      id: 'N' + String(i + 1).padStart(2, '0'),
    };
    if (seen.has(cells.join(''))) continue;
    let p;
    try {
      p = prove(l, 950);
    } catch (e) {
      if (e.message === 'limit') continue;
      throw e;
    }
    if (!p || p.n !== target || p.open < 3 || p.states < 10) continue;
    book.push({ ...l, energy: p.n + 2, par: p.n, route: p.route });
    seen.add(cells.join(''));
    break;
  }
}
fs.writeFileSync('data/levels.json', JSON.stringify(book, null, 2) + '\n');
