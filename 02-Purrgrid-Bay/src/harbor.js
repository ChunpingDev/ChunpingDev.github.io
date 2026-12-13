const milestones = [18, 36, 72, 108, 144];
const colors = ['#f69d52', '#b6dbdc', '#ffc34c', '#52c5ae', '#f47e59', '#fff3d5'];
const pierCount = i => LEVELS.slice(i * 8, i * 8 + 8).filter(z => rec[z.id]).length;
const restoration = i => Math.floor(pierCount(i) / 2);
function kitten(i, locked = false) {
  const fur = locked ? '#29465a' : colors[i % 6];
  const coat = [
    'M16 12l6 6 3-8 3 7 5-5', 'M6 7l12 5L6 20Z', 'M43 7l-17 8 17 15Z',
    'M16 12l4 5 5-6 4 6 5-5Z', 'M9 31l4 4 2-4 3 5 4-3Z'
  ][i%5];
  const eyes = ['M13 22v5m24-5v5','M10 25q4-6 8 0m15-1q4-6 8 0','M10 22q4 6 8 0m19 0v5'][Math.floor(i/5)];
  return `<svg viewBox="0 0 50 44" aria-hidden="true" class="kit"><path d="M4 26L6 3 19 11Q25 8 31 11L44 3 46 26Q47 42 25 42T4 26" fill="${fur}" stroke="#123341" stroke-width="3"/>
 ${locked ? '' : `<path d="${eyes}M20 31q3 4 5 0q3 4 5 0" fill="none" stroke="#123341" stroke-width="3" stroke-linecap="round"/><path fill="#bb614b" d="M22 26h6l-3 4Z"/><path d="${coat}" fill="#0c2437" opacity=".38"/>`}</svg>`;
}
function building(i, stage) {
  const color = ['#f47e59','#52c5ae','#ffc34c'][i%3],
    tower = i % 5 === 0;
  const roof = [
    'M12 29L32 12 54 30Z',
    'M4 39V25L24 36V22L46 36V24L64 37Z',
    'M0 40L32 24 68 40Z',
    'M3 39L13 25H54L65 39Z',
    'M4 39Q34 3 64 39Z',
  ][i % 5];
  const layers = [
    '<path d="M3 72H65V64H3Z" fill="#b77854"/>',
    '<path d="' +
      (tower ? 'M17 64L23 30H45L51 64Z' : 'M9 64V39H59V64Z') +
      '" fill="#fff3d5"/><path d="M40 40H46L49 63H40Z" stroke="none" fill="#b6dbdc"/><path d="M29 64V51H39V64" fill="#23506a"/>',
    '<path d="' + roof + '" fill="' + color + '"/><path d="M35 21V5l13 4-13 5" fill="#ffc34a"/>',
    '<path d="M19 48h6v6h-6zm24 0h6v6h-6z" fill="#ffe878"/><circle cx="34" cy="36" r="5" fill="#ffe268"/><circle cx="34" cy="36" r="14" fill="#ffe68c" opacity=".33" stroke="none"/>',
  ];
  return (
    '<svg viewBox="0 0 68 78" aria-hidden="true" stroke="#123341" stroke-width="2.4" stroke-linejoin="round">' +
    layers.map((v, j) => '<g opacity="' + (j < stage ? 1 : 0.52) + '">' + v + '</g>').join('') +
    '</svg>'
  );
}
function harbor(pier) {
  const page = Math.floor(pier / 6);
  const island = (x, y) => `<g transform="translate(${x} ${y})">
 <ellipse rx="64" ry="18" cy="6" fill="#0f5266"/>
 <ellipse rx="62" ry="15" fill="#f7b06f" stroke="#123341" stroke-width="3"/>
 <ellipse rx="59" ry="12" cy="-4" fill="#ffdf9a"/>
 <path d="M-50 -9q-7-13 3-13t6 12m82 1q-4-18 8-18t4 17" fill="#368878" stroke="#123341" stroke-width="2"/></g>`;
  const shore = `<svg class="coastline" viewBox="0 0 480 325" preserveAspectRatio="none" aria-hidden="true">
 <rect width="480" height="325" fill="#78bdd0"/><path d="M0 101H480V325H0Z" fill="#185562"/>
 <circle cx="320" cy="67" r="34" fill="#ffe493"/>
 <path d="M0 46L55 85L109 48L146 62L196 34L259 92L410 65L480 22V100H0Z" fill="#57647b"/>
 <path d="M0 74L92 81L171 65L286 105L445 64L480 83V106H0Z" fill="#254b60"/>
 <path d="M80 103Q138 120 205 92T395 101Q469 169 392 259T244 266T78 254" stroke="#fff5b3" stroke-width="4" fill="none" stroke-dasharray="7 7"/>
 ${Array.from({ length: 45 }, (_, i) => '<path d="M' + ((i * 137) % 476) + ' ' + (110 + ((i * 31) % 210)) + 'h' + (9 + (i % 14)) + '" stroke="#e3fded" stroke-width="2" opacity=".4"/>').join('')}
 ${stages
   .slice(page * 6, page * 6 + 6)
   .map((_, j) => island(80 + (j % 3) * 160, j < 3 ? 101 : 262))
   .join('')}
 </svg>`;
  const plots = stages
    .slice(page * 6, page * 6 + 6)
    .map((stage, j) => {
      const i = page * 6 + j,
        n = restoration(i),
        label = buildings[i] || stage;
      const companion = profile.cats.includes(i) && i < buildings.length ? kitten(i) : '';
      return `<button data-act="pier${i}" aria-pressed="${i === pier}" aria-label="${label} ${n}/4" ${i * 8 > campaign() ? 'disabled' : ''}>
 ${building(i, n)}${companion}<strong>${label}</strong>
 <span class="quarters">${[1, 2, 3, 4].map((step) => '<i class="' + (step <= n ? 'lit' : '') + '"></i>').join('')}</span></button>`;
    })
    .join('');
  const extra = profile.cats
    .filter((i) => i >= buildings.length)
    .map((i) => kitten(i))
    .join('');
  const links = [0, 6, 12]
    .map((i, j) =>
      btn('pier' + i, i + 1 + '–' + Math.min(i + 6, stages.length), j === page ? 'selected' : ''),
    )
    .join('');
  return '<div class="harbor">' + shore + plots + '</div><div class="routes">' + links + extra + '</div>';
}
function album() {
  show(
    'album',
    T.album,
    '<div class="album">' +
      cats
        .map(([name, story], i) => {
          const locked = !profile.cats.includes(i);
          return (
            '<section>' +
            kitten(i, locked) +
            '<b>' +
            (locked ? '?' : name) +
            '</b><small>' +
            (locked ? buildings[i] || milestones[i - buildings.length] + ' ' + I('star') : story) +
            '</small></section>'
          );
        })
        .join('') +
      '</div>' +
      btn('chart', T.chart, 'link'),
  );
}
function dress() {
  document.body.classList.toggle('marks', pref.colorblind);
  for (const k in wares) document.body.dataset[k] = cosmetics[k];
}
const swatches = {
  skin:['52c5ae','fff3d5','78bdd0','f47e59','52c5ae','f69d52','e99db6'],
  outfit:['f47e59','ffcb33','33dcb7','da4471','6258c6','ffa478','ffcdd4','2364ad','ffe29e'],
  boat:['fff0ba','ff7951','6f75f2','65ffca','ff8aad'],
  sky:['185562','ffa478','78bdd0','f47e59','123341']
};
function shop() {
  show(
    'shop',
    T.shop + ' · ' + I('coin') + ' ' + profile.coins,
    btn('token', T.hintToken + ' · ' + I('coin') + ' 80', 'primary') +
      Object.entries(wares)
        .map(
          ([k, list]) =>
            '<h3>' +
            { skin: T.tiles, outfit: 'Mica', boat: T.boat, sky: T.scenery }[k] +
            '</h3><div class="inventory">' +
            [T.default, ...list]
              .map((name, i) =>
                btn(
                  'buy-' + k + '-' + i,
                  '<i class="swatch" style="background:#'+swatches[k][i]+'"></i>' + name +
                    (cosmetics[k] === i
                      ? ' ' + I('check')
                      : !i || cosmetics.owned.includes(k + i)
                        ? ''
                        : ' · ' + I('coin') + ' ' + Economy.prices[k][i]),
                  cosmetics[k] === i ? 'primary' : '',
                ),
              )
              .join('') +
            '</div>',
        )
        .join('') +
      '<p id="receipt" role="status"></p>' +
      btn('chart', T.chart, 'link'),
  );
}
function buy(action) {
  const [, k, id] = action.split('-'),
    i = Number(id);
  if (!Economy.buy(profile, k, i)) {
    $('receipt').textContent = T.earn;
    $('receipt').scrollIntoView({block:'nearest'});
    return;
  }
  dress();
  save();
  render();
  shop();
}
function statistics() {
  const rate = stats.rated ? Math.round((100 * stats.three) / stats.rated) : 0;
  const row = (label, value) => '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
  const stormRows = Object.entries(stats.storm).sort().map(([id,n]) => row(id, n)).join('');
  const lines = [
    row(T.clears, stats.clears), row(I('star').repeat(3), rate + '%'),
    row(T.moves, stats.moves), row(T.deliveries, stats.deliveries),
    row(T.wins, stats.wins), row(T.daily, streak()), row(T.sea, stats.sea)
  ];
  show('stats', T.stats, '<dl>' + lines.join('') + '</dl>' +
    (stormRows ? '<h3>' + T.storm + ' · ' + T.best + '</h3><dl>' + stormRows + '</dl>' : '') +
    btn('chart', T.chart, 'link'));
}
async function share() {
  const steps = history.map((state, i) => {
    const next = history[i + 1] || s;
    const group = E.groups(state.b).find((g) => E.advance(l, state, g).next.b === next.b);
    return group?.color || '?';
  });
  const text =
    'Purrgrid Bay ' +
    T.night +
    ' #' +
    Number(l.id.slice(1)) +
    ' ' +
    s.m +
    ' ' +
    T.moves +
    ' ' +
    steps.join('');
  try {
    await navigator.clipboard.writeText(text);
    $('shareStatus').textContent = T.copied;
  } catch {
    $('shareStatus').textContent = text;
  }
}
