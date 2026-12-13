#!/usr/bin/env node
// Capture two silent 15s 1080p 30fps preview videos (1920x1080 wide & 1080x1620 tall mobile) from live seeded gameplay

const fs = require('fs');
const http = require('http');
const path = require('path');
const { execSync } = require('child_process');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const VIDEO_DIR = path.join(ROOT, 'video');
const ART_DIR = path.join(ROOT, 'art');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const DRY_RUN = process.env.PREVIEW_DRY_RUN === '1';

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

async function captureSequence(browser, url, viewW, viewH, dpr, outW, outH, coverFile, framesDir, outMp4) {
  if (!DRY_RUN) fs.mkdirSync(framesDir, { recursive: true });
  const context = await browser.newContext({ viewport: { width: viewW, height: viewH }, deviceScaleFactor: dpr });
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);

  const coverB64 = fs.readFileSync(path.join(ART_DIR, coverFile)).toString('base64');
  await page.evaluate((b64) => {
    window.__PBH_MANUAL_STEP__ = true;
    const coverEl = document.createElement('div');
    coverEl.id = 'pbh-cover-flash';
    coverEl.style.cssText = `position:fixed;inset:0;z-index:999;pointer-events:none;background:url(data:image/png;base64,${b64}) center/cover no-repeat;`;
    document.body.appendChild(coverEl);

    const dbg = window.__PBH_DEBUG__;
    dbg.startHeist(1, false, 1, false);
    const st = dbg.getState();
    window.__pbhMakeRng = (seed) => {
      let s = seed >>> 0;
      return () => {
        s = (s + 0x6D2B79F5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };
    st.rng = window.__pbhMakeRng(20261213);
    st.meta.upgrades.barrel = 4;
    st.meta.upgrades.powder = 3;
    st.meta.upgrades.flipper = 2;
    st.volley = ['splitter', 'splitter', 'inferno_saw', 'tesla', 'ember', 'midas'];
    st.showAimPrompt = false;
    dbg.fireVolley(-Math.PI / 2 - 0.06);
    dbg.syncHudNow();
  }, coverB64);

  const TOTAL_FRAMES = 450; // 15s * 30fps
  let maxEmptyStreak = 0;
  let curEmptyStreak = 0;
  let bossDestroyedFrame = -1;
  let endCardFrame = -1;
  let draftShownAt = -1;
  let wave2Started = false;
  let bossStarted = false;

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const snap = await page.evaluate((frameIdx) => {
      const dbg = window.__PBH_DEBUG__;
      const st = dbg.getState();
      const cover = document.getElementById('pbh-cover-flash');

      // 0.0s - 0.8s (0..23): Hold Cover A; 0.8s - 1.0s (24..29): 6-frame zoom-flash dissolve
      if (frameIdx >= 24 && frameIdx < 30 && cover) {
        const p = (frameIdx - 23) / 6;
        cover.style.opacity = String(1 - p);
        cover.style.transform = `scale(${1 + p * 0.16})`;
      } else if (frameIdx === 30 && cover) {
        cover.style.display = 'none';
      }

      // Real-input flipper timing whenever any orb enters the flipper catch zone
      if (st.mode === 'IN_FLIGHT' && st.orbs.some((o) => o.vy > 0 && o.y >= 595 && o.y <= 670)) {
        dbg.triggerFlipperPress();
      }

      // 1.0s - 8.0s: Wave 1 -> Draft -> Place Contraption -> Wave 2 (real systems only)
      if (frameIdx >= 30 && frameIdx < 240) {
        if (st.mode === 'DRAFT') {
          const cards = document.querySelectorAll('.draft-card');
          if (!window.__pbhDraftStart) window.__pbhDraftStart = frameIdx;
          if (frameIdx - window.__pbhDraftStart === 12 && cards[1]) {
            cards[1].style.borderColor = '#FFE066';
          }
          if (frameIdx - window.__pbhDraftStart >= 24) {
            window.__pbhDraftStart = 0;
            if (cards[1]) cards[1].click();
            else if (cards[0]) cards[0].click();
          }
        } else if (st.mode === 'PLACING') {
          const canvas = document.getElementById('game-canvas');
          const rect = canvas.getBoundingClientRect();
          const cx = rect.left + rect.width * (265 / 600);
          const cy = rect.top + rect.height * (435 / 750);
          canvas.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: cx, clientY: cy }));
        } else if (st.mode === 'AIMING' && st.enemies.length > 0) {
          dbg.fireVolley(-Math.PI / 2 + (frameIdx % 2 === 0 ? -0.1 : 0.1));
        }
      }

      // 8.0s (frame 240): Start Wave 5 Boss (Brass Piggy-Safe) with real Wave-5 upgraded volley & contraptions
      if (frameIdx === 240) {
        document.getElementById('overlay-draft')?.classList.add('hidden');
        document.getElementById('overlay-dilemma')?.classList.add('hidden');
        st.meta.upgrades.barrel = 8;
        st.meta.upgrades.powder = 8;
        st.manualTurbo = true;
        st.volley = ['splitter', 'splitter', 'inferno_saw', 'inferno_saw', 'tesla', 'tesla', 'plasma_reactor', 'ember', 'buzzsaw', 'midas'];
        if (st.contraptions.length < 4) {
          st.contraptions = [
            { uid: 901, type: 'prism', col: 3, row: 4, x: 265, y: 365, level: 2, color: '#48DBFB', disabledTurns: 0, retracted: false, pulseTimer: 0, bellChargeUsedThisTurn: false },
            { uid: 902, type: 'prism', col: 4, row: 5, x: 335, y: 435, level: 2, color: '#48DBFB', disabledTurns: 0, retracted: false, pulseTimer: 0, bellChargeUsedThisTurn: false },
            { uid: 903, type: 'tesla_bumper', col: 2, row: 5, x: 195, y: 435, level: 2, color: '#38BDF8', disabledTurns: 0, retracted: false, pulseTimer: 0, bellChargeUsedThisTurn: false },
            { uid: 904, type: 'golden_bell', col: 5, row: 5, x: 405, y: 435, level: 2, color: '#FFD84D', disabledTurns: 0, retracted: false, pulseTimer: 0, bellChargeUsedThisTurn: false },
          ];
        }
        st.orbs = [];
        st.launchQueue = [];
        st.mode = 'AIMING';
        st.rng = window.__pbhMakeRng(90210);
        dbg.spawnWave(5);
        dbg.fireVolley(-Math.PI / 2 - 0.12);
        dbg.syncHudNow();
      }

      if (frameIdx > 240 && frameIdx < 415) {
        if (st.mode === 'AIMING' && st.enemies.length > 0) {
          const hasLeft = st.enemies.some((e) => e.type === 'boss_lock_l' && e.hp > 0);
          const hasRight = st.enemies.some((e) => e.type === 'boss_lock_r' && e.hp > 0);
          const ang = hasLeft ? -Math.PI / 2 - 0.25 : (hasRight ? -Math.PI / 2 + 0.25 : -Math.PI / 2);
          dbg.fireVolley(ang);
        }
        if (st.mode === 'DILEMMA') {
          document.getElementById('overlay-dilemma')?.classList.add('hidden');
        }
      }

      const simScale = st.manualTurbo ? 4 : 1;
      for (let s = 0; s < 4 * simScale; s++) {
        dbg.stepSimulation(1 / 120);
      }

      const liveEnemies = st.enemies.filter((e) => e.hp > 0).length;
      return {
        mode: st.mode,
        wave: st.wave,
        liveEnemies,
        orbs: st.orbs.length + st.launchQueue.length,
        fever: st.feverTimer > 0,
      };
    }, f);

    if (f >= 240 && bossDestroyedFrame === -1 && snap.wave === 5 && snap.liveEnemies === 0) {
      bossDestroyedFrame = f;
      endCardFrame = f + 8; // <= 0.27s after boss shatter
    }

    if (endCardFrame !== -1 && f >= endCardFrame) {
      await page.evaluate(() => {
        const cover = document.getElementById('pbh-cover-flash');
        document.getElementById('overlay-dilemma')?.classList.add('hidden');
        if (cover) {
          cover.style.display = 'block';
          cover.style.opacity = '1';
          cover.style.transform = 'scale(1)';
        }
      });
    }

    if (f >= 30 && f <= 414) {
      const isEmptyBoard = snap.liveEnemies === 0 && snap.orbs === 0 && snap.mode !== 'DRAFT' && snap.mode !== 'PLACING' && (endCardFrame === -1 || f < endCardFrame);
      if (isEmptyBoard) {
        curEmptyStreak++;
        if (curEmptyStreak > maxEmptyStreak) maxEmptyStreak = curEmptyStreak;
      } else {
        curEmptyStreak = 0;
      }
    }

    if (!DRY_RUN) {
      const frameFile = path.join(framesDir, `frame_${String(f).padStart(4, '0')}.png`);
      await page.screenshot({ path: frameFile });
    }
  }

  await context.close();

  const bossSec = bossDestroyedFrame >= 0 ? (bossDestroyedFrame / 30).toFixed(2) : 'NONE';
  console.log(`[preview] ${path.basename(outMp4)}: maxEmptyStreak=${maxEmptyStreak} frames (${(maxEmptyStreak / 30).toFixed(2)}s), bossDestroyedAt=${bossSec}s (frame ${bossDestroyedFrame})`);

  if (maxEmptyStreak > 36) {
    throw new Error(`Dead air gate failed for ${path.basename(outMp4)}: ${maxEmptyStreak} empty frames (> 1.2s)`);
  }
  if (bossDestroyedFrame < 375 || bossDestroyedFrame > 408) {
    throw new Error(`Boss destruction window gate failed for ${path.basename(outMp4)}: destroyed at ${bossSec}s (expected 12.50s..13.60s)`);
  }

  if (!DRY_RUN) {
    execSync(`python "${path.join(__dirname, 'encode_video.py')}" "${framesDir}" "${outMp4}" ${outW} ${outH}`, { stdio: 'inherit' });
  }
}

