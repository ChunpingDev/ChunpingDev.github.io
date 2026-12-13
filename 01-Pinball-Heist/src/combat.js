// Combat, Damage, Overcharge Fusion Cap, Status Effects & All 10 Core Fusion Mechanics

import { ARENA, ENEMIES, FUSIONS, ORBS, PHYSICS, goldScale } from './config.js';
import { clampSpeedAndVertical } from './physics.js';
import { t } from './i18n/index.js';

export function getEnemySpan(en) {
  return {
    cSpan: Math.max(1, Math.round((en.w + 8) / ARENA.TILE)),
    rSpan: Math.max(1, Math.round((en.h + 8) / ARENA.TILE)),
  };
}

export function moveEnemyToGrid(state, enemy, targetCol, targetRow, opts = {}) {
  const { cSpan, rSpan } = getEnemySpan(enemy);
  const minRow = opts.minRow ?? 1;
  const maxRow = opts.maxRow ?? (ARENA.ROWS - rSpan);
  const col = Math.max(0, Math.min(ARENA.COLS - cSpan, Math.round(targetCol)));
  const row = Math.max(minRow, Math.min(maxRow, Math.round(targetRow)));

  if (col === enemy.col && row === enemy.row) {
    enemy.x = ARENA.WALL + col * ARENA.TILE + 4;
    enemy.y = ARENA.TOP_BAR + row * ARENA.TILE + 4;
    return false;
  }

  const ignoreSet = opts.ignoreSet || null;
  for (let i = 0; i < state.enemies.length; i++) {
    const other = state.enemies[i];
    if (other === enemy || other.hp <= 0) continue;
    if (ignoreSet && ignoreSet.has(other)) continue;
    const oSpan = getEnemySpan(other);
    const colOverlap = col < other.col + oSpan.cSpan && col + cSpan > other.col;
    const rowOverlap = row < other.row + oSpan.rSpan && row + rSpan > other.row;
    if (colOverlap && rowOverlap) return false;
  }

  enemy.col = col;
  enemy.row = row;
  enemy.x = ARENA.WALL + col * ARENA.TILE + 4;
  enemy.y = ARENA.TOP_BAR + row * ARENA.TILE + 4;
  return true;
}

export function getOrbDefinition(type) {
  return ORBS[type] || FUSIONS[type] || ORBS.brass;
}

export function spawnOrb(state, type, x, y, vx, vy, opts = {}) {
  const cap = state.isMobile ? PHYSICS.OVERCHARGE_CAP_MOBILE : PHYSICS.OVERCHARGE_CAP_DESKTOP;
  const effectiveCap = state.mutators.has('overcharge_express') ? 16 : cap;

  if (state.orbs.length >= effectiveCap) {
    const target = opts.parentOrb || state.orbs[0];
    if (target) {
      target.overcharge = (target.overcharge || 1) * 2;
      target.radius = Math.min(26, PHYSICS.ORB_RADIUS * (1 + 0.15 * Math.log2(target.overcharge)));
      state.overchargePeak = Math.max(state.overchargePeak, target.overcharge);
      state.vfx.spawnCallout(target.x, target.y - 18, t('callouts.overcharge', { n: target.overcharge }), '#FFE066');
      state.vfx.spawnRing(target.x, target.y, '#FFE066', 44);
      state.sound.playOvercharge(target.overcharge);
      state.hitstop = Math.max(state.hitstop, 0.025);
    }
    return null;
  }

  const def = getOrbDefinition(type);
  const giant = state.mutators.has('giants_vault');
  const radius = (type === 'anvil' || type === 'glacier_monolith' ? PHYSICS.ORB_RADIUS * 1.35 : PHYSICS.ORB_RADIUS) *
    (giant ? 1.5 : 1.0) *
    (opts.isMini ? 0.8 : 1.0);

  const orb = {
    uid: ++state.uidCounter,
    type,
    x,
    y,
    vx,
    vy,
    radius,
    age: opts.age ?? 0,
    bounces: 0,
    overcharge: opts.overcharge || 1,
    flipMult: opts.flipMult || 1,
    flipHitsLeft: opts.flipHitsLeft || 0,
    dmgScale: opts.dmgScale || 1,
    ignited: opts.ignited || false,
    chilled: opts.chilled || false,
    stickTimer: 0,
    stickTick: 0,
    stickTarget: null,
    justFlipped: false,
    recalling: false,
    prismUsed: false,
    usedPrisms: opts.usedPrisms ? new Set(opts.usedPrisms) : new Set(),
    lastBounceX: x,
    lastBounceY: y,
    cdMap: opts.cdMap ? { ...opts.cdMap } : {},
    color: def.color,
    shade: def.shade,
  };
  clampSpeedAndVertical(orb);
  state.orbs.push(orb);
  return orb;
}

