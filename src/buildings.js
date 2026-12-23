import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, canvasTex, clamp, earcut2, lin, meshEntity, mulberry32, pointInPoly } from './kit.js';
import { grime, matte, skin } from './materials.js';

// The streets you are most likely to walk. Buildings facing them get real windows, shutters, balconies and shop fronts
const ROUTE = [
  [
    [-190, -222],
    [-213, -180],
    [-218, -88],
    [-218, 12],
    [-193, 122],
    [-138, 252],
    [-48, 282],
    [102, 252],
    [282, 212],
    [382, 142],
    [582, -98],
  ],
  [
    [-190, -222],
    [-148, -203],
    [32, -223],
    [222, -243],
    [422, -288],
  ],
  [
    [-190, -222],
    [-68, -252],
    [102, -290],
    [222, -338],
    [250, -390],
    [300, -430],
  ],
];
const DETAIL = 62;

const routePoints = [];
for (const L of ROUTE)
  for (let i = 0; i < L.length - 1; i++) {
    const [a, b] = [L[i], L[i + 1]],
      k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 8);
    for (let q = 0; q < k; q++) routePoints.push([a[0] + ((b[0] - a[0]) * q) / k, a[1] + ((b[1] - a[1]) * q) / k]);
  }
export function nearRoute(x, z) {
  let b = 1e12,
    bx = 0,
    bz = 0;
  for (const p of routePoints) {
    const d = (p[0] - x) ** 2 + (p[1] - z) ** 2;
    if (d < b) {
      b = d;
      bx = p[0];
      bz = p[1];
    }
  }
  return [Math.sqrt(b), bx, bz];
}

const SHUTTERS = [
    [70, 92, 78],
    [86, 104, 122],
    [120, 84, 60],
    [150, 156, 150],
    [60, 78, 96],
    [168, 160, 146],
  ],
  AWNINGS = [
    [150, 40, 36],
    [40, 78, 66],
    [36, 58, 92],
    [206, 190, 160],
    [60, 60, 64],
  ];
const PALETTE = {
  // rock, port, casino, hill
  0: [
    [236, 208, 160],
    [232, 190, 142],
    [226, 172, 142],
    [238, 224, 196],
    [214, 160, 124],
  ],
  1: [
    [236, 208, 160],
    [232, 190, 142],
    [226, 172, 142],
    [238, 224, 196],
    [222, 196, 150],
    [240, 214, 178],
    [214, 160, 124],
  ],
  2: [
    [240, 226, 196],
    [244, 234, 214],
    [234, 214, 180],
    [246, 240, 228],
  ],
  3: [
    [238, 222, 190],
    [236, 210, 168],
    [228, 192, 150],
    [242, 232, 212],
    [220, 172, 136],
    [232, 200, 160],
  ],
};
const MODERN = [
  [236, 224, 200],
  [226, 206, 176],
  [240, 236, 226],
  [214, 190, 160],
  [232, 214, 190],
  [206, 184, 166],
];

