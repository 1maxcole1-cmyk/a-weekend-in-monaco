import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, clamp, lerp, lin, meshEntity, mulberry32 } from './kit.js';
import { grime, matte, skin } from './materials.js';
import { KERB } from './world.js';

// The part of town you can walk around in
export const AREA = { x0: -440, z0: -740, x1: 620, z1: 460 };
const CELL = 2,
  TILE = 160;

// cut a polygon where a value crosses zero. Points are [x, z, ...values]
function split(poly, k) {
  const pos = [],
    neg = [],
    cut = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      u = a[k],
      v = b[k];
    (u >= 0 ? pos : neg).push(a);
    if (u >= 0 !== v >= 0) {
      const t = u / (u - v),
        p = a.map((q, j) => lerp(q, b[j], t));
      p[k] = 0;
      pos.push(p);
      neg.push(p);
      cut.push(p);
    }
  }
  return [pos.length > 2 ? pos : null, neg.length > 2 ? neg : null, cut.length === 2 ? cut : null];
}

// Builds the ground out of the distance fields, so every kerb and quay is a clean line instead of a staircase
export function makeGround(app, world, reflect) {
  const root = new pc.Entity('Ground'),
    tiles = new Map(),
    quay = [],
    names = ['road', 'paving', 'plaza', 'grass', 'sand', 'wood', 'pool'],
    ledge = [];
  let low = false; // which level we are building
  const tile = (name, x, z) => {
    const k = name + Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    let t = tiles.get(k);
    if (!t) tiles.set(k, (t = { name, m: new MB() }));
    return t.m;
  };
  const H = (x, z) => world.level(x, z, low),
    normal = (x, z) => {
      const e = 1.5,
        a = H(x - e, z) - H(x + e, z),
        b = H(x, z - e) - H(x, z + e),
        l = Math.hypot(a, 2 * e, b);
      return [a / l, (2 * e) / l, b / l];
    };
  const UV = { road: 3.2, paving: 2.4, plaza: 2.6, grass: 3, sand: 4, wood: 2.4, pool: 1 },
    white = [255, 255, 255];
  const flat = (name, poly, dy) => {
    const m = tile(name, poly[0][0], poly[0][1]),
      s = m.count,
      u = UV[name];
    for (const p of poly) {
      const n = normal(p[0], p[1]);
      m._v(p[0], H(p[0], p[1]) + dy, p[1], n[0], n[1], n[2], white, p[0] / u, p[1] / u);
    }
    for (let i = 1; i < poly.length - 1; i++) m.i.push(s, s + i, s + i + 1);
  };
  const wall = (mb, a, b, y0, y1, col) =>
    mb.quad(
      [a[0], y0(a), a[1]],
      [b[0], y0(b), b[1]],
      [b[0], y1(b), b[1]],
      [a[0], y1(a), a[1]],
      col,
      (() => {
        const k = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1,
          u = a[k] / 2.6,
          v = b[k] / 2.6;
        return [
          [u, y0(a) / 2.6],
          [v, y0(b) / 2.6],
          [v, y1(b) / 2.6],
          [u, y1(a) / 2.6],
        ];
      })(),
    );
  // a strip of pale granite along the top of every kerb
  const curb = (a, b) => {
    const gx = world.sdf(world.road, a[0] + 0.4, a[1]) - world.sdf(world.road, a[0] - 0.4, a[1]),
      gz = world.sdf(world.road, a[0], a[1] + 0.4) - world.sdf(world.road, a[0], a[1] - 0.4),
      l = Math.hypot(gx, gz) || 1,
      w = 0.2,
      o = (p, k) => [p[0] - (gx / l) * k, H(p[0], p[1]) + KERB + 0.012, p[1] - (gz / l) * k];
    const c = [o(a, -0.01), o(b, -0.01), o(b, w), o(a, w)],
      up = (c[1][2] - c[0][2]) * (c[3][0] - c[0][0]) - (c[1][0] - c[0][0]) * (c[3][2] - c[0][2]) > 0;
    if (up) kerbs.quad(...c, [186, 182, 172]);
    else kerbs.quad(c[1], c[0], c[3], c[2], [186, 182, 172]);
  };
  const walls = new MB(),
    kerbs = new MB(),
    quays = new MB(),
    tilesMb = new MB(),
    top = (p) => H(p[0], p[1]) + KERB;

  const nx = (AREA.x1 - AREA.x0) / CELL + 1,
    nz = (AREA.z1 - AREA.z0) / CELL + 1,
    NAMES = ['land', 'road', 'green', 'sand', 'pool', 'low', 'plaza'],
    F = [...NAMES, 'building', 'pier'].map(() => new Float32Array(nx * nz));
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = AREA.x0 + i * CELL,
        z = AREA.z0 + j * CELL,
        k = j * nx + i;
      [...NAMES, 'building'].forEach((n, q) => (F[q][k] = world.sdf(world[n], x, z)));
      F[8][k] = world.pier[clamp(Math.round(z - world.z0), 0, world.n - 1) * world.n + clamp(Math.round(x - world.x0), 0, world.n - 1)] ? 1 : -1;
    }
  // cells that an edge runs through get cut finer than the rest
  const cut = new Uint8Array(nx * nz),
    corners = (i, j) => [j * nx + i, (j + 1) * nx + i, (j + 1) * nx + i + 1, j * nx + i + 1];
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const c = corners(i, j);
      if (Math.abs(F[1][c[0]]) < 1.2 || [0, 1, 2, 3, 4, 5, 6].some((n) => c.some((k) => F[n][k] >= 0 !== F[n][c[0]] >= 0))) cut[j * nx + i] = 1;
    }
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const c = corners(i, j);
      if (c.every((k) => F[0][k] < 0) || c.every((k) => F[7][k] > 2.6)) continue;
      const v = c.map((k, q) => [
        AREA.x0 + (i + (q > 1 ? 1 : 0)) * CELL,
        AREA.z0 + (j + (q === 1 || q === 2 ? 1 : 0)) * CELL,
        ...NAMES.map((_, n) => F[n][k]),
      ]);
      const pier = c.some((k) => F[8][k] > 0),
        same = (q) => q.every((p) => [2, 3, 4, 5, 6, 7, 8].every((n) => p[n] >= 0 === q[0][n] >= 0)),
        pieces = [];
      const g = (a, b) => {
          const x = v[0][0] + a,
            z = v[0][1] + b;
          return [x, z, ...NAMES.map((n) => world.sdf(world[n], x, z))];
        },
        h = CELL / 2,
        near = (a, b) => cut[(j + b) * nx + i + a];
      if (!cut[j * nx + i]) {
        const P = [v[0]]; // extra points, but only on sides that touch a finer cell, so no gap shows
        if (i && near(-1, 0)) P.push(g(0, h));
        P.push(v[1]);
        if (near(0, 1)) P.push(g(h, CELL));
        P.push(v[2]);
        if (near(1, 0)) P.push(g(CELL, h));
        P.push(v[3]);
        if (j && near(0, -1)) P.push(g(h, 0));
        pieces.push(P);
      } else
        for (const a of [0, h])
          for (const b of [0, h]) {
            const q = [g(a, b), g(a, b + h), g(a + h, b + h), g(a + h, b)];
            if (same(q)) pieces.push(q);
            else pieces.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
          }
      for (const tri of pieces) {
        const [all, , shore] = split(tri, 2);
        if (!all) continue;
        low = all.some((p) => p[7] > 0);
        if (shore) {
          let [a, b] = shore;
          const gx = world.sdf(world.land, a[0] + 0.5, a[1]) - world.sdf(world.land, a[0] - 0.5, a[1]),
            gz = world.sdf(world.land, a[0], a[1] + 0.5) - world.sdf(world.land, a[0], a[1] - 0.5),
            l = Math.hypot(gx, gz) || 1;
          if ((b[0] - a[0]) * -gz + (b[1] - a[1]) * gx > 0) [a, b] = [b, a];
          wall(quays, a, b, () => -4, top, pier ? [120, 104, 84] : [176, 170, 158]);
          quay.push({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, nx: -gx / l, nz: -gz / l, y: top(a), pier });
        }
        if (pier) {
          flat('wood', all, KERB);
          continue;
        }
        const [lower, upper, edge] = split(all, 7);
        if (edge) {
          // the promenade wall
          const [a, b] = edge,
            lo = world.level(a[0], a[1], true),
            hi = world.level(a[0], a[1], false);
          if (hi - lo > 0.05) {
            const gx = world.sdf(world.low, a[0] + 0.5, a[1]) - world.sdf(world.low, a[0] - 0.5, a[1]),
              gz = world.sdf(world.low, a[0], a[1] + 0.5) - world.sdf(world.low, a[0], a[1] - 0.5),
              l = Math.hypot(gx, gz) || 1;
            const flip = (b[0] - a[0]) * gz - (b[1] - a[1]) * gx > 0,
              [p, q] = flip ? [b, a] : [a, b];
            wall(
              walls,
              p,
              q,
              (o) => world.level(o[0], o[1], true) - 0.1,
              (o) => world.level(o[0], o[1], false) + KERB,
              [214, 200, 178],
            );
            ledge.push({
              a: [a[0], a[1]],
              b: [b[0], b[1]],
              x: (a[0] + b[0]) / 2,
              z: (a[1] + b[1]) / 2,
              nx: gx / l,
              nz: gz / l,
              lo: lo + KERB,
              hi: hi + KERB,
            });
          }
        }
        for (const [land, lv] of [
          [lower, true],
          [upper, false],
        ]) {
          if (!land) continue;
          low = lv;
          const [road, rest, kerb] = split(land, 3);
          if (road) flat('road', road, 0);
          if (kerb) {
            const [a, b] = kerb;
            wall(kerbs, a, b, (p) => H(p[0], p[1]) - 0.05, top, [176, 172, 163]);
            curb(a, b);
          }
          if (!rest) continue;
          const [pool, dry, rim] = split(rest, 6);
          if (pool) flat('pool', pool, -1.5);
          if (rim) wall(tilesMb, rim[0], rim[1], (p) => H(p[0], p[1]) - 1.5, top, [150, 205, 222]);
          if (!dry) continue;
          const [grass, hard] = split(dry, 4);
          if (grass) flat('grass', grass, KERB);
          if (!hard) continue;
          const [sand, paved] = split(hard, 5);
          if (sand) flat('sand', sand, KERB);
          if (!paved) continue;
          const [plaza, walk] = split(paved, 8);
          if (plaza) flat('plaza', plaza, KERB);
          if (walk) flat('paving', walk, KERB);
        }
      }
    }

  const M = {
    road: grime(skin(matte({ gloss: 0.3 }), 'asphalt', 0.9), 'road'),
    paving: grime(skin(matte({ gloss: 0.3 }), 'asphalt', 0.7), 'tarmac'), // Monaco's pavements are dark red tarmac
    plaza: grime(skin(matte({ gloss: 0.3 }), 'paving', 0.9), 'ground'),
    grass: grime(skin(matte({ gloss: 0.1 }), 'grass', 0.8), 'ground'),
    sand: grime(matte({ gloss: 0.1 }), 'ground'),
    wood: grime(matte({ gloss: 0.25 }), 'planks'),
    pool: grime(matte({ gloss: 0.5 }), 'tiles'),
  };
  M.road.diffuse = new pc.Color(1.06, 1.06, 1.08);
  M.paving.diffuse = new pc.Color(1.72, 1.55, 1.46);
  M.plaza.diffuse = new pc.Color(1.16, 1.11, 1.04);
  M.grass.diffuse = new pc.Color(0.62, 0.72, 0.5);
  M.sand.diffuse = new pc.Color(0.62, 0.54, 0.42);
  M.wood.diffuse = new pc.Color(0.42, 0.32, 0.22);
  M.pool.diffuse = new pc.Color(0.35, 0.72, 0.85);
  for (const n of names) M[n].update();
  const both = [pc.LAYERID_WORLD, reflect.id];
  for (const { name, m } of tiles.values()) root.addChild(meshEntity(app, 'ground ' + name, m, M[name], { uv: true }));
  const stone = grime(skin(matte({ gloss: 0.25 }), 'stonewall', 0.8), 'quay');
  for (const [n, m, t] of [
    ['kerbs', kerbs, grime(matte({ gloss: 0.3 }), 'ground')],
    ['quays', quays, stone],
    ['pool walls', tilesMb, M.pool],
    ['promenade wall', walls, grime(skin(matte({ gloss: 0.25 }), 'stucco', 0.7), 'wallface')],
  ]) {
    const e = meshEntity(app, n, lin(m), t, { uv: true, castShadows: n === 'quays' || n === 'promenade wall' });
    if (n === 'quays' || n === 'promenade wall') e.render.layers = both;
    root.addChild(e);
  }
  root.addChild(meshEntity(app, 'paint', lin(paint(world)), grime(matte({ gloss: 0.35 }), 'paint'), {}));
  distance(app, world, root, both);
  return { root, quay, ledge };
}

