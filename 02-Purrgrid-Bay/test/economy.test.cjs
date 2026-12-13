const test = require('node:test'),
  a = require('node:assert/strict');
const R = require('../src/save'),
  E = require('../src/economy'),
  { payout } = require('../src/feedback');
const profile = () => R.migrate(null, []);
test('UTC claim, no duplicate after reload, token days and extra once', () => {
  let p = profile();
  for (const [i, amount] of E.calendar.entries()) {
    a.equal(E.claim(p, i + 100), amount);
    p = R.migrate(p, []);
    a.equal(E.claim(p, i + 100), 0);
  }
  a.equal(p.tokens, 5);
  a.equal(p.coins, 430);
  a.equal(E.claim(p, 106, true), 150);
  a.equal(E.claim(p, 106, true), 0);
  a.equal(E.claim(p, 107), 20);
  a.equal(E.claim(p, 106), 0);
  a.equal(E.claim(p, 109), 20);
});
test('Missions rotate on UTC day, award automatically once and persist', () => {
  const p = profile(),
    list = E.missions(p, 90);
  a.equal(new Set(list.map((t) => t.key)).size, 3);
  const changes = Object.fromEntries(Object.keys(E.pool).map((k) => [k, 99]));
  const amount = E.advance(p, 90, changes);
  a.ok(amount >= 90 && amount <= 180);
  a.equal(E.advance(R.migrate(p, []), 90, changes), 0);
  a.ok(E.missions(p, 91).every((t) => !t.paid && !t.count));
});
test('Purchases preserve achievement stars and ownership', () => {
  const p = profile();
  p.stars = 22;
  p.coins = 200;
  a.equal(E.buy(p, 'outfit', 8), false);
  a.ok(E.buy(p, 'skin', 1));
  a.ok(E.buy(p, 'skin', 1));
  a.ok(E.buy(p, 'skin', 0));
  a.equal(p.coins, 50);
  a.equal(p.stars, 22);
  a.equal(E.buyToken(p), false);
  p.coins = 80;
  a.ok(E.buyToken(p));
  a.equal(p.tokens, 4);
});
test('One free hint per early board and no negative balance', () => {
  const p = profile();
  a.ok(E.hint(p, 'V10'));
  a.equal(p.tokens, 3);
  a.ok(E.hint(p, 'V10'));
  a.ok(E.hint(p, 'N01'));
  a.ok(E.hint(p, 'V11'));
  a.equal(E.hint(p, 'V11'), false);
  a.ok(E.hint(p, 'V01'));
  a.equal(p.tokens, 0);
});
test('Payouts count each endless delivery once even after rewind', () => {
  const p = profile(),
    run = { credited: 0, coinGain: 0 };
  a.equal(payout(3, 2, true), 58);
  a.equal(payout(1, 0, false), 15);
  for (const n of [1, 0, 1, 2]) E.creditSea(p, run, n);
  a.equal(p.coins, 10);
  a.equal(run.coinGain, 10);
});
