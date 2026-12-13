// Pinball Heist — Main Entry, Fixed-Timestep Loop, Brass Cabinet HUD & State Machine

import {
  ARENA,
  CONTRAPTIONS,
  FUSIONS,
  ORBS,
  PHYSICS,
  SKINS,
  STREAK_REWARDS,
  WORKSHOP_UPGRADES,
  WORLDS,
  blueprintKey,
  overdriveMultiplier,
} from './config.js';
import {
  LANG_LABELS,
  SUPPORTED_LANGS,
  detectBrowserLang,
  getLang,
  setLang,
  t,
  tContraption,
  tFusion,
  tMutator,
  tOrb,
  tSkin,
  tStreakReward,
  tUpgrade,
  tWorld,
} from './i18n/index.js';
import { hashString, mulberry32 } from './rng.js';
import { stepOrbsPhysics } from './physics.js';
import {
  addFever,
  addGoldToRun,
  applyFlipperHitToOrb,
  fireInfernoSparkBurst,
  getEnemySpan,
  getOrbDefinition,
  moveEnemyToGrid,
  processOrbContraptionImpact,
  processOrbEnemyImpact,
  processStickDamageTick,
  spawnOrb,
  stepPlasmaTrails,
  tryActivateFlipper,
} from './combat.js';
import {
  advanceTurn,
  applyDraftCard,
  awardWaveClearBonus,
  createContraption,
  findAvailableFusion,
  findFusionPartners,
  generateDraftCards,
  getSweetSpotCells,
  getUnlockedPools,
  resolveEnemyContraptionOverlap,
  spawnWave,
  tileToXY,
  xyToTile,
} from './heist.js';
import {
  buildHeistReceiptText,
  buyUpgrade,
  canClaimStreak,
  checkSkinUnlocks,
  claimStreakReward,
  createDefaultMeta,
  getDailyMutator,
  getMaxFlipCharges,
  getStartingVolley,
  getUpgradeCost,
  unlockBlueprint,
} from './meta.js';
import { loadAndMergeSave, persistSave } from './save.js';
import { createSdkBridge } from './sdk.js';
import { createAtlas } from './atlas.js';
import { createVfxPool } from './vfx.js';
import { clearRenderTextCaches, createRenderer, drawPipCharacter } from './render.js';
import { createSoundEngine } from './sound.js';
import { createInputController } from './input.js';

const canvas = document.getElementById('game-canvas');
const isMobile = typeof window !== 'undefined' && (window.innerWidth < 740 || 'ontouchstart' in window);
const dpr = Math.min(2, window.devicePixelRatio || 1);
canvas.width = Math.round(ARENA.WIDTH * dpr);
canvas.height = Math.round(ARENA.HEIGHT * dpr);

const atlas = createAtlas();
const sound = createSoundEngine();
const vfx = createVfxPool(false);
const renderer = createRenderer(canvas, atlas);

const pipCanvas = document.getElementById('pip-porthole');
const pipCtx = pipCanvas ? pipCanvas.getContext('2d') : null;
const mPipCanvas = document.getElementById('m-pip-porthole');
const mPipCtx = mPipCanvas ? mPipCanvas.getContext('2d') : null;
const wsPipCanvas = document.getElementById('ws-pip-porthole');
const wsPipCtx = wsPipCanvas ? wsPipCanvas.getContext('2d') : null;
const guidePipCanvas = document.getElementById('guide-pip-porthole');
const guidePipCtx = guidePipCanvas ? guidePipCanvas.getContext('2d') : null;

/* DEBUG */
const telemetry = [];
function logEvent(type, data = {}) {
  telemetry.push({ t: Date.now(), type, ...data });
  if (telemetry.length > 1000) telemetry.shift();
}
/* /DEBUG */

const state = {
  uidCounter: 1,
  world: 1,
  wave: 1,
  overdriveDepth: 1,
  overdriveMult: 1,
  isDaily: false,
  mutators: new Set(),
  rng: mulberry32(1337),
  mode: 'AIMING',
  pausedFrom: 'AIMING',
  adActive: false,
  midRunWorkshopFrom: null,
  isMobile,
  meta: createDefaultMeta(),
  volley: ['brass', 'brass', 'brass'],
  launchQueue: [],
  launchTimer: 0,
  aimAngle: -Math.PI / 2 + 0.14,
  cannonRecoil: 0,
  orbs: [],
  enemies: [],
  contraptions: [],
  pendingContraption: null,
  pendingContraptions: [],
  freeMoveUsedThisWave: false,
  draggingCon: null,
  draggingConOrig: null,
  hoveredConUid: null,
  waveCleared: false,
  lootBanked: false,
  runGold: 0,
  safeDepth1Gold: 0,
  combo: 0,
  maxCombo: 0,
  overchargePeak: 1,
  fever: 0,
  feverTimer: 0,
  shotTime: 0,
  manualTurbo: false,
  hitstop: 0,
  slowMoTimer: 0,
  slowMoScale: 1,
  row8Threat: false,
  showAimPrompt: true,
  flipTutorialDone: false,
  flipTutorialActive: false,
  outcome: 'none',
  revivedThisRun: false,
  greedyUsedThisRun: false,
  rerollUsedThisRun: false,
  nextVolleyOvercharged: false,
  tumblersHitThisShot: new Set(),
  flipper: {
    activeTimer: 0,
    elapsed: 0,
    bufferTimer: 0,
    dryCd: 0,
    flipCd: 0,
    feverFlipsLeft: 0,
    charges: 2,
    maxCharges: 2,
  },
  vfx,
  sound,
  newlyDiscoveredFusion: null,
};

let sdk = null;
let hudDirty = true;
let hudStructureDirty = true;
let wsTab = 'cannon';
let selectedWorld = 1;
let toastTimer = null;
let pendingConfirmAction = null;
let guideReturnTo = null;

const ALLOWED_OVERLAY_ENTRY = new Set(['AIMING', 'IN_FLIGHT', 'PLACING']);
const OVERLAY_TRIGGER_BTNS = ['btn-workshop-quick', 'btn-codex-open', 'btn-guide-open', 'btn-pause', 'm-forge-btn', 'm-codex-btn', 'm-guide-btn', 'm-pause-btn'];

const el = (id) => document.getElementById(id);

let lastModeButtonsSynced = null;

function updateModeButtonStates() {
  if (lastModeButtonsSynced === state.mode) return;
  lastModeButtonsSynced = state.mode;
  const canOpenOverlay = !state.adActive && ALLOWED_OVERLAY_ENTRY.has(state.mode);
  for (const id of OVERLAY_TRIGGER_BTNS) {
    const b = el(id);
    if (b) b.disabled = !canOpenOverlay;
  }
  const hasOverlay = state.mode === 'DRAFT' || state.mode === 'DILEMMA' || state.mode === 'WORKSHOP' || state.mode === 'PAUSED';
  el('arena-stage')?.classList.toggle('overlay-open', hasOverlay);
}

// Strict 4:5 (0.80) uniform aspect ratio on #game-canvas across all viewports
function fitArenaCanvas() {
  const stage = el('arena-stage');
  if (!stage) return;
  const portrait = window.innerWidth < 740 || (window.innerWidth / Math.max(1, window.innerHeight)) <= 0.8;
  if (portrait !== state.isMobile) {
    state.isMobile = portrait;
    hudStructureDirty = true;
  }
  const rect = stage.getBoundingClientRect();
  const hasDeck = portrait && window.innerHeight >= 600;
  const availW = Math.max(180, rect.width - (portrait ? 8 : 12));
  const reservedH = portrait ? (hasDeck ? (window.innerHeight > 700 ? 180 : 144) : 58) : 12;
  const availH = Math.max(200, rect.height - reservedH);
  const w = Math.floor(Math.min(availW, availH * 0.8));
  const h = Math.floor(w / 0.8);
  if (fitArenaCanvas._lastW === w && fitArenaCanvas._lastH === h) return;
  fitArenaCanvas._lastW = w;
  fitArenaCanvas._lastH = h;
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
}

if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(fitArenaCanvas).observe(el('arena-stage'));
}
window.addEventListener('resize', fitArenaCanvas);
fitArenaCanvas();

function showToast(msg) {
  const t = el('toast-banner');
  if (!t) return;
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2400);
}

function makeSpriteThumb(spriteCanvas, size = 26) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  c.className = 'orb-sprite-icon';
  if (spriteCanvas) {
    c.getContext('2d').drawImage(spriteCanvas, 0, 0, size, size);
  }
  return c;
}

function initSdkAndBoot() {
  populateLangSelect();
  setLang(detectBrowserLang());
  applyLocaleToDom();

  sdk = createSdkBridge(window, {
    onMuteChange: (muted) => sound.setPlatformMuted(muted),
    onUserChange: () => updateUserBadge(),
    onAdUnavailable: () => showToast(t('workshop.adUnavailable')),
    onAdStarted: () => {
      sound.setAdMuted(true);
      state.adActive = true;
      updateModeButtonStates();
      el('ad-blocker')?.classList.remove('hidden');
    },
    onAdFinished: () => {
      sound.setAdMuted(false);
      state.adActive = false;
      updateModeButtonStates();
      el('ad-blocker')?.classList.add('hidden');
    },
  });

  startHeist(1, false, 1);

  sdk.init().then(async () => {
    sound.setPlatformMuted(sdk.isMuted());
    state.meta = await loadAndMergeSave(sdk);
    setLang(state.meta.settings.lang || detectBrowserLang());
    applySettingsToEngine();
    applyLocaleToDom();
    state.volley = getStartingVolley(state.meta);
    state.flipper.maxCharges = getMaxFlipCharges(state.meta);
    state.flipper.charges = state.flipper.maxCharges;
    hudDirty = true;
    hudStructureDirty = true;
    updateUserBadge();
    sdk.gameplayStart();
  });
}

function populateLangSelect() {
  const sel = el('set-lang');
  if (!sel || sel.options.length > 0) return;
  for (const code of SUPPORTED_LANGS) {
    const opt = document.createElement('option');
    opt.value = code;
    opt.textContent = LANG_LABELS[code] || code;
    sel.appendChild(opt);
  }
}

function syncMuteButtons() {
  const s = state.meta.settings;
  const isMuted = !!s.muted || (s.sfxVol <= 0 && s.musicVol <= 0);
  const label = isMuted ? t('hud.muteShort') : t('hud.sfxShort');
  if (el('btn-mute-quick')) el('btn-mute-quick').textContent = label;
  if (el('m-sfx-btn')) el('m-sfx-btn').textContent = label;
}

