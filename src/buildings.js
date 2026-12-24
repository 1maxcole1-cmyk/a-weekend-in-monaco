import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, canvasTex, clamp, earcut2, lin, meshEntity, mulberry32, pointInPoly } from './kit.js';
import { grime, matte, skin } from './materials.js';

// 3,300 real footprints. Far away a building is a few walls with windows drawn by a shader. When you get close, its block is
// built again with real balconies, shutters, arches and shop fronts, one building at a time so the game never stops for it.
const BLOCK = 90,
  NEAR = 125,
  FAR = 230;

const PALETTE = {
  0: [
    [208, 169, 121],
    [197, 146, 111],
    [217, 189, 146],
    [184, 128, 104],
    [226, 207, 171],
    [205, 160, 139],
  ], // the Rock
  1: [
    [221, 197, 156],
    [206, 165, 120],
    [197, 146, 117],
    [232, 218, 188],
    [187, 130, 111],
    [214, 182, 141],
    [214, 194, 176],
    [177, 112, 97],
    [221, 180, 161],
    [207, 200, 181],
  ], // the port
  2: [
    [225, 209, 178],
    [233, 222, 195],
    [217, 200, 169],
    [229, 212, 184],
    [223, 206, 187],
  ], // the casino
  3: [
    [221, 200, 165],
    [210, 177, 140],
    [231, 216, 185],
    [202, 158, 129],
    [198, 174, 150],
    [228, 215, 195],
    [216, 186, 168],
  ], // the hill
};
const MODERN = [
  [217, 209, 196],
  [227, 219, 203],
  [204, 189, 171],
  [233, 229, 221],
  [194, 176, 154],
  [212, 202, 188],
  [190, 182, 173],
  [218, 201, 177],
];
const SHUTTERS = [
  [118, 134, 118],
  [146, 156, 152],
  [214, 208, 194],
  [96, 112, 124],
  [120, 86, 62],
  [170, 164, 146],
  [84, 106, 88],
];
const CLOTH = [
  [36, 66, 120],
  [150, 40, 36],
  [40, 78, 66],
  [214, 200, 172],
  [190, 104, 44],
  [52, 54, 60],
];
const NAMES = [
  'Boulangerie Azur',
  'Tabac du Port',
  'Maison Corail',
  'Pharmacie',
  'Galerie Mistral',
  'Chez Odette',
  'Presse',
  'Bijoux Soleil',
  'La Petite Voile',
  'Fleurs',
  'Studio 98',
  'Immobilier',
  'Café Rocher',
  'Cave à Vins',
  'Optique',
  'Le Comptoir',
  'Pizzeria Luna',
  'Yachting Sud',
  'Coiffure',
  'Glacier',
  'Linge & Lin',
  'Librairie',
  'Épicerie Fine',
  'Bar du Quai',
  'Horlogerie',
  'Atelier Neuf',
  'Traiteur',
  'Pressing',
  'Cycles Riviera',
  'Parfums',
  'Banque',
  'Marine Shop',
];
const SIGN_COLORS = ['#17302c', '#26241f', '#5b1f1c', '#1d2f4a', '#efe9da', '#3a3a3c', '#7a5a22', '#20383f'];

const area = (P) =>
  Math.abs(
    P.reduce((s, p, i) => {
      const q = P[(i + 1) % P.length];
      return s + p[0] * q[1] - q[0] * p[1];
    }, 0) / 2,
  );
const shade = (c, k) => c.map((v) => clamp(v * k, 0, 255));

export class Buildings {
  constructor(app, world, reflect) {
    this.app = app;
    this.world = world;
    this.root = new pc.Entity('Buildings');
    app.root.addChild(this.root);
    this.blocks = new Map();
    this.queue = [];
    this.job = null;
    this.windows = 0;
    this.hf = (x, z) => world.ground(x, z);
    this.makeMaterials(reflect);
    world.map.b.forEach((b, id) => {
      const B = this.plan(b, id),
        k = Math.floor(B.cx / BLOCK) + ',' + Math.floor(B.cz / BLOCK);
      let g = this.blocks.get(k);
      if (!g) this.blocks.set(k, (g = { list: [], x: (Math.floor(B.cx / BLOCK) + 0.5) * BLOCK, z: (Math.floor(B.cz / BLOCK) + 0.5) * BLOCK }));
      g.list.push(B);
    });
    for (const g of this.blocks.values()) {
      const m = this.sink();
      for (const B of g.list) this.simple(B, m);
      g.far = this.finish(m, 'far');
    }
  }

  makeMaterials(reflect) {
    const app = this.app,
      bars = canvasTex(
        app,
        128,
        128,
        (g, w, h) => {
          g.clearRect(0, 0, w, h);
          g.fillStyle = '#fff';
          g.fillRect(0, 0, w, 8);
          g.fillRect(0, 16, w, 4);
          g.fillRect(0, h - 11, w, 6);
          for (let x = 2; x < w; x += 12.8) g.fillRect(x, 0, 3.6, h);
          g.lineWidth = 3;
          g.strokeStyle = '#fff';
          for (let x = 6.4; x < w; x += 25.6) {
            g.beginPath();
            g.arc(x + 1.5, 64, 9, 0, 7);
            g.stroke();
          }
        },
        true,
      );
    const signs = canvasTex(app, 2048, 2048, (g, w, h) => {
      const cw = w / 2,
        ch = h / 16;
      NAMES.forEach((n, i) => {
        const x = (i % 2) * cw,
          y = Math.floor(i / 2) * ch,
          bg = SIGN_COLORS[(i * 5) % SIGN_COLORS.length],
          light = bg === '#efe9da';
        g.fillStyle = bg;
        g.fillRect(x, y, cw, ch);
        g.fillStyle = light ? '#26241f' : '#f3ead4';
        g.font = [
          `600 78px Georgia, serif`,
          `700 70px 'Avenir Next', 'Segoe UI', sans-serif`,
          `italic 600 80px Georgia, serif`,
          `500 74px 'Futura', 'Century Gothic', sans-serif`,
        ][i % 4];
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(n, x + cw / 2, y + ch / 2 + 4, cw - 60);
      });
    });
    const rails = matte({ gloss: 0.5 });
    rails.opacityMap = bars;
    rails.opacityMapChannel = 'a';
    rails.alphaTest = 0.35;
    rails.alphaToCoverage = true;
    rails.update();
    const sign = matte({ gloss: 0.35, cull: true, map: signs });
    sign.emissiveMap = signs;
    sign.emissive = new pc.Color(1, 1, 1);
    sign.emissiveIntensity = 0.03;
    sign.update();
    this.signMaterial = sign;
    const both = [pc.LAYERID_WORLD, reflect.id],
      one = [pc.LAYERID_WORLD];
    this.mats = {
      W: [grime(skin(matte({ gloss: 0.2, cull: true }), 'stucco', 0.7), 'wall'), 1, 1, both],
      X: [grime(skin(matte({ gloss: 0.3, cull: true }), 'stucco', 0.4), 'facade'), 1, 1, both],
      R: [grime(skin(matte({ gloss: 0.2 }), 'roof', 1.2), 'wall'), 1, 1, both],
      F: [grime(matte({ gloss: 0.28 }), 'wall'), 0, 1, both],
      L: [grime(matte({ gloss: 0.93, metal: 0.1, cull: true }), 'glass'), 0, 0, both],
      A: [rails, 1, 1, one],
      Q: [matte({ gloss: 0.3, cull: true }), 0, 0, one],
      S: [sign, 1, 0, one],
      C: [matte({ gloss: 0.1 }), 0, 1, one],
    };
  }

