#!/usr/bin/env node
// Headless Multi-Bot Combat & Economy Progression Simulator for Pinball Heist (P0-4)

const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');

async function loadModules() {
  const imp = (rel) => import(pathToFileURL(path.join(ROOT, 'src', rel)).href);
  const config = await imp('config.js');
  const physics = await imp('physics.js');
  const combat = await imp('combat.js');
  const heist = await imp('heist.js');
  const meta = await imp('meta.js');
  const rng = await imp('rng.js');
  const vfx = await imp('vfx.js');
  return { config, physics, combat, heist, meta, rng, vfx };
}

const noopSound = {
  playOvercharge: () => {},
  playExplosion: () => {},
  playBounce: () => {},
  playContraption: () => {},
  playFeverStart: () => {},
  playFlipper: () => {},
  playLaunch: () => {},
  playBossShatter: () => {},
};

function createHeadlessState(mods, worldId, metaObj, seed) {
  const { heist, meta, rng, vfx } = mods;
  const state = {
    uidCounter: 1,
    world: worldId,
    wave: 1,
    overdriveDepth: 1,
    overdriveMult: 1,
    turnInWave: 0,
    waveCleared: false,
    isDaily: false,
    mutators: new Set(),
    rng: rng.mulberry32(seed),
    meta: metaObj,
    volley: meta.getStartingVolley(metaObj),
    launchQueue: [],
    launchTimer: 0,
    orbs: [],
    enemies: [],
    contraptions: [],
    pendingContraption: null,
    pendingContraptions: [],
    runGold: 0,
    safeDepth1Gold: 0,
    combo: 0,
    maxCombo: 0,
    overchargePeak: 1,
    fever: 0,
    feverTimer: 0,
    shotTime: 0,
    hitstop: 0,
    isMobile: false,
    tumblersHitThisShot: new Set(),
    flipper: {
      activeTimer: 0,
      elapsed: 0,
      bufferTimer: 0,
      dryCd: 0,
      flipCd: 0,
      feverFlipsLeft: 0,
      charges: meta.getMaxFlipCharges(metaObj),
      maxCharges: meta.getMaxFlipCharges(metaObj),
    },
    vfx: vfx.createVfxPool(true),
    sound: noopSound,
  };
  state.contraptions.push(heist.createContraption('prism', 3, 4, ++state.uidCounter));
  heist.spawnWave(state, 1);
  return state;
}

function pickAimAngle(state, rngFn, ARENA, PHYSICS) {
  const minRad = (PHYSICS.MIN_AIM_DEG * Math.PI) / 180;
  // Blend realistic player aim (aim toward an enemy with jitter) and bank shots
  if (state.enemies.length > 0 && rngFn() < 0.7) {
    const target = state.enemies[Math.floor(rngFn() * state.enemies.length)];
    const tx = target.x + target.w / 2;
    const ty = target.y + target.h / 2;
    const base = Math.atan2(ty - ARENA.CANNON_Y, tx - ARENA.CANNON_X);
    const jitter = (rngFn() - 0.5) * 0.24;
    return Math.max(-Math.PI + minRad, Math.min(-minRad, base + jitter));
  }
  return -Math.PI + minRad + 0.15 + rngFn() * (Math.PI - 2 * minRad - 0.30);
}

function triggerBotFlip(state, mods) {
  const { ARENA, PHYSICS } = mods.config;
  if (typeof mods.combat.tryActivateFlipper === 'function') {
    return mods.combat.tryActivateFlipper(state);
  }
  const hasOrbInZone = state.orbs.some(
    (o) => o.y >= PHYSICS.DRY_FLIP_Y && o.x >= ARENA.FLIP_LEFT_X0 - 30 && o.x <= ARENA.FLIP_RIGHT_X1 + 30
  );
  if (!hasOrbInZone) return false;
  if (state.flipper.charges <= 0 && state.feverTimer <= 0) return false;
  if (state.feverTimer <= 0) {
    state.flipper.charges = Math.max(0, state.flipper.charges - 1);
  }
  state.flipper.activeTimer = PHYSICS.FLIP_SWEEP_TIME;
  state.flipper.elapsed = 0;
  state.flipper.bufferTimer = PHYSICS.FLIP_BUFFER_TIME;
  return true;
}

