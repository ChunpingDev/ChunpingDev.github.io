const buffer = oneTap();
// A drift uses one of a small set of distances. Reuse the keyframes for the
// whole lane instead of changing inherited CSS variables on every tile.
const drifts = new Map();
function drift(tile, dx, dy, rank) {
  const key = dx + ',' + dy;
  if (!drifts.has(key)) {
    const t = (x, y) => 'translate(' + x + '%,' + y + '%)';
    const x = 3 * Math.sign(dx), y = 3 * Math.sign(dy);
    drifts.set(key, [
      {transform:t(dx*100, dy*100), easing:'ease-in'},
      {transform:t(dx*100+x, dy*100+y), offset:.16, easing:'cubic-bezier(.2,.78,.24,1)'},
      {transform:t(-x,-y), offset:.8, easing:'ease-out'},
      {transform:'none'}
    ]);
  }
  tile.animate(drifts.get(key), {duration:176, delay:rank*8, fill:'backwards'});
}
function begin(i, d = today()) {
  buffer.take();
  close();
  clearTimeout(cheerTimer);
  store.reset(i, d);
  audio.district(Math.max(0, ix >> 3));
  reward = '';
  restored = -1;
  clearAdvice();
  document.body.classList.toggle('storm', storm());
  document.body.classList.toggle('reduce', pref.reduce);
  board.style.setProperty('--n', l.rows.length);
  $('gutter').style.setProperty('--n', l.rows.length);
  labels();
  teach();
  render();
  startPlay();
  debug?.('level_start');
  activity();
  if (version > 1 && ix > 0) splash();
  if (motion() && (guided() || l.ports))
    for (const dock of dockElements())
      dock.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], {
        duration: 700,
        iterations: ix === 0 ? 3 : 1,
      });
}
function undo() {
  if (busy || storm() || !history.length) return;
  close();
  store.restore(history.length - 1);
  teach();
  startPlay();
  debug?.('undo');
  clearAdvice();
  inspectRoute();
  render();
  audio.hit('undo');
}
async function tap(i, kbd = false) {
  if (panel.open || platform.locked) return;
  if (busy) {
    if (E.status(s) === 'play') buffer.queue(i, kbd);
    return;
  }
  const lockAt = performance.now();
  const r = E.move(l, s, i);
  if (!allowed(r?.g)) return;
  if (!r) {
    audio.hit('deny');
    msg(
      s.b[i] === '*' ? T.shellTip : s.b[i] === '#' ? T.reefTip : 'XY'.includes(s.b[i]) ? T.drift : T.pair,
    );
    fx(board.children[i], [{ translate: '-4px' }, { translate: '4px' }, { translate: '0px' }], 175);
    return;
  }
  buffer.begin(i);
  store.commit(r.next);
  board.setAttribute('aria-busy','true');
  $('hint').disabled = true;
  teach();
  debug?.('move', i);
  chargeFeedback(r.g.square >= 0);
  clearAdvice();
  const result = E.status(s),
    win = result === 'won';
  const stars = Rescue.stars(s.m, l.par);
  if (win) {
    debug?.('win', r.deliveries.length);
    debug?.('stars', isNight() || endless() ? 0 : stars);
  } else if (result !== 'play') {
    debug?.('fail_reason', result);
  }
  if (!win && result !== 'play') noteFailure();
  let seaGain = 0;
  stats.moves++;
  stats.deliveries += r.deliveries.length;
  if (endless()) {
    seaScore += r.deliveries.length;
    seaGain = Economy.creditSea(profile, attempt, seaScore - attempt.startSea);
    stats.sea = Math.max(stats.sea, seaScore);
  } else if (win) {
    award(stars);
    if (!isNight() && (stars === 3 || restored >= 0)) platform.happytime();
    lightWindows();
  } else if (result !== 'play') stats.wins = 0;
  const missionBonus = Economy.advance(profile, today(), {
    moves: 1,
    bigGroup: Number(r.g.a.length >= 8),
    deliveries: r.deliveries.length,
    clears: Number(win),
    star: win && !isNight() && !endless() ? stars : 0,
    night: Number(win && isNight() && runDate === today()),
  });
  if (missionBonus) toast(T.missions + ' ' + I('coin') + ' +' + missionBonus);
  save();
  praise(r.g);
  audio.hit(r.g.square >= 0 ? 'loop' : 'clear', r.g.a.length);
  const pause = r.g.a.length >= 6 ? 48 : 0;
  const stage = win && !endless() && motion();
  if (stage) finish(result, stars, false, true);
  if (motion()) {
    board.querySelectorAll('.ring').forEach((x) => x.remove());
    electric(r.g);

    for (const j of r.g.a) board.children[j].classList.add(pause ? 'impact' : 'pop');
    burst(r.g);
    await wait(Math.max(0, 104 + pause - (performance.now() - lockAt)));
  }
  render();
  if (seaGain) coinPop($('wallet'), seaGain);
  if (motion()) {
    const n = l.rows.length;
    for (const [from, to, c] of r.shifts) {
      if ('XY'.includes(c)) traceCore(from, to, n);
      if ('XY'.includes(c) && r.deliveries.includes(to)) continue;
      const dx = (from % n) - (to % n),
        dy = Math.floor(from / n) - Math.floor(to / n);
      drift(board.children[to], dx, dy, to % 4);
    }
    for (const dest of r.deliveries) {
      const from = r.shifts.find((t) => t[1] === dest)?.[0] ?? dest;
      const fly = align(document.createElement('i'), from);
      fly.className = 'fly';
      fly.innerHTML = Paint.tile(l.colors?.[E.docks(l).indexOf(dest)] || 'X');
      board.append(fly);
      const dx = 100 * ((dest % n) - (from % n)),
        dy = 100 * (n - 1 - Math.floor(from / n));
      fx(
        fly,
        [
          { translate: '0% 0%' },
          { translate: dx + '% ' + dy + '%', offset: .64 },
          { transform: 'translate('+dx+'%,'+(dy+18)+'%) scale(1.17,.76)', offset:.79 },
          { translate: dx + '% ' + (dy + 60) + '%', opacity: 0, scale: '.4' },
        ],
        212, 0, 'ease-in-out',
      );
      setTimeout(() => fly.remove(), 212);
    }
    if (l.tide.length > 1) audio.hit('swell');
    // Overlap the dock rebound with the last part of the slide.
    await wait(Math.max(0, (r.sent ? 236 + pause : 275 + pause) - (performance.now() - lockAt)));
  }
  if (r.sent) {
    deliver();
    for (const dest of r.deliveries) fx(dockAt(dest), [{transform:'scale(1.12,.78)'},{transform:'scale(.96,1.08)'},{transform:'none'}],150);
    audio.hit('dock');
  }
  busy = false;
  board.setAttribute('aria-busy','false');
  activity();
  const queued = buffer.take();
  if (result === 'play') {
    if (r.sent) msg(T.goal + ' ' + $('count').textContent);
    else if (r.g.square >= 0) msg(T.charge + ' +2 · ' + s.e);
    if (kbd) focusCell(i);
    if (queued) return tap(queued.i, queued.kbd);
    inspectRoute();
  } else {
    const v = version;
    if (!win) {
      const checks = Promise.all([inspectRoute(), prepareRefill()]);
      finish(result, stars);
      await checks;
      if (v === version && modalType === 'result') finish(result, stars, true);
      return;
    }
    if (v === version) {
      if (stage) {
        openDialog('result');
        soundResult(true, stars);
      } else finish(result, stars);
      if (motion()) finale();
    }
  }
}
$('world').style.backgroundImage = 'url("data:image/svg+xml,' + encodeURIComponent(harborArt.still) + '")';
set('world', harborArt.markup);
startMica();
set('coin', Paint.tile('X'));
lightWindows();
for (const [id, icon] of Object.entries({ map: 'map', help: 'help', settings: 'settings' }))
  set(id, I(icon));
platform.loadingStop();
restoreCats();
dress();
save();
begin(Math.min(voyageCount - 1, campaign()));

function chargeFeedback(loop) {
  if (s.e > 0 && s.e <= 2) audio.hit('heart');
  if (!motion()) return;
  const badge = document.createElement('b');
  badge.className = 'cost';
  badge.innerHTML = loop ? '-1 <em>+2</em>' : '-1';
  document.querySelector('.power').append(badge);
  badge.animate([{ opacity: 1 }, { transform: 'translateY(-24px)', opacity: 0 }], { duration: 880 });
  setTimeout(() => badge.remove(), 870);
}

async function openSea(fresh = true) {
  if (busy) return;
  busy = true;
  if (fresh) {
    seaScore = 0;
    seaSeed = Date.now() >>> 0;
  }
  show('sailing', T.sea, '<p>' + I('anchor') + '</p>', false);
  try {
    seaBoard = await Offshore.generate(seaSeed + seaScore, seaScore, LEVELS, E, Pilot);
    begin(-1);
  } finally {
    busy = false;
  }
}
