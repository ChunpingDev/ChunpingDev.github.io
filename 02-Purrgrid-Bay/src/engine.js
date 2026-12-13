/* Purrgrid Bay • docks sit on the south edge. */
const Tide = (() => {
  const cache = {};
  function topology(n) {
    if (cache[n]) return cache[n];
    const end = n * n,
      near = [],
      rays = {};
    for (let i = 0; i < end; i++)
      near.push(
        [i - n, i + n, i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1].filter((v) => v >= 0 && v < end),
      );
    for (const d of 'DLUR') {
      rays[d] = [];
      for (let i = 0; i < n; i++) {
        const path = [];
        for (let k = 0; k < n; k++)
          path.push(
            d === 'D'
              ? (n - 1 - k) * n + i
              : d === 'U'
                ? k * n + i
                : d === 'L'
                  ? i * n + k
                  : i * n + n - 1 - k,
          );
        rays[d].push(path);
      }
    }
    return (cache[n] = { near, rays });
  }
  const start = (l) => ({
    b: l.rows.join(''),
    e: l.energy,
    m: 0,
    k: 0,
    ...(l.buoy == null ? {} : { buoy: l.buoy, phase: 0, reverse: false }),
  });
  const dir = (l, s, offset = 0) =>
    l.tide[
      ((s.phase ?? s.m) + l.tide.length + (s.reverse ? -1 : 1) * (offset % l.tide.length)) % l.tide.length
    ];
  const count = (b) => (b.match(/[XY]/g) || []).length;
  const dock = (l) => l.rows.length * (l.rows.length - 1) + l.port;
  const docks = (l) => (l.ports || [l.port]).map((c) => l.rows.length * (l.rows.length - 1) + c);
  function groups(b) {
    const n = Math.sqrt(b.length),
      { near } = topology(n),
      seen = new Uint8Array(b.length),
      out = [];
    for (let i = 0; i < b.length; i++) {
      const color = b[i];
      if (seen[i] || !'ABCD'.includes(color)) continue;
      const a = [i];
      seen[i] = 1;
      let square = -1;
      for (let j = 0; j < a.length; j++) {
        const p = a[j];
        if (
          square < 0 &&
          p % n < n - 1 &&
          b[p + 1] === color &&
          b[p + n] === color &&
          b[p + n + 1] === color
        )
          square = p;
        for (const q of near[p])
          if (!seen[q] && b[q] === color) {
            a.push(q);
            seen[q] = 1;
          }
      }
      if (a.length > 1) out.push({ a, square, color });
    }
    return out;
  }
  function advance(l, s, g, track = false) {
    const b = s.b.split(''),
      shifts = [],
      d = dir(l, s);
    const flip = s.buoy != null && g.a.includes(s.buoy);
    let buoy = flip ? null : s.buoy;
    for (const i of g.a) {
      b[i] = '.';
      if (s.b.includes('*'))
        for (const q of topology(l.rows.length).near[i]) if (b[q] === '*') b[q] = '.';
    }
    for (const line of topology(l.rows.length).rays[d]) {
      let p = 0;
      for (let j = 0; j < line.length; j++) {
        const i = line[j];
        if (b[i] === '#' || b[i] === '*') {
          p = j + 1;
          continue;
        }
        if (b[i] === '.') continue;
        const t = line[p++];
        if (i !== t) {
          if (i === buoy) buoy = t;
          if (track) shifts.push([i, t, b[i]]);
          b[t] = b[i];
          b[i] = '.';
        }
      }
    }
    const deliveries = docks(l).filter((i, j) => b[i] === (l.colors?.[j] || 'X'));
    for (const i of deliveries) b[i] = '.';
    const sent = deliveries.length > 0;
    const bonus = Number(g.square >= 0),
      e = Math.min(12, s.e - 1 + 2 * bonus);
    const next = { b: b.join(''), e, k: s.k + bonus, m: s.m + 1 };
    if (l.buoy != null) {
      next.buoy = buoy;
      next.reverse = s.reverse || flip;
      next.phase = (s.phase + (next.reverse ? -1 : 1) + l.tide.length) % l.tide.length;
    }
    return { next, shifts, sent, deliveries, d, g };
  }
  const status = (s) => (!count(s.b) ? 'won' : !s.e ? 'flat' : groups(s.b).length ? 'play' : 'stuck');
  function move(l, s, index) {
    if (!s.e || !count(s.b)) return null;
    const g = groups(s.b).find((g) => g.a.includes(index));
    return g ? advance(l, s, g, true) : null;
  }
  function refill(state) {
    return { ...state, e: Math.min(12, state.e + 3) };
  }
  return { refill, start, groups, advance, move, dir, dock, docks, count, status };
})();
if (typeof module !== 'undefined') module.exports = Tide;
