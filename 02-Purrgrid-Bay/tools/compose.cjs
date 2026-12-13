const prove = require('./search.cjs'),
  fs = require('node:fs'),
  E = require('../src/engine.js');
let seed = 280513;
function rand(max) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed >>> 8) % max;
}
function gen(n, tide, e, reefs, cargo, colors) {
  const b = Array.from({ length: n * n }, () => 'ABCD'[rand(colors)]);
  const port = 1 + rand(n - 2);
  for (let i = 0; i < cargo; i++) {
    let j;
    do {
      j = rand(n * (n - 2));
    } while (b[j] === 'X' || (tide === 'D' && j % n !== port));
    b[j] = 'X';
  }
  for (let i = 0; i < reefs; i++) {
    let j;
    do {
      j = rand(n * (n - 1));
    } while (!'ABCD'.includes(b[j]));
    b[j] = '#';
  }
  return {
    rows: Array.from({ length: n }, (_, i) => b.slice(i * n, i * n + n).join('')),
    port,
    energy: e,
    tide,
  };
}
const book = [],
  proofs = {};
function add(l, p, id) {
  l.id = id;
  l.par = p.n;
  l.route = p.route;
  book.push(l);
  proofs[id] = p;
  console.log(id, l.par, p.open, p.good.length, p.ways, p.states, p.loops);
}
const bands = [
  ['D', 'D', 'D', 'D', 'D', 'D', 'D', 'D'],
  ['DL', 'DR', 'DDL', 'DDR', 'DLD', 'DRD', 'DLDR', 'DRDL'],
  ['DLDR', 'DRDL', 'LDRD', 'RDLD', 'DLDR', 'DLUR', 'DRUL', 'RDLU'],
  ['DLDR', 'DRDL', 'DRD', 'DLD', 'DLUR', 'DRUL', 'URDL', 'DLDR'],
  ['LDRD', 'RDLU', 'DDLR', 'ULDR', 'RDLD', 'DLUR', 'LUDR', 'RDUL'],
  ['RDLU', 'LDRU', 'ULDR', 'DRUL', 'DLDR', 'DRUL', 'RDLD', 'DLUR'],
];
const profile = [
  [2, 3, 3, 4, 4, 4, 5, 5],
  [4, 5, 5, 5, 6, 5, 6, 6],
  [5, 6, 5, 6, 6, 7, 6, 7],
  [5, 6, 6, 6, 7, 7, 7, 7],
  [6, 6, 7, 7, 7, 7, 8, 8],
  [7, 7, 8, 8, 8, 8, 8, 9],
];
for (let i = 0; i < 28; i++) {
  const storm = i >= 48 && i < 60,
    night = i >= 60;
  const band = i < 48 ? i >> 3 : storm ? 5 : 2 + (i % 4),
    j = i % 8;
  const id =
    (storm ? 'S' : night ? 'N' : 'V') +
    String(i < 48 ? i + 1 : i < 60 ? i - 47 : i - 59).padStart(2, '0');
  const min = storm ? 8 + Math.floor((i - 48) / 5) : profile[band][j];
  const n = i < 6 ? 5 : 6;
  let done = false;
  for (let tries = 1; tries <= 7000; tries++) {
    const c = band < 3 ? 1 : band < 5 ? 2 : storm ? 2 + rand(2) : 2;
    const obstacles = band < 2 ? 0 : band === 2 ? 1 + rand(2) : band === 3 ? 0 : 1 + rand(2);
    const t = bands[band][j];
    let e = Math.max(1, min + Number(i < 2) - 2 * Number(i === 2 || i === 3 || (i >= 5 && i % 3 === 0)));
    if (tries > 800 && i !== 2 && i !== 3) e = min;
    const l = gen(n, t, e, obstacles, c, i < 4 ? 3 : rand(3) ? 4 : 3);
    const groups = E.groups(E.start(l).b);
    if (groups.length < (i < 3 ? 3 : 4) || groups.length > 10) continue;
    if (i === 2 && !groups.some((g) => g.square >= 0)) continue;
    if (i === 3 && groups.some((g) => g.square >= 0)) continue;
    let p;
    try {
      p = prove(l, 10000);
    } catch (err) {
      if (err.message === 'limit') continue;
      throw err;
    }
    if (!p || p.n < min || p.n > min + 1 || (p.greedy && i > 0)) continue;
    if (i === 0 && p.n !== 2) continue;
    if (i === 2 && (!p.trace[0][3] || p.good.length > 1)) continue;
    if (i === 3 && !p.loops) continue;
    if (i > 2 && p.good.length > (storm || i % 8 === 7 ? 1 : 2)) continue;
    if (storm && p.ways > 2) continue;
    if (i >= 16 && p.states < Math.min(200, min * 10)) continue;
    add(l, p, id);
    done = true;
    break;
  }
  if (!done) throw Error('Cannot build ' + id);
  fs.mkdirSync('data', { recursive: true });
}
fs.mkdirSync('data/staging', { recursive: true });
fs.writeFileSync('data/staging/candidates.json', JSON.stringify(book) + '\n');
