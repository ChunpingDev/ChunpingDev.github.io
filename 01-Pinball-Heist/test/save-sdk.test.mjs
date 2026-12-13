import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mergeMeta, safeParseJson, sanitizeMeta } from '../src/save.js';
import { checkSkinUnlocks, createDefaultMeta, unlockBlueprint } from '../src/meta.js';
import { generateDraftCards } from '../src/heist.js';
import { mulberry32 } from '../src/rng.js';
import { createSdkBridge } from '../src/sdk.js';
import { createInputController } from '../src/input.js';
import { LOCALES, SUPPORTED_LANGS, detectBrowserLang, normalizeLang, setLang } from '../src/i18n/index.js';
import { EN } from '../src/i18n/en.js';

test('pbh.v1 monotonic save merge & corrupted JSON recovery', () => {
  assert.equal(safeParseJson('{bad json'), null);
  const sanitized = sanitizeMeta({ gold: -50, highestVaultUnlocked: 99, upgrades: { barrel: 'bad', powder: 4 } });
  assert.equal(sanitized.gold, 0);
  assert.equal(sanitized.highestVaultUnlocked, 3);
  assert.equal(sanitized.upgrades.barrel, 0);
  assert.equal(sanitized.upgrades.powder, 4);

  const cloud = {
    version: 1,
    updatedAt: 1000,
    gold: 200,
    highestVaultUnlocked: 2,
    upgrades: { barrel: 3, powder: 1 },
    codexFusions: ['inferno_saw'],
    unlockedBlueprints: ['con:furnace_anvil'],
    dailyBest: { '2026-12-13': 400 },
  };
  const local = {
    version: 1,
    updatedAt: 2000,
    gold: 850,
    highestVaultUnlocked: 1,
    upgrades: { barrel: 1, powder: 5 },
    codexFusions: ['cryo_storm'],
    unlockedBlueprints: ['orb:frost'],
    dailyBest: { '2026-12-13': 250 },
  };

  const merged = mergeMeta(cloud, local);
  assert.equal(merged.highestVaultUnlocked, 2);
  assert.equal(merged.upgrades.barrel, 3);
  assert.equal(merged.upgrades.powder, 5);
  assert.equal(merged.gold, 850); // newer updatedAt
  assert.deepEqual(merged.codexFusions.sort(), ['cryo_storm', 'inferno_saw']);
  assert.deepEqual(merged.unlockedBlueprints.sort(), ['con:furnace_anvil', 'orb:frost']);
  assert.equal(merged.dailyBest['2026-12-13'], 400);
});

test('CrazyGames SDK v3 lifecycle, muteAudio listener, adError recovery, and banner cleanup', async () => {
  let settingsCb = null;
  let bannersCleared = 0;
  let gameplayStarted = 0;
  let adMuted = false;

  const mockWindow = {
    CrazyGames: {
      SDK: {
        init: async () => {},
        game: {
          settings: { muteAudio: true },
          addSettingsChangeListener: (cb) => { settingsCb = cb; },
          gameplayStart: () => { gameplayStarted++; },
          gameplayStop: () => {},
          happytime: () => {},
        },
        user: {
          getUser: async () => ({ username: 'PipTester' }),
          addAuthListener: () => {},
        },
        data: {
          getItem: async () => null,
          setItem: async () => {},
        },
        ad: {
          hasAdblock: async () => false,
          requestAd: (_type, cb) => {
            cb.adStarted();
            cb.adError();
          },
        },
        banner: {
          requestBanner: () => {},
          clearAllBanners: () => { bannersCleared++; },
        },
      },
    },
  };

  const sdk = createSdkBridge(mockWindow, {
    onAdStarted: () => { adMuted = true; },
    onAdFinished: () => { adMuted = false; },
  });

  const initRes = await sdk.init();
  assert.equal(initRes.offline, false);
  assert.equal(sdk.isMuted(), true);
  assert.equal(sdk.getUser().username, 'PipTester');

  settingsCb({ muteAudio: false });
  assert.equal(sdk.isMuted(), false);

  sdk.gameplayStart();
  assert.equal(gameplayStarted, 1);
  assert.equal(bannersCleared, 1);

  const adRes = await sdk.requestRewarded();
  assert.equal(adRes.rewarded, false);
  assert.equal(adMuted, false, 'adError must cleanly restore audio');
});

