// Startup Offscreen Sprite Atlas Baking (Thick #141926 Ink, 2-Tone Cel Shading, Zero Runtime shadowBlur)

import { CONTRAPTIONS, ENEMIES, FUSIONS, ORBS } from './config.js';

const ATLAS_INK = '#141926';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function roundRectPath(ctx, rx, ry, rw, rh, rr) {
  ctx.beginPath();
  ctx.moveTo(rx + rr, ry);
  ctx.lineTo(rx + rw - rr, ry);
  ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + rr);
  ctx.lineTo(rx + rw, ry + rh - rr);
  ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - rr, ry + rh);
  ctx.lineTo(rx + rr, ry + rh);
  ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - rr);
  ctx.lineTo(rx, ry + rr);
  ctx.quadraticCurveTo(rx, ry, rx + rr, ry);
  ctx.closePath();
}

function drawOrbSprite(def, size = 48) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.36;

  if (def.id === 'buzzsaw' || def.id === 'inferno_saw' || def.id === 'chainsaw_railgun') {
    ctx.strokeStyle = ATLAS_INK;
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * (r + 1), cy + Math.sin(a) * (r + 1));
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-2, -4);
      ctx.lineTo(5, 0);
      ctx.lineTo(-2, 4);
      ctx.closePath();
      ctx.fillStyle = def.id === 'inferno_saw' ? '#FF6B2B' : '#E2E8F0';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
  ctx.fillStyle = ATLAS_INK;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = def.color;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 1.05, 0, Math.PI * 2);
  ctx.rect(0, 0, size, size);
  ctx.fillStyle = def.shade;
  ctx.globalAlpha = 0.45;
  ctx.fill('evenodd');
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.36, r * 0.28, r * 0.16, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fill();

  ctx.strokeStyle = ATLAS_INK;
  ctx.fillStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  if (def.id === 'tesla' || def.id === 'cryo_storm' || def.id === 'plasma_reactor' || def.id === 'chainsaw_railgun') {
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 8);
    ctx.lineTo(cx - 4, cy + 1);
    ctx.lineTo(cx + 1, cy + 1);
    ctx.lineTo(cx - 2, cy + 8);
    ctx.lineTo(cx + 5, cy - 1);
    ctx.lineTo(cx, cy - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (def.id === 'frost' || def.id === 'glacier_monolith') {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = cx + Math.cos(a) * 6.5;
      const py = cy + Math.sin(a) * 6.5;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (def.id === 'splitter' || def.id === 'prism_hydra') {
    ctx.beginPath();
    ctx.arc(cx - 4, cy + 3, 2.8, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy + 3, 2.8, 0, Math.PI * 2);
    ctx.arc(cx, cy - 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (def.id === 'midas' || def.id === 'midas_cluster') {
    ctx.fillRect(cx - 2, cy - 6, 4, 12);
    ctx.strokeRect(cx - 2, cy - 6, 4, 12);
  } else if (def.id === 'ember' || def.id === 'thermal_shock') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.quadraticCurveTo(cx + 7, cy + 1, cx, cy + 7);
    ctx.quadraticCurveTo(cx - 7, cy + 1, cx, cy - 7);
    ctx.fillStyle = '#FFE066';
    ctx.fill();
    ctx.stroke();
  } else if (def.id === 'anvil' || def.id === 'singularity_hammer') {
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(cx - 7, cy - 4, 14, 6);
    ctx.strokeRect(cx - 7, cy - 4, 14, 6);
  }

  return c;
}

// Square 72x72 contraption canvases so Draft/Workshop icons never stretch!
function drawContraptionSprite(type) {
  const c = makeCanvas(72, 72);
  const ctx = c.getContext('2d');
  const cx = 36;
  const cy = 36;
  ctx.strokeStyle = ATLAS_INK;
  ctx.lineWidth = 2.5;

  if (type === 'prism') {
    roundRectPath(ctx, 5, 25, 62, 22, 6);
    ctx.fillStyle = ATLAS_INK;
    ctx.fill();
    roundRectPath(ctx, 8, 28, 56, 16, 4);
    ctx.fillStyle = '#00D2D3';
    ctx.fill();
    ctx.fillStyle = '#A5F3FC';
    ctx.beginPath();
    ctx.moveTo(15, 28); ctx.lineTo(31, 28); ctx.lineTo(24, 44); ctx.lineTo(12, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#E5A93B';
    ctx.fillRect(6, 26, 8, 20);
    ctx.strokeRect(6, 26, 8, 20);
    ctx.fillRect(58, 26, 8, 20);
    ctx.strokeRect(58, 26, 8, 20);
  } else if (type === 'spring_trampoline') {
    ctx.fillStyle = '#9A6B16';
    ctx.fillRect(14, 41, 9, 11);
    ctx.strokeRect(14, 41, 9, 11);
    ctx.fillRect(49, 41, 9, 11);
    ctx.strokeRect(49, 41, 9, 11);
    roundRectPath(ctx, 5, 24, 62, 18, 7);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.fillRect(11, 27, 50, 5);
  } else if (type === 'tesla_bumper') {
    // 4 radial brass spark-prongs + copper transformer ring + concentric coils + cyan dome
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = '#FFD84D';
      ctx.fillRect(19, -4, 9, 8);
      ctx.strokeRect(19, -4, 9, 8);
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 23, 0, Math.PI * 2);
    ctx.fillStyle = ATLAS_INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#D97706';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 3.5, cy - 3.5, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#E0F2FE';
    ctx.fill();
  } else if (type === 'golden_bell') {
    // Top crown + flared sculpted brass bell + curved specular band + swinging clapper
    ctx.beginPath();
    ctx.arc(cx, cy - 19, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#E5A93B';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + 3, cy + 19, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#B45309';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 21, cy + 14);
    ctx.quadraticCurveTo(cx - 14, cy + 8, cx - 14, cy - 4);
    ctx.quadraticCurveTo(cx - 12, cy - 18, cx, cy - 18);
    ctx.quadraticCurveTo(cx + 12, cy - 18, cx + 14, cy - 4);
    ctx.quadraticCurveTo(cx + 14, cy + 8, cx + 21, cy + 14);
    ctx.closePath();
    ctx.fillStyle = '#FFD84D';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFF7CC';
    ctx.beginPath();
    ctx.ellipse(cx - 6, cy - 3, 3.5, 10, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'furnace_anvil') {
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 6);
    ctx.lineTo(cx + 22, cy - 6);
    ctx.lineTo(cx + 12, cy + 6);
    ctx.lineTo(cx + 16, cy + 18);
    ctx.lineTo(cx - 16, cy + 18);
    ctx.lineTo(cx - 12, cy + 6);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FF6B2B';
    ctx.fillRect(cx - 18, cy - 10, 36, 7);
    ctx.strokeRect(cx - 18, cy - 10, 36, 7);
  } else if (type === 'grav_turbine') {
    ctx.beginPath();
    ctx.arc(cx, cy, 23, 0, Math.PI * 2);
    ctx.fillStyle = '#E5A93B';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#141926';
    ctx.fill();
  } else if (type === 'grinder_wheel') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(15, -5);
      ctx.lineTo(25, 0);
      ctx.lineTo(15, 5);
      ctx.closePath();
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#E11D48';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD84D';
    ctx.fill();
    ctx.stroke();
  } else if (type === 'portal') {
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#581C87';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fillStyle = '#C084FC';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#F5D0FE';
    ctx.fill();
  }

  return c;
}

function drawEnemySprite(def) {
  const w = (def.w || 1) * 64;
  const h = (def.h || 1) * 64;
  const c = makeCanvas(w + 8, h + 8);
  const ctx = c.getContext('2d');
  const x = 4;
  const y = 4;
  const rad = 10;

  roundRectPath(ctx, x, y, w, h, rad);
  ctx.fillStyle = ATLAS_INK;
  ctx.fill();

  roundRectPath(ctx, x + 3, y + 3, w - 6, h - 6, rad - 2);
  ctx.fillStyle = def.color;
  ctx.fill();

  roundRectPath(ctx, x + 3, y + h * 0.62, w - 6, h * 0.38 - 3, rad - 3);
  ctx.fillStyle = def.shade;
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(x + 8, y + 6, w - 16, 6);

  ctx.strokeStyle = ATLAS_INK;
  ctx.lineWidth = 2.5;

  if (def.shape === 'tnt') {
    for (let sx = 10; sx < w - 14; sx += 14) {
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(x + sx, y + 8, 12, h - 16);
      ctx.strokeRect(x + sx, y + 8, 12, h - 16);
    }
    ctx.fillStyle = '#141926';
    ctx.fillRect(x + 4, y + h * 0.36, w - 8, 16);
    ctx.fillStyle = '#FFD84D';
    ctx.font = '900 12px "Rubik", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', x + w / 2, y + h * 0.36 + 8);
  } else if (def.shape === 'crate') {
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 12); ctx.lineTo(x + w - 12, y + h - 12);
    ctx.moveTo(x + w - 12, y + 12); ctx.lineTo(x + 12, y + h - 12);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    [[x + 4, y + 4], [x + w - 12, y + 4], [x + 4, y + h - 12], [x + w - 12, y + h - 12]].forEach(([bx, by]) => {
      ctx.fillRect(bx, by, 8, 8);
      ctx.strokeRect(bx, by, 8, 8);
    });
  } else if (def.shape === 'strongbox' || def.shape === 'safe') {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.38, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE066';
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 6, y + h * 0.38); ctx.lineTo(x + w / 2 + 6, y + h * 0.38);
    ctx.moveTo(x + w / 2, y + h * 0.38 - 6); ctx.lineTo(x + w / 2, y + h * 0.38 + 6);
    ctx.stroke();
  } else if (def.shape === 'shield') {
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(x + 6, y + h - 16, w - 12, 10);
    ctx.strokeRect(x + 6, y + h - 16, w - 12, 10);
  } else if (def.shape === 'piggy') {
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(x + 10, y + 2, 10, 8);
    ctx.strokeRect(x + 10, y + 2, 10, 8);
    ctx.fillRect(x + w - 20, y + 2, 10, 8);
    ctx.strokeRect(x + w - 20, y + 2, 10, 8);
    ctx.fillStyle = '#FCA5A5';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h * 0.4, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (def.shape === 'drone') {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.36, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#A7F3D0';
    ctx.fill();
    ctx.stroke();
  } else if (def.shape === 'turret') {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.38, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#FF3B6B';
    ctx.fill();
    ctx.stroke();
  } else if (def.shape === 'dozer') {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x + 6, y + h - 14, w - 12, 8);
    ctx.strokeRect(x + 6, y + h - 14, w - 12, 8);
  } else if (def.shape === 'golem') {
    ctx.fillStyle = '#FFE066';
    ctx.fillRect(x + w * 0.25, y + 4, w * 0.5, 10);
    ctx.strokeRect(x + w * 0.25, y + 4, w * 0.5, 10);
    ctx.fillStyle = '#141926';
    ctx.fillRect(x + 22, y + 28, 16, 12);
    ctx.fillRect(x + w - 38, y + 28, 16, 12);
    ctx.fillStyle = '#FF4757';
    ctx.fillRect(x + 26, y + 32, 8, 5);
    ctx.fillRect(x + w - 34, y + 32, 8, 5);
  }

  return c;
}

