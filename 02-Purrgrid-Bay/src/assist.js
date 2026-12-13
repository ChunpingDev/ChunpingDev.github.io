const warningKey = () => (storm() ? 'stormWarn' : 'warn');
const warning = () => lostAt !== null && (pref[warningKey()] || asked);

function clearAdvice() {
  lostAt = null;
  asked = false;
  clue = null;
}
// A live hint button is a promise that a winning suffix exists.
let hintVersion = -1;
function syncHint() {
  const button = $('hint');
  button.disabled = true;
  if (storm() || endless() || shown || E.status(s) !== 'play') return;
  const answer = Pilot.solve(l, s, { limit: 0 });
  if (answer !== 'unknown') {
    button.disabled = !answer?.route?.length;
    return;
  }
  if (hintVersion === version || guided() || busy) return;
  const v = hintVersion = version;
  // Let immediate moves cancel a cold search. The route inspector shares this cache.
  setTimeout(async () => {
    if (v !== version || shown) return;
    const route = await Pilot.prepare(l, s, { cancel: () => v !== version });
    if (v === version && !shown) button.disabled = !route?.route?.length;
  }, 0);
}
function displayLoss() {
  if (!warning()) return;
  expression('worried');
  msg(T.lost);
  if (E.status(s) !== 'play') return;
  $('recovery').hidden = false;
  set(
    'recovery',
    (storm() ? '' : btn('rewind', T.rewind + ' ' + lostAt, 'primary')) + btn('restart', T.restart),
  );
}
async function inspectRoute(force = false) {
  const v = version,
    level = l;
  if (storm() && !pref.stormWarn) return;
  if (force) asked = true;
  const cold = async (state) => {
    const answer = await Pilot.prepare(level, state, { cancel: () => v !== version });
    if (v !== version || answer === 'unknown') return 'unknown';
    return Pilot.isWinnable(level, state);
  };
  const possible = await cold(s);
  if (v !== version) return;
  if (possible === 'unknown') {
    if (force) msg(T.hold);
    return;
  }
  if (possible) {
    if (!storm() && !endless() && !shown && E.status(s) === 'play') $('hint').disabled = false;
    if (force && !endless()) offerHint();
    return;
  }
  // Walk backwards only after proving the current position lost. An unknown
  // predecessor cannot safely be labelled as the point of deviation.
  for (let i = history.length - 1; i >= 0; i--) {
    const good = await cold(history[i]);
    if (v !== version || good === 'unknown') return;
    if (good) {
      if (lostAt === null) {
        debug?.('doom', i + 1);
      }
      lostAt = i;
      displayLoss();
      return;
    }
  }
}
function rewind() {
  if (storm() || lostAt === null || busy) return;
  close();
  store.restore(lostAt);
  startPlay();
  debug?.('rewind');
  clearAdvice();
  render();
  focusCell(0);
  audio.hit('undo');
}
function offerHint() {
  if (storm() || shown || panel.open) return;
  clue = Pilot.nextHint(l, s);
  if (clue === null) return;
  reveal();
}
function reveal(rewarded = false) {
  if (storm() || clue === null || shown) return;
  if (!rewarded && !Economy.hint(profile, l.id)) return tokenOffer();
  save();
  store.hint();
  debug?.('hint', clue);
  render();
  focusCell(clue);
}
function timeline() {
  if (lostAt === null || (storm() && !pref.stormWarn)) return '';
  return (
    '<p>' +
    T.off +
    ' ' +
    (lostAt + 1) +
    '</p><div class="timeline" aria-hidden="true">' +
    Array.from({ length: s.m }, (_, i) => (i === lostAt ? '<i class="miss"></i>' : '<i></i>')).join('') +
    '</div>'
  );
}
$('recovery').onclick = (e) => {
  if (busy) return;
  const act = e.target.closest('button')?.dataset.act;
  if (act === 'rewind') rewind();
  if (act === 'restart') begin(ix, runDate);
};

function noteFailure() {
  if (attempt.failed || l.id[0] !== 'V') return;
  attempt.failed = true;
  profile.failures[l.id] = (profile.failures[l.id] || 0) + 1;
}
async function prepareRefill() {
  const revision = version;
  const next = await Rescue.refill(l, s, attempt.continued, E, Pilot, {
    cancel: () => version !== revision,
  });
  if (revision === version) attempt.offer = next;
}
function recover(paid = false) {
  if (storm() || !attempt.offer || attempt.continued || E.status(s) !== 'flat') return;
  if (!profile.freeContinue && !paid && !Rescue.spend(profile, 100)) return;
  profile.freeContinue = false;
  attempt.continued = true;
  s = attempt.offer;
  attempt.offer = null;
  version++;
  clearAdvice();
  save();
  close();
  render();
  startPlay();
  activity();
}
function skipLevel(paid = false) {
  if (
    !['result', 'choice'].includes(modalType) ||
    E.status(s) === 'won' ||
    !Rescue.skip(profile, l.id, paid)
  )
    return;
  save();
  if (ix + 1 < voyageCount) begin(ix + 1);
  else map('V');
}
function failureActions() {
  if (storm()) return '';
  const action = (key, label, cost) => btn(key, label + ' · ' + (cost ? I('coin') + ' ' + cost : T.free));
  return (
    '<div class="inventory">' +
    (attempt.offer ? action('continue', T.continue3, profile.freeContinue ? 0 : 100) : '') +
    (Rescue.canSkip(profile, l.id) ? action('skipLevel', T.skipLevel, 150) : '') +
    '</div>'
  );
}
