#!/usr/bin/env node
// High-CTR Covers A & B (Pass-4 Polished Illustrated SVGs with Exclusion-Zone Placement, 1920x1080 / 800x1200 / 800x800 + 160px Proof)

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const ART_DIR = path.join(ROOT, 'art');

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome or Edge executable found');
}

function sharedDefs() {
  return `
    <linearGradient id="goldText" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFDE0"/>
      <stop offset="35%" stop-color="#FFE047"/>
      <stop offset="72%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
    <linearGradient id="creamText" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="55%" stop-color="#FEF3C7"/>
      <stop offset="100%" stop-color="#FBBF24"/>
    </linearGradient>
    <linearGradient id="brassMetal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFF7CC"/>
      <stop offset="28%" stop-color="#F5C542"/>
      <stop offset="70%" stop-color="#D97706"/>
      <stop offset="100%" stop-color="#78350F"/>
    </linearGradient>
    <linearGradient id="brassVertical" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFE875"/>
      <stop offset="50%" stop-color="#E5A93B"/>
      <stop offset="100%" stop-color="#92400E"/>
    </linearGradient>
    <radialGradient id="blastCore" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="24%" stop-color="#FFF7B2"/>
      <stop offset="50%" stop-color="#FFD026"/>
      <stop offset="76%" stop-color="#FF6B1A"/>
      <stop offset="100%" stop-color="#FF4500" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="overchargeGlow" cx="38%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="25%" stop-color="#FFF7A8"/>
      <stop offset="58%" stop-color="#FFD84D"/>
      <stop offset="88%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </radialGradient>
    <radialGradient id="cyanOrb" cx="35%" cy="32%" r="65%">
      <stop offset="0%" stop-color="#E0F7FF"/>
      <stop offset="35%" stop-color="#38BDF8"/>
      <stop offset="75%" stop-color="#0284C7"/>
      <stop offset="100%" stop-color="#0C4A6E"/>
    </radialGradient>
    <radialGradient id="fireOrb" cx="35%" cy="32%" r="65%">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="35%" stop-color="#FF7B29"/>
      <stop offset="75%" stop-color="#DC2626"/>
      <stop offset="100%" stop-color="#7F1D1D"/>
    </radialGradient>
    <radialGradient id="mintOrb" cx="35%" cy="32%" r="65%">
      <stop offset="0%" stop-color="#DCFCE7"/>
      <stop offset="35%" stop-color="#34D399"/>
      <stop offset="78%" stop-color="#059669"/>
      <stop offset="100%" stop-color="#064E3B"/>
    </radialGradient>
    <radialGradient id="goggleLens" cx="36%" cy="34%" r="66%">
      <stop offset="0%" stop-color="#E0FFFF"/>
      <stop offset="38%" stop-color="#22D3EE"/>
      <stop offset="80%" stop-color="#0891B2"/>
      <stop offset="100%" stop-color="#164E63"/>
    </radialGradient>
    <linearGradient id="furMid" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#94A3B8"/>
      <stop offset="55%" stop-color="#64748B"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
    <linearGradient id="coinGold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFBE6"/>
      <stop offset="30%" stop-color="#FFD84D"/>
      <stop offset="78%" stop-color="#EAB308"/>
      <stop offset="100%" stop-color="#A16207"/>
    </linearGradient>
    <linearGradient id="scarfGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#34D399"/>
      <stop offset="55%" stop-color="#10B981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
  `;
}

