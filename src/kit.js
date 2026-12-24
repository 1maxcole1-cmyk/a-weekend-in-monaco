import * as pc from '../vendor/playcanvas.min.mjs';

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Mesh builder: collects quads, boxes and tubes, then turns them into one mesh
export class MB {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.uv = [];
    this.i = [];
  }
  get count() {
    return this.p.length / 3;
  }
  _v(x, y, z, nx, ny, nz, col, u, v) {
    this.p.push(x, y + (this.yAdd || 0), z);
    this.n.push(nx, ny, nz);
    this.c.push(col[0], col[1], col[2], col[3] == null ? 255 : col[3]);
    this.uv.push(u || 0, v || 0);
  }
  quad(a, b, c, d, col, uvs) {
    // a,b,c,d counter-clockwise seen from the front
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2];
    const vx = d[0] - a[0],
      vy = d[1] - a[1],
      vz = d[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const s = this.count;
    const t = uvs || [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    this._v(a[0], a[1], a[2], nx, ny, nz, col, t[0][0], t[0][1]);
    this._v(b[0], b[1], b[2], nx, ny, nz, col, t[1][0], t[1][1]);
    this._v(c[0], c[1], c[2], nx, ny, nz, col, t[2][0], t[2][1]);
    this._v(d[0], d[1], d[2], nx, ny, nz, col, t[3][0], t[3][1]);
    this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  tri(a, b, c, col) {
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2];
    const vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    const s = this.count;
    this._v(a[0], a[1], a[2], nx, ny, nz, col);
    this._v(b[0], b[1], b[2], nx, ny, nz, col);
    this._v(c[0], c[1], c[2], nx, ny, nz, col);
    this.i.push(s, s + 1, s + 2);
  }
  // axis aligned box (optionally rotated around Y by ry radians, around cx,cz)
  box(cx, cy, cz, sx, sy, sz, col, ry) {
    const hx = sx / 2,
      hy = sy / 2,
      hz = sz / 2;
    const cs = Math.cos(ry || 0),
      sn = Math.sin(ry || 0);
    const P = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(-hx, hy, -hz), P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz)];
    this.quad(v[4], v[5], v[6], v[7], col); // +z
    this.quad(v[1], v[0], v[3], v[2], col); // -z
    this.quad(v[5], v[1], v[2], v[6], col); // +x
    this.quad(v[0], v[4], v[7], v[3], col); // -x
    this.quad(v[7], v[6], v[2], v[3], col); // +y
    this.quad(v[0], v[1], v[5], v[4], col); // -y
  }
  // generic box from 8 corners: bottom 4 (ccw from above) then top 4
  hexa(v, col, skipBottom) {
    this.quad(v[0], v[1], v[5], v[4], col);
    this.quad(v[1], v[2], v[6], v[5], col);
    this.quad(v[2], v[3], v[7], v[6], col);
    this.quad(v[3], v[0], v[4], v[7], col);
    this.quad(v[4], v[5], v[6], v[7], col);
    if (!skipBottom) this.quad(v[3], v[2], v[1], v[0], col);
  }
  // cylinder along X axis
  cylX(cx, cy, cz, r, len, seg, col, capCol) {
    const h = len / 2;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * Math.PI * 2,
        a1 = ((k + 1) / seg) * Math.PI * 2;
      const y0 = Math.cos(a0) * r,
        z0 = Math.sin(a0) * r,
        y1 = Math.cos(a1) * r,
        z1 = Math.sin(a1) * r;
      this.quad([cx - h, cy + y0, cz + z0], [cx - h, cy + y1, cz + z1], [cx + h, cy + y1, cz + z1], [cx + h, cy + y0, cz + z0], col);
      if (capCol) {
        this.tri([cx + h, cy, cz], [cx + h, cy + y0, cz + z0], [cx + h, cy + y1, cz + z1], capCol);
        this.tri([cx - h, cy, cz], [cx - h, cy + y1, cz + z1], [cx - h, cy + y0, cz + z0], capCol);
      }
    }
  }
  // tube between two points (square-ish, 6 sides)
  tube(a, b, r, col, seg, r2) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz) || 1;
    const d = [dx / L, dy / L, dz / L];
    r2 = r2 == null ? r : r2;
    let up = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let u = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]];
    const ul = Math.hypot(...u);
    u = u.map((x) => x / ul);
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    seg = seg || (r < 0.03 ? 8 : r < 0.2 ? 12 : 18);
    const base = this.count;
    for (let k = 0; k <= seg; k++) {
      const an = (k / seg) * Math.PI * 2,
        c = Math.cos(an),
        sn = Math.sin(an);
      const nx = u[0] * c + w[0] * sn,
        ny = u[1] * c + w[1] * sn,
        nz = u[2] * c + w[2] * sn;
      this._v(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, col, k / seg, 0);
      this._v(b[0] + nx * r2, b[1] + ny * r2, b[2] + nz * r2, nx, ny, nz, col, k / seg, 1);
    }
    for (let k = 0; k < seg; k++) {
      const i0 = base + k * 2;
      this.i.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
    }
  }
  sphere(cx, cy, cz, r, col, seg, sy) {
    seg = Math.max(8, seg || 12);
    const rings = Math.ceil(seg / 2);
    sy = sy || 1;
    const base = this.count;
    for (let j = 0; j <= rings; j++) {
      const t = (j / rings) * Math.PI;
      for (let k = 0; k <= seg; k++) {
        const p = (k / seg) * Math.PI * 2;
        const nx = Math.sin(t) * Math.cos(p),
          ny = Math.cos(t),
          nz = Math.sin(t) * Math.sin(p);
        this._v(cx + r * nx, cy + r * ny * sy, cz + r * nz, nx, ny, nz, col, k / seg, j / rings);
      }
    }
    for (let j = 0; j < rings; j++)
      for (let k = 0; k < seg; k++) {
        const a = base + j * (seg + 1) + k,
          b2 = a + seg + 1;
        this.i.push(a, a + 1, b2, a + 1, b2 + 1, b2);
      }
  }
  // loft through sections {z, w (half width), y0 (bottom), y1 (top), ch (roundness 0..0.5)} along Z
  // rounded-rectangle rings + spline interpolation between sections = smooth bodywork
  loft(sections, col, xOff, capCol) {
    xOff = xOff || 0;
    const CS = 5,
      SUB = 4;
    const ring = (s) => {
      const c = s.ch == null ? 0.35 : s.ch;
      const w = Math.max(0.002, s.w),
        h = Math.max(0.002, s.y1 - s.y0);
      const rx = Math.min(w * 0.98, w * c * 2.2),
        ry = Math.min(h * 0.49, h * c * 1.6);
      const pts = [];
      const corners = [
        [xOff - w + rx, s.y0 + ry, Math.PI],
        [xOff + w - rx, s.y0 + ry, Math.PI * 1.5],
        [xOff + w - rx, s.y1 - ry, 0],
        [xOff - w + rx, s.y1 - ry, Math.PI * 0.5],
      ];
      for (const [cx, cy, a0] of corners)
        for (let k = 0; k < CS; k++) {
          const a = a0 + ((k / CS) * Math.PI) / 2;
          pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, s.z]);
        }
      return pts;
    };
    const cr = (p0, p1, p2, p3, t) => {
      const t2 = t * t,
        t3 = t2 * t;
      return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
    };
    const S = sections,
      n = S.length;
    const lerpS = (k, t) => {
      const a = S[Math.max(0, k - 1)],
        b = S[k],
        c = S[k + 1],
        d = S[Math.min(n - 1, k + 2)];
      const o = {};
      for (const key of ['z', 'w', 'y0', 'y1']) o[key] = cr(a[key], b[key], c[key], d[key], t);
      const ca = b.ch == null ? 0.35 : b.ch,
        cb = c.ch == null ? 0.35 : c.ch;
      o.ch = ca + (cb - ca) * t;
      return o;
    };
    const rings = [];
    for (let k = 0; k < n - 1; k++) for (let st = 0; st < SUB; st++) rings.push(ring(lerpS(k, st / SUB)));
    rings.push(ring(S[n - 1]));
    const M = rings[0].length;
    for (let r = 0; r < rings.length - 1; r++) {
      const A = rings[r],
        B = rings[r + 1];
      for (let j = 0; j < M; j++) {
        const j2 = (j + 1) % M;
        this.quad(A[j], A[j2], B[j2], B[j], col);
      }
    }
    if (capCol !== false) {
      const cc = capCol || col;
      const f = rings[0],
        b = rings[rings.length - 1];
      const cen = (R) => {
        let x = 0,
          y = 0;
        for (const p of R) {
          x += p[0];
          y += p[1];
        }
        return [x / R.length, y / R.length, R[0][2]];
      };
      const cf = cen(f),
        cbk = cen(b);
      for (let j = 0; j < M; j++) {
        const j2 = (j + 1) % M;
        this.tri(cf, f[j2], f[j], cc);
        this.tri(cbk, b[j], b[j2], cc);
      }
    }
  }
  // airfoil element spanning x0..x1 (car-local, +z forward): leading edge at z0, chord, angle of attack, tip curl
  wing(x0, x1, z0, y0, chord, th, aoa, col, opts) {
    opts = opts || {};
    const NP = 7,
      NX = opts.segs || 10,
      curl = opts.curl || 0,
      sweep = opts.sweep || 0,
      span = Math.max(Math.abs(x0), Math.abs(x1)) || 1;
    const prof = [];
    for (let i = 0; i <= NP; i++) {
      const u = i / NP;
      prof.push([u, th * (Math.sqrt(u) * 1.3 - u * 1.1 + 0.08) + 0.04 * chord * u * (1 - u)]);
    }
    for (let i = NP; i >= 0; i--) {
      const u = i / NP;
      prof.push([u, -th * 0.25 * (1 - u) + 0.04 * chord * u * (1 - u)]);
    }
    const ca = Math.cos(aoa),
      sa = Math.sin(aoa);
    const loopAt = (x) => {
      const f = Math.abs(x) / span;
      const yc = y0 + curl * Math.pow(f, 4),
        zc = z0 - sweep * f * f;
      return prof.map(([u, t]) => {
        const zz = -u * chord,
          yy = t;
        return [x, yc + yy * ca - zz * sa, zc + zz * ca + yy * sa];
      });
    };
    let prev = loopAt(x0);
    for (let k = 1; k <= NX; k++) {
      const cur = loopAt(x0 + ((x1 - x0) * k) / NX);
      for (let j = 0; j < prev.length - 1; j++) this.quad(prev[j], prev[j + 1], cur[j + 1], cur[j], col);
      prev = cur;
    }
  }
  // average normals of vertices that share a position (within maxAngle) -> smooth curved surfaces, sharp edges stay sharp
  smoothNormals(maxAngleDeg) {
    const cs = Math.cos((maxAngleDeg * Math.PI) / 180),
      p = this.p,
      n = this.n,
      cnt = this.count,
      map = new Map();
    for (let i = 0; i < cnt; i++) {
      const k = Math.round(p[i * 3] * 400) + ',' + Math.round(p[i * 3 + 1] * 400) + ',' + Math.round(p[i * 3 + 2] * 400);
      let a = map.get(k);
      if (!a) {
        a = [];
        map.set(k, a);
      }
      a.push(i);
    }
    const out = n.slice();
    for (const ids of map.values()) {
      if (ids.length < 2) continue;
      for (const i of ids) {
        let x = 0,
          y = 0,
          z = 0;
        for (const j of ids) {
          const d = n[i * 3] * n[j * 3] + n[i * 3 + 1] * n[j * 3 + 1] + n[i * 3 + 2] * n[j * 3 + 2];
          if (d >= cs) {
            x += n[j * 3];
            y += n[j * 3 + 1];
            z += n[j * 3 + 2];
          }
        }
        const l = Math.hypot(x, y, z) || 1;
        out[i * 3] = x / l;
        out[i * 3 + 1] = y / l;
        out[i * 3 + 2] = z / l;
      }
    }
    this.n = out;
    return this;
  }
  // the graphics card has it now, so let go of our copy
  drop() {
    for (const k of ['p', 'n', 'c', 'uv', 'i']) this[k] = [];
  }
  toMesh(device, withUv) {
    const m = new pc.Mesh(device);
    const P = new Float32Array(this.p);
    m.setPositions(P);
    m.setNormals(new Float32Array(this.n));
    m.setColors32(new Uint8Array(this.c));
    if (withUv) m.setUvs(0, new Float32Array(this.uv));
    const idx = this.count > 65000 ? new Uint32Array(this.i) : new Uint16Array(this.i);
    m.setIndices(idx);
    m.update(pc.PRIMITIVE_TRIANGLES);
    this.drop();
    return m;
  }
}