function applySettingsToEngine() {
  const s = state.meta.settings;
  const effectiveSfx = s.muted ? 0 : s.sfxVol;
  const effectiveMusic = s.muted ? 0 : s.musicVol;
  sound.setVolumes(effectiveSfx, effectiveMusic);
  vfx.setReducedMotion(s.reducedMotion);
  vfx.setShowDamageNumbers(s.showDamageNumbers !== false);

  if (el('set-sfx')) el('set-sfx').value = String(effectiveSfx);
  if (el('set-music')) el('set-music').value = String(effectiveMusic);
  if (el('set-sfx-val')) el('set-sfx-val').textContent = `${Math.round(effectiveSfx * 100)}%`;
  if (el('set-music-val')) el('set-music-val').textContent = `${Math.round(effectiveMusic * 100)}%`;
  if (el('set-reduced')) el('set-reduced').checked = !!s.reducedMotion;
  if (el('set-damage-nums')) el('set-damage-nums').checked = s.showDamageNumbers !== false;
  if (el('set-fast-turbo')) el('set-fast-turbo').checked = !!s.fastAutoTurbo;
  if (el('set-colorblind')) el('set-colorblind').checked = !!s.colorblind;
  el('set-aim-direct')?.classList.toggle('active', s.aimStyle !== 'slingshot');
  el('set-aim-slingshot')?.classList.toggle('active', s.aimStyle === 'slingshot');
  if (el('set-lang')) el('set-lang').value = getLang();
  if (el('settings-save-status')) {
    el('settings-save-status').textContent = (sdk && sdk.hasCloudData()) ? t('settings.saveCloud') : t('settings.saveLocal');
  }

  syncMuteButtons();
}

function applyLocaleToDom() {
  if (typeof document !== 'undefined') {
    document.title = t('gameTitle');
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      const key = node.getAttribute('data-i18n');
      if (key) node.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-title]').forEach((node) => {
      const key = node.getAttribute('data-i18n-title');
      if (key) node.setAttribute('title', t(key));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((node) => {
      const key = node.getAttribute('data-i18n-aria');
      if (key) node.setAttribute('aria-label', t(key));
    });
  }
  if (el('settings-save-status')) {
    el('settings-save-status').textContent = (sdk && sdk.hasCloudData()) ? t('settings.saveCloud') : t('settings.saveLocal');
  }

  syncMuteButtons();
  clearRenderTextCaches();
  lastHudGold = '';
  lastHudCombo = '';
  lastHudFever = '';
  lastHudQuip = '';
  lastHudTurbo = '';
  lastHudFlips = '';
  hudDirty = true;
  hudStructureDirty = true;

  if (!el('overlay-guide')?.classList.contains('hidden')) renderGuideContent();
  if (state.mode === 'WORKSHOP') renderWorkshop();
}

function startHeist(worldId, isDaily = false, depth = 1, keepBoard = false) {
  state.world = worldId;
  state.isDaily = isDaily;
  state.overdriveDepth = depth;
  state.overdriveMult = overdriveMultiplier(depth);
  state.mutators.clear();
  state.midRunWorkshopFrom = null;

  if (isDaily) {
    const daily = getDailyMutator();
    state.rng = mulberry32(daily.seed);
    state.mutators.add(daily.mutator.id);
  } else {
    state.rng = mulberry32(hashString(`pbh-${worldId}-${depth}-${Date.now()}`));
  }

  if (!keepBoard) {
    state.volley = getStartingVolley(state.meta);
    state.contraptions = [];
    state.runGold = 0;
    state.safeDepth1Gold = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.overchargePeak = 1;
    state.fever = 0;
    state.feverTimer = 0;
    state.revivedThisRun = false;
    state.greedyUsedThisRun = false;
    state.rerollUsedThisRun = false;
    state.nextVolleyOvercharged = false;

    if (state.mutators.has('fusion_frenzy')) {
      state.volley.push('buzzsaw', 'ember', 'tesla', 'frost');
    }
    if (state.mutators.has('golden_rush')) {
      state.volley.push('midas');
    }
    if (state.mutators.has('prism_madness')) {
      state.contraptions.push(createContraption('prism', 2, 4, ++state.uidCounter));
      state.contraptions.push(createContraption('prism', 5, 4, ++state.uidCounter));
      state.contraptions.push(createContraption('prism', 3, 5, ++state.uidCounter));
    } else {
      state.contraptions.push(createContraption('prism', 3, 4, ++state.uidCounter));
      if (state.meta.airdropReady) {
        state.contraptions.push(createContraption('prism', 4, 5, ++state.uidCounter, 2));
        state.meta.airdropReady = false;
      }
    }
  }

  state.orbs = [];
  state.launchQueue = [];
  state.pendingContraption = null;
  state.pendingContraptions = [];
  state.draggingCon = null;
  state.draggingConOrig = null;
  state.waveCleared = false;
  state.lootBanked = false;
  state.tumblersHitThisShot = new Set();
  state.flipper.maxCharges = state.mutators.has('pinball_wizard') ? 99 : getMaxFlipCharges(state.meta);
  state.flipper.charges = state.flipper.maxCharges;
  state.flipper.flipCd = 0;
  state.flipper.feverFlipsLeft = 0;
  state.outcome = 'none';
  state.mode = 'AIMING';
  state.showAimPrompt = worldId === 1 && depth === 1 && !isDaily;
  state.freeMoveUsedThisWave = false;
  state.row8Threat = false;

  spawnWave(state, 1);
  hideAllOverlays();
  updateModeButtonStates();
  hudDirty = true;
  hudStructureDirty = true;
  if (sdk) sdk.gameplayStart();
  /* DEBUG */
  logEvent('session_start', { world: worldId, isDaily, depth });
  /* /DEBUG */
}

function hideAllOverlays() {
  ['overlay-draft', 'overlay-dilemma', 'overlay-workshop', 'overlay-settings', 'overlay-guide', 'overlay-receipt', 'overlay-confirm'].forEach((id) => {
    el(id)?.classList.add('hidden');
  });
  pendingConfirmAction = null;
  guideReturnTo = null;
  /* FULL */
  el('banner-desktop')?.classList.add('hidden');
  el('banner-mobile')?.classList.add('hidden');
  /* /FULL */
}

function fireVolley(angle) {
  if (state.mode !== 'AIMING') return;
  state.aimAngle = angle;
  state.showAimPrompt = false;
  state.mode = 'IN_FLIGHT';
  state.launchQueue = [...state.volley];
  state.launchTimer = 0;
  state.shotTime = 0;
  state.manualTurbo = false;
  state.combo = 0;
  state.tumblersHitThisShot = new Set();
  state.flipper.charges = state.mutators.has('pinball_wizard') ? 99 : getMaxFlipCharges(state.meta);
  state.flipper.flipCd = 0;
  updateModeButtonStates();
  hudDirty = true;
  /* DEBUG */
  logEvent('shot_fired', { wave: state.wave, volleySize: state.volley.length });
  /* /DEBUG */
}

function triggerFlipperPress() {
  if (state.mode !== 'IN_FLIGHT') return;
  if (state.flipTutorialActive) {
    state.flipTutorialActive = false;
    state.slowMoTimer = 0;
    state.slowMoScale = 1;
  }

  const res = tryActivateFlipper(state);
  if (res === 'dry') {
    sound.playFlipper(false, true);
  } else if (res === 'active') {
    hudDirty = true;
  }
}

function triggerTurboOrRecall() {
  if (state.mode !== 'IN_FLIGHT') return;
  if (state.shotTime >= PHYSICS.RECALL_UNLOCK_TIME) {
    for (const orb of state.orbs) orb.recalling = true;
    state.launchQueue = [];
  } else {
    state.manualTurbo = !state.manualTurbo;
  }
  hudDirty = true;
}

const input = createInputController(canvas, {
  getMode: () => state.mode,
  isBlocked: () => state.adActive,
  getAimStyle: () => state.meta.settings.aimStyle,
  onGesture: () => sound.unlock(),
  onAimChange: (ang) => { state.aimAngle = ang; },
  onFire: (ang) => fireVolley(ang),
  onFlipperPress: () => triggerFlipperPress(),
  onTurboOrRecall: () => triggerTurboOrRecall(),
  onPauseToggle: () => {
    if (state.adActive) return;
    if (ALLOWED_OVERLAY_ENTRY.has(state.mode)) openSettings();
    else if (state.mode === 'PAUSED') {
      if (!el('overlay-guide')?.classList.contains('hidden')) closeGuide();
      else closeSettings();
    }
  },
  onPlaceClick: (x, y) => handlePlaceClick(x, y),
  tryStartDragContraption: (x, y) => {
    if (state.mode !== 'AIMING' || state.freeMoveUsedThisWave) return false;
    const hit = state.contraptions.find((c) => !c.retracted && Math.hypot(c.x - x, c.y - y) < 30);
    if (hit) {
      state.draggingCon = hit;
      state.draggingConOrig = { col: hit.col, row: hit.row, x: hit.x, y: hit.y };
      return true;
    }
    return false;
  },
  isDraggingContraption: () => !!state.draggingCon,
  onDragContraptionMove: (x, y) => {
    if (!state.draggingCon) return;
    const { col, row } = xyToTile(x, y);
    if (row >= ARENA.BUILD_ROW_MIN && row <= ARENA.BUILD_ROW_MAX) {
      const occ = state.contraptions.some((c) => c !== state.draggingCon && c.col === col && c.row === row);
      if (!occ) {
        state.draggingCon.col = col;
        state.draggingCon.row = row;
        const p = tileToXY(col, row);
        state.draggingCon.x = p.x;
        state.draggingCon.y = p.y;
      }
    }
  },
  onDragContraptionEnd: () => {
    if (state.draggingCon) {
      state.draggingCon = null;
      state.draggingConOrig = null;
      state.freeMoveUsedThisWave = true;
      sound.playUiClick();
      hudDirty = true;
      hudStructureDirty = true;
    }
  },
  onDragContraptionCancel: () => {
    if (state.draggingCon) {
      if (state.draggingConOrig) {
        state.draggingCon.col = state.draggingConOrig.col;
        state.draggingCon.row = state.draggingConOrig.row;
        state.draggingCon.x = state.draggingConOrig.x;
        state.draggingCon.y = state.draggingConOrig.y;
      }
      state.draggingCon = null;
      state.draggingConOrig = null;
      hudDirty = true;
    }
  },
});

