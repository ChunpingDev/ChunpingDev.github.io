let napTimer,
  nudgeTimer,
  cheerTimer,
  lastInput = 0;
const expressions = new Map();
function expression(mood = $('mica').dataset.state === 'catch' && busy ? 'catch' : warning() ? 'worried' : hold ? 'thinking' : s.e <= 2 ? 'nervous' : 'idle') {
  if ($('mica').dataset.state === mood) return;
  $('mica').dataset.state = mood;
  if (!expressions.has(mood)) expressions.set(mood,fragment(cat(mood)).firstElementChild);
  $('mica').replaceChildren(expressions.get(mood));
}
function activity() {
  const token = ++lastInput;
  clearTimeout(napTimer);
  clearTimeout(nudgeTimer);
  board.querySelectorAll('.nudge').forEach((node) => node.classList.remove('nudge'));
  if (!l || panel.open) return;
  if ($('mica').dataset.state === 'napping') expression();
  const idle = () => !busy && !hold && !panel.open && !warning() && !document.hidden;
  napTimer = setTimeout(() => {
    if (idle()) expression('napping');
  }, 20000);
  if (ix >= 0 && ix < 16 && !guided())
    nudgeTimer = setTimeout(async () => {
      if (!idle() || shown) return;
      const step = await Rescue.nudge(l, s, Pilot, { cancel: () => token !== lastInput });
      if (step === null || !idle() || token !== lastInput) return;
      const g = E.groups(s.b).find((g) => g.a.includes(step));
      if (g) for (const i of g.a) board.children[i].classList.add('nudge');
    }, 6000);
}
function splash() {
  if (!motion()) return;
  const wave = document.createElement('div');
  wave.className = 'wipe';
  board.append(wave);
  fx(
    wave,
    [
      { transform: 'translateY(-20%)', opacity: 0.8 },
      { transform: 'translateY(18%)', opacity: 0 },
    ],
    245,
  );
  setTimeout(() => wave.remove(), 245);
}
function electric(g) {
  if (!motion() || g.square < 0) return;
  const arc = align(document.createElement('i'), g.square);
  arc.className = 'arc';
  arc.innerHTML =
    '<svg viewBox="0 0 100 100"><path d="M4 7L47 2 41 9 94 5 98 62 91 55 95 94 44 98 51 90 4 96 9 41 2 50Z" stroke="#ffcb29" stroke-width="7" fill="none"/><path d="M2 50L9 41 4 96 51 90 44 98 95 94" fill="none" stroke="#fff9c7" stroke-width="4"/></svg>';
  board.append(arc);
  fx(arc, [{ scale: '.8' }, { scale: '1.15', opacity: 0 }], 290);
  setTimeout(() => arc.remove(), 290);
}
function traceCore(from, to, n) {
  const trail = align(document.createElement('i'), from);
  trail.className = 'trail';
  board.append(trail);
  const dx = ((to % n) - (from % n)) * 100,
    dy = (Math.floor(to / n) - Math.floor(from / n)) * 100;
  fx(trail, [{ opacity: 1 }, { translate: dx + '% ' + dy + '%', opacity: 0 }], 390);
  setTimeout(() => trail.remove(), 390);
}
function deliver() {
  if (E.status(s) !== 'won') expression('cheering');
  clearTimeout(cheerTimer);
  cheerTimer = setTimeout(() => expression(), 1200);

  if (motion() && E.status(s) === 'play') {
    lightWindows(6);
    setTimeout(() => lightWindows(), 800);
  }
  if (pref.haptics)
    try {
      navigator.vibrate?.(35);
    } catch {}
  fx(
    $('machine'),
    [{ translate: '0 0' }, { translate: '2px -3px' }, { translate: '-2px 2px' }, { translate: '0 0' }],
    130,
  );
}
function starRow(stars) {
  return Array.from({length:3}, (_,i) => '<span>' + I(i < stars ? 'star' : 'empty') + '</span>').join('');
}
function celebrate(stars) {
  const holder = panel.querySelector('.stars');
  if (!holder) return;
  for (let i = 0; i < stars; i++) {
    const token = holder.children[i];
    fx(
      token,
      [{ opacity: 0, scale: '.35', rotate: '-22deg' }, { opacity: 1, scale: '1.15' }, { scale: '1' }],
      240,
      160 * i,
    );
    setTimeout(() => {
      if (token.isConnected && panel.open) audio.hit('star', i);
    }, 160 * i);
  }
  // The staggered stars are the finale. Keep the receipt unobscured.
}
document.addEventListener('pointerdown', activity, true);
document.addEventListener('keydown', activity, true);

