const E = require('../src/engine.js');
function prove(l, limit = Infinity) {
  const first = E.start(l),
    stats = {};
  const x = require('../src/solver.js').solve(l, first, { limit, stats, table: new Map() });
  if (x === 'unknown') throw Error('limit');
  if (!x) return null;
  let s = first;
  const trace = [];
  for (const i of x.route) {
    const t = E.move(l, s, i);
    trace.push([i, t.d, t.g.a.length, t.g.square >= 0 ? 1 : 0, t.next.e, t.deliveries.length, t.next.b]);
    s = t.next;
  }
  if (E.count(s.b)) throw Error('Undelivered color');
  let greedy = first;
  while (E.status(greedy) === 'play') {
    const g = E.groups(greedy.b).sort((a, b) => b.a.length - a.a.length)[0];
    greedy = E.advance(l, greedy, g).next;
  }
  return {
    ...x,
    ...stats,
    greedy: E.status(greedy) === 'won',
    open: E.groups(first.b).length,
    loops: s.k,
    trace,
  };
}
module.exports = prove;