  sink() {
    const m = {};
    for (const k in this.mats) m[k] = new MB();
    return m;
  }

  finish(m, name) {
    const root = new pc.Entity(name);
    for (const k in m) this.pour(m, k, name, root);
    this.root.addChild(root);
    return root;
  }
  pour(m, k, name, root) {
    if (!m[k].count) return;
    const [mat, uv, cast, layers] = this.mats[k];
    if (k === 'W' || k === 'R' || k === 'F') this.foot(m[k]);
    const e = meshEntity(this.app, name + ' ' + k, lin(m[k]), mat, { uv: !!uv, castShadows: !!cast });
    e.render.layers = layers;
    root.addChild(e);
  }

  foot(mb) {
    const hf = this.hf;
    for (let i = 0; i < mb.p.length; i += 3) mb.c[(i / 3) * 4 + 3] = clamp((mb.p[i + 1] - hf(mb.p[i], mb.p[i + 2])) / 12, 0, 1) * 255;
  } // how high above the street: dirt collects at the bottom

  // decide what kind of building this is, the same way every time
  plan([height, kind, zone, flat], id) {
    const r = mulberry32(id * 7919 + 13),
      P = [];
    for (let i = 0; i < flat.length; i += 2) P.push([flat[i], flat[i + 1]]);
    let lo = 1e9,
      hi = -1e9;
    for (const p of P) {
      const h = this.world.base(p[0], p[1]);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    const A = area(P),
      y1 = Math.max(lo + height, hi + 3.4),
      H = y1 - lo,
      tall = H > (zone === 2 ? 38 : zone === 1 ? 24 : 27),
      style =
        kind === 3 || (zone === 2 && kind === 0 && !tall && r() < 0.6)
          ? 'belle'
          : kind === 0 && (tall || (zone === 3 && H > 13 && r() < 0.42) || (zone === 1 && H > 18 && r() < 0.16))
            ? 'modern'
            : 'classic',
      pal = style === 'modern' ? MODERN : PALETTE[zone],
      tone = 0.86 + r() * 0.12;
    return {
      id,
      P,
      A,
      lo,
      hi,
      y1,
      kind,
      zone,
      style,
      H,
      cx: P.reduce((q, p) => q + p[0], 0) / P.length,
      cz: P.reduce((q, p) => q + p[1], 0) / P.length,
      col: shade(pal[Math.floor(r() * pal.length)], tone),
      pal,
      tone,
      tiled: kind !== 3 && style === 'classic' && r() < (zone === 2 ? 0.4 : 0.86),
      sh: SHUTTERS[Math.floor(r() * SHUTTERS.length)],
      cloth: CLOTH[Math.floor(r() * CLOTH.length)],
      roofCol: shade([150, 146, 138], 0.85 + r() * 0.25),
    };
  }

  // helpers for working along one wall: s metres along, y up, o out from the wall
  edge(a, b) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      len = Math.hypot(dx, dz),
      ex = -dx / len,
      ez = -dz / len,
      nx = dz / len,
      nz = -dx / len,
      at = (s, y, o) => [b[0] + ex * s + nx * o, y, b[1] + ez * s + nz * o];
    const rect = (m, s0, y0, s1, yy, o, c, uv) =>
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
    const slab = (m, s0, y0, s1, yy, o0, o1, c, thin) => {
      rect(m, s0, y0, s1, yy, o1, c);
      m.quad(at(s0, yy, o1), at(s1, yy, o1), at(s1, yy, o0), at(s0, yy, o0), c);
      m.quad(at(s0, y0, o0), at(s1, y0, o0), at(s1, y0, o1), at(s0, y0, o1), shade(c, 0.8));
      if (thin) return;
      m.quad(at(s0, y0, o0), at(s0, y0, o1), at(s0, yy, o1), at(s0, yy, o0), c);
      m.quad(at(s1, y0, o1), at(s1, y0, o0), at(s1, yy, o0), at(s1, yy, o1), c);
    };
    return { len, nx, nz, at, rect, slab };
  }

  hidden(a, b, nx, nz) {
    const w = this.world;
    let n = 0;
    for (const t of [0.2, 0.5, 0.8]) if (w.sdf(w.building, a[0] + (b[0] - a[0]) * t + nx * 0.9, a[1] + (b[1] - a[1]) * t + nz * 0.9) > 0.1) n++;
    return n >= 2;
  }