export function tryActivateFlipper(state) {
  const hasOrbInZone = state.orbs.some(
    (o) => !o.recalling && o.y >= PHYSICS.DRY_FLIP_Y && o.x >= ARENA.FLIP_LEFT_X0 - 30 && o.x <= ARENA.FLIP_RIGHT_X1 + 30
  );
  if (!hasOrbInZone) {
    if (state.flipper.dryCd <= 0) {
      state.flipper.dryCd = PHYSICS.DRY_FLIP_CD;
      state.flipper.bufferTimer = PHYSICS.FLIP_BUFFER_TIME;
      state.flipper.activeTimer = PHYSICS.FLIP_SWEEP_TIME;
      state.flipper.elapsed = 0;
      return 'dry';
    }
    return false;
  }

  if (state.flipper.flipCd > 0) return false;

  const isUnlimited = state.mutators && state.mutators.has('pinball_wizard');
  if (!isUnlimited) {
    if (state.feverTimer > 0 && state.flipper.feverFlipsLeft > 0) {
      state.flipper.feverFlipsLeft--;
    } else if (state.flipper.charges > 0) {
      state.flipper.charges = Math.max(0, state.flipper.charges - 1);
    } else {
      return false;
    }
  }

  state.flipper.flipCd = PHYSICS.FLIP_CD;
  state.flipper.activeTimer = PHYSICS.FLIP_SWEEP_TIME;
  state.flipper.elapsed = 0;
  state.flipper.bufferTimer = PHYSICS.FLIP_BUFFER_TIME;
  return 'active';
}

export function applyFlipperHitToOrb(state, orb, isCrit, baseDmgMult) {
  const flipLv = (state.meta && state.meta.upgrades && state.meta.upgrades.flippers) || 0;
  let effectiveMult = baseDmgMult;
  if (isCrit) {
    effectiveMult = state.mutators && state.mutators.has('pinball_wizard')
      ? 3.5
      : baseDmgMult + 0.25 * flipLv;
  }
  orb.flipMult = Math.max(orb.flipMult || 1, effectiveMult);
  orb.flipHitsLeft = PHYSICS.FLIP_BUFF_HITS;
  if (isCrit) {
    addFever(state, PHYSICS.CRIT_FLIP_FEVER);
  }
  return effectiveMult;
}

export function computeOrbDamage(state, orb, enemy, isCritFlipBonus = false) {
  const def = getOrbDefinition(orb.type);
  const powderLv = state.meta.upgrades.powder || 0;
  let dmg = def.dmg * (1 + 0.07 * powderLv);

  if (orb.type === 'midas' || orb.type === 'midas_cluster') {
    dmg += Math.floor(state.runGold / 100);
  }
  if (orb.type === 'turbo_comet') {
    dmg *= 1 + 0.12 * orb.bounces;
  }
  if (orb.type === 'brass' && isCritFlipBonus) {
    dmg *= 1.25;
  }
  if (orb.ignited) dmg *= 1.25;
  if (state.feverTimer > 0) dmg *= PHYSICS.FEVER_DMG_MULT;

  const activeFlipMult = orb.flipMult > 1 ? orb.flipMult : 1;
  dmg *= orb.dmgScale * activeFlipMult * (orb.overcharge || 1);

  if (enemy.chilled > 0) dmg *= 1.35; // Brittle
  if (enemy.type === 'shield_bot' && orb.vy < 0 && !enemy.armorStripped) {
    const pierce = orb.type === 'buzzsaw' ? 0.65 : orb.type === 'singularity_hammer' ? 1.0 : 0.5;
    dmg *= pierce;
  }
  if (enemy.isBossPart && enemy.bossZone === 'core') {
    if (enemy.exposed) dmg *= 2.0; // Vault 1 Piggy Belly Exposed 2x Crit!
    if (state.world === 3 && !enemy.shielded && orb.vy > 0) dmg *= 1.5; // Vault 3 Vent Crit from above!
  }
  if (enemy.isBossPart && enemy.invulnerable) {
    dmg *= 0.1;
  }

  return Math.max(1, Math.round(dmg));
}

