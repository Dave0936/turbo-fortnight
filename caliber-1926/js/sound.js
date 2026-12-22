/** The tick, synthesised: a filtered noise burst for lock and a fainter one just before it for unlock. Off until asked for. */
export class Tick {
  toggle() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return false;
      this.ctx = new Ctx(); const n = Math.floor(this.ctx.sampleRate * 0.03); this.buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = this.buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.09));
    }
    this.on = !this.on; if (this.on) this.ctx.resume(); return this.on;
  }
  hit(delay, gain, hz) {
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.buf; b.type = 'bandpass'; b.frequency.value = hz; b.Q.value = 5; g.gain.value = gain;
    s.connect(b).connect(g).connect(c.destination); s.start(c.currentTime + delay);
  }
  /** One beat. The gap between unlock and lock stretches with slow motion. */
  beat(odd, speed) { if (this.on) { this.hit(0, 0.12, odd ? 4300 : 5000); this.hit(0.008 / Math.max(speed, 0.1), 0.3, odd ? 3300 : 3900); } }
  /** One tooth of the ratchet passing the click. */
  click() { if (this.on) this.hit(0, 0.18, 2100); }
}
