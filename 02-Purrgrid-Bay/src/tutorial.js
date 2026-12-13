// Cache only the current tutorial state. Every allowed tap must have a proved suffix.
let lesson = null;
const guided = () => ix >= 0 && ix < 3 && !seenTips.skipGuide && !rec[l.id];
function teach() {
  lesson = null;
  if (!guided() || E.status(s) !== 'play') return;
  const v = version;
  const apply = (result) => {
    if (version !== v || !guided()) return;
    if (!result || result === 'unknown') {
      // Leave a way to exit the guide even if proof preparation was interrupted.
      return;
    }
    lesson = { state: s, focus: result.route[0], allowed: ix === 0 ? [result.route[0]] : result.good };
  };
  // These three boards are small. Only use the synchronous path on a cache hit.
  const cached = Pilot.solve(l, s, { limit: 0 });
  if (cached !== 'unknown') apply(cached);
  else
    Pilot.prepare(l, s, { cancel: () => v !== version }).then((result) => {
      apply(result);
      if (v === version && lesson) render();
    });
}
function allowed(group) {
  return !guided() || !!(group && lesson?.state === s && lesson.allowed.includes(group.a[0]));
}
function lessonTip() {
  if (s.m) return T.drop;
  return [T.start, T.look, T.loop][ix];
}
$('skipGuide').onclick = () => {
  if (!guided() || busy) return;
  seenTips.skipGuide = true;
  lesson = null;
  save();
  render();
};
