const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path'),
  a = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await p.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (destination, ...args) {
        if (destination === this.context.destination && !window.meter) {
          window.meter = this.context.createAnalyser();
          connect.call(this, meter);
        }
        return connect.call(this, destination, ...args);
      };
    });
    await p.goto(pathToFileURL(path.resolve('Purrgrid-Bay.html')).href);
    await p.click('#expert');
    const storm = require('../data/levels.json').findIndex((l) => l.id === 'S01');
    await p.click('[data-act=go' + storm + ']');
    const peak = await p.evaluate(async () => {
      const samples = new Float32Array(meter.fftSize);
      let max = 0;
      for (let i = 0; i < 45; i++) {
        meter.getFloatTimeDomainData(samples);
        max = Math.max(max, ...samples.map(Math.abs));
        await new Promise((r) => setTimeout(r, 40));
      }
      return max;
    });
    console.log('Chrome S01 peak', peak);
    a.ok(peak > 0.001 && peak < 1);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
