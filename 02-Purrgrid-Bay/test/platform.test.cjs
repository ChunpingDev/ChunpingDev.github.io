const test = require('node:test'),
  a = require('node:assert/strict'),
  make = require('../src/platform'),
  bundle = require('../tools/build.cjs');
const context = { cleared: true };
async function setup({ blocked = false, reply, timeout = 100 } = {}) {
  const signals = [],
    locks = [],
    mutes = [],
    data = {},
    local = {};
  let listener;
  const adapter = make({
    timeout,
    lock: (v) => locks.push(v),
    mute: (v) => mutes.push(v),
    storage: () => ({ getItem: (k) => local[k], setItem: (k, v) => (local[k] = v) }),
  });
  await adapter.init(async () => ({
    game: {
      gameplayStart() {
        signals.push('start');
      },
      gameplayStop() {
        signals.push('stop');
      },
      addSettingsChangeListener(fn) {
        listener = fn;
      },
    },
    data: { setItem: (k, v) => (data[k] = v), getItem: (k) => data[k] },
    ad: {
      hasAdblock: async () => blocked,
      requestAd(type, c) {
        signals.push(type);
        reply?.(c);
      },
    },
  }));
  return { adapter, signals, locks, mutes, listener, local, data };
}
test('No SDK or ad code in basic, only SDK v3 in ads-off, full includes both', () => {
  const basic = bundle(),
    off = bundle({ target: 'crazygames', ads: 'off' }),
    full = bundle({ target: 'crazygames', ads: 'on' });
  for (const file of [basic, off])
    a.doesNotMatch(file, /requestAd\(|requestBanner\(|data-act="watch"|showRewarded|adStarted/);
  a.doesNotMatch(basic, /crazygames-sdk/);
  a.match(off, /crazygames-sdk-v3/);
  a.match(full, /requestAd\(/);
  a.throws(() => bundle({ target: 'basic', ads: 'on' }));
});
test('Only post V03 breaks qualify, with no district or time gate', async () => {
  const { adapter: p, signals } = await setup({ reply: (c) => c.adFinished() });
  for (const action of ['next', 'continueSea', 'failedRetry']) {
    a.equal(await p.showMidgame(action, { cleared: false }), false);
    a.equal(await p.showMidgame(action, context), true);
  }
  for (const action of ['map', 'settings', 'help', 'shop', 'retry'])
    a.equal(await p.showMidgame(action, context), false);
  a.deepEqual(signals, Array(3).fill('midgame'));
});
test('Rewarded continue offered or viewed excludes a midgame at that break', async () => {
  const { adapter: p, signals } = await setup({ reply: (c) => c.adFinished() });
  for (const condition of [{ continueOffered: true }, { rewarded: true }])
    a.equal(await p.showMidgame('failedRetry', { ...context, ...condition }), false);
  a.deepEqual(signals, []);
});
test('Adblock and unavailable SDK keep requests disabled', async () => {
  for (const p of [(await setup({ blocked: true })).adapter, make({})]) {
    a.equal(p.enabled, false);
    a.equal(await p.showRewarded(), false);
  }
});
test('No fill, cooldown, timeout and late duplicates never pay or double unlock', async () => {
  for (const code of ['noFill', 'adCooldown', 'adsDisabled', 'timeout']) {
    const {
      adapter: p,
      locks,
      mutes,
    } = await setup({
      reply: (c) => {
        if (code !== 'timeout') {
          c.adError({ code });
          c.adFinished();
        }
      },
      timeout: 12,
    });
    a.equal(await p.showRewarded(), false);
    a.deepEqual(locks, [true, false]);
    a.deepEqual(mutes, [false]);
  }
});
test('No ad while playing, mute only on adStarted, deduplicate lifecycle', async () => {
  let callback;
  const { adapter: p, signals, locks, mutes, listener } = await setup({ reply: (c) => (callback = c) });
  p.gameplayStart();
  p.gameplayStart();
  a.equal(await p.showRewarded(), false);
  p.gameplayStop();
  p.gameplayStop();
  const result = p.showRewarded();
  a.deepEqual(mutes, [false]);
  callback.adStarted();
  listener({ muteAudio: true });
  callback.adFinished();
  callback.adError();
  a.equal(await result, true);
  a.deepEqual(locks, [true, false]);
  a.equal(mutes.at(-1), true);
  a.deepEqual(signals, ['start', 'stop', 'rewarded']);
});
test('Cloud saves debounce and preserve synchronous local fallback', async () => {
  const { adapter: p, local, data } = await setup();
  p.save('a', '1');
  p.save('a', '2');
  a.equal(local.a, '2');
  a.equal(data.a, undefined);
  p.flush();
  a.equal(data.a, '2');
});
