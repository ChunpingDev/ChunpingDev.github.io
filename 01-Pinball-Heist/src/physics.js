// Deterministic 1/120s Swept 2D Physics Solver (Zero Tunneling, Magnetic Flipper, One-Way Grace)

import { ARENA, PHYSICS, WORLDS } from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function clampSpeedAndVertical(orb, minVyRatio = PHYSICS.MIN_VY_RATIO) {
  let spd = Math.hypot(orb.vx, orb.vy);
  if (spd < 1) {
    orb.vx = 0;
    orb.vy = -PHYSICS.BASE_SPEED;
    return;
  }
  if (spd > PHYSICS.MAX_SPEED) {
    const s = PHYSICS.MAX_SPEED / spd;
    orb.vx *= s;
    orb.vy *= s;
    spd = PHYSICS.MAX_SPEED;
  }
  const minVy = minVyRatio * spd;
  if (Math.abs(orb.vy) < minVy) {
    const signY = orb.vy >= 0 ? 1 : -1;
    orb.vy = signY * minVy;
    const remX = Math.sqrt(Math.max(0, spd * spd - orb.vy * orb.vy));
    orb.vx = (orb.vx >= 0 ? 1 : -1) * remX;
  }
}

// Swept circle vs AABB: returns { t, nx, ny } in [0, 1] or null
export function sweepCircleAABB(cx, cy, vx, vy, dt, r, rx, ry, rw, rh) {
  const ex = rx - r;
  const ey = ry - r;
  const ew = rw + 2 * r;
  const eh = rh + 2 * r;
  const dx = vx * dt;
  const dy = vy * dt;

  // Already overlapping?
  if (cx >= ex && cx <= ex + ew && cy >= ey && cy <= ey + eh) {
    const dl = cx - ex;
    const dr = ex + ew - cx;
    const dtTop = cy - ey;
    const db = ey + eh - cy;
    const m = Math.min(dl, dr, dtTop, db);
    if (m === dl) return { t: 0, nx: -1, ny: 0 };
    if (m === dr) return { t: 0, nx: 1, ny: 0 };
    if (m === dtTop) return { t: 0, nx: 0, ny: -1 };
    return { t: 0, nx: 0, ny: 1 };
  }

  let tMin = 0;
  let tMax = 1;
  let hitNx = 0;
  let hitNy = 0;

  if (Math.abs(dx) < 1e-8) {
    if (cx < ex || cx > ex + ew) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (ex - cx) * inv;
    let t2 = (ex + ew - cx) * inv;
    let nx = -1;
    if (t1 > t2) {
      const tmp = t1; t1 = t2; t2 = tmp;
      nx = 1;
    }
    if (t1 > tMin) { tMin = t1; hitNx = nx; hitNy = 0; }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-8) {
    if (cy < ey || cy > ey + eh) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (ey - cy) * inv;
    let t2 = (ey + eh - cy) * inv;
    let ny = -1;
    if (t1 > t2) {
      const tmp = t1; t1 = t2; t2 = tmp;
      ny = 1;
    }
    if (t1 > tMin) { tMin = t1; hitNx = 0; hitNy = ny; }
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }

  if (tMin >= 0 && tMin <= 1 && (hitNx !== 0 || hitNy !== 0)) {
    return { t: tMin, nx: hitNx, ny: hitNy };
  }
  return null;
}

// Swept circle vs static circle: returns { t, nx, ny } or null
export function sweepCircleCircle(cx, cy, vx, vy, dt, r1, tx, ty, r2) {
  const sumR = r1 + r2;
  const ox = cx - tx;
  const oy = cy - ty;
  const dx = vx * dt;
  const dy = vy * dt;

  const distSq = ox * ox + oy * oy;
  if (distSq <= sumR * sumR) {
    const d = Math.sqrt(distSq) || 1;
    return { t: 0, nx: ox / d, ny: oy / d };
  }

  const a = dx * dx + dy * dy;
  if (a < 1e-8) return null;
  const b = 2 * (ox * dx + oy * dy);
  const c = distSq - sumR * sumR;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t = (-b - sqrtD) / (2 * a);
  if (t < 0 || t > 1) return null;
  const hx = ox + dx * t;
  const hy = oy + dy * t;
  const len = Math.hypot(hx, hy) || 1;
  return { t, nx: hx / len, ny: hy / len };
}

