import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA, FUSIONS, PHYSICS, baseCrateHP, bossTotalHP, goldScale, upgradeCost } from '../src/config.js';
import { mulberry32 } from '../src/rng.js';
import {
  applyDamageToEnemy,
  computeOrbDamage,
  fireInfernoSparkBurst,
  processOrbContraptionImpact,
  processOrbEnemyImpact,
  processStickDamageTick,
  spawnOrb,
} from '../src/combat.js';
import {
  advanceTurn,
  applyDraftCard,
  createContraption,
  findAvailableFusion,
  findFusionPartners,
  generateDraftCards,
  getBossTurnsToBreach,
  getUnlockedPools,
  makeEnemy,
  spawnWave,
} from '../src/heist.js';
import { createDefaultMeta } from '../src/meta.js';
import { createVfxPool } from '../src/vfx.js';

function makeSimState(seed = 42) {
  return {
    uidCounter: 1,
    world: 1,
    wave: 1,
    overdriveDepth: 1,
    overdriveMult: 1,
    turnInWave: 0,
    combo: 0,
    fever: 0,
    feverTimer: 0,
    rng: mulberry32(seed),
    mutators: new Set(),
    meta: createDefaultMeta(),
    volley: ['brass', 'brass', 'brass'],
    orbs: [],
    enemies: [],
    contraptions: [],
    flipper: { activeTimer: 0, elapsed: 0, charges: 2, maxCharges: 2 },
    tumblersHitThisShot: new Set(),
    runGold: 0,
    safeDepth1Gold: 0,
    overchargePeak: 1,
    hitstop: 0,
    isMobile: false,
    vfx: createVfxPool(true),
    sound: {
      playOvercharge: () => {},
      playExplosion: () => {},
      playBounce: () => {},
      playContraption: () => {},
      playFeverStart: () => {},
    },
  };
}

test('Locked HP and Gold progression formulas', () => {
  assert.equal(baseCrateHP(1, 1, 1), 24);
  assert.equal(baseCrateHP(1, 4, 1), 54);
  assert.equal(bossTotalHP(1, 1), 1664);
  assert.equal(bossTotalHP(3, 1), 10608);
  assert.equal(goldScale(1), 1);
  assert.ok(Math.abs(goldScale(2) - 2.05) < 1e-6);
  assert.equal(upgradeCost(220, 2.25, 1), 220);
});

test('Overcharge Cap merges spawns above 64 into triggering orb', () => {
  const state = makeSimState();
  for (let i = 0; i < PHYSICS.OVERCHARGE_CAP_DESKTOP; i++) {
    spawnOrb(state, 'brass', 300, 300, 200, -500);
  }
  assert.equal(state.orbs.length, PHYSICS.OVERCHARGE_CAP_DESKTOP);

  const extra = spawnOrb(state, 'brass', 300, 300, 200, -500, { parentOrb: state.orbs[0] });
  assert.equal(extra, null);
  assert.equal(state.orbs.length, PHYSICS.OVERCHARGE_CAP_DESKTOP);
  assert.equal(state.orbs[0].overcharge, 2);
});

test('Retaliation & Auto-Hop prevents enemy/contraption overlap', () => {
  const state = makeSimState();
  const con = createContraption('prism', 3, 4, 10);
  state.contraptions.push(con);
  const en = makeEnemy(state, 'strongbox', 3, 3, 100);
  state.enemies.push(en);

  advanceTurn(state); // Enemy marches from row 3 -> row 4
  assert.ok(en.hp < en.maxHp, 'Enemy stepping on contraption must take Retaliation Hit');
  assert.ok(con.col !== 3 || con.row !== 4 || con.retracted, 'Contraption must hop away or retract');
  assert.ok(con.row >= 4 && con.row <= 7, 'Contraption must stay inside Rows 4-7');
});

test('All 10 Core Fusions forge cleanly with Volley Preservation', () => {
  for (const fId of Object.keys(FUSIONS)) {
    const f = FUSIONS[fId];
    const state = makeSimState();
    const [a, b] = f.recipe;
    if (f.isContraptionRecipe) {
      state.volley = [a, a, 'brass'];
      state.contraptions.push(createContraption(b, 3, 4, 99, 2));
    } else {
      state.volley = [a, b, 'brass'];
    }
    const ready = findAvailableFusion(state.volley, state.contraptions);
    assert.ok(ready.some((x) => x.id === fId), `Fusion ${fId} must be detected as ready`);

    const prevLen = state.volley.length;
    applyDraftCard(state, { kind: 'fusion', id: fId, fusion: f });
    assert.ok(state.volley.includes(fId), `Volley must contain forged ${fId}`);
    assert.ok(state.volley.length >= prevLen, `Volley size must never shrink for ${fId}`);
    if (f.isContraptionRecipe) {
      assert.equal(state.contraptions.length, 1, 'Contraption must remain intact');
    }
  }
});

