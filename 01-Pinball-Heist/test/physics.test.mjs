import test from 'node:test';
import assert from 'node:assert/strict';
import { ARENA, PHYSICS } from '../src/config.js';
import { computeAimPreview, stepOrbsPhysics, sweepCircleAABB } from '../src/physics.js';
import { createVfxPool } from '../src/vfx.js';

function makeTestState() {
  return {
    uidCounter: 1,
    world: { twist: 'tnt_every_wave' },
    mutators: new Set(),
    orbs: [],
    enemies: [],
    contraptions: [],
    flipper: { activeTimer: 0, elapsed: 0, charges: 2, maxCharges: 2 },
    vfx: createVfxPool(true),
  };
}

const noopCallbacks = {
  onOrbHitEnemy: () => {},
  onOrbHitWall: () => {},
  onOrbHitContraption: () => {},
  onFlipperHit: () => {},
  onStickTick: () => {},
  onOrbReturned: () => {},
};

test('Zero tunneling at 1250 u/s with 1/120s substep', () => {
  const maxStepDist = PHYSICS.MAX_SPEED * PHYSICS.DT;
  assert.ok(maxStepDist < PHYSICS.ORB_RADIUS, `Expected ${maxStepDist} < ${PHYSICS.ORB_RADIUS}`);

  // Swept collision against thin crate at 1250 u/s
  const hit = sweepCircleAABB(300, 300, 0, -1250, PHYSICS.DT, PHYSICS.ORB_RADIUS, 260, 270, 62, 14);
  assert.ok(hit !== null, 'Swept test must detect thin AABB at 1250 u/s');
  assert.equal(hit.ny, 1);
});

test('One-Way Launch Grace lets 12-deg low bank shots pass through resting flippers', () => {
  const state = makeTestState();
  const rad = (-12 * Math.PI) / 180;
  const spd = PHYSICS.BASE_SPEED;
  state.orbs.push({
    uid: 1, type: 'brass',
    x: ARENA.CANNON_X, y: ARENA.CANNON_Y,
    vx: Math.cos(rad) * spd, vy: Math.sin(rad) * spd,
    radius: PHYSICS.ORB_RADIUS, age: 0.05, bounces: 0,
    overcharge: 1, flipMult: 1, dmgScale: 1, cdMap: {},
  });

  // Step 20 frames (0.16s) - orb should keep moving upward without hitting flippers
  for (let i = 0; i < 20; i++) {
    stepOrbsPhysics(state, PHYSICS.DT, noopCallbacks);
  }
  assert.ok(state.orbs.length === 1);
  assert.ok(state.orbs[0].y < ARENA.CANNON_Y, 'Orb should ascend cleanly past resting flippers');
});

test('Magnetic Catch Field caps downward speed <= 620 u/s and Central Pop-Up Kicker saves center drains', () => {
  const state = makeTestState();
  state.orbs.push({
    uid: 1, type: 'brass',
    x: 300, y: 580,
    vx: 0, vy: 1100,
    radius: PHYSICS.ORB_RADIUS, age: 1.5, bounces: 3,
    overcharge: 1, flipMult: 1, dmgScale: 1, cdMap: {},
  });

  stepOrbsPhysics(state, PHYSICS.DT, noopCallbacks);
  assert.ok(state.orbs[0].vy <= PHYSICS.CATCH_MAX_VY, `Expected vy <= 620, got ${state.orbs[0].vy}`);

  // Activate flipper sweep (Central Kicker covers x=265..335)
  state.flipper.activeTimer = PHYSICS.FLIP_SWEEP_TIME;
  state.flipper.elapsed = 0.03;
  let flipped = false;
  let crit = false;
  stepOrbsPhysics(state, PHYSICS.DT, {
    ...noopCallbacks,
    onFlipperHit: (_orb, isCrit) => { flipped = true; crit = isCrit; },
  });
  assert.equal(flipped, true, 'Central Pop-Up Kicker must save center drain');
  assert.equal(crit, true, 'Inside 110ms tip window must award Gold Crit');
  assert.ok(state.orbs[0].vy < 0, 'Orb must launch upward after flipper hit');
});