function getEnemyBaseGold(enemy) {
  if (enemy.isBossPart) {
    return enemy.bossZone === 'core' ? 85 : 18;
  }
  const def = ENEMIES[enemy.type];
  const gk = def ? def.goldKey : 'crate';
  if (gk === 'strongbox') return 10;
  if (gk === 'elite') return 20;
  return 5;
}

function awardEnemyGoldShare(state, enemy, share, hitX, hitY, coinCount = 2) {
  const s = goldScale(state.world);
  const magnetLv = state.meta.upgrades.magnet || 0;
  const magnetMult = 1 + 0.09 * magnetLv;
  const odMult = state.overdriveMult || 1;
  const feverGoldMult = state.feverTimer > 0 ? 1.2 : 1.0;
  const baseGold = getEnemyBaseGold(enemy);
  const amt = Math.max(1, Math.round(baseGold * share * s * magnetMult * odMult * feverGoldMult));
  addGoldToRun(state, amt);
  if (coinCount > 0) state.vfx.spawnCoins(hitX, hitY, coinCount);
}

export function applyDamageToEnemy(state, enemy, dmg, hitX, hitY, sourceOrb = null, fromBlast = false) {
  if (!enemy || enemy.hp <= 0) return;

  // Vault 3 Furnace Core Blast Doors block front shots (vy < 0) when closed
  if (enemy.isBossPart && enemy.bossZone === 'core' && enemy.shielded && (!sourceOrb || sourceOrb.vy < 0)) {
    dmg = Math.max(1, Math.round(dmg * 0.2));
  }

  enemy.hp -= dmg;
  enemy.flashTimer = 0.045;
  enemy.squash = 1.14;

  state.vfx.spawnDamageNumber(hitX, hitY - 10, dmg, dmg >= 40 ? '#FFE066' : '#FFFFFF');
  state.vfx.spawnBurst(hitX, hitY, sourceOrb ? sourceOrb.color : '#FFD84D', 7);

  // Progressive crack gold drops (at 80%, 60%, and 30% HP) so partial damage always yields vault coins
  const ratio = enemy.hp / Math.max(1, enemy.maxHp);
  if (!enemy._crack80 && ratio <= 0.8) {
    enemy._crack80 = true;
    awardEnemyGoldShare(state, enemy, 0.15, hitX, hitY, 1);
  }
  if (!enemy._crack60 && ratio <= 0.6) {
    enemy._crack60 = true;
    awardEnemyGoldShare(state, enemy, 0.20, hitX, hitY, 2);
  }
  if (!enemy._crack30 && ratio <= 0.3) {
    enemy._crack30 = true;
    awardEnemyGoldShare(state, enemy, 0.20, hitX, hitY, 2);
  }

  if (enemy.hp <= 0) {
    handleEnemyDestroyed(state, enemy, sourceOrb, fromBlast);
  }
}