test('10,000-run Smart Draft Monte Carlo achieves >= 95% Fusion access by Wave 4', () => {
  let fusionRuns = 0;
  const RUNS = 10000;
  for (let i = 0; i < RUNS; i++) {
    const state = makeSimState(i + 1);
    let gotFusion = false;
    for (let w = 1; w <= 4; w++) {
      state.wave = w;
      const cards = generateDraftCards(state);
      // Player picks Fusion if offered, else Fusion-partner if offered, else Slot 1
      const fusionCard = cards.find((c) => c.kind === 'fusion');
      if (fusionCard) {
        gotFusion = true;
        break;
      }
      const partnerCard = cards.find((c) => !!c.fusesWith) || cards[0];
      applyDraftCard(state, partnerCard);
      if (state.pendingContraption) {
        const idx = state.contraptions.length;
        state.contraptions.push(createContraption(state.pendingContraption, (idx % 6) + 1, 4 + Math.floor(idx / 6), ++state.uidCounter, 1));
        state.pendingContraption = null;
      }
    }
    if (gotFusion) fusionRuns++;
  }
  const rate = fusionRuns / RUNS;
  assert.ok(rate >= 0.95, `Expected >= 95% Fusion access by Wave 4, got ${(rate * 100).toFixed(2)}%`);
});

test('Draft cards are strictly deduplicated across 500 draws', () => {
  for (let i = 0; i < 500; i++) {
    const state = makeSimState(i + 100);
    state.wave = (i % 4) + 1;
    const cards = generateDraftCards(state);
    const keys = cards.map((c) => `${c.kind}:${c.id}`);
    assert.equal(new Set(keys).size, cards.length, `Duplicate draft cards found: ${keys.join(', ')}`);
  }
});

