const debug = new URLSearchParams(location.search).get('debug') === '1' ? playtest() : null;
function playtest() {
  const dock = document.createElement('aside');
  dock.id = 'debug';
  dock.style.cssText =
    'position:fixed;top:3px;left:3px;max-width:96vw;z-index:200;color:white;background:#012c39;padding:6px;font:13px monospace;border-radius:8px';
  dock.innerHTML =
    '<details open><summary>Playtest</summary><output></output><br><select aria-label="Jump to level">' +
    LEVELS.map((z, i) => '<option value="' + i + '">' + z.id + '</option>').join('') +
    '</select> <button>CSV</button><pre></pre></details>';
  document.body.append(dock);
  const select = dock.querySelector('select'),
    status = dock.querySelector('output');
  select.onchange = () => {
    if (!busy && !platform.locked) begin(Number(select.value));
  };
  const log = ['time_ms,level,event,move,charge,value'];
  dock.querySelector('button').onclick = () => {
    const a = document.createElement('a');
    a.download = 'purrgrid-session.csv';
    a.href = URL.createObjectURL(new Blob([log.join('\r\n')], { type: 'text/csv' }));
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return async (event, value = '') => {
    log.push([Math.round(performance.now()), l.id, event, s.m, s.e, value].join(','));
    dock.querySelector('pre').textContent = log.slice(-4).join('\n');
    select.value = ix;
    if (!['move', 'level_start', 'rewind', 'undo'].includes(event)) return;
    if (storm()) {
      status.textContent = 'Storm · private';
      return;
    }
    const v = version,
      stats = {};
    const answer = await Pilot.prepare(l, s, { stats, table: new Map(), cancel: () => v !== version });
    if (version === v)
      status.textContent =
        (answer === 'unknown' ? answer : answer ? 'win in ' + answer.n : 'lost') +
        ' · ' +
        stats.states +
        ' states';
  };
}
