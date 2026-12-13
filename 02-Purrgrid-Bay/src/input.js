for (const [id, fn] of Object.entries({
  map: openMap,
  help,
  settings: showSettings,
  undo,
  retry: () => (endless() ? openSea() : begin(ix, runDate)),
  expert: () => map(storm() ? 'V' : 'S'),
  hint: () => {
    if (!storm() && !shown) inspectRoute(true);
  },
}))
  $(id).onclick = () => {
    if (!busy && !panel.open) {
      audio.hit(id === 'map' ? 'menu' : 'press');
      fn();
    }
  };
panel.oninput = (e) => {
  const k = e.target.dataset.vol;
  if (k) pref[k] = Number(e.target.value) / 100;
  if (e.target.id === 'warn') {
    pref[warningKey()] = e.target.checked;
    asked = false;
    render();
    if (s.m) inspectRoute();
  }
  if (['colorblind', 'haptics'].includes(e.target.id)) {
    pref[e.target.id] = e.target.checked;
    dress();
  }
  if (e.target.id === 'reduce') {
    pref.reduce = e.target.checked;
    if (pref.reduce) for (const a of document.getAnimations()) a.cancel();
    document.body.classList.toggle('reduce', pref.reduce);
  }
  audio.sync();
  save();
};
panel.onchange = (e) => {
  if (e.target.id === 'language') {
    pref.language = e.target.value;
    save();
    chooseLanguage();
    labels();
    render();
    showSettings();
    $('language').focus();
  }
  if (e.target.dataset.vol === 'fx') audio.hit('press');
};
panel.oncancel = (e) => {
  e.preventDefault();
};
panel.onclick = (e) => {
  const key = e.target.closest('button')?.dataset.act;
  if (!key || platform.locked) return;
  if (modalType === 'confirm' && key === 'back') return showSettings();
  if (key === 'reset')
    return show(
      'confirm',
      T.reset + '?',
      '<p>' + T.resetWarning + '</p><div class="cols">' + btn('back', T.cancel, 'primary') + btn('erase', T.reset) + '</div>',
    );
  /* FULL */ if (key === 'watch') return hooks.watch?.(); /* END_FULL */
  if (key === 'pay') return redeemChoice();
  if (modalType === 'choice' && (key === 'decline' || key === 'back')) return leaveChoice();
  if (key === 'double' || key === 'extra' || key === 'skipLevel') return showChoice(key);
  if (key === 'continue') return profile.freeContinue ? recover() : showChoice('continue');

  if (key === 'claim') return claimGift();
  if (key === 'token') return getToken();
  if (key === 'erase') return resetProfile();

  if (key === 'credits')
    return show(
      'credits',
      T.credits,
      '<p>Purrgrid Bay</p><p>Lilita One · Barlow Condensed<br>SIL Open Font License 1.1</p>' +
        btn('back', T.done),
    );
  audio.hit('press');
  if (key.startsWith('pier')) return map('V', +key.slice(4));
  if (key === 'continueSea') return transition('continueSea', () => openSea(false));
  if (key === 'sea')
    return modalType === 'result' ? transition('failedRetry', () => openSea()) : openSea();
  if (key === 'album') return album();
  if (key === 'stats') return statistics();
  if (key === 'shop') return shop();
  if (key === 'share') return share();
  if (key.startsWith('buy-')) return buy(key);
  if (key === 'dismiss') {
    if (modalType === 'result') map();
    else back();
    return;
  }
  if (key === 'back') back();
  else if (key === 'restart') {
    if (E.status(s) === 'won') begin(ix, runDate);
    else transition('failedRetry', () => begin(ix, runDate));
  } else if (key === 'next') nextVoyage();
  else if (key === 'undo') undo();
  else if (key === 'chart') map();
  else if (key === 'rewind') rewind();
  else if (key.startsWith('tab')) map(key.slice(3));
  else if (key.startsWith('go')) {
    const i = Number(key.slice(2));
    if (i >= voyageCount || i <= campaign()) begin(i);
  } else if (key === 'daily') {
    const d = today();
    begin(daily(d), d);
  }
};
const cell = (e) => e.target.closest('.tile')?.dataset.i;
board.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || cell(e) == null) return;
  hold = { id: e.pointerId, i: +cell(e), x: e.clientX, y: e.clientY };
  board.setPointerCapture(e.pointerId);
  // A short tap needs no second prediction between hover and release.
  const gesture = hold;
  setTimeout(() => {
    if (hold !== gesture || busy) return;
    over = -1;
    preview(gesture.i);
  }, 110);
  if (e.pointerType === 'touch' && !seenTips.holdSeen) {
    const start = hold;
    setTimeout(() => {
      if (start !== hold) return;
      seenTips.holdSeen = true;
      save();
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.role = 'status';
      bubble.textContent = guided() ? T.look : T.hold;
      $('gutter').append(bubble);
      setTimeout(() => bubble.remove(), 2400);
    }, 300);
  }
};
board.onpointerover = (e) => {
  if (!hold && e.pointerType !== 'touch' && cell(e) != null) preview(+cell(e));
};
board.onfocusin = (e) => {
  if (!hold && cell(e) != null && e.target.matches(':focus-visible')) preview(+cell(e));
};
board.onfocusout = () => {
  if (!hold) preview(-1);
};
board.onpointerleave = () => {
  if (!hold) preview(-1);
};
function cancel() {
  hold = null;
  preview(-1);
}
board.onlostpointercapture = board.onpointercancel = cancel;
board.onpointerup = (e) => {
  if (e.pointerId !== hold?.id) return;
  const p = hold;
  const a = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tile');
  cancel();
  if (a && Number(a.dataset.i) === p.i && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 13) tap(p.i);
};
board.onclick = (e) => {
  if (e.detail === 0 && cell(e) != null) tap(+cell(e), true);
};
board.onkeydown = (e) => {
  if (e.repeat && ['Enter', ' '].includes(e.key)) {
    e.preventDefault();
    return;
  }
  const i = +cell(e),
    n = l.rows.length,
    delta = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (busy || !delta || !Number.isInteger(i)) return;
  e.preventDefault();
  for (let j = i + delta; j >= 0 && j < n * n; j += delta) {
    if (Math.abs(delta) === 1 && Math.floor(j / n) !== Math.floor(i / n)) break;
    if (!board.children[j].disabled) {
      focusCell(j);
      break;
    }
  }
};
document.addEventListener('visibilitychange', cancel);

document.addEventListener('keydown', (e) => {
  if (
    e.repeat ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    platform.locked ||
    busy ||
    e.target.closest('input,select,textarea') ||
    /* DEBUG */ e.target.closest('#debug') || /* END_DEBUG */
    e.defaultPrevented
  )
    return;
  const key = e.key.toLowerCase();
  if (modalType === 'result') {
    if (key === 'm') {
      e.preventDefault();
      map();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      panel.querySelector('[data-act=restart],[data-act=sea]')?.click();
      return;
    }
    if (
      (key === 'enter' || key === ' ') &&
      (!panel.contains(e.target) ||
        e.target === panel ||
        e.target.matches('[data-act=next],[data-act=continueSea]'))
    ) {
      e.preventDefault();
      panel.querySelector('[data-act=next],[data-act=continueSea],[data-act=chart]')?.click();
    }
    return;
  }
  if (panel.open) return;
  const id = { u: 'undo', h: 'hint', m: 'map' }[key];
  if (id) {
    e.preventDefault();
    $(id).click();
  }
});
