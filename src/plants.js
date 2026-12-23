import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, blocks, canvasTex, lin, makeMaterial, mulberry32 } from './kit.js';
import { matte } from './materials.js';

// Everything that grows, plus the flags. Leaves are little cards with clumps of leaves or needles painted on them
export class Plants {
  constructor(app, world, reflect) {
    this.app = app;
    this.world = world;
    this.reflect = reflect;
    this.flags = [];
    this.seats = [];
    this.count = 0;
    const leaf = canvasTex(
      app,
      1024,
      512,
      (g, w, h) => {
        const r = mulberry32(9);
        g.clearRect(0, 0, w, h);
        for (let i = 0; i < 520; i++) {
          const a = r() * 6.283,
            d = Math.pow(r(), 0.6) * 215,
            x = 256 + Math.cos(a) * d,
            y = 256 + Math.sin(a) * d,
            l = 13 + r() * 17,
            t = 0.55 + r() * 0.6;
          g.save();
          g.translate(x, y);
          g.rotate(r() * 6.283);
          g.fillStyle = 'rgb(' + [84 * t, 104 * t, 52 * t].map(Math.round) + ')';
          g.beginPath();
          g.ellipse(0, 0, l, l * 0.42, 0, 0, 7);
          g.fill();
          g.restore();
        }
        g.strokeStyle = 'rgb(96,104,52)';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(768, 508);
        g.lineTo(768, 6);
        g.stroke();
        for (let y = 12; y < 480; y += 9) {
          const L = 215 * Math.sin(Math.PI * Math.min(1, 0.12 + (y / 480) * 0.86));
          for (const s of [-1, 1]) {
            const t = 0.6 + r() * 0.55;
            g.strokeStyle = 'rgb(' + [88 * t, 116 * t, 52 * t].map(Math.round) + ')';
            g.lineWidth = 9;
            g.beginPath();
            g.moveTo(768, y + 22);
            g.quadraticCurveTo(768 + s * L * 0.6, y + 14, 768 + s * L, y - 16 + r() * 34);
            g.stroke();
          }
        }
      },
      false,
    );

    const needles = canvasTex(
      app,
      512,
      512,
      (g, w, h) => {
        const r = mulberry32(3);
        g.clearRect(0, 0, w, h);
        for (let i = 0; i < 1500; i++) {
          const a = r() * 6.283,
            d = Math.pow(r(), 0.65) * 205,
            x = 256 + Math.cos(a) * d,
            y = 256 + Math.sin(a) * d * 0.8,
            t = 0.5 + r() * 0.75,
            b = r() * 6.283;
          g.strokeStyle = 'rgb(' + [62 * t, 88 * t, 46 * t].map(Math.round) + ')';
          g.lineWidth = 3.2;
          for (let k = 0; k < 4; k++) {
            const c = b + (k - 1.5) * 0.4,
              l = 14 + r() * 16;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + Math.cos(c) * l, y + Math.sin(c) * l);
            g.stroke();
          }
        }
      },
      false,
    );
    this.leaf = leaf;
    this.needles = needles;
    const TB = (this.TB = new MB()),
      r = mulberry32(77);
    let TL = (this.TL = new MB());
    this.TN = new MB();
    this.r = r;
    const card = (c, n, s, col, cx, cy, cz) => {
      const u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [n[2], 0, -n[0]],
        l = Math.hypot(...u);
      u[0] /= l;
      u[2] /= l;
      const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]],
        a = r() * 6.28,
        ca = Math.cos(a) * s,
        sa = Math.sin(a) * s,
        p = [],
        b = TL.count;
      for (const [x, y, uu, vv] of [
        [-1, -1, 0, 1],
        [1, -1, 0.5, 1],
        [1, 1, 0.5, 0],
        [-1, 1, 0, 0],
      ]) {
        const X = x * ca - y * sa,
          Y = x * sa + y * ca,
          q = [c[0] + u[0] * X + v[0] * Y, c[1] + u[1] * X + v[1] * Y, c[2] + u[2] * X + v[2] * Y],
          m = [q[0] - cx, q[1] - cy + 0.4, q[2] - cz],
          ml = Math.hypot(...m) || 1;
        TL._v(q[0], q[1], q[2], m[0] / ml, m[1] / ml, m[2] / ml, col, uu, vv);
      }
      TL.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    const crown = (x, y, z, rx, ry, n, s, t) => {
      for (let i = 0; i < n; i++) {
        const a = r() * 6.283,
          e = Math.asin(r() * 1.7 - 0.7),
          d = 0.72 + r() * 0.3,
          nx = Math.cos(e) * Math.cos(a),
          ny = Math.sin(e),
          nz = Math.cos(e) * Math.sin(a),
          k = 0.62 + 0.38 * (ny * 0.5 + 0.5) + (r() - 0.5) * 0.2,
          jx = nx + (r() - 0.5) * 0.9,
          jy = ny + (r() - 0.5) * 0.9,
          jz = nz + (r() - 0.5) * 0.9,
          jl = Math.hypot(jx, jy, jz) || 1;
        card(
          [x + nx * rx * d, y + ny * ry * d, z + nz * rx * d],
          [jx / jl, jy / jl, jz / jl],
          s * (0.8 + r() * 0.4),
          t.map((v) => Math.min(255, v * k)),
          x,
          y - ry * 0.4,
          z,
        );
      }
    };

    const palm = (x, y, z, h) => {
      const tx = x + (r() - 0.5) * 0.8,
        tz = z + (r() - 0.5) * 0.8,
        ty = y + h;
      TB.tube([x, y - 0.3, z], [tx, ty, tz], 0.24, [98, 84, 66], 8, 0.17);
      for (let f = 0; f < 17; f++) {
        const a = (f / 17) * 6.283 + r() * 0.3,
          up = f % 3 === 0 ? 1.1 : f % 3 === 1 ? 0.45 : -0.2,
          L = 2.9 + r() * 0.8,
          W2 = 0.75,
          S2 = 4;
        let q = [tx, ty, tz],
          pr = null;
        const c = [215, 215, 200].map((v) => v * (0.75 + r() * 0.3));
        for (let k = 0; k <= S2; k++) {
          const t = k / S2,
            R2 = L * t,
            yy = ty + up * t * 1.6 - 2.5 * t * t,
            px2 = tx + Math.cos(a) * R2,
            pz = tz + Math.sin(a) * R2,
            sx = -Math.sin(a) * W2,
            sz = Math.cos(a) * W2,
            cur = [[px2 - sx, yy - 0.12, pz - sz], [px2 + sx, yy - 0.12, pz + sz], 1 - t];
          if (pr) {
            const b = TL.count;
            for (const [v, u] of [
              [pr[0], 0.5],
              [pr[1], 1],
              [cur[1], 1],
              [cur[0], 0.5],
            ])
              TL._v(v[0], v[1], v[2], Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4, c, u, v === pr[0] || v === pr[1] ? pr[2] : cur[2]);
            TL.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
          }
          pr = cur;
        }
      }
    };
    const round = (x, y, z, h) => {
      const br = [84, 68, 54];
      TB.tube([x, y - 0.3, z], [x, y + h * 0.5, z], 0.2, br, 8, 0.14);
      const T = [196, 208, 160].map((v) => v * (0.85 + r() * 0.25));
      crown(x, y + h * 0.7, z, h * 0.24, h * 0.27, 34, 1.15, T);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.57 + r() * 1.2,
          d = h * (0.13 + r() * 0.08);
        crown(
          x + Math.cos(a) * d,
          y + h * (0.54 + r() * 0.2),
          z + Math.sin(a) * d,
          h * 0.17,
          h * 0.15,
          15,
          1.0,
          T.map((v) => v * (0.9 + r() * 0.2)),
        );
      }
    };
    const full =
      (fn) =>
      (...a) => {
        this.count++;
        return fn(...a);
      };
    this.palm = full((x, z, y, h) => palm(x, y, z, h));
    this.round = full((x, z, y, h) => round(x, y, z, h));
    this.bush = full((x, z, y, h) => crown(x, y + h * 0.35, z, h * 0.6, h * 0.5, 14, h * 0.34, [205, 225, 175]));
    this.flower = full((x, z, y, h) => crown(x, y + h * 0.35, z, h * 0.6, h * 0.5, 10, h * 0.34, r() < 0.5 ? [255, 120, 170] : [255, 170, 120]));
    this.mass = full((x, z, y, h) => {
      const s = h * 0.42,
        k = 0.7 + r() * 0.35;
      crown(x, y + h * 0.55, z, s, h * 0.42, 17, h * 0.23, [186 * k, 206 * k, 150 * k]);
      TB.tube([x, y - 0.4, z], [x, y + h * 0.45, z], 0.14, [70, 58, 46], 5, 0.1);
    });
    // an umbrella pine: bent trunk, a few big limbs, and a flat dark crown
    this.big = full((x, z, y, h) => {
      const br = [112, 84, 66],
        a = r() * 6.283,
        bend = 0.5 + r() * 0.9,
        p = [x, y - 0.2, z],
        m = [x + Math.cos(a) * bend * 0.5, y + h * 0.32, z + Math.sin(a) * bend * 0.5],
        t = [x + Math.cos(a) * bend, y + h * 0.6, z + Math.sin(a) * bend];
      TB.tube(p, m, 0.27, br, 10, 0.21);
      TB.tube(m, t, 0.21, br, 10, 0.16);
      const keep = TL,
        n = 5 + Math.floor(r() * 2),
        R = h * 0.36;
      TL = this.TN;
      for (let i = 0; i < n; i++) {
        const b = a + (i / n) * 6.283 + r() * 0.5,
          d = R * (0.5 + r() * 0.35),
          e = [t[0] + Math.cos(b) * d, y + h * (0.82 + r() * 0.06), t[2] + Math.sin(b) * d],
          q = [(t[0] * 2 + e[0]) / 3, (t[1] + e[1]) / 2 - 0.1, (t[2] * 2 + e[2]) / 3];
        TB.tube(t, q, 0.11, br, 7, 0.08);
        TB.tube(q, e, 0.08, br, 6, 0.035);
        crown(e[0], e[1] + 0.3, e[2], R * 0.52, h * 0.075, 20, 1.05, [235, 240, 225]);
      }
      crown(t[0], y + h * 0.95, t[2], R * 0.66, h * 0.075, 30, 1.15, [240, 245, 228]);
      TL = keep;
    });
    this.pine = full((x, z, y, h) => {
      const br = [104, 80, 62];
      TB.tube([x, y - 0.3, z], [x + 0.4, y + h * 0.8, z + 0.3], 0.2, br, 7, 0.12);
      const keep = TL;
      TL = this.TN;
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1 + r();
        TB.tube([x + 0.3, y + h * 0.6, z + 0.2], [x + Math.cos(a) * h * 0.2, y + h * 0.86, z + Math.sin(a) * h * 0.2], 0.08, br, 5, 0.04);
      }
      crown(x + 0.4, y + h * 0.9, z + 0.3, h * 0.34, h * 0.1, 34, 1.05, [235, 240, 225]);
      TL = keep;
    });
  }

  finish() {
    const both = [pc.LAYERID_WORLD, this.reflect.id],
      leafy = (tex) => {
        const m = makeMaterial({ map: tex, gloss: 0.12 });
        m.opacityMap = tex;
        m.opacityMapChannel = 'a';
        m.alphaTest = 0.4;
        m.alphaToCoverage = true;
        m.twoSidedLighting = false;
        m.update();
        return m;
      },
      root = this.app.root;
    root.addChild(blocks(this.app, 'leaves', this.TL, leafy(this.leaf), { uv: true, castShadows: true, layers: both }, 80));
    root.addChild(blocks(this.app, 'needles', this.TN, leafy(this.needles), { uv: true, castShadows: true, layers: both }, 80));
    root.addChild(blocks(this.app, 'trunks', lin(this.TB), matte({ gloss: 0.15 }), { castShadows: true, layers: both }, 80));
    // flags that move in the wind
    const n = 9,
      F = this.flags,
      m = (this.fm = new pc.Mesh(this.app.graphicsDevice)),
      I = [],
      C = [];
    this.fp = new Float32Array(F.length * (n + 1) * 4 * 3);
    this.fn = new Float32Array(this.fp.length);
    F.forEach((f, q) => {
      for (let i = 0; i <= n; i++)
        for (let j = 0; j < 4; j++) {
          C.push(...(j < 2 ? [148, 4, 10] : [215, 215, 210]), 255);
        }
      const b = q * (n + 1) * 4;
      for (let i = 0; i < n; i++)
        for (const j of [0, 2]) I.push(b + i * 4 + j, b + i * 4 + j + 1, b + i * 4 + j + 5, b + i * 4 + j, b + i * 4 + j + 5, b + i * 4 + j + 4);
    });
    this.segments = n;
    m.clear(true);
    m.setPositions(this.fp);
    m.setNormals(this.fn);
    m.setColors32(new Uint8Array(C));
    m.setIndices(I);
    m.update();
    const mat = matte({ gloss: 0.15 }),
      mi = new pc.MeshInstance(m, mat);
    mi.cull = false;
    const e = new pc.Entity('flags');
    e.addComponent('render', { meshInstances: [mi], castShadows: true });
    root.addChild(e);
  }

  update(t) {
    const n = this.segments,
      P = this.fp,
      N = this.fn;
    let o = 0;
    this.flags.forEach((f, q) => {
      const W = 2.3,
        H = 1.5,
        a = 0.9 + Math.sin(t * 0.21 + q) * 0.12,
        dx = Math.cos(a),
        dz = Math.sin(a);
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          ph = u * 5.5 - t * 5.2 + q * 1.7,
          w = Math.sin(ph) * 0.2 * u,
          sag = u * u * 0.22,
          sl = Math.cos(ph) * 0.5 * u;
        for (let j = 0; j < 4; j++) {
          const v = [0, 0.5, 0.5, 1][j];
          P[o] = f.x + dx * u * W - dz * w;
          P[o + 1] = f.y - v * H - sag;
          P[o + 2] = f.z + dz * u * W + dx * w;
          N[o] = -dz - dx * sl;
          N[o + 1] = 0.15;
          N[o + 2] = dx - dz * sl;
          o += 3;
        }
      }
    });
    this.fm.setPositions(P);
    this.fm.setNormals(N);
    this.fm.update();
  }
}
