const test = require('node:test'),
  a = require('node:assert/strict'),
  R = require('../src/save'),
  L = require('../data/levels.json');
test('migrate v2 without touching the original', () => {
  const old = JSON.stringify({
    version: 2,
    medals: { V01: 3, V02: 4 },
    pref: { music: 2, fx: 0, reduce: true, holdSeen: true },
    night: { day: 3, best: 7 },
  });
  const db = { 'pgb.v2': old };
  const { profile: p } = R.load({ getItem: (k) => db[k] ?? null, setItem: (k, v) => (db[k] = v) }, L);
  a.equal(db['pgb.v2'], old);
  a.equal(p.stars, 3);
  a.equal(p.settings.music, 1);
  a.equal(p.settings.fx, 0);
  a.ok(p.seenTips.holdSeen);
  a.equal(p.night.best, 7);
  a.deepEqual(JSON.parse(db[R.key]), p);
});
test('Storage errors preserve progress in memory', () => {
  const store = {
    getItem: () => JSON.stringify({ version: 2, medals: { V01: 2 } }),
    setItem: () => {
      throw Error();
    },
  };
  const value = R.load(store, L);
  a.ok(value.memory);
  a.equal(value.profile.stars, 2);
  for (const raw of ['{', '{"version":99}']) a.ok(R.load({ getItem: () => raw }, L).memory);
});
test('UTC streak and first clear reward are idempotent', () => {
  const p = R.migrate(null, L);
  for (const d of [30, 30, 31, 29]) R.dailyClear(p, d, 4);
  a.equal(p.coins, 100);
  a.equal(p.stars, 0);
  a.equal(p.streak.count, 2);
  R.dailyClear(p, 35, 7);
  a.equal(p.streak.count, 1);
});

test('v4 converts only unspent v3 stars once and preserves ownership, settings and streak', () => {
  const legacy = JSON.stringify({
    version: 3,
    stars: 2,
    medals: { V01: 3, V02: 3 },
    settings: { language: 'pl', music: 0.3 },
    seenTips: { hintSeen: true, holdSeen: true },
    cosmetics: { owned: ['skin3', 'outfit2', 'boat2'], skin: 3, outfit: 2, boat: 2 },
    streak: { lastDay: 21, count: 5 },
  });
  const db = { 'pgb.v3': legacy };
  const storage = { getItem: (k) => db[k] ?? null, setItem: (k, v) => (db[k] = v) };
  const p = R.load(storage, L).profile;
  a.equal(p.version, 4);
  a.equal(p.stars, 6);
  a.equal(p.coins, 50);
  a.equal(p.tokens, 3);
  a.equal(p.settings.language, 'pl');
  a.equal(p.streak.count, 5);
  a.ok(p.seenTips.hintSeen && p.seenTips.holdSeen);
  a.equal(p.cosmetics.skin, 3);
  a.equal(db['pgb.v3'], legacy);
  a.deepEqual(R.load(storage, L).profile, p);
});