// Segment distance + closest point for apron slopes
export function resolveCircleSegment(orb, x1, y1, x2, y2, restitution = 0.85) {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const lenSq = sx * sx + sy * sy;
  if (lenSq < 1e-6) return false;
  const t = clamp(((orb.x - x1) * sx + (orb.y - y1) * sy) / lenSq, 0, 1);
  const px = x1 + t * sx;
  const py = y1 + t * sy;
  const dx = orb.x - px;
  const dy = orb.y - py;
  const dist = Math.hypot(dx, dy);
  const minDist = orb.radius + 4;
  if (dist < minDist && dist > 1e-6) {
    const nx = dx / dist;
    const ny = dy / dist;
    orb.x = px + nx * minDist;
    orb.y = py + ny * minDist;
    const vn = orb.vx * nx + orb.vy * ny;
    if (vn < 0) {
      orb.vx -= (1 + restitution) * vn * nx;
      orb.vy -= (1 + restitution) * vn * ny;
      return true;
    }
  }
  return false;
}

export function applyWallMirrorDeflection(vx, vy) {
  const spd = Math.hypot(vx, vy) || PHYSICS.BASE_SPEED;
  const ux = vx / spd;
  const uy = vy / spd - PHYSICS.WALL_MIRROR_DEFLECT;
  const len = Math.hypot(ux, uy) || 1;
  return { vx: (ux / len) * spd, vy: (uy / len) * spd };
}

// Compute predictive dotted aim path (ballistic stepped preview matching real physics)
export function computeAimPreview(angleRad, maxBounces = 2, worldTwist = null, enemies = [], contraptions = [], gravScale = 1.0) {
  const pts = [{ x: ARENA.CANNON_X, y: ARENA.CANNON_Y, hit: false, isBounce: false }];
  const orb = {
    x: ARENA.CANNON_X,
    y: ARENA.CANNON_Y,
    vx: Math.cos(angleRad) * PHYSICS.BASE_SPEED,
    vy: Math.sin(angleRad) * PHYSICS.BASE_SPEED,
  };
  const r = PHYSICS.ORB_RADIUS;
  const dt = PHYSICS.DT;
  const minX = ARENA.WALL + r;
  const maxX = ARENA.WIDTH - ARENA.WALL - r;
  const minY = ARENA.TOP_BAR + r;
  const maxY = ARENA.DANGER_Y - 12;

  let bounces = 0;
  let stepsSinceSample = 0;

  for (let step = 0; step < 480 && bounces <= maxBounces; step++) {
    orb.vy += PHYSICS.GRAVITY * gravScale * dt;

    let bestHit = null;
    let hitType = null;

    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      if (en.hp <= 0) continue;
      const hit = sweepCircleAABB(orb.x, orb.y, orb.vx, orb.vy, dt, r, en.x, en.y, en.w, en.h);
      if (hit && (!bestHit || hit.t < bestHit.t)) {
        bestHit = hit;
        hitType = 'enemy';
      }
    }

    for (let i = 0; i < contraptions.length; i++) {
      const con = contraptions[i];
      if (con.retracted || con.disabledTurns > 0) continue;
      if (con.type === 'prism' || con.type === 'portal' || con.type === 'grav_turbine') continue;
      const hitR = con.type === 'tesla_bumper' || con.type === 'grinder_wheel' ? 24 : 22;
      const hit = sweepCircleCircle(orb.x, orb.y, orb.vx, orb.vy, dt, r, con.x, con.y, hitR);
      if (hit && (!bestHit || hit.t < bestHit.t)) {
        bestHit = hit;
        hitType = 'contraption';
      }
    }

    let bounced = false;
    if (bestHit) {
      orb.x += orb.vx * dt * bestHit.t;
      orb.y += orb.vy * dt * bestHit.t;
      const vn = orb.vx * bestHit.nx + orb.vy * bestHit.ny;
      if (vn < 0) {
        orb.vx -= 2 * vn * bestHit.nx;
        orb.vy -= 2 * vn * bestHit.ny;
      }
      orb.x += bestHit.nx * 0.6;
      orb.y += bestHit.ny * 0.6;
      clampSpeedAndVertical(orb);
      pts.push({ x: orb.x, y: orb.y, hit: true, isBounce: true });
      bounces++;
      stepsSinceSample = 0;
      bounced = true;
    } else {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
    }

    if (orb.x < minX) {
      orb.x = minX;
      orb.vx = Math.abs(orb.vx);
      if (worldTwist === 'wall_mirrors' && orb.y >= PHYSICS.WALL_TWIST_Y_MIN && orb.y <= PHYSICS.WALL_TWIST_Y_MAX) {
        const d = applyWallMirrorDeflection(orb.vx, orb.vy);
        orb.vx = d.vx;
        orb.vy = d.vy;
      }
      clampSpeedAndVertical(orb);
      pts.push({ x: orb.x, y: orb.y, hit: false, isBounce: true });
      bounces++;
      stepsSinceSample = 0;
      bounced = true;
    } else if (orb.x > maxX) {
      orb.x = maxX;
      orb.vx = -Math.abs(orb.vx);
      if (worldTwist === 'wall_mirrors' && orb.y >= PHYSICS.WALL_TWIST_Y_MIN && orb.y <= PHYSICS.WALL_TWIST_Y_MAX) {
        const d = applyWallMirrorDeflection(orb.vx, orb.vy);
        orb.vx = d.vx;
        orb.vy = d.vy;
      }
      clampSpeedAndVertical(orb);
      pts.push({ x: orb.x, y: orb.y, hit: false, isBounce: true });
      bounces++;
      stepsSinceSample = 0;
      bounced = true;
    }

    if (orb.y < minY) {
      orb.y = minY;
      orb.vy = Math.abs(orb.vy);
      clampSpeedAndVertical(orb);
      pts.push({ x: orb.x, y: orb.y, hit: false, isBounce: true });
      bounces++;
      stepsSinceSample = 0;
      bounced = true;
    } else if (orb.y >= maxY && orb.vy > 0) {
      pts.push({ x: orb.x, y: maxY, hit: false, isBounce: false });
      break;
    }

    if (!bounced) {
      stepsSinceSample++;
      if (stepsSinceSample >= 3) {
        pts.push({ x: orb.x, y: orb.y, hit: false, isBounce: false });
        stepsSinceSample = 0;
      }
    }
  }
  return pts;
}

