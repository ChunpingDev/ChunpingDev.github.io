const $ = (id) => document.getElementById(id),
  E = Tide,
  I = Paint.icon,
  panel = $('panel'),
  board = $('board');
const angle = { D: 0, L: 90, U: 180, R: 270 };
let lostAt = null,
  clue = null,
  asked = false;
let ix,
  l,
  s,
  history,
  attempt,
  shown,
  busy = false,
  runDate,
  modalType = '',
  hold = null,
  over = -1,
  version = 0;
const voyageCount = LEVELS.findIndex((z) => z.id[0] === 'S');
let seaBoard,
  seaScore = 0,
  seaSeed;
const endless = () => ix === -1;
const storm = () => l.id[0] === 'S',
  isNight = () => l.id[0] === 'N';
const mode = () => (endless() ? T.sea : storm() ? T.storm : isNight() ? T.night : T.voyage);
const today = () => Math.floor(Date.now() / 86400000);
const calendar = LEVELS.map((z, i) => i)
  .filter((i) => LEVELS[i].id[0] === 'N')
  .sort((a, b) => LEVELS[a].par - LEVELS[b].par);
function daily(d) {
  const slots = [2, 3, 5, 6, 0, 1, 4]; // Epoch began on a Thursday.
  const day = ((d % calendar.length) + calendar.length) % calendar.length;
  return calendar[slots[day % 7] * (calendar.length / 7) + Math.floor(day / 7)];
}
function campaign() {
  const n = LEVELS.slice(0, voyageCount).findIndex((z) => !rec[z.id] && !profile.skips[z.id]);
  return n < 0 ? voyageCount : n;
}
const store = {
  reset(i, day) {
    version++;
    ix = i;
    l = endless() ? seaBoard : LEVELS[i];
    s = E.start(l);
    runDate = day;
    history = [];
    attempt = {
      continued: false,
      failed: false,
      offer: null,
      startSea: seaScore,
      credited: 0,
      coinGain: 0,
    };
    shown = false;
    busy = false;
    hold = null;
  },
  commit(next) {
    busy = true;
    version++;
    history.push(s);
    shown = false;
    s = next;
  },
  restore(move) {
    s = history[move];
    attempt.offer = null;
    if (endless()) seaScore = attempt.startSea + E.count(l.rows.join('')) - E.count(s.b);
    history.length = move;
    version++;
    shown = false;
  },
  hint() {
    shown = true;
  },
};