function handlePlaceClick(x, y) {
  if (state.mode !== 'PLACING' || !state.pendingContraption) return;
  const spots = getSweetSpotCells(state);
  let target = null;
  for (const s of spots) {
    const pt = tileToXY(s.col, s.row);
    if (Math.hypot(x - pt.x, y - pt.y) <= 38) {
      target = s;
      break;
    }
  }
  if (!target) {
    const tile = xyToTile(x, y);
    if (tile.row >= ARENA.BUILD_ROW_MIN && tile.row <= ARENA.BUILD_ROW_MAX) {
      const occ = state.contraptions.some((c) => c.col === tile.col && c.row === tile.row);
      if (!occ) target = tile;
    }
  }
  if (target) {
    state.contraptions.push(createContraption(state.pendingContraption, target.col, target.row, ++state.uidCounter));
    const pt = tileToXY(target.col, target.row);
    vfx.spawnRing(pt.x, pt.y, '#2ED573', 48);
    sound.playContraption(state.pendingContraption, 4);
    if (Array.isArray(state.pendingContraptions) && state.pendingContraptions.length > 0) {
      state.pendingContraptions.shift();
    }
    state.pendingContraption = (state.pendingContraptions && state.pendingContraptions[0]) || null;
    if (state.pendingContraption) {
      state.mode = 'PLACING';
      updateModeButtonStates();
      hudDirty = true;
      hudStructureDirty = true;
    } else {
      startNextWave();
    }
  }
}

function startNextWave() {
  state.wave++;
  state.freeMoveUsedThisWave = false;
  spawnWave(state, state.wave);
  state.mode = 'AIMING';
  updateModeButtonStates();
  hudDirty = true;
  hudStructureDirty = true;
  if (sdk) sdk.gameplayStart();
}

function renderDraftCards(cards) {
  const grid = el('draft-cards');
  grid.innerHTML = '';

  cards.forEach((card) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `draft-card ${card.kind === 'fusion' ? 'fusion-card' : ''}`;

    const iconWrap = document.createElement('div');
    iconWrap.className = 'draft-icon-wrap';
    const sprite = card.kind === 'contraption'
      ? atlas.contraptions[card.id]
      : (atlas.orbs[card.id] || atlas.orbs.brass);
    iconWrap.appendChild(makeSpriteThumb(sprite, 44));

    const badge = document.createElement('span');
    badge.className = 'card-badge';
    badge.textContent = card.badge;

    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = card.title;

    const desc = document.createElement('span');
    desc.className = 'card-desc';
    desc.textContent = card.desc;

    btn.append(iconWrap, badge, title, desc);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playUiClick();
      applyDraftCard(state, card);
      handlePostDraft();
    });
    grid.appendChild(btn);
  });
}

function openDraft() {
  state.mode = 'DRAFT';
  updateModeButtonStates();
  if (sdk) sdk.gameplayStop();
  const cards = generateDraftCards(state);
  renderDraftCards(cards);

  /* FULL */
  const greedyBtn = el('btn-greedy-draft');
  if (greedyBtn) {
    if (sdk && sdk.adsEnabled() && !state.greedyUsedThisRun && cards.some((c) => c.isRare)) {
      greedyBtn.classList.remove('hidden');
      greedyBtn.onclick = async () => {
        const res = await sdk.requestRewarded();
        if (res.rewarded) {
          state.greedyUsedThisRun = true;
          cards.forEach((c) => applyDraftCard(state, c));
          handlePostDraft();
        }
      };
    } else {
      greedyBtn.classList.add('hidden');
    }
  }

  // R5: Black Market Reroll
  const rerollBtn = el('btn-reroll-draft');
  if (rerollBtn) {
    if (sdk && sdk.adsEnabled() && !state.rerollUsedThisRun) {
      rerollBtn.classList.remove('hidden');
      rerollBtn.onclick = async () => {
        const res = await sdk.requestRewarded();
        if (res.rewarded) {
          state.rerollUsedThisRun = true;
          rerollBtn.classList.add('hidden');
          const nextCards = generateDraftCards(state);
          renderDraftCards(nextCards);
        }
      };
    } else {
      rerollBtn.classList.add('hidden');
    }
  }
  /* /FULL */

  el('overlay-draft').classList.remove('hidden');
}

function handlePostDraft() {
  el('overlay-draft').classList.add('hidden');
  if (state.newlyDiscoveredFusion) {
    const fName = tFusion(state.newlyDiscoveredFusion.id, 'name', state.newlyDiscoveredFusion.name).toUpperCase();
    vfx.spawnCallout(300, 260, t('callouts.fusionForged', { name: fName }), '#FFE066');
    state.newlyDiscoveredFusion = null;
    if (sdk) sdk.happytime();
    persistSave(sdk, state.meta);
  }
  if (state.pendingContraption) {
    state.mode = 'PLACING';
    updateModeButtonStates();
    hudDirty = true;
  } else {
    startNextWave();
  }
}

function recordVaultClearProgress() {
  if (!Array.isArray(state.meta.clearedVaults)) state.meta.clearedVaults = [];
  if (!state.meta.clearedVaults.includes(state.world)) {
    state.meta.clearedVaults.push(state.world);
    state.meta.clearedVaults.sort((a, b) => a - b);
  }
  state.meta.highestVaultUnlocked = Math.min(3, Math.max(state.meta.highestVaultUnlocked, state.world + 1));
  state.meta.maxOverdriveDepth = Math.max(state.meta.maxOverdriveDepth, state.overdriveDepth);
  checkSkinUnlocks(state.meta);
}

function openDilemma(outcome) {
  state.outcome = outcome;
  state.mode = 'DILEMMA';
  updateModeButtonStates();
  if (sdk) sdk.gameplayStop();

  const isBoss = outcome === 'boss_clear';
  const isVault3Finale = isBoss && state.world === 3 && !state.isDaily;
  const hadWelder = state.meta.unlockedSkins.includes('welder_pip');
  if (isBoss) {
    recordVaultClearProgress();
    persistSave(sdk, state.meta);
  }
  const unlockedWelderNow = !hadWelder && state.meta.unlockedSkins.includes('welder_pip');

  const cardEl = el('dilemma-card');
  const finaleBanner = el('dilemma-finale-banner');
  cardEl?.classList.toggle('finale-shell', isVault3Finale);
  if (isVault3Finale) {
    el('dilemma-title').textContent = t('dilemma.finaleTitle');
    if (finaleBanner) {
      const headline = unlockedWelderNow
        ? t('dilemma.finaleSkinUnlocked')
        : t('dilemma.finaleMastered');
      finaleBanner.textContent = t('dilemma.finaleStats', {
        headline,
        peak: state.overchargePeak,
        combo: state.maxCombo,
        codex: state.meta.codexFusions.length,
      });
      finaleBanner.classList.remove('hidden');
    }
    vfx.spawnBurst(300, 240, '#FFE066', 32);
    vfx.spawnCoins(300, 260, 24);
  } else {
    el('dilemma-title').textContent = isBoss ? t('dilemma.bossTitle') : t('dilemma.breachTitle');
    finaleBanner?.classList.add('hidden');
  }

  const displayGold = isBoss ? state.runGold : state.safeDepth1Gold;
  el('dilemma-haul').textContent = `${displayGold.toLocaleString()} G`;
  el('dilemma-note').textContent = isBoss
    ? t('dilemma.safeNote')
    : (state.overdriveDepth > 1 ? t('dilemma.overdriveLostNote') : t('dilemma.safeNote'));

  const ddBtn = el('btn-double-down');
  const retryBtn = el('btn-retry-heist');
  if (isBoss) {
    const nextD = state.overdriveDepth + 1;
    ddBtn.textContent = t('dilemma.doubleDownBtn', { d: nextD, m: overdriveMultiplier(nextD) });
    ddBtn.classList.remove('hidden');
    retryBtn.classList.add('hidden');
  } else {
    ddBtn.classList.add('hidden');
    retryBtn.classList.remove('hidden');
  }

  /* FULL */
  const shieldBtn = el('btn-shield-ad');
  const doubleBtn = el('btn-double-haul-ad');
  if (shieldBtn) {
    if (!isBoss && !state.revivedThisRun && sdk && sdk.adsEnabled()) shieldBtn.classList.remove('hidden');
    else shieldBtn.classList.add('hidden');
  }
  if (doubleBtn) {
    if ((isBoss || displayGold >= 300) && sdk && sdk.adsEnabled()) {
      doubleBtn.textContent = t('dilemma.doubleHaulAd', { g: displayGold.toLocaleString() });
      doubleBtn.classList.remove('hidden');
    } else {
      doubleBtn.classList.add('hidden');
    }
  }
  /* /FULL */

  el('overlay-dilemma').classList.remove('hidden');
}

function bankRunGoldAndUnlock() {
  if (state.lootBanked) return;
  state.lootBanked = true;
  const banked = state.outcome === 'boss_clear' ? state.runGold : state.safeDepth1Gold;
  state.meta.gold += banked;
  if (state.outcome === 'boss_clear') {
    recordVaultClearProgress();
  }
  if (state.isDaily && banked > 0) {
    const { dateKey } = getDailyMutator();
    state.meta.dailyBest[dateKey] = Math.max(state.meta.dailyBest[dateKey] || 0, banked);
  }
  state.meta.airdropRunsSince = (state.meta.airdropRunsSince || 0) + 1;
  checkSkinUnlocks(state.meta);
  persistSave(sdk, state.meta);
}

