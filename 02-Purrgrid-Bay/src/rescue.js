const Rescue = (() => {
  const stars = (moves, par) => (moves <= par ? 3 : moves <= par + 2 ? 2 : 1);
  const proven = (answer) => !!answer && answer !== 'unknown' && answer.route?.length > 0;
  async function refill(level, state, used, engine, solver, options) {
    if (used || level.id.startsWith('S') || engine.status(state) !== 'flat') return null;
    const next = engine.refill(state);
    const answer = await solver.prepare(level, next, options);
    return proven(answer) ? next : null;
  }
  async function nudge(level, state, solver, options) {
    if (level.id[0] !== 'V' || Number(level.id.slice(1)) > 16) return null;
    const result = await solver.prepare(level, state, options);
    return proven(result) ? result.route[0] : null;
  }
  function canSkip(p, id) {
    return /^V\d+$/.test(id) && !p.medals[id] && !p.skips[id] && p.failures[id] >= 3;
  }
  function spend(p, cost) {
    if (!Number.isSafeInteger(p.coins) || p.coins < cost) return false;
    p.coins -= cost;
    return true;
  }
  function skip(p, id, paid = false) {
    if (!canSkip(p, id) || (!paid && !spend(p, 150))) return false;
    p.skips[id] = true;
    return true;
  }
  return { stars, refill, nudge, skip, canSkip, spend };
})();
if (typeof module !== 'undefined') module.exports = Rescue;
