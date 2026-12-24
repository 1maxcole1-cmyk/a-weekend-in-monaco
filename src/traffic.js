import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, clamp, lerp, lin, makeMaterial, mulberry32 } from './kit.js';
import { AREA } from './ground.js';
import { matte } from './materials.js';
import { Lights } from './lights.js';

// Cars, vans, scooters and buses that drive the real streets, keep right, slow for corners, and stop for each other and for you

// a car seen as slices from tail to nose: [z, half width, sill, waist, roof, half roof width]
const SHAPES = {
  sedan: [
    [-2.2, 0.72, 0.42, 0.78, 0.78, 0.62],
    [-2.05, 0.86, 0.28, 0.94, 0.95, 0.7],
    [-1.4, 0.92, 0.2, 0.97, 1.2, 0.58],
    [-0.8, 0.92, 0.2, 0.96, 1.42, 0.58],
    [0.25, 0.92, 0.2, 0.95, 1.43, 0.59],
    [1.0, 0.92, 0.2, 0.93, 1.04, 0.68],
    [1.4, 0.91, 0.21, 0.9, 0.9, 0.74],
    [1.95, 0.84, 0.26, 0.78, 0.78, 0.66],
    [2.2, 0.66, 0.36, 0.58, 0.58, 0.54],
  ],
  city: [
    [-1.76, 0.7, 0.46, 0.82, 0.82, 0.6],
    [-1.68, 0.82, 0.28, 0.98, 1.28, 0.56],
    [-1.1, 0.84, 0.2, 0.98, 1.5, 0.6],
    [0.2, 0.84, 0.2, 0.96, 1.5, 0.61],
    [0.95, 0.84, 0.2, 0.95, 1.05, 0.68],
    [1.25, 0.82, 0.22, 0.9, 0.9, 0.7],
    [1.6, 0.74, 0.28, 0.76, 0.76, 0.6],
    [1.76, 0.6, 0.38, 0.6, 0.6, 0.5],
  ],
  suv: [
    [-2.32, 0.82, 0.42, 0.92, 0.92, 0.7],
    [-2.22, 0.94, 0.3, 1.1, 1.6, 0.7],
    [-1.3, 0.97, 0.24, 1.1, 1.78, 0.72],
    [0.3, 0.97, 0.24, 1.08, 1.76, 0.72],
    [1.05, 0.97, 0.24, 1.06, 1.2, 0.78],
    [1.4, 0.95, 0.25, 1.03, 1.03, 0.8],
    [2.05, 0.88, 0.32, 0.9, 0.9, 0.72],
    [2.28, 0.72, 0.44, 0.72, 0.72, 0.6],
  ],
  super: [
    [-2.22, 0.8, 0.4, 0.82, 0.82, 0.72],
    [-2.1, 0.96, 0.24, 0.92, 0.93, 0.8],
    [-1.35, 1.0, 0.14, 0.88, 0.98, 0.6],
    [-0.55, 0.97, 0.13, 0.78, 1.12, 0.52],
    [0.1, 0.95, 0.13, 0.74, 1.12, 0.52],
    [0.95, 0.97, 0.13, 0.72, 0.74, 0.7],
    [1.5, 0.97, 0.15, 0.68, 0.68, 0.78],
    [2.0, 0.88, 0.18, 0.52, 0.52, 0.7],
    [2.26, 0.66, 0.24, 0.38, 0.38, 0.54],
  ],
  // long bonnet, short tail
  gt: [
    [-2.28, 0.78, 0.42, 0.88, 0.88, 0.7],
    [-2.16, 0.95, 0.27, 0.97, 0.98, 0.78],
    [-1.55, 1.0, 0.16, 0.93, 1.08, 0.6],
    [-0.95, 0.98, 0.14, 0.84, 1.23, 0.54],
    [-0.3, 0.95, 0.14, 0.8, 1.24, 0.54],
    [0.6, 0.96, 0.14, 0.8, 0.88, 0.7],
    [1.0, 0.97, 0.15, 0.79, 0.79, 0.8],
    [1.75, 0.96, 0.17, 0.7, 0.7, 0.78],
    [2.2, 0.84, 0.19, 0.53, 0.53, 0.66],
    [2.4, 0.66, 0.24, 0.42, 0.42, 0.54],
  ],
  // the big saloon: upright, square shouldered, in no hurry
  grand: [
    [-2.78, 0.84, 0.44, 0.94, 0.94, 0.7],
    [-2.62, 0.96, 0.3, 1.07, 1.08, 0.76],
    [-1.75, 1.0, 0.24, 1.11, 1.46, 0.64],
    [-1.05, 1.0, 0.24, 1.1, 1.66, 0.65],
    [0.3, 1.0, 0.24, 1.09, 1.66, 0.66],
    [0.95, 1.0, 0.24, 1.09, 1.22, 0.76],
    [1.25, 0.99, 0.25, 1.08, 1.08, 0.84],
    [2.45, 0.97, 0.29, 1.04, 1.04, 0.82],
    [2.76, 0.93, 0.33, 1.0, 1.0, 0.78],
    [2.86, 0.88, 0.38, 0.95, 0.95, 0.72],
  ],
  van: [
    [-2.6, 0.92, 0.42, 1.2, 2.0, 0.86],
    [-2.55, 0.96, 0.32, 1.2, 2.1, 0.88],
    [0.9, 0.96, 0.3, 1.2, 2.1, 0.86],
    [1.35, 0.96, 0.3, 1.2, 1.9, 0.82],
    [1.95, 0.95, 0.3, 1.16, 1.2, 0.84],
    [2.45, 0.9, 0.34, 0.98, 0.98, 0.78],
    [2.62, 0.78, 0.42, 0.8, 0.8, 0.66],
  ],
};
const PAINT = [
  [232, 232, 230],
  [20, 21, 24],
  [128, 132, 138],
  [52, 56, 62],
  [196, 198, 202],
  [150, 22, 26],
  [22, 44, 92],
  [20, 62, 44],
  [214, 204, 182],
  [92, 18, 28],
];
const FAST = [
  [178, 18, 20],
  [226, 172, 20],
  [20, 20, 22],
  [234, 234, 232],
  [18, 70, 150],
  [224, 92, 20],
];

const spline = (K, n = 4) => {
  const o = [],
    at = (i) => K[clamp(i, 0, K.length - 1)];
  for (let i = 0; i < K.length - 1; i++)
    for (let k = 0; k < n; k++) {
      const t = k / n,
        a = at(i - 1),
        b = at(i),
        c = at(i + 1),
        d = at(i + 2);
      o.push(
        b.map((_, q) => {
          const v =
            0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
          return clamp(v, Math.min(b[q], c[q]) - 0.012, Math.max(b[q], c[q]) + 0.012);
        }),
      );
    }
  o.push(K[K.length - 1]);
  return o;
};

