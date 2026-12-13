const { chromium } = require('playwright'),
  path = require('path'),
  { pathToFileURL } = require('url');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ viewport: { width: 800, height: 450 } });
    p.on('pageerror', (err) => {
      throw err;
    });
    const c = await p.context().newCDPSession(p);
    await p.goto(pathToFileURL(path.resolve('Purrgrid-Bay.html')).href);
    await p.evaluate(() => document.fonts.ready);
    await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.waitForTimeout(1250);
    const frames = await p.evaluate(async (route) => {
      const times = [];
      let end = false;
      function frame(t) {
        times.push(t);
        if (!end) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(450);
      for (let i = 0; i < 3; i++) {
        document.querySelectorAll('.tile')[route[0]].click();
        await wait(950);
        document.querySelectorAll('.tile')[route[1]].click();
        for (let k = 0; !document.querySelector('#panel[open] [data-act="restart"]') && k < 40; k++)
          await wait(100);
        document.querySelector('#panel[open] [data-act="restart"]').click();
        await wait(300);
      }
      end = true;
      return times.slice(1).map((t, i) => t - times[i]);
    }, require('../data/levels.json')[0].route);
    const sorted = frames.sort((a, b) => a - b);
    console.log(
      'Chrome 4x frame sample',
      frames.length,
      'fps',
      Math.round((10000 * frames.length) / frames.reduce((a, b) => a + b, 0)) / 10,
      'p95 ms',
      sorted[Math.floor(sorted.length * 0.95)],
      'max ms',
      sorted.at(-1),
      'gaps > 20ms',
      frames.filter((d) => d > 20).length,
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
