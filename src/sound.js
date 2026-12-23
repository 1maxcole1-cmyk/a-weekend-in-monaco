// Every sound is made on the spot, so there are no audio files to load
export class Sound {
  start() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const c = (this.ctx = new C()),
      n = c.sampleRate * 4;
    this.noise = c.createBuffer(1, n, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < n; i++) {
      b = b * 0.97 + (Math.random() * 2 - 1) * 0.03;
      d[i] = b * 6;
    }
    this.out = c.createGain();
    this.out.gain.value = 0.7;
    this.out.connect(c.destination);
    const loop = (freq, q, gain, wobble) => {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain(),
        o = c.createOscillator(),
        og = c.createGain();
      s.buffer = this.noise;
      s.loop = true;
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      g.gain.value = gain;
      o.frequency.value = wobble;
      og.gain.value = gain * 0.55;
      o.connect(og).connect(g.gain);
      s.connect(f).connect(g).connect(this.out);
      s.start(0, Math.random() * 3);
      o.start();
      return g;
    };
    this.sea = loop(420, 0.4, 0.05, 0.13);
    this.lap = loop(900, 0.8, 0.025, 0.41);
    this.city = loop(140, 0.6, 0.06, 0.05);
    this.gull = 4;
  }
  burst(freq, q, gain, time, type = 'bandpass') {
    const c = this.ctx;
    if (!c) return;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime;
    s.buffer = this.noise;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.4), t + time);
    f.Q.value = q;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + time);
    s.connect(f).connect(g).connect(this.out);
    s.start(t, Math.random() * 3);
    s.stop(t + time);
  }
  tone(freq, to, gain, time, delay = 0, type = 'sine') {
    const c = this.ctx;
    if (!c) return;
    const o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + time);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + time * 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, t + time);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + time + 0.05);
  }
  play(e) {
    if (e === 'step') this.burst(520 + Math.random() * 260, 1.1, 0.16, 0.09);
    else if (e === 'land') this.burst(300, 0.9, 0.3, 0.16);
    else if (e.startsWith('splash')) {
      this.burst(1500, 0.4, 1, 0.9);
      this.burst(320, 0.6, 0.9, 0.5);
    } else if (e === 'stroke') this.burst(700, 0.6, 0.2, 0.42);
    else if (e === 'climb') this.burst(1100, 0.5, 0.35, 0.7);
    else if (e === 'order') {
      this.tone(1900, 1850, 0.08, 0.5);
      this.tone(2540, 2500, 0.06, 0.6, 0.09);
    } else if (e === 'sip') this.burst(2400, 2.4, 0.09, 0.35);
    else if (e === 'sit') this.burst(260, 1, 0.18, 0.14);
    else if (e === 'done') [660, 880, 1320].forEach((f, i) => this.tone(f, f, 0.07, 0.6, i * 0.11));
  }
  honk(d) {
    const g = 0.12 * Math.max(0, 1 - d / 30);
    this.tone(430, 428, g, 0.28, 0, 'square');
    this.tone(540, 537, g, 0.28, 0, 'square');
  }

  // music from the carousel, traffic, gulls by day and crickets by night
  update(dt, nearSea, traffic = 0, fair = 0, night = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sea.gain.setTargetAtTime(0.02 + nearSea * 0.06, t, 0.5);
    this.lap.gain.setTargetAtTime(nearSea * 0.035, t, 0.5);
    this.city.gain.setTargetAtTime(0.05 + traffic * 0.42, t, 0.15);
    this.gull -= dt;
    if (this.gull < 0) {
      if (night < 0.5) {
        this.gull = 7 + Math.random() * 16;
        const f = 1300 + Math.random() * 500,
          n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) this.tone(f, f * 0.62, 0.012 * (0.4 + nearSea), 0.32, i * 0.36, 'sawtooth');
      } else {
        this.gull = 0.7 + Math.random() * 0.8;
        for (let i = 0; i < 3; i++) this.tone(4300, 4200, 0.004, 0.05, i * 0.07);
      }
    }
    this.beat = (this.beat || 0) - dt;
    if (this.beat < 0) {
      this.beat += 0.27;
      if (this.beat < 0) this.beat = 0;
      const M = [0, 4, 7, 12, 7, 4, 2, 5, 9, 14, 9, 5, 7, 11, 14, 19, 14, 11, 12, 7, 4, 0, -5, -1],
        i = (this.note = ((this.note || 0) + 1) % M.length);
      if (fair > 0.03) {
        const f = 523 * Math.pow(2, M[i] / 12);
        this.tone(f, f, 0.02 * fair * fair, 0.3, 0, 'triangle');
        this.tone(f * 2, f * 2, 0.007 * fair * fair, 0.22, 0, 'sine');
        if (i % 3 === 0) this.tone(f / 4, f / 4, 0.022 * fair * fair, 0.4, 0, 'triangle');
      }
    }
  }
}
