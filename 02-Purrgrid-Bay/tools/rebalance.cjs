// Rebuild from the original candidate or a frozen copy supplied as argv[2].
const fs = require('node:fs'),
  E = require('../src/engine'),
  prove = require('./search.cjs');
const { sample, rule, introductions } = require('./funnel.cjs');
const source = JSON.parse(fs.readFileSync(process.argv[2] || 'data/levels.json', 'utf8'));
const output = [],
  seen = new Set(source.map((l) => l.rows.join('')));
let seed = 681205;
function rand(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((seed / 4294967296) * n);
}
function candidate(d, slot) {
  const cells = Array.from({ length: 25 }, () => 'ABCD'[rand(d === 0 ? 3 : 4)]);
  const port = 1 + rand(3),
    second = port === 1 ? 3 : 0;
  const multi = [3, 4, 5, 7, 8, 11, 12, 14].includes(d);
  const turns = ['DLDR', 'DRDL', 'DDRDL', 'DDLDR', 'DLD', 'DRD', 'DDDLR', 'DDDDR', 'DDDDL', 'DDDRDL'];
  const tide = d === 0 ? 'D' : turns[rand(turns.length)];
  const l = { port, tide, energy: Math.min(12, 6 + rand(4) + (d >= 3 ? 1 : 0)) };
  function place(c, col) {
    let k;
    do {
      k = col == null ? rand(20) : col + rand(4) * 5;
    } while (!'ABCD'.includes(cells[k]));
    cells[k] = c;
  }
  place('X', port);
  if (multi) {
    if (d >= 7) l.ports = [port, second];
    if ([8, 12].includes(d)) l.colors = ['X', 'Y'];
    place(l.colors ? 'Y' : 'X', l.ports ? second : port);
  }
  if ([2, 4, 5].includes(d)) place('#');
  if ([6, 10, 14].includes(d)) place('*');
  const groups = E.groups(cells.join(''));
  if (groups.length < 3 || seen.has(cells.join(''))) return;
  if ([9, 13, 14].includes(d)) {
    if (tide[1] === tide.at(-1)) return;
    l.buoy = groups[rand(groups.length)].a[0];
  }
  l.rows = cells.join('').match(/.{5}/g);
  return l;
}
function grade(level) {
  let p;
  try {
    p = prove(level, 20000);
  } catch (e) {
    if (e.message === 'limit') return;
    throw e;
  }
  if (!p || p.n < 2) return;
  if (level.rows.join('').includes('*') && p.trace.at(-1)[6].includes('*')) return;
  if (level.buoy != null) {
    let state = E.start(level);
    for (const i of p.route.slice(0, -1)) state = E.move(level, state, i).next;
    if (!state.reverse) return;
  }
  return { level, p, rate: sample(level) };
}
for (let d = 0; d < 15; d++) {
  const start = d * 8;
  const district = source.slice(start, start + 8);
  const floor = rule(start + 5).floor;
  const top = d === 0 ? 1 : introductions.includes(start + 1) ? 0.85 : Math.min(0.78, floor + 0.39);
  const curve =
    d === 0
      ? [0.99, 0.94, 0.88, 0.8, 0.66, 0.83, 0.625, 0.49]
      : [
          top,
          ...[0.68, 0.49, 0.29, 0.1, 0.46, 0.055].map((f) => floor + (top - floor) * f),
          floor * 0.79,
        ];
  const limits = curve.map((target, j) => {
    const higher = curve.filter((v) => v > target),
      lower = curve.filter((v) => v < target);
    return [
      Math.max(rule(start + j + 1).floor, lower.length ? (Math.max(...lower) + target) / 2 : 0),
      higher.length ? (Math.min(...higher) + target) / 2 : 1.001,
    ];
  });
  function fits(c, j) {
    const n = start + j + 1;
    return (
      c &&
      c.rate >= limits[j][0] &&
      c.rate < limits[j][1] &&
      c.level.energy >= c.p.n + rule(n).slack &&
      (n > 3 || c.p.greedy)
    );
  }
  // Test additional energy before trying the other slots in this mechanic block.
  const options = district.map((old) => {
    const choices = [];
    for (let energy = Math.max(old.energy, old.par + rule(start + 8).slack); energy <= 12; energy++) {
      const level = { ...old, energy };
      if (sample(level, 120) < floor * 0.45) continue;
      const c = grade(level);
      if (c) choices.push(c);
    }
    return choices;
  });
  const used = new Set();
  const chosen = options.map((pool, j) => {
    const c = pool.find((c) => fits(c, j));
    if (c) used.add(j);
    return c;
  });
  for (let j = 0; j < 8; j++)
    if (!chosen[j]) {
      for (const [index, pool] of options.entries()) {
        if (used.has(index)) continue;
        const c = pool.find((c) => fits(c, j));
        if (c) {
          chosen[j] = c;
          used.add(index);
          break;
        }
      }
    }
  // Harvest a seeded pool for the gaps. Cheap pilot samples avoid unnecessary proof work.
  for (let attempt = 0; chosen.some((c) => !c) && attempt < 80000; attempt++) {
    const l = candidate(d);
    if (!l) continue;
    const estimate = sample(l, 64);
    if (!chosen.some((c, j) => !c && estimate >= limits[j][0] - 0.09 && estimate <= limits[j][1] + 0.09))
      continue;
    const c = grade(l);
    if (!c) continue;
    const j = chosen.findIndex((entry, j) => !entry && fits(c, j));
    if (j < 0) continue;
    chosen[j] = c;
    seen.add(l.rows.join(''));
  }
  if (chosen.some((c) => !c)) throw Error('District ' + d + ' ' + chosen.map((c) => c?.rate));
  console.log('District', d + 1, 'retained', used.size, chosen.map((c) => c.rate).join(' '));
  chosen.forEach(({ level, p }, i) =>
    output.push({ ...level, id: district[i].id, par: p.n, route: p.route }),
  );
}
seed = 681205;
// Teach the first turn on the actual shortest path. Edge docks make the change legible.
for (let attempt = 0; attempt < 2000; attempt++) {
  const port = rand(2) ? 4 : 0,
    cells = Array.from({ length: 25 }, () => 'ABCD'[rand(3)]);
  cells[port + 5 * rand(3)] = 'X';
  const l = {
    id: 'V09',
    port,
    tide: port ? 'DRD' : 'DLD',
    energy: 8,
    rows: cells.join('').match(/.{5}/g),
  };
  if (E.groups(cells.join('')).length < 3 || seen.has(cells.join(''))) continue;
  const c = grade(l);
  if (c && c.rate >= 0.79 && c.rate < 0.98) {
    output[8] = { ...l, par: c.p.n, route: c.p.route };
    break;
  }
}
for (const old of source.slice(120)) {
  if (old.id.startsWith('S')) {
    output.push(old);
    continue;
  }
  const l = { ...old, energy: Math.max(old.energy, old.par + 2) };
  let p = prove(l);
  // A larger budget can open a shorter route, as happens on N14.
  if (l.energy !== Math.max(old.energy, p.n + 2)) {
    l.energy = Math.max(old.energy, p.n + 2);
    p = prove(l);
  }
  if (p.states > 20000) console.log('Large daily', l.id, p.states);
  output.push({ ...l, route: p.route, par: p.n });
}
const archived = source
  .slice(0, 120)
  .filter((l) => !output.some((o) => o.rows.join('') === l.rows.join('')));
fs.writeFileSync('data/archive.json', JSON.stringify(archived, null, 2) + '\n');
fs.writeFileSync('data/levels.json', JSON.stringify(output, null, 2) + '\n');
console.log('Archived', archived.length);