  simple(B, m) {
    const { P, lo, y1, col } = B;
    if (B.kind === 1) return this.canopy(B, m);
    const fl = B.style === 'modern' ? 3.05 : 3.4,
      bay = B.style === 'modern' ? 3.6 : 3.0,
      nf = Math.max(1, Math.round((y1 - lo - 0.4) / fl)),
      fh = (y1 - lo - 0.4) / nf,
      trim = shade(col, 1.08);
    for (let e = 0; e < P.length; e++) {
      const a = P[e],
        b = P[(e + 1) % P.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.1) continue;
      const E = this.edge(a, b),
        blank = E.len < 2 || B.kind === 2 || this.hidden(a, b, E.nx, E.nz),
        u = Math.max(1, Math.round(E.len / bay)),
        v1 = (y1 - lo - 0.4) / fh,
        v0 = -6.4 / fh;
      E.rect(
        m.X,
        0,
        lo - 6,
        E.len,
        y1,
        0,
        [...col, B.style === 'modern' ? 255 : 0],
        blank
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
      if (!blank && B.style !== 'modern') E.slab(m.F, -0.25, y1 - 0.3, E.len + 0.25, y1 + 0.05, 0, 0.35, trim, 1);
    }
    this.roof(B, m, false);
  }

  canopy(B, m) {
    const { P, lo, y1 } = B,
      T = earcut2(P),
      s = m.F.count;
    for (const p of P) m.F._v(p[0], y1, p[1], 0, 1, 0, [196, 192, 184]);
    for (let i = 0; i < T.length; i += 3) m.F.i.push(s + T[i], s + T[i + 2], s + T[i + 1]);
    P.forEach((a, i) => {
      const b = P[(i + 1) % P.length];
      m.F.quad([b[0], y1 - 0.35, b[1]], [a[0], y1 - 0.35, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [206, 202, 194]);
      if (i % 2 === 0) m.F.tube([a[0], lo - 0.5, a[1]], [a[0], y1, a[1]], 0.12, [170, 170, 168], 8);
    });
  }

  // tiles sloping up from the eaves, a zinc mansard, or a flat terrace with all the clutter people keep up there
  roof(B, m, close) {
    const { P, A, y1, col } = B,
      N = P.length,
      r = mulberry32(B.id * 31 + 7),
      mansard = B.style === 'belle',
      width = mansard ? 1.5 : Math.min(3.4, Math.sqrt(A) * 0.22);
    const ins = P.map((p, i) => {
      const a = P[(i + N - 1) % N],
        b = P[(i + 1) % N],
        l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1,
        l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1,
        n1 = [(p[1] - a[1]) / l1, -(p[0] - a[0]) / l1],
        n2 = [(b[1] - p[1]) / l2, -(b[0] - p[0]) / l2],
        k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
      return [p[0] - ((n1[0] + n2[0]) / k) * width, p[1] - ((n1[1] + n2[1]) / k) * width];
    });
    let A2 = 0;
    for (let i = 0; i < N; i++) A2 += ins[i][0] * ins[(i + 1) % N][1] - ins[(i + 1) % N][0] * ins[i][1];
    A2 /= 2;
    const fits = A2 > A * 0.12 && ins.every((p) => pointInPoly(p[0], p[1], P)),
      sloped = (B.tiled || mansard) && fits,
      rise = mansard ? 2.7 : width * 0.42,
      cap = sloped ? ins : P,
      cy = sloped ? y1 + rise : y1,
      tile = mansard ? [104, 112, 118] : [226, 214, 208],
      S = mansard ? m.F : m.R;
    {
      const flat = sloped && !mansard ? m.R : m.F,
        c = sloped ? (mansard ? shade(tile, 0.9) : tile) : B.roofCol,
        T = earcut2(cap),
        s = flat.count;
      for (const p of cap) flat._v(p[0], cy, p[1], 0, 1, 0, c, p[0] / 2.4, p[1] / 2.4);
      for (let i = 0; i < T.length; i += 3) flat.i.push(s + T[i], s + T[i + 2], s + T[i + 1]);
    }
    for (let i = 0; i < N; i++) {
      const a = P[i],
        b = P[(i + 1) % N],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      if (sloped) {
        const c = ins[i],
          d = ins[(i + 1) % N],
          o = mansard ? 0 : 0.55,
          y = y1 - (mansard ? 0 : 0.1);
        S.quad([b[0] + n[0] * o, y, b[1] + n[1] * o], [a[0] + n[0] * o, y, a[1] + n[1] * o], [c[0], cy, c[1]], [d[0], cy, d[1]], tile, [
          [0, 0],
          [l / 2.4, 0],
          [l / 2.4, 1.5],
          [0, 1.5],
        ]);
        if (mansard && close && l > 4) {
          const k = Math.floor(l / 3.4);
          for (let q = 0; q < k; q++) {
            const t = (q + 0.5) / k,
              x = a[0] + (b[0] - a[0]) * t,
              z = a[1] + (b[1] - a[1]) * t,
              w = 0.62,
              tx = (b[0] - a[0]) / l,
              tz = (b[1] - a[1]) / l,
              p = (u, h, d) => [x - tx * u + n[0] * d, y1 + h, z - tz * u + n[1] * d],
              W = [214, 208, 194];
            m.F.quad(p(-w, 0.3, -0.25), p(w, 0.3, -0.25), p(w, 1.9, -0.25), p(-w, 1.9, -0.25), W);
            m.L.quad(p(-w + 0.14, 0.42, -0.24), p(w - 0.14, 0.42, -0.24), p(w - 0.14, 1.75, -0.24), p(-w + 0.14, 1.75, -0.24), [24, 30, 38]);
            m.F.quad(p(w, 0.3, -0.25), p(w, 0.3, -1.4), p(w, 1.9, -1.4), p(w, 1.9, -0.25), shade(tile, 0.95));
            m.F.quad(p(-w, 0.3, -1.4), p(-w, 0.3, -0.25), p(-w, 1.9, -0.25), p(-w, 1.9, -1.4), shade(tile, 0.95));
            m.F.quad(p(-w - 0.12, 1.9, -0.12), p(w + 0.12, 1.9, -0.12), p(w + 0.12, 2.1, -1.5), p(-w - 0.12, 2.1, -1.5), shade(tile, 1.05));
          }
        }
      } else if (close) {
        const c = shade(col, 0.96),
          t = 0.25,
          ia = [a[0] - n[0] * t, a[1] - n[1] * t],
          ib = [b[0] - n[0] * t, b[1] - n[1] * t],
          h = 1;
        m.F.quad([b[0], y1, b[1]], [a[0], y1, a[1]], [a[0], y1 + h, a[1]], [b[0], y1 + h, b[1]], c);
        m.F.quad([ia[0], y1, ia[1]], [ib[0], y1, ib[1]], [ib[0], y1 + h, ib[1]], [ia[0], y1 + h, ia[1]], c);
        m.F.quad([b[0], y1 + h, b[1]], [a[0], y1 + h, a[1]], [ia[0], y1 + h, ia[1]], [ib[0], y1 + h, ib[1]], shade(col, 1.08));
      }
    }
    const inside = () => {
        const p = P[Math.floor(r() * N)],
          t = r() * 0.62;
        return [B.cx + (p[0] - B.cx) * t, B.cz + (p[1] - B.cz) * t];
      },
      k = sloped ? Math.min(4, 1 + Math.floor(A / 130)) : Math.min(close ? 12 : 3, 1 + Math.floor(A / 70));
    for (let i = 0; i < k; i++) {
      const [x, z] = inside();
      if (!pointInPoly(x, z, P)) continue;
      if (sloped) {
        m.F.box(x, cy + 0.5, z, 0.7, 1.5, 1.1, shade(col, 0.95), r() * 3);
        if (close) for (const o of [-0.25, 0.25]) m.F.tube([x, cy + 1.2, z + o], [x, cy + 1.6, z + o], 0.12, [178, 104, 74], 8, 0.09);
      } else if (i === 0 && A > 130) m.F.box(x, y1 + 1.4, z, 3.6, 2.8, 4.4, shade(col, 0.98), r() * 3);
      else {
        const q = r();
        if (q < 0.45) m.F.box(x, y1 + 0.45, z, 0.9 + r(), 0.9, 0.8, [176, 178, 180], r() * 3);
        else if (q < 0.7) {
          m.F.tube([x, y1, z], [x, y1 + 2.6, z], 0.03, [120, 122, 124], 5);
          m.F.box(x, y1 + 2.4, z, 0.9, 0.03, 0.03, [120, 122, 124], r() * 3);
        } else (m.F.box(x, y1 + 0.4, z, 1.6, 0.8, 0.6, [150, 118, 92], r() * 3), m.F.box(x, y1 + 1.05, z, 1.5, 0.7, 0.55, [74, 96, 52], r() * 3));
      }
    }
  }

  // ---------- up close ----------
  detail(B, m) {
    if (B.kind === 1) return this.canopy(B, m);
    const { P, lo, y1, col, id } = B,
      r = mulberry32(id * 7919 + 77),
      w = this.world,
      trim = shade(col, 1.1);
    for (let e = 0; e < P.length; e++) {
      const a = P[e],
        b = P[(e + 1) % P.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.12) continue;
      const E = this.edge(a, b),
        L = E.len;
      if (L < 1.7 || this.hidden(a, b, E.nx, E.nz)) {
        E.rect(m.W, 0, lo - 6, L, y1, 0, shade(col, 0.95));
        if (L > 1) E.slab(m.F, -0.1, y1 - 0.28, L + 0.1, y1 + 0.04, 0, 0.3, trim, 1);
        continue;
      }
      const outX = (s, o) => {
        const p = E.at(s, 0, o);
        return this.hf(p[0], p[2]);
      };
      const mid = E.at(L / 2, 0, 3.4),
        street = w.sdf(w.road, mid[0], mid[2]) > -3.2 || w.sdf(w.plaza, mid[0], mid[2]) > 0 || B.zone < 2,
        parts = B.style === 'classic' && L > 21 ? Math.round(L / 14) : 1;
      for (let q = 0; q < parts; q++) {
        // long rows are really several narrow buildings side by side
        const s0 = (L * q) / parts,
          s1 = (L * (q + 1)) / parts,
          c = q ? shade(B.pal[Math.floor(r() * B.pal.length)], B.tone) : col,
          sh = q ? SHUTTERS[Math.floor(r() * SHUTTERS.length)] : B.sh;
        let g = 1e9,
          gm = -1e9;
        for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
          const h = outX(s0 + (s1 - s0) * t, 0.8);
          g = Math.min(g, h);
          gm = Math.max(gm, h);
        }
        g = Math.max(g, lo - 1.2);
        E.rect(m.W, s0, lo - 6, s1, g + 0.02, 0, shade(c, 0.72));
        const o = { E, s0, s1, g, slope: gm - g, top: y1, col: c, trim: shade(c, 1.12), sh, r, B, street, m };
        if (y1 - g < 3) {
          E.rect(m.W, s0, g, s1, y1, 0, c);
          continue;
        }
        if (B.style === 'modern') this.modern(o);
        else this.classic(o);
      }
    }
    this.roof(B, m, true);
    if (B.kind === 3) this.casino(B, m);
  }

  window(E, m, c, y0, y1, w, D, col, r, frame) {
    // the hole, the glass at the back of it, and its frame
    const a0 = c - w / 2,
      a1 = c + w / 2,
      dk = shade(col, 0.8),
      { at, rect } = E;
    m.F.quad(at(a0, y0, 0), at(a0, y0, -D), at(a0, y1, -D), at(a0, y1, 0), dk);
    m.F.quad(at(a1, y0, -D), at(a1, y0, 0), at(a1, y1, 0), at(a1, y1, -D), dk);
    m.F.quad(at(a0, y0, 0), at(a1, y0, 0), at(a1, y0, -D), at(a0, y0, -D), shade(col, 1.05));
    m.F.quad(at(a0, y1, -D), at(a1, y1, -D), at(a1, y1, 0), at(a0, y1, 0), shade(col, 0.66));
    const q = r(),
      g = q < 0.14 ? [150, 140, 122] : q < 0.26 ? [94, 88, 80] : [20 + q * 18, 27 + q * 20, 36 + q * 22];
    rect(m.L, a0, y0, a1, y1, -D + 0.02, g);
    const f = 0.055,
      o = -D + 0.06;
    for (const [u0, v0, u1, v1] of [
      [a0, y0, a0 + f, y1],
      [a1 - f, y0, a1, y1],
      [a0, y1 - f, a1, y1],
      [a0, y0, a1, y0 + f],
      [c - f / 2, y0, c + f / 2, y1],
    ])
      rect(m.Q, u0, v0, u1, v1, o, frame);
    if (y1 - y0 > 1.9 && w < 1.8) rect(m.Q, a0, y0 + (y1 - y0) * 0.68, a1, y0 + (y1 - y0) * 0.68 + 0.05, o, frame);
    this.windows++;
  }

  balcony(E, m, s0, s1, y, depth, col, rail, solid, consoles) {
    const { at, rect, slab } = E;
    slab(m.F, s0, y - 0.16, s1, y, 0, depth, col);
    if (solid) {
      slab(m.F, s0, y, s1, y + 0.95, depth - 0.1, depth, col);
      for (const s of [s0, s1]) m.F.quad(at(s, y, 0), at(s, y, depth), at(s, y + 0.95, depth), at(s, y + 0.95, 0), shade(col, 0.95));
    } else {
      const u = (s1 - s0) / 1.25;
      rect(m.A, s0, y, s1, y + 1, depth - 0.04, rail, [
        [0, 1],
        [u, 1],
        [u, 0],
        [0, 0],
      ]);
      for (const s of [s0 + 0.02, s1 - 0.02])
        m.A.quad(at(s, y, 0), at(s, y, depth - 0.04), at(s, y + 1, depth - 0.04), at(s, y + 1, 0), rail, [
          [0, 1],
          [depth / 1.25, 1],
          [depth / 1.25, 0],
          [0, 0],
        ]);
    }
    if (consoles)
      for (let s = s0 + 0.2; s < s1; s += Math.max(0.6, (s1 - s0 - 0.56) / Math.max(1, Math.round((s1 - s0) / 1.4)))) {
        m.F.quad(
          at(s, y - 0.16, depth * 0.85),
          at(s + 0.16, y - 0.16, depth * 0.85),
          at(s + 0.16, y - 0.62, 0.03),
          at(s, y - 0.62, 0.03),
          shade(col, 0.86),
        );
        m.F.quad(at(s, y - 0.62, 0.02), at(s, y - 0.62, 0.03), at(s, y - 0.16, depth * 0.85), at(s, y - 0.16, 0.02), shade(col, 0.8));
      }
  }

  // one of the big shops has its own front here, so leave the wall plain
  front(p, bay) {
    return (this.world.fronts || []).some(
      (f) => Math.abs((p[0] - f.x) * f.tx + (p[2] - f.z) * f.tz) < f.w / 2 + bay * 0.4 && Math.abs((p[0] - f.x) * f.tz - (p[2] - f.z) * f.tx) < 3,
    );
  }

  shop(E, m, s0, s1, y, h, o) {
    // glass, frame, sign and maybe an awning
    const { r, B, col } = o,
      { at, rect, slab } = E,
      a0 = s0 + 0.28,
      a1 = s1 - 0.28,
      y0 = y + 0.28,
      y1 = y + h - 0.95,
      D = 0.3,
      fr = [
        [38, 40, 44],
        [66, 48, 34],
        [206, 200, 188],
        [30, 52, 46],
      ][Math.floor(r() * 4)],
      dk = shade(col, 0.7);
    rect(m.W, s0, y, a0, y + h, 0, o.stone);
    rect(m.W, a1, y, s1, y + h, 0, o.stone);
    rect(m.W, a0, y, a1, y0, 0, shade(o.stone, 0.7));
    rect(m.W, a0, y1, a1, y + h, 0, o.stone);
    m.F.quad(at(a0, y0, 0), at(a0, y0, -D), at(a0, y1, -D), at(a0, y1, 0), dk);
    m.F.quad(at(a1, y0, -D), at(a1, y0, 0), at(a1, y1, 0), at(a1, y1, -D), dk);
    m.F.quad(at(a0, y1, -D), at(a1, y1, -D), at(a1, y1, 0), at(a0, y1, 0), shade(dk, 0.7));
    rect(m.L, a0, y0, a1, y1, -D + 0.02, [22, 28, 34]);
    const n = Math.max(2, Math.round((a1 - a0) / 1.25));
    for (let i = 0; i <= n; i++) {
      const s = a0 + ((a1 - a0 - 0.07) * i) / n;
      rect(m.Q, s, y0, s + 0.07, y1, -D + 0.07, fr);
    }
    rect(m.Q, a0, y0, a1, y0 + 0.32, -D + 0.075, fr);
    rect(m.Q, a0, y1 - 0.5, a1, y1 - 0.44, -D + 0.075, fr);
    const i = Math.floor(r() * NAMES.length),
      u = (i % 2) / 2,
      v = Math.floor(i / 2) / 16;
    slab(m.F, a0 - 0.1, y1 + 0.06, a1 + 0.1, y1 + 0.62, 0, 0.1, fr);
    const sw = Math.min(a1 - a0, 4.4),
      c = (a0 + a1) / 2;
    rect(
      m.S,
      c - sw / 2,
      y1 + 0.09,
      c + sw / 2,
      y1 + 0.59,
      0.112,
      [255, 255, 255],
      [
        [u + 0.004, v + 0.06],
        [u + 0.496, v + 0.06],
        [u + 0.496, v + 0.004],
        [u + 0.004, v + 0.004],
      ],
    );
    if (r() < 0.42) {
      const cl = CLOTH[Math.floor(r() * CLOTH.length)],
        h0 = y1 + 0.02,
        d = 1.35;
      m.C.quad(at(a0, h0 - 0.62, d), at(a1, h0 - 0.62, d), at(a1, h0, 0.12), at(a0, h0, 0.12), cl);
      rect(m.C, a0, h0 - 0.84, a1, h0 - 0.62, d, shade(cl, 0.85));
    }
  }

  classic(o) {
    const { E, s0, s1, g, top, col, trim, sh, r, B, m } = o,
      { at, rect, slab } = E,
      W = s1 - s0,
      belle = B.style === 'belle',
      H = top - g,
      gh = H > 8 ? (belle ? 4.8 : 4.1) : Math.min(3.3, H),
      nf = Math.max(0, Math.round((H - gh) / (belle ? 3.9 : 3.35))),
      fh = nf ? (H - gh) / nf : 0,
      bay0 = belle ? 3.3 : 2.75 + r() * 0.5,
      n = Math.max(1, Math.round((W - 0.7) / bay0)),
      bay = (W - 0.5) / n,
      off = 0.25,
      stone = (o.stone = shade(r() < 0.6 ? [206, 196, 176] : col, belle ? 1.02 : 0.94)),
      iron = belle ? [214, 206, 190] : r() < 0.8 ? [44, 46, 48] : [206, 204, 198];
    const shops = o.street && H > 8 && r() < (B.zone === 0 ? 0.35 : 0.62) && o.slope < 1.6,
      arched = !shops && H > 8 && r() < 0.35,
      door = Math.floor(r() * n),
      hasSh = !belle && r() < 0.86,
      tallWin = r() < 0.7;
    rect(m.W, s0, g, s0 + off, top, 0, col);
    rect(m.W, s1 - off, g, s1, top, 0, col);
    // street level
    for (let i = 0; i < n; i++) {
      const a = s0 + off + i * bay,
        b = a + bay,
        c = (a + b) / 2,
        pt = at(c, 0, 0.8),
        gy = Math.max(g, this.hf(pt[0], pt[2]) - 0.05),
        h = g + gh - gy;
      if (gy > g + 0.05) rect(m.W, a, g, b, gy, 0, stone);
      if (h < 2.6 || this.front(pt, bay)) {
        rect(m.W, a, gy, b, g + gh, 0, stone);
        continue;
      }
      if (i === door || (!shops && r() < 0.12)) {
        const w = 1.35,
          y1 = gy + Math.min(2.7, h - 0.4),
          a0 = c - w / 2,
          a1 = c + w / 2,
          wood = [
            [86, 54, 34],
            [44, 62, 56],
            [62, 30, 26],
            [54, 58, 66],
          ][Math.floor(r() * 4)];
        rect(m.W, a, gy, a0, g + gh, 0, stone);
        rect(m.W, a1, gy, b, g + gh, 0, stone);
        rect(m.W, a0, y1, a1, g + gh, 0, stone);
        slab(m.F, a0 - 0.18, y1, a1 + 0.18, y1 + 0.24, 0, 0.16, trim);
        rect(m.F, a0, gy, a1, y1, -0.18, wood);
        for (const q of [-1, 1])
          for (const [v0, v1] of [
            [0.25, 1.0],
            [1.15, 2.2],
          ])
            rect(m.Q, c + q * w * 0.25 - 0.24, gy + v0, c + q * w * 0.25 + 0.24, gy + v1, -0.165, shade(wood, 1.35));
        m.F.quad(at(a0, gy, 0), at(a0, gy, -0.18), at(a0, y1, -0.18), at(a0, y1, 0), shade(stone, 0.75));
        m.F.quad(at(a1, gy, -0.18), at(a1, gy, 0), at(a1, y1, 0), at(a1, y1, -0.18), shade(stone, 0.75));
        continue;
      }
      if (shops) {
        this.shop(E, m, a, b, gy, h, o);
        continue;
      }
      if (arched) {
        const w = Math.min(1.7, bay - 0.8),
          R = w / 2,
          ys = gy + Math.min(2.2, h - R - 0.4),
          a0 = c - R,
          a1 = c + R,
          K = 8;
        rect(m.W, a, gy, a0, g + gh, 0, stone);
        rect(m.W, a1, gy, b, g + gh, 0, stone);
        rect(m.W, a0, gy, a1, gy + 0.45, 0, stone);
        rect(m.L, a0, gy + 0.45, a1, ys, -0.16, [24, 30, 38]);
        for (let k = 0; k < K; k++) {
          const t0 = Math.PI - (k / K) * Math.PI,
            t1 = Math.PI - ((k + 1) / K) * Math.PI,
            x0 = c + Math.cos(t0) * R,
            x1 = c + Math.cos(t1) * R,
            v0 = ys + Math.sin(t0) * R,
            v1 = ys + Math.sin(t1) * R;
          m.W.quad(at(x0, v0, 0), at(x1, v1, 0), at(x1, g + gh, 0), at(x0, g + gh, 0), stone, [
            [x0 / 3, v0 / 3],
            [x1 / 3, v1 / 3],
            [x1 / 3, (g + gh) / 3],
            [x0 / 3, (g + gh) / 3],
          ]);
          m.L.quad(at(x0, ys, -0.16), at(x1, ys, -0.16), at(x1, v1, -0.16), at(x0, v0, -0.16), [24, 30, 38]);
          const e0 = [c + Math.cos(t0) * (R + 0.2), ys + Math.sin(t0) * (R + 0.2)],
            e1 = [c + Math.cos(t1) * (R + 0.2), ys + Math.sin(t1) * (R + 0.2)];
          m.Q.quad(at(x0, v0, 0.03), at(x1, v1, 0.03), at(e1[0], e1[1], 0.03), at(e0[0], e0[1], 0.03), trim);
          m.F.quad(at(x0, v0, -0.16), at(x1, v1, -0.16), at(x1, v1, 0), at(x0, v0, 0), shade(stone, 0.7));
        }
        for (const x of [a0, a1])
          m.F.quad(
            at(x, gy + 0.45, x === a0 ? 0 : -0.16),
            at(x, gy + 0.45, x === a0 ? -0.16 : 0),
            at(x, ys, x === a0 ? -0.16 : 0),
            at(x, ys, x === a0 ? 0 : -0.16),
            shade(stone, 0.75),
          );
        rect(m.Q, c - 0.03, gy + 0.45, c + 0.03, ys + R - 0.05, -0.13, [222, 218, 206]);
        rect(m.Q, a0, ys - 0.03, a1, ys + 0.03, -0.13, [222, 218, 206]);
        this.windows++;
        continue;
      }
      const w = 1.1,
        y0 = gy + 0.95,
        y1 = Math.min(gy + 2.7, g + gh - 0.4);
      rect(m.W, a, gy, c - w / 2, g + gh, 0, stone);
      rect(m.W, c + w / 2, gy, b, g + gh, 0, stone);
      rect(m.W, c - w / 2, gy, c + w / 2, y0, 0, stone);
      rect(m.W, c - w / 2, y1, c + w / 2, g + gh, 0, stone);
      this.window(E, m, c, y0, y1, w, 0.2, stone, r, [226, 222, 212]);
      rect(
        m.A,
        c - w / 2,
        y0,
        c + w / 2,
        y1,
        -0.03,
        [52, 54, 56],
        [
          [0, 1],
          [0.9, 1],
          [0.9, 0],
          [0, 0],
        ],
      );
    }
    if (H > 8 && !shops)
      for (let y = g + 0.5; y < g + gh - 0.3; y += 0.46)
        for (let i = 0; i <= n; i++) {
          const k = Math.max(0.2, (bay - 1.8) / 2),
            s = i === 0 ? s0 : s0 + off + i * bay - k,
            e = i === n ? s1 : s0 + off + i * bay + k;
          rect(m.Q, s, y, e, y + 0.035, 0.006, shade(stone, 0.62));
        } // cut stone
    if (nf) slab(m.F, s0 - 0.04, g + gh - 0.16, s1 + 0.04, g + gh + 0.1, 0, 0.2, trim, 1);
    // upstairs
    const cont = new Set();
    if (nf > 1 && r() < 0.55) cont.add(0);
    if (nf > 3 && r() < 0.6) cont.add(nf - 1);
    const cols = r() < 0.5 ? (i) => (n % 2 ? i % 2 === 0 : i % 2 === 1) : (i) => i === 0 || i === n - 1 || n < 3,
      bal = 0.72 + r() * 0.25,
      each = r() < 0.8;
    for (let f = 0; f < nf; f++) {
      const y = g + gh + f * fh,
        t = y + fh,
        long = cont.has(f);
      if (long) this.balcony(E, m, s0 + 0.15, s1 - 0.15, y + 0.06, bal, trim, iron, belle && f === 0, true);
      for (let i = 0; i < n; i++) {
        const a = s0 + off + i * bay,
          b = a + bay,
          c = (a + b) / 2,
          own = !long && each && cols(i),
          w = belle ? 1.35 : 1.12,
          y0 = long || own || tallWin ? y + 0.1 : y + 0.85,
          y1 = Math.min(t - 0.42, y + (belle ? 2.9 : 2.5));
        rect(m.W, a, y, c - w / 2, t, 0, col);
        rect(m.W, c + w / 2, y, b, t, 0, col);
        if (y0 > y + 0.01) rect(m.W, c - w / 2, y, c + w / 2, y0, 0, col);
        rect(m.W, c - w / 2, y1, c + w / 2, t, 0, col);
        this.window(E, m, c, y0, y1, w, 0.18, col, r, [230, 227, 218]);
        if (own) this.balcony(E, m, c - w / 2 - 0.55, c + w / 2 + 0.55, y + 0.06, bal, trim, iron, false, true);
        else if (!long && y0 < y + 0.5)
          rect(m.A, c - w / 2, y0, c + w / 2, y0 + 1, 0.04, iron, [
            [0, 1],
            [0.9, 1],
            [0.9, 0],
            [0, 0],
          ]);
        const cw = belle ? 0.22 : 0.14;
        slab(m.F, c - w / 2 - cw, y1, c + w / 2 + cw, y1 + (belle ? 0.26 : 0.16), 0, belle ? 0.2 : 0.09, trim);
        if (belle || !hasSh) {
          rect(m.Q, c - w / 2 - cw, y0, c - w / 2, y1, 0.025, trim);
          rect(m.Q, c + w / 2, y0, c + w / 2 + cw, y1, 0.025, trim);
        }
        if (hasSh) {
          const open = r(),
            sw = w / 2;
          if (open < 0.8)
            for (const [x0, x1] of [
              [c - w / 2 - sw - 0.02, c - w / 2 - 0.02],
              [c + w / 2 + 0.02, c + w / 2 + sw + 0.02],
            ]) {
              slab(m.F, x0, y0, x1, y1, 0.01, 0.06, sh, 1);
              for (let k = 0; k < 3; k++) {
                const h = (y1 - y0) / 3;
                rect(m.Q, x0 + 0.05, y0 + k * h + 0.06, x1 - 0.05, y0 + (k + 1) * h - 0.05, 0.066, shade(sh, 0.74));
              }
            }
          else if (open < 0.93) {
            slab(m.F, c - w / 2, y0, c + w / 2, y1, -0.1, -0.04, sh, 1);
            rect(m.Q, c - 0.015, y0, c + 0.015, y1, -0.03, shade(sh, 0.5));
            for (let k = 0; k < 8; k++)
              rect(m.Q, c - w / 2 + 0.06, y0 + 0.12 + (k * (y1 - y0)) / 8, c + w / 2 - 0.06, y0 + 0.16 + (k * (y1 - y0)) / 8, -0.03, shade(sh, 0.62));
          }
        }
        if ((own || long) && r() < 0.13) {
          const cl = B.cloth,
            h0 = y1 + 0.12;
          m.C.quad(at(c - 1.05, h0 - 0.5, bal + 0.2), at(c + 1.05, h0 - 0.5, bal + 0.2), at(c + 1.05, h0, 0.05), at(c - 1.05, h0, 0.05), cl);
        }
        if ((own || long) && r() < 0.25) {
          m.F.box(...at(c - 0.35, y + 0.26, bal - 0.22), 0.7, 0.3, 0.22, [150, 84, 58], Math.atan2(E.nx, E.nz));
          m.F.box(...at(c - 0.35, y + 0.6, bal - 0.2), 0.75, 0.42, 0.34, r() < 0.3 ? [178, 62, 84] : [70, 98, 52], Math.atan2(E.nx, E.nz));
        }
      }
      if (f && !long && (belle || f === nf - 1)) slab(m.F, s0, y - 0.05, s1, y + 0.08, 0, 0.09, trim, 1);
    }
    if (belle)
      for (let i = 0; i <= n; i++) {
        const c = s0 + off + i * bay;
        slab(m.F, Math.max(s0, c - 0.24), g + gh + 0.1, Math.min(s1, c + 0.24), top - 0.7, 0, 0.12, trim);
        slab(m.F, Math.max(s0, c - 0.34), top - 1.0, Math.min(s1, c + 0.34), top - 0.68, 0, 0.2, trim);
      }
    slab(m.F, s0 - 0.15, top - 0.62, s1 + 0.15, top - 0.34, 0, 0.26, trim, 1);
    slab(m.F, s0 - 0.3, top - 0.34, s1 + 0.3, top + 0.04, 0, 0.55, trim, 1);
    for (let s = s0 + 0.2; s < s1; s += belle ? 0.55 : 0.8) slab(m.F, s, top - 0.56, s + 0.2, top - 0.35, 0.2, 0.46, shade(trim, 0.94), 1);
  }

  modern(o) {
    const { E, s0, s1, g, top, col, r, B, m } = o,
      { at, rect, slab } = E,
      W = s1 - s0,
      H = top - g,
      gh = H > 9 ? 4.3 : 3.2,
      nf = Math.max(1, Math.round((H - gh) / 3.0)),
      fh = (H - gh) / nf,
      kind = B.look ?? (B.look = Math.floor(r() * 4)),
      white = shade(kind === 2 ? col : [224, 220, 212], 0.94),
      n = Math.max(1, Math.round((W - 0.6) / 3.7)),
      bay = (W - 0.6) / n,
      D = 1.55,
      iron = [206, 206, 204],
      rail = B.rail ?? (B.rail = r()),
      main = W > 7;
    o.stone = shade([190, 180, 164], 1);
    rect(m.W, s0, g, s0 + 0.3, top, 0, col);
    rect(m.W, s1 - 0.3, g, s1, top, 0, col);
    const shops = o.street && r() < 0.8 && o.slope < 1.8;
    for (let i = 0; i < n; i++) {
      const a = s0 + 0.3 + i * bay,
        b = a + bay,
        p = at((a + b) / 2, 0, 0.8),
        gy = Math.max(g, this.hf(p[0], p[2]) - 0.05),
        h = g + gh - gy;
      if (gy > g + 0.05) rect(m.W, a, g, b, gy, 0, o.stone);
      if (h < 2.7 || !main || this.front(p, bay)) {
        rect(m.W, a, gy, b, g + gh, 0, o.stone);
        continue;
      }
      if (shops) this.shop(E, m, a, b, gy, h, o);
      else {
        const c = (a + b) / 2;
        rect(m.W, a, gy, c - 1.2, g + gh, 0, o.stone);
        rect(m.W, c + 1.2, gy, b, g + gh, 0, o.stone);
        rect(m.W, c - 1.2, g + gh - 0.9, c + 1.2, g + gh, 0, o.stone);
        rect(m.W, c - 1.2, gy, c + 1.2, gy + 0.6, 0, o.stone);
        this.window(E, m, c, gy + 0.6, g + gh - 0.9, 2.4, 0.3, o.stone, r, [70, 72, 76]);
      }
    }
    slab(m.F, s0, g + gh - 0.3, s1, g + gh, 0, main ? 0.5 : 0.08, white, 1);
    for (let f = 0; f < nf; f++) {
      const y = g + gh + f * fh,
        t = y + fh;
      if (!main) {
        const c = (s0 + s1) / 2,
          w = Math.min(1.3, W - 1);
        if (w < 0.8) {
          rect(m.W, s0 + 0.3, y, s1 - 0.3, t, 0, col);
          continue;
        }
        rect(m.W, s0 + 0.3, y, c - w / 2, t, 0, col);
        rect(m.W, c + w / 2, y, s1 - 0.3, t, 0, col);
        rect(m.W, c - w / 2, y, c + w / 2, y + 0.9, 0, col);
        rect(m.W, c - w / 2, t - 0.5, c + w / 2, t, 0, col);
        this.window(E, m, c, y + 0.9, t - 0.5, w, 0.15, col, r, [214, 214, 212]);
        continue;
      }
      const solid = rail < 0.35,
        depth = kind === 1 && f % 2 ? D * 0.75 : D;
      slab(m.F, s0, y - 0.1, s1, y + 0.08, 0, depth, white);
      if (solid) slab(m.F, s0, y + 0.08, s1, y + 0.72, depth - 0.12, depth, kind === 3 ? shade(col, 1.02) : white);
      if (!solid && rail < 0.62) {
        rect(m.F, s0 + 0.05, y + 0.12, s1 - 0.05, y + 1.05, depth - 0.05, [150, 172, 174]);
        slab(m.F, s0, y + 1.05, s1, y + 1.11, depth - 0.09, depth - 0.02, iron, 1);
      } else
        rect(m.A, s0, y + (solid ? 0.72 : 0.08), s1, y + 1.1, depth - 0.06, iron, [
          [0, solid ? 0.36 : 1],
          [(s1 - s0) / 1.25, solid ? 0.36 : 1],
          [(s1 - s0) / 1.25, 0],
          [0, 0],
        ]);
      for (const s of [s0 + 0.03, s1 - 0.03])
        m.F.quad(at(s, y + 0.08, 0), at(s, y + 0.08, depth), at(s, y + (solid ? 0.72 : 0.12), depth), at(s, y + (solid ? 0.72 : 0.12), 0), white);
      for (let i = 0; i < n; i++) {
        const a = s0 + 0.3 + i * bay,
          b = a + bay,
          c = (a + b) / 2,
          w = bay - (i % 2 ? 0.9 : 0.5),
          y1 = t - 0.42;
        rect(m.W, a, y, c - w / 2, t, 0, col);
        rect(m.W, c + w / 2, y, b, t, 0, col);
        rect(m.W, c - w / 2, y1, c + w / 2, t, 0, shade(col, 0.8));
        this.window(E, m, c, y + 0.1, y1, w, 0.12, col, r, [198, 200, 202]);
        rect(m.Q, c - w / 4 - 0.03, y + 0.1, c - w / 4 + 0.03, y1, -0.05, [198, 200, 202]);
        rect(m.Q, c + w / 4 - 0.03, y + 0.1, c + w / 4 + 0.03, y1, -0.05, [198, 200, 202]);
        if (i && i % 2 === 0)
          (m.F.quad(
            at(a - 0.05, y + 0.08, 0),
            at(a - 0.05, y + 0.08, depth - 0.1),
            at(a - 0.05, t - 0.1, depth - 0.1),
            at(a - 0.05, t - 0.1, 0),
            shade(white, 0.92),
          ),
            m.F.quad(
              at(a + 0.05, y + 0.08, depth - 0.1),
              at(a + 0.05, y + 0.08, 0),
              at(a + 0.05, t - 0.1, 0),
              at(a + 0.05, t - 0.1, depth - 0.1),
              shade(white, 0.92),
            ));
        const q = r();
        if (q < 0.24) {
          const cl = B.cloth,
            out = 0.5 + r() * 0.6;
          m.C.quad(
            at(a + 0.1, t - 0.2 - out * 0.55, depth + 0.15),
            at(b - 0.1, t - 0.2 - out * 0.55, depth + 0.15),
            at(b - 0.1, t - 0.14, depth - 0.75),
            at(a + 0.1, t - 0.14, depth - 0.75),
            cl,
          );
          rect(m.C, a + 0.1, t - 0.4 - out * 0.55, b - 0.1, t - 0.2 - out * 0.55, depth + 0.15, shade(cl, 0.86));
        } else if (q < 0.4) {
          m.F.box(...at(c, y + 0.35, depth - 0.42), 0.5, 0.5, 0.5, [120, 92, 70], Math.atan2(E.nx, E.nz));
          m.F.box(...at(c, y + 0.9, depth - 0.42), 0.75, 0.8, 0.65, [66, 92, 50], Math.atan2(E.nx, E.nz) + 0.4);
        } else if (q < 0.55) {
          m.F.box(...at(c - 0.6, y + 0.8, depth - 0.7), 0.85, 0.05, 0.6, [214, 208, 196], Math.atan2(E.nx, E.nz));
          for (const u of [-1.25, 0.05]) m.F.box(...at(c + u, y + 0.45, depth - 0.7), 0.42, 0.74, 0.42, [170, 160, 142], Math.atan2(E.nx, E.nz));
        }
      }
    }
    slab(m.F, s0 - 0.1, top - 0.12, s1 + 0.1, top + 0.12, 0, main ? D * 0.8 : 0.15, white, 1);
  }

  // twin towers, copper domes, a clock and a glass canopy on the front that faces the square
  casino(B, m) {
    const { P, y1 } = B,
      sx = 294,
      sz = -476;
    let best = null;
    for (let i = 0; i < P.length; i++) {
      const a = P[i],
        b = P[(i + 1) % P.length],
        E = this.edge(a, b),
        d = Math.hypot((a[0] + b[0]) / 2 - sx, (a[1] + b[1]) / 2 - sz),
        f = ((sx - a[0]) * E.nx + (sz - a[1]) * E.nz) / (d || 1);
      if (E.len < 6 || f < 0.3) continue;
      const s = d - E.len * 0.8;
      if (!best || s < best.s) best = { s, E };
    }
    if (!best) return;
    const { E } = best,
      c = E.len / 2,
      cream = [232, 218, 188],
      cu = [98, 146, 128],
      gold = [204, 164, 84],
      tw = Math.min(5.4, E.len * 0.22),
      ang = Math.atan2(E.nx, E.nz);
    const half = Math.min(E.len / 2 - tw / 2, 11);
    for (const s of [c - half, c + half]) {
      const p = E.at(s, 0, -tw / 2 + 0.6),
        y = y1;
      m.F.box(p[0], y + 2.6, p[2], tw, 5.6, tw, cream, ang);
      m.F.box(p[0], y + 5.5, p[2], tw + 0.7, 0.4, tw + 0.7, shade(cream, 1.05), ang);
      for (const [u, v] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ])
        m.F.box(
          p[0] + (u * Math.cos(ang) + v * Math.sin(ang)) * tw * 0.4,
          y + 7.0,
          p[2] + (-u * Math.sin(ang) + v * Math.cos(ang)) * tw * 0.4,
          0.5,
          2.7,
          0.5,
          cream,
          ang,
        );
      m.F.box(p[0], y + 8.5, p[2], tw + 0.4, 0.4, tw + 0.4, shade(cream, 1.05), ang);
      let pr = null;
      for (let k = 0; k <= 7; k++) {
        const t = k / 7,
          rr = tw * 0.52 * Math.cos(t * 1.5) + 0.05,
          h = y + 8.7 + Math.sin(t * 1.5) * tw * 0.72;
        if (pr) m.F.tube([p[0], pr[0], p[2]], [p[0], h, p[2]], pr[1], cu, 16, rr);
        pr = [h, rr];
      }
      m.F.tube([p[0], pr[0], p[2]], [p[0], pr[0] + 2.4, p[2]], 0.12, gold, 8, 0.02);
      const q = E.at(s, 0, 0.62);
      m.L.quad(E.at(s - 0.9, y + 1.0, 0.63), E.at(s + 0.9, y + 1.0, 0.63), E.at(s + 0.9, y + 4.2, 0.63), E.at(s - 0.9, y + 4.2, 0.63), [24, 30, 38]);
    }
    const q = E.at(c, y1 + 1.6, 0.15);
    E.slab(m.F, c - 3.4, y1, c + 3.4, y1 + 3.2, -0.6, 0.1, cream);
    E.slab(m.F, c - 3.8, y1 + 3.2, c + 3.8, y1 + 3.6, -0.7, 0.3, shade(cream, 1.05));
    for (let k = 0; k < 28; k++) {
      const a0 = (k / 28) * 6.2832,
        a1 = ((k + 1) / 28) * 6.2832,
        R = 1.15,
        pt = (a, rr, o) => E.at(c + Math.cos(a) * rr, y1 + 1.6 + Math.sin(a) * rr, o);
      m.Q.tri(pt(0, 0, 0.13), pt(a0, R, 0.13), pt(a1, R, 0.13), [240, 236, 222]);
      m.Q.quad(pt(a0, R, 0.15), pt(a1, R, 0.15), pt(a1, R + 0.2, 0.15), pt(a0, R + 0.2, 0.15), gold);
    }
    m.Q.quad(
      E.at(c - 0.05, y1 + 1.6, 0.16),
      E.at(c + 0.05, y1 + 1.6, 0.16),
      E.at(c + 0.05, y1 + 2.5, 0.16),
      E.at(c - 0.05, y1 + 2.5, 0.16),
      [30, 30, 30],
    );
    m.Q.quad(E.at(c, y1 + 1.55, 0.16), E.at(c + 0.65, y1 + 1.55, 0.16), E.at(c + 0.65, y1 + 1.65, 0.16), E.at(c, y1 + 1.65, 0.16), [30, 30, 30]);
    const g = this.hf(...((o) => [o[0], o[2]])(E.at(c, 0, 2)));
    E.slab(m.F, c - 5, g + 4.4, c + 5, g + 4.65, 0, 4.2, [60, 70, 66]);
    for (const s of [c - 4.7, c + 4.7]) {
      const o = E.at(s, 0, 4);
      m.F.tube([o[0], g, o[2]], [o[0], g + 4.4, o[2]], 0.09, gold, 8);
    }
    void q;
  }

