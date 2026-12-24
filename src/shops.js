import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, canvasTex, clamp, lerp, lin, makeMaterial, meshEntity, mulberry32 } from './kit.js';
import { grime, matte } from './materials.js';
import { MODELS } from './vehicles.js';

// The expensive part of town. Each shop has a front on a real building and a room behind the door. The rooms are kept high above
// the city, out of sight, and the city is switched off while you're inside one, so they can be as detailed as they like.
const SKY = 700;
export const OUTFITS = {
  start: { shirt: [168, 188, 204], trousers: null },
  linen: { shirt: [240, 236, 226], trousers: [52, 60, 84] },
  silk: { shirt: [26, 26, 30], trousers: [30, 30, 34] },
  riviera: { shirt: [206, 72, 62], trousers: [224, 212, 188] },
  tux: { shirt: [22, 22, 26], trousers: [22, 22, 26], tux: true },
  cream: { shirt: [226, 214, 190], trousers: [222, 208, 182], tux: true, inner: [120, 150, 180] },
  race: { shirt: [178, 14, 20], trousers: [178, 14, 20], race: true },
};

const FRONTS = [
  { id: 'vauclair', name: 'VAUCLAIR', at: [314, -506], u: 14, bg: '#101012', fg: '#e7d3a0', serif: true, stone: [30, 30, 33], w: 9.6, show: 'dress' },
  {
    id: 'salon',
    name: 'Le Grand Salon',
    at: [314, -506],
    u: 0,
    bg: '#5a1220',
    fg: '#f3dca6',
    serif: true,
    stone: [206, 190, 160],
    w: 12,
    show: 'dine',
    cloth: [110, 22, 34],
  },
  {
    id: 'lysandre',
    name: 'Lysandre',
    at: [314, -506],
    u: -14,
    bg: '#f2e7dc',
    fg: '#7a4a2c',
    serif: true,
    stone: [232, 218, 200],
    w: 9.6,
    show: 'bags',
  },
  {
    id: 'aurelia',
    name: 'HOTEL AURELIA',
    at: [285, -445],
    u: 0,
    bg: '#14263e',
    fg: '#e8cf8c',
    serif: true,
    stone: [226, 212, 182],
    w: 11,
    show: 'none',
    cloth: [20, 38, 62],
    door: 3.2,
  },
  { id: 'delacour', name: 'DELACOUR', at: [291, -426], u: 0, bg: '#0f3d33', fg: '#ecdca8', serif: true, stone: [22, 56, 48], w: 9, show: 'watch' },
  { id: 'rossa', name: 'ROSSA CORSE', at: [-233, -18], u: -11, bg: '#a80f18', fg: '#ffffff', stone: [40, 40, 44], w: 15, show: 'car', car: 'rossa' },
  {
    id: 'aldwych',
    name: 'ALDWYCH',
    at: [-233, -18],
    u: 10,
    bg: '#1b1a24',
    fg: '#cfd2d8',
    serif: true,
    stone: [52, 48, 60],
    w: 14,
    show: 'car',
    car: 'phaeton',
  },
];

export const STOCK = {
  vauclair: [
    { id: 'linen', name: 'White linen shirt, navy trousers', price: 1150, wear: 'linen' },
    { id: 'silk', name: 'Black silk shirt, black trousers', price: 2400, wear: 'silk' },
    { id: 'riviera', name: 'Coral shirt, sand trousers', price: 1390, wear: 'riviera' },
    { id: 'cream', name: 'Cream suit', price: 6800, wear: 'cream' },
    { id: 'tux', name: 'Black dinner jacket', price: 9500, wear: 'tux' },
  ],
  delacour: [
    { id: 'steel', name: 'Harbor 41, steel', price: 14500, watch: [200, 204, 208] },
    { id: 'gold', name: 'Harbor 41, yellow gold', price: 48000, watch: [226, 178, 70] },
    { id: 'tourbillon', name: 'Tourbillon in rose gold', price: 210000, watch: [222, 140, 104], face: [18, 22, 40] },
  ],
  lysandre: [
    { id: 'shades', name: 'Black sunglasses', price: 640, shades: [16, 16, 18] },
    { id: 'tortoise', name: 'Tortoiseshell sunglasses', price: 720, shades: [112, 62, 28] },
    { id: 'weekender', name: 'Leather weekend bag', price: 3900, bag: [138, 80, 42] },
    { id: 'tote', name: 'Red crocodile bag', price: 18500, bag: [160, 20, 32] },
  ],
  rossa: [
    { id: 'rossa', name: 'Rossa GT', price: 298000, car: 'rossa' },
    { id: 'spider', name: 'Rossa Spider', price: 345000, car: 'spider' },
    { id: 'corsa', name: 'Rossa Corsa, one of fifty', price: 1450000, car: 'corsa' },
  ],
  aldwych: [
    { id: 'phaeton', name: 'Aldwych Phaeton', price: 465000, car: 'phaeton' },
    { id: 'wren', name: 'Aldwych Wren', price: 390000, car: 'wren' },
  ],
  salon: [
    { id: 'oysters', name: 'Oysters on ice', price: 64, eat: 'oysters' },
    { id: 'lobster', name: 'Blue lobster with butter', price: 145, eat: 'lobster' },
    { id: 'steak', name: 'Steak, very thin chips', price: 98, eat: 'steak' },
    { id: 'soufflé', name: 'Lemon soufflé', price: 38, eat: 'souffle' },
    { id: 'champagne', name: 'A glass of champagne', price: 45, eat: 'champagne' },
  ],
};
export const LOOKS = {
  vauclair: { title: 'Vauclair', clerk: 'fp1', role: 'vauclair' },
  delacour: { title: 'Delacour', clerk: 'bf4', role: 'delacour' },
  lysandre: { title: 'Lysandre', clerk: 'f12', role: 'lysandre' },
  rossa: { title: 'Rossa Corse', clerk: 'b4', role: 'rossa' },
  aldwych: { title: 'Aldwych', clerk: 'b1', role: 'aldwych' },
  salon: { title: 'Le Grand Salon', clerk: 'waiter', role: 'salon' },
  aurelia: { title: 'Hotel Aurelia', clerk: 'bf2', role: 'hotel' },
};

// stands in for the city while you're in a room: a flat floor, four walls and some furniture
class Inside {
  constructor(r) {
    Object.assign(this, { r, building: 1, land: 2, pool: 3, road: 4, low: 5, green: 6, plaza: 7, moving: [], solids: r.solids });
  }
  ground() {
    return SKY;
  }
  base() {
    return SKY;
  }
  sdf(a, x, z) {
    const r = this.r;
    if (a === 1) return Math.max(Math.abs(x - r.x) - r.w / 2, Math.abs(z - r.z - r.d / 2) - r.d / 2);
    return a === 2 ? 9 : -9;
  }
  isWater() {
    return false;
  }
  isPool() {
    return false;
  }
  wallAt() {
    return null;
  }
  booth() {
    return false;
  }
  roof(x, z, y) {
    return y > SKY + this.r.h - 0.25;
  }
  collide(x, z, r) {
    const q = this.r;
    for (const s of q.solids) {
      const c = Math.cos(s.a || 0),
        n = Math.sin(s.a || 0);
      let dx = (x - s.x) * c - (z - s.z) * n,
        dz = (x - s.x) * n + (z - s.z) * c;
      if (s.r) {
        const d = Math.hypot(dx, dz);
        if (d < s.r + r && d > 1e-4) {
          dx *= (s.r + r) / d;
          dz *= (s.r + r) / d;
        } else continue;
      } else {
        const px = clamp(dx, -s.w / 2, s.w / 2),
          pz = clamp(dz, -s.d / 2, s.d / 2),
          d = Math.hypot(dx - px, dz - pz);
        if (d >= r) continue;
        if (d > 1e-4) {
          dx = px + ((dx - px) / d) * r;
          dz = pz + ((dz - pz) / d) * r;
        } else if (s.w / 2 - Math.abs(dx) < s.d / 2 - Math.abs(dz)) dx = Math.sign(dx || 1) * (s.w / 2 + r);
        else dz = Math.sign(dz || 1) * (s.d / 2 + r);
      }
      x = s.x + dx * c + dz * n;
      z = s.z - dx * n + dz * c;
    }
    return [clamp(x, q.x - q.w / 2 + r, q.x + q.w / 2 - r), clamp(z, q.z + r, q.z + q.d - r)];
  }
}

