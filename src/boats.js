import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, clamp, makeMaterial, mulberry32 } from './kit.js';

// a motor yacht, 1 unit long (bow at +z), built from lofted shapes. tiers = number of decks
export function yachtMesh(dev, tiers) {
  const A = { P: [], C: [], I: [] },
    B = { P: [], C: [], I: [] };
  const white = [236, 238, 240],
    navy = [22, 30, 46],
    teak = [150, 112, 74],
    glass = [14, 18, 24],
    grey = [196, 200, 204];
  const strip = (M, a, b, col) => {
    const n = a.length,
      s = M.P.length / 3;
    for (const r of [a, b])
      for (const p of r) {
        M.P.push(...p);
        M.C.push(...col, 255);
      }
    for (let i = 0; i < n - 1; i++) M.I.push(s + i, s + n + i, s + i + 1, s + i + 1, s + n + i, s + n + i + 1);
  };
  const cap = (M, ring, col) => {
    const s = M.P.length / 3;
    let x = 0,
      y = 0,
      z = 0;
    for (const p of ring) {
      x += p[0];
      y += p[1];
      z += p[2];
    }
    M.P.push(x / ring.length, y / ring.length, z / ring.length);
    M.C.push(...col, 255);
    for (const p of ring) {
      M.P.push(...p);
      M.C.push(...col, 255);
    }
    for (let i = 1; i < ring.length; i++) M.I.push(s, s + i, s + i + 1);
  };
  const beam = tiers > 1 ? 0.098 : 0.14,
    H = tiers > 1 ? 0.075 : 0.1; // hull
  const half = (z, f) => {
    const bow = 0.5 - (1 - f) * 0.07,
      t = Math.max(0, (z + 0.1) / (bow + 0.1));
    return z > bow ? 0 : beam * (0.8 + 0.2 * f) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.3)), 0.8) * (z < -0.3 ? 0.93 + (0.07 * (z + 0.5)) / 0.2 : 1);
  };
  const ring = (f, y) => {
    const R = [],
      n = 26;
    for (let i = 0; i <= n; i++) {
      const z = -0.5 + ((1 - (1 - f) * 0.07) * i) / n;
      R.push([half(z, f), y + H * 0.42 * f * Math.pow(Math.max(0, z + 0.1), 1.6) * 2, z]);
    }
    const L = R.slice()
      .reverse()
      .map((p) => [-p[0], p[1], p[2]]);
    return [...R, ...L, R[0]];
  };
  const lv = [
    [0, -0.03, navy],
    [0.25, H * 0.18, navy],
    [0.3, H * 0.2, white],
    [0.6, H * 0.55, white],
    [1, H, white],
  ];
  for (let i = 0; i < lv.length - 1; i++) strip(A, ring(lv[i][0], lv[i][1]), ring(lv[i + 1][0], lv[i + 1][1]), lv[i][2]);
  const wl = ring(0.62, H * 0.57).map((p) => [p[0] * 1.012, p[1], p[2]]),
    wh = ring(0.78, H * 0.74).map((p) => [p[0] * 1.012, p[1], p[2]]);
  if (tiers > 1) {
    strip(B, wl.slice(7, 19), wh.slice(7, 19), glass);
    strip(B, wl.slice(34, 47), wh.slice(34, 47), glass);
  }
  cap(A, ring(0.97, H * 0.97), teak);
  const plan = (z0, z1, w, y, inset) => {
    const R = [],
      n = 20;
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / n;
      const c = Math.cos(a),
        s = Math.sin(a),
        e = 0.55;
      R.push([
        w * Math.sign(s) * Math.pow(Math.abs(s), e) * (1 - inset * 0.3),
        y,
        z1 - inset * 0.05 - (z1 - z0) * 0.42 * (1 - Math.pow(Math.abs(c), e)),
      ]);
    }
    R.push([w * 0.96, y, z0], [-w * 0.96, y, z0], R[0]);
    return R;
  };
  let y = H,
    z0 = -0.36,
    z1 = tiers > 1 ? 0.24 : 0.14,
    w = beam * 0.86;
  const th = tiers > 1 ? 0.042 : 0.075;
  for (let k = 0; k < tiers; k++) {
    const a = plan(z0, z1, w, y, 0),
      b = plan(z0, z1, w, y + th * 0.3, 0.1),
      c = plan(z0, z1, w, y + th * 0.82, 0.8),
      d = plan(z0 - 0.05, z1 - 0.012, w * 1.06, y + th * 0.82, 0.7),
      f = plan(z0 - 0.05, z1 - 0.012, w * 1.06, y + th, 0.75);
    strip(A, a, b, white);
    strip(B, b, c, glass);
    strip(A, d, f, white);
    cap(A, f, k === tiers - 1 ? white : teak);
    cap(A, d, grey);
    y += th;
    z0 += 0.075;
    z1 -= 0.085;
    w *= 0.86;
  }
  const pole = (x, z, r, y0, y1, dz) => {
    const q = (yy, o) => [0, 1, 2, 3, 4].map((i) => [x + r * Math.cos((i * Math.PI) / 2), yy, z + o + r * Math.sin((i * Math.PI) / 2)]);
    strip(A, q(y0, 0), q(y1, dz), white);
  };
  if (tiers > 1) {
    pole(w * 0.5, z0 + 0.03, 0.005, y, y + 0.05, -0.025);
    pole(-w * 0.5, z0 + 0.03, 0.005, y, y + 0.05, -0.025);
    pole(0, z0 + 0.01, 0.003, y, y + 0.11, -0.02);
  }
  return [A, B].map((M) => ({
    p: M.P,
    n: pc.calculateNormals(M.P, M.I),
    c: M.C.map((v, i) => (i % 4 === 3 ? v : Math.pow(v / 255, 2.2) * 255)),
    i: M.I,
  }));
}

