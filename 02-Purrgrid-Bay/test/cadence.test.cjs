const test = require('node:test'),
  a = require('node:assert/strict'),
  E = require('../src/engine'),
  L = require('../data/levels.json'),
  P = require('../data/proofs.json');
const crypto = require('node:crypto');
// Feed identical timestamped inputs on the first refresh after their deadline.
// No timer or state counter is advanced by the number of rendered frames.
function replay(hz) {
  const hash = crypto.createHash('sha256');
  let count = 0;
  for (const level of L) {
    let state = E.start(level),
      step = 0;
    for (let frame = 0; step < level.route.length; frame++) {
      const elapsed = (frame * 1000) / hz;
      if (elapsed < (step + 1) * 510) continue;
      const move = E.move(level, state, level.route[step]);
      state = move.next;
      a.equal(state.b, P[level.id].trace[step][6]);
      hash.update(JSON.stringify(state));
      step++;
      count++;
    }
    a.equal(E.status(state), 'won');
  }
  return { count, hash: hash.digest('hex') };
}
test('60, 144 and 165 Hz synthetic refresh timelines replay the same states', () => {
  const reference = replay(60);
  a.deepEqual(replay(144), reference);
  a.deepEqual(replay(165), reference);
  console.log('Cadence trace', reference.count, reference.hash);
});
