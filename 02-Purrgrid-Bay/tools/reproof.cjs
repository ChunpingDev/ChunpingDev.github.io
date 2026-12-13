const fs = require('node:fs'),
  book = require('../data/levels.json'),
  prove = require('./search.cjs'),
  all = {};
for (const l of book) {
  const p = prove(l);
  if (!p) throw Error('Unsolvable ' + l.id);
  l.route = p.route;
  l.par = p.n;
  all[l.id] = p;
}
if (book.length < 431 || Object.keys(all).length !== book.length)
  throw Error('Missing or duplicate runs');
for (const [k, v] of Object.entries({ levels: book, proofs: all }))
  fs.writeFileSync('data/' + k + '.json', JSON.stringify(v, null, 2) + '\n');