function openWorkshop(fromMidRun = false) {
  if (fromMidRun) {
    const src = state.mode === 'PAUSED' ? state.pausedFrom : state.mode;
    if (!ALLOWED_OVERLAY_ENTRY.has(src)) return;
    state.midRunWorkshopFrom = src;
    selectedWorld = state.world;
  } else {
    state.midRunWorkshopFrom = null;
  }
  state.mode = 'WORKSHOP';
  updateModeButtonStates();
  if (sdk) sdk.gameplayStop();
  hideAllOverlays();
  el('btn-ws-resume')?.classList.toggle('hidden', !fromMidRun);
  el('overlay-workshop').classList.remove('hidden');
  renderWorkshop();

  /* FULL */
  if (sdk && sdk.adsEnabled()) {
    if (window.innerWidth >= 740 && (window.innerWidth / Math.max(1, window.innerHeight)) > 0.8) {
      el('banner-desktop')?.classList.remove('hidden');
      sdk.requestBanner('banner-desktop', 300, 250);
    } else {
      el('banner-mobile')?.classList.remove('hidden');
      sdk.requestBanner('banner-mobile', 320, 50);
    }
    const airBtn = el('btn-airdrop-ad');
    if (airBtn) {
      if (!state.meta.airdropReady && state.meta.airdropRunsSince >= 1) airBtn.classList.remove('hidden');
      else airBtn.classList.add('hidden');
    }
  }
  /* /FULL */
}

function updateUserBadge() {
  const u = sdk ? sdk.getUser() : null;
  const badge = el('ws-user-badge');
  const avatar = el('ws-user-avatar');
  const syncBtn = el('btn-sync-cloud');
  if (badge) {
    if (u && u.username) {
      badge.textContent = u.username;
      badge.classList.remove('hidden');
      syncBtn?.classList.add('hidden');
      if (avatar && u.profilePictureUrl) {
        avatar.src = u.profilePictureUrl;
        avatar.classList.remove('hidden');
      }
    } else {
      badge.classList.add('hidden');
      avatar?.classList.add('hidden');
      if (sdk && !sdk.isOffline()) syncBtn?.classList.remove('hidden');
      else syncBtn?.classList.add('hidden');
    }
  }
  if (el('settings-save-status')) {
    el('settings-save-status').textContent = (sdk && sdk.hasCloudData()) ? t('settings.saveCloud') : t('settings.saveLocal');
  }
}

function getIngredientDisplayName(id) {
  if (ORBS[id]) return tOrb(id, 'name', ORBS[id].name);
  if (CONTRAPTIONS[id]) return tContraption(id, 'name', CONTRAPTIONS[id].name);
  return id;
}

function renderWorkshop() {
  el('ws-gold').textContent = `${state.meta.gold.toLocaleString()} G`;
  const isResumingSameRun = !!state.midRunWorkshopFrom && selectedWorld === state.world && !state.isDaily;
  el('btn-launch-heist').textContent = isResumingSameRun
    ? t('workshop.resumeRunBtn')
    : t('workshop.launchBtn', { w: selectedWorld });
  const dailyInfo = getDailyMutator();
  const todayBest = (state.meta.dailyBest && state.meta.dailyBest[dailyInfo.dateKey]) || 0;
  const dailyBar = el('ws-daily-bar');
  if (dailyBar) {
    const mutName = tMutator(dailyInfo.mutator.id, 'name', dailyInfo.mutator.name);
    const mutDesc = tMutator(dailyInfo.mutator.id, 'desc', dailyInfo.mutator.desc);
    dailyBar.innerHTML = `
      <div class="ws-daily-info">
        <div class="ws-daily-title">${t('workshop.dailyPrefix', { name: mutName })}</div>
        <div class="ws-daily-desc">${mutDesc}</div>
      </div>
      <div class="ws-daily-best">${t('workshop.bestPrefix', { val: todayBest > 0 ? `${todayBest.toLocaleString()} G` : '—' })}</div>
    `;
  }
  updateUserBadge();

  document.querySelectorAll('.ws-tab').forEach((tEl) => {
    tEl.classList.toggle('active', tEl.dataset.tab === wsTab);
  });

  const body = el('ws-body');
  body.innerHTML = '';

  if (wsTab === 'cannon') {
    for (const up of WORKSHOP_UPGRADES) {
      const lv = state.meta.upgrades[up.id] || 0;
      const cost = getUpgradeCost(up.id, lv);
      const isMax = !Number.isFinite(cost);
      const row = document.createElement('div');
      row.className = 'ws-row';
      const left = document.createElement('div');
      left.className = 'ws-row-left';
      left.appendChild(makeSpriteThumb(atlas.uiIcons[up.id], 32));
      const info = document.createElement('div');
      const upName = tUpgrade(up.id, 'name', up.name);
      const upDesc = tUpgrade(up.id, 'desc', up.desc);
      info.innerHTML = `<div class="ws-row-title">${upName} ${t('workshop.levelFraction', { lv, max: up.maxLv })}</div><div class="ws-row-sub">${upDesc}</div>`;
      left.appendChild(info);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `brass-btn ${state.meta.gold >= cost ? 'primary-btn' : 'secondary-btn'}`;
      btn.disabled = isMax;
      btn.textContent = isMax ? t('workshop.maxed') : `${cost.toLocaleString()} G`;
      btn.onclick = () => {
        if (buyUpgrade(state.meta, up.id)) {
          sound.playUiClick();
          persistSave(sdk, state.meta);
          renderWorkshop();
        }
      };
      row.append(left, btn);
      body.appendChild(row);
    }

    const nextDay = (state.meta.streakDay % 7) + 1;
    const reward = STREAK_REWARDS[nextDay - 1];
    const canClaim = canClaimStreak(state.meta);
    const sRow = document.createElement('div');
    sRow.className = 'ws-row';
    const sLeft = document.createElement('div');
    sLeft.className = 'ws-row-left';
    sLeft.appendChild(makeSpriteThumb(atlas.uiIcons.streak, 32));
    const sInfo = document.createElement('div');
    const rewardLabel = tStreakReward(nextDay, reward.label);
    sInfo.innerHTML = `<div class="ws-row-title">${t('workshop.streakDay', { title: t('workshop.streakTitle'), d: nextDay })}</div><div class="ws-row-sub">${t('workshop.streakReward', { label: rewardLabel })}</div>`;
    sLeft.appendChild(sInfo);
    const sBtn = document.createElement('button');
    sBtn.type = 'button';
    sBtn.className = `brass-btn ${canClaim ? 'gold-btn' : 'secondary-btn'}`;
    sBtn.disabled = !canClaim;
    sBtn.textContent = canClaim ? t('workshop.streakClaim') : t('workshop.streakClaimed');
    sBtn.onclick = () => {
      if (claimStreakReward(state.meta)) {
        sound.playFeverStart();
        persistSave(sdk, state.meta);
        renderWorkshop();
      }
    };
    sRow.append(sLeft, sBtn);
    body.appendChild(sRow);
  } else if (wsTab === 'blueprints') {
    const items = [
      ...Object.values(CONTRAPTIONS).filter((c) => c.cost > 0).map((c) => ({ kind: 'con', ...c })),
      ...Object.values(ORBS).filter((o) => o.cost > 0).map((o) => ({ kind: 'orb', ...o })),
    ];
    for (const item of items) {
      const key = blueprintKey(item.kind, item.id);
      const unlocked = state.meta.unlockedBlueprints.includes(key);
      const vaultOk = state.meta.highestVaultUnlocked >= item.unlockTier;
      const row = document.createElement('div');
      row.className = 'ws-row';
      const left = document.createElement('div');
      left.className = 'ws-row-left';
      const sprite = item.kind === 'con' ? atlas.contraptions[item.id] : atlas.orbs[item.id];
      left.appendChild(makeSpriteThumb(sprite, 32));
      const textDiv = document.createElement('div');
      const iName = item.kind === 'con' ? tContraption(item.id, 'name', item.name) : tOrb(item.id, 'name', item.name);
      const iDesc = item.kind === 'con' ? tContraption(item.id, 'desc', item.desc) : tOrb(item.id, 'desc', item.desc);
      textDiv.innerHTML = `<div class="ws-row-title">${iName}</div><div class="ws-row-sub">${iDesc}</div>`;
      left.appendChild(textDiv);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `brass-btn ${unlocked ? 'secondary-btn' : (vaultOk && state.meta.gold >= item.cost ? 'gold-btn' : 'secondary-btn')}`;
      btn.disabled = unlocked || !vaultOk;
      btn.textContent = unlocked
        ? t('workshop.owned')
        : (!vaultOk ? t('workshop.lockedVault', { w: item.unlockTier }) : `${item.cost.toLocaleString()} G`);
      btn.onclick = () => {
        if (unlockBlueprint(state.meta, item.kind, item.id)) {
          sound.playUiClick();
          persistSave(sdk, state.meta);
          renderWorkshop();
        }
      };
      row.append(left, btn);
      body.appendChild(row);
    }
  } else if (wsTab === 'vaults') {
    for (const w of [1, 2, 3]) {
      const wDef = WORLDS[w];
      const unlocked = state.meta.highestVaultUnlocked >= w;
      const row = document.createElement('div');
      row.className = 'ws-row';
      const left = document.createElement('div');
      left.className = 'ws-row-left';
      left.appendChild(makeSpriteThumb(atlas.uiIcons[`vault${w}`], 32));
      const info = document.createElement('div');
      const wName = tWorld(w, 'name', wDef.name);
      const wTwist = tWorld(w, 'twistDesc', wDef.twistDesc);
      const wBoss = tWorld(w, 'bossName', wDef.bossName);
      info.innerHTML = `<div class="ws-row-title">${t('workshop.vaultLabel', { w, name: wName })}</div><div class="ws-row-sub">${wTwist} ${t('workshop.bossLabel', { name: wBoss })}</div>`;
      left.appendChild(info);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `brass-btn ${selectedWorld === w ? 'primary-btn' : 'secondary-btn'}`;
      btn.disabled = !unlocked;
      btn.textContent = unlocked
        ? (selectedWorld === w ? t('workshop.selected') : t('workshop.select'))
        : t('workshop.clearVaultShort', { w: w - 1 });
      btn.onclick = () => {
        if (unlocked) {
          selectedWorld = w;
          sound.playUiClick();
          renderWorkshop();
        }
      };
      row.append(left, btn);
      body.appendChild(row);
    }

    for (const sk of SKINS) {
      const unlocked = state.meta.unlockedSkins.includes(sk.id);
      const eq = state.meta.equippedSkin === sk.id;
      const row = document.createElement('div');
      row.className = 'ws-row';
      const left = document.createElement('div');
      left.className = 'ws-row-left';
      left.appendChild(makeSpriteThumb(atlas.uiIcons.skin, 32));
      const info = document.createElement('div');
      const skName = tSkin(sk.id, 'name', sk.name);
      const skUnlock = tSkin(sk.id, 'unlock', sk.unlock);
      info.innerHTML = `<div class="ws-row-title">${t('workshop.skinPrefix', { name: skName })}</div><div class="ws-row-sub">${skUnlock}</div>`;
      left.appendChild(info);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `brass-btn ${eq ? 'primary-btn' : 'secondary-btn'}`;
      btn.disabled = !unlocked;
      btn.textContent = eq ? t('workshop.equipped') : (unlocked ? t('workshop.equipBtn') : t('workshop.locked'));
      btn.onclick = () => {
        if (unlocked) {
          state.meta.equippedSkin = sk.id;
          persistSave(sdk, state.meta);
          renderWorkshop();
        }
      };
      row.append(left, btn);
      body.appendChild(row);
    }
  } else if (wsTab === 'codex') {
    const fusionList = Object.values(FUSIONS);
    fusionList.forEach((f, idx) => {
      const found = state.meta.codexFusions.includes(f.id);
      const row = document.createElement('div');
      row.className = 'ws-row';
      const left = document.createElement('div');
      left.className = 'ws-row-left';
      const thumb = makeSpriteThumb(found ? atlas.orbs[f.id] : atlas.uiIcons.codex_locked, 32);
      left.appendChild(thumb);

      const textDiv = document.createElement('div');
      const rA = getIngredientDisplayName(f.recipe[0]);
      const rB = getIngredientDisplayName(f.recipe[1]);
      const fName = tFusion(f.id, 'name', f.name);
      const fDesc = tFusion(f.id, 'desc', f.desc);
      textDiv.innerHTML = `
        <div class="ws-row-title">${found ? fName : t('workshop.undiscovered', { n: idx + 1 })}</div>
        <div class="ws-row-sub">${found ? fDesc : `${rA} + ${rB}`}</div>
      `;
      left.appendChild(textDiv);

      const chip = document.createElement('span');
      chip.className = 'badge-chip';
      chip.textContent = found ? t('workshop.found') : t('workshop.locked');
      row.append(left, chip);
      body.appendChild(row);
    });
  }

  requestAnimationFrame(() => {
    const hint = el('ws-scroll-hint');
    if (hint) {
      hint.classList.toggle('hidden', body.scrollHeight <= body.clientHeight + 8);
    }
  });
}

