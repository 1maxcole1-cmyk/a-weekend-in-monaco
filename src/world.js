import { clamp, lerp } from './kit.js';

// The real map of Monaco, baked from OpenStreetMap and elevation data (see tools/bake.py).
// Positions are metres: +x is east, +z is south, y = 0 is the sea.
export const KERB = 0.13;
const RANGE = 6; // distance fields know how far you are from an edge, up to 6 m

async function gunzip(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('missing ' + url);
  const buf = await r.arrayBuffer(),
    head = new Uint8Array(buf, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf; // the server already unpacked it
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export class World {
  static async load(base) {
    const [bin, json] = await Promise.all([gunzip(base + 'city.bin.gz'), fetch(base + 'city.json').then((r) => r.json())]);
    return new World(bin, json);
  }

  constructor(bin, json) {
    Object.assign(this, { x0: json.x0, z0: json.z0, n: json.n, map: json });
    const n = this.n,
      h = n / 2,
      f = json.fn;
    let o = 0;
    this.heights = new Uint16Array(bin, o, h * h);
    o += h * h * 2;
    this.farHeights = new Uint16Array(bin, o, f * f);
    o += f * f * 2;
    const field = () => {
      const a = new Uint8Array(bin, o, n * n);
      o += n * n;
      return a;
    };
    this.land = field();
    this.road = field();
    this.green = field();
    this.sand = field();
    this.pool = field();
    this.building = field();
    this.pier = field();
    this.solids = []; // round obstacles: tables, trees, boats
    this.poolLevel = 0;
  }

  // metres inside (+) or outside (-) of a shape
  sdf(a, x, z) {
    const n = this.n,
      u = clamp(x - this.x0 - 0.5, 0, n - 1.001),
      v = clamp(z - this.z0 - 0.5, 0, n - 1.001),
      i = u | 0,
      j = v | 0,
      s = u - i,
      t = v - j,
      k = j * n + i;
    return (((a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + n] * (1 - s) + a[k + n + 1] * s) * t) / 254 - 0.5) * 2 * RANGE;
  }

  // height of the road surface, before kerbs
  base(x, z) {
    const n = this.n / 2,
      u = clamp((x - this.x0) / 2 - 0.5, 0, n - 1.001),
      v = clamp((z - this.z0) / 2 - 0.5, 0, n - 1.001),
      i = u | 0,
      j = v | 0,
      s = u - i,
      t = v - j,
      k = j * n + i,
      a = this.heights;
    return ((a[k] * (1 - s) + a[k + 1] * s) * (1 - t) + (a[k + n] * (1 - s) + a[k + n + 1] * s) * t) / 100 - 20;
  }

  far(x, z) {
    const f = this.map.fn,
      c = this.map.fs,
      u = clamp((x + 3360) / c, 0, f - 1.001),
      v = clamp((z + 3360) / c, 0, f - 1.001),
      i = u | 0,
      j = v | 0,
      s = u - i,
      t = v - j,
      k = j * f + i,
      a = this.farHeights;
    return lerp(lerp(a[k], a[k + 1], s), lerp(a[k + f], a[k + f + 1], s), t) / 20 - 20;
  }

  inside(x, z, m = 0) {
    return x > this.x0 + m && z > this.z0 + m && x < this.x0 + this.n - m && z < this.z0 + this.n - m;
  }

  // what a foot would land on
  ground(x, z) {
    if (!this.inside(x, z, 2)) return this.far(x, z);
    return this.base(x, z) + (this.sdf(this.road, x, z) > 0 ? 0 : KERB);
  }

  isWater(x, z) {
    return this.sdf(this.land, x, z) < 0;
  }
  isPool(x, z) {
    return this.sdf(this.pool, x, z) > 0;
  }

  // push a circle out of walls and solid things. Returns [x, z]
  collide(x, z, r, y = 0) {
    for (let k = 0; k < 3; k++) {
      const d = this.sdf(this.building, x, z) + r;
      if (d <= 0) break;
      const e = 0.6,
        gx = this.sdf(this.building, x + e, z) - this.sdf(this.building, x - e, z),
        gz = this.sdf(this.building, x, z + e) - this.sdf(this.building, x, z - e),
        l = Math.hypot(gx, gz);
      if (l < 1e-4) break;
      x -= (gx / l) * d;
      z -= (gz / l) * d;
    }
    for (const s of this.solids) {
      if (y > s.top) continue;
      if (s.len) {
        // a boat: a rounded bar
        const sn = Math.sin(s.yaw),
          cs = Math.cos(s.yaw),
          dx = x - s.x,
          dz = z - s.z,
          a = clamp(dx * sn + dz * cs, -s.len, s.len),
          px = s.x + sn * a,
          pz = s.z + cs * a,
          d = Math.hypot(x - px, z - pz),
          m = r + s.r;
        if (d < m && d > 1e-4) {
          x = px + ((x - px) / d) * m;
          z = pz + ((z - pz) / d) * m;
        }
        continue;
      }
      const dx = x - s.x,
        dz = z - s.z,
        m = r + s.r,
        d2 = dx * dx + dz * dz;
      if (d2 < m * m && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        x = s.x + (dx / d) * m;
        z = s.z + (dz / d) * m;
      }
    }
    return [x, z];
  }
}
