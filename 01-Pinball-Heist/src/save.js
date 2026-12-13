// Versioned Save System (pbh.v1) + Deterministic Monotonic Cloud-vs-Local Merge

import { blueprintKey } from './config.js';
import { createDefaultMeta } from './meta.js';
import { normalizeLang } from './i18n/index.js';

export const SAVE_KEY = 'pbh.v1';

export function sanitizeMeta(raw) {
  const def = createDefaultMeta();
  if (!raw || typeof raw !== 'object') return def;

  const out = createDefaultMeta();
  out.version = 1;
  out.updatedAt = typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now();
  out.gold = typeof raw.gold === 'number' && Number.isFinite(raw.gold) && raw.gold >= 0 ? Math.floor(raw.gold) : 0;
  out.highestVaultUnlocked = clampInt(raw.highestVaultUnlocked, 1, 3, 1);
  const rawCleared = Array.isArray(raw.clearedVaults)
    ? raw.clearedVaults.map((x) => Number(x)).filter((x) => Number.isInteger(x) && x >= 1 && x <= 3)
    : [];
  if (out.highestVaultUnlocked >= 2 && !rawCleared.includes(1)) rawCleared.push(1);
  if (out.highestVaultUnlocked >= 3 && !rawCleared.includes(2)) rawCleared.push(2);
  out.clearedVaults = [...new Set(rawCleared)].sort((a, b) => a - b);
  out.maxOverdriveDepth = clampInt(raw.maxOverdriveDepth, 1, 999, 1);

  if (raw.upgrades && typeof raw.upgrades === 'object') {
    for (const k of Object.keys(out.upgrades)) {
      out.upgrades[k] = clampInt(raw.upgrades[k], 0, 30, 0);
    }
  }

  out.unlockedBlueprints = Array.isArray(raw.unlockedBlueprints)
    ? [...new Set(raw.unlockedBlueprints
        .filter((x) => typeof x === 'string')
        .map((x) => (x.startsWith('contraption:') ? blueprintKey('con', x.slice('contraption:'.length)) : x)))]
    : [];
  out.codexFusions = Array.isArray(raw.codexFusions) ? [...new Set(raw.codexFusions.filter((x) => typeof x === 'string'))] : [];
  out.unlockedSkins = Array.isArray(raw.unlockedSkins) ? [...new Set(['copper_pip', ...raw.unlockedSkins.filter((x) => typeof x === 'string')])] : ['copper_pip'];
  out.equippedSkin = typeof raw.equippedSkin === 'string' && out.unlockedSkins.includes(raw.equippedSkin) ? raw.equippedSkin : 'copper_pip';

  if (raw.dailyBest && typeof raw.dailyBest === 'object') {
    for (const k of Object.keys(raw.dailyBest)) {
      if (typeof raw.dailyBest[k] === 'number' && Number.isFinite(raw.dailyBest[k])) {
        out.dailyBest[k] = Math.max(0, Math.floor(raw.dailyBest[k]));
      }
    }
  }

  out.streakDay = clampInt(raw.streakDay, 0, 7, 0);
  out.lastClaimUtc = typeof raw.lastClaimUtc === 'string' ? raw.lastClaimUtc : '';
  out.airdropReady = !!raw.airdropReady;
  out.airdropRunsSince = clampInt(raw.airdropRunsSince, 0, 100, 0);
  out.guaranteedBlueprintOrb = typeof raw.guaranteedBlueprintOrb === 'string' ? raw.guaranteedBlueprintOrb : null;
  out.guaranteedBlueprintCon = typeof raw.guaranteedBlueprintCon === 'string' ? raw.guaranteedBlueprintCon : null;

  if (raw.settings && typeof raw.settings === 'object') {
    out.settings.lang = normalizeLang(raw.settings.lang);
    out.settings.sfxVol = clampNum(raw.settings.sfxVol, 0, 1, 0.75);
    out.settings.musicVol = clampNum(raw.settings.musicVol, 0, 1, 0.55);
    out.settings.muted = !!raw.settings.muted;
    out.settings.preMuteSfxVol = clampNum(raw.settings.preMuteSfxVol, 0, 1, out.settings.sfxVol > 0 ? out.settings.sfxVol : 0.75);
    out.settings.preMuteMusicVol = clampNum(raw.settings.preMuteMusicVol, 0, 1, out.settings.musicVol > 0 ? out.settings.musicVol : 0.55);
    out.settings.reducedMotion = !!raw.settings.reducedMotion;
    out.settings.aimStyle = raw.settings.aimStyle === 'slingshot' ? 'slingshot' : 'direct';
    out.settings.colorblind = !!raw.settings.colorblind;
    out.settings.showDamageNumbers = raw.settings.showDamageNumbers !== false;
    out.settings.fastAutoTurbo = !!raw.settings.fastAutoTurbo;
  }

  return out;
}