function openSettings() {
  if (state.adActive || !ALLOWED_OVERLAY_ENTRY.has(state.mode)) return;
  state.pausedFrom = state.mode;
  state.mode = 'PAUSED';
  updateModeButtonStates();
  if (sdk) sdk.gameplayStop();
  applySettingsToEngine();
  if (el('settings-save-status')) {
    el('settings-save-status').textContent = (sdk && sdk.hasCloudData()) ? t('settings.saveCloud') : t('settings.saveLocal');
  }
  el('overlay-settings').classList.remove('hidden');
}

function closeSettings() {
  const settingsEl = el('overlay-settings');
  if (!settingsEl || settingsEl.classList.contains('hidden')) return;
  settingsEl.classList.add('hidden');
  el('overlay-confirm')?.classList.add('hidden');
  pendingConfirmAction = null;
  state.mode = ALLOWED_OVERLAY_ENTRY.has(state.pausedFrom) ? state.pausedFrom : 'AIMING';
  updateModeButtonStates();
  if (sdk && (state.mode === 'AIMING' || state.mode === 'IN_FLIGHT')) sdk.gameplayStart();
}

function renderGuideContent() {
  const cardsEl = el('guide-cards');
  if (cardsEl) {
    cardsEl.innerHTML = '';
    const items = [
      { sprite: atlas.orbs.brass, title: t('guide.cards.aimTitle'), desc: t('guide.cards.aimDesc') },
      { sprite: atlas.uiIcons.flippers, title: t('guide.cards.flipTitle'), desc: t('guide.cards.flipDesc') },
      { sprite: atlas.contraptions.prism, title: t('guide.cards.forgeTitle'), desc: t('guide.cards.forgeDesc') },
      { sprite: atlas.uiIcons.fever, title: t('guide.cards.feverTitle'), desc: t('guide.cards.feverDesc') },
    ];
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'ws-row guide-row';
      const iconWrap = document.createElement('div');
      iconWrap.className = 'guide-row-icon';
      iconWrap.appendChild(makeSpriteThumb(item.sprite, 26));
      const info = document.createElement('div');
      info.innerHTML = `<div class="ws-row-title">${item.title}</div><div class="ws-row-sub">${item.desc}</div>`;
      row.append(iconWrap, info);
      cardsEl.appendChild(row);
    }
  }
  const ctrlEl = el('guide-controls-grid');
  if (ctrlEl) {
    ctrlEl.innerHTML = '';
    for (const k of ['ctrlAim', 'ctrlFlip', 'ctrlTurbo', 'ctrlPause']) {
      const chip = document.createElement('div');
      chip.className = 'guide-ctrl-chip';
      chip.textContent = t(`guide.${k}`);
      ctrlEl.appendChild(chip);
    }
  }
}

function openGuide(fromSettings = false) {
  if (!fromSettings && (state.adActive || !ALLOWED_OVERLAY_ENTRY.has(state.mode))) return;
  if (!fromSettings) {
    state.pausedFrom = state.mode;
    state.mode = 'PAUSED';
    updateModeButtonStates();
    if (sdk) sdk.gameplayStop();
  } else {
    el('overlay-settings')?.classList.add('hidden');
  }
  guideReturnTo = fromSettings ? 'settings' : null;
  renderGuideContent();
  el('overlay-guide')?.classList.remove('hidden');
}

function closeGuide() {
  const guideEl = el('overlay-guide');
  if (!guideEl || guideEl.classList.contains('hidden')) return;
  guideEl.classList.add('hidden');
  if (guideReturnTo === 'settings') {
    guideReturnTo = null;
    el('overlay-settings')?.classList.remove('hidden');
  } else {
    state.mode = ALLOWED_OVERLAY_ENTRY.has(state.pausedFrom) ? state.pausedFrom : 'AIMING';
    updateModeButtonStates();
    if (sdk && (state.mode === 'AIMING' || state.mode === 'IN_FLIGHT')) sdk.gameplayStart();
  }
}

function openConfirmAbandon(onConfirm) {
  pendingConfirmAction = onConfirm;
  const titleEl = el('overlay-confirm')?.querySelector('.display-title');
  const okBtn = el('btn-confirm-ok');
  const msgEl = el('confirm-message');
  const subEl = el('confirm-subnote');
  if (titleEl) titleEl.textContent = t('confirm.abandonTitle');
  if (okBtn) okBtn.textContent = t('confirm.abandonOk');
  const safeGold = state.safeDepth1Gold;
  const overdriveAtRisk = Math.max(0, state.runGold - safeGold);
  if (state.overdriveDepth <= 1) {
    if (msgEl) msgEl.textContent = t('confirm.abandonSafe', { g: safeGold.toLocaleString() });
    if (subEl) subEl.textContent = t('confirm.abandonSafeSub');
  } else {
    if (msgEl) msgEl.textContent = t('confirm.abandonOverdrive', { safe: safeGold.toLocaleString(), lost: overdriveAtRisk.toLocaleString() });
    if (subEl) subEl.textContent = t('confirm.abandonOverdriveSub', { d: state.overdriveDepth });
  }
  el('overlay-confirm')?.classList.remove('hidden');
}

function openConfirmReset() {
  pendingConfirmAction = async () => {
    state.meta = createDefaultMeta();
    selectedWorld = 1;
    wsTab = 'cannon';
    state.flipTutorialDone = false;
    setLang(detectBrowserLang());
    applySettingsToEngine();
    applyLocaleToDom();
    await persistSave(sdk, state.meta);
    startHeist(1, false, 1, false);
  };
  const titleEl = el('overlay-confirm')?.querySelector('.display-title');
  const okBtn = el('btn-confirm-ok');
  const msgEl = el('confirm-message');
  const subEl = el('confirm-subnote');
  if (titleEl) titleEl.textContent = t('confirm.resetTitle');
  if (okBtn) okBtn.textContent = t('confirm.resetOk');
  if (msgEl) msgEl.textContent = t('confirm.resetMsg');
  if (subEl) subEl.textContent = t('confirm.resetSub');
  el('overlay-confirm')?.classList.remove('hidden');
}

function abandonCurrentHeistAndRun(nextFn) {
  state.outcome = 'breach';
  bankRunGoldAndUnlock();
  el('overlay-confirm')?.classList.add('hidden');
  pendingConfirmAction = null;
  nextFn();
}

// Wire UI Buttons
el('btn-draft-skip').onclick = () => { sound.playUiClick(); handlePostDraft(); };
el('btn-bank-workshop').onclick = async () => {
  sound.playUiClick();
  /* FULL */
  if (sdk && sdk.adsEnabled()) await sdk.requestMidgame();
  /* /FULL */
  bankRunGoldAndUnlock();
  openWorkshop(false);
};
el('btn-double-down').onclick = async () => {
  sound.playUiClick();
  /* FULL */
  if (sdk && sdk.adsEnabled()) await sdk.requestMidgame();
  /* /FULL */
  // Immediately lock in Vault unlock, clearedVaults & Overdrive record so Depth 2+ breach never revokes them
  recordVaultClearProgress();
  state.meta.maxOverdriveDepth = Math.max(state.meta.maxOverdriveDepth, state.overdriveDepth + 1);
  persistSave(sdk, state.meta);
  startHeist(state.world, state.isDaily, state.overdriveDepth + 1, true);
};
el('btn-retry-heist').onclick = async () => {
  sound.playUiClick();
  /* FULL */
  if (sdk && sdk.adsEnabled()) await sdk.requestMidgame();
  /* /FULL */
  // Always bank safe Depth-1 gold before restarting!
  bankRunGoldAndUnlock();
  startHeist(state.world, state.isDaily, 1, false);
};
el('btn-copy-receipt').onclick = async () => {
  const txt = buildHeistReceiptText(state, sdk ? sdk.getUser() : null);
  try {
    await navigator.clipboard.writeText(txt);
    el('btn-copy-receipt').textContent = t('dilemma.copied');
    setTimeout(() => { el('btn-copy-receipt').textContent = t('dilemma.copyReceipt'); }, 1500);
  } catch {
    el('receipt-textarea').value = txt;
    el('overlay-receipt').classList.remove('hidden');
  }
};
el('btn-close-receipt').onclick = () => el('overlay-receipt').classList.add('hidden');
el('btn-sync-cloud')?.addEventListener('click', async () => {
  if (sdk) await sdk.showAuthPrompt();
});
el('btn-ws-resume')?.addEventListener('click', () => {
  if (!state.midRunWorkshopFrom) return;
  sound.playUiClick();
  const resumeMode = state.midRunWorkshopFrom;
  hideAllOverlays();
  state.mode = resumeMode;
  state.midRunWorkshopFrom = null;
  updateModeButtonStates();
  hudDirty = true;
  if (sdk && (state.mode === 'AIMING' || state.mode === 'IN_FLIGHT')) sdk.gameplayStart();
});

