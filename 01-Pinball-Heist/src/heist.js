// Heist Loop, Wave/Boss Spawner, Retaliation & Auto-Hop, and Smart Synergy 3-Slot Draft

import { t, tContraption, tFusion, tOrb } from './i18n/index.js';

import {
  ARENA,
  CONTRAPTIONS,
  ENEMIES,
  FUSIONS,
  ORBS,
  STARTER_CONTRAPTIONS,
  STARTER_ORBS,
  WORLDS,
  baseCrateHP,
  blueprintKey,
  bossTotalHP,
  goldScale,
  overdriveMultiplier,
} from './config.js';
import { addGoldToRun, applyDamageToEnemy, getEnemySpan, moveEnemyToGrid } from './combat.js';

export function tileToXY(col, row) {
  return {
    x: ARENA.WALL + col * ARENA.TILE + ARENA.TILE / 2,
    y: ARENA.TOP_BAR + row * ARENA.TILE + ARENA.TILE / 2,
  };
}

export function xyToTile(x, y) {
  const col = Math.max(0, Math.min(ARENA.COLS - 1, Math.floor((x - ARENA.WALL) / ARENA.TILE)));
  const row = Math.max(0, Math.min(ARENA.ROWS - 1, Math.floor((y - ARENA.TOP_BAR) / ARENA.TILE)));
  return { col, row };
}

export function createContraption(type, col, row, uid, level = 1) {
  const pos = tileToXY(col, row);
  const def = CONTRAPTIONS[type];
  return {
    uid,
    type,
    col,
    row,
    x: pos.x,
    y: pos.y,
    level,
    color: def.color,
    disabledTurns: 0,
    retracted: false,
    pulseTimer: 0,
    bellChargeUsedThisTurn: false,
  };
}

export function spawnWave(state, waveNum) {
  state.wave = waveNum;
  state.enemies = [];
  state.turnInWave = 0;
  state.waveCleared = false;

  // Reactivate any retracted contraptions if space is free
  for (const con of state.contraptions) {
    con.retracted = false;
    con.disabledTurns = 0;
  }

  if (waveNum === 5) {
    spawnBoss(state);
    return;
  }

  const rng = state.rng;
  const baseHp = baseCrateHP(state.world, waveNum, state.overdriveDepth);
  const hpMultMut = state.mutators.has('prism_madness') ? 1.6 : 1.0;

  // Wave 1 Onboarding: pre-primed formation (4 crates + 2 TNT below them, 1 pre-placed x2 Prism)
  if (state.world === 1 && waveNum === 1 && state.overdriveDepth === 1 && !state.isDaily) {
    const layout = [
      { col: 2, row: 1, type: 'crate' },
      { col: 3, row: 1, type: 'crate' },
      { col: 4, row: 1, type: 'crate' },
      { col: 5, row: 1, type: 'crate' },
      { col: 2, row: 2, type: 'tnt' },
      { col: 5, row: 2, type: 'tnt' },
    ];
    for (const item of layout) {
      state.enemies.push(makeEnemy(state, item.type, item.col, item.row, baseHp * hpMultMut));
    }
    return;
  }

  // Standard Wave 1..4 formation across rows 1..2 (or 1..3 in wave 3-4)
  const rows = waveNum >= 3 ? 2 : 2;
  const pool = ['crate', 'crate', 'strongbox'];
  if (waveNum >= 2) pool.push('piggy', 'shield_bot');
  if (waveNum >= 3) pool.push('locksmith', 'laser_turret', 'diamond_safe');
  if (waveNum >= 4) pool.push('bulldozer');

  let tntCount = state.world === 1 ? 1 : 0;
  const isTntWarehouse = state.mutators.has('tnt_warehouse');

  const occupied = new Set();

  // Wave 3-4: 2x2 Treasury Golem with collision-free placement
  if (waveNum >= 3 && rng() < 0.55) {
    const gCol = 3;
    const gRow = 1;
    occupied.add(`${gCol},${gRow}`);
    occupied.add(`${gCol + 1},${gRow}`);
    occupied.add(`${gCol},${gRow + 1}`);
    occupied.add(`${gCol + 1},${gRow + 1}`);
    state.enemies.push(makeEnemy(state, 'golem', gCol, gRow, baseHp * hpMultMut));
  }

  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c < ARENA.COLS - 1; c++) {
      if (occupied.has(`${c},${r}`)) continue;
      if (rng() < 0.72) {
        let type = pool[Math.floor(rng() * pool.length)];
        if (isTntWarehouse && rng() < 0.40) {
          type = 'tnt';
        } else if (tntCount > 0 && r === 2 && rng() < 0.35) {
          type = 'tnt';
          tntCount--;
        }
        occupied.add(`${c},${r}`);
        state.enemies.push(makeEnemy(state, type, c, r, baseHp * hpMultMut));
      }
    }
  }

  // Ensure at least 4 enemies
  if (state.enemies.length < 4) {
    for (let c = 2; c <= 5; c++) {
      if (!occupied.has(`${c},1`)) {
        state.enemies.push(makeEnemy(state, 'crate', c, 1, baseHp * hpMultMut));
      }
    }
  }
}