export function stepOrbsPhysics(state, dt, callbacks) {
  const { orbs, enemies, contraptions, flipper, world, mutators } = state;
  const worldDef = world && typeof world === 'object' ? world : (WORLDS[world] || WORLDS[1]);
  const gravScale = mutators.has('pinball_wizard') ? 1.6 : 1.0;
  const minX = ARENA.WALL + PHYSICS.ORB_RADIUS;
  const maxX = ARENA.WIDTH - ARENA.WALL - PHYSICS.ORB_RADIUS;
  const minY = ARENA.TOP_BAR + PHYSICS.ORB_RADIUS;

  for (let i = orbs.length - 1; i >= 0; i--) {
    const orb = orbs[i];
    if (orb.recalling) {
      const dx = ARENA.CANNON_X - orb.x;
      const dy = ARENA.CANNON_Y - orb.y;
      const d = Math.hypot(dx, dy);
      if (d < 22) {
        orbs.splice(i, 1);
        callbacks.onOrbReturned(orb, false);
        continue;
      }
      const pull = 1600 * dt;
      orb.x += (dx / d) * pull;
      orb.y += (dy / d) * pull;
      continue;
    }

    orb.age += dt;
    if (orb.stickTimer > 0) {
      orb.stickTimer -= dt;
      orb.stickTick -= dt;
      if (orb.stickTick <= 0) {
        orb.stickTick = 0.16;
        callbacks.onStickTick(orb);
      }
      if (orb.stickTimer <= 0) {
        orb.vy = Math.abs(orb.vy) < 200 ? -620 : orb.vy;
        if (callbacks.onStickEnd) callbacks.onStickEnd(orb);
      }
      continue;
    }

    if (orb.age >= PHYSICS.MAX_FLIGHT_TIME) {
      orb.recalling = true;
      continue;
    }

    // Gravity
    const orbGrav = (orb.type === 'anvil' || orb.type === 'glacier_monolith')
      ? PHYSICS.GRAVITY * 1.35 * gravScale
      : PHYSICS.GRAVITY * gravScale;
    orb.vy += orbGrav * dt;

    // Magnetic Catch Field (y = 560..735 when falling)
    if (orb.vy > 0 && orb.y >= PHYSICS.CATCH_Y_MIN && orb.y <= PHYSICS.CATCH_Y_MAX) {
      if (orb.vy > PHYSICS.CATCH_MAX_VY) {
        orb.vy = PHYSICS.CATCH_MAX_VY;
      }
    }

    // Grav-Turbine continuous curve field
    for (let c = 0; c < contraptions.length; c++) {
      const con = contraptions[c];
      if (con.disabledTurns > 0 || con.retracted) continue;
      if (con.type === 'grav_turbine') {
        const dx = orb.x - con.x;
        const dy = orb.y - con.y;
        const rad = con.level >= 3 ? 115 : 90;
        if (dx * dx + dy * dy <= rad * rad) {
          orb.vy -= (con.level >= 3 ? 980 : 720) * dt;
          if (con.level >= 3) {
            orb.vx *= 1 + 0.35 * dt;
          }
        }
      }
    }

    // Decrement per-contraption cooldowns
    if (orb.cdMap) {
      for (const k in orb.cdMap) {
        orb.cdMap[k] -= dt;
        if (orb.cdMap[k] <= 0) delete orb.cdMap[k];
      }
    }

    // Swept collision against Enemies (find earliest hit in [0, 1])
    let bestHit = null;
    let bestEnemy = null;
    for (let e = 0; e < enemies.length; e++) {
      const en = enemies[e];
      if (en.hp <= 0) continue;
      const hit = sweepCircleAABB(
        orb.x, orb.y, orb.vx, orb.vy, dt,
        orb.radius, en.x, en.y, en.w, en.h
      );
      if (hit && (!bestHit || hit.t < bestHit.t)) {
        bestHit = hit;
        bestEnemy = en;
      }
    }

    if (bestHit && bestEnemy) {
      orb.x += orb.vx * dt * bestHit.t;
      orb.y += orb.vy * dt * bestHit.t;
      // Reflect velocity
      const vn = orb.vx * bestHit.nx + orb.vy * bestHit.ny;
      if (vn < 0) {
        orb.vx -= 2 * vn * bestHit.nx;
        orb.vy -= 2 * vn * bestHit.ny;
      }
      orb.x += bestHit.nx * 0.6;
      orb.y += bestHit.ny * 0.6;
      clampSpeedAndVertical(orb);
      callbacks.onOrbHitEnemy(orb, bestEnemy, bestHit.nx, bestHit.ny);
    } else {
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
    }

    // Side & Top Walls
    const r = orb.radius;
    if (orb.x < ARENA.WALL + r) {
      orb.x = ARENA.WALL + r;
      orb.vx = Math.abs(orb.vx);
      if (worldDef.twist === 'wall_mirrors' && orb.y >= PHYSICS.WALL_TWIST_Y_MIN && orb.y <= PHYSICS.WALL_TWIST_Y_MAX) {
        const d = applyWallMirrorDeflection(orb.vx, orb.vy);
        orb.vx = d.vx;
        orb.vy = d.vy;
      } else if (worldDef.twist === 'lava_chutes' && orb.y >= PHYSICS.WALL_TWIST_Y_MIN && orb.y <= PHYSICS.WALL_TWIST_Y_MAX) {
        orb.ignited = true;
      }
      clampSpeedAndVertical(orb);
      callbacks.onOrbHitWall(orb, 'left');
    } else if (orb.x > ARENA.WIDTH - ARENA.WALL - r) {
      orb.x = ARENA.WIDTH - ARENA.WALL - r;
      orb.vx = -Math.abs(orb.vx);
      if (worldDef.twist === 'wall_mirrors' && orb.y >= PHYSICS.WALL_TWIST_Y_MIN && orb.y <= PHYSICS.WALL_TWIST_Y_MAX) {
        const d = applyWallMirrorDeflection(orb.vx, orb.vy);
        orb.vx = d.vx;
        orb.vy = d.vy;
      } else if (worldDef.twist === 'lava_chutes' && orb.y >= PHYSICS.WALL_TWIST_Y_MIN && orb.y <= PHYSICS.WALL_TWIST_Y_MAX) {
        orb.ignited = true;
      }
      clampSpeedAndVertical(orb);
      callbacks.onOrbHitWall(orb, 'right');
    }

    if (orb.y < ARENA.TOP_BAR + r) {
      orb.y = ARENA.TOP_BAR + r;
      orb.vy = Math.abs(orb.vy);
      clampSpeedAndVertical(orb);
      callbacks.onOrbHitWall(orb, 'top');
    }

    // Contraptions check (respecting 0.25s per-contraption CD)
    for (let c = 0; c < contraptions.length; c++) {
      const con = contraptions[c];
      if (con.disabledTurns > 0 || con.retracted) continue;
      if (orb.cdMap && orb.cdMap[con.uid] > 0) continue;

      let triggered = false;
      if (con.type === 'prism' || con.type === 'spring_trampoline') {
        const bw = con.type === 'spring_trampoline' ? 62 : 56;
        const bh = 14;
        if (Math.abs(orb.x - con.x) <= bw / 2 + r && Math.abs(orb.y - con.y) <= bh / 2 + r) {
          triggered = true;
          if (con.type === 'spring_trampoline' && orb.vy > 0) {
            orb.vy = -Math.max(Math.abs(orb.vy) * 1.15, PHYSICS.BASE_SPEED * 0.95);
            orb.y = con.y - bh / 2 - r - 1;
            clampSpeedAndVertical(orb);
          }
        }
      } else {
        const hitR = con.type === 'tesla_bumper' || con.type === 'grinder_wheel' ? 24 : 22;
        const dx = orb.x - con.x;
        const dy = orb.y - con.y;
        const dSq = dx * dx + dy * dy;
        const minD = r + hitR;
        if (dSq <= minD * minD) {
          triggered = true;
          if (con.type === 'tesla_bumper' || con.type === 'grinder_wheel' || con.type === 'furnace_anvil') {
            const d = Math.sqrt(dSq) || 1;
            const nx = dx / d;
            const ny = dy / d;
            orb.x = con.x + nx * (minD + 1);
            orb.y = con.y + ny * (minD + 1);
            const spd = Math.min(PHYSICS.MAX_SPEED, Math.hypot(orb.vx, orb.vy) * 1.25);
            orb.vx = nx * spd;
            orb.vy = ny * spd;
            if (con.type === 'grinder_wheel') {
              orb.vx += (orb.vx >= 0 ? 1 : -1) * 180;
            }
            clampSpeedAndVertical(orb);
          }
        }
      }

      if (triggered) {
        if (!orb.cdMap) orb.cdMap = {};
        orb.cdMap[con.uid] = PHYSICS.CONTRAPTION_CD;
        callbacks.onOrbHitContraption(orb, con);
      }
    }

    // Sloped Outer Brass Aprons (funnel orbs into Flippers)
    resolveCircleSegment(orb, ARENA.WALL, ARENA.APRON_LEFT_Y0, ARENA.FLIP_LEFT_X0, ARENA.APRON_INNER_Y, 0.85);
    resolveCircleSegment(orb, ARENA.WIDTH - ARENA.WALL, ARENA.APRON_RIGHT_Y0, ARENA.FLIP_RIGHT_X1, ARENA.APRON_INNER_Y, 0.85);

    // One-Way Launch Grace: freshly launched orbs (vy < 0 && age < 0.35s) pass cleanly through resting flippers
    const inGrace = orb.vy < 0 && orb.age < PHYSICS.LAUNCH_GRACE;
    if (!inGrace) {
      // Active Flipper Slam + Central Pop-Up Brass Kicker
      const inCatchX = orb.x >= ARENA.FLIP_LEFT_X0 - r && orb.x <= ARENA.FLIP_RIGHT_X1 + r;
      const inCatchY = orb.y >= PHYSICS.CATCH_Y_MIN && orb.y <= PHYSICS.CATCH_Y_MAX;
      if (flipper.activeTimer > 0 && inCatchX && inCatchY && !orb.justFlipped) {
        const isCrit = flipper.elapsed <= PHYSICS.CRIT_TIP_WINDOW;
        const speedMult = isCrit ? PHYSICS.CRIT_FLIP_SPEED_MULT : PHYSICS.GOOD_FLIP_SPEED_MULT;
        const dmgMult = isCrit ? PHYSICS.CRIT_FLIP_DMG_MULT : PHYSICS.GOOD_FLIP_DMG_MULT;
        const newSpeed = clamp(Math.hypot(orb.vx, orb.vy) * speedMult, PHYSICS.BASE_SPEED, PHYSICS.MAX_SPEED);
        // Aim upward toward center/opposite side depending on x
        const normX = clamp((orb.x - ARENA.CANNON_X) / 110, -1, 1);
        const launchAngle = -Math.PI / 2 + normX * 0.42;
        orb.vx = Math.cos(launchAngle) * newSpeed;
        orb.vy = Math.sin(launchAngle) * newSpeed;
        orb.y = Math.min(orb.y, ARENA.FLIP_Y - r - 6);
        orb.justFlipped = true;
        callbacks.onFlipperHit(orb, isCrit, dmgMult);
      } else if (orb.y < PHYSICS.CATCH_Y_MIN - 20) {
        orb.justFlipped = false;
      }
    }

    // Drain below bottom
    if (orb.y > ARENA.HEIGHT + r + 8) {
      orbs.splice(i, 1);
      callbacks.onOrbReturned(orb, true);
    }
  }
}
