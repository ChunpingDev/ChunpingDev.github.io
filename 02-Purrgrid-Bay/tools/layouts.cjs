const { chromium } = require('playwright');
const path = require('node:path'),
  fs = require('node:fs'),
  a = require('node:assert/strict'),
  { pathToFileURL } = require('node:url');
const sizes = [
  [907, 510],
  [1216, 684],
  [1077, 606],
  [821, 462],
  [1366, 768],
  [1920, 1080],
  [1536, 864],
  [1280, 720],
  [800, 450],
  [1080, 607],
  [390, 844],
  [360, 640],
  [320, 568],
  [568, 320],
];
const packs = fs.readdirSync('src/i18n').map((file) => file.split('.')[0]);
const length = (code) =>
  Object.values(require('../src/i18n/' + code))
    .filter((s) => typeof s === 'string')
    .join('').length;
const longest = packs.sort((a, b) => length(b) - length(a))[0];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const issues = [];
    for (const locale of new Set(['en', longest, 'ru'])) {
      const p = await b.newPage({ locale, reducedMotion: 'reduce' });
      p.on('pageerror', (e) => {
        throw e;
      });
      await p.goto(pathToFileURL(path.resolve('Purrgrid-Bay.html')).href);
      await p.evaluate(() => document.fonts.ready);
      await p.waitForSelector('.clue');
      for (const [width, height] of sizes) {
        await p.setViewportSize({ width, height });
        const bad = await p.evaluate(() => {
          const elements = [
            ...document.querySelectorAll(
              'header,.logo,.port,main,#ticket,#name,#units,#note,.bar,.cargo,.controls,button:not(.tile),#tag,#par,#moves',
            ),
          ].filter((e) => e.offsetWidth);
          const errors = [];
          for (const el of elements) {
            const r = el.getBoundingClientRect();
            if (
              el.scrollWidth > el.clientWidth + 2 ||
              (!el.matches('header,.logo') && el.scrollHeight > el.clientHeight + 3) ||
              r.left < -0.5 ||
              r.right > innerWidth + 0.5 ||
              r.top < -0.5 ||
              r.bottom > innerHeight + 0.5
            )
              errors.push(el.id || el.className || el.nodeName);
          }
          const labels = elements.filter(
            (el) => !el.children.length || ['expert', 'retry', 'undo', 'hint'].includes(el.id),
          );
          for (const x of labels)
            for (const y of labels)
              if (x !== y && !x.contains(y) && !y.contains(x)) {
                const a = x.getBoundingClientRect(),
                  b = y.getBoundingClientRect();
                if (
                  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
                )
                  errors.push(x.id + '/' + y.id);
              }
          return errors;
        });
        if (bad.length) issues.push([locale, width, ...bad]);
        await p.screenshot({ path: 'data/staging/hud/' + locale + '-' + width + '.png' });
      }
      await p.close();
    }
    console.log('HUD screens', sizes.length, 'per locale. Longest', longest, JSON.stringify(issues));
    a.equal(issues.length, 0);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