function drawCoinSprite() {
  const c = makeCanvas(24, 24);
  const ctx = c.getContext('2d');
  ctx.beginPath();
  ctx.arc(12, 12, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = ATLAS_INK;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(12, 12, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = '#FFD84D';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(10, 10, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = '#FFF7CC';
  ctx.fill();
  return c;
}

function drawUiIcon(kind) {
  const c = makeCanvas(36, 36);
  const ctx = c.getContext('2d');
  ctx.strokeStyle = ATLAS_INK;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, 2, 2, 32, 32, 8);
  ctx.fillStyle = '#1E293B';
  ctx.fill();
  ctx.stroke();

  if (kind === 'barrel') {
    ctx.fillStyle = '#E5A93B';
    ctx.fillRect(10, 8, 16, 20);
    ctx.strokeRect(10, 8, 16, 20);
  } else if (kind === 'powder') {
    ctx.fillStyle = '#FF6B2B';
    ctx.beginPath();
    ctx.arc(18, 20, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'flippers') {
    ctx.fillStyle = '#FFD84D';
    ctx.fillRect(7, 15, 22, 7);
    ctx.strokeRect(7, 15, 22, 7);
  } else if (kind === 'laser') {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, 26); ctx.lineTo(28, 10);
    ctx.stroke();
  } else if (kind === 'fever') {
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.moveTo(18, 7); ctx.lineTo(26, 23); ctx.lineTo(10, 23); ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'magnet') {
    ctx.strokeStyle = '#FF4757';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(18, 17, 7, Math.PI, 0);
    ctx.stroke();
  } else if (kind === 'streak') {
    ctx.fillStyle = '#FFD84D';
    ctx.fillRect(9, 10, 18, 16);
    ctx.strokeRect(9, 10, 18, 16);
  } else if (kind === 'vault1' || kind === 'vault2' || kind === 'vault3') {
    ctx.fillStyle = kind === 'vault1' ? '#E5A93B' : kind === 'vault2' ? '#2ED573' : '#FF6B2B';
    ctx.beginPath();
    ctx.arc(18, 18, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'skin') {
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.arc(18, 18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'codex_locked') {
    ctx.strokeStyle = '#38BDF8';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(18, 18, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#38BDF8';
    ctx.font = '900 14px "Rubik", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 18, 19);
  }
  return c;
}

export function createAtlas() {
  const orbs = {};
  for (const k of Object.keys(ORBS)) orbs[k] = drawOrbSprite(ORBS[k], 48);
  for (const k of Object.keys(FUSIONS)) orbs[k] = drawOrbSprite(FUSIONS[k], 52);

  const contraptions = {};
  for (const k of Object.keys(CONTRAPTIONS)) contraptions[k] = drawContraptionSprite(k);

  const enemies = {};
  for (const k of Object.keys(ENEMIES)) enemies[k] = drawEnemySprite(ENEMIES[k]);

  const uiIcons = {};
  ['barrel', 'powder', 'flippers', 'laser', 'fever', 'magnet', 'streak', 'vault1', 'vault2', 'vault3', 'skin', 'codex_locked']
    .forEach((k) => { uiIcons[k] = drawUiIcon(k); });

  const coin = drawCoinSprite();

  return { orbs, contraptions, enemies, uiIcons, coin };
}