export const toMesh = (dev, d) => {
  const m = new pc.Mesh(dev);
  m.setPositions(d.p);
  m.setNormals(d.n);
  m.setColors32(new Uint8Array(d.c));
  m.setIndices(d.i.length && d.p.length / 3 > 65000 ? new Uint32Array(d.i) : d.i);
  m.update(pc.PRIMITIVE_TRIANGLES);
  return m;
};
const HULLS = [null, null, null, null, [0.1, 0.17, 0.3], [0.16, 0.36, 0.4], [0.42, 0.1, 0.1], [0.62, 0.55, 0.42]];

const HARBOR = (x, z) => x > -190 && x < 500 && z > -330 && z < 285;

// Fill the harbor. Small boats sit side by side along the pontoons, big ones back onto the quays, like they do in the Med
export function makeBoats(app, world, quay, reflect, keepClear, lights) {
  const dev = app.graphicsDevice,
    root = new pc.Entity('Boats'),
    r = mulberry32(21),
    boats = [],
    layers = [pc.LAYERID_WORLD, reflect.id];
  const gel = makeMaterial({ gloss: 0.8, clearCoat: true });
  gel.diffuse = new pc.Color(0.78, 0.79, 0.8);
  gel.update();
  const glass = makeMaterial({ gloss: 0.95, metal: 0.5 }),
    raw = [1, 2, 3].map((t) => yachtMesh(dev, t)),
    kinds = raw.map((k) => k.map((d) => toMesh(dev, d))),
    width = (len) => len * (len > 20 ? 0.196 : 0.28),
    groups = new Map();
  const put = (x, z, len, yaw, alone) => {
    const b = { x, z, len, yaw, phase: r() * 7, half: width(len) / 2 };
    boats.push(b);
    if (len > 20 || alone) {
      const k = kinds[len > 42 ? 2 : len > 20 ? 1 : 0];
      b.e = new pc.Entity('yacht');
      b.e.addComponent('render', { meshInstances: [new pc.MeshInstance(k[0], gel), new pc.MeshInstance(k[1], glass)], castShadows: true, layers });
      b.e.setLocalScale(len, len, len);
      b.e.setLocalPosition(x, 0, z);
      b.e.setLocalEulerAngles(0, (yaw * 180) / Math.PI, 0);
      root.addChild(b.e);
      if (!alone)
        for (let i = 0; i < 5; i++) {
          const t = -0.32 + i * 0.13;
          for (const s of [-1, 1])
            lights.glow(
              x + Math.sin(yaw) * len * t + Math.cos(yaw) * b.half * s,
              len * 0.085,
              z + Math.cos(yaw) * len * t - Math.sin(yaw) * b.half * s,
              0.6,
              i % 2 ? [255, 224, 180] : [180, 220, 255],
            );
        }
      return b;
    }
    // small ones are merged a row at a time
    const id = Math.floor(x / 45) + ',' + Math.floor(z / 45);
    let g = groups.get(id);
    if (!g) groups.set(id, (g = { hull: new MB(), dark: new MB(), phase: r() * 6 }));
    const tint = HULLS[Math.floor(r() * HULLS.length)],
      sail = r() < 0.36,
      sn = Math.sin(yaw),
      cs = Math.cos(yaw),
      roll = (r() - 0.5) * 0.05,
      Q = (a, h, c) => [x + a * cs + c * sn, h, z - a * sn + c * cs];
    raw[0].forEach((d, q) => {
      const m = q ? g.dark : g.hull,
        s0 = m.count;
      for (let i = 0; i < d.p.length; i += 3) {
        const a = d.p[i] * len,
          h = d.p[i + 1] * len * (sail ? 0.82 : 1),
          c = d.p[i + 2] * len;
        m.p.push(...Q(a, h + a * roll, c));
        m.n.push(d.n[i] * cs + d.n[i + 2] * sn, d.n[i + 1], -d.n[i] * sn + d.n[i + 2] * cs);
        m.uv.push(0, 0);
        const k = (i / 3) * 4,
          low = tint && !q && h < len * 0.085;
        m.c.push(low ? tint[0] * 255 : d.c[k], low ? tint[1] * 255 : d.c[k + 1], low ? tint[2] * 255 : d.c[k + 2], 255);
      }
      for (const v of d.i) m.i.push(v + s0);
    });
    if (sail) {
      const H = len * (1.15 + r() * 0.3),
        m = g.hull,
        al = [150, 152, 154],
        cl = [
          [14, 32, 70],
          [150, 146, 134],
          [20, 60, 56],
        ][Math.floor(r() * 3)],
        deck = len * 0.12;
      m.tube(Q(0, deck, len * 0.08), Q(H * roll, H, len * 0.06), 0.065, al, 7, 0.04);
      m.tube(Q(0, deck + len * 0.1, len * 0.06), Q(0, deck + len * 0.105, -len * 0.33), 0.05, al, 6);
      m.tube(Q(0, deck + len * 0.13, len * 0.05), Q(0, deck + len * 0.125, -len * 0.32), 0.14, cl, 8, 0.08);
      for (const e of [
        [0, len * 0.09, len * 0.47],
        [0, len * 0.09, -len * 0.47],
        [len * 0.12, deck, len * 0.04],
        [-len * 0.12, deck, len * 0.04],
      ])
        m.tube(Q(...e), Q(H * roll, H * 0.98, len * 0.06), 0.011, [90, 92, 94], 4);
      m.tube(Q(-len * 0.05, H * 0.62, len * 0.07), Q(len * 0.05, H * 0.62, len * 0.07), 0.02, al, 5);
      if (r() < 0.35) lights.glow(...Q(H * roll, H + 0.1, len * 0.06), 0.5, [255, 240, 220]);
    } else if (r() < 0.4) {
      const m = g.hull,
        cl = [
          [232, 230, 222],
          [20, 40, 76],
          [50, 92, 96],
        ][Math.floor(r() * 3)];
      for (const a of [-1, 1])
        for (const c of [-0.3, -0.05])
          m.tube(Q(a * len * 0.09, len * 0.12, c * len), Q(a * len * 0.09, len * 0.27, c * len), 0.02, [150, 152, 154], 5);
      const p = Q(0, len * 0.275, -len * 0.17);
      m.box(p[0], p[1], p[2], len * 0.21, 0.05, len * 0.3, cl, yaw);
    }
    if (r() < 0.12) lights.glow(...Q(0, len * 0.2, -len * 0.1), 0.6, [255, 206, 140]);
    return b;
  };
  // nothing but water under the whole hull, and no other boat
  const fits = (x, z, len, yaw) => {
    const sn = Math.sin(yaw),
      cs = Math.cos(yaw),
      w = width(len) / 2 + 0.5;
    for (let t = -0.5; t <= 0.5; t += 0.125)
      for (const o of [-w, 0, w]) if (world.sdf(world.land, x + sn * len * t + cs * o, z + cs * len * t - sn * o) > -0.25) return false;
    for (const b of boats) {
      if (Math.hypot(b.x - x, b.z - z) > (b.len + len) / 2 + 3) continue;
      for (let t = -0.5; t <= 0.5; t += 0.1) {
        const px = x + sn * len * t - b.x,
          pz = z + cs * len * t - b.z,
          a = clamp(px * Math.sin(b.yaw) + pz * Math.cos(b.yaw), -b.len / 2, b.len / 2),
          d = Math.hypot(px - Math.sin(b.yaw) * a, pz - Math.cos(b.yaw) * a);
        if (d < b.half + w + 0.4) return false;
      }
    }
    return true;
  };
  const spots = quay.filter((q) => HARBOR(q.x, q.z)),
    mixed = spots.slice();
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  const inner = (q) => q.pier || (q.x > -132 && q.x < -20 && q.z > -110 && q.z < 215),
    row = spots
      .filter(inner)
      .sort(
        (a, b) =>
          Math.round(Math.atan2(a.nx, a.nz) * 2.5) - Math.round(Math.atan2(b.nx, b.nz) * 2.5) ||
          Math.round((a.x * a.nx + a.z * a.nz) / 5) - Math.round((b.x * b.nx + b.z * b.nz) / 5) ||
          a.x * -a.nz + a.z * a.nx - (b.x * -b.nz + b.z * b.nx),
      );
  const place = (list, size, limit) => {
    let n = 0,
      len = 0;
    for (const q of list) {
      if (n >= limit) break;
      if (keepClear.some((k) => Math.hypot(k[0] - q.x, k[1] - q.z) < k[2])) continue;
      len = len || size(q);
      if (!len) continue;
      const gap = len * 0.5 + 0.9,
        x = q.x + q.nx * gap,
        z = q.z + q.nz * gap,
        yaw = Math.atan2(q.nx, q.nz) + (r() < 0.25 && len < 20 ? Math.PI : 0);
      if (fits(x, z, len, yaw)) {
        put(x, z, len, yaw);
        n++;
        len = 0;
      } else if (r() < 0.25) len = 0;
    }
  };
  place(mixed, (q) => (q.x > 150 && !q.pier ? 44 + r() * 20 : 0), 9);
  place(mixed, (q) => (q.x > -30 && !inner(q) ? 24 + r() * 14 : 0), 16);
  place(row, () => 8 + r() * 6.5, 400);
  place(mixed, () => 6.5 + r() * 5, 60);
  for (const [x, z, len, yaw] of [
    [640, 120, 62, 0.5],
    [760, -260, 38, 2.2],
    [560, 420, 26, 1.1],
  ])
    put(x, z, len, yaw);
  for (const g of groups.values()) {
    g.e = new pc.Entity('small boats');
    g.e.addComponent('render', {
      meshInstances: [new pc.MeshInstance(g.hull.toMesh(dev), gel), new pc.MeshInstance(g.dark.toMesh(dev), glass)],
      castShadows: true,
      layers,
    });
    root.addChild(g.e);
  }
  for (const b of boats) world.addSolid({ x: b.x, z: b.z, yaw: b.yaw, len: b.len * 0.5 - b.half * 0.9, r: b.half * 0.95, top: 99 });
  // a few under way outside the harbor
  const movers = [
    [720, 330, 46, -2.2, 5],
    [900, 60, 60, -1.1, 4],
    [700, 620, 14, 2.5, 9],
  ].map(([x, z, len, yaw, v]) => ({ ...put(x, z, len, yaw, true), v }));
  app.root.addChild(root);
  return {
    count: boats.length,
    update(t, cam) {
      for (const g of groups.values()) g.e.setLocalPosition(0, Math.sin(t * 0.9 + g.phase) * 0.035, 0);
      for (const b of boats) {
        if (!b.e) continue;
        const d = (b.x - cam.x) ** 2 + (b.z - cam.z) ** 2;
        if (d > 40000) continue;
        const k = 8 / b.len;
        b.e.setLocalPosition(b.x, Math.sin(t * 0.9 + b.phase) * 0.05 * Math.min(1, k + 0.3), b.z);
        b.e.setLocalEulerAngles(Math.sin(t * 0.7 + b.phase) * 0.7 * k, (b.yaw * 180) / Math.PI, Math.sin(t * 1.1 + b.phase * 2) * 1.5 * k);
      }
      for (const m of movers) {
        const d = ((m.v * t + 500) % 1000) - 500;
        m.e.setLocalPosition(m.x + Math.sin(m.yaw) * d, Math.sin(t * 0.8) * 0.1, m.z + Math.cos(m.yaw) * d);
      }
    },
  };
}