test('All 10 Core Fusions execute their real combat effects', () => {
  // F01 inferno_saw: stick + tick + 6-dir spark burst
  {
    const st = makeSimState();
    const boss = { uid: 10, x: 240, y: 150, w: 120, h: 120, hp: 500, maxHp: 500, isBossPart: true, bossZone: 'core', chilled: 0, burnTurns: 0, burnDmg: 0 };
    const adj = makeEnemy(st, 'crate', 2, 2, 100);
    st.enemies.push(boss, adj);
    const orb = spawnOrb(st, 'inferno_saw', 300, 210, 0, -500);
    processOrbEnemyImpact(st, orb, boss, 0, 1);
    assert.ok(orb.stickTimer > 0, 'F01 must stick to boss');
    const hpBeforeTick = boss.hp;
    processStickDamageTick(st, orb);
    assert.ok(boss.hp < hpBeforeTick, 'F01 stick tick must damage boss');
    const adjHpBefore = adj.hp;
    fireInfernoSparkBurst(st, orb);
    assert.ok(adj.hp < adjHpBefore, 'F01 spark burst must damage nearby enemy');
  }

  // F02 cryo_storm: chill + lightning + Cryo-Lightning Nova on chilled death
  {
    const st = makeSimState();
    const e1 = makeEnemy(st, 'crate', 2, 2, 10);
    const e2 = makeEnemy(st, 'crate', 3, 2, 100);
    st.enemies.push(e1, e2);
    const orb = spawnOrb(st, 'cryo_storm', 180, 200, 0, -500);
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assert.equal(e1.hp, 0);
    assert.ok(e2.chilled >= 1, 'F02 must chill chained/nova enemy');
    assert.ok(e2.hp < 100, 'F02 Cryo-Lightning Nova must damage adjacent enemy on chilled death');
  }

  // F03 midas_cluster: 3 coin-orbs on 3rd bounce
  {
    const st = makeSimState();
    const e1 = makeEnemy(st, 'crate', 3, 2, 200);
    st.enemies.push(e1);
    const orb = spawnOrb(st, 'midas_cluster', 250, 200, 0, -500);
    orb.bounces = 2;
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assert.equal(st.orbs.length, 4, 'F03 must split into 3 additional orbs on 3rd bounce');
  }

  // F04 singularity_hammer: pull + push up + armor strip
  {
    const st = makeSimState();
    const e1 = makeEnemy(st, 'shield_bot', 3, 3, 200);
    const e2 = makeEnemy(st, 'shield_bot', 4, 3, 200);
    const yBefore = e2.y;
    st.enemies.push(e1, e2);
    const orb = spawnOrb(st, 'singularity_hammer', e1.x + 20, e1.y + 20, 0, -500);
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assert.equal(e2.armorStripped, true, 'F04 must strip armor');
    assert.ok(e2.y < yBefore, 'F04 must push enemies upward');
  }

  // F05 chainsaw_railgun: beam between itself and active tesla/buzzsaw orbs
  {
    const st = makeSimState();
    const e1 = makeEnemy(st, 'crate', 1, 2, 200);
    const e2 = makeEnemy(st, 'crate', 3, 2, 200);
    st.enemies.push(e1, e2);
    const rail = spawnOrb(st, 'chainsaw_railgun', 120, 220, 0, -500);
    spawnOrb(st, 'tesla', 450, 220, 0, -500);
    processOrbEnemyImpact(st, rail, e1, 0, 1);
    assert.ok(e2.hp < 200, 'F05 rail-beam must damage enemy intersected between orbs');
  }

  // F06 thermal_shock: 4x Steam Blast on chilled/burning foe
  {
    const st = makeSimState();
    const e1 = makeEnemy(st, 'crate', 2, 2, 200);
    e1.chilled = 1;
    const e2 = makeEnemy(st, 'crate', 3, 2, 200);
    st.enemies.push(e1, e2);
    const orb = spawnOrb(st, 'thermal_shock', e1.x + 20, e1.y + 20, 0, -500);
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assert.ok(e2.hp < 200, 'F06 Steam Blast must damage adjacent enemy');
  }

  // F07 prism_hydra: 4 total copies + Overcharge boost
  {
    const st = makeSimState();
    const con = createContraption('prism', 3, 4, 50, 2);
    st.contraptions.push(con);
    const orb = spawnOrb(st, 'prism_hydra', con.x, con.y, 0, -500);
    processOrbContraptionImpact(st, orb, con);
    assert.equal(st.orbs.length, 4, 'F07 must create 4 total copies');
    assert.ok(orb.overcharge >= 4, 'F07 must grant +2 Overcharge boosts');
  }

  // F10 plasma_reactor: leaves plasma trail segment
  {
    const st = makeSimState();
    const e1 = makeEnemy(st, 'crate', 3, 2, 200);
    st.enemies.push(e1);
    const orb = spawnOrb(st, 'plasma_reactor', 200, 400, 0, -500);
    orb.x = 260; orb.y = 220;
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assert.equal(st.vfx.getPlasmaTrails().length, 1, 'F10 must spawn plasma trail');
  }

  // F11 glacier_monolith: pushes enemy back 1 full row
  {
    const st = makeSimState();
    const e1 = makeEnemy(st, 'crate', 3, 3, 200);
    const y0 = e1.y;
    st.enemies.push(e1);
    const orb = spawnOrb(st, 'glacier_monolith', e1.x + 20, e1.y + 20, 0, -500);
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assert.equal(e1.y, y0 - 70, 'F11 must shove enemy back 1 full row');
  }

  // F14 turbo_comet: +12% DMG per bounce
  {
    const st = makeSimState();
    const e1 = makeEnemy(st, 'crate', 3, 2, 200);
    const orb = spawnOrb(st, 'turbo_comet', 200, 200, 0, -500);
    const d0 = computeOrbDamage(st, orb, e1);
    orb.bounces = 5;
    const d5 = computeOrbDamage(st, orb, e1);
    assert.ok(d5 > d0 * 1.5, 'F14 must scale +12% DMG per bounce');
  }
});

