/* Harbor Lights • 16-bar score, scheduled on the audio clock. */
function makeSound(pref) {
  let ctx,
    master,
    music,
    fx,
    sea,
    echo,
    noise,
    beatAt,
    beat = 0,
    timer,
    mode = 'sail',
    open = false;
  let district = 0, lastClear = -Infinity, combo = 0, pitch = 1;
  // D, A, F sharp, D. Short ferry call with a long final answer.
  const call = [62,69,66,74];
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function init() {
    if (ctx || !window.AudioContext) return;
    ctx = new AudioContext();
    ctx.onstatechange = () => {
      if (ctx.state === 'interrupted' && !document.hidden) ctx.resume().catch(() => {});
      if (ctx.state === 'running') beatAt = ctx.currentTime + 0.055;
    };
    const bus = (target, gain) => {
      let g = ctx.createGain();
      g.gain.value = gain;
      g.connect(target);
      return g;
    };
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 5;
    // Smooth the highest harmonics, then gently saturate rare coincident peaks.
    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.value = 3900;
    warmth.Q.value = -3;
    const ceiling = ctx.createWaveShaper();
    ceiling.curve = Float32Array.from({ length: 2049 }, (_, i) =>
      .84 * Math.tanh((i - 1024) / (1024 * .84)));
    limiter.connect(warmth).connect(ceiling).connect(ctx.destination);
    master = bus(limiter, forcedMute ? 0 : 2.05);
    window.addEventListener('mixchange', () => {
      master.gain.value = forcedMute ? 0 : 2.05;
    });
    music = bus(master, 0);
    fx = bus(master, 0);
    const d = ctx.createDelay(1);
    d.delayTime.value = 0.345;
    echo = bus(d, 0.18);
    d.connect(music);
    d.connect(bus(d, 0.23));
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.55), ctx.sampleRate);
    let a = noise.getChannelData(0),
      seed = 521;
    for (let i = 0; i < a.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      a[i] = seed / 2147483648 - 1;
    }
    sea = bus(music, 0.012);
    const wind = ctx.createBufferSource(),
      low = ctx.createBiquadFilter();
    wind.buffer = noise;
    wind.loop = true;
    low.type = 'lowpass';
    low.frequency.value = 620;
    wind.connect(low).connect(sea);
    wind.start();
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.116;
    lfo.connect(bus(sea.gain, 0.008));
    lfo.start();
    beatAt = ctx.currentTime + 0.06;
    sync();
    timer = setInterval(schedule, 55);
    schedule();
  }
  function unlock() {
    if (document.hidden || ctx?.state === 'running') return;
    try {
      init();
      if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch {}
  }
  function fade(g, v, t = 0.06) {
    g.gain.setTargetAtTime(v, ctx.currentTime, t);
  }
  function sync() {
    if (!ctx) return;
    fade(music, pref.music * (open ? 0.41 : 0.76), 0.1);
    fade(fx, pref.fx, 0.016);
  }
  function voice(bus, h, t, d, v, wave = 'sine', attack = 0.007, end = 0, wet = false) {
    if (bus === fx) {
      h *= pitch;
      end *= pitch;
    }
    const g = ctx.createGain(),
      o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(h, t);
    if (end) o.frequency.exponentialRampToValueAtTime(end, t + d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + attack);
    g.gain.exponentialRampToValueAtTime(0.00008, t + d);
    o.connect(g).connect(bus);
    if (wet) g.connect(echo);
    o.start(t);
    o.stop(t + d + 0.025);
  }
  function air(bus, f, t, d, v) {
    const o = ctx.createBufferSource(),
      bp = ctx.createBiquadFilter(),
      g = ctx.createGain();
    o.buffer = noise;
    bp.type = 'bandpass';
    bp.frequency.value = bus === fx ? f * pitch : f;
    bp.Q.value = 0.72;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.007);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(bp).connect(g).connect(bus);
    o.start(t, t % Math.max(.01, noise.duration - d));
    o.stop(t + d);
  }
  function bell(bus, m, t, v, d = 1.2, wet = false) {
    voice(bus, hz(m), t, d, v, 'sine', 0.009, 0, wet);
    voice(bus, hz(m) * 2.006, t, 0.31, v * 0.21, 'sine', 0.003);
    voice(bus, hz(m) * 3.014, t, 0.14, v * 0.054, 'sine', 0.002);
  }
  const chords = [
    [38, 54, 57, 61, 64],
    [33, 52, 57, 59, 61],
    [35, 50, 54, 57, 61],
    [31, 50, 54, 57, 59],
    [38, 54, 57, 61, 64],
    [42, 52, 57, 61, 64],
    [31, 50, 54, 57, 59],
    [33, 52, 56, 59, 62],
    [35, 50, 54, 57, 61],
    [42, 52, 57, 61, 64],
    [31, 50, 54, 57, 59],
    [38, 54, 57, 61, 64],
    [40, 52, 55, 59, 62],
    [31, 50, 54, 57, 59],
    [33, 52, 57, 59, 62],
    [33, 52, 56, 59, 61],
  ];
  const lead = [
    [69, 0, 0, 73, 0, 76, 0, 0],
    [0, 0, 73, 0, 71, 0, 0, 0],
    [66, 0, 69, 0, 0, 73, 0, 0],
    [71, 0, 0, 0, 69, 0, 0, 0],
    [0, 66, 0, 69, 0, 0, 73, 0],
    [76, 0, 0, 0, 0, 73, 0, 0],
    [74, 0, 0, 71, 0, 0, 69, 0],
    [68, 0, 0, 0, 64, 0, 0, 0],
    [0, 0, 66, 0, 71, 0, 0, 73],
    [0, 0, 69, 0, 0, 64, 0, 0],
    [62, 0, 0, 66, 0, 69, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0],
    [67, 0, 0, 71, 0, 0, 74, 0],
    [0, 0, 71, 0, 69, 0, 0, 0],
    [64, 0, 69, 0, 0, 71, 0, 0],
    [73, 0, 0, 0, 0, 0, 0, 0],
  ];
  function schedule() {
    if (!ctx || document.hidden || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (beatAt < now - 0.1) beatAt = now + 0.035;
    while (beatAt < now + 0.19) {
      const step = beat % 8,
        bar = (beat >> 3) % 16,
        c = chords[bar],
        t = beatAt + (step % 2 ? 0.018 : 0);
      const tense = mode === 'storm' || mode === 'low';
      if (pref.music) {
        if (!step) {
          for (let k = 1; k < c.length; k++)
            voice(music, hz(c[k]), t + 0.018 * k, 3.55, 0.036, 'triangle', 0.32, 0, true);
          voice(music, hz(c[0]), t, 2.8, 0.116, 'sine', 0.034);
        }
        if (!open) {
          const note = lead[bar][step];
          if (mode === 'storm') {
            if (step % 2 === 0) voice(music, hz(c[0] + 12), t, 0.31, 0.074, 'triangle', 0.009);
            if (note) bell(music, note - 12, t, 0.063, 0.68, true);
          } else if (note) {
            const timbre = ['sine', 'triangle', 'sine'][district % 3];
            voice(
              music,
              hz(note),
              t,
              1 + (district % 4) * 0.18,
              0.052,
              timbre,
              0.008 + district * 0.002,
              0,
              true,
            );
            voice(music, hz(note) * (2 + (district % 3)), t, 0.39, 0.012, 'sine');
          }
          if (step === 3 || step === 6 || (tense && step % 2 === 0))
            bell(music, c[[2, 1, 4, 3, 2, 4, 1, 3][step]], t, 0.043, 0.65, true);
          if (tense && step % 4 === 0) voice(music, 102, t, 0.28, 0.097, 'sine', 0.012, 41);
          if (tense && step % 2 === 1) air(music, 4680, t, 0.105, 0.021);
        }
      }
      beat++;
      beatAt += 30 / 84;
    }
  }
  function hit(type, x = 0.5) {
    if (!ctx || !pref.fx || document.hidden) return;
    const t = ctx.currentTime + .003 + Math.random() * .008;
    pitch = .97 + Math.random() * .06;
    if (type === 'rise') {
      voice(fx, 360, t, 0.28, 0.082, 'triangle', 0.01, 630 + x * 175);
      return;
    }
    if (type === 'star') {
      bell(fx, [62, 66, 69][x], t, 0.062, 0.45);
      return;
    }
    if (type === 'dock') {
      voice(fx, 295, t, .15, .09, 'sine', .005, 82);
      air(fx, 650, t + .032, .22, .10);
    }
    if (type === 'heart') {
      for (const delay of [0, 0.19]) voice(fx, 115, t + delay, 0.19, 0.09, 'sine', 0.012, 45);
      return;
    }
    if (type === 'press') {
      air(fx, 1100, t, .082, .09);
      voice(fx, 380, t, .18, .12, 'triangle', 0.004, 220);
      return;
    }
    if (type === 'deny') {
      voice(fx, 183, t, 0.19, 0.11, 'triangle', 0.01, 119);
      return;
    }
    if (type === 'undo') {
      bell(fx, 69, t, 0.070, 0.32);
      bell(fx, 62, t + 0.09, 0.062, 0.36);
      return;
    }
    if (type === 'clear' || type === 'loop') {
      combo = t - lastClear < 1.6 ? Math.min(combo + 1, 4) : 0;
      lastClear = t;
      const note = 57 + Math.min(11, x - 2) + combo * 1.25;
      air(fx, 860, t, .11, .08);
      voice(fx, hz(note+6), t, .14, .103, 'sine', .006, hz(note-9));
      bell(fx, note, t + .021, .078, .36);
      if (type === 'loop') {
        bell(fx, note+4, t+.08, .048, .38);
        bell(fx, note+7, t+.15, .039, .41);
      }
      return;
    }
    if (type === 'swell') {
      air(fx, 760, t, .48, .22);
      return;
    }
    const score = type === 'lose' ? [66,62,59] : call;
    const tempo = {menu:.095, dock:.052, win:.122, lose:.12}[type];
    if (!tempo) return;
    if (pref.music) {
      const g = music.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(0.14 * pref.music, t, 0.035);
      g.setTargetAtTime(pref.music * (open ? 0.41 : 0.76), t + 0.6, 0.32);
    }
    const volume = {menu:.043,dock:.047,win:.051,lose:.049}[type];
    score.forEach((m,i) => {
      const at = t + (type === 'win' ? .24 : 0) + [0,1,1.85,3.4][i] * tempo;
      bell(fx, m, at, volume, i === score.length - 1 ? tempo * 8 : tempo * 4);
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ctx) ctx.suspend().catch(() => {});
    else if (ctx) {
      beatAt = ctx.currentTime + 0.055;
      ctx.resume().catch(() => {});
    }
  });
  return {
    unlock,
    sync,
    hit,
    district: (i) => {
      district = i;
      lastClear = -Infinity;
    },
    setMode: (m) => (mode = m),
    panel: (value) => {
      open = value;
      sync();
    },
  };
}