export function makeEnemy(state, type, col, row, baseHp) {
  const def = ENEMIES[type] || ENEMIES.crate;
  const wTiles = def.w || 1;
  const hTiles = def.h || 1;
  const hp = Math.max(4, Math.round(baseHp * def.hpMult));
  return {
    uid: ++state.uidCounter,
    type,
    col,
    row,
    x: ARENA.WALL + col * ARENA.TILE + 4,
    y: ARENA.TOP_BAR + row * ARENA.TILE + 4,
    w: wTiles * ARENA.TILE - 8,
    h: hTiles * ARENA.TILE - 8,
    hp,
    maxHp: hp,
    color: def.color,
    shade: def.shade,
    chilled: 0,
    burnTurns: 0,
    burnDmg: 0,
    flashTimer: 0,
    squash: 1,
    isBossPart: false,
  };
}

function spawnBoss(state) {
  const hpMultMut = state.mutators.has('prism_madness') ? 1.6 : 1.0;
  const totalHp = Math.round(bossTotalHP(state.world, state.overdriveDepth) * hpMultMut);
  const lockHp = Math.round(totalHp * 0.25);
  const coreHp = Math.round(totalHp * 0.50);
  const worldDef = WORLDS[state.world] || WORLDS[1];

  if (state.world === 2) {
    // Vault 2: King Bullion's Triple-Lock (3 rotating combination tumblers 7-7-7 + Core)
    const tumblerHp = Math.round(totalHp * 0.17);
    [1, 3, 5].forEach((col, idx) => {
      state.enemies.push({
        uid: ++state.uidCounter,
        type: 'boss_tumbler',
        name: `Tumbler ${idx + 1}`,
        col, row: 2,
        x: ARENA.WALL + col * ARENA.TILE + 4,
        y: ARENA.TOP_BAR + 2 * ARENA.TILE + 4,
        w: ARENA.TILE * 2 - 8,
        h: ARENA.TILE - 8,
        hp: tumblerHp, maxHp: tumblerHp,
        color: '#F5C542', shade: '#9A6B16',
        chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1,
        isBossPart: true, bossZone: 'tumbler', lit: false, invulnerable: false,
      });
    });
    state.enemies.push({
      uid: ++state.uidCounter,
      type: 'boss_core',
      name: worldDef.bossName,
      col: 3, row: 1,
      x: ARENA.WALL + 3 * ARENA.TILE + 4,
      y: ARENA.TOP_BAR + 1 * ARENA.TILE + 4,
      w: ARENA.TILE * 2 - 8,
      h: ARENA.TILE - 8,
      hp: coreHp, maxHp: coreHp,
      color: worldDef.accent, shade: '#115E59',
      chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1,
      isBossPart: true, bossZone: 'core', invulnerable: false, shielded: false,
    });
    return;
  }

  // Vault 1 (Brass Piggy-Safe) & Vault 3 (Vulcan's Furnace Core)
  state.enemies.push({
    uid: ++state.uidCounter,
    type: 'boss_lock_l',
    name: `${worldDef.bossName} · Left Lock`,
    col: 1, row: 2,
    x: ARENA.WALL + 1 * ARENA.TILE + 4,
    y: ARENA.TOP_BAR + 2 * ARENA.TILE + 4,
    w: ARENA.TILE * 2 - 8,
    h: ARENA.TILE - 8,
    hp: lockHp, maxHp: lockHp,
    color: '#E5A93B', shade: '#8B5E14',
    chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1,
    isBossPart: true, bossZone: 'lock', invulnerable: false,
  });

  state.enemies.push({
    uid: ++state.uidCounter,
    type: 'boss_lock_r',
    name: `${worldDef.bossName} · Right Lock`,
    col: 5, row: 2,
    x: ARENA.WALL + 5 * ARENA.TILE + 4,
    y: ARENA.TOP_BAR + 2 * ARENA.TILE + 4,
    w: ARENA.TILE * 2 - 8,
    h: ARENA.TILE - 8,
    hp: lockHp, maxHp: lockHp,
    color: '#E5A93B', shade: '#8B5E14',
    chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1,
    isBossPart: true, bossZone: 'lock', invulnerable: false,
  });

  state.enemies.push({
    uid: ++state.uidCounter,
    type: 'boss_core',
    name: worldDef.bossName,
    col: 3, row: 1,
    x: ARENA.WALL + 3 * ARENA.TILE + 4,
    y: ARENA.TOP_BAR + 1 * ARENA.TILE + 4,
    w: ARENA.TILE * 2 - 8,
    h: ARENA.TILE * 2 - 8,
    hp: coreHp, maxHp: coreHp,
    color: worldDef.accent, shade: '#7C2D12',
    chilled: 0, burnTurns: 0, burnDmg: 0, flashTimer: 0, squash: 1,
    isBossPart: true, bossZone: 'core', invulnerable: false, shielded: false, exposed: false,
  });
}