export function handleEnemyDestroyed(state, enemy, sourceOrb = null, fromBlast = false) {
  if (enemy._destroyed) return;
  enemy._destroyed = true;
  enemy.hp = 0;

  const baseGold = getEnemyBaseGold(enemy);
  const cx = enemy.x + enemy.w / 2;
  const cy = enemy.y + enemy.h / 2;
  const coinCount = Math.min(18, Math.max(3, Math.floor(baseGold / 3)));
  awardEnemyGoldShare(state, enemy, 0.45, cx, cy, coinCount);
  state.vfx.spawnBurst(cx, cy, enemy.color || '#E5A93B', 14);

  // Cryo-Lightning Nova when ANY chilled enemy dies!
  if (enemy.chilled > 0) {
    const novaDmg = Math.max(8, Math.round(enemy.maxHp * 0.6));
    state.vfx.spawnRing(cx, cy, '#48DBFB', 110);
    for (let i = 0; i < state.enemies.length; i++) {
      const other = state.enemies[i];
      if (other !== enemy && other.hp > 0) {
        const ox = other.x + other.w / 2;
        const oy = other.y + other.h / 2;
        if (Math.hypot(ox - cx, oy - cy) <= 125) {
          state.vfx.spawnLightning(cx, cy, ox, oy, '#48DBFB');
          other.chilled = (other.chilled || 0) + 1;
          applyDamageToEnemy(state, other, novaDmg, ox, oy, sourceOrb);
        }
      }
    }
  }

  // Vault 1 Boss: shattering both Padlocks exposes Belly Core (2x Crit!)
  if (enemy.isBossPart && enemy.bossZone === 'lock' && state.world === 1) {
    const anyLockAlive = state.enemies.some((e) => e !== enemy && e.hp > 0 && e.isBossPart && e.bossZone === 'lock');
    if (!anyLockAlive) {
      const core = state.enemies.find((e) => e.hp > 0 && e.isBossPart && e.bossZone === 'core');
      if (core && !core.exposed) {
        core.exposed = true;
        state.vfx.spawnCoins(core.x + core.w / 2, core.y + core.h / 2, 16);
        state.vfx.spawnCallout(core.x + core.w / 2, core.y + 10, t('callouts.bellyExposed'), '#FFE066');
      }
    }
  }

  // Treasury Golem (2x2) bursts 2 temporary in-flight bonus orbs instead of permanent volley bloat
  if (enemy.type === 'golem') {
    for (let k = 0; k < 2; k++) {
      const ang = -Math.PI / 2 + (k === 0 ? -0.55 : 0.55);
      spawnOrb(state, k === 0 ? 'midas' : 'tesla', cx, cy, Math.cos(ang) * PHYSICS.BASE_SPEED, Math.sin(ang) * PHYSICS.BASE_SPEED, {
        isMini: true,
        dmgScale: 0.75,
        age: 1.5,
      });
    }
    state.vfx.spawnCallout(cx, cy - 16, t('callouts.burstOrbs'), '#FFE066');
  }

  // TNT explosion 3x3 (reduced multiplier & damped secondary chains)
  if (enemy.type === 'tnt') {
    state.hitstop = Math.max(state.hitstop, 0.055);
    state.vfx.addShake(8);
    state.sound.playExplosion();
    state.vfx.spawnRing(cx, cy, '#FF4757', 110);
    const chainScale = fromBlast ? 0.65 : 1.0;
    const blastDmg = Math.max(18, Math.round(enemy.maxHp * 1.35 * chainScale));
    for (let i = 0; i < state.enemies.length; i++) {
      const other = state.enemies[i];
      if (other !== enemy && other.hp > 0) {
        const ox = other.x + other.w / 2;
        const oy = other.y + other.h / 2;
        if (Math.abs(ox - cx) <= 115 && Math.abs(oy - cy) <= 115) {
          applyDamageToEnemy(state, other, blastDmg, ox, oy, null, true);
        }
      }
    }
  } else if (enemy.isBossPart) {
    state.hitstop = Math.max(state.hitstop, 0.055);
    state.vfx.addShake(9);
    state.sound.playExplosion();
  }
}

export function addGoldToRun(state, amount) {
  state.runGold += amount;
  if (state.overdriveDepth === 1) {
    state.safeDepth1Gold += amount;
  }
}

export function addFever(state, amount) {
  if (state.feverTimer > 0) return;
  const feverLv = state.meta.upgrades.fever || 0;
  const mult = 1 + 0.12 * feverLv;
  state.fever = Math.min(100, state.fever + amount * mult);
  if (state.fever >= 100) {
    state.fever = 0;
    state.feverTimer = PHYSICS.FEVER_DURATION + 0.6 * feverLv;
    if (state.flipper) {
      state.flipper.feverFlipsLeft = PHYSICS.FEVER_BONUS_FLIPS;
    }
    state.vfx.spawnCallout(300, 320, t('callouts.goldFever'), '#FFD84D');
    state.sound.playFeverStart();
  }
}

function pointToSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function fireInfernoSparkBurst(state, orb) {
  const sparkDmg = Math.max(6, Math.round(computeOrbDamage(state, orb, { hp: 100, chilled: 0 }) * 0.65));
  state.vfx.spawnRing(orb.x, orb.y, '#FF6B2B', 95);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    state.vfx.spawnLightning(orb.x, orb.y, orb.x + Math.cos(ang) * 75, orb.y + Math.sin(ang) * 75, '#FF6B2B');
  }
  for (const e of state.enemies) {
    if (e.hp > 0 && Math.hypot(e.x + e.w / 2 - orb.x, e.y + e.h / 2 - orb.y) <= 130) {
      e.burnTurns = Math.max(e.burnTurns || 0, 2);
      e.burnDmg = Math.max(e.burnDmg || 0, sparkDmg);
      applyDamageToEnemy(state, e, sparkDmg, e.x + e.w / 2, e.y + e.h / 2, orb);
    }
  }
}

export function processStickDamageTick(state, orb) {
  const target = orb.stickTarget;
  if (!target || target.hp <= 0) {
    orb.stickTimer = 0;
    return;
  }
  const dmg = Math.max(4, Math.round(computeOrbDamage(state, orb, target) * 0.55));
  target.burnTurns = Math.max(target.burnTurns || 0, 2);
  target.burnDmg = Math.max(target.burnDmg || 0, dmg);
  applyDamageToEnemy(state, target, dmg, orb.x, orb.y, orb);
}

