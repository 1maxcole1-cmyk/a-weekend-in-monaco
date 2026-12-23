import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, canvasTex, disc, lin, makeMaterial, meshEntity } from './kit.js';
import { grime, matte } from './materials.js';

export const CAFE = { x: -162, z: -39, yaw: Math.PI / 2 };
export const MENU = [
  { id: 'espresso', name: 'Espresso', price: 4, note: 'Small, dark, gone in four sips', color: [58, 32, 18], size: 0.7 },
  { id: 'cappuccino', name: 'Cappuccino', price: 6, note: 'Heavy on the foam', color: [214, 178, 136], size: 1 },
  { id: 'iced', name: 'Iced coffee', price: 7, note: 'The right call in this heat', color: [120, 78, 48], size: 1, glass: true },
  { id: 'orange', name: 'Fresh orange juice', price: 9, note: 'Squeezed in front of you', color: [240, 150, 30], size: 1, glass: true },
];

// a cup you can hold. `level` goes from 1 (full) to 0
export function makeCup(app, drink) {
  const m = new MB(),
    L = new MB(),
    s = drink.size,
    white = [240, 238, 232];
  if (drink.glass) {
    m.tube([0, 0, 0], [0, 0.125, 0], 0.03, [214, 226, 230], 16, 0.037);
    L.tube([0, 0.006, 0], [0, 0.112, 0], 0.028, drink.color, 16, 0.034);
    disc(L, 0, 0.112, 0, 0.034, drink.color);
    m.tube([0.01, 0.03, 0], [-0.022, 0.2, 0.01], 0.003, [206, 40, 40], 6);
  } else {
    m.tube([0, 0, 0], [0, 0.012, 0], 0.024 * s, white, 18, 0.028 * s);
    m.tube([0, 0.012, 0], [0, 0.068 * s, 0], 0.028 * s, white, 18, 0.042 * s);
    for (let i = 0; i < 6; i++) {
      const a = -1.4 + (i / 6) * 2.8,
        b = -1.4 + ((i + 1) / 6) * 2.8,
        P = (q) => [(0.038 + Math.cos(q) * 0.018) * s, (0.036 + Math.sin(q) * 0.018) * s, 0];
      m.tube(P(a), P(b), 0.004, white, 6);
    }
    disc(L, 0, 0.056 * s, 0, 0.039 * s, drink.color);
  }
  const e = new pc.Entity('cup'),
    body = makeMaterial({ gloss: 0.85, opacity: drink.glass ? 0.35 : 1 });
  e.addChild(meshEntity(app, 'cup body', lin(m), body, { castShadows: true }));
  e.addChild(meshEntity(app, 'drink', lin(L), makeMaterial({ gloss: 0.7 }), {}));
  return e;
}

