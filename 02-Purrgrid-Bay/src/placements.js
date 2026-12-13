// Included only for a Full Launch build. Normal buttons open a paused choice first.
let nextVideo = 0,
  nextRescue = 0,
  clockTimer,
  bannerTimer,
  lastBanner = -Infinity;
const durations = { map: { total: 0, n: 0 }, result: { total: 0, n: 0 } };
let visit = null;
const videoIcon =
  '<svg width="20" height="18" viewBox="0 0 22 18" aria-hidden="true"><rect x="1" y="3" width="13" height="12" rx="3" fill="currentColor"/><path d="M16 7l5-4v12l-5-4z" fill="currentColor"/></svg>';
function qualified() {
  return !!rec.V03 && platform.enabled;
}
function canShow(type) {
  if (!qualified() || Date.now() < nextVideo) return false;
  if (type === 'continue')
    return (
      !profile.freeContinue &&
      attempt.offer &&
      !attempt.continued &&
      (attempt.continueOffered || Date.now() >= nextRescue)
    );
  return true;
}
hooks.atBreak = (kind, go) => {
  if (!qualified()) return go();
  const context = {
    cleared: !!rec.V03,
    rewarded: attempt.videoDone,
    continueOffered: attempt.continueOffered,
  };
  removeBanner();
  platform.showMidgame(kind, context).then(go, go);
};
hooks.videoChoice = (type) => {
  if (!canShow(type) && !(type === 'hint' && qualified() && profile.hintAdUntil > Date.now())) return '';
  return '<button data-act="watch">' + videoIcon + '<span>' + T.watch + '</span></button>';
};
function countdown() {
  const button = panel.querySelector('[data-act=watch]');
  if (!button || !choice) return;
  const remaining = Math.ceil((profile.hintAdUntil - Date.now()) / 1000);
  if (choice.type === 'hint' && remaining > 0) {
    button.disabled = true;
    button.querySelector('span').textContent = '0:' + String(remaining).padStart(2, '0');
    clockTimer = setTimeout(countdown, 500);
  } else if (!canShow(choice.type)) button.remove();
  else {
    button.disabled = false;
    button.querySelector('span').textContent = T.watch;
  }
}
hooks.watch = async () => {
  const current = choice;
  if (!current || !choiceValid() || !canShow(current.type) || platform.locked) return;
  if (current.type === 'hint' && profile.hintAdUntil > Date.now()) return;
  const ok = await platform.showRewarded();
  if (choice !== current) return;
  if (!ok) {
    panel.querySelector('[data-act=watch]')?.remove();
    nextVideo = Date.now() + 15000;
    return;
  }
  nextVideo = Date.now() + 60000;
  attempt.videoDone = true;
  if (current.type === 'hint') profile.hintAdUntil = nextVideo;
  redeemChoice(true);
};
function removeBanner() {
  clearTimeout(bannerTimer);
  const slot = $('bayPlacement');
  if (slot) {
    slot.remove();
    platform.clearBanner('bayPlacement');
    panel.classList.remove('withPlacement');
  }
}
function endVisit() {
  clearTimeout(clockTimer);
  removeBanner();
  if (visit) {
    const record = durations[visit.kind];
    record.total += performance.now() - visit.start;
    record.n++;
    visit = null;
  }
}
function scheduleBanner(kind) {
  if (!qualified() || !durations[kind] || innerWidth < 320 || innerHeight < 400) return;
  const start = performance.now(),
    record = durations[kind];
  visit = { kind, start };
  const delay = Math.max(5000, (record.n + 1) * 5000 - record.total, 20050 - (start - lastBanner));
  bannerTimer = setTimeout(async () => {
    if (!panel.open || modalType !== kind || document.hidden || !qualified() || platform.locked) return;
    const [width, height] = innerWidth >= 768 ? [728, 90] : [320, 50];
    if (innerWidth < width || innerHeight < height + 330) return;
    const slot = document.createElement('aside');
    slot.id = 'bayPlacement';
    slot.style.cssText = 'width:' + width + 'px;height:' + height + 'px';
    panel.classList.add('withPlacement');
    panel.append(slot);
    const rect = slot.getBoundingClientRect();
    if (rect.x < 0 || rect.right > innerWidth || rect.bottom > innerHeight || rect.width < width) {
      removeBanner();
      return;
    }
    lastBanner = performance.now();
    if (!(await platform.banner(slot.id, width, height)) && slot.isConnected) removeBanner();
  }, delay);
}
hooks.dialog = (kind) => {
  if (kind === 'choice') countdown();
  if (kind === 'result' && attempt.offer && canShow('continue')) {
    attempt.continueOffered = true;
    nextRescue = Date.now() + 90000;
    const button = panel.querySelector('[data-act=continue]');
    if (button) button.insertAdjacentHTML('beforeend', videoIcon);
  }
  scheduleBanner(kind);
};
hooks.leave = endVisit;
window.addEventListener('resize', removeBanner);
function refreshHintClock() {
  const text = $('hintClock');
  if (!text) return;
  const left = Math.ceil((profile.hintAdUntil - Date.now()) / 1000);
  if (left <= 0 || !qualified()) {
    text.remove();
    return;
  }
  text.textContent = '0:' + String(left).padStart(2, '0');
}
hooks.hintClock = () => {
  if (!qualified() || profile.tokens || storm() || endless() || profile.hintAdUntil <= Date.now()) return;
  const timer = document.createElement('small');
  timer.id = 'hintClock';
  $('hint').append(timer);
  refreshHintClock();
};
setInterval(refreshHintClock, 1000);