// The body is one smooth skin wrapped over cross-sections from tail to nose, with the wheel arches cut out of its lower edge.
// Paint, glass, headlights and tail lights are different patches of that same skin.
export function carMesh(kind, col, fine = 5, col2 = col) {
  const C = new MB(),
    M = new MB(),
    G = new MB(),
    T = new MB(),
    S0 = SHAPES[kind],
    nose = S0[S0.length - 1][0],
    tail = S0[0][0],
    low = kind === 'super' || kind === 'gt',
    R = low ? 0.35 : kind === 'grand' ? 0.39 : kind === 'suv' || kind === 'van' ? 0.36 : kind === 'city' ? 0.3 : 0.325,
    Ra = R + 0.055,
    zf = nose * 0.62,
    zr = -nose * (kind === 'van' ? 0.6 : 0.62),
    glass = [10, 13, 17],
    black = [14, 14, 15];
  // stations along the car, with extra ones around the wheels and rounded ends
  const base = spline(S0, 12),
    read = (z) => {
      let i = 1;
      while (i < base.length - 1 && base[i][0] < z) i++;
      const p = base[i - 1],
        q = base[i],
        t = clamp((z - p[0]) / (q[0] - p[0] || 1), 0, 1);
      return p.map((v, k) => (k ? lerp(v, q[k], t) : z));
    };
  const Z = new Set(),
    n = fine * 8;
  for (let i = 0; i <= n; i++) Z.add(+(tail + ((nose - tail) * i) / n).toFixed(3));
  for (const w of [zf, zr])
    for (const k of fine > 3 ? [-1.02, -0.985, -0.9, -0.72, -0.45, 0, 0.45, 0.72, 0.9, 0.985, 1.02] : [-1.02, -0.92, -0.5, 0.5, 0.92, 1.02])
      Z.add(+(w + k * Ra).toFixed(3));
  for (const p of S0) Z.add(p[0]);
  for (let k = 1; k < (fine > 3 ? 8 : 3); k++) Z.add(+(tail + (k / (fine > 3 ? 8 : 3)) * 0.14).toFixed(3));
  const zs = [...Z]
    .filter((z) => z >= tail && z <= nose)
    .sort((p, q) => p - q)
    .filter((z, i, L) => !i || z - L[i - 1] > (fine > 3 ? 0.012 : 0.05));
  const ring = (z, shrink = 0, out = 0) => {
    const [, W, s, b, r0, wr] = read(z),
      r = Math.max(r0, b),
      c = clamp((r - b) / 0.14, 0, 1),
      h = b - s,
      L = (p, q) => lerp(p, q, c),
      P = [
        [W * 0.86, s],
        [W * 0.96, s + h * 0.14],
        [W * 0.993, s + h * 0.36],
        [W, s + h * 0.62],
        [W * 0.985, s + h * 0.86],
        [W * 0.945, b],
        [L(W * 0.8, W * 0.895), b + L(0.016, 0.02)],
        [L(W * 0.62, lerp(W * 0.895, wr, 0.55)), L(b + 0.03, b + (r - b) * 0.55)],
        [L(W * 0.42, wr), L(b + 0.04, r - 0.07)],
        [L(W * 0.21, wr * 0.86), L(b + 0.046, r - 0.012)],
        [0, L(b + 0.05, r + 0.012)],
      ];
    for (const w of [zf, zr]) {
      const d = Math.abs(z - w);
      if (d < Ra) {
        const y = R + Math.sqrt(Ra * Ra - d * d);
        P.forEach((p, i) => {
          if (p[1] < y && i < 5) {
            p[1] = y;
            if (i < 2) p[0] = W * (i ? 0.985 : 0.97);
          }
        });
      }
    }
    const cy = s + h * 0.55;
    return P.map(([x, y]) => [x * (1 - shrink), lerp(y, cy, shrink), z + out]);
  };
  const rows = [ring(tail, 0.34, -0.055), ring(tail, 0.1, -0.03), ...zs.map((z) => ring(z)), ring(nose, 0.1, 0.03), ring(nose, 0.34, 0.055)],
    nr = rows.length,
    np = rows[0].length,
    zz = rows.map((r) => r[5][2]);
  const normal = (i, j) => {
      const a = rows[Math.max(0, i - 1)][j],
        b = rows[Math.min(nr - 1, i + 1)][j],
        c = rows[i][Math.max(0, j - 1)],
        d = j === np - 1 ? [-rows[i][j - 1][0], rows[i][j - 1][1], rows[i][j - 1][2]] : rows[i][j + 1],
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]],
        q = [u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]],
        l = Math.hypot(...q) || 1,
        s = q[0] * 0.3 + q[1] < 0 && j > 4 ? -1 : 1;
      return q.map((k) => (k / l) * s);
    },
    N = rows.map((r, i) => r.map((_, j) => normal(i, j)));
  for (let i = 0; i < nr; i++) for (let j = 0; j < 5; j++) if (N[i][j][0] < 0 && zz[i] > tail && zz[i] < nose) N[i][j] = N[i][j].map((v) => -v);
  const cabin = (z) => {
      const k = read(clamp(z, tail, nose));
      return k[4] - k[3];
    },
    slope = (z) => Math.abs(read(Math.min(nose, z + 0.05))[4] - read(Math.max(tail, z - 0.05))[4]) / 0.1,
    pillars = { sedan: [-0.28, -1.2], city: [-0.12, -1.05], suv: [-0.2, -1.2], super: [-0.62], gt: [-0.78], grand: [-0.32, -1.32], van: [0.72] }[
      kind
    ];
  for (let i = 0; i < nr - 1; i++)
    for (let j = 0; j < np - 1; j++) {
      const z = (zz[i] + zz[i + 1]) / 2,
        cab = cabin(z) > 0.13 && cabin(zz[i]) > 0.07 && cabin(zz[i + 1]) > 0.07,
        steep = slope(z) > 0.34,
        y = (rows[i][j][1] + rows[i][j + 1][1]) / 2,
        end = z > nose - 0.05 || z < tail + 0.04;
      let m = C,
        c = j >= 5 && !(kind === 'grand' && j === 5) ? col2 : col;
      if (cab && j >= 6 && j <= 7 && !steep) {
        if (!pillars.some((p) => Math.abs(z - p) < 0.05) && !(kind === 'van' && z < 0.7)) {
          m = M;
          c = glass;
        } else if (kind !== 'van') {
          m = M;
          c = black;
        }
      } else if (cab && steep && j >= 8 && !(kind === 'van' && z < 0)) {
        m = M;
        c = glass;
      } else if (cab && steep && low && j === 7) {
        m = M;
        c = black;
      }
      if (j === 0) {
        m = M;
        c = [22, 23, 25];
      } // plastic sill
      const f = nose - z,
        g = z - tail;
      if (f < 0.34 && f > -0.02 && j === 3) {
        m = G;
        c = [238, 240, 242];
      }
      if (end && z > 0 && (j === 1 || j === 2)) {
        m = M;
        c = black;
      }
      if (g < 0.3 && (j === 3 || (kind === 'van' && j === 4)) && g > -0.06) {
        m = T;
        c = [150, 10, 12];
      }
      if (end && z < 0 && j === 1) {
        m = M;
        c = black;
      }
      for (const s of [1, -1]) {
        const b = m.count,
          V = [
            [i, j],
            [i + 1, j],
            [i + 1, j + 1],
            [i, j + 1],
          ];
        for (const [p, q] of V) {
          const v = rows[p][q],
            k = N[p][q];
          m._v(v[0] * s, v[1], v[2], k[0] * s, k[1], k[2], c);
        }
        s > 0 ? m.i.push(b, b + 3, b + 2, b, b + 2, b + 1) : m.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
  for (const [r, s] of [
    [rows[0], -1],
    [rows[nr - 1], 1],
  ])
    for (let j = 0; j < np - 1; j++) {
      const a = r[j],
        b = r[j + 1],
        m = j < 3 && s > 0 ? M : C,
        c = j < 3 && s > 0 ? black : col,
        k = m.count;
      for (const [x, y] of [
        [a[0], a[1]],
        [b[0], b[1]],
        [-b[0], b[1]],
        [-a[0], a[1]],
      ])
        m._v(x, y, a[2], 0, 0, s, c);
      s > 0 ? m.i.push(k, k + 1, k + 2, k, k + 2, k + 3) : m.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
  const e = read(nose),
    t = read(tail),
    my = read(0);
  M.box(0, e[2] + 0.13, nose + 0.062, 0.5, 0.11, 0.012, [220, 220, 214]);
  M.box(0, t[2] + (kind === 'van' ? 0.2 : 0.16), tail - 0.062, 0.5, 0.11, 0.012, [220, 220, 214]);
  M.box(0, R * 0.75, 0, my[1] * 1.72, R * 0.8, (zf - zr) * 1.28, [8, 8, 9]); // underneath
  const mz = kind === 'van' ? 1.35 : nose * (low ? 0.3 : 0.36),
    mk = read(mz);
  for (const s of [1, -1]) {
    M.sphere(s * (mk[1] + 0.1), mk[3] + 0.09, mz, 0.1, fine > 3 ? col : black, 8, 0.72);
    for (const p of [-0.2, ...(low || kind === 'van' ? [] : [-1.05]), mz * 0.95]) {
      const k = read(p);
      if (Math.abs(p - zr) < Ra + 0.02) continue;
      M.box(s * k[1] * 0.996, k[2] + (k[3] - k[2]) * 0.52, p, 0.012, (k[3] - k[2]) * 0.62, 0.012, [12, 12, 13]);
    }
    for (const p of [-0.42, ...(low || kind === 'van' ? [] : [-1.2])]) {
      const k = read(p);
      if (Math.abs(p - zr) > Ra) M.box(s * k[1] * 1.0, k[2] + (k[3] - k[2]) * 0.8, p, 0.03, 0.03, 0.15, [150, 152, 156]);
    }
  }
  if (kind === 'super') M.box(0, t[4] + 0.2, tail + 0.16, t[1] * 1.7, 0.03, 0.24, black);
  if (low && fine > 3) {
    // splitter, skirts, intakes, diffuser and four exhausts
    M.box(0, e[2] - 0.03, nose - 0.12, e[1] * 2.05, 0.025, 0.42, black);
    for (const q of [1, -1]) {
      M.box(q * (my[1] - 0.02), my[2] + 0.02, 0, 0.09, 0.05, (zf - zr) * 0.62, black);
      const k = read(-0.95);
      M.box(q * k[1] * 0.985, k[2] + (k[3] - k[2]) * 0.62, -0.72, 0.03, 0.2, 0.46, [9, 9, 10]);
      M.box(q * e[1] * 0.62, e[2] + 0.1, nose + 0.05, 0.36, 0.13, 0.05, [9, 9, 10]);
      for (const u of [0.2, 0.34]) {
        M.tube([q * u, t[2] + 0.02, tail + 0.05], [q * u, t[2] + 0.02, tail - 0.1], 0.05, [150, 152, 156], 12);
        M.tube([q * u, t[2] + 0.02, tail - 0.09], [q * u, t[2] + 0.02, tail - 0.102], 0.038, [8, 8, 8], 12);
      }
    }
    for (let k = -3; k <= 3; k++) M.box(k * 0.17, t[2] - 0.07, tail + 0.06, 0.02, 0.13, 0.34, black);
    M.box(0, read(0.4)[3] + 0.02, zf - 0.5, 0.5, 0.012, 0.3, black);
  }
  if (kind === 'grand') {
    // a grille like the front of a bank, chrome along the sides, and a small silver lady
    const ch = [206, 208, 212];
    M.box(0, 0.72, nose + 0.03, 0.72, 0.56, 0.07, ch);
    M.box(0, 0.71, nose + 0.062, 0.64, 0.48, 0.03, [24, 25, 28]);
    for (let k = -8; k <= 8; k++) M.box(k * 0.038, 0.71, nose + 0.078, 0.013, 0.47, 0.02, ch);
    M.tube([0, 1.0, nose - 0.02], [0, 1.1, nose - 0.05], 0.016, ch, 8, 0.005);
    for (const q of [1, -1]) {
      M.quad([0, 1.09, nose - 0.05], [q * 0.05, 1.12, nose - 0.13], [q * 0.05, 1.07, nose - 0.12], [0, 1.05, nose - 0.04], ch);
      M.box(q * my[1] * 0.99, my[2] + 0.06, -0.1, 0.03, 0.05, (zf - zr) * 0.66, ch);
      M.box(q * my[1] * 0.965, my[3] - 0.01, -0.35, 0.02, 0.018, 2.9, ch);
    }
    M.box(0, e[2] + 0.03, nose + 0.04, 1.5, 0.05, 0.05, ch);
    M.box(0, t[2] + 0.03, tail - 0.04, 1.5, 0.05, 0.05, ch);
  }
  if (kind === 'suv') for (const s of [1, -1]) M.box(s * 0.6, 1.8, -0.7, 0.04, 0.05, 2, [120, 122, 126]);
  const wheels = [];
  for (const z of [zf, zr]) for (const s of [1, -1]) wheels.push([s * (read(z)[1] - 0.115), R, z, s]);
  return { C, M, G, T, wheels, R, len: nose - tail, front: nose, back: tail, w: my[1], eye: lerp(e[2], e[3], 0.74), tail: lerp(t[2], t[3], 0.74) };
}

// a tyre with rounded shoulders and five double spokes
export function wheelMesh(R, simple, side) {
  if (simple) {
    const m = new MB(),
      n = 10,
      s = side,
      P = (x, r, a) => [x * s, Math.sin(a) * r * R, Math.cos(a) * r * R],
      q = (a, b, c, d, k) => (s > 0 ? m.quad(a, b, c, d, k) : m.quad(b, a, d, c, k));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.2832,
        b = ((k + 1) / n) * 6.2832;
      q(P(-0.1, 0.97, b), P(-0.1, 0.97, a), P(0.08, 1, a), P(0.08, 1, b), [16, 16, 17]);
      q(P(0.08, 1, b), P(0.08, 1, a), P(0.1, 0.72, a), P(0.1, 0.72, b), [16, 16, 17]);
      const [u, v, w] = s > 0 ? [a, b, 0] : [b, a, 0];
      m.tri(P(0.05, w, 0), P(0.07, 0.72, v), P(0.07, 0.72, u), [24, 25, 27]);
    }
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * 6.2832;
      q(P(0.09, 0.14, a + 1.2), P(0.09, 0.14, a - 1.2), P(0.095, 0.71, a - 0.17), P(0.095, 0.71, a + 0.17), [150, 153, 158]);
    }
    return m;
  }
  const m = new MB(),
    n = simple ? 14 : 24,
    rub = [16, 16, 17],
    al = [150, 153, 158];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.2832,
      b = ((k + 1) / n) * 6.2832,
      prof = [
        [-0.1, 0.72],
        [-0.1, 0.94],
        [-0.075, 1],
        [0.075, 1],
        [0.1, 0.94],
        [0.1, 0.72],
      ];
    for (let q = 0; q < prof.length - 1; q++) {
      const [x0, r0] = prof[q],
        [x1, r1] = prof[q + 1],
        P = (x, rr, t) => [x, Math.sin(t) * rr * R, Math.cos(t) * rr * R];
      m.quad(P(x0, r0, b), P(x0, r0, a), P(x1, r1, a), P(x1, r1, b), rub);
    }
  }
  for (const s of [1, -1]) {
    const x = s * 0.07;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 6.2832,
        b = ((k + 1) / n) * 6.2832;
      m.tri(
        [x * 0.4, 0, 0],
        [x * 0.4, Math.sin(a) * R * 0.72, Math.cos(a) * R * 0.72],
        [x * 0.4, Math.sin(b) * R * 0.72, Math.cos(b) * R * 0.72],
        [22, 23, 25],
      );
      m.quad(
        [s * 0.092, Math.sin(a) * R * 0.74, Math.cos(a) * R * 0.74],
        [s * 0.092, Math.sin(b) * R * 0.74, Math.cos(b) * R * 0.74],
        [s * 0.086, Math.sin(b) * R * 0.66, Math.cos(b) * R * 0.66],
        [s * 0.086, Math.sin(a) * R * 0.66, Math.cos(a) * R * 0.66],
        al,
      );
    }
    for (let k = 0; k < 5; k++)
      for (const o of simple ? [0] : [-0.13, 0.13]) {
        const a = (k / 5) * 6.2832 + o,
          w = simple ? 0.05 : 0.028,
          u = [Math.sin(a), Math.cos(a)],
          v = [Math.cos(a) * w, -Math.sin(a) * w];
        m.quad(
          [s * 0.082, u[0] * R * 0.12 - v[0], u[1] * R * 0.12 - v[1]],
          [s * 0.082, u[0] * R * 0.12 + v[0], u[1] * R * 0.12 + v[1]],
          [s * 0.088, u[0] * R * 0.7 + v[0], u[1] * R * 0.7 + v[1]],
          [s * 0.088, u[0] * R * 0.7 - v[0], u[1] * R * 0.7 - v[1]],
          al,
        );
      }
    m.tube([s * 0.05, 0, 0], [s * 0.094, 0, 0], R * 0.17, al, 8, R * 0.12);
  }
  return m;
}

