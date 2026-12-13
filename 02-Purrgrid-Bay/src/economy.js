const Economy = (() => {
  const calendar = [20, 30, 40, 50, 60, 80, 150];
  const prices = {
    skin: [0, 150, 250, 350, 450, 650, 950],
    outfit: [0, 150, 200, 275, 350, 500, 700, 900, 1200],
    boat: [0, 250, 400, 700, 1000],
    sky: [0, 300, 500, 750, 1200],
  };
  function buy(p, key, index) {
    const cost = prices[key]?.[index];
    if (!Number.isInteger(cost)) return false;
    const item = key + index;
    if (index && !p.cosmetics.owned.includes(item)) {
      if (p.coins < cost) return false;
      p.coins -= cost;
      p.cosmetics.owned.push(item);
    }
    p.cosmetics[key] = index;
    return true;
  }
  function freeHint(p, id) {
    return /^V(0[1-9]|10)$/.test(id) && !p.freeHints[id];
  }
  function hint(p, id) {
    if (freeHint(p, id)) {
      p.freeHints[id] = true;
      return true;
    }
    if (!p.tokens) return false;
    p.tokens--;
    return true;
  }
  function buyToken(p) {
    if (p.coins < 80) return false;
    p.coins -= 80;
    p.tokens++;
    return true;
  }
  function slot(p, day) {
    return p.gift.day === day ? p.gift.index : p.gift.day === day - 1 ? (p.gift.index + 1) % 7 : 0;
  }
  function claim(p, day, extra = false) {
    const gift = p.gift;
    if (extra ? gift.day !== day || gift.extra === day : gift.day >= day) return 0;
    const index = slot(p, day);
    if (extra) gift.extra = day;
    else {
      gift.day = day;
      gift.index = index;
    }
    const amount = calendar[index];
    p.coins += amount;
    if ([2, 6].includes(index)) p.tokens++;
    return amount;
  }
  const pool = {
    clears: [5, 60],
    star: [6, 40],
    bigGroup: [1, 40],
    night: [1, 60],
    deliveries: [4, 50],
    moves: [12, 30],
  };
  function missions(p, day) {
    if (p.tasks.day === day) return p.tasks.list;
    let seed = (day ^ 0xb33f) >>> 0;
    const keys = Object.keys(pool);
    const list = [];
    for (let i = 0; i < 3; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const key = keys.splice((seed >>> 8) % keys.length, 1)[0];
      list.push({ key, count: 0, paid: false });
    }
    p.tasks = { day, list };
    return list;
  }
  function advance(p, day, changes) {
    let earned = 0;
    for (const task of missions(p, day)) {
      const [target, coins] = pool[task.key];
      if (task.paid) continue;
      task.count = Math.min(target, task.count + (changes[task.key] || 0));
      if (task.count === target) {
        task.paid = true;
        earned += coins;
        p.coins += coins;
        if (task.key === 'night' || task.key === 'clears') p.tokens++;
      }
    }
    return earned;
  }
  function creditSea(p, attempt, count) {
    const gain = Math.max(0, count - attempt.credited) * 5;
    attempt.credited = Math.max(count, attempt.credited);
    p.coins += gain;
    attempt.coinGain += gain;
    return gain;
  }
  return {
    calendar,
    prices,
    buy,
    freeHint,
    hint,
    buyToken,
    slot,
    claim,
    pool,
    missions,
    advance,
    creditSea,
  };
})();
if (typeof module !== 'undefined') module.exports = Economy;
