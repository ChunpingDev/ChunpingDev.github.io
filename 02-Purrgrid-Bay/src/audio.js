const audio = makeSound(pref);
for (const event of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) {
  document.addEventListener(event, (e) => { if (e.isTrusted) audio.unlock(); }, { capture: true, passive: true });
}