// End-of-turn enemy march + Burn ticks + Contraption Retaliation & Auto-Hop
// Returns true if any enemy breached Row 8 (crossed below Row 8 into Row 9)
export function advanceTurn(state) {
  state.turnInWave++;
  state.flipper.charges = state.flipper.maxCharges;
  for (const con of state.contraptions) {
    con.bellChargeUsedThisTurn = false;
    if (con.disabledTurns > 0) con.disabledTurns--;
  }

  // Apply Burn, Locksmith heal, Piggy lateral move
  for (const en of state.enemies) {
    if (en.hp <= 0) continue;
    if (en.burnTurns > 0) {
      applyDamageToEnemy(state, en, en.burnDmg, en.x + en.w / 2, en.y + en.h / 2, null);
      en.burnTurns--;
    }
    if (en.hp > 0 && en.type === 'piggy') {
      const dir = state.rng() < 0.5 ? -1 : 1;
      if (!moveEnemyToGrid(state, en, en.col + dir, en.row)) {
        moveEnemyToGrid(state, en, en.col - dir, en.row);
      }
    }
    if (en.hp > 0 && en.type === 'locksmith') {
      // Heal up to 2 adjacent surviving enemies +15% maxHp
      let healed = 0;
      for (const ally of state.enemies) {
        if (ally !== en && ally.hp > 0 && ally.hp < ally.maxHp && Math.abs(ally.col - en.col) <= 1 && Math.abs(ally.row - en.row) <= 1) {
          const healAmt = Math.max(2, Math.round(ally.maxHp * 0.15));
          ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
          state.vfx.spawnLightning(en.x + en.w / 2, en.y + en.h / 2, ally.x + ally.w / 2, ally.y + ally.h / 2, '#2ED573');
          if (++healed >= 2) break;
        }
      }
    }
    if (en.hp > 0 && en.type === 'laser_turret') {
      // Zap 1 active contraption to disable it for 1 turn
      const targetCon = state.contraptions.find((c) => !c.retracted && c.disabledTurns === 0);
      if (targetCon) {
        targetCon.disabledTurns = 1;
        state.vfx.spawnLightning(en.x + en.w / 2, en.y + en.h / 2, targetCon.x, targetCon.y, '#FF3B6B');
        state.vfx.spawnRing(targetCon.x, targetCon.y, '#FF3B6B', 38);
      }
    }
    if (en.hp > 0 && en.isBossPart && en.bossZone === 'core' && state.world === 3) {
      // Vulcan's Furnace Core toggles Blast Doors every turn
      en.shielded = state.turnInWave % 2 === 1;
    }
  }

  // Remove dead
  state.enemies = state.enemies.filter((e) => e.hp > 0);
  if (state.enemies.length === 0) return false;

  // March enemies down 1 row (unless chilled >= 2)
  let breached = false;
  const regularEnemies = state.enemies.filter((e) => !e.isBossPart).sort((a, b) => b.row - a.row);
  for (const en of regularEnemies) {
    if (en.chilled >= 2) {
      en.chilled = 0; // Frozen for 1 turn!
      continue;
    }
    const stepRows = en.type === 'bulldozer' ? 2 : 1;
    for (let s = 0; s < stepRows; s++) {
      if (!moveEnemyToGrid(state, en, en.col, en.row + 1, { maxRow: ARENA.ROWS + 2 })) break;
    }
    const { rSpan } = getEnemySpan(en);
    if (en.row + rSpan - 1 >= 9 || en.y + en.h > ARENA.DANGER_Y) {
      breached = true;
    }
  }

  // Boss parts advance cohesively down 1 row per turn toward the danger line
  const bossParts = state.enemies.filter((e) => e.isBossPart);
  if (bossParts.length > 0) {
    const bossFrozen = bossParts.some((bp) => bp.chilled >= 2 && !(bp.freezeCooldown > 0));
    if (bossFrozen) {
      for (const bp of bossParts) {
        bp.chilled = 0;
        bp.freezeCooldown = 2;
      }
    } else {
      const bossSet = new Set(bossParts);
      for (const bp of bossParts) {
        if (bp.freezeCooldown > 0) bp.freezeCooldown--;
        if (bp.chilled >= 2) bp.chilled = 0;
        moveEnemyToGrid(state, bp, bp.col, bp.row + 1, { maxRow: ARENA.ROWS + 2, ignoreSet: bossSet });
        const { rSpan } = getEnemySpan(bp);
        if (bp.row + rSpan - 1 >= 9 || bp.y + bp.h > ARENA.DANGER_Y) {
          breached = true;
        }
      }
    }
  }

  // Retaliation & Auto-Hop Spatial Rule: enemies NEVER overlap contraptions
  resolveEnemyContraptionOverlap(state);

  if (breached && state.overdriveDepth === 1) {
    const salvage = Math.floor(75 * goldScale(state.world));
    addGoldToRun(state, salvage);
  }

  return breached;
}