export function makeBuildings(app, world, reflect) {
  const dev = app.graphicsDevice,
    root = new pc.Entity('Buildings'),
    hf = (x, z) => world.ground(x, z);
  const W = new MB(),
    X = new MB(),
    R = new MB(),
    F = new MB(),
    L = new MB(),
    A = new MB(),
    Q = new MB();
  let nw = 0;
  world.map.b.forEach(([height, kind, zone, flat], id) => {
    const r = mulberry32(id * 7919 + 13),
      P = [];
    for (let i = 0; i < flat.length; i += 2) P.push([flat[i], flat[i + 1]]);
    const B = {
      A: Math.abs(
        P.reduce((s, p, i) => {
          const q = P[(i + 1) % P.length];
          return s + p[0] * q[1] - q[0] * p[1];
        }, 0) / 2,
      ),
    };
    let lo = 1e9,
      hi = -1e9;
    for (const p of P) {
      const h = hf(p[0], p[1]);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    const y1 = Math.max(lo + height, hi + 3.4),
      H = y1 - lo,
      cx = P.reduce((q, p) => q + p[0], 0) / P.length,
      cz = P.reduce((q, p) => q + p[1], 0) / P.length,
      close = Math.hypot(cx, cz) < 620;
    const casino = kind === 3,
      modern = kind === 0 && (H > (zone === 2 ? 38 : zone === 1 ? 24 : 27) || (zone === 3 && H > 13 && r() < 0.4)),
      fl = modern ? 3.05 : 3.45,
      bay = modern ? 3.6 : 3.15;
    const pal = modern ? MODERN : PALETTE[zone],
      tone = 0.74 + r() * 0.13,
      col = pal[Math.floor(r() * pal.length)].map((v) => v * tone);
    const rc = casino ? [104, 146, 130] : [150 + r() * 30, 146 + r() * 26, 138 + r() * 20],
      red = !casino && !modern && r() < (zone === 2 ? 0.3 : 0.72);
    const sh = SHUTTERS[Math.floor(r() * SHUTTERS.length)],
      aw = AWNINGS[Math.floor(r() * AWNINGS.length)],
      trim = col.map((v) => Math.min(250, v * 1.12)),
      hasSh = !modern && r() < 0.75,
      glassRail = modern && r() < 0.5,
      shop = r() < 0.7;
    const ga = lo - 1.5,
      nf = Math.max(1, Math.round((y1 - lo - 0.4) / fl)),
      fh = (y1 - lo - 0.4) / nf;
    if (kind === 1) {
      // just a roof on posts
      const T = earcut2(P),
        s0 = F.count;
      for (const p of P) F._v(p[0], y1, p[1], 0, 1, 0, [206, 202, 194]);
      for (let i = 0; i < T.length; i += 3) F.i.push(s0 + T[i], s0 + T[i + 2], s0 + T[i + 1]);
      P.forEach((a, i) => {
        const b = P[(i + 1) % P.length];
        F.quad([b[0], y1 - 0.35, b[1]], [a[0], y1 - 0.35, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [222, 218, 210]);
        if (i % 2 === 0) F.tube([a[0], lo - 0.5, a[1]], [a[0], y1, a[1]], 0.12, [180, 180, 178], 8);
      });
      return;
    }
    for (let e = 0; e < P.length; e++) {
      const a = P[e],
        b = P[(e + 1) % P.length],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        len = Math.hypot(dx, dz);
      if (len < 0.1) continue;
      const ex = -dx / len,
        ez = -dz / len,
        nx = dz / len,
        nz = -dx / len;
      const at = (s, y, o) => [b[0] + ex * s + nx * o, y, b[1] + ez * s + nz * o],
        rect = (m, s0, y0, s1, yy, o, c, uv) =>
          m.quad(
            at(s0, y0, o),
            at(s1, y0, o),
            at(s1, yy, o),
            at(s0, yy, o),
            c,
            uv || [
              [s0 / 3, y0 / 3],
              [s1 / 3, y0 / 3],
              [s1 / 3, yy / 3],
              [s0 / 3, yy / 3],
            ],
          );
      const slab = (m, s0, y0, s1, yy, o0, o1, c) => {
        rect(m, s0, y0, s1, yy, o1, c);
        m.quad(at(s0, yy, o1), at(s1, yy, o1), at(s1, yy, o0), at(s0, yy, o0), c);
        m.quad(at(s0, y0, o0), at(s1, y0, o0), at(s1, y0, o1), at(s0, y0, o1), c);
        m.quad(at(s0, y0, o0), at(s0, y0, o1), at(s0, yy, o1), at(s0, yy, o0), c);
        m.quad(at(s1, y0, o1), at(s1, y0, o0), at(s1, yy, o0), at(s1, yy, o1), c);
      };
      const mx = (a[0] + b[0]) / 2,
        mz = (a[1] + b[1]) / 2,
        [dt, px, pz] = nearRoute(mx, mz),
        face = ((px - mx) * nx + (pz - mz) * nz) / (dt || 1),
        rich = kind === 0 && dt < DETAIL && face > -0.1 && len > 2.2,
        n = rich ? Math.max(1, Math.round((len - 0.8) / bay)) : 0,
        gy = Math.min(...[0.1, 0.3, 0.5, 0.7, 0.9].map((t) => hf(a[0] + dx * t + nx * 1.2, a[1] + dz * t + nz * 1.2)));
      if (!n) {
        // plain wall: the facade shader draws the windows
        const u = Math.max(1, Math.round(len / bay)),
          v1 = (y1 - lo - 0.4) / fh,
          v0 = (ga - lo - 0.4) / fh;
        X.quad(
          at(0, ga, 0),
          at(len, ga, 0),
          at(len, y1, 0),
          at(0, y1, 0),
          [col[0], col[1], col[2], kind ? 0 : modern ? 255 : 0],
          len < 2 || kind
            ? [
                [0.02, v0],
                [0.03, v0],
                [0.03, v1],
                [0.02, v1],
              ]
            : [
                [0, v0],
                [u, v0],
                [u, v1],
                [0, v1],
              ],
        );
        if (dt < 260) slab(F, -0.15, y1 - 0.25, len + 0.15, y1 + 0.05, 0, 0.25, trim);
        continue;
      }
      const m0 = (len - n * bay) / 2,
        bw = m0 > 0 ? bay : len / n,
        off = m0 > 0 ? m0 : 0;
      if (off > 0.01) {
        rect(W, 0, ga, off, y1, 0, col);
        rect(W, len - off, ga, len, y1, 0, col);
      }
      rect(
        W,
        off,
        ga,
        len - off,
        lo + 0.4,
        0,
        col.map((v) => v * 0.82),
      );
      for (let f = 0; f < nf; f++) {
        const y = lo + 0.4 + f * fh,
          top = y + fh,
          street = shop && gy > y - 1.8 && gy <= y + 1.7 && dt < 60,
          under = top - 1 < gy;
        for (let i = 0; i < n; i++) {
          const s0 = off + i * bw,
            s1 = s0 + bw,
            c = (s0 + s1) / 2;
          if (under) {
            rect(W, s0, y, s1, top, 0, col);
            continue;
          }
          const ww = Math.min(bw - 0.5, street ? bw - 0.55 : modern ? 2.6 : 1.12),
            wy0 = street ? Math.max(y + 0.25, gy + 0.25) : modern ? y + 0.12 : f % 1 === 0 && r() < 0.0 ? y : y + 0.55,
            wy1 = Math.min(top - 0.4, street ? wy0 + 2.6 : modern ? y + 2.45 : y + 2.65),
            a0 = c - ww / 2,
            a1 = c + ww / 2,
            D = street ? 0.3 : modern ? 0.35 : 0.2;
          const gw = at(c, 0, 0.7);
          if (wy1 - wy0 < 0.8 || hf(gw[0], gw[2]) > wy0 + (street ? 0.5 : -0.1)) {
            rect(W, s0, y, s1, top, 0, col);
            continue;
          }
          nw++;
          rect(W, s0, y, a0, top, 0, col);
          rect(W, a1, y, s1, top, 0, col);
          rect(W, a0, y, a1, wy0, 0, col);
          rect(W, a0, wy1, a1, top, 0, col);
          const dk = col.map((v) => v * 0.86);
          F.quad(at(a0, wy0, 0), at(a0, wy0, -D), at(a0, wy1, -D), at(a0, wy1, 0), dk);
          F.quad(at(a1, wy0, -D), at(a1, wy0, 0), at(a1, wy1, 0), at(a1, wy1, -D), dk);
          F.quad(at(a0, wy0, 0), at(a1, wy0, 0), at(a1, wy0, -D), at(a0, wy0, -D), trim);
          F.quad(at(a0, wy1, -D), at(a1, wy1, -D), at(a1, wy1, 0), at(a0, wy1, 0), dk);
          const q = r(),
            gc = q < 0.16 ? [150, 140, 122] : q < 0.3 ? [84, 80, 74] : [20 + q * 22, 27 + q * 24, 36 + q * 26];
          rect(L, a0, wy0, a1, wy1, -D + 0.02, gc);
          if (dt < 34) {
            const fc = street ? [44, 46, 50] : modern ? [206, 208, 210] : [232, 230, 224],
              fw = 0.06,
              fo = -D + 0.06;
            rect(Q, a0, wy0, a0 + fw, wy1, fo, fc);
            rect(Q, a1 - fw, wy0, a1, wy1, fo, fc);
            rect(Q, a0, wy1 - fw, a1, wy1, fo, fc);
            rect(Q, a0, wy0, a1, wy0 + fw, fo, fc);
            rect(Q, c - fw / 2, wy0, c + fw / 2, wy1, fo, fc);
            if (!modern && !street) rect(Q, a0, wy0 + (wy1 - wy0) * 0.62, a1, wy0 + (wy1 - wy0) * 0.62 + 0.05, fo, fc);
          }
          if (street) {
            if (r() < 0.55) {
              const h = wy1 + 0.15;
              F.quad(at(a0 - 0.1, h - 0.65, 1.35), at(a1 + 0.1, h - 0.65, 1.35), at(a1 + 0.1, h, 0.02), at(a0 - 0.1, h, 0.02), aw);
              rect(
                F,
                a0 - 0.1,
                h - 0.9,
                a1 + 0.1,
                h - 0.65,
                1.35,
                aw.map((v) => v * 0.85),
              );
              F.quad(
                at(a1 + 0.1, h - 0.68, 1.33),
                at(a0 - 0.1, h - 0.68, 1.33),
                at(a0 - 0.1, h - 0.03, 0.02),
                at(a1 + 0.1, h - 0.03, 0.02),
                aw.map((v) => v * 0.6),
              );
            }
          } else if (hasSh && r() < 0.93) {
            const sw = 0.5;
            for (const [x0, x1] of [
              [a0 - sw - 0.03, a0 - 0.03],
              [a1 + 0.03, a1 + sw + 0.03],
            ]) {
              slab(F, x0, wy0, x1, wy1, 0, 0.06, sh);
              if (dt < 22)
                for (let k = 0; k < 7; k++) {
                  const yy = wy0 + 0.14 + (k * (wy1 - wy0 - 0.2)) / 7;
                  rect(
                    Q,
                    x0 + 0.06,
                    yy,
                    x1 - 0.06,
                    yy + 0.09,
                    0.064,
                    sh.map((v) => v * 0.68),
                  );
                }
            }
          } else if (!modern) {
            slab(F, a0 - 0.12, wy1, a1 + 0.12, wy1 + 0.14, 0, 0.1, trim);
            slab(F, a0 - 0.1, wy0 - 0.1, a1 + 0.1, wy0, 0, 0.12, trim);
          }
          if (!modern && f > 0 && !street && (id + i * 3 + f) % 3 === 0) {
            slab(F, a0 - 0.5, y + 0.36, a1 + 0.5, y + 0.52, 0, 0.75, trim);
            rect(
              A,
              a0 - 0.5,
              y + 0.52,
              a1 + 0.5,
              y + 1.42,
              0.72,
              [40, 42, 46],
              [
                [0, 0],
                [(ww + 1) / 1.2, 0],
                [(ww + 1) / 1.2, 1],
                [0, 1],
              ],
            );
            for (const sd of [a0 - 0.5, a1 + 0.5])
              A.quad(
                at(sd, y + 0.52, 0),
                at(sd, y + 0.52, 0.72),
                at(sd, y + 1.42, 0.72),
                at(sd, y + 1.42, 0),
                [40, 42, 46],
                [
                  [0, 0],
                  [0.6, 0],
                  [0.6, 1],
                  [0, 1],
                ],
              );
          }
        }
        if (modern && f > 0 && !under) {
          const s0 = off + 0.1,
            s1 = len - off - 0.1;
          slab(F, s0, y - 0.12, s1, y + 0.1, 0, 1.45, [226, 226, 222]);
          if (glassRail) {
            rect(L, s0, y + 0.1, s1, y + 1.05, 1.42, [74, 90, 94]);
          } else
            rect(
              A,
              s0,
              y + 0.1,
              s1,
              y + 1.08,
              1.42,
              [214, 214, 212],
              [
                [0, 0],
                [(s1 - s0) / 1.2, 0],
                [(s1 - s0) / 1.2, 1],
                [0, 1],
              ],
            );
          slab(F, s0, y + 1.05, s1, y + 1.11, 1.38, 1.46, [190, 192, 194]);
          for (let i = 0; i <= n; i += 2) {
            const s = clamp(off + i * bw, s0 + 0.08, s1 - 0.08);
            slab(F, s - 0.07, y + 0.1, s + 0.07, top - 0.12, 0, 1.4, col);
          }
        } else if (!modern && f > 0 && (f === 1 || id % 3 === 0)) slab(F, -0.05, y - 0.02, len + 0.05, y + 0.16, 0, 0.12, trim);
      }
      if (!modern) {
        slab(F, -0.3, y1 - 0.45, len + 0.3, y1 - 0.22, 0, 0.32, trim);
        slab(F, -0.5, y1 - 0.22, len + 0.5, y1 + 0.04, 0, 0.55, trim);
      } else slab(F, 0, y1 - 0.1, len, y1 + 0.12, 0, 0.3, [226, 226, 222]);
    }
    // roof: clay tiles sloping in from the edge, or a flat terrace with a parapet
    const N = P.length,
      ins = P.map((p, i) => {
        const a = P[(i + N - 1) % N],
          b = P[(i + 1) % N],
          l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1,
          l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1,
          n1 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1],
          n2 = [(b[1] - p[1]) / l2, -(b[0] - p[0]) / l2],
          k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]),
          w = Math.min(3.2, Math.sqrt(B.A) * 0.2);
        return [p[0] - ((n1[0] + n2[0]) / k) * w, p[1] - ((n1[1] + n2[1]) / k) * w];
      });
    let A2 = 0;
    for (let i = 0; i < N; i++) A2 += ins[i][0] * ins[(i + 1) % N][1] - ins[(i + 1) % N][0] * ins[i][1];
    A2 /= 2;
    const tiled = red && !modern && close && A2 > B.A * 0.18 && ins.every((p) => pointInPoly(p[0], p[1], P));
    const cap = tiled ? ins : P,
      cy = tiled ? y1 + 1.35 : y1;
    {
      const m = tiled ? R : F,
        c = tiled ? [225, 215, 210] : rc.map((v) => clamp(v * 0.8 + 8, 60, 176)),
        T = earcut2(cap),
        s0 = m.count;
      for (const p of cap) m._v(p[0], cy, p[1], 0, 1, 0, c, p[0] / 2.4, p[1] / 2.4);
      for (let i = 0; i < T.length; i += 3) m.i.push(s0 + T[i], s0 + T[i + 2], s0 + T[i + 1]);
    }
    for (let i = 0; i < N; i++) {
      const a = P[i],
        b = P[(i + 1) % N],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      if (tiled) {
        const c = ins[i],
          d = ins[(i + 1) % N],
          o = 0.6;
        R.quad(
          [b[0] + n[0] * o, y1, b[1] + n[1] * o],
          [a[0] + n[0] * o, y1, a[1] + n[1] * o],
          [c[0], cy, c[1]],
          [d[0], cy, d[1]],
          [225, 215, 210],
          [
            [0, 0],
            [l / 2.4, 0],
            [l / 2.4, 1.5],
            [0, 1.5],
          ],
        );
      } else if (close) {
        const pc2 = col.map((v) => v * 0.95),
          t = 0.25,
          ia = [a[0] - n[0] * t, a[1] - n[1] * t],
          ib = [b[0] - n[0] * t, b[1] - n[1] * t];
        F.quad([b[0], y1, b[1]], [a[0], y1, a[1]], [a[0], y1 + 1, a[1]], [b[0], y1 + 1, b[1]], pc2);
        F.quad([ia[0], y1, ia[1]], [ib[0], y1, ib[1]], [ib[0], y1 + 1, ib[1]], [ia[0], y1 + 1, ia[1]], pc2);
        F.quad([b[0], y1 + 1, b[1]], [a[0], y1 + 1, a[1]], [ia[0], y1 + 1, ia[1]], [ib[0], y1 + 1, ib[1]], trim);
      }
    }
    if (!tiled && close) {
      let Xc = 0,
        Zz = 0;
      for (const p of P) {
        Xc += p[0];
        Zz += p[1];
      }
      Xc /= N;
      Zz /= N;
      const k = Math.min(9, 1 + Math.floor(B.A / 90));
      for (let i = 0; i < k; i++) {
        const p = P[Math.floor(r() * N)],
          t = r() * 0.7,
          x = Xc + (p[0] - Xc) * t,
          z = Zz + (p[1] - Zz) * t;
        if (!pointInPoly(x, z, P)) continue;
        const big = i === 0 && B.A > 140,
          s = big ? 3.4 : 0.8 + r() * 0.9,
          h = big ? 2.7 : 0.7 + r() * 0.6;
        F.box(x, y1 + h / 2, z, s, h, big ? 4 : s * 0.8, big ? col : [176, 178, 180], r() * 3);
      }
    }
  });
  const bars = canvasTex(
    app,
    128,
    96,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, 7);
      g.fillRect(0, h - 9, w, 6);
      for (let x = 3; x < w; x += 12.8) g.fillRect(x, 0, 4, h);
    },
    true,
  );

  const foot = (mb) => {
    for (let i = 0; i < mb.p.length; i += 3) mb.c[(i / 3) * 4 + 3] = clamp((mb.p[i + 1] - hf(mb.p[i], mb.p[i + 2])) / 12, 0, 1) * 255;
    return mb;
  }; // how high above the street: dirt collects at the bottom
  const mw = grime(skin(matte({ gloss: 0.22, cull: true }), 'stucco', 0.7), 'wall'),
    mx = grime(skin(matte({ gloss: 0.3, cull: true }), 'stucco', 0.4), 'facade'),
    mr = grime(skin(matte({ gloss: 0.2 }), 'roof', 1.2), 'wall'),
    ml = grime(matte({ gloss: 0.94, metal: 0.1, cull: true }), 'glass'),
    ma = matte({ gloss: 0.5 });
  ma.opacityMap = bars;
  ma.opacityMapChannel = 'a';
  ma.alphaTest = 0.35;
  ma.alphaToCoverage = true;
  ma.update();
  const both = [pc.LAYERID_WORLD, reflect.id],
    one = [pc.LAYERID_WORLD],
    out = [];
  for (const [n, m, t, uv, cast, layers] of [
    ['walls', foot(W), mw, 1, 1, both],
    ['facades', X, mx, 1, 1, both],
    ['roofs', foot(R), mr, 1, 1, both],
    ['trim', foot(F), grime(matte({ gloss: 0.3 }), 'wall'), 0, 1, both],
    ['fine', Q, matte({ gloss: 0.3, cull: true }), 0, 0, one],
    ['glass', L, ml, 0, 0, both],
    ['rails', A, ma, 1, 1, one],
  ]) {
    if (!m.count) continue;
    const e = meshEntity(app, n, lin(m), t, { uv: !!uv, castShadows: !!cast });
    e.render.layers = layers;
    root.addChild(e);
    out.push(e);
  }
  root.stats = { windows: nw, triangles: [W, X, R, F, L, A, Q].map((m) => m.i.length / 3) };
  return root;
}