// the side of a car, twice: something low and quick, something tall and stately
function posters(app) {
  return canvasTex(app, 1024, 1024, (g) => {
    [
      [
        '#26060a',
        '#c0141e',
        '#f03a30',
        [
          [40, 330],
          [60, 270],
          [150, 238],
          [300, 222],
          [420, 160],
          [560, 150],
          [690, 205],
          [850, 232],
          [950, 262],
          [975, 330],
        ],
        [
          [330, 224],
          [430, 170],
          [555, 162],
          [650, 214],
        ],
        200,
        800,
        62,
      ],
      [
        '#141220',
        '#5a4a78',
        '#2a2436',
        [
          [36, 340],
          [40, 236],
          [70, 216],
          [330, 206],
          [420, 128],
          [740, 124],
          [830, 200],
          [950, 214],
          [985, 260],
          [985, 340],
        ],
        [
          [370, 204],
          [436, 140],
          [728, 136],
          [790, 200],
        ],
        190,
        830,
        68,
      ],
    ].forEach(([a, b, c, P, W, x0, x1, r], i) => {
      const y = i * 512,
        q = g.createLinearGradient(0, y, 0, y + 512);
      q.addColorStop(0, a);
      q.addColorStop(0.75, b);
      q.addColorStop(0.76, '#0c0c0e');
      q.addColorStop(1, '#2a2a2e');
      g.fillStyle = q;
      g.fillRect(0, y, 1024, 512);
      const poly = (L) => {
        g.beginPath();
        g.moveTo(L[0][0], y + L[0][1] + 40);
        for (let k = 1; k < L.length - 1; k++)
          g.quadraticCurveTo(L[k][0], y + L[k][1] + 40, (L[k][0] + L[k + 1][0]) / 2, y + (L[k][1] + L[k + 1][1]) / 2 + 40);
        g.lineTo(L.at(-1)[0], y + L.at(-1)[1] + 40);
        g.closePath();
        g.fill();
      };
      const m = g.createLinearGradient(0, y + 160, 0, y + 390);
      m.addColorStop(0, '#fff');
      m.addColorStop(0.35, c);
      m.addColorStop(1, '#08080a');
      g.fillStyle = m;
      poly(P);
      g.fillStyle = '#0b0d10';
      poly(W);
      for (const x of [x0, x1]) {
        g.fillStyle = '#060607';
        g.beginPath();
        g.arc(x, y + 368, r, 0, 7);
        g.fill();
        g.fillStyle = '#b8bcc2';
        g.beginPath();
        g.arc(x, y + 368, r * 0.7, 0, 7);
        g.fill();
        g.strokeStyle = '#17181b';
        g.lineWidth = 9;
        for (let k = 0; k < 10; k++) {
          g.beginPath();
          g.moveTo(x, y + 368);
          g.lineTo(x + Math.cos(k * 0.628) * r * 0.7, y + 368 + Math.sin(k * 0.628) * r * 0.7);
          g.stroke();
        }
      }
    });
  });
}