export function makeCafe(app, world, lights) {
  const { x: ox, z: oz, yaw } = CAFE,
    cs = Math.cos(yaw),
    sn = Math.sin(yaw),
    P = (a, c) => [ox + a * cs + c * sn, oz - a * sn + c * cs],
    root = new pc.Entity('Cafe');
  const y0 = Math.max(
    ...[
      [-3.6, -1.7],
      [3.6, -1.7],
      [3.6, 1.7],
      [-3.6, 1.7],
    ].map(([a, c]) => world.ground(...P(a, c))),
  );
  const M = new MB(),
    G = new MB(),
    T = new MB(),
    B = (m, a, b, c, sx, sy, sz, col) => {
      const p = P(a, c);
      m.box(p[0], y0 + b, p[1], sx, sy, sz, col, yaw);
    };
  const wood = [128, 88, 56],
    dark = [34, 52, 48],
    cream = [236, 226, 204],
    brass = [196, 158, 84];
  // the kiosk: green panels, a long counter, a striped awning
  B(M, 0, -0.2, 0, 7.4, 0.5, 3.6, [170, 164, 152]);
  B(M, 0, 1.45, -1.55, 7, 2.8, 0.14, dark);
  for (const s of [-1, 1]) {
    B(M, s * 3.43, 1.45, 0, 0.14, 2.8, 3.1, dark);
    B(M, s * 3.2, 1.9, 1.5, 0.5, 1.9, 0.12, dark);
  }
  B(M, 0, 0.55, 1.45, 7, 1, 0.2, dark);
  for (let i = 0; i < 9; i++) B(M, -3.1 + i * 0.775, 0.55, 1.56, 0.62, 0.72, 0.03, [44, 66, 60]);
  B(M, 0, 1.08, 1.4, 7.1, 0.07, 0.66, wood);
  B(M, 0, 2.95, 0, 7.5, 0.18, 3.7, cream);
  B(M, 0, 3.1, 0, 7.2, 0.16, 3.4, dark);
  B(M, 0, 2.72, 1.5, 7, 0.3, 0.14, dark);
  B(M, 0, 1.02, -1.2, 6.4, 0.06, 0.55, wood);
  for (const h of [1.65, 2.15]) B(M, 0, h, -1.38, 6.2, 0.04, 0.24, wood); // back shelves
  for (let i = 0; i < 46; i++) {
    const h = i % 2 ? 1.65 : 2.15,
      a = -2.95 + (i / 46) * 5.9,
      c = [
        [186, 60, 40],
        [232, 228, 216],
        [60, 96, 72],
        [214, 170, 90],
        [40, 44, 52],
      ][(i * 7) % 5],
      p = P(a, -1.36),
      t = 0.14 + ((i * 13) % 5) * 0.025;
    M.tube([p[0], y0 + h + 0.02, p[1]], [p[0], y0 + h + 0.02 + t, p[1]], 0.036, c, 8, 0.03);
  }
  B(G, -1.9, 1.32, 1.25, 0.95, 0.44, 0.46, [198, 200, 204]);
  B(G, -1.9, 1.57, 1.25, 0.99, 0.06, 0.5, brass);
  for (const a of [-2.15, -1.65]) B(G, a, 1.24, 1.52, 0.07, 0.06, 0.16, [40, 40, 42]); // espresso machine
  B(G, 1.4, 1.36, 1.3, 1.5, 0.03, 0.42, [220, 220, 220]);
  for (const a of [0.68, 2.12]) B(G, a, 1.24, 1.3, 0.02, 0.26, 0.42, [200, 206, 208]);
  for (let i = 0; i < 8; i++) B(M, 0.85 + i * 0.16, 1.16, 1.3 + (i % 2) * 0.08, 0.12, 0.05, 0.08, [204, 148, 76]); // pastry case
  {
    const n = 14,
      w = 7.6 / n;
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? cream : [30, 92, 84],
        a = -3.8 + i * w,
        p = (u, h, d) => {
          const q = P(u, d);
          return [q[0], y0 + h, q[1]];
        };
      T.quad(p(a, 2.38, 3.1), p(a + w, 2.38, 3.1), p(a + w, 2.9, 1.55), p(a, 2.9, 1.55), c);
      T.quad(p(a, 2.14, 3.1), p(a + w, 2.14, 3.1), p(a + w, 2.38, 3.1), p(a, 2.38, 3.1), c);
    }
    for (const s of [-3.7, 3.7]) {
      const a = P(s, 3.05),
        b = P(s, 1.6);
      M.tube([a[0], y0 + 2.38, a[1]], [b[0], y0 + 2.4, b[1]], 0.02, [60, 60, 60], 6);
    }
  }
  world.addSolid({ x: ox, z: oz, yaw: yaw + Math.PI / 2, len: 2.3, r: 1.85, top: 99 });

  // the terrace
  const tables = [],
    solid = (x, z, r, h) => world.addSolid({ x, z, r, top: world.ground(x, z) + h });
  const spots = [
    [-9.6, 5.2],
    [-6.4, 10.2],
    [-3.2, 7.2],
    [1.0, 11.0],
    [2.6, 6.6],
    [6.2, 10.0],
    [7.6, 5.4],
  ];
  spots.forEach(([a, c], i) => {
    const [x, z] = P(a, c),
      y = world.ground(x, z),
      col = i % 3 === 1 ? [236, 226, 204] : [30, 92, 84];
    if (world.sdf(world.land, x, z) < 1.7 || world.sdf(world.road, x, z) > -1.5) return;
    M.tube([x, y, z], [x, y + 0.03, z], 0.24, [50, 52, 54], 16);
    M.tube([x, y, z], [x, y + 0.72, z], 0.03, [50, 52, 54], 8);
    M.tube([x, y + 0.72, z], [x, y + 0.75, z], 0.38, [232, 230, 224], 24);
    disc(M, x, y + 0.751, z, 0.38, [238, 236, 230], 24);
    disc(M, x, y + 0.031, z, 0.24, [50, 52, 54]);
    M.tube([x, y + 0.75, z], [x, y + 2.75, z], 0.022, wood, 8);
    for (let q = 0; q < 8; q++) {
      const a0 = q * 0.7854,
        a1 = a0 + 0.7854,
        p = (an, h, r) => [x + Math.cos(an) * r, y + h, z + Math.sin(an) * r];
      T.tri([x, y + 2.8, z], p(a1, 2.3, 1.6), p(a0, 2.3, 1.6), col);
      T.quad(p(a0, 2.3, 1.6), p(a1, 2.3, 1.6), p(a1, 2.12, 1.6), p(a0, 2.12, 1.6), col);
    }
    solid(x, z, 0.36, 0.8);
    const seats = [];
    for (const da of [0.5, 0.5 + Math.PI]) {
      const an = da + i * 0.35,
        d = 0.66,
        sx = x + Math.sin(an) * d,
        sz = z + Math.cos(an) * d,
        sy = an + Math.PI,
        c2 = Math.cos(sy),
        s2 = Math.sin(sy),
        Q = (u, h, v) => [sx + u * c2 + v * s2, y + h, sz - u * s2 + v * c2],
        rat = [150, 118, 80],
        bend0 = [92, 64, 40];
      M.tube([sx, y + 0.43, sz], [sx, y + 0.462, sz], 0.21, bend0, 18);
      disc(M, sx, y + 0.463, sz, 0.205, rat);
      for (const [u, v] of [
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ])
        M.tube(Q(u, 0, v), Q(u * 0.95, 0.45, v * 0.95), 0.014, [92, 64, 40], 6);
      const bend = [92, 64, 40];
      let pr = null;
      for (let k = 0; k <= 12; k++) {
        const t = (k / 12) * Math.PI,
          q = Q(-Math.cos(t) * 0.19, 0.46 + Math.pow(Math.sin(t), 0.55) * 0.44, -0.2 - Math.sin(t) * 0.05);
        if (pr) M.tube(pr, q, 0.013, bend, 6);
        pr = q;
      } // a bentwood back
      pr = null;
      for (let k = 0; k <= 8; k++) {
        const t = (k / 8) * Math.PI,
          q = Q(-Math.cos(t) * 0.12, 0.46 + Math.pow(Math.sin(t), 0.6) * 0.31, -0.2 - Math.sin(t) * 0.035);
        if (pr) M.tube(pr, q, 0.009, bend, 6);
        pr = q;
      }
      seats.push({ x: sx, z: sz, yaw: sy, y, table: { x, y: y + 0.752, z } });
    }
    tables.push({ x, z, y, seats });
  });
  // planters mark the edge
  for (const [a, c] of [
    [-12, 3.5],
    [-12, 6.4],
    [-12, 9.3],
    [10, 3.2],
    [10, 6.1],
  ]) {
    const [x, z] = P(a, c);
    if (world.sdf(world.road, x, z) > -0.8 || world.sdf(world.land, x, z) < 1.4) continue;
    const y = world.ground(x, z);
    M.box(x, y + 0.28, z, 0.55, 0.56, 1.7, [150, 142, 128], yaw + Math.PI / 2);
    solid(x, z, 0.6, 1);
    (root.planters = root.planters || []).push([x, y + 0.5, z]);
  }

  root.addChild(meshEntity(app, 'cafe solid', lin(M), grime(matte({ gloss: 0.35 }), 'soft'), { castShadows: true }));
  root.addChild(meshEntity(app, 'cafe metal', lin(G), makeMaterial({ gloss: 0.9, metal: 0.7 }), { castShadows: true }));
  root.addChild(meshEntity(app, 'cafe cloth', lin(T), matte({ gloss: 0.1 }), { castShadows: true }));
  const sign = canvasTex(app, 1024, 128, (g, w, h) => {
    g.fillStyle = '#17302c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c49e54';
    g.lineWidth = 4;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#ecd9a6';
    g.font = 'italic 600 78px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Le Petit Quai', w / 2, h / 2 + 4);
  });
  const board = canvasTex(app, 512, 640, (g, w, h) => {
    g.fillStyle = '#23211e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f1ead9';
    g.textAlign = 'center';
    g.font = 'italic 600 58px Georgia, serif';
    g.fillText('La Carte', w / 2, 84);
    g.font = '34px Georgia, serif';
    MENU.forEach((d, i) => {
      g.textAlign = 'left';
      g.fillText(d.name, 44, 180 + i * 100);
      g.textAlign = 'right';
      g.fillText('€' + d.price, w - 44, 180 + i * 100);
      g.fillStyle = 'rgba(241,234,217,.25)';
      g.fillRect(44, 204 + i * 100, w - 88, 2);
      g.fillStyle = '#f1ead9';
    });
  });
  const panel = (tex, a, b, c, w, h, turn) => {
    const m = new MB(),
      q = P(a, c),
      t = yaw + (turn || 0),
      u = [(Math.cos(t) * w) / 2, (-Math.sin(t) * w) / 2];
    m.quad(
      [q[0] - u[0], y0 + b - h / 2, q[1] - u[1]],
      [q[0] + u[0], y0 + b - h / 2, q[1] + u[1]],
      [q[0] + u[0], y0 + b + h / 2, q[1] + u[1]],
      [q[0] - u[0], y0 + b + h / 2, q[1] - u[1]],
      [255, 255, 255],
      [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
    );
    const mt = makeMaterial({ map: tex, gloss: 0.3 });
    mt.emissive = new pc.Color(1, 1, 1);
    mt.emissiveMap = tex;
    mt.emissiveIntensity = 0.12;
    mt.update();
    root.addChild(meshEntity(app, 'sign', m, mt, { uv: true }));
  };
  panel(sign, 0, 3.42, 1.72, 5.2, 0.65);
  panel(board, 2.9, 1.5, 1.68, 0.72, 0.9);
  {
    const l = new pc.Entity('Cafe light'),
      q = P(0, 0.6);
    l.addComponent('light', { type: 'omni', color: new pc.Color(1, 0.78, 0.52), intensity: 1.6, range: 7, castShadows: false });
    l.setPosition(q[0], y0 + 2.6, q[1]);
    root.addChild(l);
  }
  lights.lamp(...((q) => [q[0], y0 + 2.4, q[1]])(P(0, 2)), 1.4);
  for (let i = 0; i < 9; i++) {
    const q = P(-3.4 + i * 0.85, 3.05);
    lights.glow(q[0], y0 + 2.05, q[1], 0.5);
  }
  app.root.addChild(root);
  const order = P(-0.2, 2.55),
    barista = P(-0.4, 0.35);
  return { root, tables, y: y0, counter: { x: order[0], z: order[1] }, barista: { x: barista[0], z: barista[1], y: y0 + 0.05, yaw }, look: P(0, 0) };
}
