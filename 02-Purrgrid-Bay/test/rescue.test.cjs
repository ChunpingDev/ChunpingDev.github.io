const test = require('node:test'),
  a = require('node:assert/strict'),
  E = require('../src/engine'),
  P = require('../src/solver'),
  R = require('../src/rescue'),
  F = require('../data/opening.json');
test('stars depend only on moves', () => {
  a.deepEqual(
    [1, 4, 5, 6, 7, 10].map((m) => R.stars(m, 4)),
    [3, 3, 2, 2, 1, 1],
  );
});
test('R14 only a proven refill can be offered once', async () => {
  const l = F.V03,
    flat = { ...E.start(l), e: 0 };
  a.equal((await R.refill(l, flat, false, E, P)).e, 3);
  a.equal(flat.e, 0);
  a.equal(E.refill({ ...flat, e: 11 }).e, 12);
  for (const solver of [P, { prepare: async () => 'unknown' }]) {
    const stuck = { ...flat, b: 'XBCBCACAB' };
    a.equal(await R.refill(l, stuck, false, E, solver), null);
  }
  a.equal(await R.refill(l, flat, false, E, { prepare: async () => 'unknown' }), null);
  a.equal(await R.refill(l, flat, true, E, P), null);
  a.equal(await R.refill(F.S01, flat, false, E, P), null);
});
test('R15 skip charges once and grants no medal', () => {
  const p = { medals: {}, skips: {}, failures: { V04: 2 }, coins: 200 };
  a.equal(R.skip(p, 'V04'), false);
  p.failures.V04++;
  a.equal(R.skip(p, 'V04'), true);
  a.equal(p.coins, 50);
  a.deepEqual(p.medals, {});
  a.equal(p.skips.V04, true);
  a.equal(R.skip(p, 'V04', true), false);
});
test('R16 a nudge must start a proven path', async () => {
  const l = F.V03,
    s = E.start(l);
  const i = await R.nudge(l, s, P);
  a.ok(P.isWinnable(l, E.move(l, s, i).next));
  a.equal(await R.nudge(l, E.move(l, s, 8).next, P), null);
  a.equal(await R.nudge(l, s, { prepare: async () => 'unknown' }), null);
  a.equal(await R.nudge(F.S01, s, P), null);
});