function busMesh() {
  const C = new MB(),
    M = new MB(),
    G = new MB(),
    T = new MB(),
    red = [178, 26, 30],
    w = 1.25,
    L = 5.4;
  C.box(0, 0.72, 0, w * 2, 0.86, L * 2, red);
  C.box(0, 2.72, 0, w * 2, 0.42, L * 2, [236, 236, 232]);
  for (const s of [1, -1]) {
    M.box(s * (w - 0.03), 1.83, 0, 0.05, 1.36, L * 2 - 0.1, [18, 22, 26]);
    for (let i = 0; i <= 7; i++) C.box(s * w, 1.83, -L + 0.08 + (i * (L * 2 - 0.16)) / 7, 0.05, 1.36, 0.1, i % 7 ? [30, 32, 34] : red);
    G.box(s * 0.85, 0.68, L + 0.01, 0.42, 0.2, 0.03, [240, 240, 238]);
    T.box(s * 0.95, 0.9, -L - 0.01, 0.25, 0.4, 0.03, [160, 12, 14]);
  }
  M.box(0, 1.86, L - 0.02, w * 1.9, 1.5, 0.06, [18, 22, 26]);
  M.box(0, 1.86, -L + 0.02, w * 1.9, 1.2, 0.06, [18, 22, 26]);
  G.box(0, 2.72, L + 0.02, 1.7, 0.28, 0.02, [255, 196, 90]);
  const wheels = [];
  for (const z of [3.4, -2.9]) for (const s of [1, -1]) wheels.push([s * (w - 0.1), 0.46, z, s]);
  return { C, M, G, T, wheels, R: 0.46, len: L * 2, front: L, back: -L, w, eye: 0.7, tail: 0.9 };
}