function clampInt(val, lo, hi, fallback) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(lo, Math.min(hi, Math.floor(val)));
}

function clampNum(val, lo, hi, fallback) {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(lo, Math.min(hi, val));
}

export function safeParseJson(str) {
  if (!str || typeof str !== 'string') return null;
  try {
    return JSON.parse(str);
  } catch {
    return null;
  }
}

export function mergeMeta(cloudRaw, localRaw) {
  const cloud = sanitizeMeta(cloudRaw);
  const local = sanitizeMeta(localRaw);

  if (!cloudRaw && !localRaw) return createDefaultMeta();
  if (!cloudRaw) return local;
  if (!localRaw) return cloud;

  const merged = createDefaultMeta();
  merged.highestVaultUnlocked = Math.max(cloud.highestVaultUnlocked, local.highestVaultUnlocked);
  merged.clearedVaults = [...new Set([...cloud.clearedVaults, ...local.clearedVaults])].sort((a, b) => a - b);
  merged.maxOverdriveDepth = Math.max(cloud.maxOverdriveDepth, local.maxOverdriveDepth);

  for (const k of Object.keys(merged.upgrades)) {
    merged.upgrades[k] = Math.max(cloud.upgrades[k], local.upgrades[k]);
  }

  merged.unlockedBlueprints = [...new Set([...cloud.unlockedBlueprints, ...local.unlockedBlueprints])];
  merged.codexFusions = [...new Set([...cloud.codexFusions, ...local.codexFusions])];
  merged.unlockedSkins = [...new Set([...cloud.unlockedSkins, ...local.unlockedSkins])];

  const allDates = new Set([...Object.keys(cloud.dailyBest), ...Object.keys(local.dailyBest)]);
  for (const d of allDates) {
    merged.dailyBest[d] = Math.max(cloud.dailyBest[d] || 0, local.dailyBest[d] || 0);
  }

  // Newer updatedAt wins for gold, streakDay, lastClaimUtc, settings; tie-break favors higher gold
  const cloudNewer = cloud.updatedAt > local.updatedAt || (cloud.updatedAt === local.updatedAt && cloud.gold >= local.gold);
  const newer = cloudNewer ? cloud : local;
  merged.updatedAt = Math.max(cloud.updatedAt, local.updatedAt);
  merged.gold = newer.gold;
  merged.streakDay = newer.streakDay;
  merged.lastClaimUtc = newer.lastClaimUtc;
  merged.equippedSkin = merged.unlockedSkins.includes(newer.equippedSkin) ? newer.equippedSkin : 'copper_pip';
  merged.airdropReady = newer.airdropReady;
  merged.airdropRunsSince = newer.airdropRunsSince;
  merged.guaranteedBlueprintOrb = newer.guaranteedBlueprintOrb;
  merged.guaranteedBlueprintCon = newer.guaranteedBlueprintCon;
  merged.settings = { ...newer.settings };

  return merged;
}

export async function loadAndMergeSave(sdk) {
  let localRaw = null;
  try {
    if (typeof localStorage !== 'undefined') {
      localRaw = safeParseJson(localStorage.getItem(SAVE_KEY));
    }
  } catch {
    localRaw = null;
  }

  let cloudRaw = null;
  if (sdk && sdk.hasCloudData()) {
    try {
      const str = await sdk.getData(SAVE_KEY);
      cloudRaw = safeParseJson(str);
    } catch {
      cloudRaw = null;
    }
  }

  const merged = mergeMeta(cloudRaw, localRaw);
  await persistSave(sdk, merged);
  return merged;
}

export async function persistSave(sdk, meta) {
  meta.updatedAt = Date.now();
  const json = JSON.stringify(meta);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SAVE_KEY, json);
    }
  } catch {
    // Ignore storage quota errors
  }
  if (sdk && sdk.hasCloudData()) {
    try {
      await sdk.setData(SAVE_KEY, json);
    } catch {
      // Ignore transient cloud sync errors
    }
  }
}