function simulateRun(mods, worldId, metaObj, botType, seed) {
  const { config, physics, combat, heist, meta } = mods;
  const { ARENA, PHYSICS } = config;
  const state = createHeadlessState(mods, worldId, metaObj, seed);
  const botRng = mods.rng.mulberry32(seed * 7919 + 13);

  const shotsPerWave = [0, 0, 0, 0, 0];
  let totalShots = 0;
  let cleared = false;
  let critFlips = 0;
  let goodFlips = 0;
  let maxWaveReached = 1;

  for (let wave = 1; wave <= 5; wave++) {
    maxWaveReached = wave;
    if (wave > 1) {
      heist.spawnWave(state, wave);
    }

    let breached = false;
    while (state.enemies.length > 0 && !breached && shotsPerWave[wave - 1] < 40) {
      shotsPerWave[wave - 1]++;
      totalShots++;

      const angle = pickAimAngle(state, botRng, ARENA, PHYSICS);
      state.launchQueue = [...state.volley];
      state.launchTimer = 0;
      state.shotTime = 0;
      state.combo = 0;
      state.tumblersHitThisShot = new Set();
      state.flipper.maxCharges = meta.getMaxFlipCharges(state.meta);
      state.flipper.charges = state.flipper.maxCharges;
      state.flipper.activeTimer = 0;
      state.flipper.elapsed = 0;
      state.flipper.dryCd = 0;
      state.flipper.flipCd = 0;

      let flipsUsedThisShot = 0;
      const dt = PHYSICS.DT;
      const maxSteps = Math.ceil((PHYSICS.MAX_FLIGHT_TIME + 4.0) / dt);

      for (let step = 0; step < maxSteps; step++) {
        state.shotTime += dt;
        if (state.feverTimer > 0) state.feverTimer = Math.max(0, state.feverTimer - dt);
        combat.stepPlasmaTrails(state, dt);

        if (state.flipper.dryCd > 0) state.flipper.dryCd = Math.max(0, state.flipper.dryCd - dt);
        if (state.flipper.flipCd > 0) state.flipper.flipCd = Math.max(0, state.flipper.flipCd - dt);
        if (state.flipper.activeTimer > 0) {
          state.flipper.activeTimer = Math.max(0, state.flipper.activeTimer - dt);
          state.flipper.elapsed += dt;
        }

        if (state.launchQueue.length > 0) {
          state.launchTimer -= dt;
          if (state.launchTimer <= 0) {
            const orbType = state.launchQueue.shift();
            state.launchTimer = PHYSICS.LAUNCH_CADENCE;
            combat.spawnOrb(
              state,
              orbType,
              ARENA.CANNON_X,
              ARENA.CANNON_Y,
              Math.cos(angle) * PHYSICS.BASE_SPEED,
              Math.sin(angle) * PHYSICS.BASE_SPEED
            );
          }
        }

        // Bot flipper policy
        if (botType === 'normal-2flip' && flipsUsedThisShot < 2 && state.flipper.activeTimer <= 0) {
          // Early/normal human reaction: trigger when an orb approaches the upper catch lip (y=540..556)
          const hasApproaching = state.orbs.some(
            (o) => !o.recalling && !o.justFlipped && o.vy > 0 && o.y >= PHYSICS.DRY_FLIP_Y && o.y <= 556 &&
              o.x >= ARENA.FLIP_LEFT_X0 - 10 && o.x <= ARENA.FLIP_RIGHT_X1 + 10
          );
          if (hasApproaching && triggerBotFlip(state, mods)) {
            flipsUsedThisShot++;
          }
        } else if (botType === 'crit-fever-spam' && state.flipper.activeTimer <= 0) {
          const canNormalCrit = flipsUsedThisShot < 2;
          const canFeverSpam = state.feverTimer > 0;
          if (canNormalCrit || canFeverSpam) {
            const hasInSweetSpot = state.orbs.some(
              (o) => !o.recalling && !o.justFlipped && o.vy > 0 && o.y >= 655 && o.y <= 725 &&
                o.x >= ARENA.FLIP_LEFT_X0 - 10 && o.x <= ARENA.FLIP_RIGHT_X1 + 10
            );
            if (hasInSweetSpot && triggerBotFlip(state, mods)) {
              if (!canFeverSpam) flipsUsedThisShot++;
            }
          }
        }

        physics.stepOrbsPhysics(state, dt, {
          onOrbHitEnemy: (orb, enemy, nx, ny) => {
            combat.processOrbEnemyImpact(state, orb, enemy, nx, ny);
            state.maxCombo = Math.max(state.maxCombo, state.combo);
          },
          onOrbHitWall: () => {},
          onOrbHitContraption: (orb, con) => {
            combat.processOrbContraptionImpact(state, orb, con);
          },
          onFlipperHit: (orb, isCrit, dmgMult) => {
            if (isCrit) critFlips++;
            else goodFlips++;
            if (typeof combat.applyFlipperHitToOrb === 'function') {
              combat.applyFlipperHitToOrb(state, orb, isCrit, dmgMult);
            } else {
              orb.flipMult = Math.max(orb.flipMult, dmgMult);
              if (isCrit) combat.addFever(state, PHYSICS.CRIT_FLIP_FEVER);
            }
          },
          onStickTick: (orb) => combat.processStickDamageTick(state, orb),
          onStickEnd: (orb) => combat.fireInfernoSparkBurst(state, orb),
          onOrbReturned: () => {},
        });

        state.enemies = state.enemies.filter((e) => e.hp > 0);
        if (state.enemies.length === 0) break;
        if (state.orbs.length === 0 && state.launchQueue.length === 0) break;
      }

      if (state.enemies.length === 0) {
        state.orbs = [];
        state.launchQueue = [];
        heist.awardWaveClearBonus(state);
        break;
      }

      // End of shot: advance turn
      state.orbs = [];
      state.launchQueue = [];
      breached = heist.advanceTurn(state);
      if (state.enemies.length === 0) {
        heist.awardWaveClearBonus(state);
        break;
      }
    }

    if (breached || state.enemies.length > 0) {
      cleared = false;
      break;
    }

    if (wave < 5) {
      const cards = heist.generateDraftCards(state);
      // Realistic player pick: Fusion > partner/random
      const pick = cards.find((c) => c.kind === 'fusion') || cards[Math.floor(botRng() * cards.length)];
      heist.applyDraftCard(state, pick);
      while (state.pendingContraption) {
        const spots = heist.getSweetSpotCells(state);
        if (spots.length > 0) {
          const s = spots[0];
          state.contraptions.push(heist.createContraption(state.pendingContraption, s.col, s.row, ++state.uidCounter));
        }
        if (Array.isArray(state.pendingContraptions) && state.pendingContraptions.length > 0) {
          state.pendingContraptions.shift();
          state.pendingContraption = state.pendingContraptions[0] || null;
        } else {
          state.pendingContraption = null;
        }
      }
    } else {
      cleared = true;
    }
  }

  return {
    cleared,
    totalShots,
    shotsPerWave,
    bossShots: shotsPerWave[4],
    gold: cleared ? state.runGold : state.safeDepth1Gold,
    maxWaveReached,
    critFlips,
    goodFlips,
  };
}

