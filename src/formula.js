import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, canvasTex, lin, makeMaterial, mulberry32 } from './kit.js';

// Ten made-up teams, twenty drivers, and the car they all race. The car comes from my F1 Racer game
export const TEAMS = [
  { name: 'Scuderia Rossa', c1: '#c4101c', c2: '#f4f0e6', c3: '#f2c230', drivers: ['M. Cole', 'L. Ferrante'], nums: [8, 27], pace: 1.0 },
  { name: 'Argento', c1: '#aeb4ba', c2: '#0fa79c', c3: '#111418', drivers: ['G. Whitlock', 'K. Antonsen'], nums: [63, 12], pace: 0.997 },
  { name: 'Papaya Motorsport', c1: '#f07c12', c2: '#22282e', c3: '#38b6e8', drivers: ['O. Pike', 'L. Norwood'], nums: [81, 4], pace: 1.003 },
  { name: 'Blackwood', c1: '#141c3c', c2: '#d8242c', c3: '#f0c028', drivers: ['V. Maas', 'I. Hadid'], nums: [1, 22], pace: 1.002 },
  { name: 'Verdant', c1: '#0c5a46', c2: '#cde52c', c3: '#f0f0ec', drivers: ['A. Ferreira', 'L. Strand'], nums: [14, 18], pace: 0.988 },
  { name: 'Azur Racing', c1: '#1b6fd0', c2: '#f29ac4', c3: '#ffffff', drivers: ['P. Gaspard', 'F. Colas'], nums: [10, 43], pace: 0.984 },
  { name: 'Kestrel', c1: '#e8ecf0', c2: '#123a86', c3: '#d02a30', drivers: ['A. Albrecht', 'C. Sands'], nums: [23, 55], pace: 0.991 },
  { name: 'Nordlys', c1: '#1a1d20', c2: '#4ce04c', c3: '#f4f4f4', drivers: ['N. Hultin', 'G. Bortol'], nums: [28, 5], pace: 0.982 },
  { name: 'Haldane', c1: '#f2f2f0', c2: '#cf1f26', c3: '#16181a', drivers: ['E. Okon', 'O. Bearden'], nums: [31, 87], pace: 0.986 },
  { name: 'Cobalt', c1: '#20308c', c2: '#e9e9f4', c3: '#e34234', drivers: ['L. Lawton', 'A. Lindqvist'], nums: [30, 41], pace: 0.985 },
];
export const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hexToRgb = hex;
export const WHEELS = [
  { x: 0.8, z: 1.8, r: 0.36, w: 0.3, front: true },
  { x: -0.8, z: 1.8, r: 0.36, w: 0.3, front: true },
  { x: 0.78, z: -1.8, r: 0.36, w: 0.4, front: false },
  { x: -0.78, z: -1.8, r: 0.36, w: 0.4, front: false },
];

