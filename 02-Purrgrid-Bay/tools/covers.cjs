const fs = require('node:fs'),
  { chromium } = require('playwright');
const src = ['art', 'mica'].map((f) => fs.readFileSync('src/' + f + '.js', 'utf8')).join('\n');
const { Paint, cat } = Function(src + ';return {Paint,cat}')();
const font = fs.readFileSync('art/fonts/LilitaOne-Regular.ttf').toString('base64');
const embed = (markup, x, y, w, h, r = 0) =>
  '<g transform="translate(' +
  x +
  ' ' +
  y +
  ') rotate(' +
  r +
  ' ' +
  w / 2 +
  ' ' +
  h / 2 +
  ')">' +
  markup
    .replace('width="100%" height="100%"', '')
    .replace('<svg ', '<svg width="' + w + '" height="' + h + '" ') +
  '</g>';
function art(w, h, variant) {
  const wide = w > h,
    tall = w < h;
  const logo = (
    x,
    y,
    k,
  ) => `<g transform="translate(${x} ${y}) rotate(-8) scale(${k})" stroke-linejoin="round" font-family="Lilita" text-anchor="middle" letter-spacing="-4">
 ${[
   ['Purrgrid', 0, 170, '#fff5cc'],
   ['Bay', 152, 198, '#ffcf41'],
 ]
   .map(([t, py, size, c]) =>
     [
       [20, 38, '#071e2f'],
       [5, 30, '#0b3545'],
       [11, 3, t === 'Bay' ? '#c36827' : '#6db6a6'],
       [0, 0, c],
     ]
       .map(
         ([dy, sw, color]) =>
           `<text y="${py + dy}" font-size="${size}" fill="${color}" stroke="${color}" stroke-width="${sw}">${t}</text>`,
       )
       .join(''),
   )
   .join('')}</g>`;
  const hero = (x, y, k) => `<g transform="translate(${x} ${y}) rotate(7) scale(${k})">
 <circle r="345" cy="-45" fill="url(#aura)"/>
 ${embed(Paint.tile('A'), -245, -103, 154, 154, -14)}
 ${embed(Paint.tile('B'), -228, 48, 159, 159, -3)}
 ${embed(Paint.tile('D'), 94, -92, 143, 143, 5)}
 ${embed(Paint.tile('A'), 85, 50, 150, 150, 0)}
 <g transform="rotate(-7)">
 <path d="M-122 -115L-91 120H91L122 -115Z" fill="#fff4ac" opacity=".43"/>
 <path d="M-172 100L-145 154M173 98L140 156" stroke="#ffed81" stroke-width="15" stroke-linecap="round"/>
 <path d="M-190 167H-133L-99 207H99L133 167H190L159 260H-159Z" fill="#0e4559" stroke="#062239" stroke-width="18" stroke-linejoin="round"/>
 <path d="M-190 167H-133L-99 205H99L133 167H190" fill="none" stroke="#ffc943" stroke-width="24" stroke-linejoin="round"/>
 <path d="M-58 237H58" stroke="#69ffdf" stroke-width="13" stroke-linecap="round"/>
 <circle cy="39" r="212" fill="url(#aura)"/>
 ${embed(Paint.tile('X'), -132, -94, 264, 264)}
 <path d="M-47 139H47L0 190Z" fill="#fff" stroke="#f98923" stroke-width="6"/>
 </g>
 ${embed(cat(true), -228, -392, 456, 380)}
 ${[
   [218, -207, 1],
   [-240, -142, 0.71],
   [195, 153, 0.94],
   [-147, 108, 0.55],
 ]
   .map(
     ([a, b, s]) =>
       `<path transform="translate(${a} ${b}) scale(${s})" fill="#fff6cb" d="M0 -49Q4-3 35 0Q3 4 0 49Q-3 3-35 0Q-4-4 0-49Z"/>`,
   )
   .join('')}</g>`;
  const closeup = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">
 <circle r="355" fill="url(#aura)"/>
 ${Array.from({ length: 18 }, (_, i) => '<path fill="#fff8ae" opacity=".35" d="M-5 70l-28 270h66L5 70Z" transform="rotate(' + i * 20 + ')"/>').join('')}
 ${embed(Paint.tile('A'), -312, -159, 157, 157, -22)}
 ${embed(Paint.tile('D'), 149, -165, 170, 170, 22)}
 ${embed(Paint.tile('B'), -323, 32, 144, 144, -15)}
 ${embed(Paint.tile('C'), 185, 42, 136, 136, 12)}
 ${embed(cat(false), -285, -257, 570, 475, -5)}
 <g transform="translate(0 151)"><circle r="139" fill="url(#aura)"/>
 ${embed(Paint.tile('X'), -107, -108, 214, 214, 10)}
 </g>
 <path d="M-720 241Q-577 203-460 260T-299 235q77-91 162-6t150 14q91-49 155-16t134-13Q390 267 530 228T980 246V480H-720Z" fill="#197690" stroke="#83fff1" stroke-width="13"/>
 <path d="M-295 235q70-65 160-4t139 17q90-45 139-25t154-11" stroke="#fff6c7" stroke-width="7" fill="none"/>
 ${[-1, 1].map((side) => '<path d="M0-31Q4-3 26 0Q4 3 0 31Q-3 3-26 0Q-4-4 0-31" transform="translate(' + side * 234 + ' 0)" fill="white"/>').join('')}
 </g>`;
  const scene =
    variant === 'B'
      ? wide
        ? closeup(536, 512, 1.64) + logo(1450, 449, 1.36)
        : tall
          ? closeup(400, 803, 1.23) + logo(387, 202, 1.07)
          : closeup(400, 560, 0.96) + logo(391, 150, 0.81)
      : wide
        ? logo(542, 455, 1.37) + hero(1395, 590, 1.42)
        : tall
          ? logo(390, 207, 1.06) + hero(406, 855, 1.1)
          : logo(386, 146, 0.76) + hero(402, 575, 0.739);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><style>@font-face{font-family:Lilita;src:url(data:font/ttf;base64,${font})}</style><radialGradient id="aura"><stop stop-color="#fff5ad"/><stop offset="1" stop-color="#ffd875" stop-opacity="0"/></radialGradient></defs>${Paint.coast()}${variant === 'B' ? '<rect width="100%" height="100%" fill="#006080" opacity=".36"/>' : ''}${scene}</svg>`;
}
(async () => {
  const b = await chromium.launch({ channel: 'chrome' }),
    p = await b.newPage();
  fs.mkdirSync('art/variant-b', { recursive: true });
  for (const variant of ['A', 'B'])
    for (const [width, height] of [
      [1920, 1080],
      [800, 1200],
      [800, 800],
    ]) {
      const svg = art(width, height, variant),
        part = (variant === 'A' ? 'art/cover-' : 'art/variant-b/cover-') + width + 'x' + height;
      fs.writeFileSync(part + '.svg', svg);
      await p.setViewportSize({ width, height });
      await p.setContent('<style>body{margin:0}</style>' + svg);
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({ path: part + '.png' });
    }
  await p.setViewportSize({ width: 496, height: 496 });
  const thumbs = ['art/', 'art/variant-b/']
    .map((folder) =>
      ['1920x1080', '800x800', '800x1200']
        .map(
          (size) =>
            '<img width="160" src="data:image/png;base64,' +
            fs.readFileSync(folder + 'cover-' + size + '.png').toString('base64') +
            '">',
        )
        .join(''),
    )
    .join('');
  await p.setContent(
    '<style>body{margin:0;display:grid;grid-template-columns:repeat(3,160px);gap:8px;align-items:center;background:#183248}</style>' +
      thumbs,
  );
  await p.screenshot({ path: 'art/thumbnail-check.png' });
  await b.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