// Jagged comic explosion star-burst polygon (crisp, energetic, zero flat scalloped circles!)
function makeExplosionStar(cx, cy, outerR, innerR, points = 14, fill = '#FF7B1A', stroke = '#141926', strokeW = 7, rotDeg = 0) {
  const verts = [];
  for (let i = 0; i < points * 2; i++) {
    const a = ((i * Math.PI) / points) + (rotDeg * Math.PI) / 180;
    const jitter = i % 2 === 0 ? (i % 4 === 0 ? 1.08 : 0.92) : (i % 4 === 1 ? 1.06 : 0.90);
    const r = (i % 2 === 0 ? outerR : innerR) * jitter;
    verts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return `<polygon points="${verts.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>`;
}

function drawRaccoonPip(x, y, scale, opts = {}) {
  const { flipX = false, holdCannon = true, rimGlow = '#FFD84D', gogglesTilt = -5 } = opts;
  const sx = flipX ? -scale : scale;

  return `<g transform="translate(${x},${y}) scale(${sx},${scale})">
    <ellipse cx="0" cy="4" rx="108" ry="112" fill="${rimGlow}" opacity="0.22"/>

    <!-- Bushy Ringed Raccoon Tail (tightened safe sweep so it never clips edges) -->
    <g transform="translate(-62, 46) rotate(22)">
      <path d="M 0,40 C -38,32 -70,-8 -52,-60 C -42,-88 -10,-96 6,-72 C 22,-48 -4,-6 18,22 Z"
            fill="#E2E8F0" stroke="#141926" stroke-width="8" stroke-linejoin="round"/>
      <path d="M 10,-68 Q -20,-84 -46,-62 Q -52,-48 -42,-42 Q -18,-58 12,-50 Z" fill="#0B101B"/>
      <path d="M 10,-30 Q -24,-40 -54,-22 Q -56,-6 -46,4 Q -18,-12 10,-6 Z" fill="#0B101B"/>
      <path d="M 14,10 Q -18,4 -42,18 Q -36,34 -20,38 Q -2,26 16,28 Z" fill="#0B101B"/>
      <ellipse cx="-20" cy="-74" rx="14" ry="8" fill="#0B101B"/>
      <path d="M -42,-52 C -54,-32 -52,-4 -36,22" fill="none" stroke="#FFF7CC" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
    </g>

    <!-- Dynamic Bandit Torso + Mechanic Vest -->
    <path d="M -50,52 Q -56,102 -40,122 L 42,122 Q 58,100 50,52 Z" fill="#334155" stroke="#141926" stroke-width="7" stroke-linejoin="round"/>
    <path d="M -34,62 L -24,118 L 24,118 L 34,62 Z" fill="#1E293B" stroke="#141926" stroke-width="4"/>
    <circle cx="-20" cy="84" r="5" fill="#FFD84D" stroke="#141926" stroke-width="2"/>
    <circle cx="20" cy="84" r="5" fill="#FFD84D" stroke="#141926" stroke-width="2"/>

    <!-- Billowing Emerald Mechanic Scarf (compact knot kept clear of flippers) -->
    <path d="M -56,50 Q 0,72 58,48 Q 62,64 46,72 Q 0,88 -48,70 Q -62,64 -56,50 Z" fill="url(#scarfGrad)" stroke="#141926" stroke-width="6" stroke-linejoin="round"/>
    <path d="M -46,60 L -78,78 L -58,92 L -30,72 Z" fill="#059669" stroke="#141926" stroke-width="5.5" stroke-linejoin="round"/>

    <!-- Shorter ROUNDED Raccoon Ears with Crisp Cream-White Outer Rims -->
    <g>
      <path d="M -56,-34 C -80,-62 -66,-92 -34,-84 C -18,-80 -14,-64 -20,-48 Z" fill="#F8FAFC" stroke="#141926" stroke-width="7" stroke-linejoin="round"/>
      <path d="M -52,-38 C -70,-58 -60,-80 -36,-74 C -26,-72 -22,-60 -26,-48 Z" fill="#334155"/>
      <path d="M -47,-44 C -58,-56 -52,-69 -38,-66 C -32,-64 -30,-57 -33,-49 Z" fill="#0F172A"/>

      <path d="M 56,-34 C 80,-62 66,-92 34,-84 C 18,-80 14,-64 20,-48 Z" fill="#F8FAFC" stroke="#141926" stroke-width="7" stroke-linejoin="round"/>
      <path d="M 52,-38 C 70,-58 60,-80 36,-74 C 26,-72 22,-60 26,-48 Z" fill="#334155"/>
      <path d="M 47,-44 C 58,-56 52,-69 38,-66 C 32,-64 30,-57 33,-49 Z" fill="#0F172A"/>
    </g>

    <!-- Wide Diamond-Shaped Raccoon Head with Fluffy Cheek Tufts -->
    <path d="M -68,-8 L -88,12 L -66,20 L -76,34 L -42,46 Q 0,64 42,46 L 76,34 L 66,20 L 88,12 L 68,-8 Q 60,-60 0,-62 Q -60,-60 -68,-8 Z"
          fill="url(#furMid)" stroke="#141926" stroke-width="7" stroke-linejoin="round"/>

    <!-- High-Contrast BRIGHT WHITE Cheek Fur & Brow Blazes -->
    <path d="M -72,10 L -84,14 L -64,22 L -72,32 L -38,44 Q 0,58 38,44 L 72,32 L 64,22 L 84,14 L 72,10 Q 54,28 32,26 Q 0,8 -32,26 Q -54,28 -72,10 Z"
          fill="#F8FAFC"/>
    <path d="M -50,-22 Q -28,-38 -8,-24 Q -24,-18 -46,-14 Z" fill="#F8FAFC"/>
    <path d="M 50,-22 Q 28,-38 8,-24 Q 24,-18 46,-14 Z" fill="#F8FAFC"/>
    <path d="M -9,-56 L 9,-56 L 6,8 L -6,8 Z" fill="#1E293B"/>

    <!-- Iconic JET-BLACK Bandit Eye Mask -->
    <path d="M -66,-6 C -62,-24 -36,-28 -10,-16 C -4,-12 -2,6 -12,14 C -28,24 -58,22 -66,6 Z" fill="#090D16" stroke="#141926" stroke-width="3"/>
    <path d="M 66,-6 C 62,-24 36,-28 10,-16 C 4,-12 2,6 12,14 C 28,24 58,22 66,6 Z" fill="#090D16" stroke="#141926" stroke-width="3"/>

    <!-- Expressive Eyes -->
    <ellipse cx="-28" cy="-2" rx="13" ry="12" fill="#FFFFFF" stroke="#141926" stroke-width="2.5"/>
    <ellipse cx="28" cy="-2" rx="13" ry="12" fill="#FFFFFF" stroke="#141926" stroke-width="2.5"/>
    <path d="M -41,-9 Q -28,-16 -15,-7" fill="none" stroke="#090D16" stroke-width="4" stroke-linecap="round"/>
    <path d="M 15,-7 Q 28,-16 41,-9" fill="none" stroke="#090D16" stroke-width="4" stroke-linecap="round"/>
    <circle cx="-23" cy="-1" r="6.5" fill="#141926"/>
    <circle cx="33" cy="-1" r="6.5" fill="#141926"/>
    <circle cx="-20" cy="-4" r="2.8" fill="#FFFFFF"/>
    <circle cx="36" cy="-4" r="2.8" fill="#FFFFFF"/>
    <circle cx="-26" cy="3" r="1.4" fill="#38BDF8"/>
    <circle cx="30" cy="3" r="1.4" fill="#38BDF8"/>

    <!-- Pointed Muzzle, Glossy Nose & Bandit Grin -->
    <ellipse cx="0" cy="24" rx="27" ry="19" fill="#FFFFFF" stroke="#141926" stroke-width="4"/>
    <ellipse cx="0" cy="14" rx="11.5" ry="8" fill="#0B101B"/>
    <ellipse cx="-4" cy="11.5" rx="3.8" ry="2.2" fill="#FFFFFF" opacity="0.8"/>
    <path d="M -17,26 Q 2,45 20,25 Q 2,32 -17,26 Z" fill="#7F1D1D" stroke="#141926" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M -13,27 Q 2,33 16,27 L 14,32 Q 2,36 -11,32 Z" fill="#FFFFFF"/>
    <polygon points="9,29 15,28 12,37" fill="#FFFFFF" stroke="#141926" stroke-width="2"/>
    <g stroke="#141926" stroke-width="2.5" stroke-linecap="round">
      <line x1="-33" y1="22" x2="-57" y2="18"/><line x1="-33" y1="29" x2="-55" y2="31"/>
      <line x1="33" y1="22" x2="57" y2="18"/><line x1="33" y1="29" x2="55" y2="31"/>
    </g>

    <!-- Oversized Brass Welding Goggles -->
    <g transform="translate(0,-50) rotate(${gogglesTilt})">
      <rect x="-64" y="-8" width="128" height="16" rx="7" fill="#78350F" stroke="#141926" stroke-width="5"/>
      <circle cx="-27" cy="0" r="26" fill="url(#brassMetal)" stroke="#141926" stroke-width="5.5"/>
      <circle cx="27" cy="0" r="26" fill="url(#brassMetal)" stroke="#141926" stroke-width="5.5"/>
      <circle cx="-27" cy="0" r="17.5" fill="url(#goggleLens)" stroke="#141926" stroke-width="3.5"/>
      <circle cx="27" cy="0" r="17.5" fill="url(#goggleLens)" stroke="#141926" stroke-width="3.5"/>
      <circle cx="-21" cy="4" r="5" fill="#FFE066" opacity="0.85"/>
      <circle cx="33" cy="4" r="5" fill="#FFE066" opacity="0.85"/>
      <ellipse cx="-34" cy="-6" rx="6.5" ry="3.8" transform="rotate(-28 -34 -6)" fill="#FFFFFF" opacity="0.9"/>
      <ellipse cx="20" cy="-6" rx="6.5" ry="3.8" transform="rotate(-28 20 -6)" fill="#FFFFFF" opacity="0.9"/>
    </g>

    ${holdCannon ? `
    <g transform="translate(52, 66) rotate(-28)">
      <rect x="-10" y="-20" width="66" height="32" rx="9" fill="url(#brassVertical)" stroke="#141926" stroke-width="5.5"/>
      <rect x="44" y="-24" width="16" height="40" rx="5" fill="#FFE066" stroke="#141926" stroke-width="5"/>
      <ellipse cx="68" cy="-4" rx="12" ry="15" fill="#FFF7CC" opacity="0.88"/>
    </g>
    <circle cx="-54" cy="82" r="18" fill="#D97706" stroke="#141926" stroke-width="5.5"/>
    <circle cx="54" cy="74" r="19" fill="#D97706" stroke="#141926" stroke-width="5.5"/>
    ` : `
    <circle cx="-54" cy="84" r="19" fill="#D97706" stroke="#141926" stroke-width="5.5"/>
    <circle cx="54" cy="84" r="19" fill="#D97706" stroke="#141926" stroke-width="5.5"/>
    `}
  </g>`;
}

function drawCoin(cx, cy, r, tilt = 0) {
  return `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${tilt})">
    <ellipse rx="${(r + 4).toFixed(1)}" ry="${(r * 0.88 + 4).toFixed(1)}" fill="#141926"/>
    <ellipse rx="${r.toFixed(1)}" ry="${(r * 0.88).toFixed(1)}" fill="url(#coinGold)"/>
    <ellipse rx="${(r * 0.72).toFixed(1)}" ry="${(r * 0.62).toFixed(1)}" fill="none" stroke="#B45309" stroke-width="${Math.max(2, r * 0.1).toFixed(1)}"/>
    <ellipse cx="${(-r * 0.25).toFixed(1)}" cy="${(-r * 0.24).toFixed(1)}" rx="${(r * 0.34).toFixed(1)}" ry="${(r * 0.2).toFixed(1)}" transform="rotate(-25 ${(-r * 0.25).toFixed(1)} ${(-r * 0.24).toFixed(1)})" fill="#FFFFFF" opacity="0.85"/>
  </g>`;
}

function drawOrb(cx, cy, r, fillId, badge = 'glow') {
  const gear = badge === 'saw' ? `<g stroke="#141926" stroke-width="4" fill="#E2E8F0">
    ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="${(-r * 0.2).toFixed(1)}" y="${(-r * 1.24).toFixed(1)}" width="${(r * 0.4).toFixed(1)}" height="${(r * 0.4).toFixed(1)}" rx="3" transform="rotate(${a})"/>`).join('')}
  </g>` : '';
  return `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)})">
    <circle r="${(r * 1.38).toFixed(1)}" fill="${fillId === 'cyanOrb' ? '#38BDF8' : fillId === 'fireOrb' ? '#FF6B2B' : '#FFD84D'}" opacity="0.34"/>
    ${gear}
    <circle r="${(r + 5).toFixed(1)}" fill="#141926"/>
    <circle r="${r.toFixed(1)}" fill="url(#${fillId})"/>
    <ellipse cx="${(-r * 0.3).toFixed(1)}" cy="${(-r * 0.32).toFixed(1)}" rx="${(r * 0.34).toFixed(1)}" ry="${(r * 0.2).toFixed(1)}" transform="rotate(-32 ${(-r * 0.3).toFixed(1)} ${(-r * 0.32).toFixed(1)})" fill="#FFFFFF" opacity="0.9"/>
  </g>`;
}

function drawFlippers(cx, cy, scale) {
  return `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) scale(${scale.toFixed(3)})">
    <polygon points="-235,-42 -22,6 -34,42 -246,-4" fill="url(#brassVertical)" stroke="#141926" stroke-width="10" stroke-linejoin="round"/>
    <polygon points="-216,-28 -40,10 -44,23 -220,-15" fill="#DC2626"/>
    <circle cx="-222" cy="-22" r="17" fill="#E2E8F0" stroke="#141926" stroke-width="6"/>

    <polygon points="235,-42 22,6 34,42 246,-4" fill="url(#brassVertical)" stroke="#141926" stroke-width="10" stroke-linejoin="round"/>
    <polygon points="216,-28 40,10 44,23 220,-15" fill="#DC2626"/>
    <circle cx="222" cy="-22" r="17" fill="#E2E8F0" stroke="#141926" stroke-width="6"/>
  </g>`;
}

function drawPrism(cx, cy, scale, rotDeg = -24) {
  return `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rotDeg}) scale(${scale.toFixed(3)})">
    <polygon points="-108,0 -72,-30 72,-30 108,0 72,30 -72,30" fill="#141926"/>
    <polygon points="-96,0 -66,-22 66,-22 96,0 66,22 -66,22" fill="#06B6D4"/>
    <polygon points="-66,-22 10,-22 -24,22 -66,22" fill="#CFFAFE" opacity="0.92"/>
    <line x1="-70" y1="0" x2="70" y2="0" stroke="#FFFFFF" stroke-width="4" opacity="0.6"/>
  </g>`;
}

function makeTitleBlock(x, y, size, anchor = 'middle') {
  const line2Y = size * 0.88;
  const extrude = Math.round(size * 0.11);
  return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
    <text x="0" y="${extrude}" text-anchor="${anchor}" font-family="Rubik, sans-serif" font-weight="900" font-size="${size}" stroke="#090D16" stroke-width="${size * 0.24}" stroke-linejoin="round" fill="#090D16">PINBALL</text>
    <text x="0" y="${line2Y + extrude}" text-anchor="${anchor}" font-family="Rubik, sans-serif" font-weight="900" font-size="${size}" stroke="#090D16" stroke-width="${size * 0.24}" stroke-linejoin="round" fill="#090D16">HEIST</text>
    <text x="0" y="0" text-anchor="${anchor}" font-family="Rubik, sans-serif" font-weight="900" font-size="${size}" stroke="#141926" stroke-width="${size * 0.16}" stroke-linejoin="round" fill="url(#goldText)">PINBALL</text>
    <text x="0" y="0" text-anchor="${anchor}" font-family="Rubik, sans-serif" font-weight="900" font-size="${size}" fill="url(#goldText)">PINBALL</text>
    <text x="0" y="${line2Y}" text-anchor="${anchor}" font-family="Rubik, sans-serif" font-weight="900" font-size="${size}" stroke="#141926" stroke-width="${size * 0.16}" stroke-linejoin="round" fill="url(#creamText)">HEIST</text>
    <text x="0" y="${line2Y}" text-anchor="${anchor}" font-family="Rubik, sans-serif" font-weight="900" font-size="${size}" fill="url(#creamText)">HEIST</text>
  </g>`;
}

