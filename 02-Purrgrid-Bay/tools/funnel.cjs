const fs = require('node:fs');
const E = require('../src/engine');
const prove = require('./search.cjs');
const introductions = [9, 17, 25, 49, 57, 65, 73];
function rule(n) {
  const [floor, slack] =
    n <= 3
      ? [0.85, 0]
      : n <= 8
        ? [0.6, 3]
        : n <= 16
          ? [0.4, 3]
          : n <= 40
            ? [0.25, 2]
            : n <= 80
              ? [0.15, 2]
              : [0.08, 1];
  return { slack, floor: Math.max(introductions.includes(n) ? 0.7 : 0, n % 8 ? floor : floor * 0.6) };
}
// Common random numbers keep comparisons stable when swapping boards within a district.
// Each edge is a connected group, not an individual cell. Cache deterministic transitions.
function sample(l, trials = 5000) {
  let seed = 0x50474234,
    wins = 0;
  function pick(n) {
    const end = 4294967296 - (4294967296 % n);
    let x;
    do {
      seed = (seed + 0x6d2b79f5) >>> 0;
      x = seed;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      x = (x ^ (x >>> 14)) >>> 0;
    } while (x >= end);
    return x % n;
  }
  const root = { s: E.start(l) };
  for (let t = 0; t < trials; t++) {
    let node = root;
    for (;;) {
      const s = node.s;
      if (!node.groups) {
        if (!E.count(s.b)) {
          wins++;
          break;
        }
        if (!s.e) break;
        node.groups = E.groups(s.b);
        node.edges = [];
      }
      if (!node.groups.length) break;
      const i = pick(node.groups.length);
      node = node.edges[i] ??= { s: E.advance(l, s, node.groups[i]).next };
    }
  }
  return wins / trials;
}
function metrics(l) {
  const p = prove(l);
  return {
    id: l.id,
    energy: l.energy,
    shortest: p.n,
    slack: l.energy - p.n,
    winningOpenings: +(p.good.length / p.open).toFixed(5),
    greedy: +p.greedy,
    randomWin: sample(l),
    states: p.states,
  };
}
function validate(rows) {
  const errors = [];
  const v = rows.filter((row) => row.id[0] === 'V');
  if (v.length !== 120) errors.push('Expected 120 Adventure levels');
  for (const [i, row] of v.entries()) {
    const n = i + 1,
      { floor, slack } = rule(n);
    if (row.randomWin < floor || row.slack < slack || (n <= 3 && !row.greedy))
      errors.push(row.id + ' floor/greedy/slack');
    if (i % 8 === 0) {
      const [a, b, c, d, e, f, g, h] = v.slice(i, i + 8).map((x) => x.randomWin);
      if (!(a > b && b > c && c > d && d > e && f > e && g < f && h < Math.min(g, e)))
        errors.push(row.id + ' district shape');
    }
  }
  for (const r of rows) if (r.id[0] === 'N' && r.slack !== 2) errors.push(r.id + ' daily slack');
  return errors;
}
module.exports = { sample, metrics, rule, validate, introductions };
if (require.main === module) {
  const rows = require('../data/levels.json').map(metrics);
  fs.writeFileSync(
    'data/funnel.csv',
    [Object.keys(rows[0]), ...rows.map(Object.values)].map((r) => r.join(',')).join('\n') + '\n',
  );
  const errors = validate(rows);
  console.log(rows.length, 'levels x 5000 playouts;', errors.length, 'violations');
  if (errors.length) {
    console.error(errors.slice(0, 25).join(', '));
    process.exitCode = 1;
  }
}
