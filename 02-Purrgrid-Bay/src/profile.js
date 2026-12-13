const storage = { getItem: platform.load, setItem: platform.save };
let { profile, memory } = Records.load(
  storage,
  LEVELS,
  matchMedia('(prefers-reduced-motion: reduce)').matches,
);
let { medals: rec, settings: pref, night, stats, cosmetics, seenTips } = profile;
function save() {
  profile.modified = Date.now();
  if (!memory)
    try {
      storage.setItem(Records.key, JSON.stringify(profile));
    } catch {
      memory = true;
    }
  $('temporary').hidden = !memory;
  updateBadge();
}
function restoreCats() {
  const total = Object.values(rec).reduce((a, b) => a + b, 0);
  profile.cats = cats
    .map((_, i) => i)
    .filter((i) =>
      i < buildings.length ? restoration(i) === 4 : total >= milestones[i - buildings.length],
    );
}
let reward = '',
  restored = -1;
function award(stars) {
  stats.clears++;
  attempt.coinGain = isNight() ? (night.day < runDate ? 50 : 0) : payout(stars, s.e, !rec[l.id]);
  if (!isNight()) profile.coins += attempt.coinGain;
  stats.wins++;
  if (isNight()) {
    Records.dailyClear(profile, runDate, s.m);
  } else {
    stats.rated++;
    stats.three += Number(stars === 3);
    if (storm()) stats.storm[l.id] = Math.min(stats.storm[l.id] || Infinity, s.m);
    const before = rec[l.id] || 0;
    const old = profile.cats;
    profile.stars += Math.max(0, stars - before);
    rec[l.id] = Math.max(stars, before);
    delete profile.skips[l.id];
    delete profile.failures[l.id];
    restoreCats();
    if (!storm() && !before && restoration(ix >> 3) === 4) restored = ix >> 3;
    reward = profile.cats
      .filter((i) => !old.includes(i))
      .map((i) => I('heart') + ' ' + cats[i][0])
      .join(' · ');
  }
}
function streak() {
  return profile.streak.lastDay >= today() - 1 ? profile.streak.count : 0;
}

function resetProfile() {
  const fresh = Records.migrate(null, LEVELS, pref.reduce);

  fresh.settings = pref;
  profile = fresh;
  ({ medals: rec, settings: pref, night, stats, cosmetics, seenTips } = fresh);
  save();
  restoreCats();
  dress();
  lightWindows();
  begin(0);
}
