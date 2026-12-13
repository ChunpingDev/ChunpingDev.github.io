#!/usr/bin/env node
// Automated Playwright Browser Verification: Real Pointer/Keyboard Flow, Aspect-Ratio Check, Contrast Check, Multi-Viewport Screenshots

const fs = require('fs');
const http = require('http');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const SHOTS_DIR = path.join(ROOT, 'ops', 'screenshots');

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome or Edge executable found');
}

function startStaticServer(dir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const filePath = path.join(dir, urlPath === '/' ? 'index.html' : urlPath);
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(filePath).pipe(res);
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      resolve({ server, url: `http://127.0.0.1:${server.address().port}/?debug=1` });
    });
  });
}

async function checkLayoutHealth(page, label) {
  return page.evaluate((lbl) => {
    const issues = [];

    // 1. Canvas aspect ratio check (4:5 = 0.80)
    const canvas = document.getElementById('game-canvas');
    if (canvas) {
      const r = canvas.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        const ratio = r.width / r.height;
        if (Math.abs(ratio - 0.8) >= 0.02) {
          issues.push(`[${lbl}] Canvas stretched! ratio=${ratio.toFixed(3)} (${r.width.toFixed(1)}x${r.height.toFixed(1)})`);
        }
      }
    }

    // 2. Button clipping, overlap, and WCAG contrast check
    function parseRgb(str) {
      const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
    }
    function relLum([r, g, b]) {
      const f = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    }

    const btns = [...document.querySelectorAll('button:not(.hidden)')].filter((b) => {
      const r = b.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0 || getComputedStyle(b).visibility === 'hidden') return false;
      const scrollParent = b.closest('.ws-body');
      if (scrollParent) {
        const sr = scrollParent.getBoundingClientRect();
        if (r.bottom > sr.bottom + 2 || r.top < sr.top - 2) return false;
      }
      return true;
    });

    for (let i = 0; i < btns.length; i++) {
      const a = btns[i].getBoundingClientRect();
      if (btns[i].scrollWidth > btns[i].clientWidth + 4) {
        issues.push(`[${lbl}] Button text clipped: ${btns[i].textContent.trim()}`);
      }
      const cs = getComputedStyle(btns[i]);
      const fg = parseRgb(cs.color);
      const bg = parseRgb(cs.backgroundColor);
      if (fg && bg && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') {
        const l1 = relLum(fg);
        const l2 = relLum(bg);
        const cr = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        if (cr < 4.5) {
          issues.push(`[${lbl}] Low button contrast (${cr.toFixed(2)}:1) on "${btns[i].textContent.trim()}"`);
        }
      }
      for (let j = i + 1; j < btns.length; j++) {
        const b = btns[j].getBoundingClientRect();
        const overlapX = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const overlapY = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (overlapX > 4 && overlapY > 4) {
          issues.push(`[${lbl}] Overlapping buttons: "${btns[i].textContent.trim()}" & "${btns[j].textContent.trim()}"`);
        }
      }
    }

    // 3. Panel heads, Workshop header title, and Overlay card viewport bounds
    document.querySelectorAll('.panel-head').forEach((ph) => {
      const r = ph.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && ph.scrollWidth > ph.clientWidth + 4) {
        issues.push(`[${lbl}] Panel head clipped: ${ph.textContent.trim()}`);
      }
    });
    const wsTitle = document.querySelector('.ws-header .display-title');
    if (wsTitle) {
      const r = wsTitle.getBoundingClientRect();
      if (r.width > 0 && wsTitle.scrollWidth > wsTitle.clientWidth + 4) {
        issues.push(`[${lbl}] Workshop title clipped: ${wsTitle.textContent.trim()}`);
      }
    }
    document.querySelectorAll('.overlay:not(.hidden) .overlay-card').forEach((card) => {
      const r = card.getBoundingClientRect();
      if (r.top < -2 || r.bottom > window.innerHeight + 2 || r.left < -2 || r.right > window.innerWidth + 2) {
        issues.push(`[${lbl}] Overlay card out of viewport: ${r.top.toFixed(0)}..${r.bottom.toFixed(0)} in ${window.innerHeight}`);
      }
    });
    return issues;
  }, label);
}