function makeBurstRays(cx, cy, maxR, count = 24, color = '#FFD84D', opacity = 0.16) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const a1 = (i / count) * Math.PI * 2;
    const a2 = a1 + (Math.PI / count) * 0.72;
    out += `<polygon points="${cx},${cy} ${(cx + Math.cos(a1) * maxR).toFixed(1)},${(cy + Math.sin(a1) * maxR).toFixed(1)} ${(cx + Math.cos(a2) * maxR).toFixed(1)},${(cy + Math.sin(a2) * maxR).toFixed(1)}" fill="${color}" opacity="${opacity}"/>`;
  }
  return out;
}

// Programmatic exclusion-zone coin placer: guarantees ZERO coins clip Title, Pip, Prism, Orbs, or Flippers!
function placeSafeCoins(w, h, candidates, excludeBoxes, excludeCircles) {
  const placed = [];
  const edgePad = Math.max(24, Math.min(w, h) * 0.035);
  for (const [cx, cy, r, tilt] of candidates) {
    if (cx - r < edgePad || cx + r > w - edgePad || cy - r < edgePad || cy + r > h - edgePad) continue;
    let blocked = false;
    for (const box of excludeBoxes) {
      if (cx + r > box.x0 && cx - r < box.x1 && cy + r > box.y0 && cy - r < box.y1) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    for (const c of excludeCircles) {
      if (Math.hypot(cx - c.x, cy - c.y) < r + c.r) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    for (const p of placed) {
      if (Math.hypot(cx - p.x, cy - p.y) < r + p.r + 10) {
        blocked = true;
        break;
      }
    }
    if (!blocked) {
      placed.push({ x: cx, y: cy, r, tilt });
    }
  }
  return placed.map((c) => drawCoin(c.x, c.y, c.r, c.tilt)).join('');
}

// VARIANT A: "VAULT BREACH EXPLOSION"
// Pip (left) with cannon + Blown-Open Circular Vault (right) separated cleanly by blinding jagged explosion core + cyan Prism + Twin Flippers below!
function makeCoverASvg(w, h) {
  const isTall = h > w;
  const isSq = w === h;
  const s = Math.min(w, h) / 800;

  const titleSize = isTall ? 126 : isSq ? 104 : 172;
  const titleX = isTall ? w * 0.50 : isSq ? w * 0.50 : w * 0.27;
  const titleY = isTall ? h * 0.13 : isSq ? h * 0.135 : h * 0.20;

  const vaultX = isTall ? w * 0.58 : isSq ? w * 0.63 : w * 0.69;
  const vaultY = isTall ? h * 0.45 : isSq ? h * 0.49 : h * 0.48;
  const vaultScale = isTall ? 0.96 : isSq ? 0.80 : 1.32;

  const pipX = isTall ? w * 0.30 : isSq ? w * 0.26 : w * 0.22;
  const pipY = isTall ? h * 0.66 : isSq ? h * 0.63 : h * 0.66;
  const pipScale = isTall ? 1.56 : isSq ? 1.26 : 2.15;

  const flipX = isTall ? w * 0.52 : isSq ? w * 0.52 : w * 0.58;
  const flipY = isTall ? h * 0.91 : isSq ? h * 0.90 : h * 0.90;
  const flipScale = isTall ? 1.04 : isSq ? 0.94 : 1.24;

  // World positions of Prism and Orbs so trails connect cleanly from Flippers -> Prism -> Vault Explosion
  const prismX = vaultX - 96 * vaultScale;
  const prismY = vaultY - 38 * vaultScale;
  const orb1 = { x: vaultX - 8 * vaultScale, y: vaultY - 8 * vaultScale, r: 42 * vaultScale };
  const orb2 = { x: vaultX + 125 * vaultScale, y: vaultY - 125 * vaultScale, r: 32 * vaultScale };
  const orb3 = { x: vaultX - 155 * vaultScale, y: vaultY - 115 * vaultScale, r: 26 * vaultScale };
  const orb4 = { x: vaultX + 60 * vaultScale, y: vaultY + 128 * vaultScale, r: 28 * vaultScale };
  const bumper = { x: vaultX + 150 * vaultScale, y: vaultY + 110 * vaultScale, r: 34 * vaultScale };

  // Strict exclusion zones for coins
  const titleHalfW = titleSize * 2.55;
  const excludeBoxes = [
    { x0: titleX - titleHalfW - 24 * s, x1: titleX + titleHalfW + 24 * s, y0: titleY - titleSize * 1.15, y1: titleY + titleSize * 1.15 + 22 * s },
    { x0: pipX - 140 * pipScale, x1: pipX + 125 * pipScale, y0: pipY - 105 * pipScale, y1: pipY + 135 * pipScale },
    { x0: prismX - 115 * vaultScale, x1: prismX + 115 * vaultScale, y0: prismY - 58 * vaultScale, y1: prismY + 58 * vaultScale },
    { x0: flipX - 265 * flipScale, x1: flipX + 265 * flipScale, y0: flipY - 62 * flipScale, y1: flipY + 60 * flipScale },
  ];
  const excludeCircles = [
    { x: orb1.x, y: orb1.y, r: orb1.r + 18 * s },
    { x: orb2.x, y: orb2.y, r: orb2.r + 16 * s },
    { x: orb3.x, y: orb3.y, r: orb3.r + 16 * s },
    { x: orb4.x, y: orb4.y, r: orb4.r + 16 * s },
    { x: bumper.x, y: bumper.y, r: bumper.r + 18 * s },
  ];

  const coinCandidates = [
    [w * 0.08, h * 0.34, 24 * s, -18], [w * 0.14, h * 0.44, 20 * s, 14],
    [w * 0.09, h * 0.86, 30 * s, 16], [w * 0.18, h * 0.90, 22 * s, -12],
    [w * 0.38, h * 0.34, 22 * s, 10], [w * 0.46, h * 0.36, 20 * s, -15],
    [w * 0.52, h * 0.24, 24 * s, 20], [w * 0.62, h * 0.14, 26 * s, -18],
    [w * 0.74, h * 0.14, 30 * s, 15], [w * 0.86, h * 0.18, 28 * s, -22],
    [w * 0.92, h * 0.30, 26 * s, 18], [w * 0.94, h * 0.56, 30 * s, -14],
    [w * 0.92, h * 0.76, 34 * s, 12], [w * 0.84, h * 0.86, 26 * s, -20],
    [w * 0.44, h * 0.78, 24 * s, 18], [w * 0.54, h * 0.74, 22 * s, -12],
    [w * 0.66, h * 0.76, 24 * s, 22], [w * 0.42, h * 0.54, 20 * s, -8],
    [w * 0.86, h * 0.66, 24 * s, 10], [w * 0.48, h * 0.64, 22 * s, -14],
    [w * 0.78, h * 0.72, 22 * s, 16], [w * 0.34, h * 0.82, 24 * s, -16],
  ];
  const coinsSvg = placeSafeCoins(w, h, coinCandidates, excludeBoxes, excludeCircles);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    ${sharedDefs()}
    <radialGradient id="bgA" cx="${Math.round((vaultX / w) * 100)}%" cy="${Math.round((vaultY / h) * 100)}%" r="85%">
      <stop offset="0%" stop-color="#9A3B10"/>
      <stop offset="30%" stop-color="#283553"/>
      <stop offset="70%" stop-color="#132238"/>
      <stop offset="100%" stop-color="#09101E"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#bgA)"/>
  ${makeBurstRays(vaultX, vaultY, Math.max(w, h) * 1.4, 26, '#FFD84D', 0.17)}
  <circle cx="${vaultX}" cy="${vaultY}" r="${Math.max(w, h) * 0.56}" fill="url(#blastCore)"/>

  <!-- Clean Dark Pinball Cabinet Base (no stray horizon line behind tail!) -->
  <polygon points="0,${h * 0.74} ${w},${h * 0.56} ${w},${h} 0,${h}" fill="#0D192B" opacity="0.78"/>

  <!-- EXPLODING CIRCULAR VAULT CHAMBER + BLOWN-OFF HINGED DOOR -->
  <g transform="translate(${vaultX.toFixed(1)},${vaultY.toFixed(1)}) scale(${vaultScale.toFixed(3)})">
    <!-- Jagged Multi-Layered Comic Explosion Burst Behind Chamber -->
    ${makeExplosionStar(-16, 0, 260, 178, 16, '#FF6B1A', '#141926', 8, 8)}
    ${makeExplosionStar(-16, 0, 222, 152, 14, '#FFE047', '#141926', 6, 22)}

    <!-- Breached Dark Steel Vault Cavity Pouring Molten Light -->
    <circle cx="-38" cy="2" r="186" fill="#141926"/>
    <circle cx="-38" cy="2" r="168" fill="#475569" stroke="#141926" stroke-width="6"/>
    <circle cx="-38" cy="2" r="142" fill="url(#blastCore)"/>
    <circle cx="-38" cy="2" r="98" fill="#FFFDE0" opacity="0.92"/>

    <!-- Flying Sheared Bolts, Gears & Steel Shards -->
    <polygon points="-208,-78 -154,-102 -170,-42" fill="#E5A93B" stroke="#141926" stroke-width="5"/>
    <polygon points="150,-176 202,-206 184,-138" fill="#FFE066" stroke="#141926" stroke-width="5"/>
    <polygon points="-196,95 -148,132 -162,72" fill="#94A3B8" stroke="#141926" stroke-width="5"/>
    <rect x="-132" y="-194" width="26" height="14" rx="4" transform="rotate(-35 -132 -194)" fill="#CBD5E1" stroke="#141926" stroke-width="4"/>
    <rect x="64" y="-198" width="24" height="14" rx="4" transform="rotate(28 64 -198)" fill="#CBD5E1" stroke="#141926" stroke-width="4"/>

    <!-- Heavy Golden Vault Door BLASTED WIDE OPEN TO THE RIGHT (Clear Separation From Cavity!) -->
    <g transform="translate(112, 12) rotate(24) scale(0.74, 0.98)">
      <ellipse cx="0" cy="0" rx="166" ry="178" fill="#141926"/>
      <ellipse cx="0" cy="0" rx="152" ry="164" fill="url(#brassMetal)"/>
      <ellipse cx="0" cy="0" rx="118" ry="126" fill="#1E293B" stroke="#141926" stroke-width="6"/>
      <g stroke="#FFE066" stroke-width="16" stroke-linecap="round">
        <line x1="-92" y1="0" x2="92" y2="0"/><line x1="0" y1="-98" x2="0" y2="98"/>
        <line x1="-66" y1="-70" x2="66" y2="70"/><line x1="66" y1="-70" x2="-66" y2="70"/>
      </g>
      <circle r="40" fill="#141926"/><circle r="29" fill="#FFD84D"/>
    </g>
  </g>

  <!-- Continuous Connected Ricochet Beams: Flippers -> Cyan Prism -> Orbs! -->
  <path d="M ${flipX - 40 * flipScale},${flipY - 12} Q ${(flipX + prismX) * 0.5 - 30},${(flipY + prismY) * 0.5} ${prismX},${prismY} Q ${(prismX + orb2.x) * 0.5},${orb2.y + 10} ${orb2.x},${orb2.y}"
        fill="none" stroke="#38BDF8" stroke-width="${20 * s}" stroke-linecap="round" opacity="0.48"/>
  <path d="M ${flipX - 40 * flipScale},${flipY - 12} Q ${(flipX + prismX) * 0.5 - 30},${(flipY + prismY) * 0.5} ${prismX},${prismY} Q ${(prismX + orb2.x) * 0.5},${orb2.y + 10} ${orb2.x},${orb2.y}"
        fill="none" stroke="#E0F7FF" stroke-width="${8 * s}" stroke-linecap="round"/>

  <path d="M ${flipX + 45 * flipScale},${flipY - 12} Q ${orb4.x + 25},${orb4.y + 30} ${orb4.x},${orb4.y} Q ${orb1.x + 20},${orb1.y + 50} ${orb1.x},${orb1.y}"
        fill="none" stroke="#FF6B2B" stroke-width="${18 * s}" stroke-linecap="round" opacity="0.52"/>
  <path d="M ${flipX + 45 * flipScale},${flipY - 12} Q ${orb4.x + 25},${orb4.y + 30} ${orb4.x},${orb4.y} Q ${orb1.x + 20},${orb1.y + 50} ${orb1.x},${orb1.y}"
        fill="none" stroke="#FEF08A" stroke-width="${7 * s}" stroke-linecap="round"/>

  <path d="M ${prismX},${prismY} L ${orb3.x},${orb3.y}" fill="none" stroke="#34D399" stroke-width="${14 * s}" stroke-linecap="round" opacity="0.72"/>

  <!-- Unobstructed Glowing x2 Cyan Prism + Tesla Bumper + Dense Orbs -->
  ${drawPrism(prismX, prismY, vaultScale * 0.92, -24)}
  <g transform="translate(${bumper.x.toFixed(1)},${bumper.y.toFixed(1)})">
    <circle r="${(bumper.r + 6).toFixed(1)}" fill="#141926"/>
    <circle r="${bumper.r.toFixed(1)}" fill="url(#cyanOrb)"/>
    <circle r="${(bumper.r * 0.48).toFixed(1)}" fill="#FEF08A" stroke="#141926" stroke-width="4"/>
  </g>
  ${drawOrb(orb1.x, orb1.y, orb1.r, 'overchargeGlow', 'glow')}
  ${drawOrb(orb2.x, orb2.y, orb2.r, 'cyanOrb', 'saw')}
  ${drawOrb(orb3.x, orb3.y, orb3.r, 'fireOrb', 'glow')}
  ${drawOrb(orb4.x, orb4.y, orb4.r, 'mintOrb', 'glow')}

  ${coinsSvg}
  ${drawRaccoonPip(pipX, pipY, pipScale, { flipX: false, holdCannon: true, rimGlow: '#FFE066', gogglesTilt: -6 })}
  ${drawFlippers(flipX, flipY, flipScale)}
  ${makeTitleBlock(titleX, titleY, titleSize, 'middle')}
</svg>`;
}

// VARIANT B: GENUINELY DISTINCT COMPOSITION ("BOSS VAULT MELTDOWN — PIP HERO RIGHT")
// Completely different layout & palette from A:
// - 1920x1080: Giant Exploding Boss Safe LEFT-CENTER (lid blown clean off upward with jagged fiery blast core!),
//   Title TOP-RIGHT, Hero Raccoon Pip RIGHT (facing left toward action!), Cyan Prism mid-center, Twin Flippers BOTTOM-LEFT!
// - 800x1200 & 800x800: Title TOP, Exploding Boss Safe UPPER-LEFT/CENTER, Cyan Prism MID-LEFT,
//   Hero Pip MID-RIGHT (facing left, ringed tail inside right margin!), Twin Flippers unobstructed at BOTTOM!
function makeCoverBSvg(w, h) {
  const isTall = h > w;
  const isSq = w === h;
  const s = Math.min(w, h) / 800;

  const titleSize = isTall ? 126 : isSq ? 104 : 164;
  const titleX = isTall ? w * 0.50 : isSq ? w * 0.50 : w * 0.74;
  const titleY = isTall ? h * 0.13 : isSq ? h * 0.135 : h * 0.19;

  const bossX = isTall ? w * 0.42 : isSq ? w * 0.37 : w * 0.31;
  const bossY = isTall ? h * 0.44 : isSq ? h * 0.47 : h * 0.44;
  const bossScale = isTall ? 0.94 : isSq ? 0.78 : 1.30;

  const pipX = isTall ? w * 0.72 : isSq ? w * 0.74 : w * 0.78;
  const pipY = isTall ? h * 0.65 : isSq ? h * 0.62 : h * 0.65;
  const pipScale = isTall ? 1.54 : isSq ? 1.24 : 2.10;

  const flipX = isTall ? w * 0.48 : isSq ? w * 0.48 : w * 0.36;
  const flipY = isTall ? h * 0.91 : isSq ? h * 0.90 : h * 0.90;
  const flipScale = isTall ? 1.04 : isSq ? 0.94 : 1.24;

  const prismX = isTall ? w * 0.24 : isSq ? w * 0.22 : w * 0.53;
  const prismY = isTall ? h * 0.66 : isSq ? h * 0.68 : h * 0.63;

  const heroOrb = isTall
    ? { x: w * 0.44, y: h * 0.71, r: 50 }
    : isSq
      ? { x: w * 0.45, y: h * 0.70, r: 44 }
      : { x: w * 0.56, y: h * 0.43, r: 64 };
  const orb2 = { x: bossX - 115 * bossScale, y: bossY - 105 * bossScale, r: 30 * bossScale };
  const orb3 = { x: bossX + 108 * bossScale, y: bossY - 120 * bossScale, r: 32 * bossScale };
  const orb4 = { x: bossX - 135 * bossScale, y: bossY + 88 * bossScale, r: 26 * bossScale };

  const titleHalfW = titleSize * 2.55;
  const excludeBoxes = [
    { x0: titleX - titleHalfW - 24 * s, x1: titleX + titleHalfW + 24 * s, y0: titleY - titleSize * 1.15, y1: titleY + titleSize * 1.15 + 22 * s },
    { x0: pipX - 125 * pipScale, x1: pipX + 140 * pipScale, y0: pipY - 105 * pipScale, y1: pipY + 135 * pipScale },
    { x0: prismX - 110 * bossScale, x1: prismX + 110 * bossScale, y0: prismY - 52 * bossScale, y1: prismY + 52 * bossScale },
    { x0: flipX - 265 * flipScale, x1: flipX + 265 * flipScale, y0: flipY - 62 * flipScale, y1: flipY + 60 * flipScale },
  ];
  const excludeCircles = [
    { x: heroOrb.x, y: heroOrb.y, r: heroOrb.r + 22 * s },
    { x: orb2.x, y: orb2.y, r: orb2.r + 16 * s },
    { x: orb3.x, y: orb3.y, r: orb3.r + 16 * s },
    { x: orb4.x, y: orb4.y, r: orb4.r + 16 * s },
    { x: bossX, y: bossY, r: 120 * bossScale },
  ];

  const coinCandidates = [
    [w * 0.08, h * 0.16, 26 * s, -15], [w * 0.14, h * 0.28, 22 * s, 18],
    [w * 0.07, h * 0.56, 26 * s, -20], [w * 0.10, h * 0.78, 30 * s, 14],
    [w * 0.20, h * 0.12, 24 * s, 10], [w * 0.44, h * 0.14, 28 * s, -16],
    [w * 0.54, h * 0.24, 24 * s, 20], [w * 0.62, h * 0.34, 22 * s, -12],
    [w * 0.60, h * 0.76, 26 * s, 16], [w * 0.72, h * 0.88, 28 * s, -18],
    [w * 0.90, h * 0.86, 34 * s, 12], [w * 0.92, h * 0.36, 26 * s, -22],
    [w * 0.86, h * 0.26, 22 * s, 14], [w * 0.30, h * 0.76, 24 * s, -10],
    [w * 0.48, h * 0.56, 22 * s, 18], [w * 0.64, h * 0.52, 24 * s, -14],
    [w * 0.14, h * 0.90, 26 * s, 22], [w * 0.58, h * 0.86, 24 * s, -10],
    [w * 0.38, h * 0.24, 22 * s, 14], [w * 0.12, h * 0.44, 20 * s, -12],
  ];
  const coinsSvg = placeSafeCoins(w, h, coinCandidates, excludeBoxes, excludeCircles);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    ${sharedDefs()}
    <radialGradient id="bgB" cx="${Math.round((bossX / w) * 100)}%" cy="${Math.round((bossY / h) * 100)}%" r="86%">
      <stop offset="0%" stop-color="#1A5C4E"/>
      <stop offset="34%" stop-color="#122B3E"/>
      <stop offset="72%" stop-color="#161736"/>
      <stop offset="100%" stop-color="#090D1A"/>
    </radialGradient>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#bgB)"/>
  ${makeBurstRays(bossX, bossY, Math.max(w, h) * 1.4, 24, '#34D399', 0.14)}
  <!-- Blazing Warm Explosion Core Concentrating All Contrast on the Boss Vault! -->
  <circle cx="${bossX}" cy="${bossY}" r="${Math.max(w, h) * 0.52}" fill="url(#blastCore)"/>

  <!-- Subtle Pinball Playfield Depth Perspective (Dark Cool Surface, Never Crossing Behind Title!) -->
  <polygon points="${w * 0.06},${h * 0.38} ${w * 0.94},${h * 0.38} ${w},${h} 0,${h}" fill="#0B1426" opacity="0.58"/>
  <line x1="${w * 0.06}" y1="${h * 0.38}" x2="0" y2="${h}" stroke="#10B981" stroke-width="${9 * s}" opacity="0.8"/>
  <line x1="${w * 0.94}" y1="${h * 0.38}" x2="${w}" y2="${h}" stroke="#10B981" stroke-width="${9 * s}" opacity="0.8"/>

  <!-- EXPLODING TREASURE SAFE BOSS: HEAVY LID BLOWN CLEAN OFF UPWARD + MOLTEN GOLD ERUPTION! -->
  <g transform="translate(${bossX.toFixed(1)},${bossY.toFixed(1)}) scale(${bossScale.toFixed(3)})">
    <!-- Jagged Fireball Explosion Bursting Out of Safe! -->
    ${makeExplosionStar(0, -18, 245, 165, 16, '#FF5E1A', '#141926', 8, 12)}
    ${makeExplosionStar(0, -18, 200, 134, 14, '#FFE047', '#141926', 6, 26)}

    <!-- Blown-Off Armored Safe Lid Flying Upward & Tilted! -->
    <g transform="translate(-32, -138) rotate(-22)">
      <rect x="-126" y="-34" width="252" height="62" rx="18" fill="url(#brassMetal)" stroke="#141926" stroke-width="9"/>
      <rect x="-104" y="-18" width="208" height="28" rx="8" fill="#92400E" stroke="#141926" stroke-width="4"/>
      <circle cx="-86" cy="-4" r="7" fill="#FFE066"/><circle cx="86" cy="-4" r="7" fill="#FFE066"/>
    </g>

    <!-- Shattered Padlock Halves & Shards Flying Outward -->
    <g transform="translate(-172, -46) rotate(-42)">
      <path d="M -16,-8 A 16,16 0 0,1 16,-8" fill="none" stroke="#CBD5E1" stroke-width="9"/>
      <polygon points="-24,-8 22,-8 12,30 -24,24" fill="url(#brassVertical)" stroke="#141926" stroke-width="6"/>
    </g>
    <g transform="translate(174, -54) rotate(36)">
      <path d="M -16,-8 A 16,16 0 0,1 16,-8" fill="none" stroke="#CBD5E1" stroke-width="9"/>
      <polygon points="-22,-8 24,-8 24,26 -14,32" fill="url(#brassVertical)" stroke="#141926" stroke-width="6"/>
    </g>
    <polygon points="155,48 205,28 188,84" fill="#FFE066" stroke="#141926" stroke-width="5"/>
    <polygon points="-182,36 -138,16 -156,72" fill="#94A3B8" stroke="#141926" stroke-width="5"/>

    <!-- Open Breached Treasure Safe Body Overflowing With Blinding Gold & Light! -->
    <polygon points="-132,-38 132,-38 118,116 -118,116" fill="url(#brassMetal)" stroke="#141926" stroke-width="10" stroke-linejoin="round"/>
    <polygon points="-110,-24 110,-24 98,96 -98,96" fill="#78350F" stroke="#141926" stroke-width="6" stroke-linejoin="round"/>
    <!-- Blinding Treasure Glow Erupting From Open Top Rim -->
    <ellipse cx="0" cy="-24" rx="108" ry="44" fill="#FFFDE0" stroke="#141926" stroke-width="6"/>
    <ellipse cx="0" cy="-22" rx="84" ry="30" fill="#FFE047"/>
    <!-- Cracked Safe Front Dial & Glowing Breach Fissure -->
    <circle cx="0" cy="40" r="46" fill="#334155" stroke="#141926" stroke-width="7"/>
    <circle cx="0" cy="40" r="32" fill="#FFE066" stroke="#141926" stroke-width="4"/>
    <polyline points="-88,-16 -22,20 -36,54 22,94 74,48" fill="none" stroke="#FF4757" stroke-width="10" stroke-linecap="round"/>
    <polyline points="-88,-16 -22,20 -36,54 22,94 74,48" fill="none" stroke="#FFFDE0" stroke-width="4" stroke-linecap="round"/>
  </g>

  <!-- Connected Glowing Pinball Ricochet Trails: Flippers -> Cyan Prism -> Hero Overcharge Orb -> Boss! -->
  <path d="M ${flipX - 38 * flipScale},${flipY - 12} Q ${prismX - 20},${(flipY + prismY) * 0.5} ${prismX},${prismY} Q ${(prismX + orb2.x) * 0.5 - 20},${orb2.y + 40} ${orb2.x},${orb2.y}"
        fill="none" stroke="#38BDF8" stroke-width="${20 * s}" stroke-linecap="round" opacity="0.5"/>
  <path d="M ${flipX - 38 * flipScale},${flipY - 12} Q ${prismX - 20},${(flipY + prismY) * 0.5} ${prismX},${prismY} Q ${(prismX + orb2.x) * 0.5 - 20},${orb2.y + 40} ${orb2.x},${orb2.y}"
        fill="none" stroke="#E0F7FF" stroke-width="${8 * s}" stroke-linecap="round"/>

  <path d="M ${flipX + 42 * flipScale},${flipY - 12} Q ${heroOrb.x},${heroOrb.y + 40} ${heroOrb.x},${heroOrb.y} Q ${(heroOrb.x + orb3.x) * 0.5},${orb3.y + 20} ${orb3.x},${orb3.y}"
        fill="none" stroke="#FF6B2B" stroke-width="${20 * s}" stroke-linecap="round" opacity="0.52"/>
  <path d="M ${flipX + 42 * flipScale},${flipY - 12} Q ${heroOrb.x},${heroOrb.y + 40} ${heroOrb.x},${heroOrb.y} Q ${(heroOrb.x + orb3.x) * 0.5},${orb3.y + 20} ${orb3.x},${orb3.y}"
        fill="none" stroke="#FEF08A" stroke-width="${8 * s}" stroke-linecap="round"/>

  <path d="M ${prismX},${prismY} L ${orb4.x},${orb4.y}" fill="none" stroke="#34D399" stroke-width="${14 * s}" stroke-linecap="round" opacity="0.72"/>

  <!-- Glowing Cyan Prism + Dense Orbs + Blazing Hero Overcharge Pinball -->
  ${drawPrism(prismX, prismY, bossScale * 0.90, 22)}
  ${drawOrb(orb2.x, orb2.y, orb2.r, 'cyanOrb', 'saw')}
  ${drawOrb(orb3.x, orb3.y, orb3.r, 'fireOrb', 'glow')}
  ${drawOrb(orb4.x, orb4.y, orb4.r, 'mintOrb', 'glow')}
  <g>
    <circle cx="${heroOrb.x.toFixed(1)}" cy="${heroOrb.y.toFixed(1)}" r="${(heroOrb.r * 1.48).toFixed(1)}" fill="url(#blastCore)" opacity="0.82"/>
    <circle cx="${heroOrb.x.toFixed(1)}" cy="${heroOrb.y.toFixed(1)}" r="${(heroOrb.r * 1.22).toFixed(1)}" fill="none" stroke="#38BDF8" stroke-width="${6 * s}" stroke-dasharray="${16 * s} ${9 * s}"/>
    ${drawOrb(heroOrb.x, heroOrb.y, heroOrb.r, 'overchargeGlow', 'glow')}
  </g>

  ${coinsSvg}
  <!-- Hero Raccoon Pip Mirrored on RIGHT Facing Left Toward Action (Clearly Distinct From Cover A!) -->
  ${drawRaccoonPip(pipX, pipY, pipScale, { flipX: true, holdCannon: false, rimGlow: '#34D399', gogglesTilt: 5 })}
  ${drawFlippers(flipX, flipY, flipScale)}
  ${makeTitleBlock(titleX, titleY, titleSize, 'middle')}
</svg>`;
}

async function main() {
  fs.mkdirSync(ART_DIR, { recursive: true });
  const rubikB64 = fs.readFileSync(path.join(ART_DIR, 'fonts', 'rubik-latin.woff2')).toString('base64');

  const specs = [
    { variant: 'A', w: 1920, h: 1080, file: 'cover-a-1920x1080' },
    { variant: 'A', w: 800, h: 1200, file: 'cover-a-800x1200' },
    { variant: 'A', w: 800, h: 800, file: 'cover-a-800x800' },
    { variant: 'B', w: 1920, h: 1080, file: 'cover-b-1920x1080' },
    { variant: 'B', w: 800, h: 1200, file: 'cover-b-800x1200' },
    { variant: 'B', w: 800, h: 800, file: 'cover-b-800x800' },
  ];

  const browser = await chromium.launch({
    executablePath: findBrowserExecutable(),
    headless: true,
    args: ['--no-sandbox'],
  });

  try {
    const page = await browser.newPage();

    for (const sp of specs) {
      const svg = sp.variant === 'A' ? makeCoverASvg(sp.w, sp.h) : makeCoverBSvg(sp.w, sp.h);
      fs.writeFileSync(path.join(ART_DIR, `${sp.file}.svg`), svg, 'utf8');

      await page.setViewportSize({ width: sp.w, height: sp.h });
      await page.setContent(`
        <!DOCTYPE html>
        <html><head><style>
          @font-face { font-family: 'Rubik'; font-weight: 900; src: url('data:font/woff2;base64,${rubikB64}') format('woff2'); }
          html, body { margin: 0; padding: 0; overflow: hidden; }
        </style></head>
        <body>${svg}</body></html>
      `, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: path.join(ART_DIR, `${sp.file}.png`) });
      console.log(`[covers] Generated ${sp.file}.svg & .png`);
    }

    await page.setViewportSize({ width: 1120, height: 320 });
    const imgs = specs.map((sp) => {
      const b64 = fs.readFileSync(path.join(ART_DIR, `${sp.file}.png`)).toString('base64');
      return `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;"><img src="data:image/png;base64,${b64}" style="width:160px;height:auto;border-radius:6px;"/><span style="color:#E2E8F0;font:700 11px sans-serif;">${sp.file}</span></div>`;
    }).join('');
    await page.setContent(`
      <!DOCTYPE html>
      <html><body style="margin:0;padding:20px;background:#0F172A;display:flex;gap:16px;align-items:flex-start;">${imgs}</body></html>
    `);
    await page.screenshot({ path: path.join(ART_DIR, 'proof-160.png') });
    console.log('[covers] Generated art/proof-160.png');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
