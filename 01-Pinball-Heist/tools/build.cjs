#!/usr/bin/env node
// Zero-Dependency Bundler for Pinball Heist (4 targets: basic, crazygames-basic, crazygames-full, debug)

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const FONTS_DIR = path.join(ROOT, 'art', 'fonts');
const DIST = path.join(ROOT, 'dist');

const MODULE_ORDER = [
  'rng.js',
  'i18n/en.js',
  'i18n/es.js',
  'i18n/pt.js',
  'i18n/fr.js',
  'i18n/de.js',
  'i18n/it.js',
  'i18n/pl.js',
  'i18n/tr.js',
  'i18n/ru.js',
  'i18n/index.js',
  'config.js',
  'physics.js',
  'combat.js',
  'heist.js',
  'meta.js',
  'save.js',
  'sdk.js',
  'atlas.js',
  'vfx.js',
  'render.js',
  'sound.js',
  'input.js',
  'main.js',
];

function stripBlock(src, tag) {
  const re = new RegExp(`/\\*\\s*${tag}\\s*\\*/[\\s\\S]*?/\\*\\s*/${tag}\\s*\\*/`, 'g');
  return src.replace(re, '');
}

function stripTagsOnly(src, tag) {
  const re = new RegExp(`/\\*\\s*/?${tag}\\s*\\*/`, 'g');
  return src.replace(re, '');
}

function stripHtmlBlock(html, tag) {
  const re = new RegExp(`<!--\\s*${tag}\\s*-->[\\s\\S]*?<!--\\s*/${tag}\\s*-->`, 'g');
  return html.replace(re, '');
}

function stripHtmlTagsOnly(html, tag) {
  const re = new RegExp(`<!--\\s*/?${tag}\\s*-->`, 'g');
  return html.replace(re, '');
}

function stripEsm(code) {
  let out = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  out = out.replace(/^\s*export\s+(?=(async\s+)?(function|const|let|var|class)\b)/gm, '');
  out = out.replace(/^\s*export\s*\{[^}]*\};?\s*$/gm, '');
  return out;
}

function inlineFontsCss(css) {
  const map = [
    ["url('../art/fonts/rubik-latin.woff2')", 'rubik-latin.woff2'],
    ["url('../art/fonts/rubik-latin-ext.woff2')", 'rubik-latin-ext.woff2'],
    ["url('../art/fonts/rubik-cyrillic.woff2')", 'rubik-cyrillic.woff2'],
    ["url('../art/fonts/exo2-latin.woff2')", 'exo2-latin.woff2'],
    ["url('../art/fonts/exo2-latin-ext.woff2')", 'exo2-latin-ext.woff2'],
    ["url('../art/fonts/exo2-cyrillic.woff2')", 'exo2-cyrillic.woff2'],
  ];
  let out = css;
  for (const [needle, file] of map) {
    const b64 = fs.readFileSync(path.join(FONTS_DIR, file)).toString('base64');
    out = out.replace(needle, () => `url('data:font/woff2;base64,${b64}')`);
  }
  return out;
}

function buildTarget({ name, target, ads, debug, outDir, syncRootFile }) {
  let html = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
  let css = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');
  css = inlineFontsCss(css);
  const oflText = fs.readFileSync(path.join(FONTS_DIR, 'OFL.txt'), 'utf8').trim();

  if (target === 'crazygames') {
    html = html.replace(
      '<!-- CRAZYGAMES_SDK_PLACEHOLDER -->',
      '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>'
    );
  } else {
    html = html.replace('<!-- CRAZYGAMES_SDK_PLACEHOLDER -->', '');
  }

  if (ads !== 'on') {
    html = stripHtmlBlock(html, 'FULL');
  } else {
    html = stripHtmlTagsOnly(html, 'FULL');
  }

  html = html.replace('<link rel="stylesheet" href="style.css" />', () => `<style>\n${css}\n</style>`);

  const chunks = [];
  for (const rel of MODULE_ORDER) {
    let code = fs.readFileSync(path.join(SRC, rel), 'utf8');
    if (ads !== 'on') code = stripBlock(code, 'FULL');
    else code = stripTagsOnly(code, 'FULL');

    if (!debug) code = stripBlock(code, 'DEBUG');
    else code = stripTagsOnly(code, 'DEBUG');

    code = stripEsm(code);
    chunks.push(`// --- ${rel} ---\n${code}`);
  }

  const bundleJs = `(() => {\n'use strict';\n${chunks.join('\n')}\n})();`;
  new vm.Script(bundleJs);
  html = html.replace(
    '<script type="module" src="main.js"></script>',
    () => `<!--\n${oflText}\n-->\n<script>\n${bundleJs}\n</script>`
  );

  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'index.html');
  fs.writeFileSync(outPath, html, 'utf8');

  if (syncRootFile) {
    fs.writeFileSync(syncRootFile, html, 'utf8');
  }

  const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
  console.log(`[build] ${name}: ${outPath} (${sizeKb} KB)`);
}

function main() {
  buildTarget({
    name: 'basic',
    target: 'basic',
    ads: 'off',
    debug: false,
    outDir: path.join(DIST, 'basic'),
    syncRootFile: path.join(ROOT, 'Pinball-Heist.html'),
  });
  buildTarget({
    name: 'crazygames-basic',
    target: 'crazygames',
    ads: 'off',
    debug: false,
    outDir: path.join(DIST, 'crazygames-basic'),
  });
  buildTarget({
    name: 'crazygames-full',
    target: 'crazygames',
    ads: 'on',
    debug: false,
    outDir: path.join(DIST, 'crazygames-full'),
  });
  buildTarget({
    name: 'debug',
    target: 'basic',
    ads: 'off',
    debug: true,
    outDir: path.join(DIST, 'debug'),
  });
}

main();
