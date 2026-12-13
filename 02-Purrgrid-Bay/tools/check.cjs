const a = require('node:assert/strict'),
  fs = require('node:fs'),
  E = require('../src/engine.js'),
  prove = require('./search.cjs'),
  L = require('../data/levels.json'),
  P = require('../data/proofs.json');
const V = L.filter((l) => l.id.startsWith('V')).length;
a.ok(V >= 120);
a.equal(L.length, V + 12 + 371);
a.equal(new Set(L.map((l) => l.rows.join(''))).size, L.length);
a.equal(E.groups('ABBA').length, 0);
a.equal(E.groups('AAAABAAAA')[0].square, -1);
a.equal(E.groups('AAAAAABBB').length, 2);
const test = { rows: ['XAB', 'A#A', 'ABB'], port: 0, energy: 1, tide: 'D' };
const original = E.start(test);
a.equal(E.status(E.move(test, original, 3).next), 'won');
a.equal(E.status(E.move(test, original, 7).next), 'flat');
a.equal(E.move(test, original, 4), null);
a.deepEqual(E.start(test), original);
a.equal(E.move(test, original, 0), null);
a.equal(E.status({ b: 'XBCBCACAB', e: 1 }), 'stuck');
a.equal(E.refill(original).e, 4);
a.equal(original.e, 1);
const totals = {};
const csv = [
  'Run,Grid,Charge,Tides,Dock_column,Cores,Reefs,Shortest,Groups,Winning_openings,Shortest_routes,States,Greedy_win,Example_route,GreedyWin,Opening_ratio,Shortest_moves,Search_states,Charge_slack',
];
for (const [index, l] of L.entries()) {
  const n = l.rows.length,
    p = P[l.id];
  a.equal(
    l.id,
    (index < V ? 'V' : index < V + 12 ? 'S' : 'N') +
      String(index < V ? index + 1 : index < V + 12 ? index - V + 1 : index - V - 11).padStart(2, '0'),
  );
  a.ok([5, 6].includes(n) && l.rows.every((r) => r.length === n && /^[ABCDXY#*]+$/.test(r)));
  if (l.colors) {
    a.deepEqual(l.colors, ['X', 'Y']);
    a.equal(l.ports.length, 2);
    a.ok(l.rows.join('').includes('Y'));
  }
  a.match(l.tide, /^[DLUR]+$/);
  a.ok(
    new Set(E.docks(l)).size === E.docks(l).length &&
      E.docks(l).every((i) => i >= n * (n - 1) && i < n * n),
  );
  a.ok(l.port < n && l.port >= 0 && l.energy <= 12);
  const limit = l.id.startsWith('N') ? 80000 : 20000;
  a.ok(p.states <= limit);
  if (l.id === 'V49') a.ok(l.rows.join('').includes('*') && !p.trace.at(-1)[6].includes('*'));
  a.deepEqual(prove(l, limit), p);
  a.deepEqual(l.route, p.route);
  a.equal(l.par, p.n);
  if (l.buoy != null) {
    a.ok('ABCD'.includes(E.start(l).b[l.buoy]));
    let st = E.start(l);
    for (const idx of p.route) st = E.move(l, st, idx).next;
    a.ok(st.reverse && st.buoy === null);
  }
  let s = E.start(l),
    delivered = 0;
  const col = (i) => 'ABCDEF'[i % n],
    coord = (i) => col(i) + (Math.floor(i / n) + 1);
  const cargo = E.count(s.b);
  a.ok(cargo > 0);
  for (const [step, k] of p.route.entries()) {
    a.equal(E.status(s), 'play');
    const { g, deliveries, next } = E.move(l, s, k);
    delivered += deliveries.length;
    a.equal(E.count(next.b) + delivered, cargo);
    for (let j = 0; j < s.b.length; j++) if (s.b[j] === '#') a.equal(next.b[j], '#');
    a.equal(next.e, Math.min(12, s.e - 1 + 2 * Number(g.square >= 0)));
    a.equal(next.m, step + 1);
    s = next;
  }
  a.equal(E.status(s), 'won');
  a.equal(delivered, cargo);
  if (l.id[0] === 'S') {
    a.ok(p.n >= 8 && p.ways <= 2);
    a.equal(p.good.length, 1);
  }
  const v = (totals[l.id[0]] ??= {
    runs: 0,
    steps: 0,
    oneStart: 0,
    unique: 0,
    greedy: 0,
    totalStarts: 0,
    good: 0,
    max: 0,
    min: 99,
  });
  v.runs++;
  v.steps += l.par;
  v.oneStart += p.good.length === 1;
  v.unique += p.ways === 1;
  v.greedy += p.greedy;
  v.totalStarts += p.open;
  v.good += p.good.length;
  v.max = Math.max(v.max, l.par);
  v.min = Math.min(v.min, l.par);
  csv.push(
    [
      l.id,
      n,
      l.energy,
      l.tide,
      (l.ports || [l.port]).map(col).join(' '),
      cargo,
      l.rows.join('').split('#').length - 1,
      l.par,
      p.open,
      p.good.map(coord).join(' '),
      p.ways,
      p.states,
      Number(p.greedy),
      p.route.map(coord).join(' '),
      ...require('./curve.cjs').metrics(l),
    ].join(','),
  );
}
fs.writeFileSync('data/balance.csv', csv.join('\r\n') + '\r\n');
require('./curve.cjs').chart();
for (const l of L) {
  if (l.id[0] === 'V') a.ok(l.energy - l.par >= require('./funnel.cjs').rule(+l.id.slice(1)).slack);
  if (l.id[0] === 'N') a.equal(l.energy, l.par + 2);
}
console.log(totals);