function scooterMesh(col) {
  // with somebody on it
  const C = new MB(),
    M = new MB(),
    G = new MB(),
    T = new MB(),
    J = [
      [38, 44, 56],
      [120, 40, 36],
      [200, 196, 186],
      [54, 74, 60],
    ][Math.floor(col[0] * 7) % 4],
    jeans = [44, 54, 78],
    skin = [206, 160, 128];
  C.box(0, 0.5, -0.5, 0.3, 0.34, 0.72, col);
  C.box(0, 0.34, 0.08, 0.32, 0.08, 0.6, [40, 40, 42]);
  M.box(0, 0.74, -0.42, 0.28, 0.12, 0.72, [22, 22, 24]);
  C.quad([-0.2, 0.36, 0.42], [0.2, 0.36, 0.42], [0.14, 0.98, 0.52], [-0.14, 0.98, 0.52], col);
  M.tube([0, 0.3, 0.62], [0, 1.04, 0.46], 0.035, [60, 60, 62], 6);
  M.tube([-0.33, 1.05, 0.45], [0.33, 1.05, 0.45], 0.02, [30, 30, 30], 5);
  G.box(0, 0.86, 0.57, 0.16, 0.13, 0.04, [240, 240, 236]);
  T.box(0, 0.62, -0.87, 0.2, 0.08, 0.03, [170, 12, 14]);
  C.tube([0, 0.82, -0.32], [0, 1.36, -0.18], 0.17, J, 12, 0.2);
  C.sphere(0, 1.38, -0.17, 0.19, J, 12, 0.6);
  C.sphere(0, 1.64, -0.1, 0.155, [Math.min(255, col[0] + 30), col[1], col[2]], 14);
  M.box(0, 1.63, 0.035, 0.2, 0.1, 0.05, [18, 20, 24]);
  for (const s of [1, -1]) {
    C.tube([s * 0.19, 1.34, -0.16], [s * 0.27, 1.1, 0.12], 0.055, J, 8);
    C.tube([s * 0.27, 1.1, 0.12], [s * 0.27, 1.06, 0.43], 0.045, J, 8);
    M.sphere(s * 0.27, 1.06, 0.45, 0.05, skin, 8);
    C.tube([s * 0.09, 0.82, -0.3], [s * 0.14, 0.78, 0.12], 0.08, jeans, 8);
    C.tube([s * 0.14, 0.78, 0.12], [s * 0.13, 0.4, 0.16], 0.06, jeans, 8);
    M.box(s * 0.13, 0.4, 0.22, 0.1, 0.07, 0.26, [30, 30, 32]);
  }
  C.smoothNormals(45);
  return {
    C,
    M,
    G,
    T,
    wheels: [
      [0, 0.24, 0.62, 1],
      [0, 0.24, -0.62, 1],
    ],
    R: 0.24,
    len: 1.8,
    front: 0.9,
    back: -0.9,
    w: 0.35,
    eye: 0.86,
    tail: 0.62,
  };
}

