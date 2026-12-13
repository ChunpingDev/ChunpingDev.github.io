const { chromium } = require('playwright'),
  path = require('path'),
  { pathToFileURL } = require('url'),
  a = require('assert/strict');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await b.newPage({ locale: 'de-DE', reducedMotion: 'reduce' });
    page.on('pageerror', (err) => {
      throw err;
    });
    await page.goto(pathToFileURL(path.resolve('Purrgrid-Bay.html')).href);
    await page.evaluate(() => document.fonts.ready);
    a.equal(await page.getAttribute('html', 'lang'), 'de');
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [568, 320],
      [800, 450],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width, height });
      const bad = await page.evaluate(() => {
        const q = (id) => document.querySelector(id);
        const errors = [];
        function overflow(selector) {
          return [...document.querySelectorAll(selector)]
            .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 3)
            .map((el) => el.id || el.className || el.tagName);
        }
        for (const lang of ['en', 'es', 'pt', 'fr', 'de', 'tr', 'ru', 'it', 'pl']) {
          q('#settings').click();
          const select = q('#language');
          select.value = lang;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          const issues = overflow('#panel,#panel button');
          q('#panel .x').click();
          issues.push(...overflow('main,.port,.controls button,#ticket,.cargo,#expert,#note,#name,.bar'));
          if (document.body.innerText.includes('undefined') || document.documentElement.lang !== lang)
            throw Error('Missing ' + lang);
          if (q('main').getBoundingClientRect().bottom > innerHeight + 0.5) issues.push('height');
          q('#map').click();
          issues.push(...overflow('#panel,.tabs,.tab,.inventory button'));
          q('#panel .x').click();
          if (issues.length) errors.push([lang, ...issues]);
        }
        return errors;
      });
      a.equal(bad.length, 0, JSON.stringify([width, bad]));
    }
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
