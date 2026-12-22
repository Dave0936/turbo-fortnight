// An afternoon in Luxor, synthesised: wind, birds, then crickets, then the chord.
export function createAudio() {
  let ac, out, wind, windF, drone, shimmer, on = false, state = { day: 1, cor: 0 }, timer;
  const ramp = (p, v, t = .8) => { p.cancelScheduledValues(ac.currentTime); p.setTargetAtTime(v, ac.currentTime, t / 3); };

  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = 0;
    const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
    // a long, dark room made of decaying noise
    const len = ac.sampleRate * 5, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { lp += (Math.random() * 2 - 1 - lp) * .35; d[i] = lp * (1 - i / len) ** 2.6; } }
    const verb = ac.createConvolver(); verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = .55; verb.connect(wet).connect(out);
    build.verb = verb;
    // wind
    const nb = ac.createBuffer(1, ac.sampleRate * 6, ac.sampleRate), nd = nb.getChannelData(0); let b = 0;
    for (let i = 0; i < nd.length; i++) { b = b * .985 + (Math.random() * 2 - 1) * .12; nd[i] = b; }
    for (let i = 0; i < 4000; i++) { const t = i / 4000; nd[i] = nd[i] * t + nd[nd.length - 4000 + i] * (1 - t); }
    const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; ns.loopEnd = 6 - 4000 / ac.sampleRate;
    windF = ac.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 420; windF.Q.value = .6;
    wind = ac.createGain(); wind.gain.value = .3; ns.connect(windF).connect(wind).connect(out); ns.start();
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = .09; lg.gain.value = 170; lfo.connect(lg).connect(windF.frequency); lfo.start();
    // the chord: D, A, D, F sharp, A, E over slow beating pairs
    drone = ac.createGain(); drone.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; drone.connect(lp); lp.connect(out); lp.connect(verb);
    [[36.71, .5], [73.42, .55], [110, .34], [146.83, .28], [185, .15], [220, .12], [329.63, .07]].forEach(([f, a], i) => {
      for (const det of [-1, 1]) {
        const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lgg = ac.createGain();
        o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = det * (3 + i); g.gain.value = a * .16;
        l.frequency.value = .03 + .017 * i + (det > 0 ? .011 : 0); lgg.gain.value = a * .08; l.connect(lgg).connect(g.gain); o.connect(g).connect(drone); o.start(); l.start();
      }
    });
    shimmer = ac.createGain(); shimmer.gain.value = 0; shimmer.connect(verb);
    [587.33, 880, 1318.5, 1760].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f; g.gain.value = .012; l.frequency.value = .05 + i * .023; a.gain.value = .012; l.connect(a).connect(g.gain); o.connect(g).connect(shimmer); o.start(); l.start(); });
  }

  function chirp(t0, f, d, vol, pan, n = 1, bend = .35) {
    const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(out); p.connect(build.verb);
    for (let i = 0; i < n; i++) {
      const o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * d * 1.5;
      o.frequency.setValueAtTime(f * (1 + bend * Math.random()), t); o.frequency.exponentialRampToValueAtTime(f * (1 - bend * .4), t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + d * .2); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g).connect(p); o.start(t); o.stop(t + d + .05);
    }
  }
  function tick() {
    if (!on) return;
    const t = ac.currentTime + .05, { day, cor } = state, r = Math.random;
    if (r() < .34 * Math.max(0, day - .3)) chirp(t + r() * .3, 2300 + r() * 2400, .05 + r() * .07, .022, r() * 1.6 - .8, 2 + Math.floor(r() * 5));
    const dusk = Math.max(0, Math.min(1, (.62 - day) / .3));      // crickets take over as it dims
    if (r() < .85 * dusk) chirp(t + r() * .12, 4150 + (r() < .5 ? 260 : 0), .024, .010 * (1 - .4 * cor), r() < .5 ? -.7 : .65, 3, .01);
  }
  return {
    get on() { return on; },
    async toggle(v = !on) {
      if (v && !ac) build();
      if (!ac) return false;
      on = v; await ac.resume(); ramp(out.gain, on ? .9 : 0, on ? 1.5 : .5);
      clearInterval(timer); if (on) timer = setInterval(tick, 260);
      return on;
    },
    update(s) {
      state = s; if (!ac || !on) return;
      const dim = 1 - Math.min(1, s.day);
      ramp(wind.gain, .34 - .22 * s.cor + .10 * dim); ramp(drone.gain, .02 * dim + .9 * s.cor ** 1.5, 2.2); ramp(shimmer.gain, .9 * s.cor * (.4 + .6 * s.wide), 3);
    },
  };
}