function buyBestUpgrades(mods, metaObj) {
  const { WORKSHOP_UPGRADES, ORBS, CONTRAPTIONS, blueprintKey } = mods.config;
  const { getUpgradeCost, buyUpgrade, unlockBlueprint } = mods.meta;
  let boughtCount = 0;

  while (true) {
    const options = [];
    for (const up of WORKSHOP_UPGRADES) {
      const lv = metaObj.upgrades[up.id] || 0;
      const cost = getUpgradeCost(up.id, lv);
      if (Number.isFinite(cost) && cost <= metaObj.gold) {
        options.push({ kind: 'upgrade', id: up.id, cost, priority: up.id === 'laser' ? 1 : 0 });
      }
    }
    for (const c of Object.values(CONTRAPTIONS)) {
      if (c.cost > 0 && c.unlockTier <= metaObj.highestVaultUnlocked && !metaObj.unlockedBlueprints.includes(blueprintKey('con', c.id)) && c.cost <= metaObj.gold) {
        options.push({ kind: 'con', id: c.id, cost: c.cost, priority: 0 });
      }
    }
    for (const o of Object.values(ORBS)) {
      if (o.cost > 0 && o.unlockTier <= metaObj.highestVaultUnlocked && !metaObj.unlockedBlueprints.includes(blueprintKey('orb', o.id)) && o.cost <= metaObj.gold) {
        options.push({ kind: 'orb', id: o.id, cost: o.cost, priority: 0 });
      }
    }
    if (options.length === 0) break;
    options.sort((a, b) => (a.priority - b.priority) || (a.cost - b.cost));
    const pick = options[0];
    let ok = false;
    if (pick.kind === 'upgrade') ok = buyUpgrade(metaObj, pick.id);
    else ok = unlockBlueprint(metaObj, pick.kind, pick.id);
    if (!ok) break;
    boughtCount++;
  }
  return boughtCount;
}

