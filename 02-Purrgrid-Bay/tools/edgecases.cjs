const { chromium } = require('playwright'),
  path = require('node:path'),
  a = require('node:assert/strict'),
  { pathToFileURL } = require('node:url');
const url = pathToFileURL(path.resolve('Purrgrid-Bay.html')).href;
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } });
    await p.goto(url);
    await p.evaluate(() => document.fonts.ready);
    for (const raw of ['{', '{"version":42}']) {
      await p.evaluate((raw) => localStorage.setItem('pgb.v4', raw), raw);
      await p.reload();
      await p.click('#settings');
      a.equal(await p.textContent('#panel p'), require('../src/i18n/en').temporary);
      await p.locator('[data-vol=fx]').fill('3');
      a.equal(await p.evaluate(() => localStorage.getItem('pgb.v4')), raw);
    }
    await p.evaluate(() => localStorage.removeItem('pgb.v4'));
    await p.reload();
    await p.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw Error('write denied');
      };
    });
    await p.click('#settings');
    await p.locator('[data-vol=fx]').fill('12');
    await p.click('[data-act=back]');
    await p.click('#settings');
    a.equal(await p.textContent('#panel p'), require('../src/i18n/en').temporary);
    await p.reload();
    await p.click('#expert');
    await p.click('[data-act=go131]');
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [360, 640],
      [320, 568],
      [821, 462],
      [800, 450],
      [907, 510],
      [1366, 768],
      [1077, 606],
      [1536, 864],
      [1216, 684],
      [1920, 1080],
      [1080, 607],
      [768, 1024],
      [640, 360],
      [844, 390],
      [568, 320],
      [600, 500],
      [740, 428],
      [934, 430],
      [390, 712],
    ]) {
      await p.setViewportSize({ width, height });
      const [off, unit, bad] = await p.evaluate(() => {
        const box = document.querySelector('.tile').getBoundingClientRect();
        const outside = [
          ...document.querySelectorAll('main,.tile,.controls,nav,#ticket,.bar,.controls button'),
        ]
          .filter((x) => {
            const r = x.getBoundingClientRect();
            return (
              r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5
            );
          })
          .map((x) => x.id || x.className);
        const bad = [
          ...document.querySelectorAll('header,.port,.controls,.controls button,#ticket,.cargo,main'),
        ]
          .filter((x) => x.scrollWidth > x.clientWidth + 2)
          .map((x) => x.id || x.className);
        return [outside, Math.min(box.width, box.height), bad];
      });
      a.ok(
        !off.length && unit >= 43.98 && !bad.length,
        JSON.stringify({ width, height, off, unit, bad }),
      );
    }
    await p.setViewportSize({ width: 1200, height: 720 });
    const t = await p.locator('[data-i="5"]').boundingBox();
    await p.mouse.move(t.x + 8, t.y + 8);
    await p.mouse.down();
    await p.mouse.move(t.x - 35, t.y);
    await p.mouse.up();
    a.equal(await p.textContent('#moves'), '0');
    await p.evaluate(() => {
      Date.now = () => 0;
    });
    await p.click('#map');
    await p.click('[data-act=tabN]');
    await p.click('[data-act=daily]');
    const first = await p.textContent('#tag');
    await p.evaluate(() => {
      Date.now = () => 86400000;
    });
    await p.click('#retry');
    a.equal(await p.textContent('#tag'), first);
    await p.click('#map');
    await p.click('[data-act=daily]');
    a.notEqual(await p.textContent('#tag'), first);
    console.log(
      'Storage rejection + malformed and newer saves + drag cancellation + UTC rollover passed.',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
