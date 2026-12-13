// Meta Progression: Workshop Upgrades, Blueprints, Skins, Daily Mutator & 7-Day Streak

import {
  CONTRAPTIONS,
  DAILY_MUTATORS,
  ORBS,
  SKINS,
  STARTER_CONTRAPTIONS,
  STARTER_ORBS,
  STREAK_REWARDS,
  WORKSHOP_UPGRADES,
  blueprintKey,
  upgradeCost,
} from './config.js';
import { getUtcDateKey, hashString, mulberry32 } from './rng.js';
import { t } from './i18n/index.js';

export function createDefaultMeta() {
  return {
    version: 1,
    updatedAt: Date.now(),
    gold: 0,
    highestVaultUnlocked: 1,
    clearedVaults: [],
    maxOverdriveDepth: 1,
    upgrades: {
      barrel: 0,
      powder: 0,
      flippers: 0,
      laser: 0,
      fever: 0,
      magnet: 0,
    },
    unlockedBlueprints: [],
    codexFusions: [],
    unlockedSkins: ['copper_pip'],
    equippedSkin: 'copper_pip',
    dailyBest: {},
    streakDay: 0,
    lastClaimUtc: '',
    airdropReady: false,
    airdropRunsSince: 0,
    guaranteedBlueprintOrb: null,
    guaranteedBlueprintCon: null,
    settings: {
      lang: null,
      sfxVol: 0.75,
      musicVol: 0.55,
      muted: false,
      preMuteSfxVol: 0.75,
      preMuteMusicVol: 0.55,
      reducedMotion: false,
      aimStyle: 'direct',
      colorblind: false,
      showDamageNumbers: true,
      fastAutoTurbo: false,
    },
  };
}

export function getUpgradeCost(upgradeId, currentLv) {
  const def = WORKSHOP_UPGRADES.find((u) => u.id === upgradeId);
  if (!def || currentLv >= def.maxLv) return Infinity;
  return upgradeCost(def.c0, def.r, currentLv + 1);
}

export function buyUpgrade(meta, upgradeId) {
  const lv = meta.upgrades[upgradeId] || 0;
  const cost = getUpgradeCost(upgradeId, lv);
  if (!Number.isFinite(cost) || meta.gold < cost) return false;
  meta.gold -= cost;
  meta.upgrades[upgradeId] = lv + 1;
  meta.updatedAt = Date.now();
  return true;
}

export function getTotalUpgradeLevels(meta) {
  let sum = 0;
  for (const k of Object.keys(meta.upgrades)) sum += meta.upgrades[k] || 0;
  return sum;
}

export function getCannonTier(meta) {
  return Math.min(4, 1 + Math.floor(getTotalUpgradeLevels(meta) / 5));
}

export function getStartingVolley(meta) {
  const count = 3 + (meta.upgrades.barrel || 0);
  const v = [];
  for (let i = 0; i < count; i++) v.push('brass');
  return v;
}

export function getMaxFlipCharges(meta) {
  const lv = meta.upgrades.flippers || 0;
  return 2 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0);
}

export function unlockBlueprint(meta, kind, id) {
  const isOrb = kind === 'orb';
  const key = blueprintKey(isOrb ? 'orb' : 'con', id);
  if (meta.unlockedBlueprints.includes(key)) return false;
  const def = isOrb ? ORBS[id] : CONTRAPTIONS[id];
  if (!def || meta.gold < def.cost) return false;
  if (def.unlockTier > meta.highestVaultUnlocked) return false;
  meta.gold -= def.cost;
  meta.unlockedBlueprints.push(key);
  if (isOrb) meta.guaranteedBlueprintOrb = id;
  else meta.guaranteedBlueprintCon = id;
  meta.updatedAt = Date.now();
  return true;
}

export function getDailyMutator(date = new Date()) {
  const key = getUtcDateKey(date);
  const seed = hashString(`pbh-daily-${key}`);
  const rng = mulberry32(seed);
  const idx = Math.floor(rng() * DAILY_MUTATORS.length);
  return { dateKey: key, seed, mutator: DAILY_MUTATORS[idx] };
}

export function canClaimStreak(meta, date = new Date()) {
  const today = getUtcDateKey(date);
  return meta.lastClaimUtc !== today;
}

export function claimStreakReward(meta, date = new Date()) {
  if (!canClaimStreak(meta, date)) return null;
  const today = getUtcDateKey(date);
  const nextDay = (meta.streakDay % 7) + 1;
  const reward = STREAK_REWARDS[nextDay - 1];
  meta.streakDay = nextDay;
  meta.lastClaimUtc = today;

  if (reward.type === 'gold') {
    meta.gold += reward.amount;
  } else if (reward.type === 'skin') {
    if (!meta.unlockedSkins.includes(reward.skinId)) meta.unlockedSkins.push(reward.skinId);
  } else if (reward.type === 'blueprint') {
    const lockedCon = Object.keys(CONTRAPTIONS).find((id) => !STARTER_CONTRAPTIONS.includes(id) && !meta.unlockedBlueprints.includes(blueprintKey('con', id)));
    const lockedOrb = Object.keys(ORBS).find((id) => !STARTER_ORBS.includes(id) && !meta.unlockedBlueprints.includes(blueprintKey('orb', id)));
    if (lockedCon) {
      meta.unlockedBlueprints.push(blueprintKey('con', lockedCon));
      meta.guaranteedBlueprintCon = lockedCon;
    } else if (lockedOrb) {
      meta.unlockedBlueprints.push(blueprintKey('orb', lockedOrb));
      meta.guaranteedBlueprintOrb = lockedOrb;
    } else {
      meta.gold += 500;
    }
  }
  meta.updatedAt = Date.now();
  return reward;
}

export function checkSkinUnlocks(meta) {
  const cleared = Array.isArray(meta.clearedVaults) ? meta.clearedVaults : [];
  if ((meta.highestVaultUnlocked >= 2 || cleared.includes(1)) && !meta.unlockedSkins.includes('baron_pip')) {
    meta.unlockedSkins.push('baron_pip');
  }
  if (cleared.includes(3) && !meta.unlockedSkins.includes('welder_pip')) {
    meta.unlockedSkins.push('welder_pip');
  }
  if (meta.codexFusions.length >= 6 && !meta.unlockedSkins.includes('prism_pip')) {
    meta.unlockedSkins.push('prism_pip');
  }
}

export function buildHeistReceiptText(state, user = null) {
  const tag = user && user.username ? ` · ${user.username}` : '';
  const status = state.outcome === 'boss_clear'
    ? t('dilemma.receiptLines.statusCracked')
    : t('dilemma.receiptLines.statusBreached');
  return [
    t('dilemma.receiptLines.header', { tag }),
    t('dilemma.receiptLines.vault', { w: state.world, status, d: state.overdriveDepth }),
    t('dilemma.receiptLines.haul', { g: state.runGold.toLocaleString() }),
    t('dilemma.receiptLines.peak', { peak: state.overchargePeak, combo: state.maxCombo }),
    t('dilemma.receiptLines.codex', { n: state.meta.codexFusions.length }),
  ].join('\n');
}

export function getSkinDef(skinId) {
  return SKINS.find((s) => s.id === skinId) || SKINS[0];
}