export function f1Body(team, driver = true) {
  const c1 = hexToRgb(team.c1),
    c2 = hexToRgb(team.c2),
    c3 = hexToRgb(team.c3),
    cb = [20, 20, 23],
    cd = [45, 46, 50];
  const mb = new MB();
  // floor + plank + diffuser
  mb.loft(
    [
      { z: 1.05, w: 0.3, y0: 0.04, y1: 0.07, ch: 0.5 },
      { z: 0.8, w: 0.72, y0: 0.04, y1: 0.07, ch: 0.3 },
      { z: -1.4, w: 0.76, y0: 0.04, y1: 0.07, ch: 0.3 },
      { z: -1.9, w: 0.6, y0: 0.04, y1: 0.08, ch: 0.3 },
    ],
    cb,
  );
  mb.box(0, 0.035, -0.1, 0.3, 0.02, 3.3, [120, 90, 60]);
  mb.hexa(
    [
      [-0.55, 0.06, -1.9],
      [0.55, 0.06, -1.9],
      [0.55, 0.06, -2.35],
      [-0.55, 0.06, -2.35],
      [-0.55, 0.1, -1.9],
      [0.55, 0.1, -1.9],
      [0.55, 0.32, -2.35],
      [-0.55, 0.32, -2.35],
    ],
    cb,
  );
  // nose + monocoque
  mb.loft(
    [
      { z: 2.78, w: 0.08, y0: 0.15, y1: 0.24, ch: 0.45 },
      { z: 2.35, w: 0.12, y0: 0.17, y1: 0.34 },
      { z: 1.8, w: 0.18, y0: 0.19, y1: 0.47 },
      { z: 1.25, w: 0.26, y0: 0.17, y1: 0.57 },
      { z: 0.65, w: 0.35, y0: 0.13, y1: 0.62 },
      { z: -0.2, w: 0.37, y0: 0.11, y1: 0.63 },
    ],
    c1,
  );
  // nose tip accent + number panel
  mb.loft(
    [
      { z: 2.8, w: 0.081, y0: 0.149, y1: 0.245, ch: 0.45 },
      { z: 2.55, w: 0.101, y0: 0.159, y1: 0.295 },
    ],
    c2,
    0,
    false,
  );
  // engine cover
  mb.loft(
    [
      { z: -0.15, w: 0.29, y0: 0.11, y1: 0.98, ch: 0.45 },
      { z: -0.6, w: 0.31, y0: 0.11, y1: 0.9 },
      { z: -1.2, w: 0.25, y0: 0.11, y1: 0.7 },
      { z: -1.8, w: 0.13, y0: 0.14, y1: 0.48 },
      { z: -2.2, w: 0.07, y0: 0.2, y1: 0.38 },
    ],
    c1,
  );
  // engine cover stripe
  mb.loft(
    [
      { z: -0.16, w: 0.08, y0: 0.9, y1: 0.99, ch: 0.2 },
      { z: -1.25, w: 0.06, y0: 0.62, y1: 0.715 },
    ],
    c2,
  );
  // airbox intake + T-cam
  mb.loft(
    [
      { z: 0.05, w: 0.12, y0: 0.82, y1: 1.02, ch: 0.35 },
      { z: -0.2, w: 0.13, y0: 0.8, y1: 1.0 },
    ],
    cb,
    0,
    cb,
  );
  mb.box(0, 1.06, -0.12, 0.16, 0.06, 0.12, team.you ? [255, 210, 0] : [20, 20, 20]);
  // shark fin
  mb.hexa(
    [
      [-0.01, 0.8, -0.35],
      [0.01, 0.8, -0.35],
      [0.01, 0.48, -1.75],
      [-0.01, 0.48, -1.75],
      [-0.01, 0.97, -0.35],
      [0.01, 0.97, -0.35],
      [0.01, 0.62, -1.75],
      [-0.01, 0.62, -1.75],
    ],
    c1,
  );
  // sidepods
  for (const s of [1, -1]) {
    mb.loft(
      [
        { z: 0.78, w: 0.19, y0: 0.12, y1: 0.54, ch: 0.3 },
        { z: 0.35, w: 0.26, y0: 0.11, y1: 0.6 },
        { z: -0.45, w: 0.24, y0: 0.11, y1: 0.52 },
        { z: -1.15, w: 0.14, y0: 0.11, y1: 0.36 },
        { z: -1.6, w: 0.07, y0: 0.13, y1: 0.24 },
      ],
      c1,
      s * 0.56,
      cb,
    );
    mb.loft(
      [
        { z: 0.36, w: 0.2, y0: 0.58, y1: 0.605, ch: 0.1 },
        { z: -0.6, w: 0.17, y0: 0.47, y1: 0.495 },
      ],
      c2,
      s * 0.58,
      false,
    );
    // bargeboard / floor edge
    mb.box(s * 0.74, 0.12, 0.3, 0.02, 0.14, 1.6, cb);
    // mirrors
    mb.tube([s * 0.33, 0.6, 0.6], [s * 0.5, 0.68, 0.62], 0.012, cb);
    mb.box(s * 0.53, 0.7, 0.62, 0.14, 0.06, 0.04, c1);
  }
  // cockpit surround + headrest
  mb.box(0, 0.64, 0.6, 0.5, 0.03, 0.75, cb);
  mb.box(0, 0.68, 0.05, 0.56, 0.12, 0.18, c1);
  // driver
  if (driver) mb.sphere(0, 0.74, 0.22, 0.135, team.helmet || c3, 22);
  if (driver) mb.box(0, 0.86, 0.22, 0.05, 0.03, 0.2, c2);
  if (driver) mb.box(0, 0.76, 0.33, 0.2, 0.06, 0.06, [10, 10, 12]);
  mb.box(0, 0.66, 0.32, 0.3, 0.06, 0.1, [30, 30, 30]); // steering wheel
  // halo (titanium tubes)
  const hp = [
    [0, 0.62, 0.95],
    [0, 0.85, 0.7],
  ];
  mb.tube(hp[0], hp[1], 0.035, cd);
  const ring = [];
  for (let k = 0; k <= 10; k++) {
    const a = -Math.PI / 2 + (k / 10) * Math.PI;
    ring.push([Math.sin(a) * 0.3, 0.85 - (1 - Math.cos(a)) * 0.04, 0.7 - Math.cos(a) * 0.0 - Math.sin(a) ** 2 * 0.0 - (1 - Math.cos(a)) * 0.0]);
  }
  const hr = [
    [0.26, 0.84, 0.68],
    [0.32, 0.83, 0.45],
    [0.32, 0.8, 0.2],
    [0.3, 0.72, -0.02],
    [0.28, 0.66, -0.12],
  ];
  mb.tube([0, 0.85, 0.7], hr[0], 0.03, cd);
  mb.tube([0, 0.85, 0.7], [-hr[0][0], hr[0][1], hr[0][2]], 0.03, cd);
  for (let k = 0; k < hr.length - 1; k++) {
    mb.tube(hr[k], hr[k + 1], 0.03, cd);
    mb.tube([-hr[k][0], hr[k][1], hr[k][2]], [-hr[k + 1][0], hr[k + 1][1], hr[k + 1][2]], 0.03, cd);
  }
  // ---- extra bodywork detail ----
  for (const s of [1, -1]) {
    // sidepod inlet (dark recess) + cooling louvres
    mb.loft(
      [
        { z: 0.795, w: 0.15, y0: 0.2, y1: 0.5, ch: 0.45 },
        { z: 0.7, w: 0.14, y0: 0.22, y1: 0.48 },
      ],
      [8, 8, 10],
      s * 0.57,
      [4, 4, 5],
    );
    for (let k = 0; k < 6; k++) mb.box(s * 0.52, 0.535 - k * 0.012, -0.2 - k * 0.09, 0.2, 0.012, 0.035, [12, 12, 14]);
    // floor edge scroll + fences + vanes
    mb.tube([s * 0.76, 0.075, 0.95], [s * 0.76, 0.075, -1.65], 0.022, cb);
    for (let k = 0; k < 4; k++) mb.box(s * (0.45 + k * 0.07), 0.08, 1.0 - k * 0.04, 0.008, 0.07, 0.35, cb);
    mb.box(s * 0.7, 0.24, 0.85, 0.008, 0.2, 0.35, cb);
    mb.box(s * 0.66, 0.3, 0.75, 0.008, 0.12, 0.25, c2);
    // mirror housing + glass
    mb.loft(
      [
        { z: 0.66, w: 0.075, y0: 0.66, y1: 0.73, ch: 0.45 },
        { z: 0.6, w: 0.08, y0: 0.66, y1: 0.735 },
        { z: 0.58, w: 0.075, y0: 0.665, y1: 0.73 },
      ],
      c1,
      s * 0.53,
      [40, 50, 60],
    );
    // brake ducts / drums behind each wheel
    for (const W of WHEELS) if (Math.sign(W.x) === s) mb.cylX(W.x - s * (W.w * 0.5 + 0.05), W.r, W.z, W.r * 0.6, 0.1, 20, cb, [70, 72, 78]);
  }
  // diffuser strakes + rear crash structure
  for (let k = -2; k <= 2; k++) mb.box(k * 0.2, 0.19, -2.15, 0.008, 0.2, 0.4, cb);
  mb.loft(
    [
      { z: -2.1, w: 0.07, y0: 0.3, y1: 0.45, ch: 0.4 },
      { z: -2.38, w: 0.05, y0: 0.33, y1: 0.43 },
    ],
    cb,
  );
  // nose pylons, antennas, camera pods
  for (const s of [1, -1]) mb.box(s * 0.05, 0.16, 2.42, 0.012, 0.1, 0.22, cb);
  mb.tube([0, 0.47, 1.65], [0, 0.6, 1.6], 0.006, cb);
  mb.tube([0.12, 0.62, 0.95], [0.12, 0.74, 0.9], 0.005, cb);
  mb.tube([0, 0.98, -0.42], [0, 1.12, -0.48], 0.005, cb);
  for (const s of [1, -1])
    mb.loft(
      [
        { z: 2.0, w: 0.025, y0: 0.42, y1: 0.47, ch: 0.5 },
        { z: 1.9, w: 0.025, y0: 0.42, y1: 0.47 },
      ],
      cb,
      s * 0.21,
      cb,
    );
  // steering wheel grips + HANS
  for (const s of [1, -1]) mb.tube([s * 0.13, 0.62, 0.34], [s * 0.15, 0.72, 0.32], 0.022, [25, 25, 28]);
  mb.box(0, 0.66, 0.15, 0.3, 0.06, 0.12, [30, 30, 32]);
  // front wing: main plane + three flaps with curled tips, endplates, footplates (breakable)
  const mbFW = new MB();
  mbFW.wing(-0.92, 0.92, 2.92, 0.085, 0.3, 0.022, 0.05, cb, { curl: 0.02, segs: 14 });
  mbFW.wing(-0.9, 0.9, 2.74, 0.115, 0.17, 0.016, 0.28, c2, { curl: 0.06, sweep: -0.05, segs: 14 });
  mbFW.wing(-0.88, 0.88, 2.64, 0.15, 0.14, 0.014, 0.42, c1, { curl: 0.1, sweep: -0.08, segs: 14 });
  mbFW.wing(-0.86, 0.86, 2.56, 0.19, 0.12, 0.012, 0.55, c2, { curl: 0.12, sweep: -0.1, segs: 14 });
  for (const s of [1, -1]) {
    mbFW.box(s * 0.95, 0.17, 2.72, 0.02, 0.22, 0.56, c1);
    mbFW.box(s * 0.9, 0.075, 2.72, 0.12, 0.012, 0.5, cb);
    mbFW.box(s * 0.95, 0.29, 2.66, 0.022, 0.03, 0.4, c2);
  }
  // suspension: wishbones, push rods, track rods (smooth tubes)
  for (const W of WHEELS) {
    const sx = Math.sign(W.x);
    const wx = W.x - sx * W.w * 0.45;
    const bz = W.front ? 1.55 : -1.45;
    mb.tube([sx * 0.22, 0.42, bz + 0.25], [wx, 0.46, W.z], 0.016, cb);
    mb.tube([sx * 0.22, 0.42, bz - 0.25], [wx, 0.46, W.z], 0.016, cb);
    mb.tube([sx * 0.2, 0.2, bz + 0.3], [wx, 0.24, W.z], 0.016, cb);
    mb.tube([sx * 0.2, 0.2, bz - 0.3], [wx, 0.24, W.z], 0.016, cb);
    mb.tube([sx * 0.2, 0.3, bz], [wx, 0.33, W.z + (W.front ? -0.12 : 0.12)], 0.013, cb);
    mb.tube([sx * 0.18, W.front ? 0.5 : 0.18, bz + 0.05], [wx, W.front ? 0.24 : 0.46, W.z], 0.013, [60, 62, 68]);
    mb.box(wx + sx * 0.02, W.r, W.z, 0.05, 0.24, 0.12, [55, 57, 62]);
  }
  // rear wing: endplates with louvres, main plane, beam wing, swan-neck pylons
  const mbRW = new MB();
  for (const s of [1, -1]) {
    mbRW.loft(
      [
        { z: -2.02, w: 0.014, y0: 0.42, y1: 0.98, ch: 0.5 },
        { z: -2.25, w: 0.016, y0: 0.4, y1: 1.02 },
        { z: -2.55, w: 0.014, y0: 0.5, y1: 1.0 },
      ],
      c1,
      s * 0.48,
      c1,
    );
    for (let k = 0; k < 5; k++) mbRW.box(s * 0.497, 0.62 + k * 0.05, -2.45, 0.004, 0.012, 0.12, [10, 10, 12]);
    mbRW.box(s * 0.481, 0.99, -2.28, 0.034, 0.03, 0.5, c2);
  }
  mbRW.wing(-0.47, 0.47, -2.06, 0.79, 0.3, 0.035, 0.18, cb, { segs: 10 });
  mbRW.wing(-0.4, 0.4, -2.0, 0.43, 0.2, 0.024, 0.25, cb, { segs: 8 });
  mbRW.wing(-0.35, 0.35, -2.13, 0.5, 0.16, 0.02, 0.35, cb, { segs: 8 });
  for (const s of [1, -1]) mbRW.box(s * 0.06, 0.66, -2.18, 0.014, 0.42, 0.12, cb);

  mb.box(0, 0.42, -2.3, 0.12, 0.08, 0.04, [120, 0, 0]);
  mb.smoothNormals(40);
  mbFW.smoothNormals(35);
  mbRW.smoothNormals(35);
  for (const o of [mbFW, mbRW]) {
    const b = mb.count;
    mb.p.push(...o.p);
    mb.n.push(...o.n);
    mb.c.push(...o.c);
    mb.uv.push(...o.uv);
    for (const v of o.i) mb.i.push(v + b);
  }
  return mb;
}