// ---------- the road network ----------
export class Roads {
  constructor(world) {
    this.world = world;
    const key = (x, z) => Math.round(x * 5) + ',' + Math.round(z * 5),
      use = new Map(),
      ways = world.map.roads
        .filter((q) => q[0] >= 4.4)
        .map(([w, cls, lanes, oneway, f]) => {
          const P = [];
          for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]);
          return { w, cls, lanes, oneway, P };
        });
    for (const q of ways)
      q.P.forEach((p, i) => {
        const k = key(...p);
        use.set(k, (use.get(k) || 0) + (i === 0 || i === q.P.length - 1 ? 2 : 1));
      });
    this.nodes = new Map();
    this.edges = [];
    const node = (p) => {
        const k = key(...p);
        let n = this.nodes.get(k);
        if (!n) this.nodes.set(k, (n = { x: p[0], z: p[1], out: [], inc: [], cars: null }));
        return n;
      },
      B = [AREA.x0 + 6, AREA.z0 + 6, AREA.x1 - 6, AREA.z1 - 6],
      inside = (p) => p[0] > B[0] && p[0] < B[2] && p[1] > B[1] && p[1] < B[3];
    for (const q of ways) {
      let cur = [];
      const flush = () => {
        if (cur.length > 1) this.add(q, cur, node);
      };
      for (const p of q.P) {
        if (!inside(p) || world.sdf(world.road, p[0], p[1]) < -0.5) {
          flush();
          cur = [];
          continue;
        }
        cur.push(p);
        if (cur.length > 1 && use.get(key(...p)) >= 2) {
          flush();
          cur = [p];
        }
      }
      flush();
    }
  }
  add(q, P, node) {
    const wide = q.w,
      mk = (L, off) => {
        const pts = [];
        for (let i = 0; i < L.length; i++) {
          const a = L[Math.max(0, i - 1)],
            b = L[Math.min(L.length - 1, i + 1)],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
          pts.push([L[i][0] - ((b[1] - a[1]) / l) * off, L[i][1] + ((b[0] - a[0]) / l) * off]);
        }
        if (!this.settle(pts, q.cls)) return;
        const s = [0];
        for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        if (s[s.length - 1] < 1) return;
        const A = node(L[0]),
          B = node(L[L.length - 1]),
          e = {
            pts,
            s,
            len: s[s.length - 1],
            a: A,
            b: B,
            cls: q.cls,
            max: [11.5, 10.5, 9.5, 8, 6][q.cls],
            cars: [],
            dir: [L[1][0] - L[0][0], L[1][1] - L[0][1]],
          };
        A.out.push(e);
        B.inc.push(e);
        this.edges.push(e);
      };
    if (q.oneway) {
      const lanes = Math.max(1, Math.min(2, q.lanes || 1));
      for (let i = 0; i < lanes; i++) mk(P, lanes === 1 ? (wide >= 5.5 ? -0.95 : 0) : (i - 0.5) * Math.min(3.2, wide / 2));
    } else {
      const o = clamp(wide / 4, 1.35, 1.6);
      mk(P, o);
      mk([...P].reverse(), o);
    }
  }
  // nudge a lane until the whole width of a car is on the tarmac. If the street is too tight for that, nobody drives there
  settle(pts, cls) {
    const W = this.world,
      f = (x, z) => W.sdf(W.road, x, z),
      need = 1.3;
    for (let i = pts.length - 1; i > 0; i--) {
      const a = pts[i - 1],
        b = pts[i],
        n = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
      for (let k = n; k > 0; k--) pts.splice(i, 0, [lerp(a[0], b[0], k / (n + 1)), lerp(a[1], b[1], k / (n + 1))]);
    }
    for (let pass = 0; pass < 14; pass++) {
      for (const p of pts) {
        const d = f(p[0], p[1]);
        if (d >= need) continue;
        const gx = f(p[0] + 0.8, p[1]) - f(p[0] - 0.8, p[1]),
          gz = f(p[0], p[1] + 0.8) - f(p[0], p[1] - 0.8),
          l = Math.hypot(gx, gz);
        if (l < 0.05) continue;
        const m = Math.min(0.35, need - d);
        p[0] += (gx / l) * m;
        p[1] += (gz / l) * m;
      }
      for (let i = 1; i < pts.length - 1; i++) for (const k of [0, 1]) pts[i][k] = pts[i][k] * 0.7 + (pts[i - 1][k] + pts[i + 1][k]) * 0.15;
    }
    let bad = 0;
    for (const p of pts) if (f(p[0], p[1]) < 0.85) bad++;
    return bad / pts.length < (cls < 2 ? 0.2 : 0.08);
  }
  // how far a spot is from the nearest lane
  laneGap(x, z) {
    if (!this.cells) {
      this.cells = new Map();
      for (const e of this.edges)
        for (let d = 0; d <= e.len; d += 1.5) {
          const p = this.at(e, d),
            k = Math.floor(p[0] / 8) * 4096 + Math.floor(p[1] / 8);
          if (!this.cells.has(k)) this.cells.set(k, []);
          this.cells.get(k).push(p);
        }
    }
    let b = 9;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const p of this.cells.get((Math.floor(x / 8) + i) * 4096 + Math.floor(z / 8) + j) || []) b = Math.min(b, Math.hypot(p[0] - x, p[1] - z));
    return b;
  }
  at(e, d) {
    const s = e.s;
    let i = 1;
    while (i < s.length - 1 && s[i] < d) i++;
    const t = clamp((d - s[i - 1]) / (s[i] - s[i - 1] || 1), 0, 1),
      a = e.pts[i - 1],
      b = e.pts[i];
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  }
}