export function makeMaterial(opts) {
  const m = new pc.StandardMaterial();
  m.diffuse = new pc.Color(1, 1, 1);
  m.diffuseVertexColor = opts.vc !== false;
  if (opts.map) {
    m.diffuseMap = opts.map;
  }
  m.useMetalness = true;
  m.metalness = opts.metal == null ? 0.0 : opts.metal;
  m.gloss = opts.gloss == null ? 0.4 : opts.gloss;
  if (opts.clearCoat) {
    m.clearCoat = 1;
    m.clearCoatGloss = 0.93;
  }
  if (opts.emissive) {
    m.emissive = opts.emissive;
    m.emissiveIntensity = opts.emissiveIntensity || 1;
  }
  if (opts.opacity != null && opts.opacity < 1) {
    m.opacity = opts.opacity;
    m.blendType = pc.BLEND_NORMAL;
    m.depthWrite = false;
  }
  if (opts.cull !== true) {
    m.cull = pc.CULLFACE_NONE;
    m.twoSidedLighting = true;
  }
  m.update();
  return m;
}

export function meshEntity(app, name, mb, mat, opts) {
  opts = opts || {};
  const e = new pc.Entity(name);
  if (!mb.count) return e;
  const mesh = mb.toMesh(app.graphicsDevice, !!opts.uv);
  const mi = new pc.MeshInstance(mesh, mat);
  e.addComponent('render', { meshInstances: [mi], castShadows: !!opts.castShadows, receiveShadows: opts.receiveShadows !== false });
  return e;
}