export function f1Wheel(r, w, c2, seg = 26) {
  const mb = new MB(),
    tyre = [24, 24, 26],
    rim = [55, 57, 62],
    h = w / 2,
    rr = r * 0.62;
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2,
      a1 = ((k + 1) / seg) * Math.PI * 2,
      y0 = Math.cos(a0),
      z0 = Math.sin(a0),
      y1 = Math.cos(a1),
      z1 = Math.sin(a1);
    mb.quad([-h, y0 * r, z0 * r], [-h, y1 * r, z1 * r], [h, y1 * r, z1 * r], [h, y0 * r, z0 * r], tyre);
    for (const s of [-1, 1]) {
      const x = s * h,
        xi = s * (h - 0.03),
        xo = s * (h + 0.004);
      mb.quad([x, y0 * r, z0 * r], [x, y1 * r, z1 * r], [x, y1 * rr, z1 * rr], [x, y0 * rr, z0 * rr], tyre);
      mb.tri([xi, 0, 0], [xi, y0 * rr, z0 * rr], [xi, y1 * rr, z1 * rr], k % 5 === 0 ? c2 : rim);
      if (k % 9 < 7)
        mb.quad(
          [xo, y0 * r * 0.87, z0 * r * 0.87],
          [xo, y1 * r * 0.87, z1 * r * 0.87],
          [xo, y1 * r * 0.79, z1 * r * 0.79],
          [xo, y0 * r * 0.79, z0 * r * 0.79],
          [226, 34, 34],
        );
    }
  }
  return mb;
}

