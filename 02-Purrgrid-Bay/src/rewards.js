function updateBadge() {
  $('map').classList.toggle('giftReady', profile.gift.day < today());
}
function dailyCard() {
  const d = today(),
    slot = Economy.slot(profile, d),
    ready = profile.gift.day < d;
  const cells = Economy.calendar
    .map(
      (n, i) =>
        '<span class="' +
        (i === slot ? 'now' : '') +
        '">' +
        (i < slot || (!ready && i === slot) ? I('check') : n) +
        ([2, 6].includes(i) ? ' ' + I('token') : '') +
        '</span>',
    )
    .join('');
  return (
    '<section class="gift"><b>' +
    T.dailyGift +
    '</b><div class="week">' +
    cells +
    '</div>' +
    (ready
      ? btn('claim', T.claim + ' ' + I('coin') + ' ' + Economy.calendar[slot], 'primary')
      : profile.gift.extra !== d
        ? btn('extra', T.extra, 'link')
        : I('check')) +
    '</section>'
  );
}
function missionList() {
  const list = Economy.missions(profile, today())
    .map(({ key, count, paid }) => {
      const [goal, value] = Economy.pool[key];
      return (
        '<li><span>' +
        T['m' + key[0].toUpperCase() + key.slice(1)] +
        '</span><b>' +
        count +
        '/' +
        goal +
        '</b><small>' +
        (paid ? I('check') : I('coin') + ' ' + value + (['night', 'clears'].includes(key) ? ' ' + I('token') : '')) +
        '</small></li>'
      );
    })
    .join('');
  return '<section class="missions"><h3>' + T.missions + '</h3><ul>' + list + '</ul></section>';
}
function claimGift(extra = false) {
  const gain = Economy.claim(profile, today(), extra);
  if (!gain) return;
  save();
  showWallet();
  renderHintCount();
  if ($('mapMoney')) $('mapMoney').textContent = profile.coins;
  panel.querySelector('.gift')?.replaceWith(fragment(dailyCard()));
  coinPop(panel.querySelector('.gift b'), gain);
  toast(I('coin') + ' +' + gain);
}
function fragment(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content;
}
function toast(message) {
  const node = document.createElement('div');
  node.setAttribute('role', 'status');
  node.className = 'rewardToast';
  node.innerHTML = message;
  (panel.open ? panel : document.body).append(node);
  fx(
    node,
    [
      { transform: 'translateY(10px)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    180,
  );
  setTimeout(() => node.remove(), 1500);
}
function tokenOffer() {
  showChoice('hint');
}
function getToken() {
  if (!Economy.buyToken(profile)) {
    $('receipt').textContent = T.earn;
    $('receipt').scrollIntoView({block:'nearest'});
    return;
  }
  save();
  showWallet();
  renderHintCount();
  shop();
  toast(I('token') + ' +1');
}
function featured(pier) {
  const progress = pierCount(pier);
  const faces = profile.cats.map((i) => kitten(i)).join('');
  return (
    '<div class="featured">' +
    building(pier, Math.floor(progress / 2)) +
    '<div><h3>' +
    (buildings[pier] || stages[pier]) +
    '</h3><progress max="8" aria-label="' +
    T.voyage +
    '" value="' +
    progress +
    '"></progress> ' +
    progress +
    ' / 8<div class="friends">' +
    faces +
    '</div></div></div>'
  );
}
function renderHintCount() {
  $('hintClock')?.remove();
  const free = Economy.freeHint(profile, l.id);
  const label = storm() || endless() ? T.hint : T.hint + ' ' + (free ? I('token') : profile.tokens);
  set('hint', I(storm() || endless() ? 'lock' : 'hint') + label);
  hooks.hintClock?.();
  $('hint').setAttribute(
    'aria-label',
    free ? T.freeHint : T.hint + (storm() || endless() ? '' : ' ' + profile.tokens),
  );
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) updateBadge();
});
setInterval(updateBadge, 30000);
