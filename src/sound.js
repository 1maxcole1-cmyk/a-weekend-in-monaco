import { clamp, lerp } from './kit.js';

// Voices are small recordings, loaded the first time they're needed. Everything else (engines, sea, footsteps, music, the
// crowd at the race) is made on the spot
export class Sound {
  constructor() {
    this.clips = new Map();
    this.live = new Set();
    this.base = new URL('../audio/', import.meta.url).href;
  }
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
    this.white = c.createBuffer(1, n, c.sampleRate);
    const w = this.white.getChannelData(0);
    for (let i = 0; i < n; i++) w[i] = Math.random() * 2 - 1;
    const squash = c.createDynamicsCompressor();
    squash.threshold.value = -14;
    squash.ratio.value = 5;
    this.master = c.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(squash).connect(c.destination);
    this.out = c.createGain();
    this.out.gain.value = 0.7;
    this.out.connect(this.master);
    this.talk = c.createGain(); // speech sits on top of everything
    this.talk.gain.value = 1;
    this.talk.connect(this.master);
    // a bit of echo off the buildings
    const len = c.sampleRate * 1.6,
      ir = c.createBuffer(2, len, c.sampleRate);
    for (let q = 0; q < 2; q++) {
      const a = ir.getChannelData(q);
      for (let i = 0; i < len; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.echo = c.createConvolver();
    this.echo.buffer = ir;
    this.wet = c.createGain();
    this.wet.gain.value = 0.16;
    this.echo.connect(this.wet).connect(this.master);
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
    this.sea = loop(420, 0.4, 0.03, 0.13);
    this.lap = loop(900, 0.8, 0.02, 0.41);
    this.city = loop(140, 0.6, 0.06, 0.05);
    this.wind = loop(700, 0.5, 0, 0.3);
    this.gull = 4;
    this.pa = 40;
    this.rev = 14;
    this.murmur = this.bed('murmur');
    this.room = this.bed('restaurant');
    this.stand = this.bed('stadium');
  }
  // a recording that goes round and round, silent until it's wanted
  bed(id) {
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.connect(this.out);
    this.load(id).then((b) => {
      if (!b) return;
      const s = this.ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.connect(g);
      s.start(0, Math.random() * b.duration);
    });
    return g;
  }
  load(id) {
    if (!this.clips.has(id))
      this.clips.set(
        id,
        fetch(this.base + id + '.mp3')
          .then((r) => (r.ok ? r.arrayBuffer() : null))
          .then((b) => b && this.ctx.decodeAudioData(b))
          .catch(() => null),
      );
    return this.clips.get(id);
  }
  warm(...ids) {
    if (this.ctx) ids.forEach((i) => this.load(i));
  }
  // somebody says something. `at` puts it in the world, `tv` makes it sound like the broadcast, `radio` like a headset
  async voice(id, { at = null, gain = 1, tv = false, radio = false, tannoy = false, solo = false, rate = 1 } = {}) {
    const c = this.ctx;
    if (!c) return 0;
    const ticket = (this.ticket = (this.ticket || 0) + 1);
    const b = await this.load(id);
    if (!b || (solo && ticket !== this.ticket)) return 0;
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = gain;
    let tail = s;
    if (radio || tannoy) {
      const h = c.createBiquadFilter(),
        l = c.createBiquadFilter();
      h.type = 'highpass';
      h.frequency.value = radio ? 480 : 380;
      l.type = 'lowpass';
      l.frequency.value = radio ? 2700 : 2600;
      tail.connect(h).connect(l);
      tail = l;
    }
    if (tv) {
      const p = c.createBiquadFilter();
      p.type = 'peaking';
      p.frequency.value = 2600;
      p.gain.value = 5;
      tail.connect(p);
      tail = p;
    }
    tail.connect(g);
    if (at) {
      const p = c.createPanner();
      p.panningModel = 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = 2.4;
      p.rolloffFactor = 1.3;
      p.positionX.value = at.x;
      p.positionY.value = (at.y || 0) + 1.6;
      p.positionZ.value = at.z;
      g.connect(p).connect(this.talk);
      p.connect(this.echo);
    } else {
      g.connect(this.talk);
      if (tannoy) g.connect(this.echo);
    }
    const me = { s, g, solo, end: c.currentTime + b.duration / rate };
    this.live.add(me);
    s.onended = () => this.live.delete(me);
    s.start();
    return b.duration / rate;
  }
  hush() {
    for (const q of this.live)
      if (q.solo) {
        q.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
        q.s.stop(this.ctx.currentTime + 0.25);
        this.live.delete(q);
      }
  }
  speaking() {
    for (const q of this.live) if (q.solo) return true;
    return false;
  }
  listen(cam) {
    if (!this.ctx) return;
    const l = this.ctx.listener,
      p = cam.getPosition(),
      f = cam.forward;
    if (l.positionX) {
      l.positionX.value = p.x;
      l.positionY.value = p.y;
      l.positionZ.value = p.z;
      l.forwardX.value = f.x;
      l.forwardY.value = f.y;
      l.forwardZ.value = f.z;
    } else {
      l.setPosition(p.x, p.y, p.z);
      l.setOrientation(f.x, f.y, f.z, 0, 1, 0);
    }
  }

  // ---------- engines ----------
  // A few saw waves at the firing rate and its halves, pushed through a bit of distortion, plus the rush of the intake
  engine(kind = 'v8') {
    const c = this.ctx;
    if (!c) return null;
    const K = {
        v8: [4, 0.5, 900, 0.5],
        v12: [6, 0.5, 1500, 0.6],
        v12s: [6, 0.18, 420, 0.2],
        f1: [3, 0.7, 2600, 0.9],
        boat: [3, 0.4, 420, 0.5],
        ai: [3, 0.6, 2200, 0.8],
      }[kind] || [4, 0.5, 900, 0.5],
      out = c.createGain(),
      f = c.createBiquadFilter(),
      sh = c.createWaveShaper(),
      pre = c.createGain(),
      osc = [1, 0.5, 1.5, 2.01, 0.25].map((m, i) => {
        const o = c.createOscillator(),
          g = c.createGain();
        o.type = i === 4 ? 'triangle' : 'sawtooth';
        g.gain.value = [0.5, 0.42, 0.16, 0.2, 0.3][i];
        o.connect(g).connect(pre);
        o.start();
        return { o, m };
      }),
      curve = new Float32Array(513),
      nz = c.createBufferSource(),
      nf = c.createBiquadFilter(),
      ng = c.createGain();
    for (let i = 0; i < 513; i++) {
      const x = i / 256 - 1;
      curve[i] = Math.tanh(x * (1.4 + K[3] * 3));
    }
    sh.curve = curve;
    f.type = 'lowpass';
    f.Q.value = 1.2;
    nz.buffer = this.white;
    nz.loop = true;
    nf.type = 'bandpass';
    nf.Q.value = 0.8;
    ng.gain.value = 0;
    nz.connect(nf).connect(ng).connect(out);
    nz.start(0, Math.random() * 3);
    pre.connect(sh).connect(f).connect(out);
    out.gain.value = 0;
    let pan = null;
    if (kind === 'ai') {
      pan = c.createStereoPanner ? c.createStereoPanner() : null;
      pan ? out.connect(pan).connect(this.out) : out.connect(this.out);
    } else out.connect(this.out);
    out.connect(this.echo);
    return {
      // rpm in revolutions a minute, load 0..1
      set(rpm, load, vol = 1, side = 0) {
        const t = c.currentTime,
          hz = (rpm / 60) * K[0];
        for (const { o, m } of osc) o.frequency.setTargetAtTime(Math.max(18, hz * m), t, 0.025);
        f.frequency.setTargetAtTime(K[2] * (0.35 + load * 0.9) + hz * (0.8 + load), t, 0.04);
        nf.frequency.setTargetAtTime(700 + rpm * 0.22, t, 0.05);
        ng.gain.setTargetAtTime(vol * K[1] * 0.05 * (0.2 + load), t, 0.05);
        out.gain.setTargetAtTime(vol * K[1] * (0.1 + load * 0.15), t, 0.04);
        if (pan) pan.pan.setTargetAtTime(clamp(side, -1, 1), t, 0.05);
      },
      stop() {
        out.gain.setTargetAtTime(0, c.currentTime, 0.12);
        setTimeout(() => {
          osc.forEach(({ o }) => o.stop());
          nz.stop();
          out.disconnect();
        }, 700);
      },
    };
  }
  // tyres complaining
  skid(v) {
    const c = this.ctx;
    if (!c) return;
    if (!this.sk) {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      s.buffer = this.white;
      s.loop = true;
      f.type = 'bandpass';
      f.frequency.value = 1150;
      f.Q.value = 7;
      g.gain.value = 0;
      s.connect(f).connect(g).connect(this.out);
      s.start();
      this.sk = { f, g };
    }
    this.sk.g.gain.setTargetAtTime(clamp(v, 0, 1) * 0.3, c.currentTime, 0.05);
    this.sk.f.frequency.setTargetAtTime(950 + v * 420, c.currentTime, 0.05);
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
    if (typeof e !== 'string') return;
    if (e === 'step') this.burst(520 + Math.random() * 260, 1.1, 0.16, 0.09);
    else if (e === 'heel') this.burst(1500 + Math.random() * 300, 2, 0.12, 0.05);
    else if (e === 'land') this.burst(300, 0.9, 0.3, 0.16);
    else if (e.startsWith('splash') || e === 'sunk') {
      this.burst(1500, 0.4, 1, 0.9);
      this.burst(320, 0.6, 0.9, 0.5);
    } else if (e === 'stroke') this.burst(700, 0.6, 0.2, 0.42);
    else if (e === 'climb') this.burst(1100, 0.5, 0.35, 0.7);
    else if (e === 'order' || e === 'buy') {
      this.tone(1900, 1850, 0.08, 0.5);
      this.tone(2540, 2500, 0.06, 0.6, 0.09);
    } else if (e === 'sip') this.burst(2400, 2.4, 0.09, 0.35);
    else if (e === 'sit') this.burst(260, 1, 0.18, 0.14);
    else if (e === 'door' || e === 'enter-car' || e === 'exit') {
      this.burst(180, 1, 0.5, 0.14);
      setTimeout(() => this.burst(900, 1.4, 0.14, 0.06), 60);
    } else if (e === 'bell') [0, 0.13].forEach((d) => this.tone(2350, 2330, 0.09, 0.5, d));
    else if (e === 'shutter') {
      this.burst(3200, 1.5, 0.3, 0.05);
      setTimeout(() => this.burst(2400, 1.5, 0.24, 0.06), 80);
    } else if (e === 'hurt') {
      this.burst(140, 0.8, 1.1, 0.35, 'lowpass');
      this.burst(900, 0.7, 0.4, 0.2);
    } else if (e === 'done') [660, 880, 1320].forEach((f, i) => this.tone(f, f, 0.07, 0.6, i * 0.11));
  }
  crash(v) {
    const k = clamp(v / 16, 0.15, 1);
    this.burst(130, 0.7, 1.5 * k, 0.4, 'lowpass');
    this.burst(1700, 0.6, 0.8 * k, 0.28);
    this.burst(4200, 1, 0.45 * k, 0.5);
  }
  honk(d) {
    const g = 0.12 * Math.max(0, 1 - d / 30);
    this.tone(430, 428, g, 0.28, 0, 'square');
    this.tone(540, 537, g, 0.28, 0, 'square');
  }

  // what the place sounds like from where you are
  update(dt, w) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      set = (g, v, k = 0.5) => g.gain.setTargetAtTime(v, t, k),
      { sea = 0, traffic = 0, fair = 0, night = 0, crowd = 0, inside = null, race = 0, speed = 0, boat = 0 } = w;
    set(this.sea, inside ? 0 : 0.008 + sea * 0.03 + boat * 0.05);
    set(this.lap, inside ? 0 : sea * 0.022 + boat * 0.05);
    set(this.city, inside ? 0.012 : 0.04 + traffic * 0.42, 0.15);
    set(this.wind, clamp(speed / 60, 0, 1) ** 2 * 0.5, 0.2);
    set(this.murmur, race ? 0 : inside ? 0 : crowd * 0.75, 0.7);
    set(this.room, inside === 'salon' ? 0.85 : 0, 0.7);
    set(this.stand, race * 0.8, 0.5);
    if (inside) {
      if (inside === 'salon') this.piano(dt);
      return;
    }
    if (race) return;
    this.gull -= dt;
    if (this.gull < 0) {
      if (night < 0.5) {
        this.gull = 9 + Math.random() * 20;
        const f = 1300 + Math.random() * 500,
          n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) this.tone(f, f * 0.62, 0.012 * (0.3 + sea), 0.32, i * 0.36, 'sawtooth');
      } else {
        this.gull = 0.7 + Math.random() * 0.8;
        for (let i = 0; i < 3; i++) this.tone(4300, 4200, 0.004, 0.05, i * 0.07);
      }
    }
    // the public address, and a racing engine being warmed up somewhere in the pits
    this.pa -= dt;
    if (this.pa < 0) {
      this.pa = 75 + Math.random() * 60;
      this.voice('pa' + (1 + Math.floor(Math.random() * 4)), { tannoy: true, gain: 0.3 });
    }
    this.rev -= dt;
    if (this.rev < 0 && w.pits > 0.02) {
      this.rev = 16 + Math.random() * 30;
      const e = this.engine('f1'),
        v = w.pits * 0.5;
      let k = 0;
      const blips = [4500, 9800, 4200, 11500, 5000, 12600, 4000];
      const id = setInterval(() => {
        if (k >= blips.length) {
          clearInterval(id);
          e.stop();
          return;
        }
        e.set(blips[k], k % 2 ? 0.9 : 0.15, v);
        k++;
      }, 330);
    }
    this.beat = (this.beat || 0) - dt;
    if (this.beat < 0) {
      this.beat = Math.max(0, this.beat + 0.27);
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
  // the pianist at Le Grand Salon, making it up as he goes along
  piano(dt) {
    this.bar = (this.bar || 0) - dt;
    if (this.bar > 0) return;
    this.bar += 0.36;
    if (this.bar < 0) this.bar = 0.2;
    const ch = [
        [0, 4, 7, 11],
        [9, 12, 16, 19],
        [2, 5, 9, 12],
        [7, 11, 14, 17],
      ],
      n = (this.pn = ((this.pn || 0) + 1) % 32),
      C = ch[Math.floor(n / 8)],
      key = (s, g) => {
        const f = 261.6 * Math.pow(2, s / 12);
        this.tone(f, f, g, 1.5, 0, 'triangle');
        this.tone(f * 2, f * 2, g * 0.3, 0.8, 0, 'sine');
      };
    if (n % 8 === 0) key(C[0] - 24, 0.05);
    if (n % 4 === 2) C.slice(1).forEach((s) => key(s - 12, 0.018));
    if (Math.random() < 0.62) key(C[Math.floor(Math.random() * 4)] + (Math.random() < 0.4 ? 12 : 0) + (Math.random() < 0.15 ? 2 : 0), 0.035);
  }
}
void lerp;