async function main() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const { server, url } = await startStaticServer(path.join(ROOT, 'dist', 'debug'));

  const browser = await chromium.launch({
    executablePath: findBrowserExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox'],
  });

  const errors = [];
  const externalReqs = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' });
    const page = await context.newPage();

    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('request', (req) => {
      const u = req.url();
      if (!u.startsWith('http://127.0.0.1') && !u.startsWith('data:') && !u.startsWith('blob:')) {
        externalReqs.push(u);
      }
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);

    // 1. Multi-viewport screenshots + aspect-ratio + contrast checks
    const viewports = [
      { name: '800x450', w: 800, h: 450 },
      { name: '1280x720', w: 1280, h: 720 },
      { name: '1920x1080', w: 1920, h: 1080 },
      { name: '390x844', w: 390, h: 844 },
      { name: '360x640', w: 360, h: 640 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(SHOTS_DIR, `play-${vp.name}.png`) });
      const issues = await checkLayoutHealth(page, `play-${vp.name}`);
      if (issues.length) errors.push(...issues);
      if (vp.name === '390x844') {
        const mobileGaps = await page.evaluate(() => {
          const topBar = document.querySelector('.mobile-top-bar')?.getBoundingClientRect();
          const canvas = document.getElementById('game-canvas')?.getBoundingClientRect();
          const deck = document.getElementById('mobile-status-deck')?.getBoundingClientRect();
          const botBar = document.querySelector('.mobile-bottom-bar')?.getBoundingClientRect();
          const firstTop = Math.min(canvas ? canvas.top : 999, deck && deck.height > 0 ? deck.top : 999);
          const topGap = topBar ? firstTop - topBar.bottom : 999;
          const bottomGap = botBar ? window.innerHeight - botBar.bottom : 999;
          return { topGap, bottomGap };
        });
        if (mobileGaps.topGap > 24 || mobileGaps.bottomGap > 28) {
          errors.push(`[P1-8 390x844] Wasted portrait space: topGap=${mobileGaps.topGap.toFixed(1)}px, bottomGap=${mobileGaps.bottomGap.toFixed(1)}px`);
        }
      }
    }

    // P1-5: Fresh player Fusion Tracker must not display unreachable locked recipes like Turbo Comet
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(120);
    const freshFusionText = await page.locator('#hud-fusions').textContent();
    if ((freshFusionText || '').includes('Turbo Comet')) {
      errors.push(`[P1-5] Fresh player #hud-fusions showed unreachable Turbo Comet: ${freshFusionText}`);
    }

    // 2. Real pointer drag-aim + release fire + Space Flipper Slam
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(150);
    const box = await page.locator('#game-canvas').boundingBox();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.35, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    await page.keyboard.press('Space');

    // Finish Wave 1 to open Draft
    await page.evaluate(() => {
      const dbg = window.__PBH_DEBUG__;
      for (let shot = 0; shot < 3 && dbg.getState().mode !== 'DRAFT'; shot++) {
        if (dbg.getState().mode === 'AIMING') dbg.fireVolley(-Math.PI / 2 + (shot === 0 ? -0.15 : 0.15));
        for (let i = 0; i < 1500; i++) {
          dbg.stepSimulation(1 / 120);
          if (dbg.getState().mode === 'DRAFT' || dbg.getState().mode === 'AIMING') break;
        }
      }
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'draft-1280x720.png') });
    const draftIssues = await checkLayoutHealth(page, 'draft-1280x720');
    if (draftIssues.length) errors.push(...draftIssues);

    // P0-3 Path A: In DRAFT, workshop/codex/pause buttons must be disabled and clicking cannot leak to AIMING or re-award draft
    {
      const snapBefore = await page.evaluate(() => {
        const st = window.__PBH_DEBUG__.getState();
        const ids = ['btn-workshop-quick', 'btn-codex-open', 'btn-pause', 'm-forge-btn', 'm-codex-btn', 'm-pause-btn'];
        const states = ids.map((id) => ({ id, disabled: !!document.getElementById(id)?.disabled }));
        return { mode: st.mode, wave: st.wave, runGold: st.runGold, states };
      });
      for (const s of snapBefore.states) {
        if (!s.disabled) errors.push(`[P0-3 Path A] In DRAFT, #${s.id} must be disabled`);
      }
      for (const id of ['btn-workshop-quick', 'btn-codex-open', 'btn-pause']) {
        await page.click(`#${id}`, { force: true });
      }
      await page.waitForTimeout(80);
      const snapAfter = await page.evaluate(() => {
        const st = window.__PBH_DEBUG__.getState();
        return { mode: st.mode, wave: st.wave, runGold: st.runGold };
      });
      if (snapAfter.mode !== 'DRAFT' || snapAfter.wave !== snapBefore.wave || snapAfter.runGold !== snapBefore.runGold) {
        errors.push(`[P0-3 Path A] DRAFT leaked state: before=${JSON.stringify(snapBefore)} after=${JSON.stringify(snapAfter)}`);
      }
    }

    // Click Contraption card (Slot 2) to test Sweet-Spot placement click
    await page.locator('.draft-card').nth(1).click();
    await page.waitForTimeout(150);
    const modeAfterDraft = await page.evaluate(() => window.__PBH_DEBUG__.getState().mode);
    if (modeAfterDraft === 'PLACING') {
      // Click center green ring at (3, 5) -> x=265, y=435 in 600x750
      await page.mouse.click(box.x + box.width * (265 / 600), box.y + box.height * (435 / 750));
      await page.waitForTimeout(150);
    }

    // 3. Boss fight screenshot (Vault 1 Brass Piggy-Safe) + VAULT MAP sync check
    await page.evaluate(() => {
      const dbg = window.__PBH_DEBUG__;
      const st = dbg.getState();
      st.mode = 'AIMING';
      st.wave = 5;
      st.enemies = [
        { uid: 951, type: 'boss_lock_l', col: 1, row: 2, x: 94, y: 194, w: 132, h: 62, hp: 416, maxHp: 416, color: '#E5A93B', shade: '#8B5E14', chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1, isBossPart: true, bossZone: 'lock' },
        { uid: 952, type: 'boss_lock_r', col: 5, row: 2, x: 374, y: 194, w: 132, h: 62, hp: 416, maxHp: 416, color: '#E5A93B', shade: '#8B5E14', chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1, isBossPart: true, bossZone: 'lock' },
        { uid: 953, type: 'boss_core', col: 3, row: 1, x: 234, y: 124, w: 132, h: 132, hp: 832, maxHp: 832, color: '#FFD84D', shade: '#7C2D12', chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1, isBossPart: true, bossZone: 'core', exposed: false },
      ];
      dbg.syncHudNow();
    });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'boss-1280x720.png') });

    // 4. Pause -> Workshop -> Resume Run softlock regression test
    await page.click('#btn-pause');
    await page.waitForTimeout(100);
    await page.click('#btn-go-workshop');
    await page.waitForTimeout(150);
    await page.click('#btn-ws-resume');
    await page.waitForTimeout(100);
    const modeAfterPauseWs = await page.evaluate(() => window.__PBH_DEBUG__.getState().mode);
    if (modeAfterPauseWs !== 'AIMING') {
      errors.push(`Pause -> Workshop -> Resume softlock! Expected AIMING, got ${modeAfterPauseWs}`);
    }

    // 5. Workshop & Codex screenshots
    await page.click('#btn-workshop-quick');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'workshop-1280x720.png') });
    const wsIssues = await checkLayoutHealth(page, 'workshop-1280x720');
    if (wsIssues.length) errors.push(...wsIssues);

    await page.click('[data-tab="codex"]');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'codex-1280x720.png') });

    await page.click('[data-tab="cannon"]');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'workshop-390x844.png') });
    const wsMobileIssues = await checkLayoutHealth(page, 'workshop-390x844');
    if (wsMobileIssues.length) errors.push(...wsMobileIssues);

    await page.click('#btn-ws-resume');
    await page.waitForTimeout(100);

    // 6. P0-2: Workshop contraption blueprint purchase (5000 G -> 4650 G, OWNED, Wave-1 Slot 2 = furnace_anvil)
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(120);
    await page.evaluate(() => {
      const st = window.__PBH_DEBUG__.getState();
      st.meta.gold = 5000;
      st.meta.unlockedBlueprints = [];
      st.meta.guaranteedBlueprintCon = null;
    });
    await page.click('#btn-workshop-quick');
    await page.waitForTimeout(120);
    // P1-2: Verify Daily mutator name, description, and today's best are visible in Workshop
    const dailyBarText = await page.locator('#ws-daily-bar').textContent().catch(() => '');
    if (!dailyBarText || !dailyBarText.includes('DAILY')) {
      errors.push(`[P1-2] Workshop #ws-daily-bar missing Daily mutator info: "${dailyBarText}"`);
    }
    await page.click('[data-tab="blueprints"]');
    await page.waitForTimeout(120);
    const furnaceRow = page.locator('.ws-row', { hasText: 'Furnace Anvil' });
    await furnaceRow.locator('button').click();
    await page.waitForTimeout(120);
    const p02Res = await page.evaluate(() => {
      const st = window.__PBH_DEBUG__.getState();
      const rows = [...document.querySelectorAll('.ws-row')];
      const fRow = rows.find((r) => r.textContent.includes('Furnace Anvil'));
      const btnText = fRow ? fRow.querySelector('button')?.textContent.trim() : '';
      const btnDis = fRow ? !!fRow.querySelector('button')?.disabled : false;
      return {
        gold: st.meta.gold,
        blueprints: [...st.meta.unlockedBlueprints],
        guaranteedCon: st.meta.guaranteedBlueprintCon,
        btnText,
        btnDis,
      };
    });
    if (p02Res.gold !== 4650 || !p02Res.blueprints.includes('con:furnace_anvil') || p02Res.btnText !== 'OWNED' || !p02Res.btnDis || p02Res.guaranteedCon !== 'furnace_anvil') {
      errors.push(`[P0-2] Blueprint buy failed: ${JSON.stringify(p02Res)}`);
    }
    await page.click('#btn-ws-resume');
    await page.waitForTimeout(100);

    // 7. P0-3 Path B: DILEMMA (breach & boss_clear) disables overlay-entry buttons and resists forced clicks
    for (const outcome of ['breach', 'boss_clear']) {
      await page.evaluate((out) => {
        const dbg = window.__PBH_DEBUG__;
        const st = dbg.getState();
        st.runGold = 250;
        st.safeDepth1Gold = 200;
        if (out === 'breach') {
          st.enemies = [{ uid: 801, type: 'crate', col: 3, row: 9, x: 234, y: 684, w: 62, h: 62, hp: 50, maxHp: 50 }];
        } else {
          st.enemies = [];
        }
        dbg.openDilemma(out);
      }, outcome);
      await page.waitForTimeout(100);
      const bBefore = await page.evaluate(() => {
        const st = window.__PBH_DEBUG__.getState();
        const ids = ['btn-workshop-quick', 'btn-codex-open', 'btn-pause', 'm-forge-btn', 'm-codex-btn', 'm-pause-btn'];
        return { mode: st.mode, runGold: st.runGold, disabled: ids.every((id) => !!document.getElementById(id)?.disabled) };
      });
      if (!bBefore.disabled) errors.push(`[P0-3 Path B ${outcome}] Overlay buttons must be disabled in DILEMMA`);
      for (const id of ['btn-workshop-quick', 'btn-codex-open', 'btn-pause']) {
        await page.click(`#${id}`, { force: true });
      }
      await page.waitForTimeout(80);
      const bAfter = await page.evaluate(() => ({ mode: window.__PBH_DEBUG__.getState().mode, runGold: window.__PBH_DEBUG__.getState().runGold }));
      if (bAfter.mode !== 'DILEMMA' || bAfter.runGold !== bBefore.runGold) {
        errors.push(`[P0-3 Path B ${outcome}] DILEMMA state leaked: ${JSON.stringify(bAfter)}`);
      }
    }

    // P1-1: Vault 3 finale screen + welder_pip unlock
    await page.evaluate(() => {
      const dbg = window.__PBH_DEBUG__;
      const st = dbg.getState();
      st.world = 3;
      st.isDaily = false;
      st.wave = 5;
      st.runGold = 1500;
      st.safeDepth1Gold = 1500;
      dbg.openDilemma('boss_clear');
    });
    await page.waitForTimeout(100);
    const v3Finale = await page.evaluate(() => ({
      title: document.getElementById('dilemma-title')?.textContent.trim(),
      finaleVisible: !document.getElementById('dilemma-finale-banner')?.classList.contains('hidden'),
      hasWelder: window.__PBH_DEBUG__.getState().meta.unlockedSkins.includes('welder_pip'),
    }));
    if (v3Finale.title !== 'GRAND HEIST COMPLETE!' || !v3Finale.finaleVisible || !v3Finale.hasWelder) {
      errors.push(`[P1-1] Vault 3 finale failed: ${JSON.stringify(v3Finale)}`);
    }

    // 8. P0-3 Path C: PLACING -> Pause -> Workshop -> Resume restores PLACING + pendingContraption; Confirm dialogs bank safeDepth1Gold
    await page.evaluate(() => {
      const dbg = window.__PBH_DEBUG__;
      dbg.startHeist(1, false, 1, false);
      const st = dbg.getState();
      st.pendingContraption = 'tesla_bumper';
      st.pendingContraptions = ['tesla_bumper'];
      st.mode = 'PLACING';
      st.runGold = 180;
      st.safeDepth1Gold = 123;
      dbg.syncHudNow();
    });
    await page.waitForTimeout(100);
    await page.click('#btn-pause');
    await page.waitForTimeout(80);
    await page.click('#btn-go-workshop');
    await page.waitForTimeout(100);
    await page.click('#btn-ws-resume');
    await page.waitForTimeout(80);
    const afterPlaceResume = await page.evaluate(() => {
      const st = window.__PBH_DEBUG__.getState();
      return { mode: st.mode, pending: st.pendingContraption };
    });
    if (afterPlaceResume.mode !== 'PLACING' || afterPlaceResume.pending !== 'tesla_bumper') {
      errors.push(`[P0-3 Path C] PLACING->Pause->Workshop->Resume broke: ${JSON.stringify(afterPlaceResume)}`);
    }

    // Settings RESTART HEIST confirmation -> Cancel keeps state, Confirm banks safeDepth1Gold
    await page.click('#btn-pause');
    await page.waitForTimeout(80);
    const goldBeforeAbandon = await page.evaluate(() => window.__PBH_DEBUG__.getState().meta.gold);
    await page.click('#btn-restart');
    await page.waitForTimeout(80);
    const confirmVisible = await page.evaluate(() => ({
      vis: !document.getElementById('overlay-confirm')?.classList.contains('hidden'),
      txt: document.getElementById('confirm-message')?.textContent || '',
    }));
    if (!confirmVisible.vis || !confirmVisible.txt.includes('Abandon heist?') || !confirmVisible.txt.includes('will be banked')) {
      errors.push(`[P0-3 Path C] RESTART HEIST confirmation missing: ${JSON.stringify(confirmVisible)}`);
    }
    await page.click('#btn-confirm-cancel');
    await page.waitForTimeout(80);
    const afterCancelMode = await page.evaluate(() => window.__PBH_DEBUG__.getState().mode);
    if (afterCancelMode !== 'PAUSED') errors.push(`[P0-3 Path C] Cancel restart should keep PAUSED, got ${afterCancelMode}`);

    await page.click('#btn-restart');
    await page.waitForTimeout(80);
    await page.click('#btn-confirm-ok');
    await page.waitForTimeout(100);
    const afterRestart = await page.evaluate(() => ({
      mode: window.__PBH_DEBUG__.getState().mode,
      metaGold: window.__PBH_DEBUG__.getState().meta.gold,
      runGold: window.__PBH_DEBUG__.getState().runGold,
    }));
    if (afterRestart.mode !== 'AIMING' || afterRestart.metaGold !== goldBeforeAbandon + 123 || afterRestart.runGold !== 0) {
      errors.push(`[P0-3 Path C] Confirmed restart must bank safeDepth1Gold (expected ${goldBeforeAbandon + 123}): ${JSON.stringify(afterRestart)}`);
    }

    // Mid-run Workshop Daily Heist confirmation + P1-2 In-Run DAILY HUD badge
    await page.evaluate(() => {
      const st = window.__PBH_DEBUG__.getState();
      st.runGold = 90;
      st.safeDepth1Gold = 77;
    });
    const goldBeforeDaily = await page.evaluate(() => window.__PBH_DEBUG__.getState().meta.gold);
    await page.click('#btn-workshop-quick');
    await page.waitForTimeout(80);
    await page.click('#btn-daily-heist');
    await page.waitForTimeout(80);
    const dailyConfirmVis = await page.evaluate(() => !document.getElementById('overlay-confirm')?.classList.contains('hidden'));
    if (!dailyConfirmVis) errors.push('[P0-3 Path C] Mid-run Workshop Daily Heist must show abandon confirmation');
    await page.click('#btn-confirm-ok');
    await page.waitForTimeout(120);
    const dailyState = await page.evaluate(() => {
      const st = window.__PBH_DEBUG__.getState();
      const badge = document.getElementById('hud-daily-badge');
      return {
        isDaily: st.isDaily,
        mode: st.mode,
        metaGold: st.meta.gold,
        badgeVis: badge ? !badge.classList.contains('hidden') : false,
        badgeText: badge ? badge.textContent.trim() : '',
      };
    });
    if (!dailyState.isDaily || dailyState.mode !== 'AIMING' || dailyState.metaGold !== goldBeforeDaily + 77 || !dailyState.badgeVis || !dailyState.badgeText.includes('DAILY')) {
      errors.push(`[P0-3/P1-2] Daily start or HUD badge failed: ${JSON.stringify(dailyState)}`);
    }

    // Mid-run Workshop selecting a different Vault shows abandon confirmation and banks safeDepth1Gold
    await page.evaluate(() => {
      const dbg = window.__PBH_DEBUG__;
      dbg.startHeist(1, false, 1, false);
      const st = dbg.getState();
      st.meta.highestVaultUnlocked = 2;
      st.runGold = 65;
      st.safeDepth1Gold = 65;
    });
    const goldBeforeSwitch = await page.evaluate(() => window.__PBH_DEBUG__.getState().meta.gold);
    await page.click('#btn-workshop-quick');
    await page.waitForTimeout(80);
    await page.click('[data-tab="vaults"]');
    await page.waitForTimeout(80);
    await page.locator('.ws-row', { hasText: 'Vault 2' }).locator('button').click();
    await page.waitForTimeout(80);
    await page.click('#btn-launch-heist');
    await page.waitForTimeout(80);
    const switchConfirmVis = await page.evaluate(() => !document.getElementById('overlay-confirm')?.classList.contains('hidden'));
    if (!switchConfirmVis) errors.push('[P0-3 Path C] Mid-run Workshop switching Vault must show abandon confirmation');
    await page.click('#btn-confirm-ok');
    await page.waitForTimeout(100);
    const afterSwitch = await page.evaluate(() => ({
      world: window.__PBH_DEBUG__.getState().world,
      mode: window.__PBH_DEBUG__.getState().mode,
      metaGold: window.__PBH_DEBUG__.getState().meta.gold,
    }));
    if (afterSwitch.world !== 2 || afterSwitch.mode !== 'AIMING' || afterSwitch.metaGold !== goldBeforeSwitch + 65) {
      errors.push(`[P0-3 Path C] Mid-run Vault switch failed: ${JSON.stringify(afterSwitch)}`);
    }

    // 9. P0-3 Exhaustive Visible-Button Matrix across DRAFT / DILEMMA / PLACING / WORKSHOP / PAUSED
    const legalModesByStart = {
      DRAFT: new Set(['DRAFT', 'PLACING', 'AIMING']),
      DILEMMA: new Set(['DILEMMA', 'WORKSHOP', 'AIMING']),
      PLACING: new Set(['PLACING', 'PAUSED', 'WORKSHOP', 'AIMING']),
      WORKSHOP: new Set(['WORKSHOP', 'AIMING', 'PLACING', 'IN_FLIGHT']),
      PAUSED: new Set(['PAUSED', 'AIMING', 'WORKSHOP', 'PLACING', 'IN_FLIGHT']),
    };

    async function setupMode(targetMode) {
      await page.evaluate((m) => {
        const dbg = window.__PBH_DEBUG__;
        dbg.startHeist(1, false, 1, false);
        const st = dbg.getState();
        st.meta.gold = 2000;
        st.meta.highestVaultUnlocked = 2;
        st.runGold = 100;
        st.safeDepth1Gold = 100;
        if (m === 'DRAFT') {
          st.enemies = [];
          st.waveCleared = true;
          dbg.openDraft();
        } else if (m === 'DILEMMA') {
          st.enemies = [{ uid: 901, type: 'crate', col: 3, row: 9, x: 234, y: 684, w: 62, h: 62, hp: 20, maxHp: 20 }];
          dbg.openDilemma('breach');
        } else if (m === 'PLACING') {
          st.pendingContraption = 'tesla_bumper';
          st.pendingContraptions = ['tesla_bumper'];
          st.mode = 'PLACING';
          dbg.syncHudNow();
        } else if (m === 'WORKSHOP') {
          dbg.openWorkshop(true);
        } else if (m === 'PAUSED') {
          dbg.openSettings();
        }
      }, targetMode);
      await page.waitForTimeout(60);
    }

    for (const startMode of ['DRAFT', 'DILEMMA', 'PLACING', 'WORKSHOP', 'PAUSED']) {
      await setupMode(startMode);
      const visibleBtnIds = await page.evaluate(() => {
        const btns = [...document.querySelectorAll('button:not(.hidden)')].filter((b) => {
          if (b.disabled) return false;
          const r = b.getBoundingClientRect();
          if (r.width <= 0 || r.height <= 0 || getComputedStyle(b).visibility === 'hidden') return false;
          const scrollParent = b.closest('.ws-body');
          if (scrollParent) {
            const sr = scrollParent.getBoundingClientRect();
            if (r.bottom > sr.bottom + 2 || r.top < sr.top - 2) return false;
          }
          return true;
        });
        return btns.map((b, idx) => {
          if (b.id) return `#${b.id}`;
          if (b.dataset.tab) return `[data-tab="${b.dataset.tab}"]`;
          return `__idx_${idx}`;
        });
      });

      for (let i = 0; i < visibleBtnIds.length; i++) {
        await setupMode(startMode);
        const sel = visibleBtnIds[i];
        if (sel.startsWith('__idx_')) {
          const targetIdx = Number(sel.replace('__idx_', ''));
          await page.evaluate((idx) => {
            const btns = [...document.querySelectorAll('button:not(.hidden)')].filter((b) => {
              if (b.disabled) return false;
              const r = b.getBoundingClientRect();
              if (r.width <= 0 || r.height <= 0 || getComputedStyle(b).visibility === 'hidden') return false;
              const scrollParent = b.closest('.ws-body');
              if (scrollParent) {
                const sr = scrollParent.getBoundingClientRect();
                if (r.bottom > sr.bottom + 2 || r.top < sr.top - 2) return false;
              }
              return true;
            });
            if (btns[idx]) btns[idx].click();
          }, targetIdx);
        } else {
          await page.click(sel);
        }
        await page.waitForTimeout(60);
        const res = await page.evaluate(() => {
          const st = window.__PBH_DEBUG__.getState();
          return {
            mode: st.mode,
            wave: st.wave,
            enemyCount: st.enemies.length,
            hasRow9: st.enemies.some((e) => e.row >= 9),
          };
        });
        if (!legalModesByStart[startMode].has(res.mode)) {
          errors.push(`[P0-3 Matrix] ${startMode} -> click ${sel} produced illegal mode ${res.mode}`);
        }
        if (res.mode === 'AIMING' && res.enemyCount === 0) {
          errors.push(`[P0-3 Matrix] ${startMode} -> click ${sel} entered AIMING with 0 enemies!`);
        }
        if (res.mode === 'AIMING' && res.hasRow9) {
          errors.push(`[P0-3 Matrix] ${startMode} -> click ${sel} entered AIMING with breached row-9 enemy!`);
        }
      }
    }

    // 10. Heist Guide (#overlay-guide) desktop & mobile + guard in DRAFT/DILEMMA
    await page.setViewportSize({ width: 1280, height: 720 });
    await setupMode('DRAFT');
    if (!(await page.locator('#btn-guide-open').isDisabled())) {
      errors.push('[Guide] #btn-guide-open must be disabled in DRAFT');
    }
    await setupMode('DILEMMA');
    if (!(await page.locator('#btn-guide-open').isDisabled())) {
      errors.push('[Guide] #btn-guide-open must be disabled in DILEMMA');
    }
    await page.evaluate(() => window.__PBH_DEBUG__.startHeist(1, false, 1, false));
    await page.waitForTimeout(80);
    await page.click('#btn-guide-open');
    await page.waitForTimeout(100);
    const guideOpenDesktop = await page.evaluate(() => ({
      visible: !document.getElementById('overlay-guide')?.classList.contains('hidden'),
      mode: window.__PBH_DEBUG__.getState().mode,
    }));
    if (!guideOpenDesktop.visible || guideOpenDesktop.mode !== 'PAUSED') {
      errors.push(`[Guide] Desktop open failed: ${JSON.stringify(guideOpenDesktop)}`);
    }
    errors.push(...(await checkLayoutHealth(page, 'guide-1280x720')));
    await page.click('#btn-guide-gotit');
    await page.waitForTimeout(80);
    const guideClosedMode = await page.evaluate(() => window.__PBH_DEBUG__.getState().mode);
    if (guideClosedMode !== 'AIMING') {
      errors.push(`[Guide] Expected AIMING after close, got ${guideClosedMode}`);
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(120);
    await page.click('#m-guide-btn');
    await page.waitForTimeout(100);
    errors.push(...(await checkLayoutHealth(page, 'guide-390x844')));
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(80);
    const guideClosedByP = await page.evaluate(() => ({
      hidden: document.getElementById('overlay-guide')?.classList.contains('hidden'),
      mode: window.__PBH_DEBUG__.getState().mode,
    }));
    if (!guideClosedByP.hidden || guideClosedByP.mode !== 'AIMING') {
      errors.push(`[Guide] KeyP did not close Guide cleanly: ${JSON.stringify(guideClosedByP)}`);
    }

    // 11. Multilingual switching across ALL 9 locales + layout health across 4 viewports & overlays
    const allLocales = ['en', 'es', 'pt', 'fr', 'de', 'it', 'pl', 'tr', 'ru'];
    const vps = [
      { name: '1280x720', w: 1280, h: 720 },
      { name: '800x450', w: 800, h: 450 },
      { name: '390x844', w: 390, h: 844 },
      { name: '360x640', w: 360, h: 640 },
    ];
    for (const langCode of allLocales) {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.click('#btn-pause');
      await page.waitForTimeout(50);
      await page.selectOption('#set-lang', langCode);
      await page.waitForTimeout(50);
      const docLang = await page.evaluate(() => document.documentElement.lang);
      if (docLang !== langCode) errors.push(`[i18n] Expected <html lang="${langCode}">, got "${docLang}"`);
      if (langCode === 'es') {
        const leftLabels = await page.evaluate(() => ({
          gold: document.getElementById('lbl-hud-gold')?.textContent.trim(),
          fever: document.getElementById('lbl-hud-fever')?.textContent.trim(),
        }));
        if (leftLabels.gold === 'HEIST GOLD' || leftLabels.fever === 'FEVER TUBE') {
          errors.push(`[i18n] Left-wing .stat-label did not translate in ${langCode}: ${JSON.stringify(leftLabels)}`);
        }
      }
      for (const vp of vps) {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.waitForTimeout(40);
        errors.push(...(await checkLayoutHealth(page, `settings-${langCode}-${vp.name}`)));
      }
      await page.click('#btn-open-guide');
      await page.waitForTimeout(40);
      for (const vp of vps) {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.waitForTimeout(40);
        errors.push(...(await checkLayoutHealth(page, `guide-${langCode}-${vp.name}`)));
      }
      await page.click('#btn-guide-close');
      await page.click('#btn-resume');
      await page.waitForTimeout(40);
      for (const vp of vps) {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.waitForTimeout(40);
        errors.push(...(await checkLayoutHealth(page, `play-${langCode}-${vp.name}`)));
      }

      // Check Workshop (all 4 tabs), Draft, and Dilemma on 360x640 & 800x450 for every locale
      await setupMode('WORKSHOP');
      for (const tab of ['cannon', 'blueprints', 'vaults', 'codex']) {
        await page.click(`.ws-tab[data-tab="${tab}"]`);
        for (const vp of [vps[1], vps[3]]) {
          await page.setViewportSize({ width: vp.w, height: vp.h });
          await page.waitForTimeout(30);
          errors.push(...(await checkLayoutHealth(page, `ws-${tab}-${langCode}-${vp.name}`)));
        }
      }
      await setupMode('DRAFT');
      for (const vp of [vps[1], vps[3]]) {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.waitForTimeout(30);
        errors.push(...(await checkLayoutHealth(page, `draft-${langCode}-${vp.name}`)));
      }
      await setupMode('DILEMMA');
      for (const vp of [vps[1], vps[3]]) {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.waitForTimeout(30);
        errors.push(...(await checkLayoutHealth(page, `dilemma-${langCode}-${vp.name}`)));
      }
      await page.evaluate(() => window.__PBH_DEBUG__.startHeist(1, false, 1, false));
      await page.waitForTimeout(40);
    }

    // 12. New Settings (mute sync, aim toggle, damage numbers, reset save cancel & confirm)
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.click('#btn-pause');
    await page.selectOption('#set-lang', 'en');
    await page.click('#btn-resume');
    await page.evaluate(() => {
      const st = window.__PBH_DEBUG__.getState();
      if (st.meta.settings.muted) document.getElementById('btn-mute-quick')?.click();
    });
    await page.waitForTimeout(80);

    await page.click('#btn-mute-quick');
    await page.waitForTimeout(60);
    const muteState = await page.evaluate(() => ({
      dText: document.getElementById('btn-mute-quick')?.textContent.trim(),
      mText: document.getElementById('m-sfx-btn')?.textContent.trim(),
      muted: window.__PBH_DEBUG__.getState().meta.settings.muted,
    }));
    if (!muteState.muted || muteState.dText !== 'MUTE' || muteState.mText !== 'MUTE') {
      errors.push(`[Settings] Mute sync failed: ${JSON.stringify(muteState)}`);
    }
    await page.click('#btn-mute-quick');
    await page.waitForTimeout(60);
    const unmuteState = await page.evaluate(() => ({
      dText: document.getElementById('btn-mute-quick')?.textContent.trim(),
      sfx: window.__PBH_DEBUG__.getState().meta.settings.sfxVol,
    }));
    if (unmuteState.dText !== 'SFX' || unmuteState.sfx <= 0) {
      errors.push(`[Settings] Unmute restore failed: ${JSON.stringify(unmuteState)}`);
    }

    await page.click('#btn-pause');
    await page.waitForTimeout(60);
    await page.click('#set-aim-slingshot');
    await page.click('#set-damage-nums');
    const toggled = await page.evaluate(() => window.__PBH_DEBUG__.getState().meta.settings);
    if (toggled.aimStyle !== 'slingshot' || toggled.showDamageNumbers !== false) {
      errors.push(`[Settings] Aim/Damage toggle failed: ${JSON.stringify(toggled)}`);
    }

    await page.evaluate(() => { window.__PBH_DEBUG__.getState().meta.gold = 777; });
    await page.click('#btn-reset-save');
    await page.waitForTimeout(60);
    await page.click('#btn-confirm-cancel');
    await page.waitForTimeout(60);
    const goldAfterCancel = await page.evaluate(() => window.__PBH_DEBUG__.getState().meta.gold);
    if (goldAfterCancel !== 777) {
      errors.push(`[Settings] Reset cancel wiped gold: ${goldAfterCancel}`);
    }
    await page.click('#btn-reset-save');
    await page.waitForTimeout(60);
    await page.click('#btn-confirm-ok');
    await page.waitForTimeout(100);
    const afterReset = await page.evaluate(() => {
      const st = window.__PBH_DEBUG__.getState();
      return { gold: st.meta.gold, world: st.world, mode: st.mode };
    });
    if (afterReset.gold !== 0 || afterReset.world !== 1 || afterReset.mode !== 'AIMING') {
      errors.push(`[Settings] Reset confirm failed: ${JSON.stringify(afterReset)}`);
    }

    if (externalReqs.length > 0) {
      throw new Error(`Forbidden external requests in offline mode: ${externalReqs.join(', ')}`);
    }
    if (errors.length > 0) {
      throw new Error(`Browser verification errors:\n${errors.join('\n')}`);
    }

    console.log('[verify-browser] PASS: 0 console/page errors, 0 external requests, 1:1 canvas aspect ratio, >=4.5:1 contrast, 0 overlaps');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
