function close() {
  hooks.leave?.();
  if (panel.open) {
    panel.close();
    panel.replaceChildren();
  }
  modalType = '';
  audio.panel(false);
  if (s) startPlay();
}
function show(kind, title, html, exit = true, stage = false) {
  hooks.leave?.();
  panel.dataset.screen = kind;
  const content = document.createElement('div');
  content.className = 'screenBody';
  content.innerHTML =
    '<div class="dialogHead">' +
    btn(exit ? 'back' : 'dismiss', I('close'), 'x') +
    '<h2 id="title">' +
    title +
    '</h2></div>' +
    html;
  if (kind === 'result' && profile.gift.day < today()) content.insertAdjacentHTML('beforeend', dailyCard());
  content.querySelector('.x').setAttribute('aria-label', kind === 'result' ? T.map : kind === 'confirm' ? T.backSettings : T.back);
  if (kind === 'result' && E.status(s) === 'won' && attempt.coinGain > 0 && !attempt.doubled)
    content.insertAdjacentHTML('beforeend', btn('double', T.double, 'link'));
  panel.replaceChildren(content);
  const primary = kind === 'result' && panel.querySelector('[data-act=next],[data-act=continueSea]');
  if (primary) primary.autofocus = true;
  if (stage) {
    // Lay out the earned receipt while the core is still in flight.
    panel.classList.add('staged');
    return;
  }
  openDialog(kind);
}
function openDialog(kind) {
  hold = null;
  modalType = kind;
  audio.panel(true);
  platform.gameplayStop();
  panel.classList.remove('staged');
  if (!panel.open) panel.showModal();
  hooks.dialog?.(kind);
  panel.scrollTop = 0;
  if (!panel.contains(document.activeElement)) {
    panel.querySelector('button:enabled')?.focus({ preventScroll: true });
  }
  if (kind !== 'result') fx(
    panel,
    [
      { scale: '.94', opacity: 0.3 },
      { scale: '1', opacity: 1 },
    ],
    160,
  );
}
const medallions = new Map();
function resultCat(mood) {
  if (!medallions.has(mood)) {
    const svg = cat(mood).replace('stroke-width="5"','stroke-width="5.3"');
    medallions.set(mood,'<img alt="" width="100" height="79" src="data:image/svg+xml,' + encodeURIComponent(svg) + '">');
  }
  return medallions.get(mood);
}
function finish(result, stars, refresh = false, stage = false) {
  const win = result === 'won',
    rem = E.count(s.b);
  if (endless()) {
    show(
      'result',
      T.sea,
      '<p>' +
        T.deliveries +
        ' ' +
        seaScore +
        ' · ' + I('coin') + ' +' +
        attempt.coinGain +
        ' · ' +
        T.best +
        ' ' +
        stats.sea +
        '</p><div class="cols">' +
        (win
          ? btn('continueSea', T.next, 'primary')
          : (lostAt === null ? btn('undo', T.undo) : btn('rewind', T.rewind + ' ' + lostAt, 'primary')) +
            btn('sea', T.restart)) +
        btn('chart', T.chart) +
        '</div>' +
        (!win ? failureActions() : ''),
      false,
    );
    if (!refresh) audio.hit(win ? 'win' : 'lose');
    if (win) celebrate(0);
    return;
  }
  const headline = win
    ? ix === voyageCount - 1
      ? T.beacon
      : isNight()
        ? T.nightWin
        : T.win
    : result === 'flat'
      ? T.flat
      : T.stuck;
  const next =
    ix < voyageCount - 1 || (storm() && ix < voyageCount + 11)
      ? btn('next', T.next, 'primary')
      : btn('chart', T.chart, 'primary');
  const clear = win
    ? isNight()
      ? '<div class="seal">00:00 UTC</div>'
      : '<div class="stars" role="img" aria-label="' + stars + ' / 3">' + starRow(stars) + '</div>'
    : '';
  const details = win ? T.moves + ' ' + s.m + ' · ' + T.par + ' ' + l.par : T.remaining + ' ' + rem;
  const sub = win
    ? isNight()
      ? T.best + ' ' + (runDate === night.day ? night.best : s.m)
      : s.m > l.par
        ? T.stars
        : ''
    : storm()
      ? T.stormTip
      : T.drift;
  show(
    'result',
    headline,
    '<div class="badge">' +
      resultCat(win ? 'cheering' : 'sad') +
      '</div>' +
      clear +
      (win ? prizeLine() : '') +
      (win
        ? '<div class="prize">' + (restored >= 0 ? building(restored, 4) : '') + reward + '</div>'
        : '') +
      (win && isNight()
        ? btn('share', T.share) + '<p id="shareStatus" role="status"></p>'
        : '') +
      (!win ? timeline() + failureActions() : '') +
      '<p>' +
      details +
      (sub ? ' · ' + sub : '') +
      '</p><div class="cols">' +
      (win
        ? next
        : storm()
          ? btn('restart', T.restart, 'primary')
          : lostAt === null
            ? btn('undo', T.undo, 'primary')
            : btn('rewind', T.rewind + ' ' + lostAt, 'primary')) +
      (win || !storm() ? btn('restart', T.restart) : btn('chart', T.chart)) +
      '</div>' +
      ((win && ix < voyageCount - 1) || (!win && !storm()) ? btn('chart', T.chart, 'link') : ''),
    false,
    stage,
  );
  panel.querySelector('[data-act=restart]')?.setAttribute('aria-label', T.playAgain);
  if (!stage) soundResult(win, stars, refresh);
}
function soundResult(win, stars, refresh = false) {
  if (!refresh) audio.hit(win ? 'win' : 'lose');
  if (win) {
    celebrate(stars);
    countPrize();
  }
}
function map(
  tab = storm() ? 'S' : isNight() ? 'N' : 'V',
  pier = Math.min(voyageCount - 1, campaign()) >> 3,
) {
  const labels = { V: T.voyage, S: T.storm, N: T.night };
  const list = LEVELS.map((z, i) => ({ z, i })).filter(
    (x) => x.z.id[0] === tab && (tab === 'S' || (tab === 'V' && x.i >> 3 === pier)),
  );
  const cards = list
    .map(({ z, i }) => {
      const lock = i < voyageCount && i > campaign();
      return `<button class="${ix === i ? 'selected' : ''}" data-act="go${i}" aria-label="${labels[tab]} ${z.id.slice(1)}, ${T.par} ${z.par}" ${lock ? 'disabled' : ''}>${lock ? I('lock') : z.id.slice(1) + (profile.skips[z.id] && !rec[z.id] ? ' ' + I('skip') : '')}${rec[z.id] ? '<small>' + I('star').repeat(rec[z.id]) + '</small>' : ''}</button>`;
    })
    .join('');
  const d = today(),
    pal = night.day === d ? T.best + ' ' + night.best + ' ' + T.moves : '00:00 UTC';
  const text =
    tab === 'V'
      ? campaign() +
        ' / ' +
        voyageCount +
        ' · ' +
        profile.stars +
        ' ' + I('star') + ' · ' + I('coin') + ' <b id="mapMoney">' +
        profile.coins +
        '</b>'
      : tab === 'S'
        ? T.stormTip
        : pal + ' · ' + T.daily + ' ' + streak();
  show(
    'map',
    T.map,
    '<div class="tabs">' +
      Object.keys(labels)
        .map((k) => btn('tab' + k, labels[k], 'tab' + (k === tab ? ' selected' : '')))
        .join('') +
      '</div><p>' +
      text +
      '</p><div class="mapBody"><section>' +
      (tab === 'V' ? featured(pier) : '') +
      (tab === 'N'
        ? '<div class="cols">' + btn('daily', T.night + ' ' + LEVELS[daily(d)].id, 'primary') + '</div>'
        : (tab === 'V' ? '<h3>' + stages[pier] + '</h3>' : '') + '<div id="chart">' + cards + '</div>') +
      '</section><section>' +
      (tab === 'V' ? harbor(pier) : '') +
      '<div class="inventory">' +
      btn('album', T.album) +
      btn('shop', T.shop) +
      btn('stats', T.stats) +
      btn('sea', T.sea, 'primary') +
      '</div>' +
      '</section><section>' +
      dailyCard() +
      missionList() +
      '</section></div>' +
      btn('back', T.back, 'link'),
  );
}
function showSettings() {
  const range = ['music', 'fx']
    .map(
      (k, i) =>
        `<label class="range">${i ? T.fx : T.gear}<input type="range" data-vol="${k}" min="0" max="100" value="${Math.round(pref[k] * 100)}"></label>`,
    )
    .join('');
  const toggles = ['reduce', 'haptics', 'colorblind', 'warn']
    .map(
      (k) =>
        `<label class="check"><input type="checkbox" id="${k}" ${pref[k === 'warn' ? warningKey() : k] ? 'checked' : ''}>${T[k]}${k === 'warn' && storm() ? ' (' + T.storm + ')' : ''}</label>`,
    )
    .join('');
  const options = Object.entries(languages)
    .map(
      ([k, name]) =>
        `<option value="${k}" ${k === document.documentElement.lang ? 'selected' : ''}>${name}</option>`,
    )
    .join('');
  show(
    'settings',
    T.settings,
    range +
      toggles +
      '<label class="check">' +
      T.language +
      '<select id="language">' +
      options +
      '</select></label><p>' +
      (memory ? T.temporary : T.saved) +
      '</p><div class="inventory">' +
      btn('credits', T.credits) +
      btn('reset', T.reset) +
      btn('back', T.done, 'primary') +
      '</div>',
  );
}
function help() {
  const tips = [T.pair, T.drop, T.drift, T.hold, T.cost, T.refund, T.stars];
  if (guided()) tips.unshift(T.start);
  if (storm()) tips.unshift(T.stormTip);
  if (l.buoy != null) tips.unshift(T.buoyTip);
  if (l.ports) tips.unshift(l.colors ? T.colorTip : T.twinTip);
  if (s.b.includes('*')) tips.unshift(T.shellTip);
  show(
    'help',
    T.help,
    '<div class="text">' +
      tips.map((t) => '<p>' + t + '</p>').join('') +
      '</div>' +
      btn('back', T.done, 'primary'),
  );
}
function openMap() {
  map();
}
function back() {
  close();
  activity();
  if (E.status(s) !== 'play') finish(E.status(s), Rescue.stars(s.m, l.par));
}