export function canvasTex(app, w, h, draw, repeat) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  draw(g, w, h);
  const t = new pc.Texture(app.graphicsDevice, {
    width: w,
    height: h,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    addressU: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: repeat ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
    minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
    magFilter: pc.FILTER_LINEAR,
  });
  t.anisotropy = 8;
  t.setSource(cv);
  return t;
}

export function earcut2(pts) {
  const n = pts.length;
  if (n < 3) return [];
  let A = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i],
      q = pts[(i + 1) % n];
    A += p[0] * q[1] - q[0] * p[1];
  }
  const V = [];
  for (let i = 0; i < n; i++) V.push(A > 0 ? i : n - 1 - i);
  const out = [];
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = 0;
  while (V.length > 3 && guard++ < n * n) {
    let cut = false;
    for (let i = 0; i < V.length; i++) {
      const ia = V[(i + V.length - 1) % V.length],
        ib = V[i],
        ic = V[(i + 1) % V.length];
      const a = pts[ia],
        b = pts[ib],
        c = pts[ic];
      if (cross(a, b, c) <= 1e-9) continue;
      let ok = true;
      for (const j of V) {
        if (j === ia || j === ib || j === ic) continue;
        if (inside(pts[j], a, b, c)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      out.push(ia, ib, ic);
      V.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (V.length === 3) out.push(V[0], V[1], V[2]);
  else if (V.length > 3) for (let i = 1; i < V.length - 1; i++) out.push(V[0], V[i], V[i + 1]); // fallback fan
  return out;
}

export function pointInPoly(x, z, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i],
      b = P[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1] + 1e-12) + a[0]) c = !c;
  }
  return c;
}

