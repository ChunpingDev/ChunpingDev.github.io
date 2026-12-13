const fs = require('node:fs'),
  path = require('node:path'),
  a = require('node:assert/strict'),
  crypto = require('node:crypto'),
  bundle = require('./build.cjs');
const args = process.argv.slice(2),
  folder = args.find((s) => !s.startsWith('--'));
if (!folder) throw Error('Pass a release folder with one index.html');
let target = args.find((v) => v.startsWith('--target='))?.split('=')[1] || 'basic';
if (target === 'crazygames') target = args.includes('--ads=on') ? 'crazygames-full' : 'crazygames-basic';
a.ok(['basic', 'crazygames-basic', 'crazygames-full'].includes(target));
const dir = fs.realpathSync(folder),
  file = path.join(dir, 'index.html');
a.deepEqual(fs.readdirSync(dir), ['index.html']);
a.ok(fs.lstatSync(file).isFile());
const bytes = fs.readFileSync(file),
  html = bytes.toString('utf8');
const online = target !== 'basic',
  full = target === 'crazygames-full';
a.ok(bytes.length > 0 && bytes.length < 600000);
a.ok(
  html === bundle({ target: online ? 'crazygames' : 'basic', ads: full ? 'on' : 'off' }),
  'Wrong build target or stale package',
);
a.match(html, /<html lang="en">/);
a.doesNotMatch(
  html,
  /playtest\(|"route"\s*:|fail_reason|<iframe|XMLHttpRequest|fetch\(|new WebSocket|<script[^>]*src=/i,
);
a.doesNotMatch(
  html,
  /<a\s|\bhref\s*=|requestFullscreen|webkitEnterFullscreen|exitFullscreen|window\.open\s*\(|cross[- ]?promo|more games|\b[A-Z]:[\\\\/]|file:\/\/|\b(?:src|href)=["']\//i,
);
a.match(html, /body\s*\{[^}]*user-select:\s*none/);
const js = html.split('<script>')[1].split('</script>')[0];
const urls = [...js.matchAll(/https?:\/\/[^'"<>\s]+/g)]
  .map((m) => m[0])
  .filter((v) => v !== 'http://www.w3.org/2000/svg');
a.deepEqual(urls, online ? ['https://sdk.crazygames.com/crazygames-sdk-v3.js'] : []);
for (const marker of ['requestAd(', 'requestBanner(', 'adFinished(', 'data-act="watch"', 'hasAdblock'])
  a.equal(html.includes(marker), full, marker);
console.log(target, bytes.length, 'bytes', crypto.createHash('sha256').update(bytes).digest('hex'));
