const { chromium } = require('playwright');
const a = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs'),
  { pathToFileURL } = require('node:url');
const L = require('../data/levels.json'),
  E = require('../src/engine.js');
const url = (file) => pathToFileURL(path.resolve(file)).href;
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await b.newPage({ locale: 'en-US', reducedMotion: 'reduce' });
    p.setDefaultTimeout(6000);
    p.on('pageerror', (err) => {
      throw err;
    });
    const requests = [];
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) requests.push(r.url());
    });
    const act = (k) => p.click('#panel [data-act="' + k + '"]'),
      tile = (i) => p.locator('[data-i="' + i + '"]').click();
    const go = async (i) => {
      await p.selectOption('#debug select', String(i));
      await p.waitForFunction(
        (id) => document.querySelector('#tag').textContent.endsWith(id),
        L[i].id.slice(1),
      );
    };
    await p.goto(url('dist/debug/index.html') + '?debug=1');
    await p.waitForSelector('#debug');
    const {
      i: loss,
      steps: [bad],
    } = require('./cases.cjs')('loss');
    await go(loss);
    await tile(bad);
    await p.waitForSelector('#recovery:not([hidden])');
    for (const [width, height] of [
      [568, 320],
      [320, 568],
      [390, 844],
      [800, 450],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width, height });
      const rect = await p.locator('#recovery [data-act=rewind]').boundingBox();
      a.ok(
        rect.y >= 0 && rect.y + rect.height <= height && rect.x >= 0 && rect.x + rect.width <= width,
        JSON.stringify({ width, rect }),
      );
    }
    await p.click('#recovery [data-act=rewind]');
    await p.click('#hint');
    await p.waitForSelector('.clue');
    const l = L[loss];
    let state = E.move(l, E.start(l), bad).next;
    await tile(bad);
    while (E.status(state) === 'play') {
      const i = E.groups(state.b)[0].a[0];
      state = E.move(l, state, i).next;
      await tile(i);
    }
    await p.waitForSelector('.timeline');
    a.equal(await p.locator('.timeline .miss').count(), 1);
    a.match(await p.textContent('#panel'), new RegExp(require('../src/i18n/en').off + ' 1'));
    await act('rewind');
    for (const i of l.route) await tile(i);
    a.equal(await p.locator('.stars svg.star').count(), 3);
    await act('restart');
    const download = p.waitForEvent('download');
    await p.click('#debug button');
    const csv = fs.readFileSync(await (await download).path(), 'utf8');
    for (const event of ['level_start', 'move', 'doom', 'rewind', 'hint', 'fail_reason', 'win', 'stars'])
      a.ok(csv.includes(',' + event + ','), event);
    await go(120);
    a.ok(await p.isDisabled('#undo'));
    a.ok(await p.isDisabled('#hint'));
    await p.click('#settings');
    a.equal(await p.isChecked('#warn'), false);
    await act('back');
    await p.keyboard.press('h');
    a.equal(await p.locator('#panel[open]').count(), 0);
    await p.goto(url('Purrgrid-Bay.html') + '?debug=1');
    a.equal(await p.locator('#debug').count(), 0);
    await p.evaluate(() =>
      localStorage.setItem(
        'pgb.v3',
        JSON.stringify({ version: 3, stars: 8, medals: { V01: 3 }, pref: { music: 0 } }),
      ),
    );
    await p.evaluate(() => localStorage.removeItem('pgb.v4'));
    await p.reload();
    a.match(await p.textContent('#tag'), /02$/);
    const profile = () => p.evaluate(() => JSON.parse(localStorage.getItem('pgb.v4')));
    a.equal((await profile()).stars, 3);
    await p.click('#map');
    await act('shop');
    await act('buy-skin-1');
    a.equal((await profile()).coins, 50);
    a.equal((await profile()).stars, 3);
    await act('buy-skin-1');
    a.equal((await profile()).coins, 50);
    a.equal((await profile()).stars, 3);
    await act('chart');
    await act('sea');
    await p.waitForSelector('#tag:text("Endless")');
    a.ok(await p.isDisabled('#hint'));
    await p.click('#settings');
    await act('reset');
    await act('erase');
    a.match(await p.textContent('#tag'), /01$/);
    a.deepEqual((await profile()).medals, {});
    await p.evaluate(
      (medals) => localStorage.setItem('pgb.v4', JSON.stringify({ version: 4, medals })),
      Object.fromEntries(L.slice(0, 7).map((l) => [l.id, 3])),
    );
    await p.reload();
    for (const i of L[7].route) await tile(i);
    a.match(await p.textContent('.prize'), /Pip/);
    a.ok((await profile()).cats.includes(0));
    await act('chart');
    await act('album');
    a.match(await p.textContent('#panel'), /Pip/);
    await act('chart');
    await act('tabN');
    await act('daily');
    const id = await p.textContent('#tag'),
      night = L.find((z) => z.id === 'N' + id.split('/')[1].trim());

    const money = (await profile()).coins;
    for (const i of night.route) await tile(i);
    a.ok((await profile()).coins >= money + 50);
    const after = (await profile()).coins;
    await act('share');
    await p.waitForFunction(() => document.querySelector('#shareStatus').textContent.length > 0);
    await act('restart');
    for (const i of night.route) await tile(i);
    a.equal((await profile()).night.best, night.par);
    a.ok((await profile()).coins >= after);
    a.deepEqual(requests, []);
    console.log(
      'Debug CSV, failure rewind, Expert, v3, shop, Endless, reset, harbor, cats, share and daily reward passed',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