el('btn-confirm-cancel')?.addEventListener('click', () => {
  sound.playUiClick();
  el('overlay-confirm')?.classList.add('hidden');
  pendingConfirmAction = null;
});
el('btn-confirm-ok')?.addEventListener('click', () => {
  sound.playUiClick();
  const fn = pendingConfirmAction;
  el('overlay-confirm')?.classList.add('hidden');
  pendingConfirmAction = null;
  if (fn) fn();
});

/* FULL */
el('btn-double-haul-ad')?.addEventListener('click', async () => {
  const res = await sdk.requestRewarded();
  if (res.rewarded) {
    const bonus = state.outcome === 'boss_clear' ? state.runGold : state.safeDepth1Gold;
    state.runGold += bonus;
    state.safeDepth1Gold += bonus;
    el('dilemma-haul').textContent = `${(state.outcome === 'boss_clear' ? state.runGold : state.safeDepth1Gold).toLocaleString()} G`;
    el('btn-double-haul-ad').classList.add('hidden');
  }
});
el('btn-shield-ad')?.addEventListener('click', async () => {
  const res = await sdk.requestRewarded();
  if (res.rewarded) {
    state.revivedThisRun = true;
    state.nextVolleyOvercharged = true;
    for (const con of state.contraptions) con.disabledTurns = 0;
    const regulars = state.enemies.filter((e) => !e.isBossPart).sort((a, b) => a.row - b.row);
    for (const en of regulars) {
      for (let k = 0; k < 3; k++) {
        if (!moveEnemyToGrid(state, en, en.col, en.row - 1)) break;
      }
    }
    const bosses = state.enemies.filter((e) => e.isBossPart);
    if (bosses.length > 0) {
      const bSet = new Set(bosses);
      for (let k = 0; k < 3; k++) {
        for (const bp of bosses) moveEnemyToGrid(state, bp, bp.col, bp.row - 1, { ignoreSet: bSet });
      }
    }
    resolveEnemyContraptionOverlap(state);
    state.row8Threat = state.enemies.some((e) => (e.row + getEnemySpan(e).rSpan - 1) >= 8);
    hudDirty = true;
    hudStructureDirty = true;
    el('overlay-dilemma').classList.add('hidden');
    state.mode = 'AIMING';
    updateModeButtonStates();
    vfx.spawnCallout(300, 340, t('callouts.shieldSaved'), '#2ED573');
    if (sdk) sdk.gameplayStart();
  }
});
el('btn-airdrop-ad')?.addEventListener('click', async () => {
  const res = await sdk.requestRewarded();
  if (res.rewarded) {
    state.meta.airdropReady = true;
    persistSave(sdk, state.meta);
    renderWorkshop();
  }
});
/* /FULL */

document.querySelectorAll('.ws-tab').forEach((tab) => {
  tab.onclick = () => {
    wsTab = tab.dataset.tab;
    sound.playUiClick();
    renderWorkshop();
  };
});
el('btn-launch-heist').onclick = () => {
  sound.playUiClick();
  if (state.midRunWorkshopFrom) {
    if (selectedWorld === state.world && !state.isDaily) {
      const resumeMode = state.midRunWorkshopFrom;
      hideAllOverlays();
      state.mode = resumeMode;
      state.midRunWorkshopFrom = null;
      updateModeButtonStates();
      hudDirty = true;
      if (sdk && (state.mode === 'AIMING' || state.mode === 'IN_FLIGHT')) sdk.gameplayStart();
    } else {
      const targetWorld = selectedWorld;
      openConfirmAbandon(() => abandonCurrentHeistAndRun(() => startHeist(targetWorld, false, 1, false)));
    }
  } else {
    startHeist(selectedWorld, false, 1, false);
  }
};
el('btn-daily-heist').onclick = () => {
  sound.playUiClick();
  if (state.midRunWorkshopFrom) {
    openConfirmAbandon(() => abandonCurrentHeistAndRun(() => startHeist(1, true, 1, false)));
  } else {
    startHeist(1, true, 1, false);
  }
};

el('btn-codex-open').onclick = () => { if (!ALLOWED_OVERLAY_ENTRY.has(state.mode)) return; wsTab = 'codex'; openWorkshop(true); };
el('m-codex-btn')?.addEventListener('click', () => { if (!ALLOWED_OVERLAY_ENTRY.has(state.mode)) return; wsTab = 'codex'; openWorkshop(true); });
el('btn-workshop-quick').onclick = () => { if (!ALLOWED_OVERLAY_ENTRY.has(state.mode)) return; wsTab = 'cannon'; openWorkshop(true); };
el('m-forge-btn').onclick = () => { if (!ALLOWED_OVERLAY_ENTRY.has(state.mode)) return; wsTab = 'cannon'; openWorkshop(true); };
el('btn-guide-open')?.addEventListener('click', () => openGuide(false));
el('m-guide-btn')?.addEventListener('click', () => openGuide(false));
el('btn-open-guide')?.addEventListener('click', () => { sound.playUiClick(); openGuide(true); });
el('btn-guide-close')?.addEventListener('click', () => { sound.playUiClick(); closeGuide(); });
el('btn-guide-gotit')?.addEventListener('click', () => { sound.playUiClick(); closeGuide(); });
el('btn-turbo-recall').onclick = () => triggerTurboOrRecall();
el('m-turbo-btn').onclick = () => triggerTurboOrRecall();
el('btn-pause').onclick = () => openSettings();
el('m-pause-btn').onclick = () => openSettings();
const toggleMuteQuick = () => {
  const s = state.meta.settings;
  const isMuted = !!s.muted || (s.sfxVol <= 0 && s.musicVol <= 0);
  if (isMuted) {
    s.muted = false;
    s.sfxVol = s.preMuteSfxVol > 0 ? s.preMuteSfxVol : 0.75;
    s.musicVol = s.preMuteMusicVol > 0 ? s.preMuteMusicVol : 0.55;
  } else {
    s.preMuteSfxVol = s.sfxVol > 0 ? s.sfxVol : 0.75;
    s.preMuteMusicVol = s.musicVol > 0 ? s.musicVol : 0.55;
    s.muted = true;
    s.sfxVol = 0;
    s.musicVol = 0;
  }
  applySettingsToEngine();
  persistSave(sdk, state.meta);
};
el('btn-mute-quick').onclick = toggleMuteQuick;
el('m-sfx-btn')?.addEventListener('click', toggleMuteQuick);

el('btn-resume').onclick = () => closeSettings();
el('btn-go-workshop').onclick = () => { el('overlay-settings').classList.add('hidden'); openWorkshop(true); };
el('btn-restart').onclick = () => {
  sound.playUiClick();
  openConfirmAbandon(() => abandonCurrentHeistAndRun(() => startHeist(state.world, state.isDaily, 1, false)));
};
el('btn-reset-save')?.addEventListener('click', () => {
  sound.playUiClick();
  openConfirmReset();
});

el('set-lang')?.addEventListener('change', (e) => {
  const chosen = setLang(e.target.value);
  state.meta.settings.lang = chosen;
  applyLocaleToDom();
  persistSave(sdk, state.meta);
});
el('set-sfx').oninput = (e) => {
  const v = parseFloat(e.target.value);
  state.meta.settings.sfxVol = v;
  if (v > 0) {
    state.meta.settings.preMuteSfxVol = v;
    state.meta.settings.muted = false;
  } else if (state.meta.settings.musicVol <= 0) {
    state.meta.settings.muted = true;
  }
  applySettingsToEngine();
  persistSave(sdk, state.meta);
};
el('set-music').oninput = (e) => {
  const v = parseFloat(e.target.value);
  state.meta.settings.musicVol = v;
  if (v > 0) {
    state.meta.settings.preMuteMusicVol = v;
    state.meta.settings.muted = false;
  } else if (state.meta.settings.sfxVol <= 0) {
    state.meta.settings.muted = true;
  }
  applySettingsToEngine();
  persistSave(sdk, state.meta);
};
el('set-aim-direct')?.addEventListener('click', () => {
  sound.playUiClick();
  state.meta.settings.aimStyle = 'direct';
  applySettingsToEngine();
  persistSave(sdk, state.meta);
});
el('set-aim-slingshot')?.addEventListener('click', () => {
  sound.playUiClick();
  state.meta.settings.aimStyle = 'slingshot';
  applySettingsToEngine();
  persistSave(sdk, state.meta);
});
el('set-damage-nums')?.addEventListener('change', (e) => {
  state.meta.settings.showDamageNumbers = e.target.checked;
  applySettingsToEngine();
  persistSave(sdk, state.meta);
});
el('set-fast-turbo')?.addEventListener('change', (e) => {
  state.meta.settings.fastAutoTurbo = e.target.checked;
  applySettingsToEngine();
  persistSave(sdk, state.meta);
});
el('set-reduced').onchange = (e) => { state.meta.settings.reducedMotion = e.target.checked; applySettingsToEngine(); persistSave(sdk, state.meta); };
el('set-colorblind').onchange = (e) => { state.meta.settings.colorblind = e.target.checked; persistSave(sdk, state.meta); };

document.addEventListener('visibilitychange', () => {
  sound.setHiddenMuted(document.hidden);
});

let lastHudGold = '';
let lastHudCombo = '';
let lastHudFever = '';
let lastHudQuip = '';
let lastHudTurbo = '';
let lastHudFlips = '';
let hudThrottleTick = 0;

