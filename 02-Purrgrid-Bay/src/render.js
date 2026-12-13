// One static SVG backdrop. Only the lit windows and sail live in the DOM.
const harborArt = Paint.coast();
let lit = -1;
function lightWindows(extra = 0) {
  const completed = campaign() + extra;
  if (lit === completed) return;
  const panes = harborArt.windows;
  $('windows').setAttribute('d',Array.from({length:completed},(_,i)=>panes[(i*31)%panes.length]).join(''));
  lit = completed;
}
const btn = (a, t, cls = '') => `<button data-act="${a}" class="${cls}">${t}</button>`;
const motion = () => !pref.reduce && !!board.animate;
function set(id, html) {
  const el = $(id);
  if (el.lastMarkup === html && el.childElementCount) return;
  el.lastMarkup = html;
  el.innerHTML = html;
}
// Decode each stamp once. A move changes only its short design code.
const stamps = document.createElement('style');
stamps.textContent = [false, true].map(classic =>
  [...(classic ? 'ABCD' : 'ABCDXY*#')].map(c => {
    const svg = Paint.tile(c, classic)
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
      .replace('><', '><style>path,ellipse,circle,rect{vector-effect:non-scaling-stroke;stroke-width:2px}</style><');
    const skin = classic ? '[data-skin="1"]' : '';
    return '#board .tile' + skin + '[data-c="' + c + '"]>.cut{background-image:url("data:image/svg+xml,' +
      encodeURIComponent(svg) + '")}';
  }).join('')
).join('');
document.head.append(stamps);
function paintPiece(node) {
  if (!node.firstElementChild) {
    const stamp = document.createElement('span');
    stamp.className = 'cut';
    node.append(stamp);
  }
}
const wait = (n) => new Promise((r) => setTimeout(r, n));
const align = (el, i) => {
  const n = l.rows.length;
  el.style.left = (100 * (i % n)) / n + '%';
  el.style.top = (100 * Math.floor(i / n)) / n + '%';
  return el;
};
function msg(t) {
  if ($('note').textContent === t) return;
  $('note').textContent = t;
}
function advice() {
  if (guided()) return lessonTip();
  if (warning()) return T.lost;
  if (endless()) return T.deliveries + ' ' + seaScore + ' · ' + T.best + ' ' + stats.sea;
  if (storm()) return T.stormTip;
  if (shown) return T.reveal;
  const intro = {
    0: T.start,
    1: T.hold,
    2: T.refund,
    3: T.refund,

    8: T.drift,
    16: T.reefTip,
    24: T.two,
    48: T.shellTip,
    56: T.twinTip,
    64: T.colorTip,
    72: T.buoyTip,
  };
  return (!s.m && intro[ix]) || (s.e <= 2 || ix === 0 ? T.refund : T.hold);
}
function render() {
  over = -1;
  const n = l.rows.length,
    gs = E.groups(s.b),
    total = E.count(l.rows.join('')),
    left = E.count(s.b);
  if ($('goal').textContent !== T.goal) $('goal').textContent = T.goal;
  const count = total - left + ' / ' + total;
  if ($('count').textContent !== count) $('count').textContent = count;
  const scale = Math.max(5, l.energy, s.e);
  $('units').textContent = s.e;
  $('cells').setAttribute('aria-valuenow', s.e);
  $('cells').setAttribute('aria-valuemin', 0);
  $('cells').setAttribute('aria-valuemax', scale);
  $('cells').classList.toggle('low', s.e <= 2);
  const cells = $('cells');
  if (cells.childElementCount !== scale)
    cells.innerHTML = '<i></i>'.repeat(scale);
  for (let i=0;i<scale;i++) cells.children[i].classList.toggle('on', i < s.e);
  expression();
  if ($('heading').textContent !== heading[E.dir(l,s)]) $('heading').textContent = heading[E.dir(l,s)];
  $('arrows').setAttribute('aria-label', T.current);
  const arrows = $('arrows');
  if (!arrows.firstElementChild)
    arrows.innerHTML = ('<i><span style="display:flex">' + I('arrow') + '</span></i>').repeat(5);
  for (let i = 0; i < 5; i++) {
    const v = E.dir(l, s, i), item = arrows.children[i];
    if (item.title === heading[v]) continue;
    item.title = heading[v];
    item.setAttribute('aria-label', heading[v]);
    item.firstElementChild.style.transform = 'rotate(' + angle[v] + 'deg)';
  }
  showWallet();
  renderHintCount();
  if (!$('moves').firstElementChild) set('moves', I('move') + s.m);
  else $('moves').lastChild.data = String(s.m);
  $('moves').setAttribute('aria-label', T.moves + ' ' + s.m);
  const target = T.target.replace('{n}', l.par);
  if ($('par').textContent !== target) $('par').textContent = target;
  $('skipGuide').hidden = !guided();
  $('moves').hidden = guided();
  const direction = E.dir(l, s);
  if ($('tideEdge').dataset.side !== direction) $('tideEdge').dataset.side = direction;
  set('tideEdge', Array.from({ length: n }, () => '<i>' + I('next') + '</i>').join(''));
  $('undo').disabled = storm() || !history.length;
  syncHint();
  const outline = gs.find((g) => g.a.includes(guided() ? lesson?.focus : shown ? clue : null));
  board.querySelectorAll('.ring,.guide,.pointer,.wipe').forEach((node) => node.remove());
  if (board.querySelectorAll('.tile').length !== s.b.length) board.replaceChildren();
  const ports = E.docks(l);
  const slots = board.children;
  Array.from(s.b).forEach((c, i) => {
    const g = gs.find((g) => g.a.includes(i)),
      label =
        String.fromCharCode(65 + (i % n)) +
        (1 + Math.floor(i / n)) +
        ' ' +
        (cosmetics.skin === 1
          ? names[c]
          : { A: T.fish, B: T.shell, C: T.lantern, D: T.anchor }[c] || names[c]) +
        (s.buoy === i ? ', ' + T.buoy : '') +
        (g ? ', ' + T.group + ' ' + g.a.length + (g.square >= 0 ? ', +2' : '') : '') +
        (ports.includes(i)
          ? ', ' + T.dock + ' ' + (l.colors ? names[l.colors[ports.indexOf(i)]] : '')
          : '');
    const node = slots[i] || board.appendChild(document.createElement('button'));

    const classes = 'tile' + (s.buoy === i ? ' buoy' : '') + (outline?.a.includes(i) ? ' clue' : '');
    if (node.className !== classes) node.className = classes;
    if (node.dataset.i === undefined) node.dataset.i = i;
    if (node.getAttribute('aria-label') !== label) node.setAttribute('aria-label', label);
    const disabled = c === '.' || !allowed(g);
    if (node.disabled !== disabled) node.disabled = disabled;
    if (node.dataset.c !== c || node.dataset.skin !== String(cosmetics.skin)) {
      node.dataset.c = c;
      node.dataset.skin = cosmetics.skin;
      paintPiece(node);
    }
    if (s.buoy === i && !node.lastElementChild?.matches('.buoyMark')) {
      node.insertAdjacentHTML('beforeend','<i class="buoyMark">' + I('undo') + '</i>');
    } else if (s.buoy !== i && node.childElementCount > 1) node.lastElementChild.remove();
  });
  for (const g of gs)
    if (g.square >= 0) {
      let a = align(document.createElement('div'), g.square);
      a.className = 'ring';
      board.append(a);
    }
  $('recovery').hidden = true;
  if ($('recovery').firstChild) $('recovery').replaceChildren();
  displayLoss();
  if (guided() && lesson && ix === 0) {
    const hand = document.createElement('i');
    hand.className = 'pointer';
    hand.setAttribute('aria-hidden', 'true');
    hand.innerHTML =
      '<svg viewBox="0 0 56 60"><path fill="#fff7df" stroke="#183044" stroke-width="3" d="M19 31V7a5 5 0 0 1 10 0v12q7-5 10 1q8-2 9 6q6 0 5 8l-4 19H23L6 34q-4-9 5-7Z"/></svg>';
    board.append(align(hand, lesson.focus));
  }
  msg(advice());
  audio.setMode(storm() ? 'storm' : s.e <= 2 ? 'low' : 'sail');
}
function focusCell(i) {
  (board.children[i]?.disabled ? board.querySelector('button:enabled') : board.children[i])?.focus({
    preventScroll: true,
  });
}
function preview(i) {
  if (busy || panel.open || over === i) return;
  over = i;
  expression();
  board
    .querySelectorAll('.hot,.forecastCore')
    .forEach((el) => el.classList.remove('hot', 'forecastCore'));
  for (const dock of dockElements()) dock.classList.remove('arrival');
  if (i < 0) {
    msg(advice());
    return;
  }
  const r = E.move(l, s, i);
  if (!r) return;
  for (const a of r.g.a) board.children[a].classList.add('hot');
  for (const [from, to, c] of r.shifts)
    if ('XY'.includes(c)) board.children[to].classList.add('forecastCore');
  for (const dest of r.deliveries) dockAt(dest).classList.add('arrival');
  if (hold && !warning() && !guided())
    msg(
      (r.sent ? T.dock : T.group + ' ' + r.g.a.length) + ' / ' + T.charge + ' ' + s.e + ' / ' + r.next.e,
    );
}
function fx(node, frames, duration, delay = 0, easing = 'cubic-bezier(.2,.78,.24,1)') {
  if (motion()) {
    for (const frame of frames) {
      const parts = [];
      if (frame.translate) {
        parts.push('translate(' + frame.translate.split(' ').join(',') + ')');
        delete frame.translate;
      }
      if (frame.scale) {
        parts.push('scale(' + frame.scale + ')');
        delete frame.scale;
      }
      if (frame.rotate) {
        parts.push('rotate(' + frame.rotate + ')');
        delete frame.rotate;
      }
      if (parts.length) frame.transform = parts.join(' ');
    }
    const anim = node.animate(frames, {
      duration,
      delay,
      fill: 'both',
      easing,
    });
    anim.onfinish = () => anim.cancel();
  }
}

function dockElements() {
  return document.querySelectorAll('#gutter .port-slot');
}
function dockAt(dest) {
  return dockElements()[E.docks(l).indexOf(dest)];
}
function placeDocks() {
  $('gutter')
    .querySelectorAll('.extra')
    .forEach((el) => el.remove());
  E.docks(l).forEach((dest, i) => {
    const node = i ? $('dock').cloneNode(true) : $('dock');
    node.className = 'port-slot';
    if (i) {
      node.removeAttribute('id');
      node.classList.add('extra');
      $('gutter').append(node);
    }
    node.firstElementChild.innerHTML = l.colors ? I(l.colors[i] === 'Y' ? 'diamond' : 'bolt') : T.dock;
    node.dataset.match = l.colors?.[i] || '';
    node.setAttribute('aria-label', l.colors ? names[l.colors[i]] + ' ' + T.dock : T.dock);
    node.style.left = (((dest % l.rows.length) + 0.5) * 100) / l.rows.length + '%';
  });
}
