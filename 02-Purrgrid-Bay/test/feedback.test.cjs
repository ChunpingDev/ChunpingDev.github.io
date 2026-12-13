const test = require('node:test'),
  a = require('node:assert/strict');
const { oneTap, tier } = require('../src/feedback');
test('Rapid duplicate taps cannot commit twice and a second gesture is buffered only once', () => {
  const input = oneTap();
  input.begin(10);
  for (let i = 0; i < 12; i++) a.equal(input.queue(10, false), false);
  a.equal(input.queue(3, true), true);
  a.equal(input.queue(4, false), false);
  a.deepEqual(input.take(), { i: 3, kbd: true });
  a.equal(input.take(), null);
  input.begin(4);
  input.queue(8, true);
  input.begin(3);
  a.equal(input.take(), null);
});
test('Group size feedback thresholds', () =>
  a.deepEqual([2, 3, 4, 5, 6, 8, 9, 17].map(tier), [0, 0, 1, 1, 2, 2, 3, 3]));