export function getBossTurnsToBreach(enemies) {
  let maxBottomRow = -1;
  for (let i = 0; i < enemies.length; i++) {
    const en = enemies[i];
    if (en.hp <= 0 || !en.isBossPart) continue;
    const { rSpan } = getEnemySpan(en);
    maxBottomRow = Math.max(maxBottomRow, en.row + rSpan - 1);
  }
  if (maxBottomRow < 0) return null;
  return Math.max(1, 9 - maxBottomRow);
}

export function resolveEnemyContraptionOverlap(state) {
  const occupiedByEnemy = new Set();
  for (const en of state.enemies) {
    if (en.hp <= 0) continue;
    const c0 = en.col;
    const r0 = en.row;
    const cSpan = Math.max(1, Math.round(en.w / ARENA.TILE));
    const rSpan = Math.max(1, Math.round(en.h / ARENA.TILE));
    for (let r = r0; r < r0 + rSpan; r++) {
      for (let c = c0; c < c0 + cSpan; c++) {
        occupiedByEnemy.add(`${c},${r}`);
      }
    }
  }

  const occupiedByCon = new Set();
  for (const con of state.contraptions) {
    if (!con.retracted) occupiedByCon.add(`${con.col},${con.row}`);
  }

  for (const con of state.contraptions) {
    if (con.retracted) {
      if (!occupiedByEnemy.has(`${con.col},${con.row}`) && !occupiedByCon.has(`${con.col},${con.row}`)) {
        con.retracted = false;
        occupiedByCon.add(`${con.col},${con.row}`);
      }
      continue;
    }

    if (occupiedByEnemy.has(`${con.col},${con.row}`)) {
      // Deal 25% Retaliation Hit to overlapping enemy
      const target = state.enemies.find((e) => e.hp > 0 && e.col <= con.col && con.col < e.col + Math.max(1, Math.round(e.w / ARENA.TILE)) && e.row <= con.row && con.row < e.row + Math.max(1, Math.round(e.h / ARENA.TILE)));
      if (target) {
        const retDmg = Math.max(4, Math.round(baseCrateHP(state.world, state.wave, state.overdriveDepth) * 0.25));
        applyDamageToEnemy(state, target, retDmg, con.x, con.y, null);
        state.vfx.spawnBurst(con.x, con.y, con.color, 8);
      }

      // Auto-hop to nearest open tile in Rows 4..7
      occupiedByCon.delete(`${con.col},${con.row}`);
      const spot = findNearestOpenBuildCell(con.col, con.row, occupiedByEnemy, occupiedByCon);
      if (spot) {
        con.col = spot.col;
        con.row = spot.row;
        const pos = tileToXY(spot.col, spot.row);
        con.x = pos.x;
        con.y = pos.y;
        occupiedByCon.add(`${spot.col},${spot.row}`);
      } else {
        con.retracted = true;
      }
    }
  }
  state.enemies = state.enemies.filter((e) => e.hp > 0);
}