test('Post-wall bounce enforces |vy| >= 0.14 * speed', () => {
  const state = makeTestState();
  state.orbs.push({
    uid: 1, type: 'brass',
    x: ARENA.WALL + 2, y: 300,
    vx: -780, vy: 5,
    radius: PHYSICS.ORB_RADIUS, age: 1.0, bounces: 1,
    overcharge: 1, flipMult: 1, dmgScale: 1, cdMap: {},
  });

  stepOrbsPhysics(state, PHYSICS.DT, noopCallbacks);
  const orb = state.orbs[0];
  const spd = Math.hypot(orb.vx, orb.vy);
  assert.ok(Math.abs(orb.vy) >= PHYSICS.MIN_VY_RATIO * spd - 1e-3);
});

test('P0-1: Vault 3 lava_chutes ignites orbs hitting side wall at y in [160, 560]', () => {
  const state = makeTestState();
  state.world = 3;
  state.orbs.push({
    uid: 1, type: 'brass',
    x: ARENA.WALL + PHYSICS.ORB_RADIUS + 2, y: 360,
    vx: -600, vy: -400,
    radius: PHYSICS.ORB_RADIUS, age: 0.5, bounces: 0,
    overcharge: 1, flipMult: 1, dmgScale: 1, ignited: false, cdMap: {},
  });

  stepOrbsPhysics(state, PHYSICS.DT, noopCallbacks);
  assert.equal(state.orbs[0].ignited, true, 'Vault 3 side-wall hit at y=360 must ignite orb');
});

test('P0-1: Vault 2 wall_mirrors changes vy per spec and matches aim preview within 2 deg', () => {
  const state = makeTestState();
  state.world = 2;
  const angleRad = -Math.PI + 0.62;
  const spd = PHYSICS.BASE_SPEED;
  state.orbs.push({
    uid: 1, type: 'brass',
    x: ARENA.CANNON_X, y: ARENA.CANNON_Y,
    vx: Math.cos(angleRad) * spd, vy: Math.sin(angleRad) * spd,
    radius: PHYSICS.ORB_RADIUS, age: 0, bounces: 0,
    overcharge: 1, flipMult: 1, dmgScale: 1, ignited: false, cdMap: {},
  });

  let simWallHit = null;
  let preHitVy = null;
  for (let step = 0; step < 240 && !simWallHit; step++) {
    const prevVy = state.orbs[0].vy;
    stepOrbsPhysics(state, PHYSICS.DT, {
      ...noopCallbacks,
      onOrbHitWall: (orb, side) => {
        if (side === 'left' || side === 'right') {
          preHitVy = prevVy;
          simWallHit = { x: orb.x, y: orb.y, vx: orb.vx, vy: orb.vy, side };
        }
      },
    });
  }
  assert.ok(simWallHit !== null, 'Simulated orb must hit side wall');
  assert.ok(simWallHit.y >= 160 && simWallHit.y <= 560, `Expected wall hit in [160,560], got ${simWallHit.y}`);
  assert.ok(simWallHit.vy < preHitVy - 30, `Vault 2 wall_mirrors must deflect vy upward (pre=${preHitVy}, post=${simWallHit.vy})`);

  const pts = computeAimPreview(angleRad, 2, 'wall_mirrors', [], []);
  assert.ok(pts.length >= 3, 'Aim preview must include bounce path');
  let bounceIdx = pts.findIndex((p, idx) => idx > 0 && p.isBounce);
  if (bounceIdx === -1) bounceIdx = 1;
  assert.ok(bounceIdx + 1 < pts.length, 'Preview must have segment after first bounce');
  const prevDir = Math.atan2(pts[bounceIdx + 1].y - pts[bounceIdx].y, pts[bounceIdx + 1].x - pts[bounceIdx].x);
  const simDir = Math.atan2(simWallHit.vy, simWallHit.vx);
  let diffDeg = Math.abs((prevDir - simDir) * (180 / Math.PI));
  if (diffDeg > 180) diffDeg = 360 - diffDeg;
  assert.ok(diffDeg <= 2.0, `Preview post-bounce angle must be within 2 deg of simulated (diff=${diffDeg.toFixed(2)} deg)`);
});
