// Curate the late campaign. Output goes to a staging area, never the live manifest.
const E = require('../src/engine.js'),
  prove = require('./search.cjs'),
  fs = require('node:fs');
const book = require('../data/opening.json').legacy,
  proofs = {};
for (const l of book) proofs[l.id] = prove(l);
let seed = 549178;
function rand(max) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return (seed >>> 8) % max;
}
const tides = [
  'DLDR',
  'DRDL',
  'LDRD',
  'RDLD',
  'DDLDR',
  'DDRDL',
  'DLDRD',
  'DRDLD',
  'DRUDL',
  'DLUDR',
  'LDRDU',
  'RDLDU',
  'DDLRD',
  'DRLD',
  'DLRD',
  'DLDRURD',
  'DRDLULD',
];
for (let i = 28; i < 74; i++) {
  let done = false;
  const expert = i >= 48 && i < 60,
    night = i >= 60;
  const id =
    (expert ? 'S' : night ? 'N' : 'V') +
    String(i < 48 ? i + 1 : i < 60 ? i - 47 : i - 59).padStart(2, '0');
  const min = expert
    ? 8 + Math.floor((i - 48) / 5)
    : night
      ? 6 + (i % 3)
      : i < 32
        ? 6
        : i < 40
          ? 6 + (i % 2)
          : 7 + (i % 2);
  for (let round = 0; round < 16000; round++) {
    const t = tides[rand(tides.length)];
    const b = Array.from({ length: 36 }, () => 'ABCD'[rand(4)]);
    const c = expert && i % 3 === 0 ? 3 : 2;
    const obstacles = i < 32 ? 0 : 1 + rand(3);
    const port = 1 + rand(4);
    function place(o) {
      let j;
      do {
        j = rand(o === 'X' ? 30 : 35);
      } while (!'ABCD'.includes(b[j]) || j === 30 + port);
      b[j] = o;
    }
    for (let j = 0; j < c; j++) place('X');
    for (let j = 0; j < obstacles; j++) place('#');
    const groups = E.groups(b.join(''));
    if (groups.length < 4 || groups.length > (round < 500 ? 7 : 9)) continue;
    const energy = min - 2 * Number(round % 3 === 0);
    const l = { rows: b.join('').match(/.{6}/g), port, energy, tide: t, id };
    let p;
    try {
      p = prove(l, round < 500 ? 1400 : 3800);
    } catch (err) {
      if (err.message === 'limit') continue;
      throw err;
    }
    if (!p || p.n < min || p.n > min + 1 || p.greedy || p.good.length > (expert || i % 8 === 7 ? 1 : 2))
      continue;
    if (expert && p.ways > 2) continue;
    if (p.states < 80) continue;
    l.par = p.n;
    l.route = p.route;
    book.push(l);
    proofs[id] = p;
    console.log(id, round, p.n, p.states, p.ways, p.good.length);
    done = true;
    break;
  }
  if (!done) throw Error('missing ' + id);
  fs.mkdirSync('data/staging', { recursive: true });
  fs.writeFileSync('data/staging/levels.json', JSON.stringify(book, null, 2) + '\n');
  fs.writeFileSync('data/staging/proofs.json', JSON.stringify(proofs, null, 2) + '\n');
}
