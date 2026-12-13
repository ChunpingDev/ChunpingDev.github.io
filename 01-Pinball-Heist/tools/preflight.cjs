#!/usr/bin/env node
// Preflight Compliance Gate for dist/basic, dist/crazygames-basic, and dist/crazygames-full

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const MAX_BYTES = 1.5 * 1024 * 1024;
const CG_SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';

function checkTarget(name, expectSdk, expectAds) {
  const dir = path.join(DIST, name);
  const files = fs.readdirSync(dir);
  if (files.length !== 1 || files[0] !== 'index.html') {
    throw new Error(`[${name}] Expected single index.html, got: ${files.join(', ')}`);
  }

  const filePath = path.join(dir, 'index.html');
  const html = fs.readFileSync(filePath, 'utf8');
  const bytes = Buffer.byteLength(html, 'utf8');
  if (bytes >= MAX_BYTES) {
    throw new Error(`[${name}] Bundle too large: ${(bytes / 1024).toFixed(1)} KB >= 1536 KB`);
  }

  // Check external URLs outside the SIL OFL license HTML comment
  const htmlForUrls = html.replace(/<!--[\s\S]*?SIL OPEN FONT LICENSE[\s\S]*?-->/g, '');
  const urls = htmlForUrls.match(/https?:\/\/[^\s"'<>)]+/g) || [];
  for (const u of urls) {
    if (expectSdk && u === CG_SDK_URL) continue;
    throw new Error(`[${name}] Forbidden external URL: ${u}`);
  }

  if (expectSdk && !urls.includes(CG_SDK_URL)) {
    throw new Error(`[${name}] Missing CrazyGames SDK v3 script tag`);
  }

  // Check ad API calls / ad UI markers
  const adMarkers = ['requestAd', 'requestBanner', 'hasAdblock', 'btn-greedy-draft', 'btn-double-haul-ad', 'btn-shield-ad'];
  if (!expectAds) {
    for (const m of adMarkers) {
      if (html.includes(m)) {
        throw new Error(`[${name}] Forbidden ad marker "${m}" found in ads=off build!`);
      }
    }
  } else {
    for (const m of ['requestAd', 'requestBanner', 'btn-greedy-draft']) {
      if (!html.includes(m)) {
        throw new Error(`[${name}] Missing expected ad marker "${m}" in ads=on build!`);
      }
    }
  }

  // Ensure zero DEBUG telemetry hooks leaked into production
  if (html.includes('__PBH_DEBUG__')) {
    throw new Error(`[${name}] Debug hook leaked into production build!`);
  }

  // Ensure full SIL OFL 1.1 notice is preserved
  if (!html.includes('SIL OPEN FONT LICENSE Version 1.1')) {
    throw new Error(`[${name}] Missing SIL Open Font License 1.1 notice!`);
  }

  console.log(`[preflight] PASS ${name} (${(bytes / 1024).toFixed(1)} KB, urls=${urls.length})`);
}

checkTarget('basic', false, false);
checkTarget('crazygames-basic', true, false);
checkTarget('crazygames-full', true, true);
console.log('[preflight] ALL TARGETS PASSED');