test('Locksmith heals, Laser Turret disables contraption, and Vault 1 Boss Belly exposes', () => {
  const st = makeSimState();
  const lockL = { uid: 1, isBossPart: true, bossZone: 'lock', x: 90, y: 190, w: 120, h: 60, hp: 10, maxHp: 100 };
  const core = { uid: 2, isBossPart: true, bossZone: 'core', x: 230, y: 120, w: 120, h: 120, hp: 300, maxHp: 300, exposed: false };
  st.enemies.push(lockL, core);
  applyDamageToEnemy(st, lockL, 50, 150, 220);
  assert.equal(core.exposed, true, 'Vault 1 Boss Core must expose when both padlocks shatter');

  const st2 = makeSimState();
  const con = createContraption('prism', 3, 5, 88, 1);
  st2.contraptions.push(con);
  const turret = makeEnemy(st2, 'laser_turret', 2, 1, 100);
  const ally = makeEnemy(st2, 'crate', 3, 1, 100);
  ally.hp = 50;
  const smith = makeEnemy(st2, 'locksmith', 4, 1, 100);
  st2.enemies.push(turret, ally, smith);
  advanceTurn(st2);
  assert.equal(con.disabledTurns, 1, 'Laser Turret must disable 1 contraption');
  assert.ok(ally.hp > 50, 'Locksmith must heal adjacent enemy');
});

test('P0-5: Unkillable boss in every Vault causes a breach within bounded turns', () => {
  for (const worldId of [1, 2, 3]) {
    const st = makeSimState(100 + worldId);
    st.world = worldId;
    spawnWave(st, 5);
    assert.ok(st.enemies.length > 0, `Vault ${worldId} boss must spawn`);
    let breachedTurn = -1;
    for (let t = 1; t <= 16; t++) {
      // Keep boss unkillable
      for (const e of st.enemies) e.hp = e.maxHp;
      const breached = advanceTurn(st);
      if (breached) {
        breachedTurn = t;
        break;
      }
    }
    assert.ok(breachedTurn > 0 && breachedTurn <= 12, `Vault ${worldId} unkillable boss must breach within 12 turns, got ${breachedTurn}`);
  }
});

test('P1-3: Knockback (anvil, glacier_monolith, singularity_hammer) and piggy move stay grid-synced and refuse occupied cells', () => {
  const assertGridSynced = (en, label) => {
    assert.equal(en.x, ARENA.WALL + en.col * ARENA.TILE + 4, `${label}: x out of sync with col=${en.col}`);
    assert.equal(en.y, ARENA.TOP_BAR + en.row * ARENA.TILE + 4, `${label}: y out of sync with row=${en.row}`);
  };

  // Anvil knockback updates col/row and x/y in sync, and refuses occupied cell
  {
    const st = makeSimState(11);
    const e1 = makeEnemy(st, 'crate', 3, 3, 500);
    st.enemies.push(e1);
    const orb = spawnOrb(st, 'anvil', e1.x + 20, e1.y + 20, 0, -500);
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assert.equal(e1.row, 2, 'Anvil knockback must decrement row');
    assertGridSynced(e1, 'anvil-open');

    const blocker = makeEnemy(st, 'crate', 3, 1, 500);
    st.enemies.push(blocker);
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assert.equal(e1.row, 2, 'Anvil must not push enemy into occupied cell (3,1)');
    assertGridSynced(e1, 'anvil-blocked');
  }

  // Glacier monolith refuses occupied cell above
  {
    const st = makeSimState(12);
    const blocker = makeEnemy(st, 'crate', 3, 2, 500);
    const target = makeEnemy(st, 'crate', 3, 3, 500);
    st.enemies.push(blocker, target);
    const orb = spawnOrb(st, 'glacier_monolith', target.x + 20, target.y + 20, 0, -500);
    processOrbEnemyImpact(st, orb, target, 0, 1);
    assert.equal(target.row, 3, 'Glacier Monolith must refuse pushing into occupied (3,2)');
    assertGridSynced(target, 'glacier-blocked');
  }

  // Singularity hammer keeps grid synced and never overlaps enemies
  {
    const st = makeSimState(13);
    const e1 = makeEnemy(st, 'shield_bot', 3, 3, 500);
    const e2 = makeEnemy(st, 'shield_bot', 4, 3, 500);
    st.enemies.push(e1, e2);
    const orb = spawnOrb(st, 'singularity_hammer', e1.x + 20, e1.y + 20, 0, -500);
    processOrbEnemyImpact(st, orb, e1, 0, 1);
    assertGridSynced(e1, 'singularity-e1');
    assertGridSynced(e2, 'singularity-e2');
    assert.ok(e1.col !== e2.col || e1.row !== e2.row, 'Singularity hammer must never cause overlapping cells');
  }

  // Piggy lateral move refuses occupied columns
  {
    const st = makeSimState(14);
    const leftBlock = makeEnemy(st, 'crate', 2, 2, 500);
    const piggy = makeEnemy(st, 'piggy', 3, 2, 500);
    const rightBlock = makeEnemy(st, 'crate', 4, 2, 500);
    st.enemies.push(leftBlock, piggy, rightBlock);
    advanceTurn(st);
    assert.equal(piggy.col, 3, 'Piggy flanked on both sides must stay in col 3 and not overlap');
    assertGridSynced(piggy, 'piggy-blocked');
  }
});