  // build blocks near the player, a little every frame
  update(p, budget = 5) {
    this.tick = (this.tick || 0) + 1;
    if (this.tick % 12 === 1) {
      this.queue = [];
      for (const g of this.blocks.values()) {
        const d = Math.hypot(Math.max(0, Math.abs(g.x - p.x) - BLOCK / 2), Math.max(0, Math.abs(g.z - p.z) - BLOCK / 2));
        g.d = d;
        if (g.near && d > FAR) {
          g.near.destroy();
          g.near = null;
          g.far.enabled = true;
        } else if (!g.near && d < NEAR && g !== (this.job && this.job.g)) this.queue.push(g);
      }
      this.queue.sort((a, b) => a.d - b.d);
    }
    const t0 = performance.now();
    while (performance.now() - t0 < budget) {
      if (!this.job) {
        const g = this.queue.shift();
        if (!g) return false;
        if (g.near) continue;
        this.job = { g, m: this.sink(), i: 0 };
      }
      const j = this.job;
      if (j.i < j.g.list.length) this.detail(j.g.list[j.i++], j.m);
      else {
        // hand it to the graphics card one material at a time, then swap it in
        j.keys = j.keys || Object.keys(j.m);
        j.root = j.root || new pc.Entity('near');
        const k = j.keys.shift();
        if (k) this.pour(j.m, k, 'near', j.root);
        else {
          this.root.addChild(j.root);
          j.g.near = j.root;
          j.g.far.enabled = false;
          this.job = null;
          return true;
        }
      }
    }
    return true;
  }
}
