// The engine removes at least two tiles per edge, so the search is acyclic.
const Pilot = (function (engine) {
  const cap = 20000;
  let active, cache;
  function memo(level) {
    if (level !== active) {
      active = level;
      cache = new Map();
    }
    return cache;
  }

  function* search(level, state, options = {}) {
    const {
      limit = level.id?.startsWith('N') || level.id?.startsWith('O') ? 80000 : cap,
      stats = {},
      table = memo(level),
    } = options;
    stats.states = stats.edges = 0;
    function* visit(s) {
      if (!engine.count(s.b)) return { n: 0, route: [], ways: 1 };
      if (!s.e) return null;
      // Remaining energy separates each refill from the original state.
      const key = [s.b, s.e, s.phase ?? s.m % level.tide.length, s.buoy, s.reverse].join(':');
      if (table.has(key)) return table.get(key);
      if (stats.states >= limit) return 'unknown';
      stats.states++;
      yield;
      let best = null;
      const good = [];
      for (const group of engine.groups(s.b)) {
        stats.edges++;
        const child = yield* visit(engine.advance(level, s, group).next);
        if (child === 'unknown') return child;
        if (!child) continue;
        good.push(group.a[0]);
        if (!best || child.n + 1 < best.n) {
          best = { n: child.n + 1, route: [group.a[0], ...child.route], ways: child.ways };
        } else if (child.n + 1 === best.n) best.ways += child.ways;
      }
      if (best) best.good = good;
      table.set(key, best);
      return best;
    }
    return yield* visit(state);
  }

  // Synchronous for Node and cache hits. UI cold searches always use prepare.
  function solve(level, state, options) {
    const work = search(level, state, options);
    let step;
    do {
      step = work.next();
    } while (!step.done);
    return step.value;
  }
  function prepare(level, state, options) {
    const work = search(level, state, options);
    return new Promise((resolve) => {
      function slice() {
        if (options?.cancel?.()) return resolve('unknown');
        const until = performance.now() + 5;
        do {
          const step = work.next();
          if (step.done) return resolve(step.value);
        } while (performance.now() < until);
        setTimeout(slice, 0);
      }
      slice();
    });
  }
  function isWinnable(level, state) {
    const answer = solve(level, state);
    return answer === 'unknown' ? answer : !!answer;
  }
  function nextHint(level, state) {
    return solve(level, state)?.route?.[0] ?? null;
  }
  return { solve, prepare, isWinnable, nextHint };
})(typeof module === 'undefined' ? Tide : require('./engine.js'));
if (typeof module !== 'undefined') module.exports = Pilot;
