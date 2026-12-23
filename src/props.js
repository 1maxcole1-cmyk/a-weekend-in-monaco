import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, canvasTex, clamp, lin, makeMaterial, blocks, mulberry32 } from './kit.js';
import { grime, matte } from './materials.js';
import { AREA } from './ground.js';

// Trees, lamps, parked cars, scooters, benches and flags
export function makeProps(app, world, reflect, keepClear) {
  const root = new pc.Entity('Props'),
    hf = (x, z) => world.ground(x, z),
    used = keepClear.map((k) => [k[0], k[1], k[2]]);
  const clear = (x, z, m) => used.every((u) => (u[0] - x) ** 2 + (u[1] - z) ** 2 > (m + u[2]) ** 2);
  const onLand = (x, z, m) => world.sdf(world.land, x, z) > m && world.sdf(world.building, x, z) < -m && world.sdf(world.pool, x, z) < -m;
  const leaf = canvasTex(
    app,
    1024,
    512,
    (g, w, h) => {
      const r = mulberry32(9);
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 520; i++) {
        const a = r() * 6.283,
          d = Math.pow(r(), 0.6) * 215,
          x = 256 + Math.cos(a) * d,
          y = 256 + Math.sin(a) * d,
          l = 13 + r() * 17,
          t = 0.55 + r() * 0.6;
        g.save();
        g.translate(x, y);
        g.rotate(r() * 6.283);
        g.fillStyle = 'rgb(' + [84 * t, 104 * t, 52 * t].map(Math.round) + ')';
        g.beginPath();
        g.ellipse(0, 0, l, l * 0.42, 0, 0, 7);
        g.fill();
        g.restore();
      }
      g.strokeStyle = 'rgb(96,104,52)';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(768, 508);
      g.lineTo(768, 6);
      g.stroke();
      for (let y = 12; y < 480; y += 9) {
        const L = 215 * Math.sin(Math.PI * Math.min(1, 0.12 + (y / 480) * 0.86));
        for (const s of [-1, 1]) {
          const t = 0.6 + r() * 0.55;
          g.strokeStyle = 'rgb(' + [88 * t, 116 * t, 52 * t].map(Math.round) + ')';
          g.lineWidth = 9;
          g.beginPath();
          g.moveTo(768, y + 22);
          g.quadraticCurveTo(768 + s * L * 0.6, y + 14, 768 + s * L, y - 16 + r() * 34);
          g.stroke();
        }
      }
    },
    false,
  );
  const TL = new MB(),
    TB = new MB();
  const r = mulberry32(77);
  const card = (c, n, s, col, cx, cy, cz) => {
    const u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [n[2], 0, -n[0]],
      l = Math.hypot(...u);
    u[0] /= l;
    u[2] /= l;
    const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]],
      a = r() * 6.28,
      ca = Math.cos(a) * s,
      sa = Math.sin(a) * s,
      p = [],
      b = TL.count;
    for (const [x, y, uu, vv] of [
      [-1, -1, 0, 1],
      [1, -1, 0.5, 1],
      [1, 1, 0.5, 0],
      [-1, 1, 0, 0],
    ]) {
      const X = x * ca - y * sa,
        Y = x * sa + y * ca,
        q = [c[0] + u[0] * X + v[0] * Y, c[1] + u[1] * X + v[1] * Y, c[2] + u[2] * X + v[2] * Y],
        m = [q[0] - cx, q[1] - cy + 0.4, q[2] - cz],
        ml = Math.hypot(...m) || 1;
      TL._v(q[0], q[1], q[2], m[0] / ml, m[1] / ml, m[2] / ml, col, uu, vv);
    }
    TL.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  const crown = (x, y, z, rx, ry, n, s, t) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283,
        e = Math.asin(r() * 1.7 - 0.7),
        d = 0.72 + r() * 0.3,
        nx = Math.cos(e) * Math.cos(a),
        ny = Math.sin(e),
        nz = Math.cos(e) * Math.sin(a),
        k = 0.62 + 0.38 * (ny * 0.5 + 0.5) + (r() - 0.5) * 0.2,
        jx = nx + (r() - 0.5) * 0.9,
        jy = ny + (r() - 0.5) * 0.9,
        jz = nz + (r() - 0.5) * 0.9,
        jl = Math.hypot(jx, jy, jz) || 1;
      card(
        [x + nx * rx * d, y + ny * ry * d, z + nz * rx * d],
        [jx / jl, jy / jl, jz / jl],
        s * (0.8 + r() * 0.4),
        t.map((v) => Math.min(255, v * k)),
        x,
        y - ry * 0.4,
        z,
      );
    }
  };
  const tree = (x, z, kind, h) => {
    const y = hf(x, z),
      br = [84, 68, 54];
    if (kind === 'palm') {
      const tx = x + (r() - 0.5) * 0.8,
        tz = z + (r() - 0.5) * 0.8,
        ty = y + h;
      TB.tube([x, y - 0.3, z], [tx, ty, tz], 0.24, [98, 84, 66], 8, 0.17);
      for (let f = 0; f < 17; f++) {
        const a = (f / 17) * 6.283 + r() * 0.3,
          up = f % 3 === 0 ? 1.1 : f % 3 === 1 ? 0.45 : -0.2,
          L = 2.9 + r() * 0.8,
          W2 = 0.75,
          S2 = 4;
        let q = [tx, ty, tz],
          pr = null;
        const c = [215, 215, 200].map((v) => v * (0.75 + r() * 0.3));
        for (let k = 0; k <= S2; k++) {
          const t = k / S2,
            R2 = L * t,
            yy = ty + up * t * 1.6 - 2.5 * t * t,
            px2 = tx + Math.cos(a) * R2,
            pz = tz + Math.sin(a) * R2,
            sx = -Math.sin(a) * W2,
            sz = Math.cos(a) * W2,
            cur = [[px2 - sx, yy - 0.12, pz - sz], [px2 + sx, yy - 0.12, pz + sz], 1 - t];
          if (pr) {
            const b = TL.count;
            for (const [v, u] of [
              [pr[0], 0.5],
              [pr[1], 1],
              [cur[1], 1],
              [cur[0], 0.5],
            ])
              TL._v(v[0], v[1], v[2], Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4, c, u, v === pr[0] || v === pr[1] ? pr[2] : cur[2]);
            TL.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
          }
          pr = cur;
        }
      }
    } else if (kind === 'pine') {
      TB.tube([x, y - 0.3, z], [x + 0.4, y + h * 0.8, z + 0.3], 0.26, br, 8, 0.16);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + r();
        TB.tube([x + 0.3, y + h * 0.6, z + 0.2], [x + Math.cos(a) * 2, y + h * 0.88, z + Math.sin(a) * 2], 0.1, br, 5, 0.05);
      }
      crown(x + 0.4, y + h * 0.92, z + 0.3, h * 0.36, h * 0.11, 62, 1.0, [196, 220, 170]);
    } else if (kind === 'bush') crown(x, y + h * 0.35, z, h * 0.6, h * 0.5, 16, h * 0.34, [205, 225, 175]);
    else {
      TB.tube([x, y - 0.3, z], [x, y + h * 0.5, z], 0.2, br, 8, 0.14);
      const T = [196, 208, 160].map((v) => v * (0.85 + r() * 0.25));
      crown(x, y + h * 0.7, z, h * 0.24, h * 0.27, 34, 1.15, T);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + r() * 1.2,
          d = h * (0.13 + r() * 0.08);
        crown(
          x + Math.cos(a) * d,
          y + h * (0.54 + r() * 0.2),
          z + Math.sin(a) * d,
          h * 0.17,
          h * 0.15,
          15,
          1.0,
          T.map((v) => v * (0.9 + r() * 0.2)),
        );
      }
    }
  };

  const M = new MB(),
    C = new MB();
  let nc = 0,
    ns = 0,
    nl = 0,
    nt = 0;
  const KINDS = [
    [
      [-2.1, 0.72, 0.44, 0.74, 0.74, 0.62],
      [-1.95, 0.85, 0.28, 0.92, 0.92, 0.7],
      [-1.35, 0.9, 0.2, 0.96, 1.2, 0.58],
      [-0.75, 0.9, 0.2, 0.95, 1.44, 0.58],
      [0.25, 0.9, 0.2, 0.94, 1.45, 0.59],
      [0.95, 0.9, 0.2, 0.93, 1.05, 0.68],
      [1.35, 0.89, 0.21, 0.89, 0.89, 0.74],
      [1.85, 0.82, 0.26, 0.76, 0.76, 0.66],
      [2.08, 0.66, 0.36, 0.58, 0.58, 0.54],
    ],
    [
      [-1.76, 0.7, 0.46, 0.82, 0.82, 0.6],
      [-1.68, 0.82, 0.28, 0.98, 1.28, 0.56],
      [-1.1, 0.84, 0.2, 0.98, 1.5, 0.6],
      [0.2, 0.84, 0.2, 0.96, 1.5, 0.61],
      [0.95, 0.84, 0.2, 0.95, 1.05, 0.68],
      [1.25, 0.82, 0.22, 0.9, 0.9, 0.7],
      [1.6, 0.74, 0.28, 0.76, 0.76, 0.6],
      [1.76, 0.6, 0.38, 0.6, 0.6, 0.5],
    ],
    [
      [-2.32, 0.82, 0.42, 0.92, 0.92, 0.7],
      [-2.22, 0.94, 0.3, 1.1, 1.6, 0.7],
      [-1.3, 0.97, 0.24, 1.1, 1.78, 0.72],
      [0.3, 0.97, 0.24, 1.08, 1.76, 0.72],
      [1.05, 0.97, 0.24, 1.06, 1.2, 0.78],
      [1.4, 0.95, 0.25, 1.03, 1.03, 0.8],
      [2.05, 0.88, 0.32, 0.9, 0.9, 0.72],
      [2.28, 0.72, 0.44, 0.72, 0.72, 0.6],
    ],
  ].map((K) => {
    const o = [],
      n = 3,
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
              0.5 *
              (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
            return clamp(v, Math.min(b[q], c[q]) - 0.015, Math.max(b[q], c[q]) + 0.015);
          }),
        );
      }
    o.push(K[K.length - 1]);
    return o;
  });
  const smooth = (m, from) => {
    const H = new Map();
    for (let v = from; v < m.count; v++) {
      const k = Math.round(m.p[v * 3] * 400) + ',' + Math.round(m.p[v * 3 + 1] * 400) + ',' + Math.round(m.p[v * 3 + 2] * 400);
      (H.get(k) || H.set(k, []).get(k)).push(v);
    }
    const N2 = m.n.slice(from * 3);
    for (const L of H.values())
      for (const v of L) {
        let x = 0,
          y = 0,
          z = 0;
        const a = (v - from) * 3;
        for (const w of L) {
          const b = (w - from) * 3;
          if (N2[a] * N2[b] + N2[a + 1] * N2[b + 1] + N2[a + 2] * N2[b + 2] > 0.55) {
            x += N2[b];
            y += N2[b + 1];
            z += N2[b + 2];
          }
        }
        const l = Math.hypot(x, y, z) || 1;
        m.n[v * 3] = x / l;
        m.n[v * 3 + 1] = y / l;
        m.n[v * 3 + 2] = z / l;
      }
  };
  const COL = [
    [232, 232, 230],
    [24, 25, 28],
    [128, 132, 138],
    [60, 64, 70],
    [196, 198, 202],
    [150, 22, 26],
    [22, 44, 92],
    [20, 62, 44],
    [210, 200, 178],
    [88, 20, 30],
  ];
  const car = (x, z, yaw, kind, col) => {
    const y = hf(x, z),
      K = KINDS[kind],
      cs = Math.cos(yaw),
      sn = Math.sin(yaw),
      P = (a, b, c) => [x + a * cs + c * sn, y + b, z - a * sn + c * cs],
      gl = [13, 16, 20],
      from = C.count;
    const ring = (k) => [
      [k[1] * 0.93, k[2]],
      [k[1] * 1.0, k[2] + (k[3] - k[2]) * 0.42],
      [k[1] * 0.985, k[3] - (k[3] - k[2]) * 0.16],
      [k[1] * 0.9, k[3]],
    ];
    for (let i = 0; i < K.length - 1; i++) {
      const a = K[i],
        b = K[i + 1],
        A = ring(a),
        B = ring(b),
        cab = a[4] - a[3] > 0.05 || b[4] - b[3] > 0.05,
        slope = Math.abs(b[4] - a[4]) / (b[0] - a[0]);
      for (const s of [1, -1]) {
        const q = (u, v, c) => {
          const p = [P(s * u[0][0], u[0][1], a[0]), P(s * v[0][0], v[0][1], b[0]), P(s * v[1][0], v[1][1], b[0]), P(s * u[1][0], u[1][1], a[0])];
          s > 0 ? C.quad(p[1], p[0], p[3], p[2], c) : C.quad(p[0], p[1], p[2], p[3], c);
        };
        for (let k = 0; k < 3; k++) q([A[k], A[k + 1]], [B[k], B[k + 1]], k ? col : col.map((v) => v * 0.8));
        if (cab)
          q(
            [
              [a[1] * 0.9, a[3]],
              [a[5], a[4]],
            ],
            [
              [b[1] * 0.9, b[3]],
              [b[5], b[4]],
            ],
            i === 10 || (slope > 0.9 && i < 5) ? col : gl,
          );
      }
      const wa = cab ? a[5] : a[1] * 0.9,
        wb = cab ? b[5] : b[1] * 0.9,
        ya = cab ? a[4] : a[3],
        yb = cab ? b[4] : b[3];
      C.quad(P(wa, ya, a[0]), P(-wa, ya, a[0]), P(-wb, yb, b[0]), P(wb, yb, b[0]), cab && slope > 0.3 ? gl : col);
    }
    smooth(C, from);
    const e = K[K.length - 1],
      t = K[0];
    C.quad(P(e[1], e[2], e[0]), P(-e[1], e[2], e[0]), P(-e[1] * 0.9, e[3], e[0]), P(e[1] * 0.9, e[3], e[0]), [22, 24, 27]);
    C.quad(
      P(-t[1], t[2], t[0]),
      P(t[1], t[2], t[0]),
      P(t[1] * 0.9, t[3], t[0]),
      P(-t[1] * 0.9, t[3], t[0]),
      col.map((v) => v * 0.7),
    );
    for (const s of [1, -1]) {
      const f = K[K.length - 3],
        h = K[2];
      C.quad(
        P(s * f[1] * 0.96, f[3] - 0.2, f[0] + 0.06),
        P(s * e[1] * 0.5, e[3] - 0.07, e[0] + 0.02),
        P(s * e[1] * 0.5, e[3] + 0.04, e[0] - 0.02),
        P(s * f[1] * 0.93, f[3] - 0.06, f[0]),
        [226, 230, 234],
      );
      C.quad(
        P(s * h[1] * 0.99, h[3] - 0.28, h[0]),
        P(s * t[1] * 0.72, t[3] - 0.14, t[0] - 0.015),
        P(s * t[1] * 0.72, t[3] - 0.02, t[0] - 0.015),
        P(s * h[1] * 0.97, h[3] - 0.1, h[0]),
        [120, 8, 10],
      );
    }
    const wz = e[0] * 0.66,
      w = 0.9 * (kind === 2 ? 1.08 : kind === 1 ? 0.94 : 1);
    for (const zz of [wz, -wz])
      for (const s of [1, -1]) {
        const disc = (o, R, c, k = 12, c2 = c) => {
          const h = P(s * o, 0.33, zz);
          for (let q = 0; q < k; q++) {
            const a0 = (q / k) * 6.283,
              a1 = ((q + 1) / k) * 6.283;
            M.tri(
              h,
              P(s * o, 0.33 + Math.sin(a0) * R, zz + Math.cos(a0) * R),
              P(s * o, 0.33 + Math.sin(a1) * R, zz + Math.cos(a1) * R),
              q % 2 ? c : c2,
            );
          }
        };
        disc(w + 0.004, 0.39, [9, 9, 10]);
        M.tube(P(s * (w - 0.2), 0.33, zz), P(s * (w + 0.02), 0.33, zz), 0.325, [18, 18, 19], 14);
        disc(w + 0.022, 0.325, [20, 20, 21]);
        disc(w + 0.03, 0.215, [142, 145, 150], 10, [70, 72, 76]);
      }
    M.box(x, y + 0.2, z, w * 1.6, 0.12, wz * 3.1, [10, 10, 11], yaw);
  };
  const scooter = (x, z, yaw, col) => {
    const y = hf(x, z),
      cs = Math.cos(yaw),
      sn = Math.sin(yaw),
      P = (a, b, c) => [x + a * cs + c * sn, y + b, z - a * sn + c * cs],
      B = (a, b, c, sx, sy, sz, k) => {
        const p = P(a, b, c);
        C.box(p[0], p[1], p[2], sx, sy, sz, k, yaw);
      };
    for (const q of [-0.62, 0.62]) M.tube(P(-0.06, 0.24, q), P(0.06, 0.24, q), 0.24, [18, 18, 19], 10);
    B(0, 0.5, -0.5, 0.3, 0.34, 0.72, col);
    B(0, 0.36, 0.08, 0.32, 0.08, 0.6, [30, 30, 32]);
    B(0, 0.72, -0.42, 0.26, 0.12, 0.7, [22, 22, 24]);
    C.quad(P(-0.2, 0.36, 0.42), P(0.2, 0.36, 0.42), P(0.13, 0.95, 0.5), P(-0.13, 0.95, 0.5), col);
    M.tube(P(0, 0.3, 0.62), P(0, 1.02, 0.46), 0.035, [60, 60, 62], 6);
    M.tube(P(-0.32, 1.03, 0.45), P(0.32, 1.03, 0.45), 0.02, [30, 30, 30], 5);
    C.quad(P(-0.17, 1, 0.52), P(0.17, 1, 0.52), P(0.13, 1.36, 0.4), P(-0.13, 1.36, 0.4), [60, 70, 80]);
  };
  const lamp = (x, z, dx, dz) => {
    const y = hf(x, z),
      G = [44, 50, 48];
    M.tube([x, y - 0.2, z], [x, y + 0.9, z], 0.11, G, 8, 0.09);
    M.tube([x, y + 0.9, z], [x, y + 7.2, z], 0.07, G, 8, 0.05);
    let p = [x, y + 7.2, z];
    for (let k = 1; k <= 5; k++) {
      const a = (k / 5) * 1.45,
        q = [x + dx * 1.7 * Math.sin(a), y + 7.2 + 0.8 * (1 - Math.cos(a)) * 1.1, z + dz * 1.7 * Math.sin(a)];
      M.tube(p, q, 0.045, G, 6);
      p = q;
    }
    M.box(p[0], p[1] - 0.05, p[2], 0.3, 0.1, 0.62, G, Math.atan2(dx, dz));
    C.box(p[0], p[1] - 0.11, p[2], 0.22, 0.03, 0.5, [250, 240, 214], Math.atan2(dx, dz));
    nl++;
  };
  const flag = (x, z, dx, dz, k) => {
    const y = hf(x, z);
    M.tube([x, y - 0.2, z], [x, y + 8.5, z], 0.05, [206, 208, 210], 7, 0.035);
    const F = [
        [200, 24, 34],
        [240, 240, 238],
      ],
      n = 6;
    for (let a = 0; a < n; a++)
      for (let b = 0; b < 2; b++) {
        const pt = (u, v) => {
          const w = Math.sin(u * 5 + k) * 0.16 * u;
          return [x + dx * (u * 1.9 + 0.05) - dz * w, y + 8.4 - v * 1.25 - u * 0.18, z + dz * (u * 1.9 + 0.05) + dx * w];
        };
        M.quad(pt(a / n, (b + 1) / 2), pt((a + 1) / n, (b + 1) / 2), pt((a + 1) / n, b / 2), pt(a / n, b / 2), F[b]);
      }
  };
  const solid = (x, z, rad, top) => {
    if (Math.abs(x) < 460 && Math.abs(z) < 460) world.solids.push({ x, z, r: rad, top: hf(x, z) + top });
  };
  const plant = (x, z, kind, h) => {
    tree(x, z, kind, h);
    used.push([x, z, 1]);
    solid(x, z, 0.3, 4);
    nt++;
  };
  const inArea = (x, z) => x > AREA.x0 && x < AREA.x1 && z > AREA.z0 && z < AREA.z1;

  // real trees from the map, then palms along the port
  for (const [x, z] of world.map.trees) {
    if (!onLand(x, z, 0.5) || world.sdf(world.road, x, z) > -0.4 || !clear(x, z, 1)) continue;
    plant(x, z, x < -100 && Math.abs(z) < 260 ? 'palm' : r() < 0.35 ? 'pine' : 'round', 6 + r() * 4);
  }
  const roads = world.map.roads.map(([w, cls, lanes, oneway, f]) => {
    const P = [];
    for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]);
    return { w, cls, P };
  });
  const along = (step, off, fn) => {
    for (const { w, cls, P } of roads)
      for (const side of [1, -1]) {
        let s = step * 0.4;
        for (let i = 0; i < P.length - 1; i++) {
          const a = P[i],
            b = P[i + 1],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 0.1) continue;
          const dx = (b[0] - a[0]) / l,
            dz = (b[1] - a[1]) / l;
          while (s < l) {
            const o = (w / 2 + off) * side,
              x = a[0] + dx * s - dz * o,
              z = a[1] + dz * s + dx * o;
            if (inArea(x, z)) fn(x, z, dx, dz, side, cls, w);
            s += step;
          }
          s -= l;
        }
      }
  };
  along(13, 1.9, (x, z, dx, dz, side, cls) => {
    if (cls > 1 || !onLand(x, z, 1.2) || world.sdf(world.road, x, z) > -1 || !clear(x, z, 4) || r() < 0.15) return;
    plant(x, z, hf(x, z) < 9 ? 'palm' : 'round', 7 + r() * 2.5);
  });
  along(26, 0.75, (x, z, dx, dz, side, cls) => {
    if (cls > 3 || !onLand(x, z, 0.6) || world.sdf(world.road, x, z) > -0.4 || !clear(x, z, 1.2)) return;
    lamp(x, z, dz * side, -dx * side);
    used.push([x, z, 0.4]);
    solid(x, z, 0.16, 7);
  });
  along(6, -1.15, (x, z, dx, dz, side, cls, w) => {
    // parked by the kerb
    if (cls < 1 || w < 5.6 || side < 0 || r() < 0.35 || !clear(x, z, 2.6) || world.sdf(world.road, x, z) < 0.7 || !onLand(x, z, 1.4)) return;
    const e = 2;
    if (Math.abs(hf(x + dx * e, z + dz * e) - hf(x - dx * e, z - dz * e)) > 0.45) return;
    const yaw = Math.atan2(dx, dz) + (r() < 0.5 ? Math.PI : 0),
      k = r();
    used.push([x, z, 2.2]);
    if (r() < 0.16) {
      for (let q = 0; q < 5; q++) {
        const u = (q - 2) * 0.85;
        scooter(x + dx * u, z + dz * u, yaw + 1.35, COL[Math.floor(r() * COL.length)]);
        ns++;
      }
    } else {
      car(x, z, yaw, k < 0.5 ? 0 : k < 0.78 ? 1 : 2, COL[Math.floor(r() * COL.length)]);
      nc++;
    }
    for (const u of [-1.1, 0, 1.1]) world.solids.push({ x: x + dx * u, z: z + dz * u, r: 0.95, top: hf(x, z) + 1.3 });
  });
  // hedges and pines on the green bits
  for (let i = 0; i < 2600; i++) {
    const x = AREA.x0 + r() * (AREA.x1 - AREA.x0),
      z = AREA.z0 + r() * (AREA.z1 - AREA.z0);
    if (world.sdf(world.green, x, z) < 0.7 || !onLand(x, z, 0.8) || !clear(x, z, 1.5)) continue;
    const k = r();
    if (k < 0.12) plant(x, z, 'pine', 7 + r() * 5);
    else if (k < 0.24) plant(x, z, 'round', 5 + r() * 4);
    else {
      tree(x, z, 'bush', 1.3 + r() * 1.5);
      used.push([x, z, 0.8]);
    }
  }
  // benches look at the sea
  const seats = [];
  for (const [bx, bz, dir] of world.map.benches) {
    if (!inArea(bx, bz) || !onLand(bx, bz, 0.8) || !clear(bx, bz, 0.7)) continue;
    let yaw = dir >= 0 ? Math.PI - (dir * Math.PI) / 180 : null;
    if (yaw == null) {
      let best = 1e9;
      for (let a = 0; a < 6.28; a += 0.39) {
        const v = world.base(bx + Math.sin(a) * 14, bz + Math.cos(a) * 14) + world.sdf(world.land, bx + Math.sin(a) * 9, bz + Math.cos(a) * 9);
        if (v < best) {
          best = v;
          yaw = a;
        }
      }
    }
    const y = hf(bx, bz),
      cs = Math.cos(yaw),
      sn = Math.sin(yaw),
      wood = [138, 98, 62];
    for (const o of [-0.14, 0, 0.14]) M.box(bx + sn * o, y + 0.45, bz + cs * o, 1.7, 0.035, 0.11, wood, yaw);
    for (const h of [0.62, 0.78]) M.box(bx - sn * 0.24, y + h, bz - cs * 0.24, 1.7, 0.11, 0.035, wood, yaw);
    for (const o of [-0.7, 0.7]) M.box(bx + cs * o, y + 0.22, bz - sn * o, 0.06, 0.45, 0.42, [50, 54, 52], yaw);
    used.push([bx, bz, 1]);
    seats.push({ x: bx, z: bz, yaw, y });
    solid(bx, bz, 0.55, 0.9);
  }
  // flags along the promenade
  for (let q = 0; q < 14; q++) {
    const z = -150 + q * 24,
      x = -128 + Math.sin(q) * 1.5;
    for (const X of [x, x - 6, x + 8])
      if (onLand(X, z, 1.2) && world.sdf(world.road, X, z) < -1 && clear(X, z, 1)) {
        flag(X, z, 0.3, 0.95, q);
        used.push([X, z, 0.4]);
        solid(X, z, 0.12, 8);
        break;
      }
  }

  const both = [pc.LAYERID_WORLD, reflect.id],
    mt = makeMaterial({ map: leaf, gloss: 0.12 });
  mt.opacityMap = leaf;
  mt.opacityMapChannel = 'a';
  mt.alphaTest = 0.4;
  mt.alphaToCoverage = true;
  mt.twoSidedLighting = false;
  mt.update();
  for (const [n, m, t, o, l] of [
    ['leaves', TL, mt, { uv: true, castShadows: true }, both],
    ['trunks', lin(TB), matte({ gloss: 0.15 }), { castShadows: true }, both],
    ['cars', lin(C), makeMaterial({ gloss: 0.86, clearCoat: true, metal: 0.15 }), { castShadows: true }, null],
    ['street', lin(M), matte({ gloss: 0.4 }), { castShadows: true }, null],
  ]) {
    if (!m.count) continue;
    const e = blocks(app, n, m, t, l ? { ...o, layers: l } : o);
    root.addChild(e);
  }
  return { root, seats, info: { trees: nt, cars: nc, scooters: ns, lamps: nl, benches: seats.length } };
}
