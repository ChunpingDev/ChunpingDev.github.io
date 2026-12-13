const test = require('node:test'),
  a = require('node:assert/strict');
const E = require('../src/engine'),
  P = require('../src/solver'),
  L = require('../data/levels.json');
const frozen = require('../data/opening.json'),
  legacy = frozen.V03;
function state(levels = L) {
  const context = {
    document: { getElementById() {} },
    Tide: E,
    Paint: {},
    LEVELS: levels,
    matchMedia: () => ({ matches: true }),
  };
  return require('node:vm').runInNewContext(
    require('node:fs').readFileSync('src/state.js', 'utf8') +
      '\n({store,storm,daily,read:()=>({s,runDate})})',
    context,
  );
}
function trace(l, route = l.route) {
  let s = E.start(l);
  return route.map((i) => (s = E.move(l, s, i).next));
}
test('R01 adjacency and hollow square', () => {
  a.equal(E.groups('ABBA').length, 0);
  const [g] = E.groups('AAAABAAAA');
  a.equal(g.square, -1);
  a.equal(g.a.length, 8);
});
test('R02 overlapping loops give one capped refund', () => {
  const l = { rows: ['AAA', 'AAA', 'XBC'], port: 1, tide: 'D', energy: 12 };
  const [s] = trace(l, [0]);
  a.equal(s.e, 12);
  a.equal(s.k, 1);
});
test('R03 original V03 D2 loses and undo restores', () => {
  const ui = state([legacy]),
    l = legacy;
  ui.store.reset(0, 0);
  ui.store.commit(trace(l, [8])[0]);
  ui.store.restore(0);
  a.deepEqual(ui.read().s, E.start(l));

  a.equal(E.status(trace(legacy, [8])[0]), 'flat');
  a.equal(P.isWinnable(legacy, trace(legacy, [8])[0]), false);
});
test('R04 last charge delivery wins', () => {
  const run = trace(legacy, [5, 8, 22]);
  a.deepEqual(
    run.map((s) => s.e),
    [2, 1, 0],
  );
  a.equal(E.status(run.at(-1)), 'won');
});
test('R05 sequential deliveries', () =>
  a.deepEqual(
    trace(frozen.V25).map((s) => E.count(s.b)),
    [2, 2, 2, 1, 0],
  ));
test('R06 S01 Storm restrictions and three cores', () => {
  const ui = state([frozen.S01]);
  ui.store.reset(0, 0);
  a.ok(ui.storm());
  a.equal(E.count(ui.read().s.b), 3);
});
test('R07 reefs and last two deliveries', () => {
  const l = frozen.S12,
    run = trace(l);
  for (const s of run)
    for (const [i, c] of [...E.start(l).b].entries()) if (c === '#') a.equal(s.b[i], c);
  a.equal(run.length, 11);
  a.equal(run.at(-1).e, 1);
  a.deepEqual(
    run.slice(-3).map((s) => E.count(s.b)),
    [2, 1, 0],
  );
});
test('R08 UTC retry captures day', () => {
  const ui = state();
  ui.store.reset(ui.daily(10), 10);
  ui.store.reset(ui.daily(ui.read().runDate), ui.read().runDate);
  a.equal(ui.read().runDate, 10);
  a.notEqual(ui.daily(11), ui.daily(10));
});
test('All route prefixes remain winnable', async () => {
  let worst = 0,
    id;
  for (const l of L) {
    const t = performance.now();
    const answer = P.solve(l, E.start(l));
    const elapsed = performance.now() - t;
    if (elapsed > worst) {
      worst = elapsed;
      id = l.id;
    }
    a.deepEqual(answer.route, l.route);
    for (const s of [E.start(l), ...trace(l)]) {
      a.equal(P.isWinnable(l, s), true);
      a.equal(P.nextHint(l, s), l.route[s.m] ?? null);
    }
  }
  console.log('Worst cold solve', id, worst.toFixed(2), 'ms');
});
test('A capped search never poisons a later answer', async () => {
  const l = frozen.V25;
  a.equal(P.solve(l, E.start(l), { limit: 0, table: new Map() }), 'unknown');
  a.equal((await P.prepare(l, E.start(l))).n, l.par);
});

test('53 UTC weeks are unique and Saturday plus Sunday take the top two bands', () => {
  const { daily } = state();
  const dates = Array.from({ length: 371 }, (_, d) => daily(d));
  a.equal(new Set(dates).size, 371);
  const par = (i) => L[i].par;
  const weekend = dates.filter((_, d) => [2, 3].includes(d % 7));
  a.ok(Math.min(...weekend.map(par)) >= Math.max(...dates.filter((i) => !weekend.includes(i)).map(par)));
  a.equal(daily(-1), daily(370));
});