export function makeShops(app, world, reflect, lights, garage) {
  const both = [pc.LAYERID_WORLD, reflect.id],
    root = new pc.Entity('Shop fronts'),
    r = mulberry32(31),
    shops = {},
    keep = [];
  // ---------- materials shared by every room ----------
  const signTex = canvasTex(app, 1024, 1024, (g) =>
    FRONTS.forEach((f, i) => {
      const y = i * 128;
      g.fillStyle = f.bg;
      g.fillRect(0, y, 1024, 128);
      g.fillStyle = f.fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = f.serif ? `500 ${f.name.length > 10 ? 74 : 86}px "Didot", "Bodoni 72", Georgia, serif` : 'italic 900 82px "Arial Black", Arial';
      if ('letterSpacing' in g) g.letterSpacing = f.name === f.name.toUpperCase() ? '18px' : '4px';
      g.fillText(f.name, 520, y + 68, 940);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    }),
  );
  const mats = {
    soft: grime(matte({ gloss: 0.3 }), 'soft'),
    clean: matte({ gloss: 0.35 }),
    silk: matte({ gloss: 0.55 }),
    metal: makeMaterial({ gloss: 0.82, metal: 0.85 }),
    glass: makeMaterial({ gloss: 0.93, opacity: 0.1 }),
    sign: makeMaterial({ map: signTex, gloss: 0.5 }),
    lamp: matte({}),
    back: matte({ gloss: 0.2 }),
    poster: makeMaterial({ map: posters(app), gloss: 0.3 }),
    marble: grime(matte({ gloss: 0.86 }), 'marble'),
  };
  mats.sign.emissive = new pc.Color(1, 1, 1);
  mats.sign.emissiveMap = signTex;
  mats.sign.emissiveIntensity = 0.25;
  mats.sign.update();
  mats.back.emissiveVertexColor = true;
  mats.back.emissive = new pc.Color(1, 1, 1);
  mats.back.emissiveIntensity = 0.42;
  mats.back.update();
  mats.poster.emissive = new pc.Color(1, 1, 1);
  mats.poster.emissiveMap = mats.poster.diffuseMap;
  mats.poster.emissiveIntensity = 0.5;
  mats.poster.update();
  mats.lamp.emissive = new pc.Color(1, 0.9, 0.74);
  mats.lamp.emissiveIntensity = 2.6;
  mats.lamp.update();
  const signUv = (i) => {
    const a = i / 8 + 0.002,
      b = (i + 1) / 8 - 0.002;
    return [
      [0, b],
      [1, b],
      [1, a],
      [0, a],
    ];
  };

  // a shape turned on a lathe: [height, radius x, radius z] from the bottom up
  const lathe = (m, x, y, z, prof, col, seg = 14, yaw = 0) => {
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      P = (q, a) => {
        const u = Math.cos(a) * q[1],
          v = Math.sin(a) * q[2];
        return [x + u * c + v * s, y + q[0], z - u * s + v * c];
      };
    for (let k = 0; k < prof.length - 1; k++)
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * 6.2832,
          b = ((i + 1) / seg) * 6.2832;
        m.quad(P(prof[k], b), P(prof[k], a), P(prof[k + 1], a), P(prof[k + 1], b), Array.isArray(col[0]) ? col[k % col.length] : col);
      }
  };
  const bag = (B, x, y, z, col, k = 1, yaw = 0) => {
    const s = Math.sin(yaw),
      c = Math.cos(yaw),
      Q = (a, h, b) => [x + (a * c + b * s) * k, y + h * k, z + (-a * s + b * c) * k];
    B.silk.hexa(
      [
        Q(-0.17, 0, -0.07),
        Q(0.17, 0, -0.07),
        Q(0.17, 0, 0.07),
        Q(-0.17, 0, 0.07),
        Q(-0.13, 0.22, -0.045),
        Q(0.13, 0.22, -0.045),
        Q(0.13, 0.22, 0.045),
        Q(-0.13, 0.22, 0.045),
      ],
      col,
    );
    B.silk.quad(
      Q(-0.14, 0.2, 0.06),
      Q(0.14, 0.2, 0.06),
      Q(0.13, 0.1, 0.075),
      Q(-0.13, 0.1, 0.075),
      col.map((v) => v * 0.86),
    );
    B.metal.box(...Q(0, 0.12, 0.08), 0.05 * k, 0.035 * k, 0.012 * k, [226, 184, 92], yaw);
    for (const e of [-0.03, 0.03])
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI,
          b = ((i + 1) / 8) * Math.PI;
        B.silk.tube(
          Q(Math.cos(a) * 0.08, 0.21 + Math.sin(a) * 0.12, e),
          Q(Math.cos(b) * 0.08, 0.21 + Math.sin(b) * 0.12, e),
          0.008 * k,
          col.map((v) => v * 0.8),
          6,
        );
      }
  };
  const mannequin = (B, x, y, z, yaw, wear, man) => {
    const skinc = [226, 218, 206],
      top = wear[0],
      low = wear[1];
    B.metal.tube([x, y, z], [x, y + 0.03, z], 0.2, [190, 192, 196], 20);
    if (man) {
      for (const e of [-0.09, 0.09])
        lathe(
          B.clean,
          x + Math.cos(yaw) * e,
          y + 0.03,
          z - Math.sin(yaw) * e,
          [
            [0, 0.05, 0.1],
            [0.08, 0.055, 0.06],
            [0.45, 0.07, 0.075],
            [0.88, 0.095, 0.1],
          ],
          low,
          10,
          yaw,
        );
      lathe(
        B.clean,
        x,
        y,
        z,
        [
          [0.82, 0.18, 0.12],
          [1.0, 0.17, 0.115],
          [1.2, 0.2, 0.13],
          [1.4, 0.22, 0.125],
          [1.5, 0.17, 0.1],
          [1.54, 0.07, 0.06],
        ],
        top,
        16,
        yaw,
      );
    } else {
      lathe(
        B.silk,
        x,
        y,
        z,
        [
          [0.12, 0.34, 0.3],
          [0.5, 0.25, 0.22],
          [0.86, 0.18, 0.15],
          [1.06, 0.125, 0.1],
          [1.26, 0.165, 0.125],
          [1.38, 0.17, 0.1],
          [1.45, 0.1, 0.06],
        ],
        [top, top, low, top, top, top],
        18,
        yaw,
      );
      B.clean.tube([x, y + 0.03, z], [x, y + 0.5, z], 0.05, skinc, 8);
    }
    for (const e of [-1, 1]) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw),
        A = [x + c * e * (man ? 0.22 : 0.17), y + (man ? 1.46 : 1.36), z - s * e * (man ? 0.22 : 0.17)],
        C = [x + c * e * (man ? 0.3 : 0.26) + s * 0.04, y + 1.12, z - s * e * (man ? 0.3 : 0.26) + c * 0.04],
        D = [x + c * e * (man ? 0.26 : 0.2) + s * 0.16, y + 0.9, z - s * e * (man ? 0.26 : 0.2) + c * 0.16];
      B.clean.tube(A, C, 0.05, man ? top : skinc, 9, 0.04);
      B.clean.tube(C, D, 0.04, man ? top : skinc, 9, 0.028);
    }
    B.clean.tube([x, y + (man ? 1.5 : 1.42), z], [x, y + (man ? 1.62 : 1.54), z], 0.05, skinc, 10);
    B.clean.sphere(x, y + (man ? 1.74 : 1.66), z, 0.1, skinc, 14, 1.25);
  };
  const watch = (B, x, y, z, col, face = [240, 240, 236], k = 1) => {
    B.silk.tube([x, y, z], [x, y + 0.05 * k, z], 0.055 * k, [44, 40, 38], 14, 0.045 * k);
    B.metal.tube([x, y + 0.05 * k, z + 0.012 * k], [x, y + 0.075 * k, z + 0.02 * k], 0.034 * k, col, 20);
    B.clean.tube([x, y + 0.0751 * k, z + 0.02 * k], [x, y + 0.077 * k, z + 0.0205 * k], 0.028 * k, face, 18, 0.001);
    for (const e of [-1, 1]) B.metal.box(x, y + 0.055 * k, z + e * 0.045 * k, 0.03 * k, 0.012 * k, 0.05 * k, col);
  };
  const palm = (B, x, y, z) => {
    lathe(
      B.silk,
      x,
      y,
      z,
      [
        [0, 0.22, 0.22],
        [0.5, 0.28, 0.28],
        [0.52, 0.24, 0.24],
      ],
      [28, 28, 32],
      18,
    );
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        t = 0.5 + r() * 0.35,
        h = 1.1 + r() * 0.8,
        p = [x, y + 0.5, z],
        q = [x + Math.cos(a) * t * 0.5, y + h, z + Math.sin(a) * t * 0.5],
        e = [x + Math.cos(a) * t, y + h - 0.12, z + Math.sin(a) * t],
        w = [-Math.sin(a) * 0.07, 0, Math.cos(a) * 0.07],
        c = i % 2 ? [54, 104, 50] : [70, 122, 58];
      B.clean.quad([p[0], p[1], p[2]], [q[0] + w[0], q[1], q[2] + w[2]], e, [q[0] - w[0], q[1], q[2] - w[2]], c);
    }
  };
  const chandelier = (B, x, y, z, R = 0.9) => {
    B.metal.tube([x, y, z], [x, y + 1.2, z], 0.015, [214, 170, 84], 6);
    for (const [q, h, n] of [
      [R, 0, 12],
      [R * 0.6, 0.35, 8],
    ])
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          b = ((i + 1) / n) * 6.2832,
          p = [x + Math.cos(a) * q, y + h, z + Math.sin(a) * q];
        B.metal.tube(p, [x + Math.cos(b) * q, y + h, z + Math.sin(b) * q], 0.018, [214, 170, 84], 6);
        B.metal.tube([x, y + h + 0.25, z], p, 0.01, [214, 170, 84], 5);
        B.lamp.tube([p[0], p[1] + 0.02, p[2]], [p[0], p[1] + 0.14, p[2]], 0.022, [255, 240, 214], 7, 0.008);
        for (let k = 1; k < 4; k++) B.metal.sphere(p[0], p[1] - k * 0.06, p[2], 0.016, [236, 240, 246], 8);
      }
  };
  const books = () =>
    Object.fromEntries(['soft', 'clean', 'silk', 'metal', 'glass', 'sign', 'lamp', 'marble', 'back', 'poster'].map((k) => [k, new MB()]));
  const pour = (B, parent, cast = true) => {
    for (const k in B) {
      if (!B[k].count) continue;
      const e = meshEntity(app, k, k === 'sign' || k === 'poster' ? B[k] : lin(B[k]), mats[k], {
        uv: k === 'sign' || k === 'poster',
        castShadows: cast && k !== 'glass' && k !== 'lamp' && !(parent !== root && k === 'soft'),
      });
      e.render.layers = parent === root ? both : [pc.LAYERID_WORLD];
      parent.addChild(e);
    }
  };

  // ---------- the street side ----------
  const fr = books();
  FRONTS.forEach((f, fi) => {
    // find the wall it belongs on
    let best = null,
      bd = 1e9;
    for (const [h, , , F] of world.map.b) {
      if (h < 8) continue;
      const n = F.length / 2;
      for (let i = 0; i < n; i++) {
        const a = [F[i * 2], F[i * 2 + 1]],
          c = [F[((i + 1) % n) * 2], F[((i + 1) % n) * 2 + 1]],
          d = Math.hypot((a[0] + c[0]) / 2 - f.at[0], (a[1] + c[1]) / 2 - f.at[1]);
        if (d < bd) {
          bd = d;
          best = [a, c];
        }
      }
    }
    const [a, c] = best,
      L = Math.hypot(c[0] - a[0], c[1] - a[1]),
      t = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
    let nx = t[1],
      nz = -t[0];
    const mx = (a[0] + c[0]) / 2 + t[0] * f.u,
      mz = (a[1] + c[1]) / 2 + t[1] * f.u;
    if (world.sdf(world.building, mx + nx * 1.5, mz + nz * 1.5) > world.sdf(world.building, mx - nx * 1.5, mz - nz * 1.5)) {
      nx = -nx;
      nz = -nz;
    }
    // u runs to the right as you look at the shop, d comes out toward you
    const tx = nz,
      tz = -nx,
      Y = Math.max(...[-0.4, 0, 0.4].map((q) => world.ground(mx + tx * f.w * q + nx * 0.8, mz + tz * f.w * q + nz * 0.8))),
      lo = Math.min(...[-0.5, 0, 0.5].map((q) => world.ground(mx + tx * f.w * q + nx * 0.8, mz + tz * f.w * q + nz * 0.8))),
      Q = (u, h, d) => [mx + tx * u + nx * d, Y + h, mz + tz * u + nz * d],
      yaw = Math.atan2(nx, nz),
      box = (m, u, h, d, su, sh, sd, col) => m.box(...Q(u, h, d), su, sh, sd, col, yaw),
      H = f.show === 'car' ? 3.05 : 3.6,
      hw = f.w / 2,
      dw = f.door || 2,
      D = f.show === 'car' ? 0.5 : 0.85, // how deep the windows are
      gold = [214, 168, 84],
      B = fr;
    box(B.soft, 0, (lo - Y) / 2 - 0.1, D / 2 + 0.1, f.w + 0.2, Y - lo + 0.3, D + 0.3, [150, 144, 134]);
    (world.fronts = world.fronts || []).push({ x: mx, z: mz, tx, tz, w: f.w });
    const face = [1, 3, 5].map((i) => parseInt(f.bg.slice(i, i + 2), 16));
    // stone surround, dark back wall, floor
    for (const e of [-1, 1]) box(B.marble, e * (hw - 0.3), H / 2, D / 2, 0.6, H, D + 0.1, f.stone);
    box(B.silk, 0, H + 0.42, D / 2 + 0.06, f.w + 0.3, 0.95, D + 0.22, face);
    box(B.metal, 0, H - 0.05, D + 0.13, f.w, 0.06, 0.05, gold);
    box(B.metal, 0, H + 0.92, D + 0.15, f.w + 0.34, 0.05, 0.12, gold);
    // what you see through the glass: warm light, curtains, or a big picture of a car
    box(
      B.back,
      0,
      H / 2,
      0.06,
      f.w - 1.1,
      H,
      0.04,
      { dress: [214, 196, 168], bags: [236, 214, 190], watch: [120, 150, 130], dine: [206, 140, 84], none: [196, 150, 100], car: [40, 40, 44] }[
        f.show
      ],
    );
    if (f.show === 'dine' || f.show === 'none')
      for (const e of [-1, 1])
        for (let k = 0; k < 14; k++) {
          const a = dw / 2 + 0.15,
            b = hw - 0.65,
            t = k / 14;
          if (t > 0.3 && t < 0.62) continue;
          B.back.tube(
            Q(e * (a + (b - a) * t), 0.55, 0.16),
            Q(e * (a + (b - a) * t), H - 0.1, 0.16),
            0.09,
            f.cloth.map((v) => v * 1.5),
            7,
          );
        }
    if (f.show === 'dine')
      for (const e of [-1, 1])
        for (const t of [0.4, 0.52]) B.lamp.sphere(...Q(e * (dw / 2 + 0.1 + (hw - dw / 2 - 0.7) * t), 2.2, 0.3), 0.09, [255, 220, 160], 12);
    box(B.lamp, 0, H - 0.12, D * 0.55, f.w - 1.4, 0.04, 0.12, [255, 236, 204]);
    {
      const sw = Math.min(f.w - 0.8, 8.2);
      const q = [Q(-sw / 2, H + 0.05, D + 0.182), Q(sw / 2, H + 0.05, D + 0.182), Q(sw / 2, H + 0.83, D + 0.182), Q(-sw / 2, H + 0.83, D + 0.182)];
      B.sign.quad(...q, [255, 255, 255], signUv(fi));
    }
    // windows either side of the door
    for (const e of [-1, 1]) {
      const u0 = dw / 2 + 0.1,
        u1 = hw - 0.62,
        m = (e * (u0 + u1)) / 2,
        w = u1 - u0;
      box(B.marble, m, 0.28, D / 2, w, 0.56, D, f.stone);
      box(B.glass, m, (H + 0.5) / 2, D, w, H - 0.55, 0.03, [60, 74, 78]);
      for (const x of [u0, u1]) box(B.metal, e * x, (H + 0.5) / 2, D + 0.02, 0.06, H - 0.5, 0.07, gold);
      box(B.metal, m, 0.58, D + 0.02, w, 0.05, 0.08, gold);
      if (f.show === 'dress')
        for (const q of [-0.9, 0.9])
          mannequin(
            B,
            ...Q(m + q * w * 0.24, 0.57, D * 0.5),
            yaw + q * 0.2,
            q * e > 0
              ? [
                  [150, 18, 40],
                  [120, 12, 30],
                ]
              : [
                  [24, 26, 34],
                  [206, 172, 96],
                ],
            q * e < 0 && e > 0,
          );
      if (f.show === 'bags')
        for (let k = 0; k < 6; k++) {
          const q = Q(m + (((k % 3) - 1) * w) / 3.3, k < 3 ? 0.95 : 2.1, D * 0.45);
          box(B.marble, m + (((k % 3) - 1) * w) / 3.3, k < 3 ? 0.76 : 2.06, D * 0.45, 0.5, k < 3 ? 0.4 : 0.05, 0.4, [240, 230, 218]);
          bag(
            B,
            q[0],
            q[1],
            q[2],
            [
              [156, 30, 44],
              [196, 150, 98],
              [32, 32, 38],
              [224, 206, 180],
              [40, 84, 92],
              [206, 96, 60],
            ][k],
            1.15,
            yaw,
          );
        }
      if (f.show === 'watch')
        for (let k = 0; k < 4; k++) {
          const q = Q(m + (k - 1.5) * (w / 4.4), 1.25, D * 0.5);
          box(B.silk, m + (k - 1.5) * (w / 4.4), 0.9, D * 0.5, 0.34, 0.68, 0.34, [226, 218, 200]);
          watch(
            B,
            q[0],
            q[1],
            q[2],
            [
              [226, 180, 74],
              [206, 210, 214],
              [222, 146, 110],
              [206, 210, 214],
            ][k],
            [240, 238, 230],
            2.6,
          );
        }
    }
    // doors
    for (const e of [-1, 1]) {
      box(B.glass, (e * dw) / 4, 1.35, 0.35, dw / 2 - 0.08, 2.6, 0.03, [60, 74, 78]);
      box(B.metal, e * 0.1, 1.15, 0.42, 0.035, 0.9, 0.035, gold);
      box(B.metal, (e * dw) / 2, 1.4, 0.37, 0.07, 2.8, 0.08, gold);
    }
    box(B.metal, 0, 2.74, 0.37, dw, 0.07, 0.08, gold);
    // awning, carpet, little trees in pots
    if (f.cloth) {
      const w = dw + 1.8,
        d = 2.6;
      for (let k = 0; k < 8; k++) {
        const a = -w / 2 + (w * k) / 8,
          b = a + w / 8,
          c = k % 2 ? [236, 228, 208] : f.cloth;
        B.clean.quad(Q(a, 3.0, d), Q(b, 3.0, d), Q(b, 3.75, 0.9), Q(a, 3.75, 0.9), c);
        B.clean.quad(
          Q(a, 2.72, d),
          Q(b, 2.72, d),
          Q(b, 3.0, d),
          Q(a, 3.0, d),
          c.map((v) => v * 0.88),
        );
      }
      for (const e of [-1, 1]) B.metal.tube(Q((e * w) / 2, 0, d - 0.05), Q((e * w) / 2, 3.0, d - 0.05), 0.03, gold, 10);
    }
    if (f.show !== 'car') box(B.soft, 0, 0.02, D + 1.4, dw * 0.8, 0.035, 2.8, f.cloth || [120, 16, 26]);
    for (const e of [-1, 1]) {
      const p = Q(e * (dw / 2 + 0.55), 0, D + 0.55);
      lathe(
        B.marble,
        ...p,
        [
          [0, 0.2, 0.2],
          [0.5, 0.27, 0.27],
          [0.52, 0.22, 0.22],
        ],
        f.stone,
        16,
      );
      B.clean.tube([p[0], p[1] + 0.5, p[2]], [p[0], p[1] + 1.1, p[2]], 0.03, [90, 66, 44], 6);
      B.clean.sphere(p[0], p[1] + 1.32, p[2], 0.3, [44, 86, 42], 12);
      world.addSolid({ x: p[0], z: p[2], r: 0.28, top: Y + 1.6 });
      keep.push([p[0], p[2], 0.8]);
    }
    for (const u of [-hw * 0.7, 0, hw * 0.7]) lights.lamp(...Q(u, 2.6, D + 0.7), 0.05, [1, 0.88, 0.7]);
    if (f.show === 'car')
      for (const e of [-1, 1]) {
        const a = e < 0 ? -hw + 0.62 : dw / 2 + 0.1,
          b = e < 0 ? -dw / 2 - 0.1 : hw - 0.62,
          v = f.id === 'rossa' ? 0 : 0.5;
        B.poster.quad(
          Q(a, 0.56, 0.12),
          Q(b, 0.56, 0.12),
          Q(b, H - 0.15, 0.12),
          Q(a, H - 0.15, 0.12),
          [255, 255, 255],
          [
            [0, v + 0.5],
            [1, v + 0.5],
            [1, v],
            [0, v],
          ].map((q) => (e < 0 ? q : [1 - q[0], q[1]])),
        );
      }
    // the wall of the building stays solid; the front adds its own thickness
    const s0 = Q(-hw, 0, D * 0.4),
      s1 = Q(hw, 0, D * 0.4);
    world.addSolid({
      x: (s0[0] + s1[0]) / 2,
      z: (s0[2] + s1[2]) / 2,
      yaw: Math.atan2(s1[0] - s0[0], s1[2] - s0[2]),
      len: hw,
      r: D * 0.55,
      top: Y + 5,
      thin: true,
    });
    keep.push(
      [...((q) => [q[0], q[2]])(Q(0, 0, 2.6)), 2.6],
      [...((q) => [q[0], q[2]])(Q(-hw * 0.7, 0, 1.6)), 1.8],
      [...((q) => [q[0], q[2]])(Q(hw * 0.7, 0, 1.6)), 1.8],
    );
    const door = Q(0, 0, D + 1.1);
    shops[f.id] = {
      id: f.id,
      f,
      door: { x: door[0], y: Y, z: door[2] },
      out: yaw,
      step: Q(0, 0, D + 1.7),
      guard: { at: Q(dw / 2 + 1.35, 0, D + 1.0), yaw },
      kerb: Q(0, 0, 6),
      title: LOOKS[f.id].title,
    };
  });
  pour(fr, root);
  app.root.addChild(root);

  // ---------- the rooms ----------
  const room = (id, w, d, h, col) => {
    const k = Object.keys(shops).indexOf(id),
      R = { id, x: k * 80, z: 0, y: SKY, w, d, h, solids: [], seats: [], root: new pc.Entity('room ' + id), B: books(), lamps: [], spots: [] };
    const B = R.B,
      X = (x) => R.x + x,
      gold = [214, 168, 84];
    R.box = (m, x, y, z, sx, sy, sz, c, a = 0) => B[m].box(X(x), SKY + y, z, sx, sy, sz, c, a);
    R.solid = (x, z, sx, sz, a = 0) => R.solids.push({ x: X(x), z, w: sx, d: sz, a });
    R.post = (x, z, q) => R.solids.push({ x: X(x), z, r: q });
    R.light = (x, y, z, power, range = 9, c = [1, 0.9, 0.76]) => R.lamps.push([X(x), SKY + y, z, power, range, c]);
    // marble floor in big squares
    const n = Math.round(w / 1.2),
      m = Math.round(d / 1.2);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = -w / 2 + (w * i) / n,
          b = -w / 2 + (w * (i + 1)) / n,
          e = (d * j) / m,
          g = (d * (j + 1)) / m,
          c = (i + j) % 2 ? col.floor : col.floor2 || col.floor;
        if (col.carpet) {
          // woven, with a darker figure in it
          const on = (i + j) % 2 && i > 0 && j > 0;
          B.soft.quad([X(a), SKY, g], [X(b), SKY, g], [X(b), SKY, e], [X(a), SKY, e], col.carpet);
          if (on)
            for (const [q, v] of [
              [0.3, 1.5],
              [0.2, 0.7],
            ])
              B.soft.quad(
                [X(a), SKY + 0.004 - q * 0.005, g - q],
                [X(a) + q, SKY + 0.004 - q * 0.005, g],
                [X(a), SKY + 0.004 - q * 0.005, g + q],
                [X(a) - q, SKY + 0.004 - q * 0.005, g],
                col.carpet.map((k) => k * v),
              );
        } else
          B.marble.quad(
            [X(a), SKY, g],
            [X(b), SKY, g],
            [X(b), SKY, e],
            [X(a), SKY, e],
            c.map((v) => v * (0.95 + r() * 0.07)),
          );
      }
    // walls with panelling, a cornice, and a ceiling with a lit cove
    const wall = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0),
        a = Math.atan2(x1 - x0, z1 - z0),
        cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2,
        nx = Math.cos(a),
        nz = -Math.sin(a);
      R.box('soft', cx - nx * 0.1, h / 2, cz - nz * 0.1, 0.2, h, L, col.wall, a);
      R.box('silk', cx + nx * 0.02, 0.1, cz + nz * 0.02, 0.05, 0.2, L, col.trim, a);
      R.box('silk', cx + nx * 0.08, h - 0.12, cz + nz * 0.08, 0.2, 0.24, L, col.trim, a);
      const p = Math.max(1, Math.round(L / 2.4));
      if (!col.plain)
        for (let i = 0; i < p; i++) {
          const q = -L / 2 + (L * (i + 0.5)) / p,
            ww = L / p - 0.5,
            px = cx + Math.sin(a) * q + nx * 0.015,
            pz = cz + Math.cos(a) * q + nz * 0.015;
          for (const [y, sy, sz, o] of [
            [0.5, 0.03, ww, 0],
            [h - 0.55, 0.03, ww, 0],
            [h / 2 - 0.02, h - 1.05, 0.03, ww / 2],
            [h / 2 - 0.02, h - 1.05, 0.03, -ww / 2],
          ])
            R.box('metal', px + Math.sin(a) * o, y, pz + Math.cos(a) * o, 0.025, sy, sz, gold, a);
        }
    };
    const hw = w / 2;
    wall(-hw, 0, -hw, d);
    wall(hw, d, hw, 0);
    wall(-hw, d, hw, d);
    wall(hw, 0, -hw, 0);
    R.box('soft', 0, h + 0.1, d / 2, w, 0.2, d, col.ceil || [236, 230, 220]);
    for (const [x, z, sx, sz] of [
      [0, 0.5, w - 0.9, 0.12],
      [0, d - 0.5, w - 0.9, 0.12],
      [-hw + 0.5, d / 2, 0.12, d - 0.9],
      [hw - 0.5, d / 2, 0.12, d - 0.9],
    ])
      R.box('lamp', x, h - 0.05, z, sx, 0.03, sz, [255, 226, 180]);
    // the way out: daylight behind frosted doors
    R.box('lamp', 0, 1.35, 0.03, 1.9, 2.6, 0.04, [196, 214, 232]);
    for (const e of [-1, 0, 1]) R.box('metal', e * 0.98, 1.38, 0.08, 0.07, 2.76, 0.08, gold);
    R.box('metal', 0, 2.74, 0.08, 2.03, 0.08, 0.1, gold);
    R.box('soft', 0, 0.01, 1.3, 2, 0.02, 2.2, col.rug || [120, 20, 30]);
    R.world = new Inside(R);
    R.stock = STOCK[id];
    R.enter = { x: X(0), z: 1.4, yaw: 0 };
    shops[id].room = R;
    return R;
  };
  const counter = (R, x, z, w, a, c, top) => {
    R.box('silk', x, 0.5, z, w, 1.0, 0.7, c, a);
    R.box('marble', x, 1.03, z, w + 0.1, 0.06, 0.8, top || [236, 230, 220], a);
    R.box('metal', x, 0.06, z, w + 0.02, 0.05, 0.72, [214, 168, 84], a);
    R.solid(x, z, w, 0.75, a);
  };
  const sofa = (R, x, z, a, c, w = 2) => {
    const s = Math.sin(a),
      k = Math.cos(a),
      q = (u, y, v, sx, sy, sz) => R.box('silk', x + u * k + v * s, y, z - u * s + v * k, sx, sy, sz, c, a);
    q(0, 0.24, 0, w, 0.3, 0.86);
    q(0, 0.62, -0.36, w, 0.56, 0.18);
    for (const e of [-1, 1]) q(e * (w / 2 - 0.09), 0.46, 0, 0.18, 0.34, 0.86);
    for (let i = 0; i < 2; i++) q((i - 0.5) * (w / 2 - 0.14), 0.43, 0.05, w / 2 - 0.22, 0.12, 0.7);
    R.solid(x, z, w, 0.9, a);
  };
  const item = (R, x, z, i, reach = 1.7) => R.spots.push({ x: R.x + x, z, item: R.stock[i], reach });

  {
    // clothes
    const R = room('vauclair', 13, 17, 4.6, {
        floor: [226, 218, 206],
        floor2: [206, 194, 178],
        wall: [232, 222, 206],
        trim: [246, 240, 230],
        rug: [28, 28, 32],
      }),
      B = R.B;
    const looks = [
      [
        [240, 236, 226],
        [52, 60, 84],
      ],
      [
        [26, 26, 30],
        [30, 30, 34],
      ],
      [
        [206, 72, 62],
        [224, 212, 188],
      ],
      [
        [226, 214, 190],
        [222, 208, 182],
      ],
      [
        [22, 22, 26],
        [22, 22, 26],
      ],
    ];
    looks.forEach((l, i) => {
      const x = [-3.6, -3.6, 3.6, 3.6, 0][i],
        z = [6, 10, 6, 10, 11.6][i];
      R.box('marble', x, 0.12, z, 1.3, 0.24, 1.3, [246, 242, 234]);
      mannequin(B, R.x + x, SKY + 0.24, z, x > 0 ? -1.2 : x < 0 ? 1.2 : Math.PI, l, true);
      R.solid(x, z, 1.3, 1.3);
      R.light(x, 3.6, z, 1.4, 5);
      item(R, x, z, i, 1.75);
    });
    for (const e of [-1, 1]) {
      // rails of clothes, and shelves of shirts
      for (const z of [4, 8, 12]) {
        R.box('metal', e * 5.9, 1.75, z, 0.03, 0.03, 2.8, [214, 168, 84]);
        for (let k = 0; k < 20; k++) {
          const c = [
            [236, 230, 220],
            [34, 36, 44],
            [160, 40, 50],
            [70, 92, 120],
            [196, 176, 140],
            [90, 98, 84],
          ][Math.floor(r() * 6)];
          R.box('clean', e * 5.88, 1.28, z - 1.3 + k * 0.135, 0.46, 0.88, 0.05 + r() * 0.03, c);
        }
        R.box('lamp', e * 6.3, 2.3, z, 0.05, 0.05, 2.8, [255, 230, 190]);
        R.box('silk', e * 6.1, 2.4, z, 0.5, 0.05, 3, [246, 240, 230]);
        for (let k = 0; k < 7; k++)
          R.box(
            'clean',
            e * 6.1,
            2.5,
            z - 1.2 + k * 0.4,
            0.32,
            0.14 + r() * 0.12,
            0.3,
            [
              [236, 230, 220],
              [34, 36, 44],
              [160, 40, 50],
              [196, 176, 140],
            ][k % 4],
          );
      }
      R.solid(e * 6, 8, 0.9, 12);
    }
    sofa(R, 0, 6.2, 0, [150, 30, 44], 2.4);
    counter(R, 0, 14.6, 3.4, 0, [40, 36, 36]);
    for (const x of [-1, 1]) bag(B, R.x + x, SKY + 1.06, 14.6, x > 0 ? [196, 150, 98] : [30, 30, 36], 1.1, Math.PI);
    chandelier(B, R.x, SKY + 3.2, 8.4, 1.1);
    R.light(0, 3.1, 8.4, 3.2, 14);
    R.light(0, 3, 14, 1.6, 8);
    R.light(0, 3, 2.5, 1.6, 8);
    R.clerk = { x: R.x, z: 15.5, yaw: Math.PI };
  }
  {
    // watches
    const R = room('delacour', 10, 13, 4.2, {
        floor: [206, 200, 184],
        floor2: [58, 96, 84],
        wall: [38, 88, 76],
        trim: [52, 108, 94],
        ceil: [230, 224, 208],
        rug: [206, 190, 150],
      }),
      B = R.B;
    [
      [-2.9, 5],
      [2.9, 5],
      [0, 7.6],
    ].forEach(([x, z], i) => {
      R.box('silk', x, 0.45, z, 1.7, 0.9, 0.8, [44, 30, 24]);
      R.box('metal', x, 0.91, z, 1.74, 0.03, 0.84, [214, 168, 84]);
      R.box('glass', x, 1.12, z, 1.66, 0.4, 0.76, [70, 84, 88]);
      R.box('lamp', x, 1.3, z - 0.34, 1.6, 0.02, 0.03, [255, 246, 230]);
      for (let k = 0; k < 5; k++)
        watch(
          B,
          R.x + x + (k - 2) * 0.3,
          SKY + 0.93,
          z,
          k === 2
            ? R.stock[i].watch
            : [
                [206, 210, 214],
                [226, 180, 74],
              ][k % 2],
          k === 2 && R.stock[i].face ? R.stock[i].face : [240, 238, 230],
          1.35,
        );
      R.solid(x, z, 1.7, 0.8);
      R.light(x, 2.6, z, 1.5, 5, [1, 0.96, 0.9]);
      item(R, x, z, i, 1.6);
    });
    for (const e of [-1, 1])
      for (const z of [4, 7, 10]) {
        // necklaces lit in the wall
        R.box('silk', e * 4.93, 1.9, z, 0.1, 1.1, 1.5, [236, 228, 210]);
        R.box('metal', e * 4.88, 1.9, z, 0.05, 1.2, 0.05, [214, 168, 84]);
        lathe(
          B.clean,
          R.x + e * 4.7,
          SKY + 1.5,
          z,
          [
            [0, 0.1, 0.1],
            [0.12, 0.13, 0.1],
            [0.3, 0.06, 0.05],
            [0.42, 0.05, 0.05],
          ],
          [28, 28, 32],
          12,
        );
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * 6.2832;
          B.metal.sphere(
            R.x + e * 4.7 - e * (0.1 + Math.cos(a) * 0.02),
            SKY + 1.68 + Math.sin(a) * 0.07,
            z + Math.cos(a) * 0.08,
            0.014,
            k % 3 ? [240, 244, 250] : [40, 160, 110],
            8,
          );
        }
        R.light(e * 4, 2.4, z, 0.5, 3.4);
      }
    counter(R, 0, 10.9, 3, 0, [44, 30, 24], [30, 60, 52]);
    chandelier(B, R.x, SKY + 2.9, 6.2, 0.8);
    R.light(0, 3, 6.2, 2.4, 11);
    R.light(0, 2.8, 11, 1.4, 7);
    R.clerk = { x: R.x, z: 11.8, yaw: Math.PI };
  }
  {
    // bags and sunglasses
    const R = room('lysandre', 12, 14, 4.4, {
        floor: [236, 222, 208],
        floor2: [228, 210, 192],
        wall: [240, 224, 208],
        trim: [252, 244, 236],
        rug: [206, 150, 120],
      }),
      B = R.B,
      cols = [
        [156, 30, 44],
        [196, 150, 98],
        [32, 32, 38],
        [224, 206, 180],
        [40, 84, 92],
        [206, 96, 60],
        [118, 70, 40],
        [230, 190, 190],
      ];
    for (const e of [-1, 1])
      for (let q = 0; q < 4; q++)
        for (let h = 0; h < 3; h++) {
          const z = 3.4 + q * 2.6,
            y = 0.8 + h * 0.85;
          R.box('silk', e * 5.75, y, z, 0.42, 0.05, 2.2, [252, 244, 236]);
          R.box('lamp', e * 5.9, y - 0.05, z, 0.04, 0.02, 2.1, [255, 232, 200]);
          for (const o of [-0.65, 0, 0.65]) bag(B, R.x + e * 5.7, SKY + y + 0.025, z + o, cols[Math.floor(r() * 8)], 1.2, (-e * Math.PI) / 2);
        }
    R.solid(5.8, 7.3, 0.6, 10.6);
    R.solid(-5.8, 7.3, 0.6, 10.6);
    [
      [-2.2, 5],
      [2.2, 5],
      [-2.2, 8.4],
      [2.2, 8.4],
    ].forEach(([x, z], i) => {
      B.marble.tube([R.x + x, SKY, z], [R.x + x, SKY + 0.95, z], 0.42, [250, 244, 238], 28, 0.36);
      B.metal.tube([R.x + x, SKY + 0.95, z], [R.x + x, SKY + 0.98, z], 0.44, [214, 168, 84], 28);
      R.post(x, z, 0.45);
      const s = R.stock[i];
      if (s.bag) bag(B, R.x + x, SKY + 0.98, z, s.bag, 1.5, Math.PI + (x > 0 ? 0.3 : -0.3));
      else
        for (const o of [-0.1, 0.1]) {
          for (const q of [-1, 1])
            B.silk.tube([R.x + x + q * 0.07, SKY + 1.05, z - 0.02 + o], [R.x + x + q * 0.07, SKY + 1.05, z - 0.008 + o], 0.055, s.shades, 16);
          B.silk.box(R.x + x, SKY + 1.07, z - 0.014 + o, 0.05, 0.012, 0.012, s.shades);
        }
      R.light(x, 3.2, z, 1.2, 5);
      item(R, x, z, i, 1.5);
    });
    sofa(R, 0, 6.8, 0, [206, 150, 120], 1.7);
    counter(R, 0, 11.9, 3, 0, [214, 170, 140], [252, 246, 240]);
    palm(B, R.x - 4.4, SKY, 12.8);
    palm(B, R.x + 4.4, SKY, 12.8);
    R.light(0, 3.4, 7, 3, 13);
    R.light(0, 3, 12, 1.5, 7);
    R.clerk = { x: R.x, z: 12.8, yaw: Math.PI };
  }
  for (const [id, cars, c] of [
    [
      'rossa',
      [
        [-5.6, 9, 0.7],
        [5.6, 9, -0.7],
        [0, 14.5, 3.14],
      ],
      {
        floor: [150, 152, 156],
        floor2: [142, 144, 148],
        wall: [66, 66, 72],
        trim: [168, 16, 24],
        ceil: [52, 52, 56],
        plain: true,
        rug: [168, 16, 24],
      },
    ],
    [
      'aldwych',
      [
        [-4.8, 9.5, 0.6],
        [4.8, 9.5, -0.6],
      ],
      { floor: [90, 82, 96], floor2: [78, 70, 84], wall: [196, 186, 172], trim: [66, 60, 74], rug: [60, 50, 80] },
    ],
  ]) {
    const R = room(id, 21, 19, 5, c),
      B = R.B;
    cars.forEach(([x, z, a], i) => {
      B.marble.tube([R.x + x, SKY, z], [R.x + x, SKY + 0.14, z], 3.25, id === 'rossa' ? [240, 240, 240] : [226, 218, 206], 48);
      B.lamp.tube([R.x + x, SKY + 0.02, z], [R.x + x, SKY + 0.05, z], 3.3, [255, 236, 210], 48);
      const e = garage.model(R.stock[i].car);
      e.setPosition(R.x + x, SKY + 0.14, z);
      e.setEulerAngles(0, (a * 180) / Math.PI, 0);
      e.findComponents('render').forEach((q) => (q.layers = [pc.LAYERID_WORLD]));
      R.root.addChild(e);
      R.solid(x, z, 2, MODELS[R.stock[i].car].kind === 'grand' ? 5.6 : 4.7, a);
      R.light(x, 4.2, z, 3, 9, [1, 0.97, 0.93]);
      for (const o of [-1.5, 0, 1.5]) R.box('lamp', x + o, 4.92, z, 0.24, 0.05, 4.6, [250, 250, 255]);
      item(R, x, z, i, 3.4);
    });
    if (id === 'rossa') {
      for (const e of [-1, 1]) R.box('silk', e * 10.42, 2.6, 9.5, 0.06, 1.2, 15, [168, 16, 24]);
      // a wall of steering wheels and trophies
      for (let k = 0; k < 6; k++) {
        const x = -5 + k * 2;
        R.box('metal', x, 1.7, 18.8, 1.4, 0.05, 0.35, [180, 184, 188]);
        lathe(
          B.metal,
          R.x + x,
          SKY + 1.72,
          18.75,
          [
            [0, 0.11, 0.11],
            [0.05, 0.03, 0.03],
            [0.16, 0.03, 0.03],
            [0.24, 0.12, 0.12],
            [0.42, 0.15, 0.15],
          ],
          k % 2 ? [226, 180, 74] : [214, 218, 222],
          16,
        );
      }
      counter(R, -7.6, 15.6, 2.8, 0.7, [30, 30, 34], [226, 226, 226]);
      R.clerk = { x: R.x - 3, z: 5.2, yaw: Math.PI - 0.3 };
    } else {
      sofa(R, 0, 14.6, Math.PI, [76, 58, 96], 2.6);
      palm(B, R.x - 9.2, SKY, 17.6);
      palm(B, R.x + 9.2, SKY, 17.6);
      chandelier(B, R.x, SKY + 3.5, 9.5, 1.2);
      R.light(0, 3.6, 9.5, 2.4, 12);
      R.box('silk', 0, 0.4, 12.6, 1.5, 0.06, 0.8, [40, 26, 20]);
      R.solid(0, 12.6, 1.5, 0.8);
      R.clerk = { x: R.x + 1.4, z: 5.4, yaw: Math.PI };
    }
    R.light(0, 3.8, 3, 2.2, 11, [1, 0.96, 0.9]);
    R.light(0, 3.8, 16, 2, 10, [1, 0.96, 0.9]);
  }
  {
    // the restaurant
    const R = room('salon', 19, 26, 6, {
        carpet: [70, 18, 26],
        floor: [70, 18, 26],
        wall: [214, 196, 160],
        trim: [250, 240, 214],
        ceil: [244, 232, 206],
        rug: [90, 16, 28],
      }),
      B = R.B;
    const table = (x, z, mine) => {
      const X = R.x + x;
      lathe(
        B.clean,
        X,
        SKY,
        z,
        [
          [0.02, 0.56, 0.56],
          [0.4, 0.5, 0.5],
          [0.74, 0.5, 0.5],
          [0.76, 0.001, 0.001],
        ],
        [250, 246, 236],
        20,
      );
      R.post(x, z, 0.5);
      B.metal.tube([X, SKY + 0.76, z], [X, SKY + 0.98, z], 0.012, [214, 168, 84], 6);
      B.lamp.tube([X, SKY + 0.98, z], [X, SKY + 1.06, z], 0.05, [255, 220, 160], 10, 0.032);
      for (const e of [-1, 1]) {
        const cx = x + e * 0.86;
        // plate, glass, cutlery
        B.clean.tube([X + e * 0.3, SKY + 0.765, z], [X + e * 0.3, SKY + 0.775, z], 0.12, [252, 252, 250], 18, 0.135);
        if (!mine && r() < 0.8)
          B.clean.sphere(
            X + e * 0.3,
            SKY + 0.785,
            z,
            0.06,
            [
              [176, 96, 50],
              [120, 150, 60],
              [214, 170, 90],
              [170, 60, 46],
            ][Math.floor(r() * 4)],
            8,
            0.5,
          );
        B.glass.tube([X + e * 0.24, SKY + 0.85, z + 0.17], [X + e * 0.24, SKY + 0.96, z + 0.17], 0.026, [230, 240, 244], 10, 0.034);
        B.metal.tube([X + e * 0.24, SKY + 0.765, z + 0.17], [X + e * 0.24, SKY + 0.85, z + 0.17], 0.004, [220, 224, 228], 5);
        for (const o of [-0.17, 0.16]) B.metal.box(X + e * 0.31, SKY + 0.772, z + o, 0.16, 0.005, 0.014, [210, 214, 218]);
        // chair
        const c = [150, 26, 40];
        R.box('silk', cx, 0.45, z, 0.46, 0.09, 0.46, c);
        R.box('silk', cx + e * 0.21, 0.78, z, 0.06, 0.62, 0.44, c);
        for (const [a, b] of [
          [-0.18, -0.18],
          [0.18, -0.18],
          [-0.18, 0.18],
          [0.18, 0.18],
        ])
          R.box('metal', cx + a, 0.21, z + b, 0.03, 0.42, 0.03, [214, 168, 84]);
        R.box('metal', cx + e * 0.21, 1.1, z, 0.07, 0.04, 0.46, [214, 168, 84]);
        R.post(cx + e * 0.1, z, 0.2);
        (mine ? (R.mine = R.mine || []) : R.seats).push({ x: X + e * 0.8, y: SKY, z, yaw: (-e * Math.PI) / 2, inside: true });
      }
    };
    for (const x of [-6.6, -2.8, 2.8, 6.6]) for (const z of [6, 9.4, 12.8, 16.2]) if (!(x === -2.8 && z === 6)) table(x, z);
    table(-2.8, 6, true);
    // columns, mirrors, chandeliers
    for (const x of [-9, 9])
      for (const z of [4.2, 8, 11.8, 15.6]) {
        lathe(
          B.marble,
          R.x + x,
          SKY,
          z,
          [
            [0, 0.34, 0.34],
            [0.25, 0.3, 0.3],
            [0.3, 0.24, 0.24],
            [5.2, 0.21, 0.21],
            [5.4, 0.34, 0.34],
            [5.8, 0.38, 0.38],
          ],
          [240, 226, 198],
          20,
        );
        R.post(x, z, 0.34);
        R.box('metal', x * 1.03, 2.6, z + 1.9, 0.05, 2.6, 1.9, [196, 204, 210]);
        R.box('lamp', x * 0.97, 2.9, z, 0.12, 0.3, 0.12, [255, 226, 176]);
      }
    for (const z of [7.6, 14.6]) {
      chandelier(B, R.x, SKY + 3.9, z, 1.5);
      R.light(0, 3.9, z, 5, 15, [1, 0.84, 0.62]);
    }
    for (const x of [-7, 7]) for (const z of [6, 13]) R.light(x, 3, z, 1.8, 9, [1, 0.82, 0.6]);
    // the bar, with bottles up the wall
    R.box('silk', 0, 0.55, 22.4, 11, 1.1, 0.8, [70, 34, 24]);
    R.box('marble', 0, 1.13, 22.4, 11.2, 0.07, 1, [40, 36, 40]);
    R.solid(0, 22.4, 11, 0.9);
    for (let h = 0; h < 4; h++) {
      R.box('silk', 0, 1.5 + h * 0.62, 25.75, 10.4, 0.05, 0.36, [70, 34, 24]);
      R.box('lamp', 0, 1.46 + h * 0.62, 25.6, 10.2, 0.02, 0.03, [255, 214, 150]);
      for (let k = 0; k < 46; k++) {
        const x = R.x - 5 + k * 0.22,
          c = [
            [40, 80, 40],
            [150, 90, 30],
            [200, 196, 186],
            [90, 20, 24],
            [50, 60, 90],
          ][Math.floor(r() * 5)],
          y = SKY + 1.53 + h * 0.62,
          t = 0.26 + r() * 0.1;
        B.silk.tube([x, y, 25.75], [x, y + t * 0.65, 25.75], 0.042, c, 7);
        B.silk.tube([x, y + t * 0.65, 25.75], [x, y + t, 25.75], 0.034, c, 7, 0.013);
      }
    }
    R.solid(0, 25.6, 11, 0.8);
    R.light(0, 3, 24, 2.4, 10, [1, 0.8, 0.55]);
    // a grand piano in the corner
    R.box('silk', 6.8, 0.92, 20.2, 1.5, 0.32, 1.7, [14, 14, 16], 0.5);
    R.box('clean', 6.35, 1.02, 19.35, 1.25, 0.05, 0.16, [246, 244, 238], 0.5);
    for (const [a, b] of [
      [-0.6, -0.6],
      [0.6, -0.6],
      [0, 0.6],
    ])
      R.box('silk', 6.8 + a, 0.38, 20.2 + b, 0.09, 0.76, 0.09, [14, 14, 16]);
    R.solid(6.8, 20.2, 1.6, 1.8, 0.5);
    R.pianist = { x: R.x + 5.95, z: 18.75, yaw: 0.5 };
    R.box('silk', 5.95, 0.5, 18.72, 0.7, 0.1, 0.36, [120, 20, 30], 0.5);
    palm(B, R.x - 8.6, SKY, 20.6);
    palm(B, R.x - 8.6, SKY, 2);
    palm(B, R.x + 8.6, SKY, 2);
    R.light(0, 3, 2.6, 1.8, 9, [1, 0.86, 0.66]);
    R.clerk = { x: R.x + 1.5, z: 3.4, yaw: Math.PI };
    R.staff = [
      { x: R.x - 2.5, z: 23.6, yaw: Math.PI, who: 'waiter', clip: 'idle' },
      { x: R.x + 2.4, z: 23.6, yaw: Math.PI, who: 'chef', clip: 'idle' },
    ];
  }
  {
    // hotel lobby at the front, your bed at the back
    const R = room('aurelia', 15, 20, 5.4, {
        floor: [232, 224, 206],
        floor2: [40, 52, 74],
        wall: [226, 214, 188],
        trim: [250, 242, 222],
        rug: [24, 40, 66],
      }),
      B = R.B;
    counter(R, -4.6, 6.6, 3.8, Math.PI / 2, [58, 38, 26], [226, 214, 190]);
    for (let k = 0; k < 24; k++) R.box('metal', -7.38, 1.5 + Math.floor(k / 6) * 0.3, 5.4 + (k % 6) * 0.42, 0.06, 0.14, 0.05, [226, 184, 92]);
    sofa(R, 3.6, 5.2, Math.PI / 2 + Math.PI, [30, 50, 84], 2.4);
    sofa(R, 3.6, 9, -Math.PI / 2, [30, 50, 84], 2.4);
    B.marble.tube([R.x + 5.4, SKY, 7.1], [R.x + 5.4, SKY + 0.45, 7.1], 0.5, [240, 232, 214], 24);
    R.post(5.4, 7.1, 0.5);
    lathe(
      B.silk,
      R.x + 5.4,
      SKY + 0.45,
      7.1,
      [
        [0, 0.08, 0.08],
        [0.2, 0.12, 0.12],
        [0.3, 0.06, 0.06],
      ],
      [30, 60, 110],
      14,
    );
    for (let i = 0; i < 14; i++)
      B.clean.sphere(
        R.x + 5.4 + (r() - 0.5) * 0.4,
        SKY + 0.95 + r() * 0.25,
        7.1 + (r() - 0.5) * 0.4,
        0.07,
        r() < 0.7 ? [240, 236, 232] : [206, 60, 80],
        8,
      );
    // half wall between the lobby and the suite
    for (const e of [-1, 1]) {
      R.box('soft', e * 4.9, 2.7, 12.4, 5.2, 5.4, 0.25, [226, 214, 188]);
      R.solid(e * 4.9, 12.4, 5.2, 0.4);
      R.box('clean', e * 2.4, 2.6, 12.3, 0.5, 5, 0.3, [30, 50, 84]);
    }
    R.box('silk', 0, 0.3, 17.6, 2.4, 0.5, 2.9, [246, 242, 234]);
    R.box('clean', 0, 0.62, 17.2, 2.46, 0.2, 2.2, [30, 50, 84]);
    for (const e of [-0.6, 0.6]) R.box('clean', e, 0.68, 18.7, 0.8, 0.2, 0.45, [252, 250, 246]);
    R.box('silk', 0, 1.1, 19.25, 3, 1.7, 0.2, [196, 170, 120]);
    R.solid(0, 17.8, 2.5, 3.2);
    for (const e of [-1, 1]) {
      R.box('silk', e * 1.85, 0.3, 18.8, 0.6, 0.6, 0.5, [58, 38, 26]);
      lathe(
        B.metal,
        R.x + e * 1.85,
        SKY + 0.6,
        18.8,
        [
          [0, 0.09, 0.09],
          [0.3, 0.03, 0.03],
        ],
        [214, 168, 84],
        12,
      );
      B.lamp.tube([R.x + e * 1.85, SKY + 0.88, 18.8], [R.x + e * 1.85, SKY + 1.14, 18.8], 0.2, [255, 226, 180], 16, 0.13);
      R.light(e * 1.85, 1.7, 18.4, 1.1, 6, [1, 0.8, 0.56]);
      palm(B, R.x + e * 6.6, SKY, 13.6);
    }
    chandelier(B, R.x, SKY + 3.7, 7, 1.3);
    R.light(0, 3.7, 7, 4, 14, [1, 0.88, 0.68]);
    R.light(0, 3.4, 15.4, 1.8, 9, [1, 0.84, 0.62]);
    R.light(0, 3, 2.4, 1.6, 8);
    R.clerk = { x: R.x - 5.6, z: 6.6, yaw: Math.PI / 2 };
    R.bed = { x: R.x, z: 15.7 };
  }
  const pool = [];
  for (let i = 0; i < 9; i++) {
    const e = new pc.Entity('room light');
    e.addComponent('light', { type: 'omni', intensity: 0, range: 10, castShadows: false, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED });
    e.enabled = false;
    app.root.addChild(e);
    pool.push(e);
  }
  for (const id in shops) {
    const R = shops[id].room;
    pour(R.B, R.root, true);
    delete R.B;
    R.root.enabled = false;
    app.root.addChild(R.root);
  }
  return {
    shops,
    keep,
    list: Object.values(shops),
    lamp(k) {
      mats.sign.emissiveIntensity = lerp(0.25, 0.9, k);
      mats.sign.update();
    },
    // light one room and nothing else
    show(R) {
      for (const s of Object.values(shops)) s.room.root.enabled = s.room === R;
      pool.forEach((e, i) => {
        const L = R && R.lamps[i];
        e.enabled = !!L;
        if (!L) return;
        e.setPosition(L[0], L[1], L[2]);
        e.light.intensity = L[3] * 0.34;
        e.light.range = L[4];
        e.light.color = new pc.Color(...L[5]);
      });
    },
  };
}

