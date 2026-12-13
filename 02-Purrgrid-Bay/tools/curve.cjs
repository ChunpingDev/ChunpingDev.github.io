const fs = require('node:fs'),
  E = require('../src/engine'),
  P = require('../data/proofs.json');
const book = require('../data/levels.json');
function metrics(level) {
  const p = P[level.id];
  return [Number(p.greedy), +(p.good.length / p.open).toFixed(4), p.n, p.states, level.energy - p.n];
}
function chart() {
  const voyage = book.filter((l) => l.id[0] === 'V');
  const w = 50 + voyage.length * 12;
  const bars = voyage.map((l, i) => {
    const [greedy, ratio, n, states, slack] = metrics(l);
    const x = 36 + i * 12;
    return (
      '<g><title>' +
      [l.id, n + ' moves', ratio + ' winning', states + ' states', slack + ' slack'].join(' / ') +
      '</title><rect x="' +
      x +
      '" y="' +
      (192 - n * 13) +
      '" width="10" height="' +
      n * 13 +
      '" fill="' +
      (greedy ? '#2fc5a7' : '#4190bc') +
      '"/><circle cx="' +
      (x + 5) +
      '" cy="' +
      (192 - 130 * ratio) +
      '" r="3" fill="#ffca54"/>' +
      (i % 8 ? '' : '<text x="' + x + '" y="209">' + l.id + '</text>') +
      '</g>'
    );
  });
  fs.writeFileSync(
    'docs/curve.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="226" font-family="sans-serif" font-size="11" fill="white"><rect width="100%" height="100%" fill="#103045"/><text x="16" y="23">Shortest route · teal = greedy win · gold = share of winning openings (10 = 100%)</text>' +
      [2, 4, 6, 8, 10].map((v) => '<text x="12" y="' + (195 - v * 13) + '">' + v + '</text>').join('') +
      bars.join('') +
      '</svg>\n',
  );
}
module.exports = { metrics, chart };
if (require.main === module) require('./check.cjs');