function syncHud() {
  if (!hudDirty && !hudStructureDirty) return;
  if (!hudStructureDirty && state.mode === 'IN_FLIGHT' && ((++hudThrottleTick & 3) !== 0)) return;
  hudDirty = false;
  updateModeButtonStates();

  const goldStr = state.runGold.toLocaleString();
  if (goldStr !== lastHudGold) {
    lastHudGold = goldStr;
    if (!state.isMobile) el('hud-gold').textContent = goldStr;
    else el('m-gold').textContent = `${goldStr} G`;
  }
  const comboStr = `×${state.combo}`;
  if (comboStr !== lastHudCombo) {
    lastHudCombo = comboStr;
    if (!state.isMobile) el('hud-combo').textContent = comboStr;
  }
  const feverPct = state.feverTimer > 0 ? 100 : Math.round(state.fever);
  const feverText = state.feverTimer > 0 ? t('hud.feverActive') : `${feverPct}%`;
  if (feverText !== lastHudFever) {
    lastHudFever = feverText;
    if (!state.isMobile) {
      el('hud-fever-pct').textContent = feverText;
      el('hud-fever-fill').style.width = `${feverPct}%`;
    } else {
      el('m-fever-fill').style.width = `${feverPct}%`;
    }
  }

  let quipMsg = t('hud.quips.ready');
  if (state.row8Threat) quipMsg = t('hud.quips.threat');
  else if (state.wave === 5) {
    const core = state.enemies.find((e) => e.isBossPart && e.bossZone === 'core');
    quipMsg = core && core.exposed ? t('hud.quips.bossOpen') : t('hud.quips.bossLocks');
  } else if (state.feverTimer > 0) quipMsg = t('hud.quips.fever');
  else if (state.overchargePeak >= 4) quipMsg = t('hud.quips.overcharge');
  else if (state.combo >= 10) quipMsg = t('hud.quips.combo');
  if (quipMsg !== lastHudQuip) {
    lastHudQuip = quipMsg;
    if (!state.isMobile) {
      const quip = el('pip-quip');
      if (quip) quip.textContent = quipMsg;
    } else {
      const mQuip = el('m-pip-quip');
      if (mQuip) mQuip.textContent = quipMsg;
    }
  }

  const recallReady = state.mode === 'IN_FLIGHT' && state.shotTime >= PHYSICS.RECALL_UNLOCK_TIME;
  const turboLabel = recallReady ? t('prompts.recallReady') : (state.manualTurbo ? t('prompts.turbo4x') : t('prompts.turbo2x'));
  const mTurboLabel = recallReady ? t('prompts.recallShort') : (state.manualTurbo ? t('prompts.turbo4x') : t('prompts.turbo2x'));
  if (turboLabel !== lastHudTurbo) {
    lastHudTurbo = turboLabel;
    if (!state.isMobile) el('btn-turbo-recall').textContent = turboLabel;
    else el('m-turbo-btn').textContent = mTurboLabel;
  }

  const flipsStr = t('hud.mobileFlipPill', { c: state.flipper.charges, m: state.flipper.maxCharges });
  if (flipsStr !== lastHudFlips) {
    lastHudFlips = flipsStr;
    const mFlip = el('m-flip-pill');
    if (mFlip) mFlip.textContent = flipsStr;
  }

  if (!hudStructureDirty) return;
  hudStructureDirty = false;
  // Sync both desktop & mobile value fields on structural refresh (e.g. viewport switch)
  el('hud-gold').textContent = goldStr;
  el('m-gold').textContent = `${goldStr} G`;
  el('hud-combo').textContent = comboStr;
  el('hud-fever-pct').textContent = feverText;
  el('hud-fever-fill').style.width = `${feverPct}%`;
  el('m-fever-fill').style.width = `${feverPct}%`;
  if (el('pip-quip')) el('pip-quip').textContent = quipMsg;
  if (el('m-pip-quip')) el('m-pip-quip').textContent = quipMsg;
  el('btn-turbo-recall').textContent = turboLabel;
  el('m-turbo-btn').textContent = mTurboLabel;
  const mVault = el('m-vault-pill');
  if (mVault) mVault.textContent = t('hud.mobileVaultPill', { w: state.world, d: state.overdriveDepth });
  const mFlip = el('m-flip-pill');
  if (mFlip) mFlip.textContent = flipsStr;

  const dailyBadge = el('hud-daily-badge');
  const mDailyBadge = el('m-daily-badge');
  if (state.isDaily) {
    const dm = getDailyMutator().mutator;
    const dmName = tMutator(dm.id, 'name', dm.name);
    const dmDesc = tMutator(dm.id, 'desc', dm.desc);
    const label = `${t('hud.dailyBadge')} · ${dmName}`;
    if (dailyBadge) {
      dailyBadge.textContent = label;
      dailyBadge.title = dmDesc;
      dailyBadge.classList.remove('hidden');
    }
    if (mDailyBadge) {
      mDailyBadge.textContent = label;
      mDailyBadge.classList.remove('hidden');
    }
  } else {
    dailyBadge?.classList.add('hidden');
    mDailyBadge?.classList.add('hidden');
  }

  el('hud-orb-count').textContent = t('hud.orbsLoaded', { n: state.volley.length });
  const vStrip = el('hud-volley');
  vStrip.innerHTML = '';
  const mVolley = el('m-volley');
  mVolley.innerHTML = '';
  state.volley.slice(0, 14).forEach((oId) => {
    const def = getOrbDefinition(oId);
    const thumb = makeSpriteThumb(atlas.orbs[oId] || atlas.orbs.brass, 26);
    thumb.title = tOrb(oId, 'name', tFusion(oId, 'name', def.name));
    vStrip.appendChild(thumb);
    mVolley.appendChild(makeSpriteThumb(atlas.orbs[oId] || atlas.orbs.brass, 22));
  });

  const fList = el('hud-fusions');
  fList.innerHTML = '';
  const mFusions = el('m-fusions');
  if (mFusions) mFusions.innerHTML = '';
  const ready = findAvailableFusion(state.volley, state.contraptions);
  for (const f of ready.slice(0, 3)) {
    const fName = tFusion(f.id, 'name', f.name);
    const d = document.createElement('div');
    d.className = 'fusion-item';
    const icons = document.createElement('span');
    icons.className = 'fusion-icons';
    icons.appendChild(makeSpriteThumb(atlas.orbs[f.recipe[0]] || atlas.orbs.brass, 16));
    icons.appendChild(makeSpriteThumb(atlas.orbs[f.recipe[1]] || atlas.contraptions[f.recipe[1]] || atlas.orbs.brass, 16));
    const lbl = document.createElement('span');
    lbl.textContent = fName;
    const chip = document.createElement('span');
    chip.className = 'badge-chip';
    chip.textContent = t('hud.fusionReady');
    d.append(icons, lbl, chip);
    fList.appendChild(d);
    if (mFusions) {
      const mc = document.createElement('span');
      mc.className = 'm-fusion-chip ready';
      mc.textContent = `${fName} ${t('hud.fusionReadyShort')}`;
      mFusions.appendChild(mc);
    }
  }
  const { unlockedOrbs, unlockedCons } = getUnlockedPools(state.meta);
  const partners = findFusionPartners(state.volley, state.contraptions, unlockedOrbs, unlockedCons);
  for (const p of partners.slice(0, Math.max(0, 3 - ready.length))) {
    const fName = tFusion(p.fusion.id, 'name', p.fusion.name);
    const d = document.createElement('div');
    d.className = 'fusion-item';
    const icons = document.createElement('span');
    icons.className = 'fusion-icons';
    icons.appendChild(makeSpriteThumb(atlas.orbs[p.fusion.recipe[0]] || atlas.orbs.brass, 16));
    icons.appendChild(makeSpriteThumb(atlas.orbs[p.fusion.recipe[1]] || atlas.contraptions[p.fusion.recipe[1]] || atlas.orbs.brass, 16));
    const lbl = document.createElement('span');
    lbl.textContent = fName;
    const cnt = document.createElement('span');
    cnt.textContent = '1/2';
    d.append(icons, lbl, cnt);
    fList.appendChild(d);
    if (mFusions) {
      const mc = document.createElement('span');
      mc.className = 'm-fusion-chip';
      mc.textContent = `${fName} 1/2`;
      mFusions.appendChild(mc);
    }
  }
  if (mFusions && mFusions.children.length === 0) {
    const emptyF = document.createElement('span');
    emptyF.className = 'm-fusion-chip';
    emptyF.textContent = t('hud.fusionsEmpty', { n: state.meta.codexFusions.length });
    mFusions.appendChild(emptyF);
  }
  if (fList && fList.children.length === 0) {
    const emptyF = document.createElement('div');
    emptyF.className = 'fusion-item';
    const lbl = document.createElement('span');
    lbl.className = 'muted-copy';
    lbl.textContent = t('hud.fusionsEmpty', { n: state.meta.codexFusions.length });
    emptyF.appendChild(lbl);
    fList.appendChild(emptyF);
  }

  el('btn-codex-open').textContent = t('hud.codexBtn', { n: state.meta.codexFusions.length });

  const wMap = el('hud-wave-map');
  wMap.innerHTML = '';
  const mMap = el('m-wave-map');
  if (mMap) mMap.innerHTML = '';
  for (let w = 1; w <= 5; w++) {
    const n = document.createElement('div');
    n.className = `wave-node ${w < state.wave ? 'done' : w === state.wave ? 'active' : ''}`;
    n.textContent = w === 5 ? t('hud.bossTag') : t('hud.waveShort', { w });
    wMap.appendChild(n);
    if (mMap) mMap.appendChild(n.cloneNode(true));
  }

  // 5 Recessed Brass Machine Slot Sockets (zero 80% empty black void!)
  const cList = el('hud-contraptions');
  cList.innerHTML = '';
  const mConStrip = el('m-contraptions');
  if (mConStrip) mConStrip.innerHTML = '';
  const totalSlots = Math.max(5, state.contraptions.length);
  for (let i = 0; i < totalSlots; i++) {
    const con = state.contraptions[i];
    if (con) {
      const def = CONTRAPTIONS[con.type];
      const conName = tContraption(con.type, 'name', def.name);
      const row = document.createElement('div');
      row.className = 'con-item';
      const left = document.createElement('span');
      left.style.display = 'inline-flex';
      left.style.alignItems = 'center';
      left.style.gap = '6px';
      left.appendChild(makeSpriteThumb(atlas.contraptions[con.type], 20));
      const nm = document.createElement('span');
      nm.textContent = conName;
      left.appendChild(nm);
      const chip = document.createElement('span');
      chip.className = 'badge-chip';
      chip.textContent = t('hud.levelShort', { lv: con.level });
      row.append(left, chip);
      row.onmouseenter = () => { state.hoveredConUid = con.uid; };
      row.onmouseleave = () => { if (state.hoveredConUid === con.uid) state.hoveredConUid = null; };
      cList.appendChild(row);
      if (mConStrip) {
        const mc = document.createElement('span');
        mc.className = 'm-con-chip';
        mc.appendChild(makeSpriteThumb(atlas.contraptions[con.type], 16));
        const txt = document.createElement('span');
        txt.textContent = `${conName} ${t('hud.levelShort', { lv: con.level })}`;
        mc.appendChild(txt);
        mConStrip.appendChild(mc);
      }
    } else {
      const empty = document.createElement('div');
      empty.className = 'con-item empty-slot';
      empty.textContent = t('hud.slotOpen', { n: i + 1 });
      cList.appendChild(empty);
    }
  }

  el('hud-move-badge').classList.toggle('hidden', state.mode !== 'AIMING' || state.freeMoveUsedThisWave);
}