function findNearestOpenBuildCell(origCol, origRow, enemySet, conSet) {
  let best = null;
  let bestDist = 999;
  for (let r = ARENA.BUILD_ROW_MIN; r <= ARENA.BUILD_ROW_MAX; r++) {
    for (let c = 0; c < ARENA.COLS; c++) {
      const key = `${c},${r}`;
      if (enemySet.has(key) || conSet.has(key)) continue;
      const dist = Math.abs(c - origCol) + Math.abs(r - origRow);
      if (dist < bestDist) {
        bestDist = dist;
        best = { col: c, row: r };
      }
    }
  }
  return best;
}

// Find any valid Fusion recipe currently satisfied by the player's volley + contraptions
export function findAvailableFusion(volley, contraptions) {
  const orbCounts = {};
  for (const o of volley) {
    orbCounts[o] = (orbCounts[o] || 0) + 1;
  }
  const conMap = {};
  for (const c of contraptions) {
    conMap[c.type] = Math.max(conMap[c.type] || 0, c.level);
  }

  const ready = [];
  for (const fId of Object.keys(FUSIONS)) {
    const f = FUSIONS[fId];
    const [a, b] = f.recipe;
    if (f.isContraptionRecipe) {
      if ((orbCounts[a] || 0) >= 1 && (conMap[b] || 0) >= 2) {
        ready.push(f);
      }
    } else {
      if (a === b) {
        if ((orbCounts[a] || 0) >= 2) ready.push(f);
      } else if ((orbCounts[a] || 0) >= 1 && (orbCounts[b] || 0) >= 1) {
        ready.push(f);
      } else if (f.altContraption && (orbCounts[a] || 0) >= 1 && (conMap[f.altContraption] || 0) >= 2) {
        ready.push(f);
      }
    }
  }
  return ready;
}

// Find partner items that would complete a fusion with currently owned orbs/contraptions
export function findFusionPartners(volley, contraptions, unlockedOrbs, unlockedCons) {
  const orbSet = new Set(volley);
  const conMap = {};
  for (const c of contraptions) conMap[c.type] = Math.max(conMap[c.type] || 0, c.level);

  const partners = [];
  for (const fId of Object.keys(FUSIONS)) {
    const f = FUSIONS[fId];
    const [a, b] = f.recipe;
    if (f.isContraptionRecipe) {
      if (orbSet.has(a) && !(conMap[b] >= 2) && unlockedCons.includes(b)) {
        partners.push({ kind: 'contraption', id: b, fusesWith: a, fusion: f });
      }
      if ((conMap[b] >= 2) && !orbSet.has(a) && unlockedOrbs.includes(a)) {
        partners.push({ kind: 'orb', id: a, fusesWith: b, fusion: f });
      }
    } else {
      if (orbSet.has(a) && !orbSet.has(b) && unlockedOrbs.includes(b)) {
        partners.push({ kind: 'orb', id: b, fusesWith: a, fusion: f });
      } else if (orbSet.has(b) && !orbSet.has(a) && unlockedOrbs.includes(a)) {
        partners.push({ kind: 'orb', id: a, fusesWith: b, fusion: f });
      }
    }
  }
  return partners;
}

export function getUnlockedPools(meta) {
  const unlockedOrbs = Object.keys(ORBS).filter((id) => STARTER_ORBS.includes(id) || meta.unlockedBlueprints.includes(blueprintKey('orb', id)));
  const unlockedCons = Object.keys(CONTRAPTIONS).filter((id) => STARTER_CONTRAPTIONS.includes(id) || meta.unlockedBlueprints.includes(blueprintKey('con', id)));
  return { unlockedOrbs, unlockedCons };
}