test('P0-2: Buying contraption blueprint stores con: key, deducts gold, and enters Wave-1 draft Slot 2', () => {
  const meta = createDefaultMeta();
  meta.gold = 5000;
  const bought = unlockBlueprint(meta, 'contraption', 'furnace_anvil');
  assert.equal(bought, true, 'Buying furnace_anvil with 5000 G must succeed');
  assert.equal(meta.gold, 4650, 'Gold after buying furnace_anvil (350 G) must be 4650');
  assert.ok(meta.unlockedBlueprints.includes('con:furnace_anvil'), `Expected con:furnace_anvil in ${JSON.stringify(meta.unlockedBlueprints)}`);
  assert.equal(meta.unlockedBlueprints.includes('contraption:furnace_anvil'), false, 'Must never store contraption: prefix');
  assert.equal(meta.guaranteedBlueprintCon, 'furnace_anvil');

  const secondBuy = unlockBlueprint(meta, 'con', 'furnace_anvil');
  assert.equal(secondBuy, false, 'Already-owned blueprint must not be purchasable twice');
  assert.equal(meta.gold, 4650);

  const simState = {
    wave: 1,
    rng: mulberry32(7),
    meta,
    volley: ['brass', 'brass', 'brass'],
    contraptions: [],
  };
  const cards = generateDraftCards(simState);
  assert.equal(cards[1].kind, 'contraption');
  assert.equal(cards[1].id, 'furnace_anvil', 'Wave-1 draft Slot 2 must be guaranteed furnace_anvil');
});

test('P0-2: sanitizeMeta migrates legacy contraption: blueprint keys to con:', () => {
  const migrated = sanitizeMeta({
    unlockedBlueprints: ['contraption:furnace_anvil', 'contraption:portal', 'con:furnace_anvil', 'orb:frost'],
  });
  assert.deepEqual(migrated.unlockedBlueprints.sort(), ['con:furnace_anvil', 'con:portal', 'orb:frost']);
});

test('P1-1: Clearing Vault 3 persists clearedVaults monotonically and unlocks welder_pip', () => {
  const meta = createDefaultMeta();
  meta.highestVaultUnlocked = 3;
  meta.clearedVaults = [1, 2, 3];
  checkSkinUnlocks(meta);
  assert.ok(meta.unlockedSkins.includes('welder_pip'), 'Vault 3 completion must unlock welder_pip skin');

  const merged = mergeMeta({ clearedVaults: [1, 3], updatedAt: 1000 }, { clearedVaults: [2], updatedAt: 2000 });
  assert.deepEqual(merged.clearedVaults, [1, 2, 3], 'clearedVaults must merge monotonically as set union');
});

