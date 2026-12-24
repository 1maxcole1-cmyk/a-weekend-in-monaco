import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, blocks, canvasTex, clamp, lerp, lin, makeMaterial, meshEntity, mulberry32 } from './kit.js';
import { grime, matte } from './materials.js';
import { SPONSORS, TEAMS, hex, makeF1, sponsorTex, sponsorUv } from './formula.js';

// Race weekend. Steel barriers, fences, red and white kerbs, sponsor boards, grandstands, the grid and the pits, all placed
// by walking round the lap. During the week there are gaps for people and side streets. On race day they are closed.
export const PIT = { from: -46, to: 122 }; // metres from the start line

export function makeCircuit(app, world, reflect, lights) {
  const lap = world.lap,
    n = lap.n,
    r = mulberry32(77),
    both = [pc.LAYERID_WORLD, reflect.id],
    root = new pc.Entity('Circuit'),
    closed = new pc.Entity('closed for the race'),
    full = new pc.Entity('race day crowd'),
    keep = [],
    f = (a, x, z) => world.sdf(a, x, z);
  const steel = new MB(),
    gapSteel = new MB(),
    ads = new MB(),
    gapAds = new MB(),
    paint = new MB(),
    solid = new MB(),
    fence = new MB(),
    tun = new MB(),
    bulbs = new MB(),
    flags = new MB(),
    few = new MB(),
    many = new MB(),
    W = [255, 255, 255];

  // ---------- where the barriers go ----------
  const off = [[], []],
    open = [[], []];
  for (const q of [0, 1]) {
    const sd = q ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const p = lap.pts[i],
        t = lap.tan[i];
      if (lap.inTunnel(lap.s[i])) {
        off[q][i] = 6.6;
        open[q][i] = false;
        continue;
      }
      let o = 5.3;
      const at = (d) => [p[0] - t[1] * d * sd, p[1] + t[0] * d * sd];
      while (o < 9.4 && f(world.road, ...at(o)) > -0.22) o += 0.2;
      open[q][i] = o >= 9.4;
      if (open[q][i]) o = 6;
      while (o > 5.4 && (f(world.building, ...at(o)) > -0.25 || f(world.land, ...at(o)) < 0.35)) o -= 0.15;
      off[q][i] = o;
    }
    // ease the line in and out, and never let it wander onto the track
    for (let k = 0; k < 5; k++) off[q] = off[q].map((v, i) => Math.min(v, off[q][(i + 1) % n] + 0.45, off[q][(i - 1 + n) % n] + 0.45));
    for (let k = 0; k < 3; k++) off[q] = off[q].map((v, i) => Math.max(5.3, (off[q][(i - 1 + n) % n] + v * 2 + off[q][(i + 1) % n]) / 4));
  }
  world.raceOff = off;
  // gaps to walk through: at every zebra crossing, and at least every fifty metres
  const gap = [new Uint8Array(n), new Uint8Array(n)];
  for (const z of world.zebras) {
    const q = lap.find(z.x, z.z);
    if (!q || q.d > 6) continue;
    for (const s of [0, 1]) for (let k = -1; k <= 1; k++) gap[s][(q.i + k + n) % n] = 1;
  }
  // and one opposite each of the shops beside the track
  for (const [x, z] of [
    [286, -446],
    [293, -425],
    [-233, -30],
    [-231, -9],
  ]) {
    const q = lap.find(x, z, 2);
    if (q && q.d < 16) for (let k = -1; k <= 1; k++) gap[q.off > 0 ? 1 : 0][(q.i + k + n) % n] = 1;
  }
  for (const s of [0, 1]) {
    let run = 0;
    for (let i = 0; i < n; i++) {
      run = gap[s][i] || open[s][i] ? 0 : run + 1;
      if (run > 16 && !lap.inTunnel(lap.s[i])) gap[s][i] = gap[s][(i + 1) % n] = 1;
    }
  }

  // ---------- barriers, boards and fences ----------
  const P = (i, o, h) => {
      const k = ((i % n) + n) % n,
        p = lap.pts[k],
        t = lap.tan[k],
        x = p[0] - t[1] * o,
        z = p[1] + t[0] * o;
      // on a hillside the barrier stands on the edge of the road, not up the bank
      return [x, (lap.inTunnel(lap.s[k]) ? p[2] : clamp(world.ground(x, z), p[2] - 0.5, p[2] + 0.35)) + h, z];
    },
    inPit = (s) => {
      const d = s > lap.len / 2 ? s - lap.len : s;
      return d > PIT.from - 14 && d < PIT.to + 14;
    };
  world.barriers = new Map();
  let ad = 0,
    adRun = 0,
    adOn = [0, 0];
  for (const q of [0, 1]) {
    const sd = q ? 1 : -1;
    ad = q * 7;
    adRun = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      if (lap.inTunnel(lap.s[i])) continue;
      const shut = open[q][i] || open[q][j] || gap[q][i],
        S = shut ? gapSteel : steel,
        A = shut ? gapAds : ads,
        a = off[q][i],
        b = off[q][j];
      const face = (o0, o1, h0, h1, m, col, uv) => {
        const u = [P(i, sd * (a + o0), h0), P(j, sd * (b + o0), h0), P(j, sd * (b + o1), h1), P(i, sd * (a + o1), h1)];
        m.quad(u[0], u[1], u[2], u[3], col, uv);
      };
      for (const h of [0.16, 0.44, 0.72]) {
        // three steel rails, each with a fold in it
        face(0, -0.045, h, h + 0.07, S, [140, 145, 150]);
        face(-0.045, -0.045, h + 0.07, h + 0.13, S, [162, 167, 172]);
        face(-0.045, 0, h + 0.13, h + 0.2, S, [128, 133, 138]);
      }
      if (i % 1 === 0) {
        const p = P(i, sd * (a + 0.07), 0);
        S.box(p[0], p[1] + 0.47, p[2], 0.1, 0.96, 0.1, [120, 124, 128], Math.atan2(lap.tan[i][0], lap.tan[i][1]));
      }
      // vinyl boards in runs of three
      if (adRun-- <= 0) {
        adRun = 2;
        ad++;
        adOn[q] = r() < 0.8;
      }
      if (adOn[q]) {
        const c = (2 - adRun) / 3,
          uv = sponsorUv(ad * 5 + q * 3, sd > 0 ? 1 - c : c, sd > 0 ? 1 - c - 1 / 3 : c + 1 / 3);
        face(-0.06, -0.06, 0.1, 0.94, A, W, uv);
        face(
          0.13,
          0.13,
          0.1,
          0.94,
          A,
          W,
          uv.map(([u, v]) => [1 - u, v]),
        );
      }
      // debris fence on the fast parts and in front of the crowd
      const fast = Math.abs(lap.bend[i]) < 0.012;
      if (!shut && Math.floor(i / 22) % 3 !== 0 && (fast || Math.floor(i / 22) % 3 === 1) && !inPit(lap.s[i])) {
        face(0.1, 0.1, 0.95, 2.9, fence, W, [
          [0, 3],
          [5, 3],
          [5, 0],
          [0, 0],
        ]);
        face(0.1, -0.35, 2.9, 3.35, fence, W, [
          [0, 1],
          [5, 1],
          [5, 0],
          [0, 0],
        ]);
        const p = P(i, sd * (a + 0.12), 0);
        solid.tube([p[0], p[1], p[2]], [p[0], p[1] + 2.95, p[2]], 0.035, [150, 154, 158], 6);
      }
      if (!shut) {
        const m = P(i, sd * (a + 0.02), 0),
          e = P(j, sd * (b + 0.02), 0),
          yaw = Math.atan2(e[0] - m[0], e[2] - m[2]),
          len = Math.hypot(e[0] - m[0], e[2] - m[2]) / 2,
          x = (m[0] + e[0]) / 2,
          z = (m[2] + e[2]) / 2;
        world.addSolid({ x, z, yaw, len, r: 0.12, top: m[1] + 0.95, rail: true });
        const k = Math.floor(x / 6) * 4096 + Math.floor(z / 6);
        if (!world.barriers.has(k)) world.barriers.set(k, []);
        world.barriers.get(k).push([m[0], m[2], e[0], e[2]]);
      }
    }
  }

  // ---------- paint: kerbs, the grid, the start line, rubber ----------
  const on = (i, o, h = 0.03) => {
    const p = P(i, o, 0);
    return [p[0], (lap.inTunnel(lap.s[((i % n) + n) % n]) ? p[1] : world.base(p[0], p[2])) + h, p[2]];
  };
  const smoothBend = lap.bend.map((_, i) => {
    let v = 0;
    for (let k = -3; k <= 3; k++) v += lap.bend[(i + k + n) % n] / 7;
    return v;
  });
  const rubber = new MB();
  const apex = (i) => clamp(smoothBend[((i % n) + n) % n] * 90, -1, 1) * 2.6;
  const line = [];
  for (let i = 0; i < n; i++) {
    let v = 0;
    for (let k = -9; k <= 9; k++) v += apex(i + k) / 19;
    line.push(v * 1.25);
  }
  lap.line = line; // the quick way round, metres right of the middle
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      k = smoothBend[i];
    for (const [o, wd] of [
      [-0.75, 0.42],
      [0.75, 0.42],
      [-0.75, 0.24],
      [0.75, 0.24],
      [0, 1.5],
    ])
      rubber.quad(
        on(i, line[i] + o - wd, 0.022),
        on(i, line[i] + o + wd, 0.022),
        on(j, line[j] + o + wd, 0.022),
        on(j, line[j] + o - wd, 0.022),
        [24, 24, 27],
      );
    if (Math.abs(k) > 0.011) {
      const sd = k > 0 ? 1 : -1;
      for (const [side, wd] of [
        [sd, 0.85],
        [Math.abs(smoothBend[(i - 8 + n) % n]) > 0.02 || Math.abs(smoothBend[(i + 8) % n]) > 0.02 ? -sd : 0, 0.6],
      ]) {
        if (!side) continue;
        const q = side > 0 ? 1 : 0,
          e = Math.min(5.25, off[q][i] - 0.2);
        for (let h = 0; h < 3; h++) {
          const a = h / 3,
            b = (h + 1) / 3,
            mix = (t, o, up) => {
              const u = on(i, o, up),
                v = on(j, o, up);
              return [lerp(u[0], v[0], t), lerp(u[1], v[1], t), lerp(u[2], v[2], t)];
            },
            c = (i * 3 + h) % 2 ? [196, 26, 30] : [236, 234, 228];
          paint.quad(mix(a, side * (e - wd), 0.028), mix(b, side * (e - wd), 0.028), mix(b, side * e, 0.09), mix(a, side * e, 0.09), c);
        }
      }
    }
  }
  const strip = (s0, s1, o0, o1, c, h = 0.034) => {
    const m = Math.max(1, Math.round(Math.abs(s1 - s0) / 1.5));
    for (let k = 0; k < m; k++) {
      const a = lap.at(lerp(s0, s1, k / m)),
        b = lap.at(lerp(s0, s1, (k + 1) / m)),
        q = (p, o) => {
          const x = p.x + p.rx * o,
            z = p.z + p.rz * o;
          return [x, world.base(x, z) + h, z];
        };
      paint.quad(q(a, o0), q(b, o0), q(b, o1), q(a, o1), c);
    }
  };
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 16; b++) strip(a * 0.5, a * 0.5 + 0.5, -4.8 + b * 0.6, -4.2 + b * 0.6, (a + b) % 2 ? [30, 30, 32] : [240, 238, 232]);
  const grid = [];
  for (let k = 0; k < 20; k++) {
    const s = -7 - k * 8,
      o = k % 2 ? 2.3 : -2.3;
    grid.push({ s, off: o });
    strip(s + 2.9, s + 3.1, o - 1.3, o + 1.3, [240, 238, 232]);
    for (const e of [-1.3, 1.22]) strip(s + 1.6, s + 3.0, o + e, o + e + 0.08, [240, 238, 232]);
  }

  // ---------- gantries over the road ----------
  const beam = (s, text, h = 6.1) => {
    const p = lap.at(s),
      a = [...lap.point(s, -(off[0][p.i] + 0.75))],
      b = [...lap.point(s, off[1][p.i] + 0.75)];
    a[1] = world.ground(a[0], a[2]);
    b[1] = world.ground(b[0], b[2]);
    const y = Math.max(a[1], b[1], p.y) + h,
      g = [58, 62, 66];
    for (const e of [a, b]) {
      for (const d of [-0.35, 0.35]) solid.tube([e[0] + p.tx * d, e[1], e[2] + p.tz * d], [e[0] + p.tx * d, y + 0.9, e[2] + p.tz * d], 0.07, g, 8);
      for (let k = 0; k < h; k += 1.1)
        solid.tube([e[0] - p.tx * 0.35, e[1] + k, e[2] - p.tz * 0.35], [e[0] + p.tx * 0.35, e[1] + k + 1.1, e[2] + p.tz * 0.35], 0.03, g, 6);
      world.addSolid({ x: e[0], z: e[2], r: 0.45, top: 99 });
      keep.push([e[0], e[2], 1.2]);
    }
    for (const u of [0, 1.05])
      for (const d of [-0.35, 0.35]) solid.tube([a[0] + p.tx * d, y + u, a[2] + p.tz * d], [b[0] + p.tx * d, y + u, b[2] + p.tz * d], 0.05, g, 8);
    for (const [d, flip] of [
      [-0.42, false],
      [0.42, true],
    ]) {
      const A = [a[0] + p.tx * d, y - 0.08, a[2] + p.tz * d],
        B = [b[0] + p.tx * d, y - 0.08, b[2] + p.tz * d],
        up = (q) => [q[0], y + 1.2, q[2]],
        L = Math.hypot(A[0] - B[0], A[2] - B[2]),
        m = Math.max(1, Math.round(L / 9.5));
      for (let k = 0; k < m; k++) {
        const u = (t) => [lerp(A[0], B[0], t), A[1], lerp(A[2], B[2], t)],
          c = u(k / m),
          e = u((k + 1) / m);
        ads.quad(c, e, up(e), up(c), W, sponsorUv(text + (k % 2) * 4, flip ? 1 : 0, flip ? 0 : 1));
      }
    }
    return { a, b, y, p };
  };
  const start = beam(3, 12, 6.4);
  for (const [s, t] of [
    [232, 8],
    [620, 1],
    [905, 2],
    [1230, 13],
    [2130, 6],
    [2560, 3],
    [2840, 0],
    [3150, 14],
  ])
    beam(s, t);
  // the five red lights
  const lampMat = [];
  {
    const { p, y } = start;
    for (let k = 0; k < 5; k++) {
      const o = -1.8 + k * 0.9,
        x = p.x + p.rx * o - p.tx * 0.5,
        z = p.z + p.rz * o - p.tz * 0.5;
      solid.box(x, y - 0.55, z, 0.62, 1.0, 0.18, [18, 18, 20], Math.atan2(p.tx, p.tz));
      const m = new pc.StandardMaterial();
      m.diffuse = new pc.Color(0.16, 0.02, 0.02);
      m.emissive = new pc.Color(1, 0.04, 0.02);
      m.emissiveIntensity = 0.02;
      m.update();
      lampMat.push(m);
      for (const h of [-0.32, -0.78]) {
        const e = new pc.Entity('start light');
        e.addComponent('render', { type: 'sphere', material: m, castShadows: false });
        e.setLocalScale(0.36, 0.36, 0.14);
        e.setPosition(x - p.tx * 0.1, y + h, z - p.tz * 0.1);
        e.setEulerAngles(0, (Math.atan2(p.tx, p.tz) * 180) / Math.PI, 0);
        root.addChild(e);
      }
    }
  }

  // ---------- the tunnel ----------
  {
    const [t0, t1] = lap.tunnel,
      m = Math.round((t1 - t0) / 4),
      hw = 7.35,
      H = 5.6;
    for (let k = 0; k < m; k++) {
      const a = lerp(t0, t1, k / m),
        b = lerp(t0, t1, (k + 1) / m),
        q = (s, o, h) => {
          const p = lap.at(s);
          return [p.x + p.rx * o, p.y + h, p.z + p.rz * o];
        },
        c = k % 2 ? [150, 146, 138] : [158, 154, 146];
      for (const e of [-1, 1]) {
        const w = (o0, h0, o1, h1, col, mb = tun) =>
          e > 0
            ? mb.quad(q(a, e * o0, h0), q(a, e * o1, h1), q(b, e * o1, h1), q(b, e * o0, h0), col)
            : mb.quad(q(b, e * o0, h0), q(b, e * o1, h1), q(a, e * o1, h1), q(a, e * o0, h0), col);
        w(hw, -1.2, hw, 1.1, [206, 202, 192]);
        w(hw, 1.1, hw, 1.35, [40, 92, 110]);
        w(hw, 1.35, hw - 0.1, 4.4, c);
        w(hw - 0.1, 4.4, hw - 1.3, H, [120, 116, 110]);
        w(6.75, 0, 6.75, 0.16, [170, 166, 158]);
        w(6.75, 0.16, hw, 0.16, [150, 146, 138]);
        if (k % 2 === 0) {
          const s = (a + b) / 2;
          const x = q(s, e * 4.4, H - 0.12),
            p = lap.at(s);
          bulbs.box(x[0], x[1], x[2], 0.42, 0.1, 2.6, [255, 236, 200], Math.atan2(p.tx, p.tz));
          lights.lamp(...q(s, e * 3.4, H - 0.7), 0.5, [1, 0.86, 0.66]);
        }
      }
      tun.quad(q(a, -hw + 1.3, H), q(b, -hw + 1.3, H), q(b, hw - 1.3, H), q(a, hw - 1.3, H), [104, 101, 96]);
      // the lid, with a terrace on top
      solid.quad(q(a, 8.9, H + 0.8), q(b, 8.9, H + 0.8), q(b, -8.9, H + 0.8), q(a, -8.9, H + 0.8), k % 6 < 3 ? [196, 186, 166] : [186, 176, 156]);
      for (const e of [-1, 1])
        solid.quad(q(a, e * 8.9, H - 0.4), q(b, e * 8.9, H - 0.4), q(b, e * 8.9, H + 0.8), q(a, e * 8.9, H + 0.8), [206, 196, 176]);
    }
    for (const [s, d] of [
      [t0, -1],
      [t1, 1],
    ]) {
      // portal: a stone face with a sponsor across it
      const p = lap.at(s),
        q = (o, h, e = 0.1) => [p.x + p.rx * o + p.tx * d * e, p.y + h, p.z + p.rz * o + p.tz * d * e],
        col = [212, 200, 176];
      const face = (o0, h0, o1, h1) => {
        solid.quad(q(o0, h0), q(o1, h0), q(o1, h1), q(o0, h1), col);
        solid.quad(q(o1, h0), q(o0, h0), q(o0, h1), q(o1, h1), col);
      };
      face(-9.6, -2, -7.2, 7);
      face(7.2, -2, 9.6, 7);
      face(-7.2, 5.3, 7.2, 7);
      const uv = d < 0 ? [0, 1] : [1, 0];
      ads.quad(q(-6, 5.55, 0.16), q(6, 5.55, 0.16), q(6, 6.8, 0.16), q(-6, 6.8, 0.16), W, sponsorUv(d < 0 ? 12 : 3, ...uv));
    }
    for (let i = 0; i < n; i++)
      if (lap.inTunnel(lap.s[i]))
        for (const e of [-1, 1]) {
          const a = P(i, e * 7.4, 0),
            b = P(i + 1, e * 7.4, 0);
          world.addSolid({ x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, yaw: Math.atan2(b[0] - a[0], b[2] - a[2]), len: 1.6, r: 0.25, top: a[1] + 5 });
        }
  }

  // ---------- grandstands ----------
  const free = (x, z, m) =>
    f(world.building, x, z) < -m &&
    f(world.land, x, z) > m &&
    f(world.pool, x, z) < -m - 2 &&
    f(world.road, x, z) < -0.5 &&
    !keep.some((k) => Math.hypot(k[0] - x, k[1] - z) < k[2] + m);
  const fan = (mb, x, y, z, yaw) => {
    // somebody sitting down, far enough away that this is all you can see of them
    const c = [
        [196, 34, 38],
        [236, 232, 222],
        [36, 60, 120],
        [240, 128, 30],
        [30, 34, 40],
        [60, 140, 120],
        [214, 180, 60],
        [180, 190, 200],
      ][Math.floor(r() * 8)],
      k = [
        [226, 186, 154],
        [198, 150, 116],
        [140, 98, 70],
        [240, 204, 176],
      ][Math.floor(r() * 4)],
      s = Math.sin(yaw),
      q = Math.cos(yaw);
    const Q = (a, h, b) => [x + a * q + b * s, y + h, z - a * s + b * q],
      ring = (h, a, b, h2, a2, b2, col) => {
        for (let i = 0; i < 6; i++) {
          const u = (i / 6) * 6.2832,
            v = ((i + 1) / 6) * 6.2832;
          mb.quad(
            Q(Math.cos(v) * a, h, Math.sin(v) * b),
            Q(Math.cos(u) * a, h, Math.sin(u) * b),
            Q(Math.cos(u) * a2, h2, Math.sin(u) * b2),
            Q(Math.cos(v) * a2, h2, Math.sin(v) * b2),
            col,
          );
        }
      },
      hat =
        r() < 0.45
          ? c
          : [
              [46, 34, 26],
              [24, 20, 18],
              [150, 112, 66],
              [90, 66, 46],
            ][Math.floor(r() * 4)];
    ring(0, 0.17, 0.13, 0.42, 0.22, 0.13, c);
    ring(0.42, 0.22, 0.13, 0.55, 0.07, 0.07, c);
    ring(0.55, 0.07, 0.08, 0.68, 0.085, 0.1, k);
    ring(0.68, 0.085, 0.1, 0.76, 0.085, 0.1, k);
    ring(0.73, 0.098, 0.112, 0.84, 0.05, 0.06, hat);
    ring(0.84, 0.05, 0.06, 0.845, 0.001, 0.001, hat);
    for (const a of [-0.1, 0.1]) {
      mb.quad(Q(a - 0.07, 0.12, 0.08), Q(a + 0.07, 0.12, 0.08), Q(a + 0.06, 0.12, 0.48), Q(a - 0.06, 0.12, 0.48), [44, 50, 66]);
      mb.quad(Q(a - 0.06, -0.3, 0.5), Q(a + 0.06, -0.3, 0.5), Q(a + 0.06, 0.12, 0.48), Q(a - 0.06, 0.12, 0.48), [40, 46, 60]);
      mb.quad(Q(a * 2.1, 0.44, 0), Q(a * 2.5, 0.42, 0.02), Q(a * 1.6, 0.16, 0.26), Q(a * 1.2, 0.17, 0.24), r() < 0.5 ? c : k);
    }
    if (r() < 0.12) mb.quad([x + 0.2, y + 0.9, z], [x + 0.75, y + 0.95, z], [x + 0.75, y + 1.35, z], [x + 0.2, y + 1.3, z], c);
  };
  const stands = [];
  const stand = (s, sd, len, rows) => {
    const at = lap.at(s),
      q = sd > 0 ? 1 : 0,
      base = off[q][at.i] + 1.7;
    const G = (u, d, h) => {
      const p = lap.at(s + u);
      return [p.x + p.rx * sd * (base + d), h, p.z + p.rz * sd * (base + d)];
    };
    let y = -1e9;
    const depth = rows * 0.8;
    for (let u = -len / 2; u <= len / 2; u += 2)
      for (let d = 0; d <= depth; d += 1.3) {
        const p = G(u, d, 0);
        if (!free(p[0], p[2], 0.35)) return false;
        y = Math.max(y, world.ground(p[0], p[2]));
      }
    const lo = world.ground(...((p) => [p[0], p[2]])(G(0, depth, 0)));
    if (y - lo > 5 || y - at.y > 5) return false;
    y = Math.max(y, at.y) + 0.5;
    const yaw = Math.atan2(-at.rx * sd, -at.rz * sd),
      m = Math.round(len / 2),
      col = hex(['#1b3f8c', '#b8121c', '#e6e2d6', '#0c5a46'][stands.length % 4]);
    for (let w = 0; w < rows; w++)
      for (let k = 0; k < m; k++) {
        const u0 = -len / 2 + (len * k) / m,
          u1 = u0 + len / m,
          d = w * 0.8,
          h = y + w * 0.42;
        solid.quad(G(u0, d, h), G(u1, d, h), G(u1, d + 0.82, h), G(u0, d + 0.82, h), [150, 152, 154]);
        solid.quad(G(u0, d, h - 0.42), G(u1, d, h - 0.42), G(u1, d, h), G(u0, d, h), [110, 112, 116]);
        solid.quad(G(u0, d + 0.35, h + 0.36), G(u1, d + 0.35, h + 0.36), G(u1, d + 0.75, h + 0.36), G(u0, d + 0.75, h + 0.36), col);
        for (let z = 0; z < 3; z++) {
          const p = G(lerp(u0, u1, (z + 0.5) / 3), d + 0.55, h + 0.36),
            here = r();
          if (here < 0.12) fan(few, ...p, yaw + (r() - 0.5) * 0.5);
          else if (here < 0.9) fan(many, ...p, yaw + (r() - 0.5) * 0.5);
        }
      }
    const top = y + rows * 0.42;
    for (let k = 0; k <= m; k += 2) {
      const u = -len / 2 + (len * k) / m;
      for (let d = 0; d <= depth; d += depth / 2) {
        const p = G(u, d, 0),
          g = world.ground(p[0], p[2]);
        solid.tube([p[0], g, p[2]], [p[0], y + (d / 0.8) * 0.42 - 0.05, p[2]], 0.045, [140, 144, 148], 6);
      }
      const p = G(u, depth, 0);
      solid.tube([p[0], top - 0.4, p[2]], [p[0], top + 1.1, p[2]], 0.03, [140, 144, 148], 6);
      if (k < m) {
        const u2 = u + (2 * len) / m;
        const A = G(u, depth + 0.05, world.ground(p[0], p[2]) + 0.3),
          B = G(Math.min(len / 2, u2), depth + 0.05, A[1]);
        ads.quad(
          A,
          B,
          [B[0], top + 0.9, B[2]],
          [A[0], top + 0.9, A[2]],
          W,
          sponsorUv(stands.length * 3 + 1, sd > 0 ? k / m : 1 - k / m, sd > 0 ? (k + 2) / m : 1 - (k + 2) / m),
        );
      }
    }
    for (let u = -len / 2 + 1.5; u < len / 2; u += 3) {
      const p = G(u, depth / 2, 0);
      world.addSolid({ x: p[0], z: p[2], yaw: Math.atan2(at.rx, at.rz), len: depth / 2 - 0.6, r: 1.6, top: 99 });
      for (let d = 0; d <= depth; d += 2.4) keep.push([...((g) => [g[0], g[2]])(G(u, d, 0)), 2]);
    }
    stands.push({ s, sd, y });
    return true;
  };
  // the pits have the promenade side of the start straight to themselves
  const pit = pits(app, world, lap, off, { solid, ads, paint, lights, keep, root, both, bulbs });
  const cafe = [
    [-155, -38, 24],
    [-159, 45, 24],
    [-160, 100, 40],
    [-175, 118, 14],
    [-178, 86, 12],
  ];
  for (const k of cafe) keep.push(k);
  for (let i = 0; i < n && stands.length < 17; i += 4)
    for (const sd of [1, -1]) {
      const s = lap.s[i];
      if (lap.inTunnel(s) || inPit(s) || stands.some((q) => Math.abs(q.s - s) < 58 && q.sd === sd)) continue;
      const p = lap.point(s, sd * 10),
        prom = p[0] > -232 && p[0] < -150 && p[2] > -200 && p[2] < 262 && f(world.low, p[0], p[2]) < 0;
      if (prom) continue;
      if (!stand(s, sd, 26, 8) && !stand(s, sd, 18, 6)) stand(s, sd, 14, 4);
    }
  for (const k of cafe) keep.splice(keep.indexOf(k), 1);

  // ---------- banners on poles ----------
  for (let s = 20; s < lap.len; s += 27) {
    const p = lap.at(s),
      sd = Math.floor(s / 27) % 2 ? 1 : -1,
      q = sd > 0 ? 1 : 0;
    if (lap.inTunnel(s) || open[q][p.i]) continue;
    const g = lap.point(s, sd * (off[q][p.i] + 0.55));
    if (f(world.building, g[0], g[2]) > -0.5 || keep.some((k) => Math.hypot(k[0] - g[0], k[1] - g[2]) < k[2])) continue;
    const y = world.ground(g[0], g[2]);
    solid.tube([g[0], y, g[2]], [g[0], y + 6.4, g[2]], 0.05, [226, 226, 222], 8);
    const T = hex(TEAMS[Math.floor(s / 27) % TEAMS.length].c1),
      T2 = hex(TEAMS[Math.floor(s / 27) % TEAMS.length].c2),
      e = (o, h) => [g[0] - p.rx * sd * o, y + h, g[2] - p.rz * sd * o];
    for (const [h0, h1, c] of [
      [2.9, 3.5, T2],
      [3.5, 5.7, T],
      [5.7, 6.3, T2],
    ])
      flags.quad(e(0.06, h0), e(0.95, h0), e(0.95, h1), e(0.06, h1), c);
    for (const [d, L] of [
      [
        -0.02,
        [
          [0.22, 3.6],
          [0.22, 5.6],
          [0.8, 5.6],
          [0.8, 3.6],
        ],
      ],
      [
        0.02,
        [
          [0.8, 3.6],
          [0.8, 5.6],
          [0.22, 5.6],
          [0.22, 3.6],
        ],
      ],
    ]) {
      // the two faces point opposite ways, so which edge is "up" for the letters swaps too
      const front = d * sd < 0,
        q = L.map(([o, h]) => {
          const a = e(o, h);
          return [a[0] + p.tx * d, a[1], a[2] + p.tz * d];
        });
      ads.quad(...q, W, front ? sponsorUv(12, 0, 1) : sponsorUv(12, 0, 1));
    }
    world.addSolid({ x: g[0], z: g[2], r: 0.08, top: 99 });
  }

  // ---------- hand it all to the graphics card ----------
  const soft = grime(matte({ gloss: 0.32 }), 'soft'),
    metal = makeMaterial({ gloss: 0.62, metal: 0.55 }),
    adMat = makeMaterial({ map: sponsorTex(app), gloss: 0.35 }),
    cloth = matte({ gloss: 0.1 }),
    chain = canvasTex(
      app,
      64,
      64,
      (g) => {
        g.clearRect(0, 0, 64, 64);
        g.strokeStyle = '#fff';
        g.lineWidth = 4;
        for (const k of [0, 32, 64]) {
          g.beginPath();
          g.moveTo(k, -2);
          g.lineTo(k, 66);
          g.moveTo(-2, k);
          g.lineTo(66, k);
          g.stroke();
        }
      },
      true,
    ),
    net = matte({ gloss: 0.4 });
  adMat.emissive = new pc.Color(1, 1, 1);
  adMat.emissiveMap = sponsorTex(app);
  adMat.emissiveIntensity = 0.04;
  adMat.update();
  lights.signs.push(adMat);
  net.opacityMap = chain;
  net.opacityMapChannel = 'a';
  net.alphaTest = 0.3;
  net.alphaToCoverage = true;
  net.diffuse = new pc.Color(0.62, 0.64, 0.66);
  net.update();
  const marks = grime(matte({ gloss: 0.4 }), 'paint'),
    skid = makeMaterial({ gloss: 0.5, opacity: 0.2 });
  skid.depthBias = -0.00002;
  const glow = matte({ gloss: 0.5 });
  glow.emissive = new pc.Color(1, 0.9, 0.72);
  glow.emissiveIntensity = 2.4;
  glow.update();
  const add = (name, mb, mat, o = {}, parent = root) => {
    if (!mb.count) return;
    const e = blocks(app, name, lin(mb), mat, { castShadows: false, ...o }, 140);
    e.children.forEach((c) => c.render && (c.render.layers = o.dry ? [pc.LAYERID_WORLD] : both));
    parent.addChild(e);
  };
  add('rails', steel, metal);
  add('boards', ads, adMat, { uv: true });
  add('paint', paint, marks, { dry: true });
  add('rubber', rubber, skid, { dry: true });
  add('structures', solid, soft, { castShadows: true });
  add('net', fence, net, { uv: true, dry: true });
  add('tunnel', tun, soft, { dry: true });
  add('strips', bulbs, glow, { dry: true });
  add('banners', flags, cloth, { castShadows: true });
  add('fans', few, cloth);
  add('gap rails', gapSteel, metal, {}, closed);
  add('gap boards', gapAds, adMat, { uv: true }, closed);
  add('more fans', many, cloth, {}, full);
  closed.enabled = full.enabled = false;
  root.addChild(closed);
  root.addChild(full);
  app.root.addChild(root);
  return {
    root,
    keep,
    off,
    open,
    grid,
    stands,
    pit,
    line,
    race(on) {
      closed.enabled = full.enabled = on;
    },
    lamps(k) {
      lampMat.forEach((m, i) => {
        m.emissiveIntensity = i < k ? 5 : 0.02;
        m.update();
      });
    },
  };
}