let lastTime = performance.now();
let accumulator = 0;

function completeWaveClear() {
  if (state.waveCleared) return;
  state.waveCleared = true;
  state.orbs = [];
  state.launchQueue = [];
  const bonus = awardWaveClearBonus(state);
  vfx.spawnCallout(300, 300, t('callouts.waveClear', { w: state.wave, g: bonus }), '#2ED573');
  if (state.wave === 5) {
    sound.playBossShatter();
    if (sdk) sdk.happytime();
    openDilemma('boss_clear');
  } else {
    openDraft();
  }
  hudDirty = true;
  hudStructureDirty = true;
}

function stepSimulation(dt) {
  if (state.cannonRecoil > 0) state.cannonRecoil = Math.max(0, state.cannonRecoil - 40 * dt);
  if (state.feverTimer > 0) {
    state.feverTimer = Math.max(0, state.feverTimer - dt);
    if (state.feverTimer === 0) hudDirty = true;
  }
  sound.setStateFlags(state.mode === 'IN_FLIGHT', state.feverTimer > 0);

  for (const con of state.contraptions) {
    if (con.pulseTimer > 0) con.pulseTimer = Math.max(0, con.pulseTimer - dt);
  }
  for (const en of state.enemies) {
    if (en.flashTimer > 0) en.flashTimer = Math.max(0, en.flashTimer - dt);
    if (en.squash > 1) en.squash = Math.max(1, en.squash - 3.5 * dt);
  }

  vfx.update(dt);

  if (state.mode !== 'IN_FLIGHT') return;

  state.shotTime += dt;
  stepPlasmaTrails(state, dt);

  if (state.flipper.dryCd > 0) state.flipper.dryCd = Math.max(0, state.flipper.dryCd - dt);
  if (state.flipper.flipCd > 0) state.flipper.flipCd = Math.max(0, state.flipper.flipCd - dt);
  if (state.flipper.activeTimer > 0) {
    state.flipper.activeTimer = Math.max(0, state.flipper.activeTimer - dt);
    state.flipper.elapsed += dt;
  }
  if (state.flipper.bufferTimer > 0) {
    state.flipper.bufferTimer = Math.max(0, state.flipper.bufferTimer - dt);
  }

  if (state.launchQueue.length > 0) {
    state.launchTimer -= dt;
    if (state.launchTimer <= 0) {
      const orbType = state.launchQueue.shift();
      state.launchTimer = PHYSICS.LAUNCH_CADENCE;
      const spd = PHYSICS.BASE_SPEED;
      spawnOrb(
        state,
        orbType,
        ARENA.CANNON_X,
        ARENA.CANNON_Y,
        Math.cos(state.aimAngle) * spd,
        Math.sin(state.aimAngle) * spd,
        { overcharge: state.nextVolleyOvercharged ? 2 : 1 }
      );
      if (state.launchQueue.length === 0) state.nextVolleyOvercharged = false;
      state.cannonRecoil = 6;
      sound.playLaunch();
    }
  }

  if (state.world === 1 && state.wave === 2 && !state.flipTutorialDone && state.orbs.some((o) => o.vy > 0 && o.y >= 540)) {
    state.flipTutorialDone = true;
    state.flipTutorialActive = true;
    state.slowMoTimer = 0.6;
    state.slowMoScale = 0.6;
  }

  stepOrbsPhysics(state, dt, {
    onOrbHitEnemy: (orb, enemy, nx, ny) => {
      processOrbEnemyImpact(state, orb, enemy, nx, ny);
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      hudDirty = true;
    },
    onOrbHitWall: (orb) => {
      sound.playBounce(state.combo, orb.x);
      if (state.mutators.has('golden_rush')) {
        addGoldToRun(state, 1);
        vfx.spawnCoins(orb.x, orb.y, 1);
        hudDirty = true;
      }
    },
    onOrbHitContraption: (orb, con) => {
      processOrbContraptionImpact(state, orb, con);
      hudDirty = true;
    },
    onFlipperHit: (orb, isCrit, dmgMult) => {
      const effectiveMult = applyFlipperHitToOrb(state, orb, isCrit, dmgMult);
      sound.playFlipper(isCrit, false);
      if (isCrit) {
        state.hitstop = Math.max(state.hitstop, 0.035);
        vfx.addShake(4);
        vfx.spawnCallout(orb.x, orb.y - 24, t('callouts.critFlip', { m: effectiveMult.toFixed(1) }), '#FFE066');
      } else {
        vfx.spawnCallout(orb.x, orb.y - 20, t('callouts.goodFlip', { m: effectiveMult.toFixed(1) }), '#FFD84D');
      }
      vfx.spawnRing(orb.x, orb.y, '#FFE066', 46);
      hudDirty = true;
    },
    onStickTick: (orb) => processStickDamageTick(state, orb),
    onStickEnd: (orb) => fireInfernoSparkBurst(state, orb),
    onOrbReturned: () => {},
  });

  state.enemies = state.enemies.filter((e) => e.hp > 0);

  if (state.enemies.length === 0) {
    completeWaveClear();
    return;
  }

  if (state.orbs.length === 0 && state.launchQueue.length === 0) {
    const breached = advanceTurn(state);
    state.row8Threat = state.enemies.some((e) => (e.row + getEnemySpan(e).rSpan - 1) >= 8);
    if (state.enemies.length === 0) {
      completeWaveClear();
      return;
    }
    if (breached) {
      openDilemma('breach');
    } else {
      state.mode = 'AIMING';
      updateModeButtonStates();
    }
    hudDirty = true;
    hudStructureDirty = true;
  }
}

let portholeFrameTick = 0;
function renderPipPorthole(timeSec) {
  if ((++portholeFrameTick & 3) !== 0 && state.mode === 'IN_FLIGHT') return;
  if (pipCtx && !state.isMobile) {
    pipCtx.clearRect(0, 0, 72, 72);
    pipCtx.fillStyle = '#1C2B36';
    pipCtx.fillRect(0, 0, 72, 72);
    drawPipCharacter(pipCtx, 36, 40, 1.45, state, timeSec);
  }
  if (mPipCtx && state.isMobile) {
    mPipCtx.clearRect(0, 0, 38, 38);
    mPipCtx.fillStyle = '#1C2B36';
    mPipCtx.fillRect(0, 0, 38, 38);
    drawPipCharacter(mPipCtx, 19, 21, 0.78, state, timeSec);
  }
  if (wsPipCtx && state.mode === 'WORKSHOP') {
    wsPipCtx.clearRect(0, 0, 40, 40);
    wsPipCtx.fillStyle = '#1C2B36';
    wsPipCtx.fillRect(0, 0, 40, 40);
    drawPipCharacter(wsPipCtx, 20, 22, 0.82, state, timeSec);
  }
  if (guidePipCtx && !el('overlay-guide')?.classList.contains('hidden')) {
    guidePipCtx.clearRect(0, 0, 40, 40);
    guidePipCtx.fillStyle = '#1C2B36';
    guidePipCtx.fillRect(0, 0, 40, 40);
    drawPipCharacter(guidePipCtx, 20, 22, 0.82, state, timeSec);
  }
}

function frame(now) {
  let frameDelta = (now - lastTime) / 1000;
  lastTime = now;
  if (frameDelta > PHYSICS.MAX_FRAME_DELTA) frameDelta = PHYSICS.MAX_FRAME_DELTA;

  if (state.mode !== 'PAUSED' && !state.adActive && !window.__PBH_MANUAL_STEP__) {
    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - frameDelta);
    } else {
      let speedScale = 1;
      if (state.slowMoTimer > 0) {
        state.slowMoTimer = Math.max(0, state.slowMoTimer - frameDelta);
        speedScale = state.slowMoScale;
      } else if (state.mode === 'IN_FLIGHT') {
        const autoStart = state.meta.settings.fastAutoTurbo ? 2.0 : PHYSICS.AUTO_TURBO_START;
        if (state.manualTurbo) speedScale = 3.0;
        else if (state.shotTime > autoStart) {
          speedScale = Math.min(4.0, 1.0 + (state.shotTime - autoStart) * 0.75);
        }
      }

      accumulator += frameDelta * speedScale;
      const maxSteps = Math.ceil(PHYSICS.MAX_SUBSTEPS * speedScale);
      let steps = 0;
      while (accumulator >= PHYSICS.DT && steps < maxSteps) {
        stepSimulation(PHYSICS.DT);
        accumulator -= PHYSICS.DT;
        steps++;
      }
      if (steps >= maxSteps) accumulator = 0;
    }
  }

  syncHud();
  const timeSec = now / 1000;
  renderer.render(state, timeSec);
  renderPipPorthole(timeSec);
  requestAnimationFrame(frame);
}

/* DEBUG */
if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1') {
  window.__PBH_DEBUG__ = {
    getState: () => state,
    fireVolley,
    triggerFlipperPress,
    startHeist,
    openWorkshop,
    openDraft,
    openDilemma,
    openSettings,
    spawnWave: (w) => spawnWave(state, w),
    stepSimulation,
    syncHudNow: () => { hudDirty = true; hudStructureDirty = true; syncHud(); },
    getTelemetryCsv: () => {
      const rows = ['t,type,json'];
      for (const ev of telemetry) rows.push(`${ev.t},${ev.type},"${JSON.stringify(ev).replace(/"/g, '""')}"`);
      return rows.join('\n');
    },
  };
}
/* /DEBUG */

initSdkAndBoot();
requestAnimationFrame(frame);
