// CrazyGames SDK v3 Bridge (Supports offline/basic, crazygames-basic --ads=off, and crazygames-full --ads=on)

export function createSdkBridge(envWindow = typeof window !== 'undefined' ? window : null, hooks = {}) {
  let initialized = false;
  let sdk = null;
  let muteAudio = false;
  let user = null;
  let adblock = false;
  let lastMidgameAt = 0;
  const MIDGAME_COOLDOWN_MS = 180000;

  function getRawSdk() {
    return envWindow && envWindow.CrazyGames && envWindow.CrazyGames.SDK ? envWindow.CrazyGames.SDK : null;
  }

  async function init() {
    const raw = getRawSdk();
    if (!raw) {
      initialized = true;
      return { ok: true, offline: true };
    }
    try {
      const initPromise = raw.init();
      const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('SDK init timeout')), 2500));
      await Promise.race([initPromise, timeout]);
      sdk = raw;
      initialized = true;

      if (sdk.game && sdk.game.settings) {
        muteAudio = !!sdk.game.settings.muteAudio;
        if (typeof sdk.game.addSettingsChangeListener === 'function') {
          sdk.game.addSettingsChangeListener((s) => {
            muteAudio = !!(s && s.muteAudio);
            if (hooks.onMuteChange) hooks.onMuteChange(muteAudio);
          });
        }
      }

      if (sdk.user) {
        try {
          user = await sdk.user.getUser();
          if (hooks.onUserChange) hooks.onUserChange(user);
        } catch {
          user = null;
        }
        if (typeof sdk.user.addAuthListener === 'function') {
          sdk.user.addAuthListener((u) => {
            user = u || null;
            if (hooks.onUserChange) hooks.onUserChange(user);
          });
        }
      }

      /* FULL */
      if (sdk.ad && typeof sdk.ad.hasAdblock === 'function') {
        try {
          adblock = !!(await sdk.ad.hasAdblock());
        } catch {
          adblock = false;
        }
      }
      /* /FULL */

      return { ok: true, offline: false };
    } catch {
      sdk = null;
      initialized = true;
      return { ok: false, offline: true };
    }
  }

  function gameplayStart() {
    /* FULL */
    clearAllBanners();
    /* /FULL */
    if (sdk && sdk.game && typeof sdk.game.gameplayStart === 'function') {
      try { sdk.game.gameplayStart(); } catch {}
    }
  }

  function gameplayStop() {
    if (sdk && sdk.game && typeof sdk.game.gameplayStop === 'function') {
      try { sdk.game.gameplayStop(); } catch {}
    }
  }

  function happytime() {
    if (sdk && sdk.game && typeof sdk.game.happytime === 'function') {
      try { sdk.game.happytime(); } catch {}
    }
  }

  function hasCloudData() {
    return !!(sdk && sdk.data && typeof sdk.data.getItem === 'function');
  }

  async function getData(key) {
    if (!hasCloudData()) return null;
    try {
      return await sdk.data.getItem(key);
    } catch {
      return null;
    }
  }

  async function setData(key, val) {
    if (!hasCloudData()) return;
    try {
      await sdk.data.setItem(key, val);
    } catch {}
  }

  async function showAuthPrompt() {
    if (sdk && sdk.user && typeof sdk.user.showAuthPrompt === 'function') {
      try {
        const u = await sdk.user.showAuthPrompt();
        user = u || user;
        if (hooks.onUserChange) hooks.onUserChange(user);
        return user;
      } catch {
        return null;
      }
    }
    return null;
  }

  function adsEnabled() {
    let enabled = false;
    /* FULL */
    enabled = !!(sdk && sdk.ad && !adblock);
    /* /FULL */
    return enabled;
  }

  /* FULL */
  async function requestMidgame() {
    if (!sdk || !sdk.ad || adblock) return { shown: false };
    const now = Date.now();
    if (now - lastMidgameAt < MIDGAME_COOLDOWN_MS) return { shown: false, reason: 'cooldown' };
    return new Promise((resolve) => {
      try {
        sdk.ad.requestAd('midgame', {
          adStarted: () => {
            if (hooks.onAdStarted) hooks.onAdStarted();
          },
          adFinished: () => {
            lastMidgameAt = Date.now();
            if (hooks.onAdFinished) hooks.onAdFinished();
            resolve({ shown: true });
          },
          adError: () => {
            if (hooks.onAdFinished) hooks.onAdFinished();
            resolve({ shown: false, reason: 'error' });
          },
        });
      } catch {
        if (hooks.onAdFinished) hooks.onAdFinished();
        resolve({ shown: false, reason: 'error' });
      }
    });
  }

  async function requestRewarded() {
    if (!sdk || !sdk.ad || adblock) {
      if (hooks.onAdUnavailable) hooks.onAdUnavailable();
      return { rewarded: false, reason: 'unavailable' };
    }
    return new Promise((resolve) => {
      try {
        sdk.ad.requestAd('rewarded', {
          adStarted: () => {
            if (hooks.onAdStarted) hooks.onAdStarted();
          },
          adFinished: () => {
            if (hooks.onAdFinished) hooks.onAdFinished();
            resolve({ rewarded: true });
          },
          adError: () => {
            if (hooks.onAdFinished) hooks.onAdFinished();
            if (hooks.onAdUnavailable) hooks.onAdUnavailable();
            resolve({ rewarded: false, reason: 'error' });
          },
        });
      } catch {
        if (hooks.onAdFinished) hooks.onAdFinished();
        if (hooks.onAdUnavailable) hooks.onAdUnavailable();
        resolve({ rewarded: false, reason: 'error' });
      }
    });
  }

  function requestBanner(containerId, width, height) {
    if (!sdk || !sdk.banner || adblock) return;
    try {
      sdk.banner.requestBanner({ id: containerId, width, height });
    } catch {}
  }

  function clearAllBanners() {
    if (sdk && sdk.banner && typeof sdk.banner.clearAllBanners === 'function') {
      try { sdk.banner.clearAllBanners(); } catch {}
    }
  }
  /* /FULL */

  return {
    init,
    isInitialized: () => initialized,
    isOffline: () => !sdk,
    isMuted: () => muteAudio,
    getUser: () => user,
    /* FULL */
    hasAdblock: () => adblock,
    /* /FULL */
    adsEnabled,
    gameplayStart,
    gameplayStop,
    happytime,
    hasCloudData,
    getData,
    setData,
    showAuthPrompt,
    /* FULL */
    requestMidgame,
    requestRewarded,
    requestBanner,
    clearAllBanners,
    /* /FULL */
  };
}