// Ten garages in a row with a team in each, and a lounge upstairs
function pits(app, world, lap, off, { solid, ads, paint, lights, keep, root, both, bulbs }) {
  const W = [255, 255, 255],
    garages = [],
    len = (PIT.to - PIT.from) / 10,
    D = [11.6, 19.6];
  for (let g = 0; g < 10; g++) {
    const T = TEAMS[g],
      c1 = hex(T.c1),
      c2 = hex(T.c2),
      s0 = PIT.from + g * len,
      s1 = s0 + len,
      mid = lap.at((s0 + s1) / 2),
      // each garage is a straight box, set square to the middle of its stretch of road
      y = Math.max(...[-6, 0, 6].map((u) => world.ground(mid.x + mid.tx * u + mid.rx * 12, mid.z + mid.tz * u + mid.rz * 12))) + 0.02,
      Q = (u, d, h) => [mid.x + mid.tx * u + mid.rx * d, y + h, mid.z + mid.tz * u + mid.rz * d],
      hw = len / 2 - 0.08,
      yaw = Math.atan2(mid.tx, mid.tz),
      box = (u, d, h, su, sh, sd, c) => {
        const p = Q(u, d, h);
        solid.box(p[0], p[1], p[2], sd, sh, su, c, yaw);
      };
    // floor, back and sides, upper floor
    solid.quad(Q(-hw, D[0] - 0.2, 0.03), Q(hw, D[0] - 0.2, 0.03), Q(hw, D[1], 0.03), Q(-hw, D[1], 0.03), [206, 208, 210]);
    box(0, D[1], 1.6, hw * 2, 3.4, 0.16, c1);
    for (const e of [-1, 1]) box(e * hw, (D[0] + D[1]) / 2, 1.6, 0.14, 3.4, D[1] - D[0], [232, 232, 230]);
    box(0, (D[0] + D[1]) / 2, 3.42, hw * 2 + 0.1, 0.26, D[1] - D[0] + 0.7, [214, 214, 210]);
    box(0, D[0] - 0.25, 3.25, hw * 2, 0.95, 0.2, c1);
    box(0, D[0] - 0.3, 2.72, hw * 2, 0.1, 0.24, c2);
    box(0, (D[0] + D[1]) / 2 + 0.7, 4.95, hw * 2, 2.8, D[1] - D[0] - 1.4, [40, 46, 52]);
    for (let k = -2; k <= 2; k++) box((k * hw) / 2.2, D[0] + 1.35, 4.95, 0.1, 2.8, 0.16, [226, 226, 222]);
    box(0, (D[0] + D[1]) / 2, 6.45, hw * 2 + 0.1, 0.22, D[1] - D[0] + 1.2, [226, 226, 222]);
    for (const u of [-hw, 0, hw]) {
      const a = Q(u, D[0] - 0.2, 3.5),
        b = Q(u, D[0] - 0.2, 4.5);
      solid.tube(a, b, 0.025, [220, 222, 222], 6);
    }
    for (const h of [3.95, 4.5]) solid.tube(Q(-hw, D[0] - 0.2, h), Q(hw, D[0] - 0.2, h), 0.022, [220, 222, 222], 6);
    // sponsor boards over the door and on the way in from the promenade
    ads.quad(
      Q(hw - 0.4, D[0] - 0.37, 2.9),
      Q(-hw + 0.4, D[0] - 0.37, 2.9),
      Q(-hw + 0.4, D[0] - 0.37, 3.62),
      Q(hw - 0.4, D[0] - 0.37, 3.62),
      W,
      sponsorUv(g + 1, 0, 1),
    );
    ads.quad(
      Q(-hw + 0.3, D[1] + 0.1, 3.6),
      Q(hw - 0.3, D[1] + 0.1, 3.6),
      Q(hw - 0.3, D[1] + 0.1, 4.6),
      Q(-hw + 0.3, D[1] + 0.1, 4.6),
      W,
      sponsorUv(g * 3 + 4, 0, 1),
    );
    // tool cabinets, screens, tyres on racks
    for (const u of [-hw + 1, hw - 1]) box(u, D[1] - 0.6, 0.55, 1.5, 1.05, 0.7, c2);
    box(0, D[1] - 0.35, 0.95, 3.4, 0.08, 0.6, [60, 62, 66]);
    for (const u of [-1.1, 0, 1.1]) box(u, D[1] - 0.22, 1.65, 0.95, 0.56, 0.05, [26, 60, 84]);
    for (const u of [-hw + 0.55, hw - 0.55])
      for (let k = 0; k < 3; k++)
        for (let q = 0; q < 2; q++) {
          const a = Q(u - 0.18, D[0] + 1.4 + k * 0.78, 0.36 + q * 0.74),
            b = Q(u + 0.18, D[0] + 1.4 + k * 0.78, 0.36 + q * 0.74);
          solid.tube(a, b, 0.35, [26, 26, 28], 16);
          solid.tube(
            Q(u - 0.19, D[0] + 1.4 + k * 0.78, 0.36 + q * 0.74),
            Q(u + 0.19, D[0] + 1.4 + k * 0.78, 0.36 + q * 0.74),
            0.2,
            [214, 40, 40],
            14,
          );
        }
    for (const u of [-hw / 2, hw / 2]) {
      const p = Q(u, (D[0] + D[1]) / 2, 3.2);
      bulbs.box(p[0], p[1], p[2], 5, 0.06, 0.22, [250, 250, 255], yaw + Math.PI / 2);
    }
    lights.lamp(...Q(0, D[0] + 2, 2.7), 0.5, [1, 0.97, 0.92]);
    // pit box painted on the lane
    for (const [a, b, c, d] of [
      [-3.4, 9.0, 3.4, 9.12],
      [-3.4, 9.0, -3.28, 11.1],
      [3.28, 9.0, 3.4, 11.1],
    ]) {
      const q = (u, v) => {
        const p = Q(u, v, 0);
        return [p[0], world.ground(p[0], p[2]) + 0.03, p[2]];
      };
      paint.quad(q(a, b), q(c, b), q(c, d), q(a, d), W);
    }
    // the car on its stands
    const car = makeF1(app, g, 0, { empty: true, layers: both }),
      cp = Q(0, D[0] + 3.7, 0.16);
    car.setPosition(...cp);
    car.setEulerAngles(0, ((yaw + Math.PI / 2 + Math.PI) * 180) / Math.PI, 0);
    root.addChild(car);
    for (const v of [-1.9, 1.9]) box(0, D[0] + 3.7 + v, 0.1, 0.7, 0.16, 0.3, [40, 42, 46]);
    garages.push({
      team: g,
      s: (s0 + s1) / 2,
      car,
      at: Q(0, D[0] - 0.8, 0),
      yaw: yaw + Math.PI / 2,
      crew: [Q(-1.7, D[0] + 2.6, 0.03), Q(1.8, D[0] + 4.6, 0.03), Q(-1.2, D[1] - 1.5, 0.03), Q(2.4, D[0] - 0.9, 0)],
      front: Q(0, D[1] + 1.4, 0),
      mid,
    });
    // walls you can't walk through
    const wall = (u0, d0, u1, d1, rad) => {
      const a = Q(u0, d0, 0),
        b = Q(u1, d1, 0);
      world.addSolid({
        x: (a[0] + b[0]) / 2,
        z: (a[2] + b[2]) / 2,
        yaw: Math.atan2(b[0] - a[0], b[2] - a[2]),
        len: Math.hypot(b[0] - a[0], b[2] - a[2]) / 2,
        r: rad,
        top: y + 3,
        thin: true,
      });
    };
    wall(-hw, D[1], hw, D[1], 0.35);
    wall(-hw, D[0], -hw, D[1], 0.25);
    wall(hw, D[0], hw, D[1], 0.25);
    wall(0, D[0] + 1.8, 0, D[0] + 5.6, 1.0);
    for (let u = -hw; u <= hw; u += 4) for (const d of [8, 11.5, 15.5, 19.5]) keep.push([...((p) => [p[0], p[2]])(Q(u, d, 0)), 2.6]);
  }
  void off;
  return garages;
}
