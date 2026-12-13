const test = require('node:test');
const assert = require('node:assert/strict');
const bundle = require('../tools/build.cjs');
test('building offline first preserves all nine full-build reward labels', () => {
  const basic = bundle();
  assert.doesNotMatch(basic, /#debug|"watch":|requestAd\(/);
  const full = bundle({ target: 'crazygames', ads: 'on' });
  assert.equal(full.match(/"watch":/g).length, 9);
  assert.match(bundle({ debug: true }), /#debug/);
});
