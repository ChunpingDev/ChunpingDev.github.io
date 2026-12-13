// Procedural WebAudio Engine (Zero Node Leaks, Fixed Panner Buses, Lookahead Clock Groove, D-Major Pentatonic Climb)

const PENTATONIC_HZ = [
  293.66, 329.63, 369.99, 440.00, 493.88,
  587.33, 659.25, 739.99, 880.00, 987.77,
  1174.66,
];

export function createSoundEngine() {
  let ctx = null;
  let masterGain = null;
  let sfxGain = null;
  let musicGain = null;
  let compressor = null;
  let noiseBuffer = null;
  let panBuses = [];

  let sfxVol = 0.75;
  let musicVol = 0.55;
  let platformMuted = false;
  let adMuted = false;
  let hiddenMuted = false;

  let activeVoices = 0;
  const MAX_VOICES = 12;
  const lastPlayed = {};
  let schedulerTimer = null;
  let nextBeatTime = 0;
  let grooveStep = 0;
  let isFever = false;
  let isInFlight = false;

  function ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-6, ctx.currentTime);
      compressor.knee.setValueAtTime(12, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.15, ctx.currentTime);

      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain = ctx.createGain();

      sfxGain.connect(compressor);
      musicGain.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Fixed pool of 5 pre-connected StereoPanner buses (zero per-bounce leaks!)
      const panPositions = [-0.6, -0.3, 0, 0.3, 0.6];
      panBuses = panPositions.map((pos) => {
        if (ctx.createStereoPanner) {
          const p = ctx.createStereoPanner();
          p.pan.setValueAtTime(pos, ctx.currentTime);
          p.connect(sfxGain);
          return p;
        }
        return sfxGain;
      });

      const len = Math.floor(ctx.sampleRate * 0.15);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const ch = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

      applyGains();
      nextBeatTime = ctx.currentTime + 0.05;
      startScheduler();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function applyGains() {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const muted = platformMuted || adMuted || hiddenMuted;
    masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.85, now, 0.015);
    sfxGain.gain.setTargetAtTime(sfxVol, now, 0.015);
    musicGain.gain.setTargetAtTime(musicVol * 0.36, now, 0.03);
  }

  function canPlay(tag, minGapMs = 25) {
    if (!ctx || ctx.state !== 'running') return false;
    if (activeVoices >= MAX_VOICES) return false;
    const nowMs = performance.now();
    if (lastPlayed[tag] && nowMs - lastPlayed[tag] < minGapMs) return false;
    lastPlayed[tag] = nowMs;
    return true;
  }

  function getPanBus(arenaX) {
    if (!panBuses.length) return sfxGain;
    const norm = Math.max(0, Math.min(0.999, (arenaX - 20) / 560));
    return panBuses[Math.floor(norm * panBuses.length)];
  }

  function playNoiseTransient(freq, q, dur, vol, dest, atTime = null) {
    const t = atTime ?? ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(q, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    activeVoices++;
    src.start(t);
    src.stop(t + dur + 0.01);
    src.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
  }

  function playFilteredTone(type, f0, f1, cutoff, dur, vol, dest, atTime = null) {
    const t = atTime ?? ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(dest);
    activeVoices++;
    osc.start(t);
    osc.stop(t + dur + 0.01);
    osc.onended = () => {
      activeVoices = Math.max(0, activeVoices - 1);
      filter.disconnect();
      g.disconnect();
    };
  }

  function playLaunch() {
    if (!ensureContext() || !canPlay('launch', 45)) return;
    playNoiseTransient(1800, 3, 0.03, 0.25, sfxGain);
    playFilteredTone('triangle', 165, 62, 1200, 0.14, 0.35, sfxGain);
  }

  function playBounce(combo, arenaX = 300) {
    if (!ensureContext() || !canPlay('bounce', 25)) return;
    const idx = Math.min(PENTATONIC_HZ.length - 1, Math.floor(combo / 2));
    const jitter = 1 + (Math.random() - 0.5) * 0.05;
    const freq = PENTATONIC_HZ[idx] * jitter;
    const dest = getPanBus(arenaX);

    if (combo < 10) {
      // Warm marimba wood click
      playNoiseTransient(1400 * jitter, 3.2, 0.012, 0.16, dest);
      playFilteredTone('triangle', freq, freq * 0.94, 1600, 0.08, 0.2, dest);
    } else if (combo < 25) {
      // Resonant brass chime
      playNoiseTransient(2400 * jitter, 2.5, 0.014, 0.14, dest);
      playFilteredTone('triangle', freq, freq * 0.99, 2800, 0.11, 0.22, dest);
    } else {
      // Shimmering crystal bell + octave overtone
      playNoiseTransient(3600 * jitter, 2.0, 0.012, 0.12, dest);
      playFilteredTone('sine', freq, freq, 5200, 0.13, 0.2, dest);
      playFilteredTone('sine', freq * 2, freq * 2, 6000, 0.12, 0.09, dest);
    }
  }

  function playContraption(type, combo) {
    if (!ensureContext() || !canPlay(`con_${type}`, 35)) return;
    const base = PENTATONIC_HZ[Math.min(10, combo % 11)];
    if (type === 'prism') {
      playFilteredTone('sine', base * 1.5, base * 3, 5000, 0.16, 0.2, sfxGain);
    } else if (type === 'golden_bell') {
      playFilteredTone('sine', 1046.5, 1046.5, 5500, 0.28, 0.25, sfxGain);
      playFilteredTone('triangle', 1567.98, 1567.98, 4200, 0.22, 0.12, sfxGain);
    } else {
      playNoiseTransient(2800, 4, 0.02, 0.22, sfxGain);
      playFilteredTone('triangle', 320, 480, 2600, 0.1, 0.24, sfxGain);
    }
  }

  function playFlipper(isCrit, isDry = false) {
    if (!ensureContext() || !canPlay('flip', 40)) return;
    if (isDry) {
      playNoiseTransient(1400, 3, 0.025, 0.15, sfxGain);
      playFilteredTone('triangle', 190, 130, 1200, 0.06, 0.14, sfxGain);
      return;
    }
    playNoiseTransient(3200, 2, 0.03, 0.35, sfxGain);
    if (isCrit) {
      playFilteredTone('triangle', 260, 680, 3800, 0.16, 0.32, sfxGain);
      playFilteredTone('sine', 1174.66, 1174.66, 6000, 0.26, 0.24, sfxGain);
    } else {
      playFilteredTone('triangle', 220, 440, 2400, 0.12, 0.26, sfxGain);
    }
  }

  function playOvercharge(mult) {
    if (!ensureContext() || !canPlay('overcharge', 80)) return;
    const root = Math.min(880, 293.66 * (1 + Math.log2(mult) * 0.15));
    playFilteredTone('sawtooth', root * 0.5, root, 2200, 0.22, 0.14, sfxGain);
    playFilteredTone('triangle', root * 1.5, root * 1.5, 3600, 0.28, 0.2, sfxGain);
  }

  function playExplosion() {
    if (!ensureContext() || !canPlay('boom', 60)) return;
    playNoiseTransient(450, 0.8, 0.14, 0.45, sfxGain);
    playFilteredTone('sawtooth', 120, 38, 600, 0.26, 0.32, sfxGain);
  }

  function playFeverStart() {
    if (!ensureContext()) return;
    const t = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((hz, i) => {
      playFilteredTone('triangle', hz, hz, 4000, 0.22, 0.2, sfxGain, t + i * 0.055);
    });
  }

  function playUiClick() {
    if (!ensureContext() || !canPlay('ui', 30)) return;
    playNoiseTransient(2600, 3, 0.022, 0.18, sfxGain);
  }

  function playBossShatter() {
    if (!ensureContext()) return;
    playExplosion();
    const t = ctx.currentTime;
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((hz, i) => {
      playFilteredTone('triangle', hz, hz, 4500, 0.35, 0.22, sfxGain, t + 0.12 + i * 0.07);
    });
  }

  // WebAudio clock lookahead scheduler (50ms poll, 120ms lookahead)
  function startScheduler() {
    if (schedulerTimer || typeof setInterval === 'undefined') return;
    const bassNotes = [146.83, 146.83, 185.00, 220.00, 164.81, 146.83, 220.00, 246.94];
    const stepDur = 0.21;
    schedulerTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      if (ctx.currentTime - nextBeatTime > 0.5) {
        nextBeatTime = ctx.currentTime + 0.05;
      }
      if (musicVol <= 0.01 || platformMuted || adMuted || hiddenMuted) {
        nextBeatTime = ctx.currentTime + 0.05;
        return;
      }
      while (nextBeatTime < ctx.currentTime + 0.12) {
        const note = bassNotes[grooveStep % bassNotes.length];
        if (isFever) {
          playFilteredTone('sawtooth', note, note * 0.99, 750, 0.15, 0.22, musicGain, nextBeatTime);
          if (grooveStep % 2 === 1) {
            playNoiseTransient(5800, 3.5, 0.024, 0.08, musicGain, nextBeatTime);
          }
          if (grooveStep % 4 === 0) {
            playFilteredTone('triangle', note * 4, note * 4, 2400, 0.1, 0.1, musicGain, nextBeatTime);
          }
        } else if (isInFlight) {
          playFilteredTone('triangle', note, note * 0.99, 620, 0.14, 0.16, musicGain, nextBeatTime);
          if (grooveStep % 2 === 0) {
            playNoiseTransient(3200, 4, 0.015, 0.04, musicGain, nextBeatTime);
          }
        } else if (grooveStep % 2 === 0) {
          playFilteredTone('sine', note, note, 480, 0.12, 0.1, musicGain, nextBeatTime);
        }
        nextBeatTime += stepDur;
        grooveStep++;
      }
    }, 50);
  }

  return {
    unlock: ensureContext,
    setVolumes: (sfx, mus) => {
      sfxVol = sfx;
      musicVol = mus;
      applyGains();
    },
    setPlatformMuted: (m) => { platformMuted = !!m; applyGains(); },
    setAdMuted: (m) => { adMuted = !!m; applyGains(); },
    setHiddenMuted: (m) => { hiddenMuted = !!m; applyGains(); },
    setStateFlags: (inFlight, fever) => { isInFlight = !!inFlight; isFever = !!fever; },
    playLaunch,
    playBounce,
    playContraption,
    playFlipper,
    playOvercharge,
    playExplosion,
    playFeverStart,
    playUiClick,
    playBossShatter,
  };
}
