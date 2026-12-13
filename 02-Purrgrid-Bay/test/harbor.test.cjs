const test = require('node:test'),
  a = require('node:assert/strict'),
  E = require('../src/engine'),
  P = require('../src/solver');
const level = { rows: ['XBC', 'A*C', 'AAB'], tide: 'D', port: 0, energy: 4 };
test('R09 barnacle holds until edge contact and breaks before drift', () => {
  const s = E.start(level);
  const far = { ...level, rows: ['XBCC', 'A*BB', 'AABB', 'ABCD'] };
  a.equal(E.move(far, E.start(far), 2).next.b[5], '*');
  const b = E.move(level, s, 3).next.b;
  a.ok(!b.includes('*'));
  a.equal(b[7], 'B');
  a.equal(P.nextHint(level, s), 3);
});

test('R10 simultaneous twin dock arrivals count separately', () => {
  const l = { ...level, rows: ['XBX', 'AAA', 'AAA'], ports: [0, 2] };
  const r = E.move(l, E.start(l), 3);
  a.deepEqual(r.deliveries, [6, 8]);
  a.equal(E.count(r.next.b), 0);
  a.equal(P.solve(l, E.start(l)).n, 1);
});

test('R11 wrong colors stay on board even at the bottom', () => {
  const l = { ...level, rows: ['YBX', 'AAA', 'AAA'], ports: [0, 2], colors: ['X', 'Y'] };
  const s = E.start(l);
  a.equal(E.move(l, s, 3).deliveries.length, 0);
  a.equal(P.solve(l, s), null);
  a.equal(E.move({ ...l, colors: ['Y', 'X'] }, s, 3).deliveries.length, 2);
});

test('R12 buoy moves with its token then reverses future tides once', () => {
  const l = { ...level, rows: ['XBB', 'ACC', 'AAA'], tide: 'DLUR', buoy: 1 };
  const s = E.start(l),
    r = E.move(l, s, 4);
  a.equal(r.next.buoy, 4);
  a.equal(E.dir(l, r.next), 'L');
  const flip = E.move(l, r.next, 4);
  a.equal(flip.d, 'L');
  a.equal(flip.next.buoy, null);
  a.equal(E.dir(l, flip.next), 'D');
  a.equal(E.dir(l, flip.next, 1), 'R');
  a.equal(E.dir(l, s), 'D');
});

test('R13 seeded runs and exhausted retries always deliver a verified board', async () => {
  const sea = require('../src/sea'),
    levels = require('../data/levels.json');
  for (const score of [0, 3, 6, 9, 12]) {
    for (const tries of [0, 10]) {
      const play = () => sea.generate(417, score, levels, E, P, tries);
      const l = await play();
      a.deepEqual(l, await play());
      a.equal(l.energy, Math.max(5, l.par + 2));
      a.equal(P.solve(l, E.start(l)).n, l.par);
    }
  }
});
