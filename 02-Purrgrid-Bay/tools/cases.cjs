const E = require('../src/engine'),
  P = require('../src/solver'),
  L = require('../data/levels.json');
// Generate integration scenarios from the current manifest. No opening coordinates are hardcoded.
function findCase(kind) {
  for (let i = 3; i < 120; i++) {
    const level = L[i],
      stack = [[E.start(level), []]],
      seen = new Set();
    while (stack.length) {
      const [s, steps] = stack.pop(),
        key = [s.b, s.e, s.phase, s.reverse, s.buoy].join(':');
      if (seen.has(key)) continue;
      seen.add(key);
      const status = E.status(s);
      if (status === 'won') continue;
      if (kind === 'loss' && status === 'play' && steps.length === 1 && P.isWinnable(level, s) === false)
        return { i, steps };
      if (kind === 'refill' && status === 'flat' && P.isWinnable(level, E.refill(s)) === true)
        return { i, steps };
      if (kind === 'stuck' && status === 'stuck') return { i, steps };
      if (status !== 'play' || (kind === 'loss' && steps.length)) continue;
      for (const g of E.groups(s.b)) stack.push([E.advance(level, s, g).next, [...steps, g.a[0]]]);
    }
  }
  throw Error('No scenario ' + kind);
}
module.exports = findCase;
