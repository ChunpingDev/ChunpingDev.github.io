let choice = null;
function choiceValid() {
  if (!choice || choice.version !== version || modalType !== 'choice') return false;
  switch (choice.type) {
    case 'hint':
      return !storm() && !shown && clue != null && E.status(s) === 'play';
    case 'continue':
      return !!attempt.offer && !attempt.continued && !storm() && E.status(s) === 'flat';
    case 'skipLevel':
      return Rescue.canSkip(profile, l.id) && E.status(s) !== 'won';
    case 'double':
      return E.status(s) === 'won' && attempt.coinGain > 0 && !attempt.doubled;
    case 'extra':
      return today() === choice.day && profile.gift.day === choice.day && profile.gift.extra !== choice.day;
    default:
      return false;
  }
}
function showChoice(type) {
  const fee = {
    hint: 80,
    continue: 100,
    skipLevel: 150,
    double: Math.min(10, Math.floor(attempt.coinGain / 2)),
    extra: 10,
  }[type];
  const title = {
    continue: T.continue3,
    hint: T.hint,
    skipLevel: T.skipLevel,
    double: T.double,
    extra: T.extra,
  }[type];
  choice = { type, fee, origin: modalType, day: today(), version };
  const amount =
    type === 'double' ? attempt.coinGain : type === 'extra' ? Economy.calendar[profile.gift.index] : 0;
  show(
    'choice',
    title,
    '<p>' + T.coins + ' ' + I('coin') + ' ' +
      profile.coins +
      (amount ? '</p><p>' + T.received.replace('{n}', amount) : '') +
      '</p><div class="choiceRow">' +
      /* FULL */ (hooks.videoChoice?.(type) || '') +
      /* END_FULL */ btn('decline', T.decline) +
      '</div>' +
      btn('pay', T.price.replace('{n}', fee), 'primary') +
      '<p id="receipt" role="status"></p>',
  );
}
function leaveChoice() {
  const origin = choice.origin;
  choice = null;
  if (origin === 'map') map();
  else if (origin === 'result') finish(E.status(s), Rescue.stars(s.m, l.par), true);
  else back();
}
function redeemChoice(rewarded = false) {
  if (!choiceValid()) return leaveChoice();
  const { type, fee, day } = choice;
  if (!rewarded && !Rescue.spend(profile, fee)) {
    $('receipt').textContent = T.earn;
    return;
  }
  let notice = I('check') + ' ' + { hint: T.hint, continue: T.continue3, skipLevel: T.skipLevel }[type];
  if (type === 'double') {
    profile.coins += attempt.coinGain;
    attempt.doubled = true;
    notice = I('coin') + ' +' + attempt.coinGain;
  } else if (type === 'extra') {
    notice = I('coin') + ' +' + Economy.claim(profile, day, true);
  }
  save();
  showWallet();
  renderHintCount();
  if (type === 'continue') {
    choice = null;
    recover(true);
  } else if (type === 'skipLevel') {
    choice = null;
    skipLevel(true);
  } else if (type === 'hint') {
    choice = null;
    close();
    reveal(true);
  } else leaveChoice();
  toast(notice);
  if (type === 'double') coinPop(panel.querySelector('.tally b'), attempt.coinGain);
}
