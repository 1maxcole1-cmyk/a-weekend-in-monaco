import * as pc from '../vendor/playcanvas.min.mjs';
import { clamp, makeMaterial, mulberry32 } from './kit.js';

// a motor yacht, 1 unit long (bow at +z), built from lofted shapes. tiers = number of decks
function yachtMesh(dev, tiers) {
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
  return [A, B].map((M) => {
    const N = pc.calculateNormals(M.P, M.I),
      m = new pc.Mesh(dev);
    m.setPositions(M.P);
    m.setNormals(N);
    m.setColors32(new Uint8Array(M.C));
    m.setIndices(M.I);
    m.update(pc.PRIMITIVE_TRIANGLES);
    return m;
  });
}

const HARBOR = (x, z) => x > -190 && x < 500 && z > -330 && z < 285;

// Fill the harbor: every free stretch of quay gets a boat, parked stern first like they do in the Med
export function makeBoats(app, world, quay, reflect, keepClear) {
  const dev = app.graphicsDevice,
    root = new pc.Entity('Boats'),
    r = mulberry32(21);
  const gel = makeMaterial({ gloss: 0.8, clearCoat: true });
  gel.diffuse = new pc.Color(0.72, 0.73, 0.75);
  gel.update();
  const glass = makeMaterial({ gloss: 0.95, metal: 0.5 }),
    kinds = [1, 2, 3].map((t) => yachtMesh(dev, t)),
    boats = [];
  const width = (len) => len * (len > 20 ? 0.196 : 0.28);
  const put = (x, z, len, yaw) => {
    const k = kinds[len > 42 ? 2 : len > 20 ? 1 : 0],
      e = new pc.Entity('yacht');
    e.addComponent('render', {
      meshInstances: [new pc.MeshInstance(k[0], gel), new pc.MeshInstance(k[1], glass)],
      castShadows: true,
      layers: [pc.LAYERID_WORLD, reflect.id],
    });
    e.setLocalScale(len, len, len);
    e.setLocalPosition(x, 0, z);
    e.setLocalEulerAngles(0, (yaw * 180) / Math.PI, 0);
    root.addChild(e);
    const b = { e, x, z, len, yaw, phase: r() * 7, half: width(len) / 2 };
    boats.push(b);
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
  const spots = quay.filter((q) => HARBOR(q.x, q.z));
  for (let i = spots.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [spots[i], spots[j]] = [spots[j], spots[i]];
  }
  const place = (list, size, limit) => {
    let n = 0;
    for (const q of list) {
      if (n >= limit) break;
      if (keepClear.some((k) => Math.hypot(k[0] - q.x, k[1] - q.z) < k[2])) continue;
      const len = size(q);
      if (!len) continue;
      const gap = len * 0.5 + 1.4,
        x = q.x + q.nx * gap,
        z = q.z + q.nz * gap,
        yaw = Math.atan2(q.nx, q.nz);
      if (fits(x, z, len, yaw)) {
        put(x, z, len, yaw);
        n++;
      }
    }
  };
  place(spots, (q) => (q.x > 150 && !q.pier ? 44 + r() * 20 : 0), 9);
  place(spots, (q) => (q.x > -60 && !q.pier ? 24 + r() * 14 : 0), 16);
  place(spots, (q) => (q.pier ? 12 + r() * 10 : 0), 60);
  place(spots, () => 7 + r() * 5, 90);
  for (const [x, z, len, yaw] of [
    [640, 120, 62, 0.5],
    [760, -260, 38, 2.2],
    [560, 420, 26, 1.1],
  ])
    put(x, z, len, yaw);
  for (const b of boats) world.solids.push({ x: b.x, z: b.z, yaw: b.yaw, len: b.len * 0.5 - b.half * 0.9, r: b.half * 0.95, top: 99 });
  // a few under way outside the harbor
  const movers = [
    [720, 330, 46, -2.2, 5],
    [900, 60, 60, -1.1, 4],
    [700, 620, 14, 2.5, 9],
  ].map(([x, z, len, yaw, v]) => ({ ...put(x, z, len, yaw), v }));
  app.root.addChild(root);
  return {
    count: boats.length,
    update(t, cam) {
      for (const b of boats) {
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