export function processOrbEnemyImpact(state, orb, enemy, nx, ny) {
  orb.bounces++;
  state.combo++;
  state.sound.playBounce(state.combo, orb.x);
  addFever(state, 3.5);

  if (state.mutators.has('golden_rush')) {
    addGoldToRun(state, Math.max(1, Math.floor(1 * goldScale(state.world))));
    state.vfx.spawnCoins(orb.x, orb.y, 1);
  }

  // Vault 2 Boss Triple-Lock Tumbler Check
  if (enemy.isBossPart && enemy.bossZone === 'tumbler' && state.world === 2) {
    if (!state.tumblersHitThisShot) state.tumblersHitThisShot = new Set();
    state.tumblersHitThisShot.add(enemy.uid);
    enemy.lit = true;
    const allTumblers = state.enemies.filter((e) => e.hp > 0 && e.isBossPart && e.bossZone === 'tumbler');
    if (allTumblers.length >= 3 && allTumblers.every((t) => state.tumblersHitThisShot.has(t.uid))) {
      state.tumblersHitThisShot.clear();
      const core = state.enemies.find((e) => e.hp > 0 && e.isBossPart && e.bossZone === 'core');
      if (core) {
        for (const bp of state.enemies) {
          if (bp.hp > 0 && bp.isBossPart) bp.chilled = 2;
        }
        const jackpotDmg = Math.max(80, Math.round(core.maxHp * 0.28));
        applyDamageToEnemy(state, core, jackpotDmg, core.x + core.w / 2, core.y + core.h / 2, orb);
        state.vfx.spawnCoins(core.x + core.w / 2, core.y + core.h / 2, 16);
        state.vfx.spawnCallout(300, 220, t('callouts.jackpotStun'), '#FFE066');
      }
    }
  }

  const dmg = computeOrbDamage(state, orb, enemy, orb.flipMult >= 1.6);
  applyDamageToEnemy(state, enemy, dmg, orb.x, orb.y, orb);
  if (orb.flipHitsLeft > 0) {
    orb.flipHitsLeft--;
    if (orb.flipHitsLeft <= 0) orb.flipMult = 1;
  }

  // Orb-specific effects (independent checks so Fusions never get skipped by else-if!)
  if (orb.type === 'buzzsaw') {
    applyDamageToEnemy(state, enemy, Math.max(2, Math.round(dmg * 0.45)), orb.x, orb.y, orb);
  }

  if (orb.type === 'inferno_saw') {
    enemy.burnTurns = Math.max(enemy.burnTurns || 0, 2);
    enemy.burnDmg = Math.max(enemy.burnDmg || 0, Math.round(dmg * 0.4));
    if (enemy.isBossPart && orb.stickTimer <= 0) {
      orb.stickTimer = 0.8;
      orb.stickTick = 0.16;
      orb.stickTarget = enemy;
    }
  }

  if (orb.type === 'ember' || orb.ignited || orb.type === 'thermal_shock') {
    const wasChilledOrBurning = enemy.chilled > 0 || enemy.burnTurns > 0;
    enemy.burnTurns = Math.max(enemy.burnTurns || 0, 2);
    enemy.burnDmg = Math.max(enemy.burnDmg || 0, Math.round(dmg * 0.4));
    if (orb.type === 'thermal_shock') {
      enemy.chilled = (enemy.chilled || 0) + 1;
      if (wasChilledOrBurning) {
        const steamDmg = dmg * 3;
        state.vfx.spawnRing(orb.x, orb.y, '#FB7185', 115);
        state.vfx.spawnCallout(orb.x, orb.y - 18, t('callouts.steamBlast'), '#FB7185');
        for (const e2 of state.enemies) {
          if (e2.hp > 0 && Math.hypot(e2.x + e2.w / 2 - orb.x, e2.y + e2.h / 2 - orb.y) <= 120) {
            applyDamageToEnemy(state, e2, steamDmg, e2.x + e2.w / 2, e2.y + e2.h / 2, orb);
          }
        }
      }
    }
  }

  if (orb.type === 'frost' || orb.type === 'cryo_storm' || orb.type === 'glacier_monolith') {
    enemy.chilled = (enemy.chilled || 0) + 1;
    if (orb.type === 'glacier_monolith' && !enemy.isBossPart && enemy.hp > 0) {
      moveEnemyToGrid(state, enemy, enemy.col, enemy.row - 1);
    }
  }

  if ((orb.type === 'anvil' || state.mutators.has('giants_vault')) && orb.type !== 'glacier_monolith' && !enemy.isBossPart && enemy.hp > 0) {
    moveEnemyToGrid(state, enemy, enemy.col, enemy.row - 1);
  }

  if (orb.type === 'midas') {
    addGoldToRun(state, 2);
    state.vfx.spawnCoins(orb.x, orb.y, 2);
  }

  if (orb.type === 'tesla' || orb.type === 'cryo_storm' || orb.type === 'plasma_reactor') {
    arcLightning(state, orb, enemy, Math.max(2, Math.round(dmg * 0.5)), orb.type === 'cryo_storm' ? 3 : 2);
  }

  if (orb.type === 'plasma_reactor') {
    state.vfx.spawnPlasmaTrail(orb.lastBounceX, orb.lastBounceY, orb.x, orb.y);
    orb.lastBounceX = orb.x;
    orb.lastBounceY = orb.y;
  }

  if (orb.type === 'chainsaw_railgun') {
    const railDmg = Math.max(4, Math.round(dmg * 0.7));
    for (const otherOrb of state.orbs) {
      if (otherOrb === orb) continue;
      if (otherOrb.type === 'buzzsaw' || otherOrb.type === 'tesla' || otherOrb.type === 'chainsaw_railgun') {
        state.vfx.spawnLightning(orb.x, orb.y, otherOrb.x, otherOrb.y, '#38BDF8');
        for (const e2 of state.enemies) {
          if (e2.hp > 0 && pointToSegDist(e2.x + e2.w / 2, e2.y + e2.h / 2, orb.x, orb.y, otherOrb.x, otherOrb.y) <= e2.w / 2 + 12) {
            applyDamageToEnemy(state, e2, railDmg, e2.x + e2.w / 2, e2.y + e2.h / 2, orb);
          }
        }
      }
    }
  }

  if (orb.type === 'splitter' || orb.type === 'midas_cluster') {
    if (orb.bounces % 3 === 0) {
      const count = orb.type === 'midas_cluster' ? 3 : 1;
      for (let k = 0; k < count; k++) {
        const ang = Math.atan2(orb.vy, orb.vx) + (k - (count - 1) / 2) * 0.42 + (k === 0 && count === 1 ? 0.35 : 0);
        const spd = Math.hypot(orb.vx, orb.vy);
        spawnOrb(state, orb.type === 'midas_cluster' ? 'midas' : orb.type, orb.x, orb.y, Math.cos(ang) * spd, Math.sin(ang) * spd, {
          parentOrb: orb,
          isMini: true,
          dmgScale: 0.6,
          age: orb.age,
        });
      }
    }
  }

  if (orb.type === 'singularity_hammer') {
    state.vfx.spawnRing(orb.x, orb.y, '#A855F7', 90);
    const affected = [];
    for (let i = 0; i < state.enemies.length; i++) {
      const e2 = state.enemies[i];
      if (e2.hp > 0 && !e2.isBossPart) {
        const dx = (enemy.x + enemy.w / 2) - (e2.x + e2.w / 2);
        const dy = (enemy.y + enemy.h / 2) - (e2.y + e2.h / 2);
        if (dx * dx + dy * dy < 160 * 160) affected.push(e2);
      }
    }
    affected.sort((a, b) => a.row - b.row);
    for (const e2 of affected) {
      if (e2.hp <= 0) continue;
      e2.armorStripped = true; // 3x armor break
      const dCol = Math.sign(enemy.col - e2.col);
      if (!moveEnemyToGrid(state, e2, e2.col + dCol, e2.row - 1)) {
        if (!moveEnemyToGrid(state, e2, e2.col, e2.row - 1) && dCol !== 0) {
          moveEnemyToGrid(state, e2, e2.col + dCol, e2.row);
        }
      }
      if (e2 !== enemy) {
        applyDamageToEnemy(state, e2, Math.round(dmg * 0.6), e2.x + e2.w / 2, e2.y + e2.h / 2, orb);
      }
    }
  }
}