test('P1-6: Touch pointercancel cancels aiming without firing and cancels contraption drag', () => {
  const canvasListeners = {};
  const winListeners = {};
  const mockCanvas = {
    addEventListener: (ev, fn) => { canvasListeners[ev] = fn; },
    removeEventListener: (ev) => { delete canvasListeners[ev]; },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 750 }),
  };
  const prevWin = globalThis.window;
  globalThis.window = {
    addEventListener: (ev, fn) => { winListeners[ev] = fn; },
    removeEventListener: (ev) => { delete winListeners[ev]; },
  };
  try {
    let fired = 0;
    let dragging = false;
    let dragCancelled = 0;
    let dragEnded = 0;
    const ctrl = createInputController(mockCanvas, {
      getMode: () => 'AIMING',
      getAimStyle: () => 'direct',
      onGesture: () => {},
      onAimChange: () => {},
      onFire: () => { fired++; },
      onFlipperPress: () => {},
      onTurboOrRecall: () => {},
      onPauseToggle: () => {},
      onPlaceClick: () => {},
      tryStartDragContraption: (x) => {
        if (x < 100) { dragging = true; return true; }
        return false;
      },
      isDraggingContraption: () => dragging,
      onDragContraptionMove: () => {},
      onDragContraptionEnd: () => { dragging = false; dragEnded++; },
      onDragContraptionCancel: () => { dragging = false; dragCancelled++; },
    });

    // Aim then pointercancel -> pointerup must NOT fire
    canvasListeners.pointerdown({ button: 0, pointerType: 'touch', clientX: 300, clientY: 400 });
    assert.ok(typeof winListeners.pointercancel === 'function', 'input.js must register pointercancel listener');
    winListeners.pointercancel({ pointerType: 'touch' });
    winListeners.pointerup({ pointerType: 'touch', clientX: 300, clientY: 400 });
    assert.equal(fired, 0, 'pointercancel must cancel aim without firing');

    // Drag contraption then pointercancel -> cancels drag without ending/spending free move
    canvasListeners.pointerdown({ button: 0, pointerType: 'touch', clientX: 50, clientY: 400 });
    assert.equal(dragging, true);
    winListeners.pointercancel({ pointerType: 'touch' });
    assert.equal(dragging, false, 'pointercancel must clear draggingCon');
    assert.equal(dragCancelled, 1, 'pointercancel must invoke onDragContraptionCancel');
    assert.equal(dragEnded, 0, 'pointercancel must not invoke onDragContraptionEnd');

    ctrl.destroy();
  } finally {
    globalThis.window = prevWin;
  }
});

test('P1-7: Rewarded-ad unavailable toast is triggered once via hook, never duplicated in click handlers', async () => {
  let unavailableCount = 0;
  const mockWindow = {
    CrazyGames: {
      SDK: {
        init: async () => {},
        game: { settings: { muteAudio: false }, addSettingsChangeListener: () => {}, gameplayStart: () => {}, gameplayStop: () => {}, happytime: () => {} },
        user: { getUser: async () => null, addAuthListener: () => {} },
        data: { getItem: async () => null, setItem: async () => {} },
        ad: { hasAdblock: async () => false, requestAd: (_t, cb) => cb.adError() },
        banner: { requestBanner: () => {}, clearAllBanners: () => {} },
      },
    },
  };
  const sdk = createSdkBridge(mockWindow, {
    onAdUnavailable: () => { unavailableCount++; },
  });
  await sdk.init();
  const res = await sdk.requestRewarded();
  assert.equal(res.rewarded, false);
  assert.equal(unavailableCount, 1, 'onAdUnavailable must fire exactly once');

  const mainSrc = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const occurrences = (mainSrc.match(/showToast\(t\('workshop\.adUnavailable'\)\)/g) || []).length;
  assert.equal(occurrences, 1, `Expected showToast(t('workshop.adUnavailable')) once (in SDK hook), found ${occurrences}`);
});