// Names on the boards round the track, and on the cars. None of them is a real company
export const SPONSORS = [
  ['VELOCE OIL', '#c4101c', '#ffffff'],
  ['NOVA TYRES', '#f2c230', '#15171a'],
  ['HELIX WATCHES', '#0f3d33', '#e9d9a8'],
  ['AZUR AIR', '#1666c4', '#ffffff'],
  ['BANQUE DU PORT', '#f3efe4', '#1c2f52'],
  ['PULSE ENERGY', '#15171a', '#6cf03c'],
  ['MARÉA YACHTS', '#ffffff', '#0b4a6e'],
  ['ORBITAL', '#5a2cc8', '#ffffff'],
  ['FIZZ COLA', '#d8242c', '#ffffff'],
  ['LUMEN MOBILE', '#ff5a1f', '#ffffff'],
  ['STRATA DATA', '#101c34', '#5ad0ff'],
  ['CASTELLANE', '#ece6d8', '#6a1a24'],
  ['GRAND PRIX WEEKEND', '#b8121c', '#ffffff'],
  ['ROCHER RESORTS', '#e9b83a', '#14202c'],
  ['KITE', '#18b8a0', '#0c1c1a'],
  ['HOTEL AURELIA', '#14263e', '#e8cf8c'],
];
let tex = null;
export function sponsorTex(app) {
  return (tex =
    tex ||
    canvasTex(app, 1024, 2048, (g) =>
      SPONSORS.forEach(([n, bg, fg], i) => {
        const y = i * 128;
        g.fillStyle = bg;
        g.fillRect(0, y, 1024, 128);
        g.fillStyle = fg;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `${i % 4 === 2 ? '600 78px Georgia, serif' : i % 3 === 0 ? 'italic 900 84px "Arial Black", Arial, sans-serif' : '800 82px "Helvetica Neue", Arial, sans-serif'}`;
        const w = g.measureText(n).width;
        if (w < 430) {
          g.fillText(n, 256, y + 68, 480);
          g.fillText(n, 768, y + 68, 480);
        } else g.fillText(n, 512, y + 68, 960);
      }),
    ));
}
// where sponsor i sits on that picture
export const sponsorUv = (i, u0 = 0, u1 = 1) => {
  const n = SPONSORS.length,
    k = ((i % n) + n) % n,
    a = k / n + 0.0015,
    b = (k + 1) / n - 0.0015;
  return [
    [u0, b],
    [u1, b],
    [u1, a],
    [u0, a],
  ];
};