export class Traffic {
  constructor(app, world, reflect, roads, count = 46) {
    this.app = app;
    this.world = world;
    this.roads = roads;
    this.r = mulberry32(4);
    this.cars = [];
    const dev = app.graphicsDevice,
      r = this.r;
    const paint = makeMaterial({ gloss: 0.88, clearCoat: true, metal: 0.18 }),
      dark = matte({ gloss: 0.8 });
    this.head = matte({ gloss: 0.9 });
    this.head.emissiveVertexColor = true;
    this.head.emissive = new pc.Color(1, 0.95, 0.85);
    this.tail = matte({ gloss: 0.8 });
    this.tail.emissive = new pc.Color(1, 0.08, 0.05);
    const rubber = matte({ gloss: 0.35 }),
      both = [pc.LAYERID_WORLD, reflect.id],
      make = (m) => lin(m).toMesh(dev, false);
    const types = [];
    const reg = (weight, g, kind) =>
      types.push({
        weight,
        kind,
        ...g,
        mesh: [
          [make(g.C), paint],
          [make(g.M), dark],
          [make(g.G), this.head],
          [make(g.T), this.tail],
        ],
      });
    for (let i = 0; i < 6; i++) {
      reg(1.4, carMesh('sedan', PAINT[(i * 3) % PAINT.length]), 'car');
      reg(1.6, carMesh('city', PAINT[(i * 3 + 1) % PAINT.length]), 'car');
      reg(1.5, carMesh('suv', PAINT[(i * 7 + 2) % PAINT.length]), 'car');
      reg(0.75, carMesh('super', FAST[i]), 'car');
    }
    for (let i = 0; i < 4; i++)
      reg(
        2.6,
        scooterMesh(
          [
            [190, 30, 32],
            [230, 228, 220],
            [28, 30, 34],
            [60, 110, 150],
          ][i],
        ),
        'scooter',
      );
    reg(1.3, carMesh('van', [236, 236, 234]), 'van');
    reg(0.6, carMesh('van', [60, 66, 76]), 'van');
    reg(1.2, busMesh(), 'bus');
    this.types = types;
    const wheels = new Map();
    this.wheel = (R) => {
      if (!wheels.has(R)) wheels.set(R, make(wheelMesh(R)));
      return wheels.get(R);
    };
    this.total = types.reduce((s, t) => s + t.weight, 0);
    this.main = this.roads.edges.filter((e) => e.len > 14);
    for (let i = 0; i < count; i++) {
      let q = r() * this.total,
        T = types[0];
      for (const t of types) {
        q -= t.weight;
        if (q <= 0) {
          T = t;
          break;
        }
      }
      if (T.kind === 'bus' && this.cars.filter((c) => c.type.kind === 'bus').length > 2) T = types[1];
      const e = new pc.Entity('traffic');
      const body = new pc.Entity('body');
      body.addComponent('render', { meshInstances: T.mesh.map(([m, k]) => new pc.MeshInstance(m, k)), castShadows: true, layers: both });
      e.addChild(body);
      const ws = T.wheels.map(([x, y, z, s]) => {
        const w = new pc.Entity('wheel');
        w.addComponent('render', { meshInstances: [new pc.MeshInstance(this.wheel(T.R), rubber)], castShadows: false });
        w.setLocalPosition(x, y, z);
        if (T.kind === 'scooter') w.setLocalScale(0.55, 1, 1);
        e.addChild(w);
        return w;
      });
      app.root.addChild(e);
      const c = {
        i,
        type: T,
        e,
        body,
        ws,
        v: 5,
        d: 0,
        spin: 0,
        solid: { x: 0, z: 0, yaw: 0, len: Math.max(0.2, T.len / 2 - T.w), r: T.w + 0.06, top: 99 },
        wait: 0,
        steer: 0,
        pitch: 0,
        keen: 0.85 + r() * 0.3,
      };
      world.moving.push(c.solid);
      this.cars.push(c);
      this.spawn(c, null);
    }
    this.beams();
  }

  spawn(c, p) {
    // appear on some street, out of sight
    for (let k = 0; k < 40; k++) {
      const e = this.main[Math.floor(this.r() * this.main.length)],
        d = this.r() * (e.len - 8) + 4;
      if (e.cls === 4 && this.r() < 0.6) continue;
      if (c.type.kind === 'bus' && e.cls > 1) continue;
      const q = this.roads.at(e, d);
      if (p) {
        const D = Math.hypot(q[0] - p.x, q[1] - p.z);
        if (D < 70 || D > 300) {
          if (k < 36) continue;
        }
        const vis = p.look && ((q[0] - p.x) * p.look.x + (q[1] - p.z) * p.look.z) / (D || 1) > 0.5;
        if (vis && D < 170 && k < 30) continue;
      }
      if (this.cars.some((o) => o !== c && o.x != null && Math.hypot(o.x - q[0], o.z - q[1]) < 11)) continue;
      if (c.edge) c.edge.cars.splice(c.edge.cars.indexOf(c), 1);
      c.edge = e;
      c.d = d;
      e.cars.push(c);
      c.next = this.choose(c);
      const f = this.roads.at(e, d + 1);
      c.x = q[0];
      c.z = q[1];
      c.yaw = Math.atan2(f[0] - q[0], f[1] - q[1]);
      c.y = null;
      c.v = 4;
      c.wait = 0;
      return;
    }
  }

