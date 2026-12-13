// 60fps Canvas2D Renderer + Expressive Pip Mascot + 3 Mechanical Bosses + Zero Runtime shadowBlur

import { ARENA, CONTRAPTIONS, FUSIONS, ORBS, PHYSICS, WORLDS } from './config.js';
import { computeAimPreview } from './physics.js';
import { getCannonTier, getDailyMutator, getSkinDef } from './meta.js';
import { getBossTurnsToBreach, getSweetSpotCells, tileToXY } from './heist.js';
import { getLang, t, tContraption, tMutator, tWorld } from './i18n/index.js';

const INK = '#141926';

export function createRenderer(canvas, atlas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const bgCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (bgCanvas) {
    bgCanvas.width = ARENA.WIDTH;
    bgCanvas.height = ARENA.HEIGHT;
  }
  const bgCtx = bgCanvas ? bgCanvas.getContext('2d', { alpha: false }) : null;
  let lastBgWorld = -1;

  function ensureBgCache(worldId, world) {
    if (!bgCtx || lastBgWorld === worldId) return;
    lastBgWorld = worldId;
    bgCtx.fillStyle = world.floorBg;
    bgCtx.fillRect(0, 0, ARENA.WIDTH, ARENA.HEIGHT);

    bgCtx.strokeStyle = world.gridLine;
    bgCtx.lineWidth = 1.5;
    bgCtx.beginPath();
    for (let c = 0; c <= ARENA.COLS; c++) {
      const gx = ARENA.WALL + c * ARENA.TILE;
      bgCtx.moveTo(gx, ARENA.TOP_BAR);
      bgCtx.lineTo(gx, ARENA.DANGER_Y);
    }
    for (let r = 0; r <= ARENA.ROWS - 1; r++) {
      const gy = ARENA.TOP_BAR + r * ARENA.TILE;
      bgCtx.moveTo(ARENA.WALL, gy);
      bgCtx.lineTo(ARENA.WIDTH - ARENA.WALL, gy);
    }
    bgCtx.stroke();

    bgCtx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    bgCtx.fillRect(
      ARENA.WALL,
      ARENA.TOP_BAR + ARENA.BUILD_ROW_MIN * ARENA.TILE,
      ARENA.COLS * ARENA.TILE,
      (ARENA.BUILD_ROW_MAX - ARENA.BUILD_ROW_MIN + 1) * ARENA.TILE
    );
  }

  function render(state, timeSec) {
    const world = WORLDS[state.world] || WORLDS[1];
    const shake = state.vfx.getShakeOffset();

    ctx.save();
    const sx = canvas.width / ARENA.WIDTH;
    const sy = canvas.height / ARENA.HEIGHT;
    ctx.scale(sx, sy);
    ctx.translate(shake.x, shake.y);

    // 1. Arena Floor + Grid + Build Zone (cached offscreen)
    if (bgCanvas) {
      ensureBgCache(state.world, world);
      ctx.drawImage(bgCanvas, 0, 0);
    } else {
      ctx.fillStyle = world.floorBg;
      ctx.fillRect(0, 0, ARENA.WIDTH, ARENA.HEIGHT);
    }

    // Gold Fever spotlights
    if (state.feverTimer > 0) {
      ctx.globalAlpha = state.meta?.settings?.reducedMotion ? 0.06 : 0.14;
      ctx.fillStyle = '#FFD84D';
      for (let i = 0; i < 3; i++) {
        const ang = timeSec * 1.4 + i * 2.1;
        ctx.beginPath();
        ctx.moveTo(ARENA.CANNON_X, ARENA.CANNON_Y);
        ctx.lineTo(ARENA.CANNON_X + Math.cos(ang - 0.18) * 900, ARENA.CANNON_Y - Math.abs(Math.sin(ang)) * 900 - 200);
        ctx.lineTo(ARENA.CANNON_X + Math.cos(ang + 0.18) * 900, ARENA.CANNON_Y - Math.abs(Math.sin(ang)) * 900 - 200);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 2. Danger Line at y = 680 (batched dashed stroke)
    ctx.fillStyle = INK;
    ctx.fillRect(ARENA.WALL, ARENA.DANGER_Y - 3, ARENA.WIDTH - ARENA.WALL * 2, 6);
    ctx.strokeStyle = state.row8Threat ? '#FF4757' : '#E5A93B';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 14]);
    ctx.beginPath();
    ctx.moveTo(ARENA.WALL, ARENA.DANGER_Y);
    ctx.lineTo(ARENA.WIDTH - ARENA.WALL, ARENA.DANGER_Y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Integrated Recessed Brass Magnetic Catch Arc (pulses warm gold when orb enters y=560..735)
    const orbInCatch = state.orbs.some((o) => o.vy > 0 && o.y >= PHYSICS.CATCH_Y_MIN && o.y <= PHYSICS.CATCH_Y_MAX);
    ctx.beginPath();
    ctx.arc(ARENA.CANNON_X, ARENA.FLIP_Y + 42, 140, Math.PI * 1.15, Math.PI * 1.85);
    ctx.strokeStyle = orbInCatch ? 'rgba(255, 216, 77, 0.42)' : 'rgba(229, 169, 59, 0.14)';
    ctx.lineWidth = orbInCatch ? 10 : 6;
    ctx.stroke();

    // 3. Sweet-Spot Placement Rings
    if (state.mode === 'PLACING' || state.draggingCon) {
      const spots = getSweetSpotCells(state);
      const pulse = 0.75 + 0.25 * Math.sin(timeSec * 6);
      for (const s of spots) {
        const pt = tileToXY(s.col, s.row);
        ctx.save();
        ctx.strokeStyle = '#2ED573';
        ctx.lineWidth = 3.5;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(46, 213, 115, 0.16)';
        ctx.fill();
        ctx.restore();
      }
    }

    // 4. Contraptions (Rows 4..7)
    for (const con of state.contraptions) {
      if (con.retracted) continue;
      drawContraption(ctx, con, atlas, timeSec, state.hoveredConUid === con.uid);
    }

    // 5. Enemies & Multi-Part Bosses
    const reducedMotion = !!state.meta?.settings?.reducedMotion;
    for (const en of state.enemies) {
      if (en.hp <= 0) continue;
      drawEnemy(ctx, en, atlas, state.world, timeSec, reducedMotion);
    }

    // Compute Boss Advance telegraph state (batched path, banner drawn in layer 12)
    const bossTurnsLeft = getBossTurnsToBreach(state.enemies);
    let bossLowestY = 0;
    if (bossTurnsLeft !== null) {
      const arrowYOffset = Math.sin(timeSec * 6) * 3;
      ctx.fillStyle = bossTurnsLeft <= 1 ? '#FF4757' : '#FFE066';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < state.enemies.length; i++) {
        const en = state.enemies[i];
        if (en.hp <= 0 || !en.isBossPart) continue;
        const bx = en.x + en.w / 2;
        const by = en.y + en.h + 8 + arrowYOffset;
        if (en.y + en.h > bossLowestY) bossLowestY = en.y + en.h;
        ctx.moveTo(bx - 10, by);
        ctx.lineTo(bx + 10, by);
        ctx.lineTo(bx, by + 11);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
    }

    // 6. Predictive Aim Arc (raycasts against walls, enemies, and solid contraptions)
    if (state.mode === 'AIMING') {
      const bounces = 2 + (state.meta.upgrades.laser || 0);
      const gravScale = state.mutators && state.mutators.has('pinball_wizard') ? 1.6 : 1.0;
      const pts = computeAimPreview(state.aimAngle, bounces, world.twist, state.enemies, state.contraptions, gravScale);
      ctx.save();
      ctx.strokeStyle = '#FFD84D';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -timeSec * 36;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 1; i < pts.length; i++) {
        if (!pts[i].isBounce && i !== pts.length - 1) continue;
        if (pts[i].hit) {
          // Ghost-orb radius ring so orb-radius offset before TNT/crates reads intuitively
          ctx.beginPath();
          ctx.arc(pts[i].x, pts[i].y, PHYSICS.ORB_RADIUS, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(255, 224, 102, 0.75)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = pts[i].hit ? '#FF6B2B' : '#FFD84D';
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 7. Orbs
    for (const orb of state.orbs) {
      drawOrb(ctx, orb, atlas, state.meta.settings.colorblind);
    }

    // 8. Sloped Brass Aprons & Twin Flippers + Central Pop-Up Kicker
    drawApronsAndFlippers(ctx, state, world);

    // 9. Animated Pip the Spark-Raccoon + Evolving Brass Cannon
    drawPipMascot(ctx, state, timeSec);
    drawBrassCannon(ctx, state, world);

    // 10. Steel Walls, World Twists & Top Vault Header Bar
    drawWallsAndHeader(ctx, state, world);

    // 11. VFX Layer
    state.vfx.render(ctx, atlas);

    // 12. Diegetic Onboarding Prompts & Boss Advance Telegraph Banner (above aim preview)
    if (bossTurnsLeft !== null) {
      const warnMsg = bossTurnsLeft <= 1
        ? t('callouts.bossIncoming')
        : t('callouts.bossTurns', { n: bossTurnsLeft });
      const warnColor = bossTurnsLeft <= 1 ? '#FF4757' : '#FFD84D';
      drawPillPrompt(ctx, 300, Math.min(ARENA.DANGER_Y - 26, Math.max(82, bossLowestY + 34)), warnMsg, warnColor, 0);
    }
    if (state.showAimPrompt && state.mode === 'AIMING') {
      const msg = state.isMobile ? t('prompts.aimMobile') : t('prompts.aim');
      drawPillPrompt(ctx, 300, 495, msg, '#FFD84D', timeSec);
    } else if (state.flipTutorialActive && state.mode === 'IN_FLIGHT') {
      drawPillPrompt(ctx, 300, 520, t('prompts.flip'), '#FFE066', timeSec);
    } else if (state.mode === 'PLACING') {
      const pId = state.pendingContraption;
      const pName = pId && CONTRAPTIONS[pId]
        ? tContraption(pId, 'name', CONTRAPTIONS[pId].name).toUpperCase()
        : t('draft.contraption');
      const qLen = Array.isArray(state.pendingContraptions) ? state.pendingContraptions.length : 1;
      const msg = qLen > 1
        ? t('prompts.placeQueue', { name: pName, n: qLen })
        : t('prompts.placeTap', { name: pName });
      drawPillPrompt(ctx, 300, 295, msg, '#2ED573', timeSec);
    }

    ctx.restore();
  }

  return { render };
}

function drawContraption(ctx, con, atlas, timeSec, isHovered) {
  const pulse = con.pulseTimer > 0 ? 1 + con.pulseTimer * 0.6 : 1;
  ctx.save();
  ctx.translate(con.x, con.y);
  ctx.scale(pulse, pulse);

  if (isHovered) {
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  if (con.disabledTurns > 0) ctx.globalAlpha = 0.45;

  const sprite = atlas.contraptions && atlas.contraptions[con.type];
  if (sprite) {
    ctx.drawImage(sprite, -36, -36, 72, 72);
  }

  if (con.type === 'tesla_bumper' && con.disabledTurns === 0) {
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2;
    const arcAng = timeSec * 7;
    ctx.beginPath();
    ctx.arc(0, 0, 26, arcAng, arcAng + 0.8);
    ctx.stroke();
  }

  if (con.type === 'grav_turbine') {
    ctx.save();
    ctx.rotate(timeSec * 5);
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
    }
    ctx.restore();
  } else if (con.type === 'prism') {
    ctx.fillStyle = INK;
    ctx.font = '900 11px "Rubik", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(con.level >= 3 ? '×3' : '×2', 4, 0);
  }

  if (con.disabledTurns > 0) {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#FF3B6B';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -14); ctx.lineTo(14, 14);
    ctx.moveTo(14, -14); ctx.lineTo(-14, 14);
    ctx.stroke();
  }

  // Centered level pips neatly docked on bottom rim
  for (let i = 0; i < con.level; i++) {
    const px = (i - (con.level - 1) / 2) * 9;
    ctx.beginPath();
    ctx.arc(px, 28, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD84D';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(ctx, en, atlas, worldId, timeSec, reducedMotion = false) {
  ctx.save();
  const cx = en.x + en.w / 2;
  const cy = en.y + en.h / 2;
  ctx.translate(cx, cy);
  const sq = en.squash || 1;
  ctx.scale(sq, 2 - sq);

  if (en.isBossPart) {
    drawBossPart(ctx, en, worldId, reducedMotion);
  } else {
    const sprite = atlas.enemies[en.type] || atlas.enemies.crate;
    if (en.flashTimer > 0) {
      if (reducedMotion) {
        ctx.drawImage(sprite, -en.w / 2 - 3, -en.h / 2 - 3, en.w + 6, en.h + 6);
        ctx.fillStyle = 'rgba(255, 236, 179, 0.38)';
        ctx.fillRect(-en.w / 2, -en.h / 2, en.w, en.h);
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-en.w / 2, -en.h / 2, en.w, en.h);
      }
    } else {
      ctx.drawImage(sprite, -en.w / 2 - 3, -en.h / 2 - 3, en.w + 6, en.h + 6);
    }

    // Progressive damage cracks (<60% and <30% HP)
    const ratio = en.hp / Math.max(1, en.maxHp);
    if (ratio < 0.6) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-en.w * 0.25, -en.h * 0.3);
      ctx.lineTo(-en.w * 0.05, -en.h * 0.05);
      ctx.lineTo(-en.w * 0.18, en.h * 0.15);
      if (ratio < 0.3) {
        ctx.moveTo(en.w * 0.22, -en.h * 0.25);
        ctx.lineTo(en.w * 0.05, 0);
        ctx.lineTo(en.w * 0.24, en.h * 0.22);
      }
      ctx.stroke();
    }
  }

  if (en.chilled > 0) {
    ctx.strokeStyle = '#48DBFB';
    ctx.lineWidth = 3;
    ctx.strokeRect(-en.w / 2, -en.h / 2, en.w, en.h);
  }
  if (en.burnTurns > 0) {
    ctx.strokeStyle = '#FF6B2B';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-en.w / 2 + 2, -en.h / 2 + 2, en.w - 4, en.h - 4);
  }

  // Clean dark HP badge pill so crate geometry never cuts behind HP digits
  const hpText = String(en.hp);
  ctx.font = '900 14px "Exo 2", sans-serif';
  const pillW = Math.max(28, hpText.length * 9 + 14);
  const hpY = en.isBossPart ? en.h * 0.32 : en.h * 0.24;
  ctx.fillStyle = 'rgba(20, 25, 38, 0.9)';
  ctx.beginPath();
  ctx.roundRect(-pillW / 2, hpY - 10, pillW, 20, 8);
  ctx.fill();
  ctx.fillStyle = en.exposed ? '#FFE066' : '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hpText, 0, hpY + 1);

  ctx.restore();
}

const bossGradCache = new WeakMap();

function getBossGradCache(ctx) {
  let map = bossGradCache.get(ctx);
  if (!map) {
    map = new Map();
    bossGradCache.set(ctx, map);
  }
  return map;
}

function drawBossPart(ctx, en, worldId, reducedMotion = false) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  const gCache = getBossGradCache(ctx);

  if (en.bossZone === 'lock') {
    // Chain link anchor + Sculpted 3D Forged Iron & Brass Padlock
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -en.h * 0.55);
    ctx.lineTo(0, -en.h * 0.28);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -en.h * 0.26, 17, Math.PI, 0);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    const lockKey = `lock:${en.h}`;
    let grad = gCache.get(lockKey);
    if (!grad) {
      grad = ctx.createLinearGradient(0, -en.h * 0.2, 0, en.h * 0.45);
      grad.addColorStop(0, '#FFD84D');
      grad.addColorStop(1, '#B45309');
      gCache.set(lockKey, grad);
    }
    const flashFill = reducedMotion ? '#FDE68A' : '#FFFFFF';
    ctx.fillStyle = en.flashTimer > 0 ? flashFill : grad;
    ctx.beginPath();
    ctx.roundRect(-en.w / 2 + 12, -en.h * 0.2, en.w - 24, en.h * 0.68, 10);
    ctx.fill();
    ctx.stroke();

    // Corner rivets + Keyhole
    ctx.fillStyle = '#475569';
    [[-en.w / 2 + 18, -en.h * 0.12], [en.w / 2 - 18, -en.h * 0.12]].forEach(([rx, ry]) => {
      ctx.beginPath(); ctx.arc(rx, ry, 2.5, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-3, 0, 6, 10);
    return;
  }

  if (en.bossZone === 'tumbler') {
    // Combination Wheel Tumbler (7-7-7) with metallic drum shading
    const tKey = `tumbler:${en.h}:${en.lit ? 1 : 0}`;
    let grad = gCache.get(tKey);
    if (!grad) {
      grad = ctx.createLinearGradient(0, -en.h / 2, 0, en.h / 2);
      grad.addColorStop(0, en.lit ? '#FFF7CC' : '#FDE68A');
      grad.addColorStop(0.5, en.lit ? '#FFE066' : '#E5A93B');
      grad.addColorStop(1, '#9A6B16');
      gCache.set(tKey, grad);
    }
    const flashFill = reducedMotion ? '#FDE68A' : '#FFFFFF';
    ctx.fillStyle = en.flashTimer > 0 ? flashFill : grad;
    ctx.beginPath();
    ctx.roundRect(-en.w / 2 + 4, -en.h / 2 + 4, en.w - 8, en.h - 8, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '900 22px "Rubik", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('7', 0, -4);
    return;
  }

  // Sculpted Multi-Part Boss Core + Top Boss HP Bar
  const hpRatio = Math.max(0, Math.min(1, en.hp / Math.max(1, en.maxHp)));
  const cKey = `core:${en.w}x${en.h}:${en.exposed ? 1 : 0}:${en.color}:${en.shade}`;
  let coreGrad = gCache.get(cKey);
  if (!coreGrad) {
    coreGrad = ctx.createLinearGradient(-en.w / 2, -en.h / 2, en.w / 2, en.h / 2);
    coreGrad.addColorStop(0, en.exposed ? '#FFF7CC' : '#F5C542');
    coreGrad.addColorStop(0.55, en.color);
    coreGrad.addColorStop(1, en.shade);
    gCache.set(cKey, coreGrad);
  }
  const flashFill = reducedMotion ? '#FDE68A' : '#FFFFFF';
  ctx.fillStyle = en.flashTimer > 0 ? flashFill : coreGrad;
  ctx.beginPath();
  ctx.roundRect(-en.w / 2, -en.h / 2, en.w, en.h, 14);
  ctx.fill();
  ctx.stroke();

  // Inner bolted armor frame & corner steel rivets
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(-en.w / 2 + 7, -en.h / 2 + 7, en.w - 14, en.h - 14);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;

  if (worldId === 1) {
    // Brass Piggy-Safe: Riveted Ears + Angry Mechanical Eyes + Spinning Safe Dial Belly
    ctx.fillStyle = '#E5A93B';
    ctx.fillRect(-en.w * 0.38, -en.h * 0.56, 18, 12);
    ctx.strokeRect(-en.w * 0.38, -en.h * 0.56, 18, 12);
    ctx.fillRect(en.w * 0.38 - 18, -en.h * 0.56, 18, 12);
    ctx.strokeRect(en.w * 0.38 - 18, -en.h * 0.56, 18, 12);

    // Mechanical Eyes
    ctx.fillStyle = '#141926';
    ctx.fillRect(-26, -34, 18, 10);
    ctx.fillRect(8, -34, 18, 10);
    ctx.fillStyle = en.exposed ? '#2ED573' : '#FF4757';
    ctx.fillRect(-22, -32, 10, 6);
    ctx.fillRect(12, -32, 10, 6);

    // Spinning Steel Combination Safe Dial / Exposed Gold Belly
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fillStyle = en.exposed ? '#FFE066' : '#475569';
    ctx.fill();
    ctx.stroke();
    if (!en.exposed) {
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-16, 0); ctx.lineTo(16, 0);
      ctx.moveTo(0, -16); ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.strokeStyle = INK;
    } else {
      ctx.fillStyle = '#FFF7CC';
      ctx.beginPath(); ctx.arc(-6, -4, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(8, 3, 6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (worldId === 3) {
    // Vulcan's Furnace Core: Molten Reactor + Riveted Iron Blast Doors with Hazard Stripes
    ctx.beginPath();
    ctx.arc(0, -6, 28, 0, Math.PI * 2);
    ctx.fillStyle = '#FF6B2B';
    ctx.fill();
    ctx.stroke();
    if (en.shielded) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(-en.w / 2 + 4, -en.h / 2 + 6, en.w / 2 - 6, en.h - 12);
      ctx.strokeRect(-en.w / 2 + 4, -en.h / 2 + 6, en.w / 2 - 6, en.h - 12);
      ctx.fillRect(2, -en.h / 2 + 6, en.w / 2 - 6, en.h - 12);
      ctx.strokeRect(2, -en.h / 2 + 6, en.w / 2 - 6, en.h - 12);
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, -6, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#112B26';
    ctx.fill();
    ctx.stroke();
  }

  // Top Boss HP Bar
  ctx.fillStyle = INK;
  ctx.fillRect(-en.w / 2 + 8, -en.h / 2 - 12, en.w - 16, 8);
  ctx.fillStyle = '#FF4757';
  ctx.fillRect(-en.w / 2 + 10, -en.h / 2 - 10, (en.w - 20) * hpRatio, 4);
}

const overchargeBadgeCache = new Map();

function getOverchargeBadge(mult) {
  let entry = overchargeBadgeCache.get(mult);
  if (entry) return entry;
  if (typeof document === 'undefined') return null;
  if (overchargeBadgeCache.size >= 32) overchargeBadgeCache.clear();
  const c = document.createElement('canvas');
  c.width = 44;
  c.height = 18;
  const bctx = c.getContext('2d');
  bctx.font = '900 11px "Rubik", sans-serif';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.strokeStyle = INK;
  bctx.lineWidth = 3;
  bctx.strokeText(`×${mult}`, 22, 9);
  bctx.fillStyle = '#FFE066';
  bctx.fillText(`×${mult}`, 22, 9);
  overchargeBadgeCache.set(mult, c);
  return c;
}

function drawOrb(ctx, orb, atlas, colorblind) {
  const sprite = atlas.orbs[orb.type] || atlas.orbs.brass;
  const d = orb.radius * 2.45;
  if (orb.overcharge > 1) {
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = orb.overcharge >= 8 ? 'rgba(244, 114, 182, 0.45)' : 'rgba(255, 224, 102, 0.45)';
    ctx.fill();
  }
  ctx.drawImage(sprite, orb.x - d / 2, orb.y - d / 2, d, d);
  if (orb.overcharge > 1) {
    const badge = getOverchargeBadge(orb.overcharge);
    if (badge) ctx.drawImage(badge, orb.x - 22, orb.y - orb.radius - 16);
  }
  if (colorblind) {
    const def = ORBS[orb.type] || FUSIONS[orb.type];
    const sym = (def && def.badge) ? def.badge : orb.type.slice(0, 1).toUpperCase();
    ctx.save();
    ctx.font = '900 11px "Rubik", "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeText(sym, orb.x, orb.y + 0.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(sym, orb.x, orb.y + 0.5);
    ctx.restore();
  }
}

function drawApronsAndFlippers(ctx, state, world) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ARENA.WALL, ARENA.APRON_LEFT_Y0);
  ctx.lineTo(ARENA.FLIP_LEFT_X0, ARENA.APRON_INNER_Y);
  ctx.moveTo(ARENA.WIDTH - ARENA.WALL, ARENA.APRON_RIGHT_Y0);
  ctx.lineTo(ARENA.FLIP_RIGHT_X1, ARENA.APRON_INNER_Y);
  ctx.stroke();

  ctx.strokeStyle = world.trim;
  ctx.lineWidth = 5;
  ctx.stroke();

  const active = state.flipper.activeTimer > 0;
  const angleOffset = active ? 0.52 : -0.22;

  ctx.save();
  ctx.translate(ARENA.FLIP_LEFT_X0, ARENA.FLIP_Y);
  ctx.rotate(-angleOffset);
  drawFlipperBlade(ctx, 72, active);
  ctx.restore();

  ctx.save();
  ctx.translate(ARENA.FLIP_RIGHT_X1, ARENA.FLIP_Y);
  ctx.rotate(angleOffset);
  drawFlipperBlade(ctx, -72, active);
  ctx.restore();

  // Spring-mounted Central Pop-Up Brass Kicker
  const kickY = active ? ARENA.FLIP_Y - 16 : ARENA.FLIP_Y + 4;
  ctx.fillStyle = INK;
  ctx.fillRect(ARENA.KICKER_X0, kickY - 3, ARENA.KICKER_X1 - ARENA.KICKER_X0, 12);
  ctx.fillStyle = active ? '#FFE066' : '#E5A93B';
  ctx.fillRect(ARENA.KICKER_X0 + 2, kickY - 1, ARENA.KICKER_X1 - ARENA.KICKER_X0 - 4, 8);

  const maxC = Math.min(4, state.flipper.maxCharges);
  for (let i = 0; i < maxC; i++) {
    const px = 148 - i * 16;
    const py = 724;
    ctx.beginPath();
    ctx.arc(px, py, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < state.flipper.charges || state.feverTimer > 0 ? '#FFD84D' : '#334155';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawFlipperBlade(ctx, len, active) {
  const dir = len > 0 ? 1 : -1;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(len, -4);
  ctx.lineTo(len, 4);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fillStyle = active ? '#FFE066' : '#E5A93B';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Crimson rubber bounce sleeve
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(dir > 0 ? 14 : len + 6, -5, Math.abs(len) - 20, 4);

  // Pivot bolt
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#CBD5E1';
  ctx.fill();
  ctx.stroke();
}

export function drawPipCharacter(ctx, x, y, scale, state, timeSec) {
  const skin = getSkinDef(state.meta.equippedSkin);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Emerald scarf + trailing knot
  ctx.fillStyle = skin.scarf;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 13, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(10, 12);
  ctx.lineTo(20, 18);
  ctx.lineTo(14, 21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ears with inner pink/cream
  const earTwitch = Math.sin(timeSec * 5) * 1.5;
  ctx.fillStyle = skin.coat;
  [[-1, -1], [1, 1]].forEach(([dir, tDir]) => {
    ctx.beginPath();
    ctx.moveTo(dir * 12, -10);
    ctx.lineTo(dir * 18, -23 + earTwitch * tDir);
    ctx.lineTo(dir * 4, -16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Fluffy head + cheek tufts
  ctx.beginPath();
  ctx.arc(0, -2, 16.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bandit mask
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.ellipse(-6.5, -2, 6.5, 4.8, -0.15, 0, Math.PI * 2);
  ctx.ellipse(6.5, -2, 6.5, 4.8, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Eyes tracking aimAngle
  const lookX = Math.cos(state.aimAngle) * 1.8;
  const lookY = Math.sin(state.aimAngle) * 1.4;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-6 + lookX, -2 + lookY, 2.5, 0, Math.PI * 2);
  ctx.arc(6 + lookX, -2 + lookY, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-5.6 + lookX, -2 + lookY, 1.1, 0, Math.PI * 2);
  ctx.arc(6.4 + lookX, -2 + lookY, 1.1, 0, Math.PI * 2);
  ctx.fill();

  // Pointed muzzle + shiny nose + smirk
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.ellipse(0, 5, 7.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 2.5, 3, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1, 6, 3.2, 0.1, Math.PI - 0.2);
  ctx.stroke();

  // Oversized aviator goggles
  const gogglesDown = state.feverTimer > 0 || state.overchargePeak >= 4;
  const gy = gogglesDown ? -3 : -14;
  ctx.fillStyle = '#E5A93B';
  ctx.beginPath();
  ctx.arc(-6.5, gy, 5.8, 0, Math.PI * 2);
  ctx.arc(6.5, gy, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = skin.goggle;
  ctx.beginPath();
  ctx.arc(-6.5, gy, 3.4, 0, Math.PI * 2);
  ctx.arc(6.5, gy, 3.4, 0, Math.PI * 2);
  ctx.fill();

  if (state.row8Threat) {
    ctx.fillStyle = '#48DBFB';
    ctx.beginPath();
    ctx.arc(17, -8 + (timeSec * 12) % 6, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gloved raccoon paws gripping bottom edge
  ctx.fillStyle = '#D97706';
  ctx.beginPath();
  ctx.arc(-11, 18, 5, 0, Math.PI * 2);
  ctx.arc(11, 18, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawPipMascot(ctx, state, timeSec) {
  drawPipCharacter(ctx, 515, 708 + Math.sin(timeSec * 3.5) * 1.5, 1.0, state, timeSec);
}

function drawBrassCannon(ctx, state, world) {
  const tier = getCannonTier(state.meta);
  const recoil = state.cannonRecoil || 0;
  ctx.save();
  ctx.translate(ARENA.CANNON_X, ARENA.CANNON_Y);
  ctx.rotate(state.aimAngle + Math.PI / 2);
  ctx.translate(0, recoil);

  if (tier >= 3) {
    // Triple Gatling / Sun-Cannon outer barrels
    ctx.fillStyle = INK;
    ctx.fillRect(-17, -30, 34, 28);
    ctx.fillStyle = tier >= 4 ? '#FFD84D' : '#CBD5E1';
    ctx.fillRect(-14, -27, 6, 22);
    ctx.fillRect(8, -27, 6, 22);
  }

  // Main barrel
  ctx.fillStyle = INK;
  ctx.fillRect(-13, -34, 26, 34);
  ctx.fillStyle = tier >= 4 ? '#FFD84D' : world.trim;
  ctx.fillRect(-10, -31, 20, 28);
  if (tier >= 2) {
    ctx.fillStyle = '#FFF7CC';
    ctx.fillRect(-6, -31, 4, 24);
  }
  ctx.fillStyle = INK;
  ctx.fillRect(-15, -36, 30, 8);
  ctx.fillStyle = '#FFE066';
  ctx.fillRect(-12, -34, 24, 4);

  ctx.restore();

  ctx.beginPath();
  ctx.arc(ARENA.CANNON_X, ARENA.CANNON_Y + 4, 18, Math.PI, 0);
  ctx.fillStyle = world.trim;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.stroke();
}

let cachedHeaderCanvas = null;
let cachedHeaderKey = '';

function drawWallsAndHeader(ctx, state, world) {
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, ARENA.WALL, ARENA.HEIGHT);
  ctx.fillRect(ARENA.WIDTH - ARENA.WALL, 0, ARENA.WALL, ARENA.HEIGHT);

  ctx.fillStyle = world.trim;
  ctx.fillRect(ARENA.WALL - 4, ARENA.TOP_BAR, 4, ARENA.HEIGHT - ARENA.TOP_BAR);
  ctx.fillRect(ARENA.WIDTH - ARENA.WALL, ARENA.TOP_BAR, 4, ARENA.HEIGHT - ARENA.TOP_BAR);

  const twistH = PHYSICS.WALL_TWIST_Y_MAX - PHYSICS.WALL_TWIST_Y_MIN;
  if (world.twist === 'wall_mirrors') {
    ctx.fillStyle = '#2ED573';
    ctx.fillRect(ARENA.WALL - 5, PHYSICS.WALL_TWIST_Y_MIN, 6, twistH);
    ctx.fillRect(ARENA.WIDTH - ARENA.WALL - 1, PHYSICS.WALL_TWIST_Y_MIN, 6, twistH);
  } else if (world.twist === 'lava_chutes') {
    ctx.fillStyle = '#FF6B2B';
    ctx.fillRect(ARENA.WALL - 5, PHYSICS.WALL_TWIST_Y_MIN, 6, twistH);
    ctx.fillRect(ARENA.WIDTH - ARENA.WALL - 1, PHYSICS.WALL_TWIST_Y_MIN, 6, twistH);
  }

  const headerKey = `${getLang()}|${state.world}|${state.isDaily ? 1 : 0}|${state.overdriveDepth}|${state.wave}`;
  const mut = getDailyMutator().mutator;
  const mutName = tMutator(mut.id, 'name', mut.name);
  const wName = tWorld(state.world, 'name', world.name);
  const leftLabel = state.isDaily
    ? t('hud.headerDaily', { name: mutName }).toUpperCase()
    : t('hud.headerVault', { w: state.world, name: wName }).toUpperCase();
  const rightLabel = state.overdriveDepth > 1
    ? t('hud.headerRightDepth', { d: state.overdriveDepth, w: state.wave }).toUpperCase()
    : t('hud.headerRightWave', { w: state.wave }).toUpperCase();

  if (typeof document !== 'undefined') {
    if (!cachedHeaderCanvas) {
      cachedHeaderCanvas = document.createElement('canvas');
      cachedHeaderCanvas.width = ARENA.WIDTH;
      cachedHeaderCanvas.height = ARENA.TOP_BAR;
    }
    if (cachedHeaderKey !== headerKey) {
      cachedHeaderKey = headerKey;
      const hctx = cachedHeaderCanvas.getContext('2d', { alpha: false });
      hctx.fillStyle = INK;
      hctx.fillRect(0, 0, ARENA.WIDTH, ARENA.TOP_BAR);
      hctx.fillStyle = world.trim;
      hctx.fillRect(0, ARENA.TOP_BAR - 4, ARENA.WIDTH, 4);
      hctx.fillStyle = '#F8FAFC';
      hctx.font = '900 15px "Rubik", "PingFang SC", "Microsoft YaHei", sans-serif';
      hctx.textAlign = 'left';
      hctx.textBaseline = 'middle';
      hctx.fillText(leftLabel, 20, 24, 330);
      hctx.textAlign = 'right';
      hctx.fillStyle = '#FFD84D';
      hctx.fillText(rightLabel, ARENA.WIDTH - 20, 24, 210);
    }
    ctx.drawImage(cachedHeaderCanvas, 0, 0);
    return;
  }

  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, ARENA.WIDTH, ARENA.TOP_BAR);
  ctx.fillStyle = world.trim;
  ctx.fillRect(0, ARENA.TOP_BAR - 4, ARENA.WIDTH, 4);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '900 15px "Rubik", "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(leftLabel, 20, 24, 330);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFD84D';
  ctx.fillText(rightLabel, ARENA.WIDTH - 20, 24, 210);
}

const pillWidthCache = {};

export function clearRenderTextCaches() {
  cachedHeaderKey = '';
  for (const k of Object.keys(pillWidthCache)) delete pillWidthCache[k];
}

function drawPillPrompt(ctx, x, y, text, color, timeSec) {
  const bob = timeSec ? Math.sin(timeSec * 4) * 3 : 0;
  ctx.save();
  ctx.font = '900 14px "Rubik", "PingFang SC", "Microsoft YaHei", sans-serif';
  let w = pillWidthCache[text];
  if (!w) {
    w = Math.min(552, ctx.measureText(text).width + 32);
    pillWidthCache[text] = w;
  }
  const h = 32;
  ctx.fillStyle = 'rgba(20, 25, 38, 0.92)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2 + bob, w, h, 16);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + bob + 1, 524);
  ctx.restore();
}