function evalZeroUpgradeMatrix(mods, runsPerCell = 30) {
  const bots = ['no-flip', 'normal-2flip', 'crit-fever-spam'];
  const results = {};

  for (const bot of bots) {
    results[bot] = {};
    for (const worldId of [1, 2, 3]) {
      let clears = 0;
      let sumGold = 0;
      let sumShots = 0;
      let sumBossShotsCleared = 0;
      const waveSums = [0, 0, 0, 0, 0];
      const waveCounts = [0, 0, 0, 0, 0];

      for (let i = 0; i < runsPerCell; i++) {
        const metaObj = mods.meta.createDefaultMeta();
        const r = simulateRun(mods, worldId, metaObj, bot, worldId * 10000 + i * 37 + 1);
        if (r.cleared) {
          clears++;
          sumBossShotsCleared += r.bossShots;
        }
        sumGold += r.gold;
        sumShots += r.totalShots;
        for (let w = 0; w < 5; w++) {
          if (r.shotsPerWave[w] > 0) {
            waveSums[w] += r.shotsPerWave[w];
            waveCounts[w]++;
          }
        }
      }

      results[bot][worldId] = {
        clearRate: clears / runsPerCell,
        clears,
        runs: runsPerCell,
        avgGold: Math.round(sumGold / runsPerCell),
        avgShots: +(sumShots / runsPerCell).toFixed(2),
        avgBossShots: clears > 0 ? +(sumBossShotsCleared / clears).toFixed(2) : (waveCounts[4] > 0 ? +(waveSums[4] / waveCounts[4]).toFixed(2) : 0),
        shotsByWave: waveSums.map((s, w) => (waveCounts[w] > 0 ? +(s / waveCounts[w]).toFixed(1) : 0)),
      };
    }
  }
  return results;
}

function evalProgressionCampaigns(mods, botType, campaigns = 25, maxRuns = 16) {
  const firstClear = { 1: [], 2: [], 3: [] };
  let totalDeadRuns = 0;
  let totalCampaignRuns = 0;
  let maxSingleRunPurchases = 0;
  const runGoldByVault = { 1: [], 2: [], 3: [] };

  for (let c = 0; c < campaigns; c++) {
    const metaObj = mods.meta.createDefaultMeta();
    const seenClear = { 1: false, 2: false, 3: false };

    for (let runNum = 1; runNum <= maxRuns; runNum++) {
      const worldId = metaObj.highestVaultUnlocked;
      const r = simulateRun(mods, worldId, metaObj, botType, c * 100000 + runNum * 131 + worldId);
      metaObj.gold += r.gold;
      runGoldByVault[worldId].push(r.gold);

      if (r.cleared) {
        if (!seenClear[worldId]) {
          seenClear[worldId] = true;
          firstClear[worldId].push(runNum);
        }
        if (!metaObj.clearedVaults.includes(worldId)) metaObj.clearedVaults.push(worldId);
        metaObj.highestVaultUnlocked = Math.min(3, Math.max(metaObj.highestVaultUnlocked, worldId + 1));
      }

      const bought = buyBestUpgrades(mods, metaObj);
      maxSingleRunPurchases = Math.max(maxSingleRunPurchases, bought);
      if (runNum <= 10) {
        totalCampaignRuns++;
        if (bought === 0) totalDeadRuns++;
      }

      if (seenClear[3] && runNum >= 10) break;
    }
  }

  const avg = (arr) => (arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : null);
  const median = (arr) => {
    if (!arr.length) return null;
    const s = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return s.length % 2 ? s[mid] : +((s[mid - 1] + s[mid]) / 2).toFixed(2);
  };

  return {
    botType,
    campaigns,
    v1FirstClearAvg: avg(firstClear[1]),
    v2FirstClearAvg: avg(firstClear[2]),
    v3FirstClearAvg: avg(firstClear[3]),
    v3FirstClearMedian: median(firstClear[3]),
    v3ClearCampaignPct: Math.round((firstClear[3].length / campaigns) * 100),
    deadRunRate: +((totalDeadRuns / Math.max(1, totalCampaignRuns)) * 100).toFixed(1),
    totalDeadRuns,
    maxSingleRunPurchases,
    avgGoldV1: Math.round(avg(runGoldByVault[1]) || 0),
    avgGoldV2: Math.round(avg(runGoldByVault[2]) || 0),
    avgGoldV3: Math.round(avg(runGoldByVault[3]) || 0),
  };
}

