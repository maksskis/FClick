// Крошечные 8-битные звуки на WebAudio
(function () {
  const G = (window.G = window.G || {});
  let ac = null;

  function ctx() {
    if (G.Game && G.Game.s && G.Game.s.opts.muted) return null;
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function tone(freq, dur, opts) {
    const a = ctx();
    if (!a) return;
    opts = opts || {};
    const t0 = a.currentTime + (opts.delay || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = opts.type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t0 + dur);
    const v = opts.vol || 0.05;
    g.gain.setValueAtTime(v, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol) {
    const a = ctx();
    if (!a) return;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = a.createBufferSource(), g = a.createGain();
    s.buffer = buf; g.gain.value = vol || 0.05;
    s.connect(g); g.connect(a.destination);
    s.start();
  }

  G.Audio = {
    click() { tone(520 + Math.random() * 80, 0.05, { to: 300, vol: 0.035 }); },
    crit() { tone(880, 0.08, { to: 1320, vol: 0.05 }); tone(1320, 0.12, { delay: 0.06, vol: 0.04 }); },
    tick() { tone(700, 0.025, { vol: 0.02 }); },
    reveal() { [523, 659, 784, 1046].forEach((f, k) => tone(f, 0.16, { delay: k * 0.07, vol: 0.04, type: 'triangle' })); },
    build() { noise(0.12, 0.08); tone(140, 0.1, { to: 80, vol: 0.06 }); },
    coin() { tone(988, 0.06, { vol: 0.035 }); tone(1319, 0.12, { delay: 0.05, vol: 0.035 }); },
    error() { tone(140, 0.12, { vol: 0.04, type: 'sawtooth' }); },
    assign() { tone(392, 0.05, { vol: 0.03 }); tone(587, 0.07, { delay: 0.04, vol: 0.03 }); },
    unassign() { tone(587, 0.05, { vol: 0.03 }); tone(392, 0.07, { delay: 0.04, vol: 0.03 }); },
  };
})();