// ---------- what you wear ----------
export class Wardrobe {
  constructor(app, player) {
    this.app = app;
    this.player = player;
    this.made = new Map();
    this.owned = new Set(['start', 'race']);
    this.mat = null;
    for (const r of player.dressed.wrap.findComponents('render'))
      for (const mi of r.meshInstances) if (mi.material.name === 'body') this.mat = mi.material;
    this.base = this.mat && this.mat.diffuseMap;
    this.now = 'start';
  }
  wear(id) {
    if (!this.mat || !OUTFITS[id]) return;
    this.now = id;
    if (!this.made.has(id)) this.made.set(id, id === 'start' ? this.base : this.paint(OUTFITS[id]));
    this.mat.diffuseMap = this.made.get(id);
    this.mat.update();
  }
  // repaint the cloth in the original picture, keeping every fold and shadow
  paint(o) {
    const src = this.base.getSource(),
      S = 1024;
    return canvasTex(this.app, S, S, (g) => {
      g.drawImage(src, 0, 0, S, S);
      const im = g.getImageData(0, 0, S, S),
        d = im.data;
      for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
          const k = (y * S + x) * 4,
            R = d[k],
            G = d[k + 1],
            B = d[k + 2],
            l = (R * 0.3 + G * 0.59 + B * 0.11) / 255,
            leg = y < 0.462 * S && (x < 0.285 * S || x > 0.715 * S);
          let c = null,
            m = 0;
          if (leg && o.trousers) {
            c = o.trousers;
            m = clamp(0.62 + (l - 0.16) * 3.2, 0.25, 1.25);
          } else if (!leg && B > R + 4 && l > 0.28) {
            c = o.shirt;
            m = clamp(l / 0.7, 0.4, 1.2);
          }
          if (!c) continue;
          d[k] = Math.min(255, c[0] * m);
          d[k + 1] = Math.min(255, c[1] * m);
          d[k + 2] = Math.min(255, c[2] * m);
        }
      g.putImageData(im, 0, 0);
      const poly = (c, ...p) => {
        g.fillStyle = c;
        g.beginPath();
        p.forEach(([x, y], i) => (i ? g.lineTo(x * S, y * S) : g.moveTo(x * S, y * S)));
        g.closePath();
        g.fill();
      };
      // the chest is the lower middle of the picture, collar at the top
      if (o.tux) {
        const inner = o.inner ? `rgb(${o.inner})` : '#f4f2ec';
        poly(inner, [0.468, 0.5], [0.532, 0.5], [0.545, 0.56], [0.502, 0.72], [0.458, 0.56]);
        poly('rgba(0,0,0,0.35)', [0.44, 0.5], [0.468, 0.5], [0.456, 0.57], [0.5, 0.73], [0.492, 0.74], [0.425, 0.6]);
        poly('rgba(0,0,0,0.35)', [0.56, 0.5], [0.532, 0.5], [0.546, 0.57], [0.502, 0.73], [0.51, 0.74], [0.577, 0.6]);
        if (!o.inner) poly('#0c0c0e', [0.478, 0.512], [0.5, 0.52], [0.524, 0.512], [0.524, 0.536], [0.5, 0.528], [0.478, 0.536]);
        for (const y of [0.76, 0.8]) poly('rgba(0,0,0,0.5)', [0.506, y], [0.514, y], [0.514, y + 0.008], [0.506, y + 0.008]);
      }
      if (o.race) {
        g.fillStyle = '#f4f0e6';
        g.fillRect(0.33 * S, 0.6 * S, 0.34 * S, 0.02 * S);
        g.fillRect(0.02 * S, 0.02 * S, 0.02 * S, 0.44 * S);
        g.fillRect(0.96 * S, 0.02 * S, 0.02 * S, 0.44 * S);
        for (const x of [0.05, 0.93]) g.fillRect(x * S, 0.5 * S, 0.02 * S, 0.22 * S);
        g.textAlign = 'center';
        g.font = '900 34px Arial Black, Arial';
        g.fillText('VELOCE OIL', 0.5 * S, 0.67 * S, 0.24 * S);
        g.fillStyle = '#f2c230';
        g.font = '800 24px Arial';
        g.fillText('NOVA TYRES', 0.5 * S, 0.71 * S, 0.2 * S);
        g.fillStyle = '#f4f0e6';
        g.font = 'italic 900 74px Arial Black, Arial';
        g.save();
        g.translate(0.5 * S, 0.2 * S);
        g.rotate(Math.PI);
        g.fillText('COLE', 0, 0, 0.26 * S);
        g.restore();
      }
    });
  }
  put(slot, e, bone, pos, rot) {
    if (this[slot]) this[slot].destroy();
    this[slot] = e;
    if (!e) return;
    this.player.dressed.rig.byName[bone].addChild(e);
    e.setLocalPosition(...pos);
    e.setLocalEulerAngles(...rot);
  }
  watch(col, face = [240, 240, 236]) {
    const m = new MB(),
      n = 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832,
        b = ((i + 1) / n) * 6.2832;
      m.tube([0, Math.sin(a) * 0.031, Math.cos(a) * 0.036], [0, Math.sin(b) * 0.031, Math.cos(b) * 0.036], 0.0085, col, 6);
    }
    m.tube([0, 0.03, 0], [0, 0.042, 0], 0.021, col, 16);
    const e = new pc.Entity('watch'),
      f = new MB();
    f.tube([0, 0.0421, 0], [0, 0.0425, 0], 0.017, face, 14, 0.001);
    e.addChild(meshEntity(this.app, 'case', lin(m), makeMaterial({ gloss: 0.9, metal: 0.8 }), {}));
    e.addChild(meshEntity(this.app, 'dial', lin(f), makeMaterial({ gloss: 0.6 }), {}));
    this.put('w', e, 'Bip01 L Hand', [-0.015, 0, 0], [0, 0, 90]);
  }
  shades(col) {
    const m = new MB();
    for (const s of [-1, 1]) {
      m.tube([s * 0.034, 0, 0.0], [s * 0.034, 0, 0.004], 0.028, col, 18);
      m.tube([s * 0.034, 0, 0.004], [s * 0.034, 0, 0.0065], 0.028, col, 18, 0.001);
      m.box(s * 0.066, 0.008, -0.05, 0.004, 0.008, 0.1, col);
    }
    m.box(0, 0.01, 0.002, 0.03, 0.006, 0.005, col);
    const e = new pc.Entity('shades');
    e.addChild(meshEntity(this.app, 'frame', lin(m), makeMaterial({ gloss: 0.95, metal: 0.2 }), {}));
    this.put('s', e, 'Bip01 Head', [0, 0, 0], [0, 0, 0]);
    this.fit = true;
  }
  bag(col) {
    const m = new MB(),
      Q = (a, h, b) => [a * 0.9, h - 0.42, b * 1.2];
    m.hexa(
      [
        Q(-0.1, 0, -0.2),
        Q(0.1, 0, -0.2),
        Q(0.1, 0, 0.2),
        Q(-0.1, 0, 0.2),
        Q(-0.07, 0.25, -0.17),
        Q(0.07, 0.25, -0.17),
        Q(0.07, 0.25, 0.17),
        Q(-0.07, 0.25, 0.17),
      ],
      col,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI,
        b = ((i + 1) / 8) * Math.PI;
      m.tube(
        Q(0, 0.24 + Math.sin(a) * 0.17, Math.cos(a) * 0.09),
        Q(0, 0.24 + Math.sin(b) * 0.17, Math.cos(b) * 0.09),
        0.009,
        col.map((v) => v * 0.8),
        6,
      );
    }
    const e = new pc.Entity('bag');
    e.addChild(meshEntity(this.app, 'leather', lin(m), makeMaterial({ gloss: 0.55 }), { castShadows: true }));
    this.put('b', e, 'Bip01 L Hand', [0.08, 0, 0], [0, 0, 0]);
  }
  // things that hang or sit level, whatever the bone is doing
  update() {
    const p = this.player,
      y = (p.yaw * 180) / Math.PI;
    if (this.b) {
      this.b.enabled = p.state !== 'drive' && p.state !== 'swim';
      this.b.setEulerAngles(0, y, 0);
    }
    if (this.s && p.body === p.dressed) {
      // eyes are between the two eye bones, a little in front of the head
      const h = p.dressed.rig.byName['Bip01 Head'],
        o = h.getPosition(),
        f = this.f || (this.f = this.face(h));
      const q = h.getRotation().clone().mul(f.rot);
      this.s.setRotation(q);
      const v = q.transformVector(new pc.Vec3(0, f.up, f.out));
      this.s.setPosition(o.x + v.x, o.y + v.y, o.z + v.z);
    }
  }
  // work out once which way the face points, from the pose at rest
  face(h) {
    const w = this.player.dressed.wrap.getRotation().clone();
    return { rot: h.getRotation().clone().invert().mul(w), up: 0.083, out: 0.116 };
  }
}