// lane lines and zebra crossings
function paint(world) {
  const m = new MB(),
    white = [226, 226, 222],
    y = (x, z) => world.base(x, z) + 0.025;
  const strip = (a, b, w) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1,
      px = (-dz / l) * w,
      pz = (dx / l) * w,
      v = (p, s) => [p[0] + px * s, y(p[0] + px * s, p[1] + pz * s), p[1] + pz * s];
    m.quad(v(a, 1), v(b, 1), v(b, -1), v(a, -1), white);
  };
  const on = (p, d) => world.sdf(world.road, p[0], p[1]) > d,
    isIn = (p) => p[0] > AREA.x0 && p[0] < AREA.x1 && p[1] > AREA.z0 && p[1] < AREA.z1;
  let k = 0;
  world.zebras = [];
  for (const [width, cls, lanes, oneway, flat] of world.map.roads) {
    k++;
    if (width < 5.6) continue;
    const P = [];
    for (let i = 0; i < flat.length; i += 2) P.push([flat[i], flat[i + 1]]);
    let s = 0;
    const pts = [];
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i],
        b = P[i + 1],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(1, Math.round(l / 1.5));
      for (let q = 0; q < n; q++) pts.push([lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n), s + (l * q) / n]);
      s += l;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i],
        b = pts[i + 1];
      if (!isIn(a) || a[2] < 7 || a[2] > s - 7 || !on(a, 2.1) || !on(b, 2.1)) continue;
      if (oneway && lanes < 2) continue;
      if (a[2] % 6 < 3 || (!oneway && cls === 0 && k % 3 === 0)) strip(a, b, 0.06);
    }
    if (s > 46 && cls < 4)
      for (const at of [9, s - 9]) {
        // a crossing near each end
        const i = pts.findIndex((p) => p[2] >= at);
        if (i < 1 || !isIn(pts[i]) || !on(pts[i], 1.8)) continue;
        const a = pts[i - 1],
          b = pts[i],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
          d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
        let hw = 0;
        while (hw < 12 && (on([b[0] - d[1] * hw, b[1] + d[0] * hw], 0) || on([b[0] + d[1] * hw, b[1] - d[0] * hw], 0))) hw += 0.5;
        if (hw > 9 || world.zebras.some((q) => Math.hypot(q.x - b[0], q.z - b[1]) < 9)) continue; // not across a junction
        world.zebras.push({ x: b[0], z: b[1], dx: d[0], dz: d[1], w: hw });
        for (let o = -width; o <= width; o += 0.95) {
          const c = [b[0] - d[1] * o, b[1] + d[0] * o],
            p = [c[0] - d[0] * 1.5, c[1] - d[1] * 1.5],
            q = [c[0] + d[0] * 1.5, c[1] + d[1] * 1.5];
          if (on(p, 0.3) && on(q, 0.3)) strip(p, q, 0.25);
        }
      }
  }
  return m;
}