const cache = new Map();
// one car, ready to place. Meshes are shared between cars of the same team
export function makeF1(app, ti, seat = 0, opts = {}) {
  const T = TEAMS[ti],
    dev = app.graphicsDevice,
    id = ti + '-' + (opts.empty ? 'e' : 'd');
  if (!cache.paint) {
    cache.paint = makeMaterial({ gloss: 0.8, metal: 0.1, clearCoat: true });
    cache.rubber = makeMaterial({ gloss: 0.34 });
    cache.ads = makeMaterial({ gloss: 0.6, map: sponsorTex(app) });
  }
  if (!cache.has(id)) cache.set(id, lin(f1Body({ ...T, helmet: ti === 0 ? [240, 236, 224] : hex(T.c3) }, !opts.empty)).toMesh(dev, false));
  for (const w of [0.3, 0.4]) if (!cache.has(ti + 'w' + w)) cache.set(ti + 'w' + w, lin(f1Wheel(0.36, w, hex(T.c2))).toMesh(dev, false));
  const e = new pc.Entity('racer'),
    body = new pc.Entity('body'),
    num = T.nums[seat];
  if (!cache.has('n' + num)) {
    const t = canvasTex(app, 128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      g.font = 'italic 900 88px "Arial Black", Arial';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 10;
      g.strokeStyle = 'rgba(0,0,0,0.85)';
      g.strokeText(num, 64, 70);
      g.fillStyle = '#fff';
      g.fillText(num, 64, 70);
    });
    const m = new pc.StandardMaterial();
    m.diffuseMap = t;
    m.opacityMap = t;
    m.opacityMapChannel = 'a';
    m.alphaTest = 0.35;
    m.cull = pc.CULLFACE_NONE;
    m.gloss = 0.7;
    m.update();
    cache.set('n' + num, m);
  }
  if (!cache.has('decal')) {
    const d = new MB(),
      W = [255, 255, 255];
    d.quad([0.338, 0.5, -0.28], [0.338, 0.5, -0.86], [0.338, 0.8, -0.86], [0.338, 0.8, -0.28], W, [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ]);
    d.quad([-0.338, 0.5, -0.28], [-0.338, 0.5, -0.86], [-0.338, 0.8, -0.86], [-0.338, 0.8, -0.28], W, [
      [1, 1],
      [0, 1],
      [0, 0],
      [1, 0],
    ]);
    d.quad([-0.11, 0.497, 1.74], [0.11, 0.497, 1.74], [0.11, 0.416, 2.1], [-0.11, 0.416, 2.1], W, [
      [1, 1],
      [0, 1],
      [0, 0],
      [1, 0],
    ]);
    cache.set('decal', d.toMesh(dev, true));
  }
  if (!cache.has('ads' + ti)) {
    const d = new MB(),
      W = [255, 255, 255],
      q = sponsorUv(ti * 3 + 2, 0, 0.5),
      r = [q[1], q[0], q[3], q[2]];
    for (const [x, uv] of [
      [0.822, q],
      [-0.822, r],
    ])
      d.quad([x, 0.24, 0.3], [x, 0.24, -0.4], [x * 0.985, 0.42, -0.4], [x * 0.985, 0.42, 0.3], W, uv);
    for (const [x, uv] of [
      [0.5, q],
      [-0.5, r],
    ])
      d.quad([x, 0.66, -2.08], [x, 0.66, -2.56], [x, 0.84, -2.56], [x, 0.84, -2.08], W, uv);
    cache.set('ads' + ti, d.toMesh(dev, true));
  }
  body.addComponent('render', {
    meshInstances: [
      new pc.MeshInstance(cache.get(id), cache.paint),
      new pc.MeshInstance(cache.get('ads' + ti), cache.ads),
      new pc.MeshInstance(cache.get('decal'), cache.get('n' + num)),
    ],
    castShadows: true,
  });
  if (opts.layers) body.render.layers = opts.layers;
  e.addChild(body);
  e.body = body;
  e.ws = WHEELS.map((w) => {
    const h = new pc.Entity('hub'),
      s = new pc.Entity('wheel');
    s.addComponent('render', { meshInstances: [new pc.MeshInstance(cache.get(ti + 'w' + w.w), cache.rubber)], castShadows: true });
    h.setLocalPosition(w.x, w.r, w.z);
    h.addChild(s);
    e.addChild(h);
    h.spin = s;
    h.front = w.front;
    return h;
  });
  return e;
}
void mulberry32;
