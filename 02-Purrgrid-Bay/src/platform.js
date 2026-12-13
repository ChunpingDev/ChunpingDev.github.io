function makePlatform({ storage, lock = () => {}, mute = () => {}, timeout = 90000, debounce = 350 }) {
  let sdk,
    playing = false,
    locked = false,
    muted = false,
    videoPlaying = false;
  let timer;
  const pending = new Map();
  function call(method) {
    try {
      sdk?.game?.[method]?.()?.catch?.(() => {});
    } catch {}
  }
  const loadingStart = () => call('loadingStart'),
    loadingStop = () => call('loadingStop');
  function settings(value) {
    muted = !!value?.muteAudio;
    mute(videoPlaying || muted);
  }
  async function init(loader) {
    if (!loader) return;
    let alarm;
    try {
      sdk = await Promise.race([
        loader(),
        new Promise((resolve) => {
          alarm = setTimeout(resolve, 2400);
        }),
      ]);
      if (!sdk) return;
      loadingStart();
      settings(sdk.game?.settings);
      sdk.game?.addSettingsChangeListener?.(settings);
      /* FULL */
      try {
        const blocker = sdk.ad?.hasAdblock?.();
        if (blocker !== undefined)
          Promise.resolve(blocker)
            .then((result) => {
              enabled = !result && typeof sdk.ad?.requestAd === 'function';
            })
            .catch(() => {
              enabled = false;
            });
      } catch {}
      /* END_FULL */
    } catch {
    } finally {
      clearTimeout(alarm);
    }
  }
  function gameplayStart() {
    if (playing || locked) return;
    playing = true;
    call('gameplayStart');
  }
  function gameplayStop() {
    if (!playing) return;
    playing = false;
    call('gameplayStop');
  }
  function flush() {
    clearTimeout(timer);
    for (const [key, value] of pending) {
      try {
        sdk.data.setItem(key, value);
        pending.delete(key);
      } catch {}
    }
  }
  function save(key, value) {
    // Keep the synchronous local mirror current even when a cloud write is pending.
    let local = false;
    try {
      storage().setItem(key, value);
      local = true;
    } catch {}
    try {
      if (sdk?.data) {
        pending.set(key, value);
        clearTimeout(timer);
        timer = setTimeout(flush, debounce);
        if (!local) {
          flush();
          if (pending.has(key)) throw Error('Write unavailable');
        }
        return;
      }
    } catch {}
    if (!local) throw Error('Storage unavailable');
  }
  function load(key) {
    let cloud, local;
    try {
      cloud = sdk?.data?.getItem(key);
    } catch {}
    try {
      local = storage().getItem(key);
    } catch {
      if (cloud == null && !sdk?.data) throw Error('Storage unavailable');
    }
    if (!cloud) return local ?? null;
    if (!local) return cloud;
    try {
      const a = JSON.parse(local),
        b = JSON.parse(cloud);
      return (a?.modified || 0) > (b?.modified || 0) ? local : cloud;
    } catch {
      return cloud;
    }
  }
  /* FULL */
  let enabled = false;
  function request(type) {
    if (locked || !enabled || playing) return Promise.resolve(false);
    locked = true;
    lock(true);
    flush();
    return new Promise((resolve) => {
      let settled = false;
      function finish(ok, error) {
        if (settled) return;
        settled = true;
        clearTimeout(watchdog);
        if (/adblock|adsDisabled/i.test(error?.code || String(error))) enabled = false;
        if (videoPlaying) mute(muted);
        videoPlaying = false;
        locked = false;
        lock(false);
        resolve(ok);
      }
      const watchdog = setTimeout(() => finish(false), timeout);
      try {
        const job = sdk.ad.requestAd(type, {
          adStarted() {
            if (!settled && !videoPlaying) {
              videoPlaying = true;
              mute(true);
            }
          },
          adFinished() {
            finish(true);
          },
          adError(error) {
            finish(false, error);
          },
        });
        job?.catch?.((error) => finish(false, error));
      } catch (error) {
        finish(false, error);
      }
    });
  }
  function showMidgame(action, context) {
    if (
      !context.cleared ||
      context.rewarded ||
      context.continueOffered ||
      !['next', 'failedRetry', 'continueSea'].includes(action)
    )
      return Promise.resolve(false);
    return request('midgame');
  }
  async function banner(id, width, height) {
    if (!enabled || locked || playing || !sdk?.banner) return false;
    try {
      await sdk.banner.requestBanner({ id, width, height });
      return true;
    } catch {
      return false;
    }
  }
  function clearBanner(id) {
    try {
      sdk?.banner?.clearBanner(id)?.catch?.(() => {});
    } catch {}
  }
  /* END_FULL */
  return {
    init,
    loadingStart,
    loadingStop,
    gameplayStart,
    gameplayStop,
    flush,
    save,
    load,
    get locked() {
      return locked;
    },
    get locale() {
      try {
        return sdk?.user?.systemInfo?.locale;
      } catch {
        return '';
      }
    },
    happytime: () => call('happytime'),
    /* FULL */
    get enabled() {
      return enabled;
    },
    showMidgame,
    showRewarded: () => request('rewarded'),
    banner,
    clearBanner,
    /* END_FULL */
  };
}
if (typeof module !== 'undefined') module.exports = makePlatform;