function showWallet(total = profile.coins) {
  set('wallet', I('coin') + total);
  $('wallet').setAttribute('aria-label', T.coins + ' ' + total);
}
function praise(group) {
  const level = tier(group.a.length);
  if (!level) return;
  if (level >= 2) {
    expression('catch');
    clearTimeout(cheerTimer);
    cheerTimer = setTimeout(() => expression(), 880);
  }
  audio.hit('rise', level);
  if (!motion()) return;
  const node = document.createElement('strong');
  node.className = 'praise';
  node.textContent = [null, T.nice, T.great, T.perfect][level];
  node.role = 'status';
  $('gutter').append(node);
  if (motion()) {
    fx(
      node,
      [
        { opacity: 0, transform: 'translateY(16px) scale(.65)' },
        { opacity: 1, offset: 0.25, transform: 'scale(1)' },
        { opacity: 1, offset: 0.67 },
        { opacity: 0, transform: 'translateY(-25px)' },
      ],
      640,
    );
    if (level >= 3)
      fx(
        $('machine'),
        [{ transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }],
        130,
      );
  }
  setTimeout(() => node.remove(), 640);
}
function coinPop(host, gain) {
  if (!motion() || !host || !gain) return;
  const chip = document.createElement('i');
  chip.className = 'coinPop';
  chip.setAttribute('aria-hidden','true');
  chip.textContent = '+' + gain;
  host.querySelector('.coinPop')?.remove();
  host.append(chip);
  fx(chip, [
    {transform:'translateY(0) scale(.8)',opacity:0},
    {transform:'translateY(-10px) scale(1.12)',offset:.38,opacity:1},
    {transform:'translateY(-24px)',opacity:0}
  ],260);
  setTimeout(() => chip.remove(), 265);
}
function finale() {
  // Animate inside the live result. Restart, Next and the map stay operable.
  const prize = panel.querySelector('.tally b');
  if (prize) {
    coinPop(prize, attempt.coinGain);
    fx(prize, [{transform:'scale(.86)'},{transform:'scale(1.08)'},{transform:'none'}],260);
  }
  const art = panel.querySelector('.prize svg');
  if (art) fx(art,[{transform:'translateY(16px) scale(.75)',opacity:0},
    {transform:'translateY(-4px) scale(1.06)',opacity:1},{transform:'none'}],430);
}
function prizeLine() {
  const progress =
    ix >= 0 && ix < voyageCount
      ? pierCount(ix >> 3)
      : 0;
  return (
    '<div class="tally"><b>' + I('coin') + ' +<span id="earn">' +
    attempt.coinGain +
    '</span></b>' +
    (progress
      ? '<progress aria-label="' +
        T.voyage +
        '" max="8" value="' +
        progress +
        '"></progress><small>' +
        progress +
        ' / 8</small>'
      : '') +
    '</div>'
  );
}
function countPrize() {
  const amount = $('earn'),
    bar = panel.querySelector('progress');
  if (!amount || !motion()) return;
  const start = performance.now(),
    gain = attempt.coinGain;
  if (bar) fx(bar, [{ transform: 'scaleX(.72)' }, { transform: 'scaleX(1)' }], 480);
  function tick(now) {
    if (!amount.isConnected) return;
    const portion = Math.min(1, (now - start) / 480);
    const value = String(Math.round(gain * Math.max(0, portion)));
    if (amount.textContent !== value) amount.textContent = value;
    if (portion < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// Keep a single finite pool. The board owns the tile buttons, the gutter owns the sparks.
const sparkPool = Array.from({ length: 8 }, (_, i) => {
  const dot = document.createElement('i');
  dot.className = 'spark';
  dot.setAttribute('aria-hidden', 'true');
  dot.hidden = true;
  $('gutter').append(dot);
  return dot;
});
function burst(group) {
  const n = l.rows.length,
    level = tier(group.a.length);
  const count = 2 * level;
  if (!count) return;
  for (let k = 0; k < count; k++) {
    const node = sparkPool[k],
      cell = group.a[k % group.a.length];
    const angle = k * 2.4,
      reach = 22 + level * 9;
    node.hidden = false;
    node.style.left = (((cell % n) + 0.5) * 100) / n + '%';
    node.style.top =
      'calc(' +
      ((Math.floor(cell / n) + 0.5) * 100) / n +
      '% - ' +
      Math.round(((Math.floor(cell / n) + 0.5) * 28) / n) +
      'px)';
    node.style.setProperty(
      '--ray',
      'translate(' +
        Math.round(reach * Math.cos(angle)) +
        'px,' +
        Math.round(reach * Math.sin(angle)) +
        'px)',
    );
  }
  setTimeout(() => {
    for (let i = 0; i < count; i++) sparkPool[i].hidden = true;
  }, 210);
}
