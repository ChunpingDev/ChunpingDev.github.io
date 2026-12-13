const { chromium } = require('playwright'),
  { pathToFileURL } = require('node:url'),
  path = require('node:path'),
  fs = require('node:fs');
(async () => {
  const b = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu', '--disable-lcd-text'] }),
    p = await b.newPage({ locale: 'zh-CN', hasTouch: true, reducedMotion: 'reduce' });
  p.on('pageerror', (e) => {
    throw e;
  });
  const url = pathToFileURL(path.resolve('Purrgrid-Bay.html')).href;
  await p.goto(url);
  const shot = async (f) => {
    await p.mouse.move(0, 0);
    await p.waitForTimeout(300);
    return p.screenshot({ path: 'docs/screens/' + f + '.png' });
  };
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [320, 568],
    [800, 450],
    [844, 390],
    [568, 320],
    [360, 640],
    [1024, 768],
    [640, 360],
    [821, 462],
    [907, 510],
    [1366, 768],
    [1077, 606],
    [1536, 864],
    [1216, 684],
    [1920, 1080],
    [1080, 607],
    [768, 1024],
    [740, 428],
    [600, 500],
    [934, 430],
  ]) {
    await p.setViewportSize({ width, height });
    const res = await p.evaluate(async () => {
      await document.fonts.ready;
      const box = document.querySelector('main').getBoundingClientRect();
      const hit = document.querySelector('.tile').getBoundingClientRect().width;
      const bad = [...document.querySelectorAll('header,.cargo,.bar,#ticket,button,.controls,.port,main')]
        .filter((t) => t.scrollWidth > t.clientWidth + 2)
        .map((t) => t.id || t.className);
      return [Math.round(box.width), Math.round(box.height), Math.floor(hit), bad.join(',')];
    });
    if (res[0] > width || res[1] > height - 12 || res[2] < 44 || res[3])
      throw Error(JSON.stringify([width, height, ...res]));
    if ([1280, 390, 320, 800, 568, 640].includes(width)) await shot('sail-' + width);
  }
  await p.setViewportSize({ width: 1280, height: 720 });
  await p.click('#map');
  await shot('harbor');
  await p.click('[data-act=album]');
  await shot('album');
  await p.click('[data-act=chart]');
  await p.click('[data-act=tabS]');
  await shot('chart');
  await p.click('[data-act=go' + require('../data/levels.json').findIndex((l) => l.id === 'S12') + ']');
  await shot('storm');
  await p.setViewportSize({ width: 390, height: 844 });
  await shot('storm-phone');
  await p.click('#settings');
  await shot('mix');
  console.log('21 layouts and 12 screenshots passed');
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
