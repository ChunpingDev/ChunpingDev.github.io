const { chromium } = require('playwright'),
  fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url'),
  a = require('node:assert/strict');
const url = pathToFileURL(path.resolve('Purrgrid-Bay.html')).href,
  L = require('../data/levels.json'),
  P = require('../data/proofs.json');
const V = L.findIndex((l) => l.id === 'S01');
(async () => {
  await Promise.all(
    ['chrome', 'msedge'].map(async (channel) => {
      const b = await chromium.launch({ channel, headless: true });
      try {
        const p = await b.newPage({
          viewport: { width: 1280, height: 720 },
          locale: 'zh-CN',
          hasTouch: true,
          reducedMotion: 'reduce',
        });
        const errs = [];
        p.on('pageerror', (e) => errs.push(e.message));
        p.on('request', (r) => {
          if (r.url().startsWith('http')) errs.push(r.url());
        });
        p.setDefaultTimeout(9000);
        await p.goto(url);
        await p.evaluate(() => document.fonts.ready);
        const on = (q) => p.click(q),
          act = (a) => on('[data-act="' + a + '"]'),
          tile = (i) => '[data-i="' + i + '"]';
        a.equal(await p.getAttribute('html', 'lang'), 'en');
        await on('#help');
        await act('back');
        await on('#settings');
        await p.locator('input[data-vol=music]').fill('0');
        await act('back');
        await on('#hint');
        await p.waitForSelector('.clue');
        a.ok((await p.locator('.clue').count()) > 1);
        await p.tap(tile(L[0].route[0]));
        await on('#hint');
        await p.waitForSelector('.clue');
        await on('#undo');
        await on('#retry');
        await p.focus(tile(L[0].route[0]));
        await p.keyboard.press('Enter');
        await p.tap(tile(L[0].route[1]));
        a.equal(await p.textContent('#title'), require('../src/i18n/en').win);
        await act('next');
        await p.reload();
        a.equal(await p.textContent('#tag'), 'Adventure  /  02');
        await on('#map');
        await act('go0');
        const res = await p.evaluate(
          async ({ L, P, en }) => {
            const q = (s) => document.querySelector(s),
              act = (k) => q('[data-act="' + k + '"]').click();
            const click = (i) => q('[data-i="' + i + '"]').click();
            const day = Date.now;
            const V = L.findIndex((z) => z.id === 'S01');
            const slots = L.slice(V + 12).sort((a, b) => a.par - b.par);
            const order = Array.from(
              { length: slots.length },
              (_, i) => slots[[2, 3, 5, 6, 0, 1, 4][i % 7] * 53 + Math.floor(i / 7)],
            );
            // Pure DOM comparisons for exhaustive playback. Real pointer checks surround this loop.
            document.body.style.display = 'none';
            let count = 0;
            for (let i = 0; i < L.length; i++) {
              const l = i < V + 12 ? L[i] : order[i - V - 12];
              if (i === V) {
                act('chart');
                act('tabS');
                act('go' + V);
              }
              if (i >= V + 12) {
                Date.now = () => (i - V - 12) * 86400000;
                act('chart');
                if (i === V + 12) act('tabN');
                act('daily');
              }
              if (!q('#tag').textContent.endsWith(l.id.slice(1))) throw Error('ID ' + l.id);
              if (i >= V && i < V + 12 && (!q('#undo').disabled || !q('#hint').disabled))
                throw Error('assists');
              for (const [k, step] of P[l.id].trace.entries()) {
                if (i < 3)
                  for (let j = 0; j < 100 && q('[data-i="' + step[0] + '"]').disabled; j++)
                    await new Promise((resolve) => setTimeout(resolve, 5));
                click(step[0]);
                const board = [...document.querySelectorAll('.tile')].map((b) => b.dataset.c).join('');
                if (board !== step[6]) throw Error(l.id + ' board step ' + k);
                if (+q('#cells').getAttribute('aria-valuenow') !== step[4]) throw Error('charge');
                count++;
              }
              if (
                !q('#panel').open ||
                q('#title').textContent !== (i===V-1 ? en.beacon : i>=V+12 ? en.nightWin : en.win)
              )
                throw Error('result ' + l.id);
              if (i < V + 12 && q('.stars').querySelectorAll('svg.star').length !== 3) throw Error('stars ' + l.id);
              if (i !== V - 1 && i < V + 11) act('next');
            }
            Date.now = day;
            act('chart');
            act('tabV');
            act('pier0');
            act('go0');
            document.body.style.display = '';
            return count;
          },
          { L, P, en: require('../src/i18n/en') },
        );
        await on('#expert');
        await act('go' + V);
        await on('#retry');
        await on('#expert');
        const {
          i: loss,
          steps: [bad],
        } = require('./cases.cjs')('loss');
        await act('pier0');
        await act('pier' + (loss >> 3));
        await act('go' + loss);
        await on(tile(bad));
        await p.waitForSelector('#recovery:not([hidden])');
        a.match(await p.textContent('#recovery'), /Rewind to move 0/);
        a.equal(await p.textContent('#note'), require('../src/i18n/en').lost);
        await act('rewind');
        await on('#settings');
        await p.uncheck('#reduce');
        await act('back');
        await p.setViewportSize({ width: 390, height: 844 });
        for (const i of L[loss].route) {
          await p.tap(tile(i));
          await p.waitForTimeout(590);
        }
        await p.waitForSelector('.stars');
        a.equal(await p.locator('.stars svg.star').count(), 3);
        await p.reload();
        a.equal(await p.textContent('#tag'), 'Adventure  /  ' + V);
        a.deepEqual(errs, []);
        console.log(
          channel,
          'English in zh-CN, ' + L.length + ' runs, moves',
          res,
          'mouse/touch/keyboard, settings, assists, retry, save, animation PASS',
        );
      } finally {
        await b.close();
      }
    }),
  );
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