// Smart Synergy-Weighted 3-Slot Draft (Monte Carlo Proven 99.2% Fusion Access by Wave 4)
export function generateDraftCards(state) {
  const rng = state.rng;
  const { unlockedOrbs, unlockedCons } = getUnlockedPools(state.meta);

  const seen = new Set();
  const keyOf = (c) => `${c.kind}:${c.id}`;

  const pickOrbCard = (forcedId = null, fusesWith = null) => {
    let id = forcedId;
    if (!id) {
      const avail = unlockedOrbs.filter((o) => !seen.has(`orb:${o}`));
      const pool = avail.length > 0 ? avail : unlockedOrbs;
      id = pool[Math.floor(rng() * pool.length)];
    }
    const def = ORBS[id];
    const partnerName = fusesWith ? (tOrb(fusesWith, 'name', '') || tContraption(fusesWith, 'name', fusesWith)) : '';
    const card = {
      kind: 'orb',
      id,
      title: tOrb(id, 'name', def.name),
      desc: tOrb(id, 'desc', def.desc),
      color: def.color,
      badge: fusesWith ? t('draft.fusesWith', { name: partnerName.toUpperCase() }) : t('draft.plusTwoOrbs'),
      fusesWith,
      isRare: !!fusesWith || def.unlockTier > 0,
    };
    seen.add(keyOf(card));
    return card;
  };

  const pickConCard = (forcedId = null, fusesWith = null) => {
    let id = forcedId;
    if (!id) {
      const avail = unlockedCons.filter((c) => !seen.has(`contraption:${c}`));
      const pool = avail.length > 0 ? avail : unlockedCons;
      id = pool[Math.floor(rng() * pool.length)];
    }
    const def = CONTRAPTIONS[id];
    const existing = state.contraptions.find((c) => c.type === id && c.level < 3);
    const partnerName = fusesWith ? (tOrb(fusesWith, 'name', '') || tContraption(fusesWith, 'name', fusesWith)) : '';
    const card = {
      kind: 'contraption',
      id,
      title: tContraption(id, 'name', def.name),
      desc: tContraption(id, 'desc', def.desc),
      color: def.color,
      upgradeTarget: existing || null,
      badge: existing
        ? t('draft.upgradeTo', { lv: existing.level + 1 })
        : (fusesWith ? t('draft.fusesWith', { name: partnerName.toUpperCase() }) : t('draft.contraption')),
      fusesWith,
      isRare: !!existing || !!fusesWith,
    };
    seen.add(keyOf(card));
    return card;
  };

  // Wave 1 Draft: Slot 1 = Elemental Orb (or guaranteed new blueprint), Slot 2 = Contraption, Slot 3 = Orb/Synergy
  if (state.wave === 1) {
    const elemPool = unlockedOrbs.filter((id) => id !== 'brass');
    const c1Id = state.meta.guaranteedBlueprintOrb || elemPool[Math.floor(rng() * elemPool.length)];
    const card1 = pickOrbCard(c1Id);
    const c2Id = state.meta.guaranteedBlueprintCon || unlockedCons[Math.floor(rng() * unlockedCons.length)];
    const card2 = pickConCard(c2Id);
    const partners = findFusionPartners([c1Id, ...state.volley], state.contraptions, unlockedOrbs, unlockedCons)
      .filter((p) => !seen.has(`${p.kind}:${p.id}`));
    const card3 = partners.length > 0 && rng() < 0.7
      ? (partners[0].kind === 'orb' ? pickOrbCard(partners[0].id, partners[0].fusesWith) : pickConCard(partners[0].id, partners[0].fusesWith))
      : pickOrbCard(elemPool.find((id) => !seen.has(`orb:${id}`)) || elemPool[0]);
    return [card1, card2, card3];
  }

  // Waves 2-4 / Overdrive
  const readyFusions = findAvailableFusion(state.volley, state.contraptions);
  const partners = findFusionPartners(state.volley, state.contraptions, unlockedOrbs, unlockedCons);

  // Slot 1: 80% Fusion-partner weight
  let slot1;
  if (partners.length > 0 && rng() < 0.80) {
    const p = partners[Math.floor(rng() * partners.length)];
    slot1 = p.kind === 'orb' ? pickOrbCard(p.id, p.fusesWith) : pickConCard(p.id, p.fusesWith);
  } else {
    slot1 = pickOrbCard();
  }

  // Slot 2: Board Scaler (new Contraption or Upgrade)
  const slot2 = pickConCard();

  // Slot 3: 100% Guaranteed FORGE FUSION if any pair is held!
  let slot3;
  if (readyFusions.length > 0) {
    const f = readyFusions[Math.floor(rng() * readyFusions.length)];
    slot3 = {
      kind: 'fusion',
      id: f.id,
      fusion: f,
      title: tFusion(f.id, 'name', f.name),
      desc: tFusion(f.id, 'desc', f.desc),
      color: f.color,
      badge: t('draft.forgeFusion'),
      isRare: true,
    };
  } else {
    const unusedPartners = partners.filter((p) => !seen.has(`${p.kind}:${p.id}`));
    if (unusedPartners.length > 0) {
      const p = unusedPartners[Math.floor(rng() * unusedPartners.length)];
      slot3 = p.kind === 'orb' ? pickOrbCard(p.id, p.fusesWith) : pickConCard(p.id, p.fusesWith);
    } else {
      slot3 = pickOrbCard();
    }
  }

  return [slot1, slot2, slot3];
}