export function stepPlasmaTrails(state, dt) {
  const trails = state.vfx.getPlasmaTrails ? state.vfx.getPlasmaTrails() : [];
  for (let i = 0; i < trails.length; i++) {
    const tr = trails[i];
    tr.tick -= dt;
    if (tr.tick <= 0) {
      tr.tick = 0.25;
      for (const e of state.enemies) {
        if (e.hp > 0 && pointToSegDist(e.x + e.w / 2, e.y + e.h / 2, tr.x1, tr.y1, tr.x2, tr.y2) <= e.w / 2 + 10) {
          applyDamageToEnemy(state, e, Math.max(3, 5 + (state.meta.upgrades.powder || 0)), e.x + e.w / 2, e.y + e.h / 2, null);
        }
      }
    }
  }
}

function arcLightning(state, orb, sourceEnemy, arcDmg, count) {
  let hitCount = 0;
  for (let i = 0; i < state.enemies.length && hitCount < count; i++) {
    const e = state.enemies[i];
    if (e === sourceEnemy || e.hp <= 0) continue;
    const dx = (e.x + e.w / 2) - orb.x;
    const dy = (e.y + e.h / 2) - orb.y;
    if (dx * dx + dy * dy <= 190 * 190) {
      state.vfx.spawnLightning(orb.x, orb.y, e.x + e.w / 2, e.y + e.h / 2, orb.color);
      if (orb.type === 'cryo_storm') e.chilled = (e.chilled || 0) + 1;
      applyDamageToEnemy(state, e, arcDmg, e.x + e.w / 2, e.y + e.h / 2, orb);
      hitCount++;
    }
  }
}

