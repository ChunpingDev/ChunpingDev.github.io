#!/usr/bin/env node
// 4x CPU Throttle Performance Gate + 100-Wave Heap Soak Test

const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome or Edge executable found');
}

function startStaticServer(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      fs.createReadStream(path.join(dir, 'index.html')).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/?debug=1` });
    });
  });
}

async function measureViewport(page, w, h) {
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(500);

  // Trigger 64-orb Overcharge + Gold Fever + active 3-part Boss chaos
  await page.evaluate(() => {
    const dbg = window.__PBH_DEBUG__;
    const st = dbg.getState();
    st.mode = 'IN_FLIGHT';
    st.wave = 5;
    st.feverTimer = 8.0;
    st.enemies = [
      { uid: 951, type: 'boss_lock_l', col: 1, row: 2, x: 94, y: 194, w: 132, h: 62, hp: 416, maxHp: 416, color: '#E5A93B', shade: '#8B5E14', chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1, isBossPart: true, bossZone: 'lock' },
      { uid: 952, type: 'boss_lock_r', col: 5, row: 2, x: 374, y: 194, w: 132, h: 62, hp: 416, maxHp: 416, color: '#E5A93B', shade: '#8B5E14', chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1, isBossPart: true, bossZone: 'lock' },
      { uid: 953, type: 'boss_core', col: 3, row: 1, x: 234, y: 124, w: 132, h: 132, hp: 832, maxHp: 832, color: '#FFD84D', shade: '#7C2D12', chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1, isBossPart: true, bossZone: 'core', exposed: false },
    ];
    st.orbs = [];
    for (let i = 0; i < 64; i++) {
      const ang = -Math.PI * 0.15 - (i / 64) * Math.PI * 0.7;
      st.orbs.push({
        uid: 1000 + i,
        type: i % 2 === 0 ? 'inferno_saw' : 'tesla',
        x: 100 + (i % 8) * 55,
        y: 220 + Math.floor(i / 8) * 35,
        vx: Math.cos(ang) * 900,
        vy: Math.sin(ang) * 900,
        radius: 13,
        age: 0.5,
        bounces: 3,
        overcharge: i === 0 ? 8 : 1,
        flipMult: 1.5,
        dmgScale: 1,
        cdMap: {},
        color: '#FFD84D',
        shade: '#B87A14',
      });
    }
    st.vfx.spawnBurst(300, 260, '#FFD84D', 40);
    st.vfx.spawnRing(300, 260, '#FF4757', 110);
    st.vfx.spawnLightning(150, 220, 450, 220, '#38BDF8');
    st.vfx.spawnCoins(300, 220, 20);
  });

  const stats = await page.evaluate(async () => {
    const times = [];
    let last = performance.now();
    await new Promise((resolve) => {
      let count = 0;
      function tick(now) {
        const dt = now - last;
        last = now;
        count++;
        if (count > 60) times.push(dt); // 60-frame warmup
        if (count >= 660) resolve(); // 600 sampled frames
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
    times.sort((a, b) => a - b);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const min = times[0];
    const median = times[Math.floor(times.length * 0.5)];
    const p95 = times[Math.floor(times.length * 0.95)];
    const over25 = times.filter((t) => t > 25).length;
    const fps = 1000 / avg;
    return { fps, min, median, p95, over25, avg };
  });

  return stats;
}

async function main() {
  const { server, url } = await startStaticServer(path.join(ROOT, 'dist', 'debug'));
  const browser = await chromium.launch({
    executablePath: findBrowserExecutable(),
    headless: true,
    args: ['--no-sandbox', '--enable-precise-memory-info'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(300);

    const r800 = await measureViewport(page, 800, 450);
    console.log(`[perf-soak 4x CPU] 800x450: fps=${r800.fps.toFixed(1)}, min=${r800.min.toFixed(2)}ms, median=${r800.median.toFixed(2)}ms, p95=${r800.p95.toFixed(2)}ms, >25ms=${r800.over25}`);

    const r1280 = await measureViewport(page, 1280, 720);
    console.log(`[perf-soak 4x CPU] 1280x720: fps=${r1280.fps.toFixed(1)}, min=${r1280.min.toFixed(2)}ms, median=${r1280.median.toFixed(2)}ms, p95=${r1280.p95.toFixed(2)}ms, >25ms=${r1280.over25}`);

    // 100-wave heap soak
    const heapBefore = await page.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize : 0));
    await page.evaluate(() => {
      const dbg = window.__PBH_DEBUG__;
      for (let w = 0; w < 100; w++) {
        dbg.startHeist((w % 3) + 1, false, 1, false);
        dbg.fireVolley(-Math.PI / 2);
        for (let s = 0; s < 30; s++) dbg.stepSimulation(1 / 120);
      }
    });
    await page.waitForTimeout(200);
    const heapAfter = await page.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize : 0));
    const driftMb = (heapAfter - heapBefore) / (1024 * 1024);
    console.log(`[perf-soak] 100-wave heap drift: ${driftMb.toFixed(2)} MB`);

    if (r800.fps < 58 || r1280.fps < 58) {
      throw new Error(`FPS gate failed (< 58 fps): 800x450=${r800.fps.toFixed(1)}, 1280x720=${r1280.fps.toFixed(1)}`);
    }
    if (r800.p95 > 18 || r1280.p95 > 18) {
      throw new Error(`p95 frame time gate failed (> 18 ms): 800x450=${r800.p95.toFixed(2)}, 1280x720=${r1280.p95.toFixed(2)}`);
    }
    console.log('[perf-soak] ALL PERFORMANCE GATES PASSED');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
