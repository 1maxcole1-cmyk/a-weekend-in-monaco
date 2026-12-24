import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, blocks, canvasTex, lerp, lin, makeMaterial, mulberry32 } from './kit.js';
import { grime, matte } from './materials.js';
import { AREA } from './ground.js';
import { carMesh, wheelMesh } from './traffic.js';

// copy one mesh into another, turned and moved into place
function stamp(dst, src, x, y, z, yaw, tilt = 0) {
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    b = dst.count;
  for (let i = 0; i < src.p.length; i += 3) {
    const px = src.p[i],
      py = src.p[i + 1],
      pz = src.p[i + 2],
      nx = src.n[i],
      nz = src.n[i + 2];
    dst.p.push(x + px * c + pz * s, y + py + pz * tilt, z - px * s + pz * c);
    dst.n.push(nx * c + nz * s, src.n[i + 1], -nx * s + nz * c);
  }
  for (const v of src.c) dst.c.push(v);
  for (const v of src.uv) dst.uv.push(v);
  for (const v of src.i) dst.i.push(v + b);
}

// Street lamps, parked cars and scooters, trees and gardens, benches, bins, bollards and hedges
export function makeProps(app, world, reflect, keepClear, trees, lights, lanes, lap) {
  const hf = (x, z) => world.ground(x, z),
    r = mulberry32(4242),
    used = keepClear.map((k) => [k[0], k[1], k[2]]),
    grid = new Map(),
    info = { cars: 0, scooters: 0, lamps: 0 };
  const cell = (x, z) => Math.floor(x / 10) * 9973 + Math.floor(z / 10),
    put = (x, z, m) => {
      const k = cell(x, z);
      let g = grid.get(k);
      if (!g) grid.set(k, (g = []));
      g.push([x, z, m]);
    };
  const clear = (x, z, m) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const g = grid.get(cell(x + i * 10, z + j * 10));
        if (g) for (const u of g) if ((u[0] - x) ** 2 + (u[1] - z) ** 2 < (m + u[2]) ** 2) return false;
      }
    return used.every((u) => (u[0] - x) ** 2 + (u[1] - z) ** 2 > (m + u[2]) ** 2);
  };
  const onLand = (x, z, m) =>
      world.sdf(world.land, x, z) > m &&
      world.sdf(world.building, x, z) < -m &&
      world.sdf(world.pool, x, z) < -m &&
      (world.wallAt(x, z) == null || Math.abs(world.wallAt(x, z)) > m),
    inArea = (x, z) => x > AREA.x0 && x < AREA.x1 && z > AREA.z0 && z < AREA.z1,
    solid = (x, z, rad, top) => world.addSolid({ x, z, r: rad, top: hf(x, z) + top });
  const M = new MB(),
    P = new MB(),
    D = new MB(),
    G = new MB(),
    T = new MB();

  // ---------- along the streets ----------
  const roads = world.map.roads.map(([w, cls, lanes, oneway, f]) => {
    const L = [];
    for (let i = 0; i < f.length; i += 2) L.push([f[i], f[i + 1]]);
    return { w, cls, lanes, oneway, P: L };
  });
  const along = (step, off, fn) => {
    for (const q of roads)
      for (const side of [1, -1]) {
        const { w, cls, P: L } = q;
        let s = step * 0.4;
        for (let i = 0; i < L.length - 1; i++) {
          const a = L[i],
            b = L[i + 1],
            l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (l < 0.1) continue;
          const dx = (b[0] - a[0]) / l,
            dz = (b[1] - a[1]) / l;
          while (s < l) {
            const o = (w / 2 + off) * side,
              x = a[0] + dx * s - dz * o,
              z = a[1] + dz * s + dx * o;
            if (inArea(x, z)) fn(x, z, dx, dz, side, cls, w, q);
            s += step;
          }
          s -= l;
        }
      }
  };
  const lamp = (x, z, dx, dz) => {
    const y = hf(x, z),
      c = [40, 46, 45],
      a = Math.atan2(dx, dz);
    M.tube([x, y - 0.2, z], [x, y + 0.9, z], 0.13, c, 10, 0.09);
    M.tube([x, y + 0.9, z], [x, y + 6.6, z], 0.075, c, 10, 0.05);
    let p = [x, y + 6.6, z];
    for (let k = 1; k <= 6; k++) {
      const t = (k / 6) * 1.5,
        q = [x + dx * 1.4 * Math.sin(t), y + 6.6 + 0.75 * (1 - Math.cos(t)), z + dz * 1.4 * Math.sin(t)];
      M.tube(p, q, 0.042, c, 8);
      p = q;
    }
    M.box(p[0], p[1] - 0.05, p[2], 0.3, 0.12, 0.62, c, a);
    M.box(p[0], p[1] - 0.12, p[2], 0.22, 0.03, 0.5, [252, 244, 224], a);
    lights.glow(p[0], p[1] - 0.18, p[2], 1.5);
    lights.lamp(p[0], p[1] - 0.4, p[2], 1.25);
    info.lamps++;
  };
  along(24, 0.7, (x, z, dx, dz, side, cls) => {
    if (cls > 3 || !onLand(x, z, 0.45) || world.sdf(world.road, x, z) > -0.35 || !clear(x, z, 1.3)) return;
    lamp(x, z, dz * side, -dx * side);
    put(x, z, 0.5);
    solid(x, z, 0.17, 7);
  });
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
      [120, 86, 60],
    ],
    kinds = ['sedan', 'city', 'suv', 'city', 'super', 'sedan', 'van'],
    cache = new Map(),
    model = (k, c) => {
      const id = k + c;
      if (!cache.has(id)) cache.set(id, carMesh(k, PAINT[c], 1));
      return cache.get(id);
    };
  const rims = new Map(),
    rim = (R, s) => {
      const id = R * s;
      if (!rims.has(id)) rims.set(id, wheelMesh(R, true, s));
      return rims.get(id);
    },
    wheel = (dst, x, y, z, yaw, tilt, w, R) => {
      const s = Math.sin(yaw),
        c = Math.cos(yaw);
      stamp(dst, rim(R, w[3]), x + w[0] * c + w[2] * s, y + w[1] + w[2] * tilt, z - w[0] * s + w[2] * c, yaw);
    };
  const scooter = (x, z, yaw, col) => {
    const y = hf(x, z),
      cs = Math.cos(yaw),
      sn = Math.sin(yaw),
      Q = (a, b, c) => [x + a * cs + c * sn, y + b, z - a * sn + c * cs],
      B = (m, a, b, c, sx, sy, sz, k) => {
        const p = Q(a, b, c);
        m.box(p[0], p[1], p[2], sx, sy, sz, k, yaw);
      };
    for (const q of [-0.62, 0.62]) M.tube(Q(-0.06, 0.24, q), Q(0.06, 0.24, q), 0.24, [18, 18, 19], 9);
    B(P, 0, 0.5, -0.5, 0.3, 0.34, 0.72, col);
    B(M, 0, 0.36, 0.08, 0.32, 0.08, 0.6, [30, 30, 32]);
    B(M, 0, 0.72, -0.42, 0.26, 0.12, 0.7, [22, 22, 24]);
    P.quad(Q(-0.2, 0.36, 0.42), Q(0.2, 0.36, 0.42), Q(0.13, 0.95, 0.5), Q(-0.13, 0.95, 0.5), col);
    M.tube(Q(0, 0.3, 0.62), Q(0, 1.02, 0.46), 0.035, [60, 60, 62], 6);
    M.tube(Q(-0.32, 1.03, 0.45), Q(0.32, 1.03, 0.45), 0.02, [30, 30, 30], 5);
    D.quad(Q(-0.17, 1, 0.52), Q(0.17, 1, 0.52), Q(0.13, 1.36, 0.4), Q(-0.13, 1.36, 0.4), [60, 70, 80]);
    info.scooters++;
  };
  const park = (x, z, dx, dz, side, scoot, yBase) => {
    const e = 2,
      g = (yBase(x + dx * e, z + dz * e) - yBase(x - dx * e, z - dz * e)) / (e * 2);
    if (Math.abs(g) > 0.2) return;
    put(x, z, 2.2);
    if (scoot) {
      const yaw = Math.atan2(dx, dz) + 1.3 * side;
      for (let q = 0; q < 7; q++)
        scooter(x + dx * (q - 3) * 0.76, z + dz * (q - 3) * 0.76, yaw + (r() - 0.5) * 0.12, PAINT[Math.floor(r() * PAINT.length)]);
      for (const u of [-1.8, 0, 1.8]) world.addSolid({ x: x + dx * u, z: z + dz * u, r: 0.95, top: hf(x, z) + 1.2 });
      return;
    }
    const flip = r() < 0.12,
      dir = (side > 0 ? 1 : -1) * (flip ? -1 : 1),
      yaw = Math.atan2(dx * dir, dz * dir) + (r() - 0.5) * 0.04,
      m = model(kinds[Math.floor(r() * kinds.length)], Math.floor(r() * PAINT.length)),
      y = yBase(x, z) + 0.01;
    stamp(P, m.C, x, y, z, yaw, g * dir);
    stamp(D, m.M, x, y, z, yaw, g * dir);
    stamp(G, m.G, x, y, z, yaw, g * dir);
    stamp(T, m.T, x, y, z, yaw, g * dir);
    for (const q of m.wheels) wheel(M, x, y, z, yaw, g * dir, q, m.R);
    world.addSolid({ x, z, yaw, len: m.len / 2 - m.w, r: m.w + 0.05, top: y + 1.4 });
    info.cars++;
  };
  // by the kerb where the street is wide enough to leave a lane free, otherwise in a bay cut into a wide pavement
  let run = 0,
    mode = 0;
  const pick = () => {
    if (--run < 0) {
      run = 3 + Math.floor(r() * 9);
      const q = r();
      mode = q < 0.3 ? 0 : q < 0.44 ? 2 : 1;
    }
    return mode;
  };
  // a marked bay: dark tarmac with white lines round it
  const bay = (x, z, dx, dz, len, wid) => {
    const nx = -dz,
      nz = dx,
      P4 = (a, b, h) => {
        const X = x + dx * a + nx * b,
          Z = z + dz * a + nz * b;
        return [X, hf(X, Z) + h, Z];
      },
      n = Math.ceil(len / 1.5),
      line = (a0, b0, a1, b1, w) => {
        const l = Math.hypot(a1 - a0, b1 - b0),
          ux = (a1 - a0) / l,
          uz = (b1 - b0) / l,
          q = Math.ceil(l / 1.5);
        for (let k = 0; k < q; k++) {
          const s = lerp(0, l, k / q),
            e = lerp(0, l, (k + 1) / q),
            c = (d, o) => P4(a0 + ux * d - uz * o, b0 + uz * d + ux * o, 0.034);
          M.quad(c(s, w), c(e, w), c(e, -w), c(s, -w), [226, 224, 216]);
        }
      };
    for (let k = 0; k < n; k++) {
      const a = -len / 2 + (len * k) / n,
        b = a + len / n;
      M.quad(P4(a, wid / 2, 0.02), P4(b, wid / 2, 0.02), P4(b, -wid / 2, 0.02), P4(a, -wid / 2, 0.02), [58, 58, 61]);
    }
    line(-len / 2, -wid / 2, -len / 2, wid / 2, 0.05);
    line(len / 2, -wid / 2, len / 2, wid / 2, 0.05);
    line(-len / 2, wid / 2, len / 2, wid / 2, 0.05);
    line(-len / 2, -wid / 2, len / 2, -wid / 2, 0.05);
  };
  const track = (x, z, m) => {
    const q = lap.find(x, z);
    return q && q.d < m;
  };
  along(5.8, -1.0, (x, z, dx, dz, side, cls) => {
    if (
      !pick() ||
      cls < 1 ||
      !clear(x, z, 2.5) ||
      world.sdf(world.road, x, z) < 0.7 ||
      lanes.laneGap(x, z) < 2 ||
      !onLand(x, z, 1.3) ||
      track(x, z, 9)
    )
      return;
    park(x, z, dx, dz, side, mode === 2, (a, b) => world.base(a, b));
  });
  along(5.8, 1.35, (x, z, dx, dz, side, cls) => {
    if (
      !pick() ||
      cls > 3 ||
      world.sdf(world.road, x, z) > -1.05 ||
      world.sdf(world.green, x, z) > -0.6 ||
      !clear(x, z, 2.6) ||
      !onLand(x, z, 1.6) ||
      world.sdf(world.plaza, x, z) > 0 ||
      track(x, z, 10)
    )
      return;
    const nx = -dz * side,
      nz = dx * side;
    // leave room to walk behind it, and check the whole length is on the pavement
    for (const a of [-2.7, 0, 2.7]) {
      const X = x + dx * a,
        Z = z + dz * a;
      if (
        world.sdf(world.building, X + nx * 1.1, Z + nz * 1.1) > -1.5 ||
        world.sdf(world.road, X, Z) > -0.9 ||
        world.sdf(world.road, X + nx, Z + nz) > -1.2
      )
        return;
    }
    if (Math.abs(hf(x + nx, z + nz) - hf(x - nx, z - nz)) > 0.3) return;
    bay(x, z, dx, dz, 5.6, 2.2);
    park(x, z, dx, dz, side, mode === 2, (a, b) => world.base(a, b) + 0.13);
  });
  // trees between the kerb and the buildings, bollards, bins
  along(11, 1.35, (x, z, dx, dz, side, cls) => {
    if (cls > 3 || !onLand(x, z, 1.5) || world.sdf(world.road, x, z) > -0.8 || !clear(x, z, 4.2) || r() < 0.2) return;
    const y = hf(x, z);
    M.box(x, y + 0.02, z, 1.3, 0.05, 1.3, [70, 60, 50], Math.atan2(dx, dz));
    if (y < 5 && r() < 0.5) trees.palm(x, z, y, 6.5 + r() * 3);
    else trees.round(x, z, y, 6 + r() * 2.5);
    put(x, z, 1);
    solid(x, z, 0.26, 4);
  });
  along(2.1, 0.35, (x, z, dx, dz, side, cls, w) => {
    if (
      cls > 2 ||
      (Math.floor(x / 40) + Math.floor(z / 40)) % 3 ||
      !onLand(x, z, 0.3) ||
      world.sdf(world.road, x, z) > -0.15 ||
      world.sdf(world.green, x, z) > 0 ||
      !clear(x, z, 0.5)
    )
      return;
    const y = hf(x, z);
    M.tube([x, y, z], [x, y + 0.85, z], 0.05, [52, 56, 58], 8);
    M.sphere(x, y + 0.88, z, 0.065, [196, 196, 192], 8);
    put(x, z, 0.1);
    solid(x, z, 0.08, 0.9);
  });
  along(47, 1.0, (x, z, dx, dz, side) => {
    if (!onLand(x, z, 0.6) || world.sdf(world.road, x, z) > -0.5 || !clear(x, z, 0.8)) return;
    const y = hf(x, z);
    M.tube([x, y, z], [x, y + 0.95, z], 0.23, [38, 74, 58], 12);
    M.tube([x, y + 0.95, z], [x, y + 1.0, z], 0.25, [30, 34, 34], 12, 0.12);
    put(x, z, 0.4);
    solid(x, z, 0.28, 1);
  });

  // ---------- gardens ----------
  for (const [x, z] of world.map.trees) {
    if (!onLand(x, z, 0.5) || world.sdf(world.road, x, z) > -0.4 || !clear(x, z, 1.2) || world.sdf(world.low, x, z) > 0) continue;
    const y = hf(x, z);
    if (y < 7 && r() < 0.6) trees.palm(x, z, y, 6 + r() * 4);
    else if (r() < 0.4) trees.pine(x, z, y, 7 + r() * 4);
    else trees.round(x, z, y, 6 + r() * 3);
    put(x, z, 1.4);
    solid(x, z, 0.28, 4);
  }
  for (let i = 0; i < 30000; i++) {
    const x = AREA.x0 + r() * (AREA.x1 - AREA.x0),
      z = AREA.z0 + r() * (AREA.z1 - AREA.z0),
      g = world.sdf(world.green, x, z);
    if (g < 0.45 || world.sdf(world.land, x, z) < 0.8 || world.sdf(world.building, x, z) > -0.6) continue;
    const wide = g > 2.4,
      q = r();
    if (!clear(x, z, wide ? 1.5 : 0.75)) continue;
    const y = world.base(x, z);
    if (wide && q < 0.62) {
      trees.mass(x, z, y, 5 + r() * 4.5);
      put(x, z, 1.7);
      solid(x, z, 0.3, 3);
    } else if (wide && q < 0.7) {
      trees.pine(x, z, y, 8 + r() * 5);
      put(x, z, 1.8);
      solid(x, z, 0.3, 3);
    } else if (q < 0.93) {
      trees.bush(x, z, y, 1 + r() * 1.3);
      put(x, z, 0.7);
    } else {
      trees.flower(x, z, y, 0.7 + r() * 0.5);
      put(x, z, 0.6);
    }
  }
  for (let i = 0; i < 5200; i++) {
    const x = world.x0 + 10 + r() * (world.n - 20),
      z = world.z0 + 10 + r() * (world.n - 20);
    if (inArea(x, z) || world.sdf(world.green, x, z) < 1.5 || world.sdf(world.land, x, z) < 1) continue;
    trees.mass(x, z, world.base(x, z), 6 + r() * 5);
  } // the hills behind
  // benches on squares and in parks
  for (const [bx, bz, dir] of world.map.benches) {
    if (!inArea(bx, bz) || !onLand(bx, bz, 0.8) || world.sdf(world.road, bx, bz) > -0.7 || !clear(bx, bz, 0.9)) continue;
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
    put(bx, bz, 1.1);
    trees.seats.push({ x: bx, z: bz, y, yaw });
    solid(bx, bz, 0.6, 0.9);
  }
  // mooring posts and lifebuoys along the water
  world.quaySpots.forEach((q, i) => {
    if (i % 9 || q.pier || q.y > 3.5) return;
    const x = q.x - q.nx * 0.45,
      z = q.z - q.nz * 0.45,
      y = q.y;
    M.tube([x, y, z], [x, y + 0.34, z], 0.1, [44, 46, 48], 10, 0.08);
    M.tube([x, y + 0.34, z], [x, y + 0.42, z], 0.16, [44, 46, 48], 10, 0.14);
  });

  const both = [pc.LAYERID_WORLD, reflect.id],
    white = makeMaterial({ gloss: 0.9 }),
    red = makeMaterial({ gloss: 0.8 });
  for (const [n, m, t, l] of [
    ['parked paint', P, makeMaterial({ gloss: 0.88, clearCoat: true, metal: 0.18 }), both],
    ['parked glass', D, matte({ gloss: 0.8 }), null],
    ['parked lamps', G, white, null],
    ['parked tails', T, red, null],
    ['street', M, grime(matte({ gloss: 0.4 }), 'soft'), both],
  ])
    if (m.count) app.root.addChild(blocks(app, n, lin(m), t, l ? { castShadows: true, layers: l } : { castShadows: n === 'parked glass' }, 90));
  void canvasTex;
  return { info, seats: trees.seats };
}
