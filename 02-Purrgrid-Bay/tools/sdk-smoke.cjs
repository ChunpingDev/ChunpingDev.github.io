const { chromium } = require('playwright'),
  a = require('node:assert/strict'),
  path = require('path'),
  { pathToFileURL } = require('url'),
  L = require('../data/levels.json'),
  scenario = require('./cases.cjs');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const sdk = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
  try {
    async function launch(mode, opts = {}) {
      const p = await browser.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
      p.setDefaultTimeout(4800);
      p.on('pageerror', (e) => {
        throw e;
      });
      const i = opts.i ?? 3;
      await p.addInitScript(
        (profile) => {
          localStorage.setItem('pgb.v4', JSON.stringify(profile));
          window.signals = [];
        },
        {
          version: 4,
          coins: 500,
          tokens: 0,
          medals: Object.fromEntries(L.slice(0, i).map((l) => [l.id, 3])),
          freeHints: { V04: true },
          freeContinue: false,
          failures: { V04: 2 },
        },
      );
      await p.route(sdk, (r) =>
        mode === 'outage'
          ? r.abort()
          : r.fulfill({
              contentType: 'application/javascript',
              body: `
 window.CrazyGames={SDK:{init:async()=>{},data:localStorage,user:{systemInfo:{locale:'en-US'}},
 game:{gameplayStart(){signals.push('start')},gameplayStop(){signals.push('stop')},happytime(){signals.push('happy')}},
 banner:{requestBanner(x){signals.push(x.width)},clearBanner(){signals.push('clear')}},
 ad:{hasAdblock:async()=>${mode === 'blocked'},requestAd(type,c){
 signals.push(type);c.adStarted();setTimeout(()=>{if(${mode === 'noFill'}||type==='midgame')c.adError({code:'adCooldown'});c.adFinished();c.adError()},20)
 }}}};`,
            }),
      );
      await p.goto(
        pathToFileURL(
          path.resolve('dist/crazygames-' + (mode === 'off' ? 'basic' : 'full') + '/index.html'),
        ).href,
      );
      await p.waitForSelector('.tile');
      const act = (k) => p.click('#panel [data-act="' + k + '"]');
      const get = () => p.evaluate(() => JSON.parse(localStorage.getItem('pgb.v4')));
      const signals = () => p.evaluate(() => signals);
      const play = async (steps) => {
        for (const idx of steps) await p.click('[data-i="' + idx + '"]');
      };
      return { p, act, get, signals, play, close: () => p.context().close() };
    }
    for (const mode of ['off', 'blocked', 'outage', 'noFill', 'full']) {
      const { p, act, get, close } = await launch(mode);
      await p.click('#hint');
      await p.waitForSelector('[data-act=pay]');
      if (mode === 'full' || mode === 'noFill') {
        const sizes = await p
          .locator('.choiceRow button')
          .evaluateAll((nodes) => nodes.map((el) => [el.offsetWidth, el.offsetHeight]));
        a.equal(sizes.length, 2);
        a.deepEqual(...sizes);
        await act('watch');
        if (mode === 'noFill') {
          await p.waitForSelector('[data-act=watch]', { state: 'detached' });
          a.equal((await get()).coins, 500);
          a.equal(await p.locator('.clue').count(), 0);
        }
      } else a.equal(await p.locator('[data-act=watch]').count(), 0);
      if (mode !== 'full') await act('pay');
      await p.waitForSelector('.clue');
      a.equal((await get()).coins, mode === 'full' ? 500 : 420);
      await close();
    }
    for (const kind of ['refill', 'stuck', 'double', 'extra', 'next', 'decline']) {
      const fixture = ['refill', 'decline'].includes(kind)
        ? scenario('refill')
        : kind === 'stuck'
          ? scenario('stuck')
          : { i: 3, steps: L[3].route };
      const { p, act, get, signals, play, close } = await launch('full', fixture);
      await play(fixture.steps);
      await p.waitForSelector('#panel[open]');
      if (kind === 'extra') {
        await act('claim');
        await act('extra');
      } else if (kind === 'next') {
        await act('next');
        await p.waitForSelector('#tag:text("05")');
        a.ok((await signals()).includes('midgame'));
        await close();
        continue;
      } else await act(kind === 'stuck' ? 'skipLevel' : kind === 'double' ? 'double' : 'continue');
      if (kind === 'decline') {
        await act('decline');
        await act('restart');
        a.ok(!(await signals()).includes('midgame'));
        await close();
        continue;
      }
      const before = (await get()).coins;
      await act('watch');
      await p.waitForSelector('[data-act=watch]', { state: 'detached' });
      const profile = await get();
      if (kind === 'refill') a.equal(await p.getAttribute('#cells', 'aria-valuenow'), '3');
      if (kind === 'stuck') {
        a.equal(profile.skips.V04, true);
        a.equal(profile.medals.V04, undefined);
      }
      if (kind === 'double' || kind === 'extra') a.ok(profile.coins > before);
      a.equal((await signals()).filter((x) => x === 'rewarded').length, 1);
      await close();
    }
    const { p, act, signals } = await launch('full');
    await p.click('#map');
    await p.waitForSelector('#bayPlacement', { timeout: 8000 });
    a.ok((await signals()).includes(728));
    await act('back');
    a.equal(await p.locator('#bayPlacement').count(), 0);
    a.ok((await signals()).includes('clear'));
    console.log(
      'Chrome simulated SDK: off, adblock, outage, no-fill, five placements, break pacing, banner cleanup passed',
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