export function processOrbContraptionImpact(state, orb, con) {
  state.sound.playContraption(con.type, state.combo);
  con.pulseTimer = 0.22;

  if (con.type === 'prism') {
    if (!orb.usedPrisms) orb.usedPrisms = new Set();
    if (orb.usedPrisms.has(con.uid)) return;
    orb.usedPrisms.add(con.uid);
    const isHydra = orb.type === 'prism_hydra' && !orb.prismUsed;
    const copies = isHydra ? 3 : (con.level >= 3 ? 2 : 1);
    if (isHydra) {
      orb.prismUsed = true;
      orb.overcharge = (orb.overcharge || 1) * 4; // +2 Overcharge boosts (x4)!
      orb.radius = Math.min(26, PHYSICS.ORB_RADIUS * (1 + 0.15 * Math.log2(orb.overcharge)));
      state.overchargePeak = Math.max(state.overchargePeak, orb.overcharge);
      state.vfx.spawnCallout(orb.x, orb.y - 20, t('callouts.prismHydra', { n: orb.overcharge }), '#34D399');
    }
    for (let k = 0; k < copies; k++) {
      const spread = (k % 2 === 0 ? 1 : -1) * (0.22 + k * 0.12);
      const ang = Math.atan2(orb.vy, orb.vx) + spread;
      const spd = Math.hypot(orb.vx, orb.vy) * (con.level >= 3 ? 1.2 : 1.0);
      spawnOrb(state, orb.type, orb.x, orb.y, Math.cos(ang) * spd, Math.sin(ang) * spd, {
        parentOrb: orb,
        cdMap: orb.cdMap,
        usedPrisms: orb.usedPrisms,
        age: orb.age,
        dmgScale: orb.dmgScale,
        flipMult: 1,
        ignited: orb.ignited,
      });
    }
    state.vfx.spawnRing(con.x, con.y, '#00D2D3', 42);
  } else if (con.type === 'tesla_bumper') {
    state.hitstop = Math.max(state.hitstop, 0.018);
    state.combo += con.level >= 3 ? 2 : 1;
    const zaps = con.level >= 3 ? 5 : 2 + (con.level - 1);
    const zapDmg = Math.round((10 + (con.level - 1) * 6) * (1 + 0.07 * (state.meta.upgrades.powder || 0)));
    arcLightning(state, orb, null, zapDmg, zaps);
    state.vfx.spawnRing(con.x, con.y, '#38BDF8', 48);
  } else if (con.type === 'golden_bell') {
    const g = Math.floor((4 + (con.level - 1) * 2) * goldScale(state.world) * (state.overdriveMult || 1));
    addGoldToRun(state, g);
    addFever(state, con.level >= 3 ? 20 : 10);
    state.vfx.spawnCoins(con.x, con.y, 3);
    if (con.level >= 2 && !con.bellChargeUsedThisTurn) {
      con.bellChargeUsedThisTurn = true;
      state.flipper.charges = Math.min(state.flipper.maxCharges, state.flipper.charges + 1);
      state.vfx.spawnCallout(con.x, con.y - 24, t('callouts.flipChargeGain'), '#FFD84D');
    }
  } else if (con.type === 'furnace_anvil') {
    orb.ignited = true;
    orb.radius = Math.min(24, orb.radius * 1.15);
    state.vfx.spawnBurst(con.x, con.y, '#FF6B2B', 10);
  } else if (con.type === 'grinder_wheel') {
    const shred = Math.round(18 * con.level);
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.hp > 0 && Math.hypot(e.x + e.w / 2 - con.x, e.y + e.h / 2 - con.y) < 130) {
        applyDamageToEnemy(state, e, shred, e.x + e.w / 2, e.y + e.h / 2, orb);
      }
    }
  } else if (con.type === 'portal') {
    const partner = state.contraptions.find((c) => c !== con && c.type === 'portal');
    const targetX = partner ? partner.x : con.x;
    const targetY = partner && partner.y < con.y ? partner.y - 24 : 155;
    orb.x = targetX;
    orb.y = targetY;
    if (con.level >= 3) orb.dmgScale *= 1.5;
    state.vfx.spawnRing(con.x, con.y, '#A855F7', 36);
    state.vfx.spawnRing(targetX, targetY, '#A855F7', 36);
  } else if (con.type === 'spring_trampoline') {
    if (con.level >= 3) {
      orb.flipMult = Math.max(orb.flipMult, 1.75);
    }
    state.vfx.spawnRing(con.x, con.y, '#F59E0B', 40);
  }
}