test('P1-2: Daily mutators giants_vault knockback and prism_madness boss HP work as described', () => {
  const st = makeSimState(21);
  st.mutators.add('giants_vault');
  const e1 = makeEnemy(st, 'crate', 3, 4, 500);
  st.enemies.push(e1);
  const orb = spawnOrb(st, 'brass', e1.x + 20, e1.y + 20, 0, -500);
  processOrbEnemyImpact(st, orb, e1, 0, 1);
  assert.equal(e1.row, 3, 'giants_vault must knock non-boss enemies back 1 row');
  assert.equal(e1.y, ARENA.TOP_BAR + 3 * ARENA.TILE + 4);

  const stNormal = makeSimState(22);
  stNormal.world = 1;
  spawnWave(stNormal, 5);
  const normalTotal = stNormal.enemies.reduce((s, e) => s + e.maxHp, 0);

  const stPrism = makeSimState(22);
  stPrism.world = 1;
  stPrism.mutators.add('prism_madness');
  spawnWave(stPrism, 5);
  const prismTotal = stPrism.enemies.reduce((s, e) => s + e.maxHp, 0);
  assert.ok(prismTotal >= Math.round(normalTotal * 1.55), `prism_madness must apply 1.6x HP to boss too (normal=${normalTotal}, prism=${prismTotal})`);
});

test('P1-4: Greedy Draft queues multiple new contraptions instead of overwriting pendingContraption', () => {
  const st = makeSimState(30);
  st.pendingContraption = null;
  st.pendingContraptions = [];
  applyDraftCard(st, { kind: 'contraption', id: 'tesla_bumper', upgradeTarget: null });
  applyDraftCard(st, { kind: 'contraption', id: 'golden_bell', upgradeTarget: null });
  assert.equal(st.pendingContraption, 'tesla_bumper', 'First pending contraption must remain first');
  assert.deepEqual(st.pendingContraptions, ['tesla_bumper', 'golden_bell'], 'Both contraptions must be queued');
});

test('P1-5: Fusion tracker using unlocked pools hides unreachable recipes like Turbo Comet', () => {
  const meta = createDefaultMeta();
  const { unlockedOrbs, unlockedCons } = getUnlockedPools(meta);
  const partners = findFusionPartners(['brass', 'brass', 'brass'], [], unlockedOrbs, unlockedCons);
  assert.equal(partners.some((p) => p.fusion.id === 'turbo_comet'), false, 'Fresh player must not see locked Turbo Comet recipe');
});

test('QA-16: Boss breach telegraph countdown tracks remaining turns accurately across all Vaults', () => {
  const emptySt = makeSimState(31);
  emptySt.enemies = [makeEnemy(emptySt, 'crate', 2, 1, 50)];
  assert.equal(getBossTurnsToBreach(emptySt.enemies), null, 'Non-boss waves must return null');

  for (const worldId of [1, 2, 3]) {
    const st = makeSimState(31 + worldId);
    st.world = worldId;
    spawnWave(st, 5);
    const initialTurns = getBossTurnsToBreach(st.enemies);
    assert.ok(initialTurns >= 2 && initialTurns <= 8, `Vault ${worldId} initial boss countdown out of range: ${initialTurns}`);

    let prev = initialTurns;
    let breached = false;
    for (let t = 0; t < initialTurns; t++) {
      breached = advanceTurn(st);
      if (breached) break;
      const next = getBossTurnsToBreach(st.enemies);
      assert.equal(next, Math.max(1, prev - 1), `Vault ${worldId} countdown must decrement each turn`);
      prev = next;
    }
    assert.equal(breached, true, `Vault ${worldId} must breach when countdown reaches 0`);
  }
});