// everything past the streets: the rest of town, then the mountains behind it
function distance(app, world, root, layers) {
  const r = mulberry32(8),
    town = new MB(),
    hills = new MB(),
    noise = new Map(),
    N = (i, j) => {
      const k = i * 4096 + j;
      if (!noise.has(k)) noise.set(k, r());
      return noise.get(k);
    };
  const fbm = (x, z, s) => {
    const u = x / s + 900,
      v = z / s + 900,
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j;
    return lerp(lerp(N(i, j), N(i + 1, j), a), lerp(N(i, j + 1), N(i + 1, j + 1), a), b);
  };
  const grid = (m, x0, z0, x1, z1, c, y, col, skip) => {
    const n = Math.round((x1 - x0) / c),
      k = Math.round((z1 - z0) / c),
      id = new Int32Array((n + 1) * (k + 1)).fill(-1);
    const at = (i, j) => {
      const q = j * (n + 1) + i;
      if (id[q] < 0) {
        const x = x0 + i * c,
          z = z0 + j * c,
          a = y(x - c, z) - y(x + c, z),
          b = y(x, z - c) - y(x, z + c),
          l = Math.hypot(a, 2 * c, b),
          nn = [a / l, (2 * c) / l, b / l];
        id[q] = m.count;
        m._v(x, y(x, z), z, nn[0], nn[1], nn[2], col(x, z, nn[1]), x / 9, z / 9);
      }
      return id[q];
    };
    for (let j = 0; j < k; j++)
      for (let i = 0; i < n; i++) {
        const x = x0 + i * c,
          z = z0 + j * c;
        if (skip(x, z, c)) continue;
        if (
          [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ].every(([a, b]) => y(x + a * c, z + b * c) < -2)
        )
          continue;
        const a = at(i, j),
          b = at(i, j + 1),
          d = at(i + 1, j + 1),
          e = at(i + 1, j);
        m.i.push(a, b, d, a, d, e);
      }
  };
  const X0 = world.x0,
    Z0 = world.z0,
    X1 = X0 + world.n,
    Z1 = Z0 + world.n;
  grid(
    town,
    X0,
    Z0,
    X1,
    Z1,
    8,
    (x, z) => (world.isWater(x, z) ? -4 : world.base(x, z) - 0.05),
    (x, z) => (world.sdf(world.green, x, z) > 0 ? [96, 112, 66] : world.sdf(world.road, x, z) > -1 ? [92, 92, 94] : [186, 178, 164]),
    (x, z, c) => x >= AREA.x0 && z >= AREA.z0 && x + c <= AREA.x1 && z + c <= AREA.z1,
  );
  grid(
    hills,
    -3360,
    -3360,
    3328,
    3328,
    32,
    (x, z) => world.far(x, z) - 0.6,
    (x, z, up) => {
      const g = fbm(x, z, 70) * 0.5 + fbm(x, z, 23) * 0.35 + fbm(x, z, 400) * 0.35,
        rock = clamp((0.86 - up) * 5 + (g - 0.62) * 2.4, 0, 1),
        d = 0.8 + fbm(x, z, 31) * 0.4;
      return [lerp(82, 176, rock) * d, lerp(94, 166, rock) * d, lerp(56, 146, rock) * d];
    },
    (x, z, c) => x >= X0 && z >= Z0 && x + c <= X1 && z + c <= Z1,
  );
  const mat = grime(matte({ gloss: 0.12 }), 'ground');
  for (const [n, m] of [
    ['town floor', town],
    ['hills', hills],
  ]) {
    const e = meshEntity(app, n, lin(m), mat, {});
    e.render.layers = layers;
    root.addChild(e);
  }
}
