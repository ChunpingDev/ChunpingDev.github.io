// Standalone deterministic sampler, using the same solver and thresholds as play.
const Offshore = (() => {
  async function generate(seed, score, levels, engine, solver, retries = 10) {
    const band = Math.min(4, Math.floor(score / 3));
    const random = (n) => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 8) % n;
    for (let i = 0; i < retries; i++) {
      const b = Array.from({ length: 25 }, () => 'ABCD'[random(4)]),
        port = 1 + random(3);
      b[random(3) * 5 + port] = 'X';
      if (band > 2) b[15 + random(5)] = '*';
      const level = {
        id: 'O' + (score + 1),
        rows: b.join('').match(/.{5}/g),
        tide: band ? ['DLDR', 'DRDL', 'DDLR'][random(3)] : 'D',
        energy: 4 + band,
        port,
      };
      const proof = await solver.prepare(level, engine.start(level), { limit: 1500 });
      if (!proof || proof === 'unknown' || proof.n < 2 + band || proof.n > 10) continue;
      // Recompute shortest after changing the budget. Unchanged par is required.
      const playable = { ...level, par: proof.n, energy: Math.max(5, proof.n + 2) };
      const verified = await solver.prepare(playable, engine.start(playable));
      if (verified?.n === playable.par) return playable;
    }
    const pool = levels.filter((z) => z.id[0] === 'N' && z.par === 3 + band && z.energy === z.par + 2);
    const fallback = pool[random(pool.length)];
    return { ...fallback, id: 'O' + (score + 1), energy: Math.max(5, fallback.par + 2) };
  }
  return { generate };
})();
if (typeof module !== 'undefined') module.exports = Offshore;
