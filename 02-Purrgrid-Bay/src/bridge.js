let forcedMute = false;
const hooks = {};
const platform = makePlatform({
  storage: () => localStorage,
  mute(value) {
    forcedMute = value;
    window.dispatchEvent(new Event('mixchange'));
  },
  lock(value) {
    panel.inert = value;
    $('station').inert = value;
    panel.setAttribute('aria-busy', String(value));
  },
});
await platform.init(typeof connect === 'function' ? connect : null);
function startPlay() {
  if (!document.hidden && !panel.open && E.status(s) === 'play') platform.gameplayStart();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    platform.gameplayStop();
    platform.flush();
  } else startPlay();
});
window.addEventListener('pagehide', platform.flush);
function transition(kind, go) {
  if (platform.locked) return;
  if (hooks.atBreak) return hooks.atBreak(kind, go);
  go();
}
function nextVoyage() {
  transition('next', () => begin(ix + 1));
}
