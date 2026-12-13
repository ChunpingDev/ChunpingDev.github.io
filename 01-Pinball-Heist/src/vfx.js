// Zero-GC Typed-Array Particle, Damage Number, Lightning & Coin Pools

export function createVfxPool(reducedMotion = false) {
  const textSpriteCache = new Map();
  function getTextSprite(text, font, fillColor, strokeWidth) {
    const key = `${font}|${fillColor}|${text}`;
    let entry = textSpriteCache.get(key);
    if (entry) return entry;
    if (typeof document === 'undefined') return null;
    if (textSpriteCache.size >= 160) {
      textSpriteCache.delete(textSpriteCache.keys().next().value);
    }
    const c = document.createElement('canvas');
    const tctx = c.getContext('2d');
    tctx.font = font;
    const w = Math.ceil(tctx.measureText(text).width + strokeWidth * 2 + 8);
    const h = 38;
    c.width = w;
    c.height = h;
    tctx.font = font;
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';
    tctx.strokeStyle = '#141926';
    tctx.lineWidth = strokeWidth;
    tctx.strokeText(text, w / 2, h / 2);
    tctx.fillStyle = fillColor;
    tctx.fillText(text, w / 2, h / 2);
    entry = { canvas: c, hw: w / 2, hh: h / 2 };
    textSpriteCache.set(key, entry);
    return entry;
  }

  const MAX_PART = 256;
  const partData = new Float32Array(MAX_PART * 7); // x, y, vx, vy, life, maxLife, size
  const partColor = new Array(MAX_PART).fill('#FFD84D');
  let partIdx = 0;

  const MAX_DMG = 64;
  const dmgData = new Float32Array(MAX_DMG * 4); // x, y, vy, life
  const dmgText = new Array(MAX_DMG).fill('');
  const dmgColor = new Array(MAX_DMG).fill('#FFFFFF');
  let dmgIdx = 0;

  const MAX_LIGHT = 32;
  const lightData = new Float32Array(MAX_LIGHT * 5); // x1, y1, x2, y2, life
  const lightColor = new Array(MAX_LIGHT).fill('#38BDF8');
  let lightIdx = 0;

  const MAX_COIN = 80;
  const coinData = new Float32Array(MAX_COIN * 5); // x, y, vx, vy, life
  let coinIdx = 0;

  const rings = [];
  const callouts = [];
  const plasmaTrails = [];
  let shakeTrauma = 0;
  let isReduced = reducedMotion;
  let showDmgNums = true;

  function setReducedMotion(val) {
    isReduced = !!val;
  }

  function setShowDamageNumbers(val) {
    showDmgNums = !!val;
  }

  function addShake(amount) {
    if (isReduced) return;
    shakeTrauma = Math.min(12, shakeTrauma + amount);
  }

  function spawnBurst(x, y, color, count = 8) {
    const n = isReduced ? Math.min(3, count) : count;
    for (let i = 0; i < n; i++) {
      const idx = partIdx;
      partIdx = (partIdx + 1) % MAX_PART;
      const off = idx * 7;
      const ang = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 70 + Math.random() * 190;
      partData[off] = x;
      partData[off + 1] = y;
      partData[off + 2] = Math.cos(ang) * spd;
      partData[off + 3] = Math.sin(ang) * spd;
      partData[off + 4] = 0.28 + Math.random() * 0.18;
      partData[off + 5] = partData[off + 4];
      partData[off + 6] = 3 + Math.random() * 3.5;
      partColor[idx] = color;
    }
  }

  function spawnDamageNumber(x, y, val, color = '#FFFFFF') {
    if (!showDmgNums) return;
    const idx = dmgIdx;
    dmgIdx = (dmgIdx + 1) % MAX_DMG;
    const off = idx * 4;
    dmgData[off] = x + (Math.random() - 0.5) * 14;
    dmgData[off + 1] = y;
    dmgData[off + 2] = -55;
    dmgData[off + 3] = 0.55;
    dmgText[idx] = String(val);
    dmgColor[idx] = color;
  }

  function spawnLightning(x1, y1, x2, y2, color = '#38BDF8') {
    const idx = lightIdx;
    lightIdx = (lightIdx + 1) % MAX_LIGHT;
    const off = idx * 5;
    lightData[off] = x1;
    lightData[off + 1] = y1;
    lightData[off + 2] = x2;
    lightData[off + 3] = y2;
    lightData[off + 4] = 0.16;
    lightColor[idx] = color;
  }

  function spawnCoins(x, y, count = 4) {
    const n = isReduced ? Math.min(2, count) : count;
    for (let i = 0; i < n; i++) {
      const idx = coinIdx;
      coinIdx = (coinIdx + 1) % MAX_COIN;
      const off = idx * 5;
      coinData[off] = x;
      coinData[off + 1] = y;
      coinData[off + 2] = (Math.random() - 0.5) * 220;
      coinData[off + 3] = -140 - Math.random() * 140;
      coinData[off + 4] = 0.75;
    }
  }

  function spawnRing(x, y, color = '#FFD84D', maxR = 48) {
    if (rings.length < 24) {
      rings.push({ x, y, color, r: 8, maxR, life: 0.24, maxLife: 0.24 });
    }
  }

  function spawnCallout(x, y, text, color = '#FFE066') {
    if (callouts.length < 12) {
      callouts.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
    }
  }

  function spawnPlasmaTrail(x1, y1, x2, y2) {
    if (plasmaTrails.length >= 24) plasmaTrails.shift();
    plasmaTrails.push({ x1, y1, x2, y2, life: 1.5, maxLife: 1.5, tick: 0 });
  }

  function update(dt) {
    shakeTrauma = Math.max(0, shakeTrauma - 28 * dt);

    for (let i = 0; i < MAX_PART; i++) {
      const off = i * 7;
      if (partData[off + 4] > 0) {
        partData[off + 4] -= dt;
        partData[off] += partData[off + 2] * dt;
        partData[off + 1] += partData[off + 3] * dt;
        partData[off + 3] += 260 * dt;
      }
    }

    for (let i = 0; i < MAX_DMG; i++) {
      const off = i * 4;
      if (dmgData[off + 3] > 0) {
        dmgData[off + 3] -= dt;
        dmgData[off + 1] += dmgData[off + 2] * dt;
        dmgData[off + 2] *= 0.94;
      }
    }

    for (let i = 0; i < MAX_LIGHT; i++) {
      const off = i * 5;
      if (lightData[off + 4] > 0) lightData[off + 4] -= dt;
    }

    for (let i = 0; i < MAX_COIN; i++) {
      const off = i * 5;
      if (coinData[off + 4] > 0) {
        coinData[off + 4] -= dt;
        // Magnet pull toward top-left bag (50, 25) near end of life
        if (coinData[off + 4] < 0.45) {
          coinData[off] += (50 - coinData[off]) * 7 * dt;
          coinData[off + 1] += (25 - coinData[off + 1]) * 7 * dt;
        } else {
          coinData[off] += coinData[off + 2] * dt;
          coinData[off + 1] += coinData[off + 3] * dt;
          coinData[off + 3] += 480 * dt;
        }
      }
    }

    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].life -= dt;
      if (rings[i].life <= 0) {
        rings[i] = rings[rings.length - 1];
        rings.pop();
      }
    }

    for (let i = callouts.length - 1; i >= 0; i--) {
      callouts[i].life -= dt;
      callouts[i].y -= 28 * dt;
      if (callouts[i].life <= 0) {
        callouts[i] = callouts[callouts.length - 1];
        callouts.pop();
      }
    }

    for (let i = plasmaTrails.length - 1; i >= 0; i--) {
      plasmaTrails[i].life -= dt;
      if (plasmaTrails[i].life <= 0) {
        plasmaTrails[i] = plasmaTrails[plasmaTrails.length - 1];
        plasmaTrails.pop();
      }
    }
  }

  function render(ctx, atlas) {
    // Plasma trails (F10 Plasma Reactor)
    for (let i = 0; i < plasmaTrails.length; i++) {
      const tr = plasmaTrails[i];
      ctx.globalAlpha = Math.max(0, tr.life / tr.maxLife) * 0.85;
      ctx.strokeStyle = '#F472B6';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
      ctx.strokeStyle = '#FFF1F2';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Shockwave rings
    for (let i = 0; i < rings.length; i++) {
      const rg = rings[i];
      const p = 1 - rg.life / rg.maxLife;
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = rg.color;
      ctx.lineWidth = 3.5 * (1 - p) + 1;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r + (rg.maxR - rg.r) * p, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Particles
    for (let i = 0; i < MAX_PART; i++) {
      const off = i * 7;
      const life = partData[off + 4];
      if (life > 0) {
        ctx.globalAlpha = Math.max(0, life / partData[off + 5]);
        ctx.fillStyle = partColor[i];
        const sz = partData[off + 6];
        ctx.fillRect(partData[off] - sz / 2, partData[off + 1] - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1;

    // Lightning arcs
    for (let i = 0; i < MAX_LIGHT; i++) {
      const off = i * 5;
      const life = lightData[off + 4];
      if (life > 0) {
        ctx.globalAlpha = life / 0.16;
        ctx.strokeStyle = lightColor[i];
        ctx.lineWidth = 3;
        const x1 = lightData[off];
        const y1 = lightData[off + 1];
        const x2 = lightData[off + 2];
        const y2 = lightData[off + 3];
        const mx = (x1 + x2) / 2 + (Math.random() - 0.5) * 24;
        const my = (y1 + y2) / 2 + (Math.random() - 0.5) * 24;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Physical coins
    if (atlas && atlas.coin) {
      for (let i = 0; i < MAX_COIN; i++) {
        const off = i * 5;
        if (coinData[off + 4] > 0) {
          ctx.drawImage(atlas.coin, coinData[off] - 10, coinData[off + 1] - 10, 20, 20);
        }
      }
    }

    // Damage numbers (cached text sprites)
    for (let i = 0; i < MAX_DMG; i++) {
      const off = i * 4;
      const life = dmgData[off + 3];
      if (life > 0) {
        ctx.globalAlpha = Math.min(1, life * 2.5);
        const sp = getTextSprite(dmgText[i], '900 16px "Rubik", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif', dmgColor[i], 4);
        if (sp) ctx.drawImage(sp.canvas, dmgData[off] - sp.hw, dmgData[off + 1] - sp.hh);
      }
    }
    ctx.globalAlpha = 1;

    // Punchy Callouts (cached text sprites)
    for (let i = 0; i < callouts.length; i++) {
      const c = callouts[i];
      ctx.globalAlpha = Math.min(1, (c.life / c.maxLife) * 2);
      const sp = getTextSprite(c.text, '900 20px "Rubik", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif', c.color, 5);
      if (sp) ctx.drawImage(sp.canvas, c.x - sp.hw, c.y - sp.hh);
    }
    ctx.globalAlpha = 1;
  }

  return {
    setReducedMotion,
    setShowDamageNumbers,
    addShake,
    getShakeOffset: () => {
      if (isReduced || shakeTrauma <= 0.1) return { x: 0, y: 0 };
      return {
        x: (Math.random() - 0.5) * 2 * shakeTrauma,
        y: (Math.random() - 0.5) * 2 * shakeTrauma,
      };
    },
    spawnBurst,
    spawnDamageNumber,
    spawnLightning,
    spawnCoins,
    spawnRing,
    spawnCallout,
    spawnPlasmaTrail,
    getPlasmaTrails: () => plasmaTrails,
    update,
    render,
  };
}