test('R2-4: Pressing P / Space / Enter or pointer during an ad never corrupts DRAFT, DILEMMA, or WORKSHOP mode', async () => {
  for (const startMode of ['DRAFT', 'DILEMMA', 'WORKSHOP']) {
    for (const outcome of ['adFinished', 'adError']) {
      let pendingCb = null;
      const mockWindow = {
        CrazyGames: {
          SDK: {
            init: async () => {},
            game: { settings: { muteAudio: false }, addSettingsChangeListener: () => {}, gameplayStart: () => {}, gameplayStop: () => {}, happytime: () => {} },
            user: { getUser: async () => null, addAuthListener: () => {} },
            data: { getItem: async () => null, setItem: async () => {} },
            ad: {
              hasAdblock: async () => false,
              requestAd: (_t, cb) => { pendingCb = cb; },
            },
            banner: { requestBanner: () => {}, clearAllBanners: () => {} },
          },
        },
      };

      const canvasListeners = {};
      const winListeners = {};
      const mockCanvas = {
        addEventListener: (ev, fn) => { canvasListeners[ev] = fn; },
        removeEventListener: (ev) => { delete canvasListeners[ev]; },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 750 }),
      };
      const prevWin = globalThis.window;
      globalThis.window = {
        addEventListener: (ev, fn) => { winListeners[ev] = fn; },
        removeEventListener: (ev) => { delete winListeners[ev]; },
      };

      try {
        const simState = { mode: startMode, pausedFrom: 'AIMING', adActive: false, wave: 3, runGold: 420 };
        let pauseCalls = 0;
        let fireCalls = 0;

        const sdk = createSdkBridge(mockWindow, {
          onAdStarted: () => { simState.adActive = true; },
          onAdFinished: () => { simState.adActive = false; },
        });
        await sdk.init();

        const ctrl = createInputController(mockCanvas, {
          getMode: () => simState.mode,
          isBlocked: () => simState.adActive,
          getAimStyle: () => 'direct',
          onGesture: () => {},
          onAimChange: () => {},
          onFire: () => { fireCalls++; },
          onFlipperPress: () => {},
          onTurboOrRecall: () => {},
          onPauseToggle: () => { pauseCalls++; },
          onPlaceClick: () => {},
        });

        const adPromise = sdk.requestRewarded();
        pendingCb.adStarted();
        assert.equal(simState.adActive, true);
        assert.equal(simState.mode, startMode);

        // Attempt P, Space, Enter, and pointerdown while ad is active
        winListeners.keydown({ code: 'KeyP', repeat: false, preventDefault: () => {} });
        winListeners.keydown({ code: 'Space', repeat: false, preventDefault: () => {} });
        winListeners.keydown({ code: 'Enter', repeat: false, preventDefault: () => {} });
        canvasListeners.pointerdown({ button: 0, pointerType: 'mouse', clientX: 300, clientY: 400 });

        assert.equal(pauseCalls, 0, `KeyP must be ignored during ad in ${startMode}`);
        assert.equal(fireCalls, 0, `Fire must be ignored during ad in ${startMode}`);
        assert.equal(simState.mode, startMode);

        pendingCb[outcome]();
        const res = await adPromise;
        assert.equal(res.rewarded, outcome === 'adFinished');
        assert.equal(simState.adActive, false);
        assert.equal(simState.mode, startMode, `Mode must remain ${startMode} after ${outcome}`);
        assert.equal(simState.wave, 3);
        assert.equal(simState.runGold, 420);

        ctrl.destroy();
      } finally {
        globalThis.window = prevWin;
      }
    }
  }

  const mainSrc = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(mainSrc, /onAdStarted:\s*\(\)\s*=>\s*\{[^}]*state\.adActive\s*=\s*true/, 'main.js onAdStarted must set state.adActive = true');
  assert.doesNotMatch(mainSrc, /onAdStarted:\s*\(\)\s*=>\s*\{[^}]*state\.mode\s*=\s*'PAUSED'/, 'main.js onAdStarted must not reuse PAUSED');
  assert.match(mainSrc, /function closeSettings\(\)\s*\{[^}]*classList\.contains\('hidden'\)\)\s*return;/, 'closeSettings must guard against closed Settings overlay');
});

test('Settings sanitization and merge preserve lang, muted, showDamageNumbers, fastAutoTurbo', () => {
  const bad = sanitizeMeta({
    settings: {
      lang: 'xx-INVALID',
      sfxVol: 2.5,
      musicVol: -1,
      muted: 1,
      preMuteSfxVol: 0.4,
      preMuteMusicVol: 0.3,
      showDamageNumbers: false,
      fastAutoTurbo: true,
      aimStyle: 'slingshot',
    },
  });
  assert.equal(bad.settings.lang, null);
  assert.equal(bad.settings.sfxVol, 1);
  assert.equal(bad.settings.musicVol, 0);
  assert.equal(bad.settings.muted, true);
  assert.equal(bad.settings.preMuteSfxVol, 0.4);
  assert.equal(bad.settings.preMuteMusicVol, 0.3);
  assert.equal(bad.settings.showDamageNumbers, false);
  assert.equal(bad.settings.fastAutoTurbo, true);
  assert.equal(bad.settings.aimStyle, 'slingshot');

  const def = sanitizeMeta({});
  assert.equal(def.settings.lang, null);
  assert.equal(def.settings.muted, false);
  assert.equal(def.settings.showDamageNumbers, true);
  assert.equal(def.settings.fastAutoTurbo, false);

  const merged = mergeMeta(
    { updatedAt: 1000, settings: { lang: 'de', muted: true, showDamageNumbers: false, fastAutoTurbo: true } },
    { updatedAt: 2000, settings: { lang: 'es', muted: false, showDamageNumbers: false, fastAutoTurbo: true } }
  );
  assert.equal(merged.settings.lang, 'es');
  assert.equal(merged.settings.muted, false);
  assert.equal(merged.settings.showDamageNumbers, false);
  assert.equal(merged.settings.fastAutoTurbo, true);
});