async function main() {
  fs.mkdirSync(VIDEO_DIR, { recursive: true });
  const { server, url } = await startStaticServer(path.join(ROOT, 'dist', 'debug'));
  const tmpWide = path.join(ROOT, '.work', 'frames-wide');
  const tmpTall = path.join(ROOT, '.work', 'frames-tall');

  const browser = await chromium.launch({
    executablePath: EDGE_PATH,
    headless: true,
    args: ['--no-sandbox'],
  });

  try {
    // Wide: 1040x585 @ 2x -> 2080x1170 -> 1920x1080 (arena fills ~97% height, centered & prominent)
    await captureSequence(browser, url, 1040, 585, 2, 1920, 1080, 'cover-a-1920x1080.png', tmpWide, path.join(VIDEO_DIR, 'preview-wide.mp4'));
    // Tall: 540x810 @ 2x -> 1080x1620 (2:3 mobile portrait)
    await captureSequence(browser, url, 540, 810, 2, 1080, 1620, 'cover-a-800x1200.png', tmpTall, path.join(VIDEO_DIR, 'preview-tall.mp4'));

    if (!DRY_RUN) {
      const checkDir = path.join(ROOT, '.work', 'video-check');
      fs.rmSync(checkDir, { recursive: true, force: true });
      fs.mkdirSync(checkDir, { recursive: true });
      for (const sec of [0.0, 2.5, 5.5, 8.5, 11.0, 12.5, 13.5, 14.5]) {
        const fIdx = Math.round(sec * 30);
        const name = `frame_${String(fIdx).padStart(4, '0')}.png`;
        fs.copyFileSync(path.join(tmpWide, name), path.join(checkDir, `wide-${sec}s.png`));
        fs.copyFileSync(path.join(tmpTall, name), path.join(checkDir, `tall-${sec}s.png`));
      }
      console.log('[preview] Extracted 16 keyframe PNGs to .work/video-check/');
    }
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(tmpWide, { recursive: true, force: true });
    fs.rmSync(tmpTall, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
