const fs = require('fs'),
  E = require('../src/engine'),
  prove = require('./search.cjs');
const book = require('../data/levels.json'),
  end = Number(process.argv[2] || 120);
const seen = new Set(book.map((l) => l.rows.join('')));
function board(number) {
  let seed = number * 721;
  function rand(n) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed >>> 8) % n;
  }
  const j = (number - 1) % 8,
    band = Math.floor((number - 49) / 8);
  const target = [3, 4, 4, 5, 5, 4, 5, 6][j] + Number(band >= 4);
  const id = 'V' + number;
  for (let attempt = 0; attempt < 12000; attempt++) {
    const n = 5,
      cells = Array.from({ length: n * n }, () => 'ABCD'[rand(4)]);
    const port = 1 + rand(3);
    const tide = !j && band < 3 ? 'D' : ['DLDR', 'DRDL', 'DDRDL', 'DDLDR', 'DLD', 'DRD'][rand(6)];
    const l = { id, port, tide, energy: target + Number(!j) };
    function place(c, col) {
      let k;
      do {
        k = col == null ? rand(19) : col + n * rand(3);
      } while (!'ABCD'.includes(cells[k]));
      cells[k] = c;
    }
    place('X', tide === 'D' ? port : null);
    if ([1, 2, 5, 6, 8].includes(band)) {
      const second = port === 1 ? 3 : 0;
      l.ports = [port, second];
      if ([2, 6].includes(band)) l.colors = ['X', 'Y'];
      place(l.colors ? 'Y' : 'X', tide === 'D' ? second : null);
    }
    if ([0, 4, 8].includes(band)) place('*');
    if ([3, 7, 8].includes(band)) {
      const groups = E.groups(cells.join(''));
      if (!groups.length || tide[1] === tide.at(-1)) continue;
      l.buoy = groups[rand(groups.length)].a[0];
    }
    l.rows = cells.join('').match(/.{5}/g);
    if (seen.has(cells.join('')) || E.groups(cells.join('')).length < 3) continue;
    let p;
    try {
      p = prove(l, 2200);
    } catch (e) {
      if (e.message === 'limit') continue;
      throw e;
    }
    if (!p || p.n !== target || (j === 7 && p.good.length > 2)) continue;
    if (cells.includes('*') && p.trace.at(-1)[6].includes('*')) continue;
    if (l.buoy != null) {
      let state = E.start(l);
      for (const i of p.route.slice(0, -1)) state = E.move(l, state, i).next;
      if (!state.reverse) continue;
    }
    seen.add(cells.join(''));
    return { ...l, par: p.n, route: p.route };
  }
  throw Error(id);
}
for (let i = book.findIndex((l) => l.id === 'S01') + 1; i <= end; i++) book.splice(i - 1, 0, board(i));
fs.writeFileSync('data/levels.json', JSON.stringify(book, null, 2) + '\n');