export class SpatialGrid {
  constructor(cell) {
    this.cell = cell;
    this.map = new Map();
  }
  key(x, z) {
    return Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell);
  }
  add(x, z, v) {
    const k = this.key(x, z);
    let a = this.map.get(k);
    if (!a) {
      a = [];
      this.map.set(k, a);
    }
    a.push(v);
  }
  near(x, z) {
    const cx = Math.floor(x / this.cell),
      cz = Math.floor(z / this.cell);
    const out = [];
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const a = this.map.get(cx + i + ',' + (cz + j));
        if (a) for (const v of a) out.push(v);
      }
    return out;
  }
}

// colours are written the way they should look on screen; materials want them linear
export const lin = (m) => {
  for (let i = 0; i < m.c.length; i++) if (i % 4 !== 3) m.c[i] = Math.pow(clamp(m.c[i], 0, 255) / 255, 2.2) * 255;
  return m;
};

export function disc(m, x, y, z, r, col, seg = 20) {
  const s = m.count;
  m._v(x, y, z, 0, 1, 0, col);
  for (let k = 0; k <= seg; k++) {
    const a = (k / seg) * Math.PI * 2;
    m._v(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0, 1, 0, col);
  }
  for (let k = 0; k < seg; k++) m.i.push(s, s + k + 2, s + k + 1);
}

