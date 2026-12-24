import { clamp, lerp } from './kit.js';

// The race circuit: one closed line through the streets, with heights. Distances along it are in metres from the start line
export class Lap {
  constructor(map) {
    // turn the list so that it begins at the start line, on the boulevard
    const n = (this.n = map.lap.length);
    let k0 = 0;
    map.lap.forEach((p, i) => {
      if (Math.hypot(p[0] + 220, p[1] + 3) < Math.hypot(map.lap[k0][0] + 220, map.lap[k0][1] + 3)) k0 = i;
    });
    const L = (this.pts = map.lap.map((_, i) => map.lap[(i + k0) % n]));
    this.half = 5.2; // half the width of the road
    this.s = [0];
    for (let i = 1; i <= n; i++) this.s.push(this.s[i - 1] + Math.hypot(L[i % n][0] - L[i - 1][0], L[i % n][1] - L[i - 1][1]));
    this.len = this.s[n];
    this.tunnel = map.tunnel.map((i) => this.s[(i - k0 + n) % n]);
    this.tan = L.map((_, i) => {
      const a = L[(i - 1 + n) % n],
        b = L[(i + 1) % n],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    });
    // how sharply it bends: + is right
    const raw = L.map((_, i) => {
      const a = this.tan[(i - 1 + n) % n],
        b = this.tan[(i + 1) % n];
      return (a[0] * b[1] - a[1] * b[0]) / 6;
    });
    this.bend = raw.map((_, i) => (raw[(i - 1 + n) % n] + raw[i] * 2 + raw[(i + 1) % n]) / 4);
    this.grid = new Map();
    L.forEach((p, i) => {
      const k = Math.floor(p[0] / 16) * 4096 + Math.floor(p[1] / 16);
      if (!this.grid.has(k)) this.grid.set(k, []);
      this.grid.get(k).push(i);
    });
  }

  at(s) {
    const n = this.n;
    s = ((s % this.len) + this.len) % this.len;
    let i = Math.min(n - 1, Math.floor((s / this.len) * n));
    while (this.s[i] > s) i--;
    while (this.s[i + 1] < s) i++;
    const t = (s - this.s[i]) / (this.s[i + 1] - this.s[i]),
      j = (i + 1) % n,
      a = this.pts[i],
      b = this.pts[j],
      u = this.tan[i],
      v = this.tan[j];
    let tx = lerp(u[0], v[0], t),
      tz = lerp(u[1], v[1], t);
    const l = Math.hypot(tx, tz);
    tx /= l;
    tz /= l;
    // rx, rz points to the right of the direction of travel
    return {
      x: lerp(a[0], b[0], t),
      z: lerp(a[1], b[1], t),
      y: lerp(a[2], b[2], t),
      tx,
      tz,
      rx: -tz,
      rz: tx,
      bend: lerp(this.bend[i], this.bend[j], t),
      i,
      s,
    };
  }
  point(s, off, up = 0) {
    const p = this.at(s);
    return [p.x + p.rx * off, p.y + up, p.z + p.rz * off];
  }

  // where on the lap is this? Returns null if it is nowhere near
  find(x, z, reach = 1, hintY = null) {
    let best = -1,
      bd = 1e9;
    const cx = Math.floor(x / 16),
      cz = Math.floor(z / 16);
    for (let a = -reach; a <= reach; a++)
      for (let b = -reach; b <= reach; b++) {
        const g = this.grid.get((cx + a) * 4096 + cz + b);
        if (!g) continue;
        for (const i of g) {
          const p = this.pts[i],
            d = (p[0] - x) ** 2 + (p[1] - z) ** 2 + (hintY == null ? 0 : (p[2] - hintY) ** 2 * 6);
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
      }
    if (best < 0) return null;
    const p = this.pts[best],
      t = this.tan[best],
      dx = x - p[0],
      dz = z - p[1],
      f = clamp(dx * t[0] + dz * t[1], -2, 2);
    return {
      s: (this.s[best] + f + this.len) % this.len,
      off: -dx * t[1] + dz * t[0],
      i: best,
      d: Math.sqrt((dx - t[0] * f) ** 2 + (dz - t[1] * f) ** 2),
    };
  }
  inTunnel(s) {
    return s > this.tunnel[0] && s < this.tunnel[1];
  }
}