async function main() {
  const mods = await loadModules();
  const enforce = !process.argv.includes('--no-assert');
  const runs = Number(process.env.BAL_RUNS || 25);

  console.log(`\n=== PINBALL HEIST BALANCE SIM (${runs} runs/cell, 25 progression campaigns) ===\n`);

  const zero = evalZeroUpgradeMatrix(mods, runs);
  for (const bot of ['no-flip', 'normal-2flip', 'crit-fever-spam']) {
    console.log(`[Zero Upgrades] Bot: ${bot}`);
    for (const w of [1, 2, 3]) {
      const r = zero[bot][w];
      console.log(
        `  Vault ${w}: clear=${(r.clearRate * 100).toFixed(0)}% (${r.clears}/${r.runs}) | ` +
        `shots/wave=[${r.shotsByWave.join(', ')}] | boss=${r.avgBossShots} | gold=${r.avgGold} G`
      );
    }
  }

  console.log('\n[Multi-Run Economy Progression]');
  const progNormal = evalProgressionCampaigns(mods, 'normal-2flip', 25, 16);
  const progNoFlip = evalProgressionCampaigns(mods, 'no-flip', 15, 16);
  const progSpam = evalProgressionCampaigns(mods, 'crit-fever-spam', 15, 16);

  for (const p of [progNoFlip, progNormal, progSpam]) {
    console.log(
      `  ${p.botType.padEnd(16)} | First Clear V1=${p.v1FirstClearAvg} V2=${p.v2FirstClearAvg} V3=${p.v3FirstClearAvg} (med=${p.v3FirstClearMedian}, ${p.v3ClearCampaignPct}% cleared) | ` +
      `deadRuns=${p.totalDeadRuns} (${p.deadRunRate}%) | maxBuy/run=${p.maxSingleRunPurchases} | avgG V1/V2/V3=${p.avgGoldV1}/${p.avgGoldV2}/${p.avgGoldV3}`
    );
  }

  const failures = [];
  const baseV1 = zero['normal-2flip'][1];
  const baseV2 = zero['normal-2flip'][2];
  const baseV3 = zero['normal-2flip'][3];
  const noFlipV1 = zero['no-flip'][1];

  if (baseV1.clearRate < 0.85) failures.push(`Baseline V1 zero-upgrade clear ${(baseV1.clearRate * 100).toFixed(0)}% < 85%`);
  if (baseV1.avgBossShots < 3.0 || baseV1.avgBossShots > 5.0) failures.push(`Baseline V1 boss shots ${baseV1.avgBossShots} outside [3.0, 5.0]`);
  if (baseV2.clearRate < 0.30 || baseV2.clearRate > 0.60) failures.push(`Baseline V2 zero-upgrade clear ${(baseV2.clearRate * 100).toFixed(0)}% outside [30%, 60%]`);
  if (baseV3.clearRate > 0.10) failures.push(`Baseline V3 zero-upgrade clear ${(baseV3.clearRate * 100).toFixed(0)}% > 10%`);
  if (noFlipV1.clearRate < 0.60) failures.push(`No-flip V1 zero-upgrade clear ${(noFlipV1.clearRate * 100).toFixed(0)}% < 60%`);
  if (progNormal.v3FirstClearAvg === null || progNormal.v3FirstClearAvg < 6.0 || progNormal.v3FirstClearAvg > 10.0) {
    failures.push(`Normal progression first V3 clear ${progNormal.v3FirstClearAvg} outside [6, 10]`);
  }
  if (progNormal.totalDeadRuns > 0) {
    failures.push(`Dead runs > 0 (${progNormal.totalDeadRuns} dead runs in runs 1-10)`);
  }
  if (progNormal.maxSingleRunPurchases >= 12) {
    failures.push(`Single run bought too much of shop (${progNormal.maxSingleRunPurchases} purchases in 1 run)`);
  }

  console.log('');
  if (failures.length > 0) {
    console.log('[balance] TARGET CHECKS FAILED:');
    for (const f of failures) console.log(`  - ${f}`);
    if (enforce) process.exit(1);
  } else {
    console.log('[balance] ALL P0-4 BALANCE & ECONOMY TARGETS PASSED!');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