test('i18n completeness: all 9 locales (en first, no zh-CN) match EN keys, placeholders, and accurate copy', () => {
  assert.equal(SUPPORTED_LANGS.length, 9);
  assert.equal(SUPPORTED_LANGS[0], 'en');
  assert.equal(SUPPORTED_LANGS.includes('zh-CN'), false);
  assert.equal(normalizeLang('zh-CN'), null);
  assert.equal(normalizeLang('de-AT'), 'de');
  assert.equal(normalizeLang('xx-YY'), null);
  assert.equal(detectBrowserLang({ languages: ['fr-FR', 'en-US'] }), 'fr');
  assert.equal(detectBrowserLang({ languages: ['zh-CN', 'en-US'] }), 'en');
  assert.equal(detectBrowserLang({ languages: ['ja-JP'] }), 'en');

  function collectLeafPaths(obj, prefix = '') {
    const out = [];
    for (const [k, v] of Object.entries(obj)) {
      const p = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object') out.push(...collectLeafPaths(v, p));
      else out.push([p, String(v)]);
    }
    return out;
  }

  function getByPath(obj, pathStr) {
    return pathStr.split('.').reduce((acc, part) => (acc && typeof acc === 'object' ? acc[part] : undefined), obj);
  }

  const enLeaves = collectLeafPaths(EN);
  for (const lang of SUPPORTED_LANGS) {
    const dict = LOCALES[lang];
    assert.ok(dict, `Missing locale dictionary for ${lang}`);
    for (const [keyPath, enVal] of enLeaves) {
      const val = getByPath(dict, keyPath);
      assert.equal(typeof val, 'string', `[${lang}] Missing key ${keyPath}`);
      assert.ok(val.trim().length > 0, `[${lang}] Empty string at ${keyPath}`);
      const enPh = (enVal.match(/\{\w+\}/g) || []).sort();
      const valPh = (val.match(/\{\w+\}/g) || []).sort();
      assert.deepEqual(valPh, enPh, `[${lang}] Placeholder mismatch at ${keyPath}: expected ${enPh}, got ${valPh}`);
    }
    assert.doesNotMatch(dict.guide.cards.flipDesc, /×2\.5/, `[${lang}] flipDesc must not hardcode ×2.5`);
    assert.doesNotMatch(dict.guide.cards.feverDesc, /unlimited|infinit|bez limitu|sınırsız|безлимит/i, `[${lang}] feverDesc must not claim unlimited flips`);
  }
});

test('Draft fusion-partner badges localize cleanly in non-English locales without English leakage', () => {
  try {
    for (const lang of ['es', 'de', 'ru']) {
      setLang(lang);
      const simState = {
        wave: 2,
        rng: mulberry32(42),
        meta: createDefaultMeta(),
        volley: ['brass', 'buzzsaw', 'tesla'],
        contraptions: [],
      };
      const cards = generateDraftCards(simState);
      const partnerCards = cards.filter((c) => c.fusesWith);
      for (const c of partnerCards) {
        assert.equal(c.badge.includes('BUZZSAW ORB'), false, `[${lang}] leaked English Buzzsaw Orb in ${c.badge}`);
        assert.equal(c.badge.includes('TESLA SPHERE'), false, `[${lang}] leaked English Tesla Sphere in ${c.badge}`);
        assert.equal(c.badge.includes('FUSES WITH'), false, `[${lang}] leaked English FUSES WITH in ${c.badge}`);
      }
    }
  } finally {
    setLang('en');
  }
});
