const { chromium } = require('playwright'),
  a = require('node:assert/strict'),
  fs = require('fs'),
  http = require('http'),
  L = require('../data/levels.json');
const page = fs.readFileSync('Purrgrid-Bay.html');
const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === '/')
    res.end('<iframe width="800" height="450" src="/bundle/games/preview/index.html"></iframe>');
  else res.end(page);
});
(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const address = 'http://127.0.0.1:' + server.address().port;
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const timings = [];
    for (let i = 0; i < 10; i++) {
      const p = await b.newPage({ locale: 'en-US' });
      const c = await p.context().newCDPSession(p);
      await c.send('Network.enable');
      await c.send('Network.setCacheDisabled', { cacheDisabled: true });
      await c.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 100,
        downloadThroughput: 1250000,
        uploadThroughput: 1250000,
      });
      await p.goto(address + '/game/index.html');
      const ready = await p.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        if (!document.querySelector('.tile:enabled')) throw Error('not ready');
        return Math.round(performance.now());
      });
      timings.push(ready);
      await p.context().close();
    }
    timings.sort((a, b) => a - b);
    console.log('10 cold ms', timings.join(' '), 'median', (timings[4] + timings[5]) / 2);
    const p = await b.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
    p.on('pageerror', (e) => {
      throw e;
    });
    await p.goto(address);
    const frame = p.frames().find((f) => f.parentFrame());
    await frame.waitForSelector('.tile');
    await frame.click('[data-i="' + L[0].route[0] + '"]');
    const snap = () =>
      frame.evaluate(
        () =>
          Array.from(document.querySelectorAll('.tile'), (el) => el.dataset.c).join('') +
          document.querySelector('#units').textContent,
      );
    const before = await snap();
    await p.locator('iframe').evaluate((el) => {
      el.width = 390;
      el.height = 844;
    });
    a.equal(await snap(), before);
    await p.keyboard.press('u');
    a.match(await frame.textContent('#moves'), /0$/);
    await p.keyboard.press('h');
    await frame.waitForSelector('.clue');
    a.ok((await frame.locator('.clue').count()) > 0);
    await p.keyboard.press('m');
    await frame.click('[data-act="back"].x');
    await frame.click('#retry');
    for (const i of L[0].route) await frame.click('[data-i="' + i + '"]');
    await p.keyboard.press('r');
    a.match(await frame.textContent('#moves'), /0$/);
    for (const i of L[0].route) await frame.click('[data-i="' + i + '"]');
    await p.keyboard.press('Enter');
    a.match(await frame.textContent('#tag'), /02$/);
    for (const i of L[1].route) await frame.click('[data-i="' + i + '"]');
    await p.keyboard.press('m');
    a.equal(await frame.textContent('#title'), require('../src/i18n/en').map);
    await frame.click('[data-act=go0]');
    console.log('Nested path, rotation, keyboard passed');
    const c = await p.context().newCDPSession(p);
    async function measure() {
      await p.waitForTimeout(1400);
      await c.send('HeapProfiler.collectGarbage');
      return {
        heap: (await c.send('Runtime.getHeapUsage')).usedSize,
        ...(await c.send('Memory.getDOMCounters')),
      };
    }
    for (let i = 0; i < (process.argv.includes('--soak') ? 10 : 3); i++) {
      await frame.evaluate(
        async (routes) => {
          const q = (k) => document.querySelector(k);
          for (const route of routes) {
            for (const index of route) {
              const tile = q('[data-i="' + index + '"]');
              for (let j = 0; j < 100 && tile.disabled; j++)
                await new Promise((resolve) => setTimeout(resolve, 5));
              if (tile.disabled) throw Error('Disabled proof step');
              tile.click();
            }
            q('[data-act=next]').click();
          }
          q('#map').click();
          q('[data-act=pier0]').click();
          q('[data-act=go0]').click();
        },
        L.slice(0, 30).map((l) => l.route),
      );
      const usage = await measure();
      console.log('After', 30 * (i + 1), usage);
    }
    await p.close();
  } finally {
    await b.close();
    server.close();
  }
})().catch((err) => {
  console.error(err);
  server.close();
  process.exitCode = 1;
});