// Cut a big mesh into square blocks of the city, so the graphics card can skip the ones out of sight (and out of the shadows)
export function blocks(app, name, mb, mat, opts, size = 110) {
  const groups = new Map(),
    root = new pc.Entity(name);
  for (let q = 0; q < mb.i.length; q += 3) {
    const a = mb.i[q] * 3,
      b = mb.i[q + 1] * 3,
      c = mb.i[q + 2] * 3,
      x = (mb.p[a] + mb.p[b] + mb.p[c]) / 3,
      z = (mb.p[a + 2] + mb.p[b + 2] + mb.p[c + 2]) / 3;
    const s = Math.max(Math.abs(x), Math.abs(z)) > 650 ? size * 4 : size,
      k = s + ',' + Math.floor(x / s) + ',' + Math.floor(z / s);
    let g = groups.get(k);
    if (!g) groups.set(k, (g = []));
    g.push(q);
  }
  const map = new Int32Array(mb.count),
    stamp = new Int32Array(mb.count);
  let n = 0;
  for (const g of groups.values()) {
    const m = new MB();
    n++;
    for (const q of g)
      for (let j = 0; j < 3; j++) {
        const v = mb.i[q + j];
        if (stamp[v] !== n) {
          stamp[v] = n;
          map[v] = m.count;
          m._v(
            mb.p[v * 3],
            mb.p[v * 3 + 1],
            mb.p[v * 3 + 2],
            mb.n[v * 3],
            mb.n[v * 3 + 1],
            mb.n[v * 3 + 2],
            [mb.c[v * 4], mb.c[v * 4 + 1], mb.c[v * 4 + 2], mb.c[v * 4 + 3]],
            mb.uv[v * 2],
            mb.uv[v * 2 + 1],
          );
        }
        m.i.push(map[v]);
      }
    const e = meshEntity(app, name + ' block', m, mat, opts);
    if (opts.layers) e.render.layers = opts.layers;
    root.addChild(e);
  }
  mb.drop();
  return root;
}
