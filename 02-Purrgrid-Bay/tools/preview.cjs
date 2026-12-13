// Optional capture with Playwright and Chrome's built-in H.264 encoder.
// Every frame comes from the release game or its cover. No audio track.
const { chromium } = require('playwright');
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url');
const levels = require('../data/levels.json');
const join = (...parts) =>
  Buffer.concat(parts.flat().map((p) => (typeof p === 'string' ? Buffer.from(p) : p)));
const zeros = (n) => Buffer.alloc(n);
const uint = (...values) => {
  const b = zeros(values.length * 4);
  values.forEach((v, i) => b.writeUInt32BE(v, i * 4));
  return b;
};
const short = (...values) => {
  const b = zeros(values.length * 2);
  values.forEach((v, i) => b.writeUInt16BE(v, i * 2));
  return b;
};
function box(type, ...parts) {
  const data = join(...parts);
  return join(uint(data.length + 8), type, data);
}
const full = (type, ...parts) => box(type, uint(0), ...parts);
function mux(width, height, config, frames) {
  const count = frames.length,
    timescale = 30000,
    duration = count * 1000;
  const ftyp = box('ftyp', 'isom', uint(512), 'isomiso2avc1mp41');
  const matrix = uint(65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824);
  const mvhd = full(
    'mvhd',
    uint(0, 0, timescale, duration, 65536),
    short(256),
    zeros(10),
    matrix,
    zeros(24),
    uint(2),
  );
  const tkhd = box(
    'tkhd',
    uint(7, 0, 0, 1, 0, duration),
    zeros(16),
    matrix,
    uint(width * 65536, height * 65536),
  );
  const mdhd = full('mdhd', uint(0, 0, timescale, duration), short(0x55c4, 0));
  const hdlr = full('hdlr', uint(0), 'vide', zeros(12), 'Video\0');
  const avc = box(
    'avc1',
    zeros(6),
    short(1),
    zeros(16),
    short(width, height),
    uint(4718592, 4718592, 0),
    short(1),
    zeros(32),
    short(24, 65535),
    box('avcC', config),
  );
  const keys = frames.map((f, i) => (f.key ? i + 1 : 0)).filter(Boolean);
  function metadata(offset) {
    const stbl = box(
      'stbl',
      full('stsd', uint(1), avc),
      full('stts', uint(1, count, 1000)),
      full('stss', uint(keys.length, ...keys)),
      full('stsc', uint(1, 1, count, 1)),
      full('stsz', uint(0, count, ...frames.map((f) => f.data.length))),
      full('stco', uint(1, offset)),
    );
    const dinf = box('dinf', full('dref', uint(1), box('url ', uint(1))));
    const minf = box('minf', box('vmhd', uint(1), zeros(8)), dinf, stbl);
    return box('moov', mvhd, box('trak', tkhd, box('mdia', mdhd, hdlr, minf)));
  }
  return join(
    ftyp,
    metadata(ftyp.length + metadata(0).length + 8),
    box('mdat', ...frames.map((f) => f.data)),
  );
}
const url = pathToFileURL(path.resolve('Purrgrid-Bay.html')).href;
async function capture(browser, tall) {
  const width = tall ? 1080 : 1920,
    height = tall ? 1620 : 1080;
  const timeline = [];
  const cover = fs
    .readFileSync('art/phase17/a/cover-' + (tall ? '800x1200' : '1920x1080') + '.png')
    .toString('base64');
  timeline.push({ at: 0, img: 'data:image/png;base64,' + cover });
  let cursor = 900;
  for (const index of [50, 64, 7]) {
    const page = await browser.newPage({
      locale: 'en-US',
      viewport: { width: width / 2, height: height / 2 },
      deviceScaleFactor: 2,
    });
    const medals = Object.fromEntries(levels.slice(0, index).map((l) => [l.id, 3]));
    await page.addInitScript(
      (medals) =>
        localStorage.setItem(
          'pgb.v4',
          JSON.stringify({
            version: 4,
            medals,
            gift: { day: Math.floor(Date.now() / 86400000), index: 1 },
            settings: { music: 0, fx: 0 },
          }),
        ),
      medals,
    );
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: '*{cursor:none!important}' });
    await page.waitForTimeout(350);
    const c = await page.context().newCDPSession(page);
    let first;
    console.log('Recording', width, index);
    const segment = [];
    c.on('Page.screencastFrame', (event) => {
      c.send('Page.screencastFrameAck', { sessionId: event.sessionId }).catch(() => {});
      first ??= event.metadata.timestamp;
      segment.push({
        at: (event.metadata.timestamp - first) * 1000,
        img: 'data:image/jpeg;base64,' + event.data,
      });
    });
    await c.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: width,
      maxHeight: height,
    });
    await page.waitForTimeout(400);
    for (const move of levels[index].route) {
      const rect = await page.locator('[data-i="' + move + '"]').boundingBox();
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.mouse.down();
      await page.waitForTimeout(285);
      await page.mouse.up();
      await page.waitForTimeout(645);
      if (/(<svg|undefined)/.test(await page.textContent('#note'))) throw Error('Malformed tip');
    }
    await page.waitForSelector('.stars', { timeout: 3000 });
    if (index === 7) await page.waitForSelector('.prize svg:not(.icon)');
    await page.waitForTimeout(index === 7 ? 1400 : 750);
    await c.send('Page.stopScreencast');
    await page.context().close();
    // Normalize the duration of each recorded segment while preserving move order.
    const duration = levels[index].par * 1060 + (index === 7 ? 2800 : 1810);
    segment.sort((a, b) => a.at - b.at);
    if(segment.length < 15) throw Error('Capture dropped too many frames');
    const origin = segment[0].at;
    for (const frame of segment) frame.at -= origin;
    const factor = duration / segment.at(-1).at;
    for (const event of segment) timeline.push({ at: cursor + event.at * factor, img: event.img });
    cursor += duration + 120;
  }
  console.log('Encoding', timeline.length);
  const encoderPage = await browser.newPage();
  await encoderPage.goto(url);
  const frames = [];
  let config;
  encoderPage.on('pageerror', console.error);
  await encoderPage.evaluate(
    ({ width, height }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      const base64 = (bytes) => {
        let s = '';
        for (let i = 0; i < bytes.length; i += 16384)
          s += String.fromCharCode(...bytes.slice(i, i + 16384));
        return btoa(s);
      };
      window.sent = [];
      window.encoder = new VideoEncoder({
        output(chunk, meta) {
          const bytes = new Uint8Array(chunk.byteLength);
          chunk.copyTo(bytes);
          const description = meta.decoderConfig?.description;
          sent.push([
            base64(bytes),
            chunk.type === 'key',
            description ? base64(new Uint8Array(description)) : null,
          ]);
        },
        error(e) {
          throw e;
        },
      });
      encoder.configure({
        codec: 'avc1.42002a',
        width,
        height,
        bitrate: 6500000,
        framerate: 30,
        latencyMode: 'realtime',
        hardwareAcceleration: 'prefer-software',
      });
      window.pushFrame = async ({ img, start, stop }) => {
        const image = new Image();
        image.src = img;
        await image.decode();
        ctx.drawImage(image, 0, 0, width, height);
        for (let i = start; i < stop; i++) {
          const frame = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / 30) });
          encoder.encode(frame, { keyFrame: i % 60 === 0 });
          frame.close();
          if (encoder.encodeQueueSize > 3) await new Promise((r) => setTimeout(r, 20));
        }
      };
    },
    { width, height },
  );
  const frameAt = (ms) => Math.round(ms * 0.03);
  for (let i = 0; i < timeline.length; i++) {
    if (i % 80 === 0 || i < 3) console.log('Frame', i);
    const start = frameAt(timeline[i].at),
      stop = frameAt(timeline[i + 1]?.at ?? cursor);
    if (stop > start)
      await encoderPage.evaluate(
        async (args) => {
          await Promise.race([
            pushFrame(args),
            new Promise((_, reject) => setTimeout(() => reject(Error('Timeout ' + args.start)), 8000)),
          ]);
        },
        { img: timeline[i].img, start, stop },
      );
  }
  console.log('Flushing');
  const packets = await encoderPage.evaluate(async () => {
    await encoder.flush();
    encoder.close();
    return sent;
  });
  for (const [bytes, key, header] of packets) {
    frames.push({ data: Buffer.from(bytes, 'base64'), key });
    if (header) config = Buffer.from(header, 'base64');
  }
  if (frames.length !== frameAt(cursor) || !config) throw Error('Incomplete capture ' + frames.length);
  console.log('Muxing', frames.length);
  const output = 'video/preview-' + (tall ? 'tall' : 'wide') + '-phase17.mp4';
  const movie = mux(width, height, config, frames);
  fs.writeFileSync(output, movie);
  console.log('Validating', movie.length);
  await encoderPage.goto(pathToFileURL(path.resolve(output)).href);
  const result = await encoderPage.evaluate(async () => {
    const v = document.querySelector('video');
    if(!v) throw Error('No movie to validate');
    v.pause();
    if (!v.readyState) await new Promise((r) => (v.onloadedmetadata = r));
    for (const t of [0.4, 3.1, 7.6, 12.5, 16.6]) {
      v.currentTime = t;
      await new Promise((r) => (v.onseeked = r));
    }
    return [v.videoWidth, v.videoHeight, v.duration];
  });
  console.log(output, frames.length, movie.length, result);
  await encoderPage.close();
}
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    if (!process.argv.includes('--tall')) await capture(browser, false);
    await capture(browser, true);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
