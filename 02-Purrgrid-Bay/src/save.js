const Records = (() => {
  const key = 'pgb.v4';
  const economy = typeof module === 'undefined' ? Economy : require('./economy');
  const natural = (v, d = 0) => (Number.isSafeInteger(v) && v >= 0 ? v : d);
  function migrate(old, levels, reduced = false) {
    const profile = {
      version: 4,
      tokens: 3,
      freeHints: {},
      gift: { day: -2, index: 0, extra: -2 },
      tasks: { day: -1, list: [] },
      hintAdUntil: 0,
      medals: {},
      night: { day: -1, best: 0 },
      stats: { moves: 0, deliveries: 0, clears: 0, wins: 0, three: 0, rated: 0, storm: {}, sea: 0 },
      cats: [],
      cosmetics: { owned: [], skin: 0, outfit: 0, boat: 0, sky: 0 },
      stars: 0,
      coins: 0,
      skips: {},
      failures: {},
      freeContinue: true,
      streak: { lastDay: -1, count: 0 },
      seenTips: {},
      settings: {
        music: 0.42,
        fx: 0.68,
        reduce: reduced,
        warn: true,
        stormWarn: false,
        haptics: false,
        colorblind: false,
        language: '',
      },
    };
    if (!old) return profile;
    if (![1, 2, 3, 4].includes(old.version)) throw Error('Unrecognized profile');
    profile.freeContinue = old.freeContinue !== false;
    if (old.version === 4) {
      profile.coins = natural(old.coins);
      profile.tokens = natural(old.tokens, 3);
      profile.hintAdUntil = natural(old.hintAdUntil);
      profile.gift = {
        day: natural(old.gift?.day, -2),
        index: Math.min(6, natural(old.gift?.index)),
        extra: natural(old.gift?.extra, -2),
      };
      if (natural(old.tasks?.day, -1) >= 0 && Array.isArray(old.tasks.list)) {
        for (const task of economy.missions(profile, old.tasks.day)) {
          const source = old.tasks.list.find((v) => v?.key === task.key);
          task.count = Math.min(economy.pool[task.key][0], natural(source?.count));
          task.paid = source?.paid === true;
        }
      }
    }
    for (const l of levels) {
      if (l.id.startsWith('V')) {
        if (old.freeHints?.[l.id] === true) profile.freeHints[l.id] = true;
        if (old.skips?.[l.id] === true) profile.skips[l.id] = true;
        if (natural(old.failures?.[l.id])) profile.failures[l.id] = natural(old.failures[l.id]);
      }
      const n = old.medals?.[l.id];
      if ([1, 2, 3].includes(n) && !l.id.startsWith('N')) profile.medals[l.id] = n;
      if (l.id.startsWith('S') && natural(old.stats?.storm?.[l.id]))
        profile.stats.storm[l.id] = old.stats.storm[l.id];
    }
    const prefs = old.settings || old.pref || {};
    for (const [k, v] of Object.entries(profile.settings)) {
      if (typeof prefs[k] === typeof v)
        profile.settings[k] = typeof v === 'number' ? Math.min(1, Math.max(0, prefs[k])) : prefs[k];
    }
    for (const k of ['holdSeen', 'hintSeen', 'skipGuide']) profile.seenTips[k] = !!(old.seenTips?.[k] ?? prefs[k]);
    if (natural(old.night?.best) && natural(old.night.day, -1) >= 0)
      profile.night = { day: old.night.day, best: old.night.best };
    profile.streak = {
      lastDay: natural(old.streak?.lastDay, profile.night.day),
      count: natural(old.streak?.count, Number(profile.night.best > 0)),
    };
    for (const k of Object.keys(profile.stats))
      if (k !== 'storm') profile.stats[k] = natural(old.stats?.[k]);
    const medals = Object.values(profile.medals);
    if (old.version < 3) {
      profile.stats.clears = profile.stats.rated = medals.length;
      profile.stats.three = medals.filter((n) => n === 3).length;
    }
    profile.stars = medals.reduce((a, b) => a + b, 0);
    if (old.version < 4) profile.coins = 25 * natural(old.stars, profile.stars);
    if (Array.isArray(old.cosmetics?.owned))
      profile.cosmetics.owned = old.cosmetics.owned.filter((k) =>
        /^(skin[1-6]|outfit[1-8]|boat[1-4]|sky[1-4])$/.test(k),
      );
    for (const k of ['skin', 'outfit', 'boat', 'sky']) {
      const id = natural(old.cosmetics?.[k]);
      if (profile.cosmetics.owned.includes(k + id)) profile.cosmetics[k] = id;
    }
    return profile;
  }
  function load(storage, levels, reduce) {
    let profile;
    try {
      const raw = storage.getItem(key) ?? storage.getItem('pgb.v3') ?? storage.getItem('pgb.v2');
      profile = migrate(JSON.parse(raw), levels, reduce);
      storage.setItem(key, JSON.stringify(profile));
      return { profile, memory: false };
    } catch {
      return { profile: profile || migrate(null, levels, reduce), memory: true };
    }
  }
  function dailyClear(profile, day, moves) {
    const { night, streak } = profile;
    if (night.day > day) return false;
    if (night.day === day) {
      night.best = Math.min(moves, night.best);
      return false;
    }
    night.day = day;
    night.best = moves;
    streak.count = streak.lastDay === day - 1 ? streak.count + 1 : 1;
    streak.lastDay = day;
    profile.coins += 50;
    return true;
  }
  return { load, migrate, key, dailyClear };
})();
if (typeof module !== 'undefined') module.exports = Records;