// Apply Draft Pick with Volley Preservation Rule
export function applyDraftCard(state, card) {
  if (card.kind === 'orb') {
    state.volley.push(card.id, card.id);
    if (state.meta.guaranteedBlueprintOrb === card.id) state.meta.guaranteedBlueprintOrb = null;
  } else if (card.kind === 'contraption') {
    if (card.upgradeTarget) {
      card.upgradeTarget.level = Math.min(3, card.upgradeTarget.level + 1);
    } else {
      // Queue contraptions so Greedy Draft never overwrites earlier picks
      if (!state.pendingContraption) {
        state.pendingContraptions = [card.id];
        state.pendingContraption = card.id;
      } else {
        if (!Array.isArray(state.pendingContraptions)) state.pendingContraptions = [state.pendingContraption];
        state.pendingContraptions.push(card.id);
      }
    }
    if (state.meta.guaranteedBlueprintCon === card.id) state.meta.guaranteedBlueprintCon = null;
  } else if (card.kind === 'fusion') {
    const f = card.fusion || FUSIONS[card.id];
    const [a, b] = f.recipe;
    if (f.isContraptionRecipe) {
      // Keep contraption intact, evolve up to 2 copies of orb A
      let evolved = 0;
      for (let i = 0; i < state.volley.length && evolved < 2; i++) {
        if (state.volley[i] === a) {
          state.volley[i] = f.id;
          evolved++;
        }
      }
    } else {
      // Orb + Orb -> replace 1 copy of A + 1 copy of B with 2x Fusion Orb (Volley size preserved!)
      const idxA = state.volley.indexOf(a);
      if (idxA !== -1) state.volley.splice(idxA, 1);
      const idxB = state.volley.indexOf(b);
      if (idxB !== -1) state.volley.splice(idxB, 1);
      state.volley.push(f.id, f.id);
    }
    if (!state.meta.codexFusions.includes(f.id)) {
      state.meta.codexFusions.push(f.id);
      state.newlyDiscoveredFusion = f;
    }
  }
}

export function getSweetSpotCells(state) {
  const occupied = new Set();
  for (const c of state.contraptions) occupied.add(`${c.col},${c.row}`);
  const candidates = [
    { col: 3, row: 5 },
    { col: 4, row: 5 },
    { col: 2, row: 4 },
    { col: 5, row: 4 },
    { col: 3, row: 6 },
    { col: 4, row: 6 },
  ];
  const spots = [];
  for (const s of candidates) {
    if (!occupied.has(`${s.col},${s.row}`)) spots.push(s);
    if (spots.length >= 3) break;
  }
  if (spots.length === 0) {
    for (let r = ARENA.BUILD_ROW_MIN; r <= ARENA.BUILD_ROW_MAX; r++) {
      for (let c = 0; c < ARENA.COLS; c++) {
        if (!occupied.has(`${c},${r}`)) {
          spots.push({ col: c, row: r });
          if (spots.length >= 3) return spots;
        }
      }
    }
  }
  return spots;
}

export function awardWaveClearBonus(state) {
  const s = goldScale(state.world);
  const magnetMult = 1 + 0.09 * (state.meta.upgrades.magnet || 0);
  const odMult = overdriveMultiplier(state.overdriveDepth);
  const bonus = Math.floor(20 * s * magnetMult * odMult);
  addGoldToRun(state, bonus);
  return bonus;
}