  choose(c) {
    const e = c.edge,
      out = e.b.out.filter((o) => o.b !== e.a || e.b.out.length === 1);
    if (!out.length) return null;
    let best = null,
      bs = -1e9;
    const n = e.pts.length,
      a = e.pts[n - 2],
      b = e.pts[n - 1],
      h = Math.atan2(b[0] - a[0], b[1] - a[1]);
    for (const o of out) {
      const g = Math.atan2(o.pts[1][0] - o.pts[0][0], o.pts[1][1] - o.pts[0][1]),
        turn = Math.abs(((((g - h + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI);
      if (turn > 2.5) continue;
      const s = -turn * 0.7 - o.cls * 0.35 + this.r() * 1.8 - (c.type.kind === 'bus' ? o.cls * 2 : 0);
      if (s > bs) {
        bs = s;
        best = o;
      }
    }
    return best;
  }

  // look along the way: [x, z] some metres ahead, through the next street if needed
  ahead(c, d) {
    let e = c.edge,
      q = c.d + d;
    if (q <= e.len) return this.roads.at(e, q);
    if (!c.next) return this.roads.at(e, e.len);
    return this.roads.at(c.next, Math.min(q - e.len + 0.0, c.next.len));
  }

  update(dt, player, people, night) {
    const W = this.world;
    for (const c of this.cars) {
      const e = c.edge,
        dist = Math.hypot(c.x - player.x, c.z - player.z);
      if ((!c.next && e.len - c.d < 3) || dist > 330 || c.wait > 14) {
        this.spawn(c, player);
        if (c.y == null) c.y = W.base(c.x, c.z);
        continue;
      }
      let max = e.max * c.keen * (c.type.kind === 'bus' ? 0.8 : 1);
      const p1 = this.ahead(c, 5 + c.v * 0.35),
        p2 = this.ahead(c, 11 + c.v * 0.8),
        h1 = Math.atan2(p1[0] - c.x, p1[1] - c.z),
        h2 = Math.atan2(p2[0] - p1[0], p2[1] - p1[1]),
        bend = Math.abs(wrap(h2 - c.yaw));
      max = Math.min(max, 2.6 + 8.5 * Math.exp(-bend * 2.1) + (bend < 0.12 ? 4 : 0));
      let gap = 1e9;
      const left = e.len - c.d,
        front = c.type.front;
      const lead = (o, d) => {
        const g = d - front + o.type.back;
        if (g < gap) gap = g;
      };
      for (const o of e.cars) if (o !== c && o.d > c.d) lead(o, o.d - c.d);
      if (c.next && left < 26) for (const o of c.next.cars) if (o !== c) lead(o, left + o.d);
      const sn = Math.sin(c.yaw),
        cs = Math.cos(c.yaw);
      let blocked = false;
      for (const o of this.cars) {
        if (o === c || o.edge === e) continue;
        const dx = o.x - c.x,
          dz = o.z - c.z;
        if (dx * dx + dz * dz > 170) continue;
        const f = dx * sn + dz * cs,
          s = Math.abs(dx * cs - dz * sn);
        if (f > 0 && f < front + 9 && s < 1.9 + Math.abs(f) * 0.12) {
          const facing = Math.cos(o.yaw - c.yaw);
          if (facing < -0.4 && s > 1.1) continue;
          if (facing > 0.5 || c.i > o.i || c.wait > 5) {
            if (c.wait < 5) gap = Math.min(gap, f - front - o.type.len * 0.4);
          }
        }
      }
      const care = (x, z, m) => {
        const dx = x - c.x,
          dz = z - c.z;
        if (dx * dx + dz * dz > 330) return;
        const f = dx * sn + dz * cs,
          s = Math.abs(dx * cs - dz * sn);
        if (f > front - 0.6 && f < front + 4 + c.v * 1.15 && s < c.type.w + m) {
          gap = Math.min(gap, f - front - 1.1);
          blocked = true;
        }
      };
      if (Math.abs((player.y || 0) - (c.y || 0)) < 2.5) care(player.x, player.z, player.car ? 1.4 : 0.75);
      for (const o of this.avoid || [])
        if (o.type !== 'boat' && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < 400)
          for (const k of o.half > 1.5 ? [-0.7, 0, 0.7] : [0])
            care(o.x + Math.sin(o.yaw) * o.half * k, o.z + Math.cos(o.yaw) * o.half * k, o.w * 0.75);
      if (dist < 90) for (const q of people) if (!q.fixed) care(q.x, q.z, 0.3);
      if (gap < 1e8) max = Math.min(max, Math.max(0, (gap - 1.6) * 0.85));
      const acc = max > c.v ? 2.6 : -7.5;
      c.v = max > c.v ? Math.min(max, c.v + acc * dt) : Math.max(max, c.v + acc * dt);
      c.jam = c.v < 0.25 && blocked ? (c.jam || 0) + dt : 0; // somebody has left a car in the road
      if (c.jam > 9 && dist > 45) c.wait = 99;
      else c.wait = c.v < 0.25 && !blocked ? c.wait + dt : 0;
      if (blocked && c.v < 0.4 && dist < 9) {
        c.honk = (c.honk || 0) + dt;
        if (c.honk > 2.5) {
          c.honk = -6;
          this.onHonk && this.onHonk(c, dist);
        }
      }
      // drive: aim at a point ahead and let the nose follow
      const st = clamp(wrap(h1 - c.yaw), -0.62, 0.62);
      c.steer = lerp(c.steer, st, 1 - Math.exp(-9 * dt));
      c.yaw += clamp(wrap(h1 - c.yaw), -1, 1) * Math.min(1, dt * (0.5 + c.v * 0.42));
      c.d += c.v * dt;
      if (c.d > e.len && c.next) {
        e.cars.splice(e.cars.indexOf(c), 1);
        c.d -= e.len;
        c.edge = c.next;
        c.edge.cars.push(c);
        c.next = this.choose(c);
      }
      const q = this.roads.at(c.edge, c.d),
        k = 1 - Math.exp(-(2 + c.v * 0.6) * dt);
      c.x += Math.sin(c.yaw) * c.v * dt;
      c.z += Math.cos(c.yaw) * c.v * dt;
      c.x = lerp(c.x, q[0], k);
      c.z = lerp(c.z, q[1], k);
      const s2 = Math.sin(c.yaw),
        c2 = Math.cos(c.yaw),
        b = c.type.len * 0.32,
        hf = W.base(c.x + s2 * b, c.z + c2 * b),
        hb = W.base(c.x - s2 * b, c.z - c2 * b),
        y = (hf + hb) / 2;
      c.y = c.y == null ? y : lerp(c.y, y, 1 - Math.exp(-14 * dt));
      c.pitch = lerp(c.pitch, -Math.atan2(hf - hb, b * 2), 1 - Math.exp(-8 * dt));
      c.spin += (c.v * dt) / c.type.R;
      Object.assign(c.solid, { x: c.x, z: c.z, yaw: c.yaw, speed: c.v });
      const show = dist < 260;
      if (c.e.enabled !== show) c.e.enabled = show;
      if (!show) continue;
      const D = 180 / Math.PI;
      c.e.setPosition(c.x, c.y + 0.01, c.z);
      c.e.setEulerAngles(c.pitch * D, c.yaw * D, 0);
      const roll = clamp(c.steer * c.v * 0.012, -0.05, 0.05);
      c.body.setLocalEulerAngles(0, 0, c.type.kind === 'scooter' ? -c.steer * c.v * 4.5 : roll * D);
      if (dist < 90)
        c.ws.forEach((w, i) => {
          const [x, , z] = c.type.wheels[i];
          w.setLocalEulerAngles(0, 0, 0);
          if (z > 0) w.rotateLocal(0, c.steer * 28, 0);
          w.rotateLocal(c.spin * D, 0, 0);
          void x;
        });
    }
    const on = night > 0.12 ? 1 : 0;
    if (on !== this.lit) {
      this.lit = on;
      this.head.emissiveIntensity = on ? 5 : 0.12;
      this.tail.emissiveIntensity = on ? 1.6 : 0.1;
      this.head.update();
      this.tail.update();
    }
    this.drawBeams(on, player);
  }

  // at night: a glow at each lamp and a pool of light on the road
  beams() {
    const n = this.cars.length * 5,
      m = (this.bm = new pc.Mesh(this.app.graphicsDevice)),
      I = [],
      U = [],
      C = [];
    for (let i = 0; i < n; i++) {
      I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      U.push(-1, -1, 1, -1, 1, 1, -1, 1);
      const q = i % 5,
        c = q < 2 ? [255, 236, 200, 30] : q < 4 ? [255, 30, 18, 13] : [0, 0, 0, 0];
      for (let k = 0; k < 4; k++) C.push(...c);
    }
    this.bp = new Float32Array(n * 12);
    m.clear(true);
    m.setPositions(this.bp);
    m.setUvs(0, U);
    m.setColors32(new Uint8Array(C));
    m.setIndices(I);
    m.update();
    const mi = new pc.MeshInstance(m, Lights.material());
    mi.cull = false;
    this.be = new pc.Entity('beams');
    this.be.addComponent('render', { meshInstances: [mi], castShadows: false });
    this.app.root.addChild(this.be);
    const g = new pc.Mesh(this.app.graphicsDevice),
      G = [],
      N = this.cars.length;
    this.gp = new Float32Array(N * 12);
    for (let i = 0; i < N; i++) G.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2);
    const uv = [];
    for (let i = 0; i < N; i++) uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    g.clear(true);
    g.setPositions(this.gp);
    g.setUvs(0, uv);
    g.setIndices(G);
    g.update();
    this.gm = g;
    const mat = new pc.ShaderMaterial({
      uniqueName: 'Beam',
      attributes: { aPosition: pc.SEMANTIC_POSITION, aUv0: pc.SEMANTIC_TEXCOORD0 },
      vertexGLSL:
        'attribute vec3 aPosition; attribute vec2 aUv0; varying vec2 vUv; void main() { vUv = aUv0; gl_Position = matrix_viewProjection * vec4(aPosition, 1.0); gl_Position.z -= 0.0004 * gl_Position.w; }',
      fragmentGLSL:
        'precision highp float; varying vec2 vUv; uniform float uNight; void main() { float x = abs(vUv.x - 0.5) * 2.0, y = vUv.y, w = 0.42 + y * 0.58, a = smoothstep(w, w * 0.25, x) * smoothstep(0.0, 0.10, y) * pow(1.0 - y, 1.6); gl_FragColor = vec4(vec3(1.0, 0.90, 0.70) * a * 0.34 * uNight, 1.0); }',
    });
    mat.blendType = pc.BLEND_ADDITIVE;
    mat.depthWrite = false;
    mat.cull = pc.CULLFACE_NONE;
    const gi = new pc.MeshInstance(g, mat);
    gi.cull = false;
    const pools = new pc.Entity('beam pools');
    pools.addComponent('render', { meshInstances: [gi], castShadows: false });
    this.be.addChild(pools);
  }

  drawBeams(on, p) {
    this.be.enabled = !!on;
    if (!on) return;
    const P = this.bp,
      G = this.gp;
    this.cars.forEach((c, i) => {
      const s = Math.sin(c.yaw),
        k = Math.cos(c.yaw),
        T = c.type,
        vis = c.e.enabled,
        pt = (u, y, v) => [c.x + u * k + v * s, c.y + y - v * Math.sin(c.pitch), c.z - u * s + v * k];
      const L =
        T.kind === 'scooter'
          ? [
              [0, T.eye, T.front],
              [0, T.eye, T.front],
              [0, T.tail, T.back],
              [0, T.tail, T.back],
            ]
          : [
              [T.w * 0.7, T.eye - 0.02, T.front],
              [-T.w * 0.7, T.eye - 0.02, T.front],
              [T.w * 0.74, T.tail, T.back],
              [-T.w * 0.74, T.tail, T.back],
            ];
      for (let q = 0; q < 5; q++) {
        const o = vis && q < 4 ? pt(...L[q]) : [0, -99, 0],
          facing = q < 2 ? (p.x - c.x) * s + (p.z - c.z) * k > -1 : (p.x - c.x) * s + (p.z - c.z) * k < 1;
        for (let v = 0; v < 4; v++) {
          const b = (i * 5 + q) * 12 + v * 3;
          P[b] = o[0];
          P[b + 1] = facing ? o[1] : -99;
          P[b + 2] = o[2];
        }
      }
      const W = this.world,
        b = i * 12;
      [
        [-1.7, 0.4],
        [1.7, 0.4],
        [3.4, 13],
        [-3.4, 13],
      ].forEach(([u, v], q) => {
        const x = c.x + u * k + (T.front + v) * s,
          z = c.z - u * s + (T.front + v) * k;
        G[b + q * 3] = x;
        G[b + q * 3 + 1] = vis ? (W.wallAt(x, z) != null ? c.y : W.base(x, z)) + 0.05 : -99;
        G[b + q * 3 + 2] = z;
      });
    });
    this.bm.setPositions(P);
    this.bm.update();
    this.gm.setPositions(G);
    this.gm.update();
  }
}
const wrap = (a) => ((((a + Math.PI) % 6.283185307) + 6.283185307) % 6.283185307) - Math.PI;
