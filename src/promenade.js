import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, canvasTex, clamp, disc, lerp, lin, makeMaterial, meshEntity, mulberry32 } from './kit.js';
import { grime, matte } from './materials.js';

// The real port has two floors. Up top, level with the boulevard: umbrella pines in stone planters, flags and the fair.
// Down below, against the wall: restaurants, then the pool and the water. White railings and stairs in between.
export function makePromenade(app, world, reflect, ledge, trees, lights, taken = []) {
  const root = new pc.Entity('Promenade'),
    r = mulberry32(64),
    M = new MB(),
    W = new MB(),
    G = new MB(),
    C = new MB(),
    A = new MB(),
    S = new MB(),
    E = new MB(),
    white = [226, 224, 218],
    stone = [204, 196, 180];
  // put the pieces of wall in order, north to south
  const L = ledge.filter((q) => q.hi - q.lo > 0.6).sort((a, b) => a.z - b.z),
    path = [];
  for (const q of L) {
    const p = path[path.length - 1];
    if (p && Math.hypot(q.x - p.x, q.z - p.z) < 0.9) continue;
    path.push({ x: q.x, z: q.z, nx: q.nx, nz: q.nz, hi: q.hi, lo: q.lo });
  }
  for (let k = 0; k < 3; k++)
    for (let i = 1; i < path.length - 1; i++) {
      const a = path[i - 1],
        b = path[i + 1],
        p = path[i];
      p.nx = (a.nx + b.nx + p.nx) / 3;
      p.nz = (a.nz + b.nz + p.nz) / 3;
      const l = Math.hypot(p.nx, p.nz) || 1;
      p.nx /= l;
      p.nz /= l;
    }
  let s = 0;
  path.forEach((p, i) => {
    if (i) s += Math.hypot(p.x - path[i - 1].x, p.z - path[i - 1].z);
    p.s = s;
  });
  const at = (d) => {
      let i = 1;
      while (i < path.length - 1 && path[i].s < d) i++;
      const a = path[i - 1],
        b = path[i],
        t = clamp((d - a.s) / (b.s - a.s || 1), 0, 1),
        q = {};
      for (const k of ['x', 'z', 'nx', 'nz', 'hi', 'lo']) q[k] = lerp(a[k], b[k], t);
      q.tx = -q.nz;
      q.tz = q.nx;
      if (q.tz < 0) {
        q.tx = -q.tx;
        q.tz = -q.tz;
      }
      return q;
    },
    atZ = (z) => {
      let i = 0;
      while (i < path.length - 1 && path[i].z < z) i++;
      return path[i].s;
    };
  const solid = (x, z, rad, top) => world.addSolid({ x, z, r: rad, top }),
    used = taken.slice(),
    busy = (x, z, m) => taken.some((u) => Math.hypot(u[0] - x, u[1] - z) < u[2] + m),
    box = (m, p, u, y, o, sx, sy, sz, col) => m.box(p.x + p.tx * u + p.nx * o, y, p.z + p.tz * u + p.nz * o, sx, sy, sz, col, Math.atan2(p.nx, p.nz));

  // stairs that run down along the wall
  for (const z of [-128, -14, 78, 168]) {
    const p = at(atZ(z)),
      drop = p.hi - p.lo;
    if (drop < 1) continue;
    const steps = Math.round(drop / 0.165),
      len = steps * 0.31,
      w = 2.5;
    world.stairs.push({
      x: p.x,
      z: p.z,
      tx: p.tx,
      tz: p.tz,
      nx: p.nx,
      nz: p.nz,
      landing: 2.4,
      len,
      width: w,
      steps,
      top: p.hi,
      bottom: p.lo,
      s: atZ(z),
    });
    box(M, p, -1.2, (p.hi + p.lo) / 2, w / 2, 2.4, drop, w, stone);
    for (let i = 0; i < steps; i++) {
      const y = p.hi - (i + 1) * (drop / steps);
      if (y - p.lo < 0.02) break;
      box(M, p, (i + 0.5) * (len / steps), (y + p.lo) / 2, w / 2, len / steps + 0.01, y - p.lo, w, i % 2 ? stone : [198, 190, 174]);
    }
    const a = (u, y, o) => [p.x + p.tx * u + p.nx * o, y, p.z + p.tz * u + p.nz * o];
    M.tube(a(-2.4, p.hi + 0.95, w), a(0, p.hi + 0.95, w), 0.03, white, 8);
    M.tube(a(0, p.hi + 0.95, w), a(len, p.lo + 0.95, w), 0.03, white, 8);
    for (let u = -2.4; u <= len + 0.01; u += 1.2) {
      const y = u < 0 ? p.hi : lerp(p.hi, p.lo, u / len);
      M.tube(a(u, y - 0.1, w), a(u, y + 0.95, w), 0.022, white, 6);
    }
    world.addSolid({
      x: p.x + p.tx * (len / 2 - 1) + p.nx * (w + 0.12),
      z: p.z + p.tz * (len / 2 - 1) + p.nz * (w + 0.12),
      yaw: Math.atan2(p.tx, p.tz),
      len: len / 2 + 1.2,
      r: 0.1,
      top: p.hi + 1,
    });
    M.tube(a(-2.4, p.hi + 0.95, 0), a(-2.4, p.hi + 0.95, w), 0.03, white, 8);
    for (let o = 0.3; o < w; o += 0.55) M.tube(a(-2.4, p.hi, o), a(-2.4, p.hi + 0.95, o), 0.018, white, 6);
    world.addSolid({
      x: p.x - p.tx * 2.5 + (p.nx * w) / 2,
      z: p.z - p.tz * 2.5 + (p.nz * w) / 2,
      yaw: Math.atan2(p.nx, p.nz),
      len: w / 2,
      r: 0.12,
      top: p.hi + 1,
    });
    lights.lamp(...a(len, p.lo + 3, w + 0.6), 0.6);
  }
  const onStairs = (d, pad = 0) => world.stairs.some((q) => d > q.s - q.landing - 0.3 - pad && d < q.s + q.len + 0.6 + pad),
    gap = (d) => world.stairs.some((q) => d > q.s - q.landing + 0.1 && d < q.s + 0.1);

  // coping and white railing along the top, with a lamp every so often
  const total = path[path.length - 1].s;
  for (let d = 0; d < total - 1.4; d += 1.4) {
    const a = at(d),
      b = at(d + 1.4),
      P = (q, o, y) => [q.x + q.nx * o, y, q.z + q.nz * o];
    M.quad(P(a, 0.16, a.hi + 0.06), P(b, 0.16, b.hi + 0.06), P(b, -0.26, b.hi + 0.06), P(a, -0.26, a.hi + 0.06), stone);
    M.quad(P(a, 0.16, a.hi - 0.16), P(b, 0.16, b.hi - 0.16), P(b, 0.16, b.hi + 0.06), P(a, 0.16, a.hi + 0.06), stone);
    if (gap(d + 0.7)) continue;
    A.quad(P(a, -0.04, a.hi + 0.04), P(b, -0.04, b.hi + 0.04), P(b, -0.04, b.hi + 1.06), P(a, -0.04, a.hi + 1.06), white, [
      [0, 1],
      [1.12, 1],
      [1.12, 0],
      [0, 0],
    ]);
    M.tube(P(a, -0.04, a.hi + 1.07), P(b, -0.04, b.hi + 1.07), 0.032, white, 8);
    M.tube(P(a, -0.04, a.hi), P(a, -0.04, a.hi + 1.07), 0.028, white, 6);
  }

  // restaurants built into the wall, with tables outside
  const names = ['Brasserie du Port', 'La Marée', 'Chez Marius', 'Trattoria Blu', 'Le Grill', 'Bar des Pins', 'Sushi Quai', 'Crêperie'],
    seats = [],
    sign = canvasTex(app, 1024, 1024, (g, w, h) => {
      names.forEach((n, i) => {
        const y = (i * h) / 8;
        g.fillStyle = ['#17302c', '#7a1f1c', '#1c3a5e', '#2b2a28', '#5a3a1c', '#284a34', '#23232a', '#8a4a20'][i];
        g.fillRect(0, y, w, h / 8);
        g.fillStyle = '#f6ecd6';
        g.font = `${i % 2 ? 'italic ' : ''}600 74px Georgia, serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(n, w / 2, y + h / 16 + 4);
      });
    });
  let k = 0;
  for (let d = 6; d < total - 10; d += 9.4) {
    const p = at(d + 4.2),
      H = p.hi - p.lo;
    if (
      H < 2.3 ||
      onStairs(d + 4.2, 4.6) ||
      world.sdf(world.road, p.x + p.nx * 5, p.z + p.nz * 5) > -1.2 ||
      world.sdf(world.pool, p.x + p.nx * 4, p.z + p.nz * 4) > -2
    )
      continue;
    const y = p.lo,
      h = Math.min(H - 0.35, 3),
      Q = (u, v, o) => [p.x + p.tx * u + p.nx * o, y + v, p.z + p.tz * u + p.nz * o],
      cloth = [
        [150, 34, 32],
        [30, 92, 84],
        [222, 210, 184],
        [34, 62, 112],
      ][k % 4],
      fr = [40, 42, 44],
      i = k % 8;
    k++;
    const quad = (m, u0, v0, u1, v1, o, c, uv) => m.quad(Q(u1, v0, o), Q(u0, v0, o), Q(u0, v1, o), Q(u1, v1, o), c, uv);
    quad(M, -4.1, 0, 4.1, h, 0.05, [66, 48, 36]);
    quad(G, -3.9, 0.35, 3.9, h - 0.45, 0.08, [22, 28, 34]);
    for (let u = -3.9; u <= 3.91; u += 1.3) box(M, p, u, y + h / 2 - 0.05, 0.1, 0.1, h - 0.1, 0.07, fr);
    box(M, p, 0, y + 0.2, 0.1, 7.9, 0.4, 0.08, fr);
    box(M, p, 0, y + h - 0.2, 0.12, 8.3, 0.5, 0.14, fr);
    quad(
      S,
      -2.1,
      h - 0.42,
      2.1,
      h + 0.02,
      0.2,
      [255, 255, 255],
      [
        [1, (i + 1) / 8 - 0.004],
        [0, (i + 1) / 8 - 0.004],
        [0, i / 8 + 0.004],
        [1, i / 8 + 0.004],
      ].map(([u, v]) => [1 - u, v]),
    );
    const n = 12;
    for (let q = 0; q < n; q++) {
      const u0 = -4.2 + (q * 8.4) / n,
        u1 = u0 + 8.4 / n,
        c = q % 2 ? [236, 230, 214] : cloth;
      C.quad(Q(u1, h - 0.85, 2.9), Q(u0, h - 0.85, 2.9), Q(u0, h - 0.38, 0.16), Q(u1, h - 0.38, 0.16), c);
      C.quad(
        Q(u1, h - 1.08, 2.9),
        Q(u0, h - 1.08, 2.9),
        Q(u0, h - 0.85, 2.9),
        Q(u1, h - 0.85, 2.9),
        c.map((v) => v * 0.86),
      );
    }
    for (const u of [-4.1, 4.1]) M.tube(Q(u, 0, 2.8), Q(u, h - 0.86, 2.8), 0.03, white, 6);
    for (let u = -3; u <= 3.1; u += 1.5) {
      E.sphere(...Q(u, h - 1.0, 1.6), 0.07, [255, 214, 150], 8);
      lights.glow(...Q(u, h - 1.0, 1.6), 0.5);
    }
    lights.lamp(...Q(0, h - 1.05, 2.2), 0.3);
    for (const [u, o] of [
      [-3, 1.7],
      [-0.2, 1.8],
      [2.8, 1.6],
      [-1.7, 4.3],
      [1.5, 4.4],
    ]) {
      const c = Q(u, 0, o);
      if (world.sdf(world.road, c[0], c[2]) > -1) continue;
      const ty = world.ground(c[0], c[2]);
      M.tube([c[0], ty, c[2]], [c[0], ty + 0.72, c[2]], 0.035, [48, 50, 52], 8);
      M.box(c[0], ty + 0.735, c[2], 0.78, 0.035, 0.78, [238, 234, 226], Math.atan2(p.nx, p.nz));
      solid(c[0], c[2], 0.42, ty + 0.9);
      for (const v of [-0.68, 0.68]) {
        const x = c[0] + p.tx * v,
          z = c[2] + p.tz * v,
          yaw = Math.atan2(-p.tx * v, -p.tz * v),
          sn = Math.sin(yaw),
          cs = Math.cos(yaw);
        M.box(x, ty + 0.45, z, 0.42, 0.04, 0.42, [146, 104, 66], yaw);
        M.box(x - sn * 0.2, ty + 0.72, z - cs * 0.2, 0.42, 0.5, 0.03, [146, 104, 66], yaw);
        for (const [a, b] of [
          [-0.18, -0.18],
          [0.18, -0.18],
          [-0.18, 0.18],
          [0.18, 0.18],
        ])
          M.box(x + a * cs + b * sn, ty + 0.22, z - a * sn + b * cs, 0.03, 0.44, 0.03, [66, 48, 34], yaw);
        seats.push({ x, z, y: ty, yaw });
      }
    }
    world.addSolid({ x: p.x + p.nx * 0.1, z: p.z + p.nz * 0.1, yaw: Math.atan2(p.tx, p.tz), len: 4, r: 0.2, top: 99 });
  }

  // upstairs: a line of pines by the boulevard in stone planters, flags by the rail, benches between
  const up = (d, o) => {
    const p = at(d);
    return [p.x - p.nx * o, p.z - p.nz * o, p];
  };
  for (let d = 4; d < total - 4; d += 9.2) {
    const p = at(d);
    let o = 6,
      last = null;
    while (o < 34 && world.sdf(world.road, p.x - p.nx * o, p.z - p.nz * o) < -1.9) o += 0.5;
    if (o >= 34 || o < 11) continue;
    last = [p.x - p.nx * (o - 0.4), p.z - p.nz * (o - 0.4)];
    if (busy(last[0], last[1], 1.6)) continue;
    const y = world.ground(...last),
      ry = Math.atan2(p.nx, p.nz);
    M.box(last[0], y + 0.28, last[1], 4.2, 0.6, 1.9, stone, ry);
    M.box(last[0], y + 0.6, last[1], 4.4, 0.1, 2.1, [214, 206, 190], ry);
    M.box(last[0], y + 0.66, last[1], 3.7, 0.05, 1.5, [74, 60, 44], ry);
    trees.big(last[0], last[1], y + 0.5, 9.5 + r() * 3);
    world.addSolid({ x: last[0], z: last[1], yaw: ry + Math.PI / 2, len: 1.3, r: 0.95, top: y + 0.7 });
    used.push([last[0], last[1], 3]);
    if (r() < 0.5) trees.bush(last[0] + p.tx * 1.4, last[1] + p.tz * 1.4, y + 0.5, 0.7);
  }
  for (let d = 9; d < total - 6; d += 11) {
    if (onStairs(d, 1)) continue;
    const [x, z, p] = up(d, 1.5),
      y = world.ground(x, z);
    M.tube([x, y, z], [x, y + 11, z], 0.075, [238, 238, 236], 10, 0.045);
    M.tube([x, y, z], [x, y + 0.5, z], 0.13, [238, 238, 236], 10);
    E.sphere(x, y + 11.05, z, 0.09, [214, 176, 90], 8);
    trees.flags.push({ x, y: y + 10.8, z });
    solid(x, z, 0.14, 99);
    used.push([x, z, 0.8]);
    const [bx, bz] = up(d + 5.5, 2.3);
    if (!onStairs(d + 5.5, 1)) {
      const by = world.ground(bx, bz),
        ry = Math.atan2(p.nx, p.nz);
      for (const o of [-0.15, 0, 0.15]) M.box(bx + p.nx * o, by + 0.46, bz + p.nz * o, 2, 0.04, 0.12, [138, 98, 62], ry);
      M.box(bx - p.nx * 0.26, by + 0.74, bz - p.nz * 0.26, 2, 0.26, 0.04, [138, 98, 62], ry);
      for (const o of [-0.8, 0.8]) M.box(bx + p.tx * o, by + 0.23, bz + p.tz * o, 0.07, 0.46, 0.46, [50, 54, 52], ry);
      solid(bx, bz, 0.7, by + 0.9);
      trees.seats.push({ x: bx, z: bz, y: by, yaw: Math.atan2(p.nx, p.nz) });
      used.push([bx, bz, 1.4]);
    }
  }
  for (let d = 14; d < total - 6; d += 23) {
    const [x, z] = up(d, 9.5),
      y = world.ground(x, z);
    if (world.sdf(world.road, x, z) > -1.5 || busy(x, z, 0.4)) continue;
    M.tube([x, y, z], [x, y + 0.6, z], 0.13, [40, 46, 46], 10, 0.09);
    M.tube([x, y + 0.6, z], [x, y + 5.2, z], 0.06, [40, 46, 46], 8);
    for (const v of [-0.45, 0.45]) {
      M.tube([x, y + 4.9, z], [x + v, y + 5.1, z], 0.03, [40, 46, 46], 6);
      E.sphere(x + v, y + 5.32, z, 0.2, [255, 232, 196], 12);
      lights.glow(x + v, y + 5.32, z, 1.3);
    }
    lights.lamp(x, y + 5, z, 1.3);
    solid(x, z, 0.2, 99);
    used.push([x, z, 0.8]);
  }

  // ---------- the fair ----------
  const fair = { parts: [] },
    F = (d, o) => {
      const [x, z, p] = up(d, o);
      return { x, z, y: world.ground(x, z), p };
    };
  {
    const q = F(atZ(118), 10.5),
      R = 11.5,
      cy = q.y + R + 1.8,
      yaw = Math.atan2(q.p.nx, q.p.nz) + Math.PI / 2,
      tx = Math.sin(yaw),
      tz = Math.cos(yaw),
      wheel = new MB(),
      bulbs = new MB();
    fair.wheel = { x: q.x, y: cy, z: q.z, yaw, R }; // big wheel, side on to the boulevard so the view from the top is the harbor
    for (const s of [-1, 1]) {
      for (const u of [-5.2, 5.2])
        M.tube(
          [q.x + Math.cos(yaw) * s * 1.7 + tx * u, q.y, q.z - Math.sin(yaw) * s * 1.7 + tz * u],
          [q.x + Math.cos(yaw) * s * 1.25, cy, q.z - Math.sin(yaw) * s * 1.25],
          0.17,
          white,
          10,
        );
      M.box(q.x + Math.cos(yaw) * s * 1.7, q.y + 0.12, q.z - Math.sin(yaw) * s * 1.7, 0.5, 0.26, 11.6, [120, 120, 118], yaw);
      for (const rr of [R, R - 0.9])
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * 6.2832,
            b = ((i + 1) / 40) * 6.2832;
          wheel.tube([s * 0.95, Math.sin(a) * rr, Math.cos(a) * rr], [s * 0.95, Math.sin(b) * rr, Math.cos(b) * rr], 0.06, white, 6);
        }
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * 6.2832;
        wheel.tube([s * 0.95, 0, 0], [s * 0.95, Math.sin(a) * R, Math.cos(a) * R], 0.035, white, 6);
        for (let v = 2; v < R; v += 0.85) bulbs.sphere(s * 1.02, Math.sin(a) * v, Math.cos(a) * v, 0.06, i % 2 ? [255, 210, 140] : [255, 90, 80], 6);
      }
    }
    wheel.tube([-1.3, 0, 0], [1.3, 0, 0], 0.35, [206, 60, 50], 14);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.2832;
      wheel.tube([-0.95, Math.sin(a) * R, Math.cos(a) * R], [0.95, Math.sin(a) * R, Math.cos(a) * R], 0.05, white, 6);
    }
    fair.wheelMesh = wheel;
    fair.bulbs = bulbs;
    const cab = new MB();
    cab.box(0, -2.2, 0, 1.5, 0.75, 1.5, [226, 226, 222]);
    cab.box(0, -2.5, 0, 1.56, 0.18, 1.56, [190, 44, 40]);
    cab.box(0, -0.72, 0, 1.6, 0.14, 1.6, [190, 44, 40]);
    for (const a of [-0.7, 0.7]) for (const b of [-0.7, 0.7]) cab.tube([a, -1.9, b], [a, -0.75, b], 0.03, white, 6);
    cab.tube([0, -0.7, 0], [0, 0, 0], 0.05, white, 6);
    fair.cab = cab;
    for (const u of [-3.6, 0, 3.6]) solid(q.x + tx * u, q.z + tz * u, 1.9, 99);
    used.push([q.x, q.z, 9]);
    lights.lamp(q.x, q.y + 6, q.z, 1.1, [1, 0.6, 0.45]);
  }
  {
    const q = F(atZ(86), 10.5),
      base = new MB(),
      top = new MB();
    fair.round = { x: q.x, y: q.y, z: q.z };
    base.tube([0, 0, 0], [0, 0.35, 0], 4.1, [196, 60, 54], 36);
    disc(base, 0, 0.35, 0, 4.1, [168, 118, 74], 36);
    base.tube([0, 0.35, 0], [0, 4, 0], 0.7, [236, 226, 204], 16);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.2832,
        b = ((i + 1) / 24) * 6.2832,
        c = i % 2 ? [236, 226, 204] : [196, 44, 48],
        P = (an, h, rr) => [Math.cos(an) * rr, h, Math.sin(an) * rr];
      top.tri([0, 5.5, 0], P(b, 4.1, 4.4), P(a, 4.1, 4.4), c);
      top.quad(P(a, 3.65, 4.4), P(b, 3.65, 4.4), P(b, 4.1, 4.4), P(a, 4.1, 4.4), i % 2 ? [214, 170, 84] : [236, 226, 204]);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.2832,
        rr = i % 2 ? 3.4 : 2.4,
        x = Math.cos(a) * rr,
        z = Math.sin(a) * rr,
        c = [
          [238, 236, 230],
          [112, 74, 48],
          [40, 40, 44],
          [196, 150, 100],
        ][i % 4],
        tx = -Math.sin(a),
        tz = Math.cos(a);
      base.tube([x, 0.35, z], [x, 4, z], 0.035, [214, 170, 84], 8);
      base.tube([x - tx * 0.45, 1.35, z - tz * 0.45], [x + tx * 0.45, 1.42, z + tz * 0.45], 0.22, c, 12);
      base.tube([x + tx * 0.42, 1.45, z + tz * 0.42], [x + tx * 0.72, 1.95, z + tz * 0.72], 0.13, c, 10, 0.1);
      base.tube([x + tx * 0.68, 1.95, z + tz * 0.68], [x + tx * 0.98, 1.78, z + tz * 0.98], 0.1, c, 10, 0.07);
      base.box(x, 1.6, z, 0.34, 0.08, 0.4, [180, 36, 40], -a);
      for (const s of [-1, 1])
        for (const o of [-0.36, 0.34])
          base.tube(
            [x + tx * o + Math.cos(a) * 0.12 * s, 1.3, z + tz * o + Math.sin(a) * 0.12 * s],
            [x + tx * (o + s * 0.18) + Math.cos(a) * 0.12 * s, 0.72, z + tz * (o + s * 0.18) + Math.sin(a) * 0.12 * s],
            0.055,
            c,
            6,
            0.04,
          );
    }
    base.smoothNormals(40);
    fair.roundMesh = [base, top];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.2832;
      lights.glow(q.x + Math.cos(a) * 4.42, q.y + 3.72, q.z + Math.sin(a) * 4.42, 0.55, i % 2 ? [255, 190, 110] : [255, 120, 90]);
    }
    solid(q.x, q.z, 4.3, 99);
    used.push([q.x, q.z, 5.5]);
    lights.lamp(q.x, q.y + 3.2, q.z, 1.0, [1, 0.72, 0.42]);
  }
  const wares = ['Gaufres', 'Glaces', 'Socca', 'Crêpes', 'Barbe à Papa', 'Limonade', 'Jeux', 'Tir aux Ballons'],
    board = canvasTex(app, 512, 1024, (g, w, h) =>
      wares.forEach((n, i) => {
        const y = (i * h) / 8;
        g.fillStyle = ['#b8322c', '#1f6a8a', '#d08a24', '#2e6a4a'][i % 4];
        g.fillRect(0, y, w, h / 8);
        g.fillStyle = '#fff6e0';
        g.font = '700 66px Georgia, serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(n, w / 2, y + h / 16 + 3, w - 30);
      }),
    ),
    B = new MB();
  fair.stalls = [];
  let wi = 0;
  for (const z of [-150, -100, -58, -24, 14, 46, 60, 100, 136, 150, 164, 180, 196])
    for (const side of z > 40 ? [4.2, 16.5] : [15.5]) {
      const q = F(atZ(z), side),
        p = q.p;
      if (world.sdf(world.road, q.x - p.nx * 2, q.z - p.nz * 2) > -3.4 || used.some((u) => Math.hypot(u[0] - q.x, u[1] - q.z) < u[2] + 1.7)) continue;
      const f = side < 10 ? -1 : 1,
        ry = Math.atan2(p.nx * f, p.nz * f),
        sn = Math.sin(ry),
        cs = Math.cos(ry),
        Q = (a, h, b) => [q.x + a * cs + b * sn, q.y + h, q.z - a * sn + b * cs],
        cl = [
          [196, 44, 48],
          [30, 104, 128],
          [214, 146, 40],
          [40, 108, 76],
        ][wi % 4],
        bx = (a, h, b, x, y, zz, c) => M.box(...Q(a, h, b), x, y, zz, c, ry);
      bx(0, 1.25, -0.95, 3, 2.5, 0.08, [214, 202, 178]);
      bx(0, 0.55, -1.0, 3.02, 1.1, 0.06, cl);
      for (let i = 0; i < 6; i++) bx(-1.25 + i * 0.5, 1.75, -1.0, 0.06, 1.3, 0.04, cl);
      for (const a of [-1.47, 1.47]) {
        bx(a, 1.25, -0.2, 0.07, 2.5, 1.55, [214, 202, 178]);
        bx(a, 1.25, 1.0, 0.08, 2.5, 0.08, white);
      }
      bx(0, 0.52, 0.85, 3, 1.04, 0.1, cl);
      bx(0, 1.07, 0.85, 3.15, 0.07, 0.6, [150, 108, 70]);
      for (let i = 0; i < 9; i++)
        bx(
          -1.2 + i * 0.3,
          1.2,
          0.72 + (i % 2) * 0.1,
          0.17,
          0.2,
          0.17,
          [
            [226, 150, 60],
            [214, 60, 70],
            [240, 220, 170],
            [90, 150, 90],
          ][(i + wi) % 4],
        );
      for (let i = 0; i < 10; i++) {
        const a = -1.65 + i * 0.33,
          c = i % 2 ? [240, 234, 218] : cl;
        C.quad(Q(a, 2.35, 1.75), Q(a + 0.33, 2.35, 1.75), Q(a + 0.33, 3.0, -0.1), Q(a, 3.0, -0.1), c);
        C.quad(
          Q(a, 2.13, 1.75),
          Q(a + 0.33, 2.13, 1.75),
          Q(a + 0.33, 2.35, 1.75),
          Q(a, 2.35, 1.75),
          c.map((v) => v * 0.86),
        );
        C.quad(Q(a, 3.0, -0.1), Q(a + 0.33, 3.0, -0.1), Q(a + 0.33, 2.5, -1.1), Q(a, 2.5, -1.1), c);
      }
      const i = wi++ % 8;
      B.quad(
        Q(-1.1, 2.62, 1.28),
        Q(1.1, 2.62, 1.28),
        Q(1.1, 3.17, 1.28),
        Q(-1.1, 3.17, 1.28),
        [255, 255, 255],
        [
          [0, (i + 1) / 8 - 0.004],
          [1, (i + 1) / 8 - 0.004],
          [1, i / 8 + 0.004],
          [0, i / 8 + 0.004],
        ],
      );
      for (let g = 0; g < 7; g++)
        lights.glow(
          ...Q(-1.5 + g * 0.5, 2.1, 1.78),
          0.4,
          [
            [255, 200, 120],
            [255, 110, 90],
            [120, 200, 255],
          ][g % 3],
        );
      lights.lamp(...Q(0, 2.5, 3.2), 0.18);
      world.addSolid({ x: q.x, z: q.z, yaw: ry + Math.PI / 2, len: 0.7, r: 1.15, top: 99 });
      used.push([q.x, q.z, 2.4]);
      fair.stalls.push({ x: Q(0.2, 0, -0.35)[0], z: Q(0, 0, -0.35)[2], y: q.y, yaw: ry, front: Q(0, 0, 2.4) });
    }
  // strings of lights zigzag over the fair
  for (let d = atZ(56); d < atZ(196); d += 7) {
    const a = up(d, 2.2),
      b = up(d + 3.5, 18.5),
      y0 = world.ground(a[0], a[1]) + 5.4,
      y1 = world.ground(b[0], b[1]) + 5.6,
      n = 13;
    let pr = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        q = [lerp(a[0], b[0], t), lerp(y0, y1, t) - Math.sin(t * Math.PI) * 0.9, lerp(a[1], b[1], t)];
      if (pr) M.tube(pr, q, 0.012, [30, 30, 32], 4);
      pr = q;
      if (i % 2) {
        E.sphere(q[0], q[1] - 0.08, q[2], 0.05, [255, 220, 160], 6);
        lights.glow(q[0], q[1] - 0.08, q[2], 0.34);
      }
    }
    for (const q of [a, b]) {
      const y = world.ground(q[0], q[1]);
      M.tube([q[0], y, q[1]], [q[0], y + 5.7, q[1]], 0.05, [60, 62, 62], 6);
      solid(q[0], q[1], 0.1, 99);
    }
  }

  // the open middle: café terraces under parasols, and round flower beds with a palm and a bench around them
  const free = (x, z, rad) =>
    world.sdf(world.road, x, z) < -rad - 1.4 &&
    world.sdf(world.low, x, z) < -rad - 0.6 &&
    world.sdf(world.building, x, z) < -rad - 0.6 &&
    !used.some((u) => Math.hypot(u[0] - x, u[1] - z) < u[2] + rad);
  const parasol = (x, y, z, col, rad = 1.35) => {
    M.tube([x, y, z], [x, y + 2.55, z], 0.028, [236, 234, 228], 6);
    M.tube([x, y, z], [x, y + 0.09, z], 0.24, [90, 92, 92], 12);
    for (let q = 0; q < 8; q++) {
      const a = (t, rr, h) => [x + Math.cos(t) * rr, y + h, z + Math.sin(t) * rr],
        t0 = q * 0.7854,
        t1 = t0 + 0.7854,
        c = q % 2 ? col : [240, 235, 222];
      C.tri([x, y + 2.72, z], a(t1, rad, 2.28), a(t0, rad, 2.28), c);
      C.quad(a(t0, rad, 2.12), a(t1, rad, 2.12), a(t1, rad, 2.28), a(t0, rad, 2.28), c);
    }
  };
  const wood = [150, 108, 70],
    chair = (x, y, z, yaw, c) => {
      const sn = Math.sin(yaw),
        cs = Math.cos(yaw),
        P = (a, h, b) => [x + a * cs + b * sn, y + h, z - a * sn + b * cs];
      M.box(...P(0, 0.45, 0), 0.42, 0.04, 0.42, c, yaw);
      M.box(...P(0, 0.74, -0.2), 0.42, 0.46, 0.03, c, yaw);
      for (const [a, b] of [
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ])
        M.box(...P(a, 0.22, b), 0.03, 0.44, 0.03, [60, 62, 62], yaw);
    };
  let isle = 0;
  for (let d = 8; d < total - 8; d += 4)
    for (const o of [8, 12.5, 17]) {
      const kind = isle % 3,
        rad = kind === 1 ? 1.9 : 3.3,
        [x, z, p] = up(d, o);
      if (!free(x, z, rad)) continue;
      const y = world.ground(x, z),
        ry = Math.atan2(p.nx, p.nz);
      if (kind === 1) {
        M.tube([x, y, z], [x, y + 0.46, z], 1.5, stone, 28);
        M.tube([x, y + 0.46, z], [x, y + 0.52, z], 1.62, [216, 208, 192], 28);
        disc(M, x, y + 0.53, z, 1.62, [216, 208, 192], 28);
        disc(M, x, y + 0.545, z, 1.25, [70, 56, 42], 24);
        trees.palm(x, z, y + 0.5, 5.5 + r() * 2.5);
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * 6.2832;
          trees.flower(x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9, y + 0.52, 0.42);
        }
        solid(x, z, 1.62, y + 0.6);
        for (let i = 0; i < 3; i++) {
          const a = r() * 6.28;
          trees.seats.push({ x: x + Math.cos(a) * 1.72, z: z + Math.sin(a) * 1.72, y, yaw: Math.atan2(Math.cos(a), Math.sin(a)) });
        }
        used.push([x, z, 1.9 + 2.6]);
      } else {
        const col = [
            [196, 60, 54],
            [34, 96, 110],
            [222, 180, 84],
            [52, 96, 66],
          ][isle % 4],
          seat = isle % 2 ? wood : [214, 210, 200],
          at2 = (u, v) => [x + p.tx * u + p.nx * v, z + p.tz * u + p.nz * v];
        for (const [u, v] of [
          [-1.5, -1.3],
          [1.5, -1.3],
          [-1.5, 1.3],
          [1.5, 1.3],
        ]) {
          const [a, b] = at2(u, v),
            g = world.ground(a, b);
          M.tube([a, g, b], [a, g + 0.72, b], 0.03, [60, 62, 62], 8);
          M.tube([a, g + 0.71, b], [a, g + 0.745, b], 0.38, [240, 236, 226], 18);
          disc(M, a, g + 0.746, b, 0.38, [240, 236, 226], 18);
          if (r() < 0.7) {
            M.tube([a + 0.1, g + 0.745, b], [a + 0.1, g + 0.86, b], 0.03, [220, 150, 60], 8);
            M.tube([a - 0.12, g + 0.745, b + 0.05], [a - 0.12, g + 0.82, b + 0.05], 0.04, [250, 250, 248], 8);
          }
          solid(a, b, 0.4, g + 0.8);
          for (const q of [-0.66, 0.66]) {
            const [cx, cz] = at2(u + q, v),
              yaw = Math.atan2(-p.tx * q, -p.tz * q);
            chair(cx, g, cz, yaw, seat);
            seats.push({ x: cx, z: cz, y: g, yaw });
          }
        }
        parasol(...((q) => [q[0], y, q[1]])(at2(-1.5, 0)), col, 1.7);
        parasol(...((q) => [q[0], y, q[1]])(at2(1.5, 0)), col, 1.7);
        for (const u of [-3, 3]) {
          const [a, b] = at2(u, 0);
          M.box(a, y + 0.24, b, 0.42, 0.48, 3.6, [226, 220, 206], ry);
          for (let v = -1.4; v <= 1.41; v += 0.7) {
            const [c, e] = at2(u, v);
            trees.bush(c, e, y + 0.42, 0.42);
          }
          world.addSolid({ x: a, z: b, yaw: ry, len: 1.6, r: 0.24, top: y + 0.8 });
        }
        lights.lamp(...((q) => [q[0], y + 2.1, q[1]])(at2(0, 0)), 0.22);
        used.push([x, z, 3.3 + 2.2]);
      }
      isle++;
    }

  // Casino Square is the brightest corner of town: old street lamps with three globes, and light washing up the front of the casino
  {
    const done = [];
    for (const [cx, cz, rings] of [
      [300, -462, [10, 19, 28, 38]],
      [322, -418, [10, 20]],
      [250, -455, [8, 18]],
    ])
      for (const R of rings)
        for (let i = 0; i < Math.round(R * 0.55); i++) {
          const a = (i / Math.round(R * 0.55)) * 6.2832 + R,
            x = cx + Math.cos(a) * R,
            z = cz + Math.sin(a) * R;
          if (
            !world.inside(x, z, 4) ||
            world.sdf(world.road, x, z) > -0.7 ||
            world.sdf(world.building, x, z) > -1.6 ||
            used.some((u) => Math.hypot(u[0] - x, u[1] - z) < u[2] + 0.6) ||
            done.some((u) => Math.hypot(u[0] - x, u[1] - z) < 10.5)
          )
            continue;
          done.push([x, z]);
          const y = world.ground(x, z),
            k = [34, 48, 44];
          M.tube([x, y, z], [x, y + 0.7, z], 0.17, k, 12, 0.1);
          M.tube([x, y + 0.7, z], [x, y + 3.7, z], 0.06, k, 10);
          for (let q = 0; q < 3; q++) {
            const t = q * 2.094,
              gx = q === 0 ? 0 : Math.cos(t) * 0.42,
              gz = q === 0 ? 0 : Math.sin(t) * 0.42,
              gy = q === 0 ? 4.0 : 3.55;
            if (q) M.tube([x, y + 3.2, z], [x + gx, y + gy - 0.15, z + gz], 0.025, k, 6);
            E.sphere(x + gx, y + gy, z + gz, 0.17, [255, 230, 190], 12);
            lights.glow(x + gx, y + gy, z + gz, 1.0);
          }
          lights.lamp(x, y + 3.6, z, 0.6);
          solid(x, z, 0.2, 99);
          used.push([x, z, 0.9]);
        }
  }

  // sun loungers and parasols around the pool
  for (const f of world.map.pools) {
    const P = [];
    for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]);
    const cx = P.reduce((q, p) => q + p[0], 0) / P.length,
      cz = P.reduce((q, p) => q + p[1], 0) / P.length;
    if (Math.hypot(cx + 159, cz - 45) > 12) continue;
    for (let ang = 0; ang < 6.28; ang += 0.012) {
      const dx = Math.cos(ang),
        dz = Math.sin(ang);
      let R = 3;
      while (R < 45 && world.sdf(world.pool, cx + dx * R, cz + dz * R) > -3.4) R += 0.4;
      const x = cx + dx * R,
        z = cz + dz * R;
      if (
        world.sdf(world.low, x, z) < 1.6 ||
        world.sdf(world.road, x, z) > -1.2 ||
        world.sdf(world.building, x, z) > -1.6 ||
        used.some((u) => Math.hypot(u[0] - x, u[1] - z) < u[2] + 1.15)
      )
        continue;
      const y = world.ground(x, z),
        e = 0.6,
        gx = world.sdf(world.pool, x + e, z) - world.sdf(world.pool, x - e, z),
        gz = world.sdf(world.pool, x, z + e) - world.sdf(world.pool, x, z - e),
        ry = Math.atan2(gx, gz),
        sn = Math.sin(ry),
        cs = Math.cos(ry),
        Q = (a, h, b) => [x + a * cs + b * sn, y + h, z - a * sn + b * cs];
      M.box(...Q(0, 0.3, 0.25), 0.66, 0.07, 1.4, [236, 234, 228], ry);
      C.quad(Q(-0.33, 0.35, -0.45), Q(0.33, 0.35, -0.45), Q(0.33, 0.8, -1.0), Q(-0.33, 0.8, -1.0), [40, 96, 150]);
      C.quad(Q(-0.31, 0.345, 0.95), Q(0.31, 0.345, 0.95), Q(0.31, 0.345, -0.45), Q(-0.31, 0.345, -0.45), [40, 96, 150]);
      for (const [a, b] of [
        [-0.28, 0.8],
        [0.28, 0.8],
        [-0.28, -0.3],
        [0.28, -0.3],
      ])
        M.box(...Q(a, 0.14, b), 0.04, 0.28, 0.04, [220, 220, 216], ry);
      used.push([x, z, 0.9]);
      solid(x, z, 0.5, y + 0.6);
      if (used.length % 4 === 0) {
        const c = Q(0.9, 0, -0.7);
        M.tube([c[0], y, c[2]], [c[0], y + 2.3, c[2]], 0.025, white, 6);
        for (let q = 0; q < 8; q++) {
          const a0 = q * 0.7854,
            a1 = a0 + 0.7854;
          C.tri(
            [c[0], y + 2.45, c[2]],
            [c[0] + Math.cos(a1) * 1.25, y + 2.05, c[2] + Math.sin(a1) * 1.25],
            [c[0] + Math.cos(a0) * 1.25, y + 2.05, c[2] + Math.sin(a0) * 1.25],
            q % 2 ? [240, 238, 232] : [40, 96, 150],
          );
        }
      }
    }
  }

  const both = [pc.LAYERID_WORLD, reflect.id],
    add = (n, m, mat, o, parent = root) => {
      if (!m.count) return null;
      const e = meshEntity(app, n, lin(m), mat, o);
      e.render.layers = both;
      parent.addChild(e);
      return e;
    };
  const rails = canvasTex(
      app,
      128,
      64,
      (g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = '#fff';
        g.fillRect(0, h - 10, w, 5);
        for (let x = 1; x < w; x += 12.8) g.fillRect(x, 0, 3.4, h);
      },
      true,
    ),
    ma = matte({ gloss: 0.5 });
  ma.opacityMap = rails;
  ma.opacityMapChannel = 'a';
  ma.alphaTest = 0.35;
  ma.alphaToCoverage = true;
  ma.update();
  const soft = grime(matte({ gloss: 0.32 }), 'soft');
  const signs = (tex) => {
    const m = makeMaterial({ map: tex, gloss: 0.3 });
    m.emissive = new pc.Color(1, 1, 1);
    m.emissiveMap = tex;
    m.emissiveIntensity = 0.1;
    m.update();
    lights.signs.push(m);
    return m;
  };
  const bulb = matte({ gloss: 0.6 });
  bulb.emissive = new pc.Color(1, 0.8, 0.5);
  bulb.emissiveIntensity = 0.15;
  bulb.update();
  lights.bulbs.push(bulb);
  add('stone', M, soft, { castShadows: true });
  add('glass', G, grime(matte({ gloss: 0.93, metal: 0.1 }), 'glass'), {});
  add('cloth', C, matte({ gloss: 0.1 }), { castShadows: true });
  add('railing', A, ma, { uv: true, castShadows: true });
  add('signs', S, signs(sign), { uv: true });
  add('boards', B, signs(board), { uv: true });
  add('bulbs', E, bulb, {});
  void W;
  {
    const w = fair.wheel,
      e = new pc.Entity('big wheel'),
      spin = (fair.spin = new pc.Entity('spin'));
    e.setPosition(w.x, w.y, w.z);
    e.setEulerAngles(0, (w.yaw * 180) / Math.PI, 0);
    e.addChild(spin);
    add('rim', fair.wheelMesh, soft, { castShadows: true }, spin);
    const lampMat = matte({});
    lampMat.emissive = new pc.Color(1, 1, 1);
    lampMat.emissiveVertexColor = true;
    lampMat.emissiveIntensity = 0.2;
    lampMat.update();
    lights.bulbs.push(lampMat);
    lampMat.big = true;
    add('rim lights', fair.bulbs, lampMat, {}, spin);
    fair.cabs = [];
    const mesh = lin(fair.cab).toMesh(app.graphicsDevice, false);
    for (let i = 0; i < 20; i++) {
      const c = new pc.Entity('cabin');
      c.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, soft)], castShadows: true, layers: both });
      e.addChild(c);
      fair.cabs.push(c);
    }
    root.addChild(e);
  }
  {
    const q = fair.round,
      e = (fair.carousel = new pc.Entity('carousel'));
    e.setPosition(q.x, q.y, q.z);
    add('horses', fair.roundMesh[0], soft, { castShadows: true }, e);
    add('tent', fair.roundMesh[1], matte({ gloss: 0.15 }), { castShadows: true }, e);
    root.addChild(e);
  }
  app.root.addChild(root);
  return {
    root,
    used,
    seats,
    fair,
    path,
    update(t) {
      const a = t * 0.09,
        R = fair.wheel.R;
      fair.spin.setLocalEulerAngles((-a * 180) / Math.PI, 0, 0);
      fair.cabs.forEach((c, i) => {
        const b = a + (i / 20) * 6.2832;
        c.setLocalPosition(0, Math.sin(b) * R, Math.cos(b) * R);
        c.setLocalEulerAngles(Math.sin(t * 1.3 + i) * 2, 0, 0);
      });
      fair.carousel.setEulerAngles(0, t * 22, 0);
    },
  };
}
