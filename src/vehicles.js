import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, clamp, lerp, lin, makeMaterial } from './kit.js';
import { matte } from './materials.js';
import { AX } from './people.js';
import { carMesh, wheelMesh } from './traffic.js';
import { toMesh, yachtMesh } from './boats.js';
import { AREA } from './ground.js';

const wrap = (a) => ((((a + Math.PI) % 6.283185307) + 6.283185307) % 6.283185307) - Math.PI,
  DEG = 180 / Math.PI;

// Everything you can drive. Names are made up
export const MODELS = {
  rossa: { name: 'Rossa GT', kind: 'gt', color: [176, 12, 18], top: 78, acc: 11.5, grip: 1.25, voice: 'v12' },
  spider: { name: 'Rossa Spider', kind: 'super', color: [236, 178, 16], top: 82, acc: 12.5, grip: 1.3, voice: 'v12' },
  corsa: { name: 'Rossa Corsa', kind: 'super', color: [150, 8, 14], color2: [16, 16, 18], top: 92, acc: 15, grip: 1.45, voice: 'v12' },
  toro: { name: 'Zagato Blu', kind: 'super', color: [18, 74, 168], top: 84, acc: 13, grip: 1.3, voice: 'v12' },
  lime: { name: 'Verde Veloce', kind: 'super', color: [108, 190, 30], top: 84, acc: 13, grip: 1.3, voice: 'v12' },
  silver: { name: 'Argento Coupé', kind: 'gt', color: [150, 154, 160], top: 76, acc: 10.5, grip: 1.2, voice: 'v8' },
  phaeton: { name: 'Aldwych Phaeton', kind: 'grand', color: [24, 26, 34], color2: [186, 184, 178], top: 66, acc: 7.5, grip: 1.0, voice: 'v12s' },
  wren: { name: 'Aldwych Wren', kind: 'grand', color: [88, 22, 34], color2: [214, 204, 184], top: 64, acc: 7.2, grip: 1.0, voice: 'v12s' },
};

// a wooden runabout: long varnished deck, white seats, a low windscreen
function runabout() {
  const m = new MB(),
    d = new MB(),
    N = 22,
    wood = [128, 58, 26],
    dark = [96, 40, 18],
    cream = [240, 232, 214],
    steel = [214, 218, 222],
    S = (i) => {
      const t = i / N,
        z = -4.6 + t * 9.4,
        b =
          1.28 *
          Math.pow(Math.sin(Math.min(1, 0.62 + t * 0.05) * Math.PI * 0.5), 0.5) *
          Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.42) / 0.58), 2.3)), 0.62) *
          (0.9 + 0.1 * Math.min(1, t * 4)),
        top = 0.72 + 0.34 * Math.pow(t, 2.2),
        keel = -0.34 + 0.75 * Math.pow(Math.max(0, (t - 0.62) / 0.38), 2.4);
      return { z: z + (t > 0.95 ? 0 : 0), b, top, keel, chine: lerp(0.06, top * 0.62, Math.pow(Math.max(0, (t - 0.4) / 0.6), 2)) };
    };
  const inside = (z) => (z > -3.9 && z < -0.2 ? 1 : 0);
  for (let i = 0; i < N; i++) {
    const a = S(i),
      b = S(i + 1);
    for (const e of [-1, 1]) {
      const f = (A, B, C, D, c) => (e > 0 ? m.quad(A, B, C, D, c) : m.quad(B, A, D, C, c));
      f([e * a.b, a.top, a.z], [e * b.b, b.top, b.z], [e * b.b * 0.86, b.chine, b.z], [e * a.b * 0.86, a.chine, a.z], wood);
      f([e * a.b * 0.86, a.chine, a.z], [e * b.b * 0.86, b.chine, b.z], [0, b.keel, b.z], [0, a.keel, a.z], [30, 60, 52]);
      m.tube([e * a.b, a.top, a.z], [e * b.b, b.top, b.z], 0.028, steel, 6);
      // deck planks, light seams between them
      for (let k = 0; k < 7; k++) {
        const u = k / 7,
          v = (k + 0.93) / 7,
          w = (k + 1) / 7,
          mid = (a.z + b.z) / 2;
        if (inside(mid) && v < 0.82) continue;
        const h = (q, s) => s.top + 0.07 * (1 - q * q);
        const q = (u0, v0, c) =>
          f([e * a.b * v0, h(v0, a), a.z], [e * a.b * u0, h(u0, a), a.z], [e * b.b * u0, h(u0, b), b.z], [e * b.b * v0, h(v0, b), b.z], c);
        q(u, v, k % 2 ? wood : [142, 66, 30]);
        q(v, w, [226, 196, 150]);
      }
    }
  }
  const a = S(0);
  m.quad([-a.b, a.top, a.z], [a.b, a.top, a.z], [a.b * 0.86, a.chine, a.z], [-a.b * 0.86, a.chine, a.z], wood);
  m.quad([-a.b * 0.86, a.chine, a.z], [a.b * 0.86, a.chine, a.z], [0.01, a.keel, a.z], [-0.01, a.keel, a.z], [30, 60, 52]);
  // cockpit: floor, sides, two benches, dashboard, wheel
  d.box(0, 0.36, -2.05, 1.8, 0.05, 3.7, dark);
  for (const e of [-1, 1]) d.box(e * 0.92, 0.6, -2.05, 0.08, 0.42, 3.7, cream);
  d.box(0, 0.6, -3.88, 1.8, 0.42, 0.08, cream);
  d.box(0, 0.66, -0.24, 1.8, 0.44, 0.08, dark);
  for (const z of [-1.35, -3.15]) {
    d.box(0, 0.5, z, 1.75, 0.3, 0.62, cream);
    d.box(0, 0.8, z - 0.34, 1.75, 0.5, 0.14, cream);
    for (let k = -3; k <= 3; k++) d.box(k * 0.25, 0.655, z, 0.012, 0.012, 0.6, [40, 130, 124]);
    d.box(0, 1.05, z - 0.34, 1.77, 0.03, 0.15, [40, 130, 124]);
  }
  for (let k = 0; k < 14; k++) {
    const p = (k / 14) * 6.2832,
      q = ((k + 1) / 14) * 6.2832;
    d.tube(
      [-0.42 + Math.cos(p) * 0.18, 0.93 + Math.sin(p) * 0.16, -0.42 - Math.sin(p) * 0.08],
      [-0.42 + Math.cos(q) * 0.18, 0.93 + Math.sin(q) * 0.16, -0.42 - Math.sin(q) * 0.08],
      0.014,
      cream,
      6,
    );
  }
  // windscreen
  for (const e of [-1, 1]) {
    m.tube([0, 0.98, 0.35], [e * 0.98, 0.86, -0.25], 0.02, steel, 6);
    m.tube([0, 1.32, 0.1], [e * 0.94, 1.2, -0.42], 0.02, steel, 6);
    m.tube([e * 0.98, 0.86, -0.25], [e * 0.94, 1.2, -0.42], 0.02, steel, 6);
    for (const w of [0, 1]) {
      const A = [0, 1.0, 0.34],
        B = [e * 0.97, 0.88, -0.26],
        C = [e * 0.93, 1.19, -0.41],
        D = [0, 1.31, 0.11];
      w ? d.quad(A, B, C, D, [86, 112, 118]) : d.quad(B, A, D, C, [86, 112, 118]);
    }
  }
  m.tube([0, 0.98, 0.35], [0, 1.32, 0.1], 0.02, steel, 6);
  m.tube([0, 1.12, 4.3], [0, 1.16, 4.62], 0.05, steel, 10, 0.02);
  m.tube([0, 0.82, -4.4], [0, 1.7, -4.6], 0.015, steel, 6);
  d.quad([0, 1.66, -4.6], [0, 1.66, -5.1], [0, 1.36, -5.05], [0, 1.36, -4.55], [206, 30, 40]);
  d.quad([0, 1.66, -5.1], [0, 1.66, -4.6], [0, 1.36, -4.55], [0, 1.36, -5.05], [206, 30, 40]);
  return [m, d];
}

export class Garage {
  constructor(app, world, reflect, player) {
    this.app = app;
    this.world = world;
    this.player = player;
    this.both = [pc.LAYERID_WORLD, reflect.id];
    this.list = [];
    this.events = [];
    this.meshes = new Map();
    this.paint = makeMaterial({ gloss: 0.92, clearCoat: true, metal: 0.22 });
    this.dark = matte({ gloss: 0.82 });
    this.rubber = matte({ gloss: 0.4 });
    this.head = matte({ gloss: 0.9 });
    this.head.emissive = new pc.Color(1, 0.96, 0.88);
    this.head.emissiveIntensity = 0.12;
    this.head.update();
    this.tail = matte({ gloss: 0.8 });
    this.tail.emissive = new pc.Color(1, 0.06, 0.04);
    this.tail.emissiveIntensity = 0.12;
    this.tail.update();
    this.lamp = new pc.Entity('headlight');
    this.lamp.addComponent('light', {
      type: 'spot',
      color: new pc.Color(1, 0.94, 0.82),
      intensity: 0,
      range: 46,
      innerConeAngle: 14,
      outerConeAngle: 34,
      castShadows: false,
      falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED,
    });
    this.lamp.enabled = false;
    app.root.addChild(this.lamp);
  }

  carMeshes(id) {
    if (!this.meshes.has(id)) {
      const M = MODELS[id],
        dev = this.app.graphicsDevice,
        g = carMesh(M.kind, M.color, 6, M.color2 || M.color),
        mk = (m) => lin(m).toMesh(dev, false);
      this.meshes.set(id, { g, m: [mk(g.C), mk(g.M), mk(g.G), mk(g.T)], w: mk(wheelMesh(g.R)) });
    }
    return this.meshes.get(id);
  }

  // just the looks, for a showroom
  model(id) {
    const { g, m, w } = this.carMeshes(id),
      e = new pc.Entity(id),
      body = new pc.Entity('body');
    body.addComponent('render', {
      meshInstances: m.map((q, i) => new pc.MeshInstance(q, [this.paint, this.dark, this.head, this.tail][i])),
      castShadows: true,
      layers: this.both,
    });
    e.addChild(body);
    e.body = body;
    e.ws = g.wheels.map(([x, y, z]) => {
      const q = new pc.Entity('wheel');
      q.addComponent('render', { meshInstances: [new pc.MeshInstance(w, this.rubber)], castShadows: false, layers: this.both });
      q.setLocalPosition(x, y, z);
      e.addChild(q);
      return q;
    });
    e.g = g;
    return e;
  }

  car(id, x, z, yaw, extra = {}) {
    const M = MODELS[id],
      e = this.model(id),
      g = e.g;
    this.app.root.addChild(e);
    return this.add({
      type: 'car',
      id,
      M,
      name: M.name,
      e,
      g,
      R: g.R,
      half: g.len / 2,
      w: g.w,
      base: g.wheels[0][2] - g.wheels[2][2],
      x,
      z,
      yaw,
      cam: M.kind === 'grand' ? 7 : 6.2,
      eye: 1.25,
      ...extra,
    });
  }

  bike(x, z, yaw, extra = {}) {
    if (!this.meshes.has('bike')) {
      const m = new MB(),
        k = [34, 120, 112],
        s = [196, 198, 200],
        b = [24, 24, 26],
        T = (a, c, r, col, r2) => m.tube(a, c, r, col, 8, r2);
      // frame
      T([0, 0.32, -0.02], [0, 0.78, -0.2], 0.018, k);
      T([0, 0.32, -0.02], [0, 0.82, 0.42], 0.02, k);
      T([0, 0.74, -0.18], [0, 0.8, 0.41], 0.016, k);
      for (const q of [-0.05, 0.05]) {
        T([q, 0.34, -0.52], [0, 0.32, -0.02], 0.011, k);
        T([q, 0.34, -0.52], [0, 0.72, -0.18], 0.01, k);
        T([q, 0.34, 0.6], [q * 0.8, 0.68, 0.48], 0.013, k);
      }
      T([0, 0.66, 0.485], [0, 1.02, 0.36], 0.018, s);
      T([-0.27, 1.05, 0.28], [0.27, 1.05, 0.28], 0.012, s);
      for (const q of [-1, 1]) T([q * 0.27, 1.05, 0.28], [q * 0.29, 1.05, 0.14], 0.017, b);
      T([0, 0.76, -0.2], [0, 0.9, -0.24], 0.013, s);
      m.box(0, 0.92, -0.26, 0.15, 0.05, 0.25, b);
      m.box(0, 0.93, 0.5, 0.34, 0.2, 0.24, [150, 104, 62]);
      T([-0.09, 0.32, -0.02], [0.09, 0.32, -0.02], 0.05, s);
      const w = new MB();
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * 6.2832,
          c = ((i + 1) / 26) * 6.2832;
        w.tube([0, Math.sin(a) * 0.33, Math.cos(a) * 0.33], [0, Math.sin(c) * 0.33, Math.cos(c) * 0.33], 0.018, b, 6);
        if (i % 2 === 0) w.tube([0, 0, 0], [0, Math.sin(a) * 0.32, Math.cos(a) * 0.32], 0.002, s, 3);
      }
      const p = new MB();
      for (const q of [-1, 1]) {
        p.tube([q * 0.1, 0, 0], [q * 0.1, q * 0.17, 0], 0.012, s, 6);
        p.box(q * 0.15, q * 0.17, 0, 0.1, 0.02, 0.07, b);
      }
      const dev = this.app.graphicsDevice;
      this.meshes.set(
        'bike',
        [m, w, p].map((q) => lin(q).toMesh(dev, false)),
      );
    }
    const [f, w, p] = this.meshes.get('bike'),
      e = new pc.Entity('bike'),
      body = new pc.Entity('frame'),
      part = (mesh, y, zz) => {
        const q = new pc.Entity('part');
        q.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, this.rubber)], castShadows: true, layers: this.both });
        q.setLocalPosition(0, y, zz);
        body.addChild(q);
        return q;
      };
    e.addChild(body);
    part(f, 0, 0);
    e.body = body;
    e.ws = [part(w, 0.34, 0.6), part(w, 0.34, -0.52)];
    e.crank = part(p, 0.32, -0.02);
    this.app.root.addChild(e);
    return this.add({ type: 'bike', name: 'bike', e, R: 0.34, half: 0.85, w: 0.28, base: 1.1, x, z, yaw, cam: 4, eye: 1.5, ...extra });
  }

  boat(size, x, z, yaw, extra = {}) {
    const len = size === 'yacht' ? 27 : 9.5,
      key = 'boat' + size,
      dev = this.app.graphicsDevice;
    if (!this.meshes.has(key))
      this.meshes.set(key, size === 'yacht' ? yachtMesh(dev, 2).map((d) => toMesh(dev, d)) : runabout().map((m) => lin(m).toMesh(dev, false)));
    const [a, b] = this.meshes.get(key),
      gel = makeMaterial({ gloss: 0.85, clearCoat: true }),
      e = new pc.Entity('boat'),
      hull = new pc.Entity('hull');
    if (size === 'yacht') gel.diffuse = new pc.Color(0.8, 0.8, 0.8);
    else gel.diffuseVertexColor = true;
    gel.update();
    hull.addComponent('render', {
      meshInstances: [new pc.MeshInstance(a, gel), new pc.MeshInstance(b, this.dark)],
      castShadows: true,
      layers: this.both,
    });
    if (size === 'yacht') hull.setLocalScale(len, len, len);
    e.addChild(hull);
    e.body = hull;
    this.app.root.addChild(e);
    const beam = (len * (len > 20 ? 0.196 : 0.28)) / 2;
    return this.add({
      type: 'boat',
      size,
      name: size === 'yacht' ? 'yacht' : 'speedboat',
      e,
      len,
      half: len / 2,
      w: beam,
      x,
      z,
      yaw,
      y: 0,
      cam: size === 'yacht' ? 34 : 13,
      eye: size === 'yacht' ? 6 : 2.4,
      helm: size === 'yacht' ? [0, 5.35, 1.2] : [-0.42, 0.36, -0.55],
      ...extra,
    });
  }

  add(v) {
    Object.assign(v, { vx: 0, vz: 0, u: 0, steer: 0, spin: 0, pitch: 0, roll: 0, home: { x: v.x, z: v.z, yaw: v.yaw }, t: 0 });
    v.solid = { x: v.x, z: v.z, yaw: v.yaw, len: Math.max(0.1, v.half - v.w), r: v.w + 0.04, top: 99, fast: false, speed: 0 };
    this.world.moving.push(v.solid);
    this.list.push(v);
    this.rest(v);
    return v;
  }
  remove(v) {
    this.world.moving.splice(this.world.moving.indexOf(v.solid), 1);
    this.list.splice(this.list.indexOf(v), 1);
    v.e.destroy();
  }
  // sit still on the ground
  rest(v) {
    if (v.type !== 'boat') this.seat(v, 1);
    this.pose(v);
  }
  seat(v, k) {
    const W = this.world,
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      b = v.half * 0.62,
      g = (x, z) => W.ground(x, z),
      f = g(v.x + s * b, v.z + c * b),
      r = g(v.x - s * b, v.z - c * b),
      l = g(v.x + c * v.w * 0.8, v.z - s * v.w * 0.8),
      q = g(v.x - c * v.w * 0.8, v.z + s * v.w * 0.8);
    v.y = lerp(v.y ?? (f + r) / 2, (f + r) / 2, k);
    v.pitch = lerp(v.pitch, -Math.atan2(f - r, b * 2), k);
    v.bank = lerp(v.bank || 0, v.type === 'car' ? Math.atan2(l - q, v.w * 1.6) : 0, k);
  }
  pose(v) {
    v.e.setPosition(v.x, v.y + (v.sink || 0), v.z);
    v.e.setEulerAngles(v.pitch * DEG, v.yaw * DEG, (v.bank || 0) * DEG);
    Object.assign(v.solid, { x: v.x, z: v.z, yaw: v.yaw });
  }

  nearest(p) {
    let b = null,
      bd = 1e9;
    for (const v of this.list) {
      if (v.locked || v.gone) continue;
      const s = Math.sin(v.yaw),
        c = Math.cos(v.yaw),
        dx = p.x - v.x,
        dz = p.z - v.z,
        f = clamp(dx * s + dz * c, -v.half, v.half),
        d = Math.hypot(dx - s * f, dz - c * f) - v.w,
        reach = v.type === 'boat' ? 5 : 1.5;
      if (d < reach && d < bd && Math.abs((v.y || 0) - p.y) < (v.type === 'boat' ? 4 : 1.6)) {
        bd = d;
        b = v;
      }
    }
    return b;
  }

  enter(v) {
    const p = this.player;
    this.now = v;
    v.solid.skip = true;
    v.solid.player = true;
    v.key = v.key || 0;
    v.key++;
    p.state = 'drive';
    p.car = v;
    p.speed = 0;
    p.lookOff = 0;
    p.lookUp = 0;
    p.sinceLook = 9;
    p.camYaw = v.yaw;
    if (v.type === 'car') p.body.wrap.enabled = false;
    else p.body.rig.play(v.type === 'bike' ? 'sit' : 'idle', 0.2);
    p.rate = 1;
    this.events.push('enter-' + v.type);
  }

  exit(force) {
    const v = this.now,
      p = this.player,
      W = this.world;
    if (!v) return false;
    if (!force && Math.hypot(v.vx, v.vz) > 6) return false;
    const s = Math.sin(v.yaw),
      c = Math.cos(v.yaw);
    let spot = null;
    if (v.type === 'boat') {
      // step off onto whatever dry land is alongside, or dive in
      for (let a = 0; a < 24 && !spot; a++)
        for (const d of [v.w + 1.4, v.w + 2.6, v.half + 1.5, v.half + 3]) {
          const x = v.x + Math.sin(v.yaw + (a / 24) * 6.283) * d,
            z = v.z + Math.cos(v.yaw + (a / 24) * 6.283) * d;
          if (W.sdf(W.land, x, z) > 0.7 && W.sdf(W.building, x, z) < -0.5 && W.ground(x, z) < 4.5) {
            spot = [x, z];
            break;
          }
        }
    } else
      for (const [a, b] of [
        [v.w + 0.7, 0.2],
        [-v.w - 0.7, 0.2],
        [0, -v.half - 0.8],
        [0, v.half + 0.8],
      ]) {
        const x = v.x + c * a + s * b,
          z = v.z - s * a + c * b,
          q = W.collide(x, z, 0.32, v.y + 0.2);
        if (Math.hypot(q[0] - x, q[1] - z) < 0.25 && !W.isWater(x, z) && Math.abs(W.ground(x, z) - v.y) < 1) {
          spot = [x, z];
          break;
        }
      }
    if (!spot && v.type !== 'boat' && !force) return false;
    this.leave(v);
    if (spot) p.place(spot[0], spot[1], v.yaw);
    else if (v.type === 'boat') {
      p.x = v.x + c * (v.w + 1.2);
      p.z = v.z - s * (v.w + 1.2);
      p.y = 0.6;
      p.vy = -1;
      p.state = 'fall';
    } else p.place(v.x, v.z, v.yaw);
    p.camYaw = v.yaw;
    p.sy = null;
    this.events.push('exit');
    return true;
  }
  leave(v) {
    const p = this.player;
    v.vx = v.vz = v.u = 0;
    v.solid.skip = false;
    v.solid.player = false;
    v.solid.fast = false;
    this.now = null;
    this.lamp.enabled = false;
    p.car = null;
    p.state = 'walk';
    p.body.wrap.enabled = true;
    p.body.rig.play('idle', 0.2);
    p.camDist = 3.7;
  }

  night(k) {
    const on = k > 0.15 ? 1 : 0;
    this.dim = k;
    if (on === this.lit) return;
    this.lit = on;
    this.head.emissiveIntensity = on ? 4 : 0.12;
    this.tail.emissiveIntensity = on ? 1.4 : 0.12;
    this.head.update();
    this.tail.update();
  }

  update(dt, input) {
    const v = this.now;
    for (const q of this.list) {
      if (q.gone) {
        // it went into the harbor. A new one turns up where it was parked
        q.t -= dt;
        q.sink = Math.max(-9, (q.sink || 0) - dt * 1.6);
        q.pitch = lerp(q.pitch, 0.7, 1 - Math.exp(-dt));
        this.pose(q);
        if (q.t < 0) {
          Object.assign(q, q.home, { gone: false, sink: 0, y: null, pitch: 0 });
          this.rest(q);
        }
      } else if (q.type === 'boat' && q !== v) this.bob(q, dt);
    }
    if (!v) return;
    const n = Math.min(4, Math.max(1, Math.ceil((Math.hypot(v.vx, v.vz) * dt) / 0.7)));
    for (let i = 0; i < n && this.now === v; i++) v.type === 'boat' ? this.sail(v, dt / n, input) : this.drive(v, dt / n, input);
    if (this.now !== v) return;
    if (v.type === 'boat') this.bob(v, dt);
    this.show(v, dt);
    this.view(v, dt, input);
  }

  // four wheels or two: engine, grip, slides and bumps
  drive(v, dt, input) {
    const W = this.world,
      bike = v.type === 'bike',
      M = v.M,
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw);
    let u = v.vx * s + v.vz * c, // forward speed
      w = v.vx * c - v.vz * s; // sliding sideways
    const gas = input.y,
      hand = !bike && input.jump2,
      top = bike ? (input.run ? 11.5 : 7.5) : M.top,
      grade = Math.sin(v.pitch) * 9.8;
    if (gas > 0) u += (u < -0.3 ? 14 : (bike ? 3.4 : M.acc) * (1 - Math.pow(clamp(u / top, 0, 1), bike ? 2 : 1.6))) * gas * dt;
    else if (gas < 0) u += (u > 0.4 ? -(bike ? 8 : 17) : -(bike ? 1.6 : 6) * clamp(1 - u / -(bike ? 1.4 : 9), 0, 1)) * -gas * dt;
    u -= u * (bike ? 0.12 : 0.05 + Math.abs(u) * 0.0016) * dt + (Math.abs(u) > 0.05 ? Math.sign(u) * (bike ? 0.35 : 0.9) * dt * (gas ? 0 : 1) : 0);
    u += grade * dt * (bike ? 0.35 : 0.6);
    if (hand) u -= Math.sign(u) * Math.min(Math.abs(u), 7 * dt);
    if (!gas && Math.abs(u) < 0.12) u = 0;
    // steering gets gentler with speed
    const sp = Math.abs(u),
      max = bike ? lerp(0.55, 0.16, clamp(sp / 11, 0, 1)) : lerp(0.62, 0.075, Math.pow(clamp(sp / 52, 0, 1), 0.55)),
      aim = -input.x * max;
    v.steer += clamp(aim - v.steer, -(input.x ? 2.6 : 4) * dt, (input.x ? 2.6 : 4) * dt);
    const grip = (bike ? 0.9 : M.grip) * 9.8;
    let r = (u * Math.tan(v.steer)) / v.base;
    const lat = Math.abs(r * u);
    if (lat > grip) r *= lerp(grip / lat, 1, hand ? 0.75 : 0.22);
    v.r = lerp(v.r || 0, r + (hand ? -v.steer * -0.9 * Math.sign(u) * Math.min(1, sp / 9) : 0), 1 - Math.exp(-11 * dt));
    v.yaw = wrap(v.yaw + v.r * dt);
    // the body turns first, the momentum follows as fast as the tyres allow
    w -= v.r * u * dt;
    const hold = (hand ? 2.2 : bike ? 14 : 9 - 4.5 * clamp((lat - grip * 0.8) / grip, 0, 1)) * dt;
    v.slide = Math.abs(w);
    w *= Math.exp(-hold);
    const s2 = Math.sin(v.yaw),
      c2 = Math.cos(v.yaw);
    v.vx = s2 * u + c2 * w;
    v.vz = c2 * u - s2 * w;
    let nx = v.x + v.vx * dt,
      nz = v.z + v.vz * dt;
    // bumps: three circles down the length of the car
    let hit = 0;
    const L = v.half - v.w;
    for (const k of bike ? [0] : [1, -1, 0]) {
      const ox = nx + s2 * L * k,
        oz = nz + c2 * L * k,
        q = W.collide(ox, oz, bike ? 0.36 : v.w, v.y + 0.35),
        dx = q[0] - ox,
        dz = q[1] - oz,
        d = Math.hypot(dx, dz);
      if (d < 1e-3) continue;
      nx += dx;
      nz += dz;
      const X = dx / d,
        Z = dz / d,
        vn = v.vx * X + v.vz * Z;
      if (vn < 0) {
        v.vx -= X * vn * 1.25;
        v.vz -= Z * vn * 1.25;
        v.vx *= 0.97;
        v.vz *= 0.97;
        hit = Math.max(hit, -vn);
        v.r += clamp((X * c2 - Z * s2) * -k * vn * 0.12, -1.6, 1.6);
      }
    }
    // too steep to climb, or off the map
    const climb = W.ground(nx + s2 * v.half * Math.sign(u || 1), nz + c2 * v.half * Math.sign(u || 1)) - v.y;
    if (climb > 1.5 && !W.isWater(nx, nz)) {
      nx = v.x;
      nz = v.z;
      hit = Math.max(hit, sp * 0.6);
      v.vx *= -0.2;
      v.vz *= -0.2;
    }
    v.x = clamp(nx, AREA.x0 + 14, AREA.x1 - 14);
    v.z = clamp(nz, AREA.z0 + 14, AREA.z1 - 14);
    if (hit > 2.5) this.events.push({ crash: hit, v });
    v.u = v.vx * s2 + v.vz * c2;
    v.gas = gas;
    v.hand = hand;
    if (W.isWater(v.x, v.z)) {
      this.events.push('sunk');
      this.leave(v);
      Object.assign(v, { gone: true, t: 9, sink: 0 });
      const p = this.player;
      p.x = v.x + c2 * 2.4;
      p.z = v.z - s2 * 2.4;
      p.y = 1;
      p.vy = -3;
      p.state = 'fall';
      return;
    }
    if (W.isPool(v.x, v.z)) {
      v.vx *= -0.5;
      v.vz *= -0.5;
    }
    this.seat(v, 1 - Math.exp(-18 * dt));
  }

  // a boat pushes water out of the way, so it answers slowly and keeps going when you let off
  sail(v, dt, input) {
    const W = this.world,
      big = v.size === 'yacht',
      s = Math.sin(v.yaw),
      c = Math.cos(v.yaw);
    let u = v.vx * s + v.vz * c,
      w = v.vx * c - v.vz * s;
    const top = big ? 13 : 21;
    u += (input.y > 0 ? (big ? 2.2 : 6.5) * (1 - clamp(u / top, 0, 1)) * input.y : (big ? 1.5 : 4) * (u > -4 ? input.y : 0)) * dt;
    u -= u * 0.16 * dt;
    v.steer = lerp(v.steer, -input.x, 1 - Math.exp(-(big ? 1.6 : 3.5) * dt));
    v.r = v.steer * (big ? 0.26 : 0.85) * clamp(Math.abs(u) / (big ? 5 : 6), 0.18, 1) * (u < -0.5 ? -1 : 1);
    v.yaw = wrap(v.yaw + v.r * dt);
    w -= v.r * u * dt * 0.75;
    w *= Math.exp(-1.5 * dt);
    const s2 = Math.sin(v.yaw),
      c2 = Math.cos(v.yaw);
    v.vx = s2 * u + c2 * w;
    v.vz = c2 * u - s2 * w;
    let nx = v.x + v.vx * dt,
      nz = v.z + v.vz * dt,
      hit = 0;
    const L = v.half - v.w,
      f = (x, z) => -W.sdf(W.land, x, z);
    for (const k of big ? [1, 0.5, 0, -0.5, -1] : [1, 0, -1]) {
      let ox = nx + s2 * L * k,
        oz = nz + c2 * L * k,
        dx = 0,
        dz = 0;
      const d = f(ox, oz);
      if (d < v.w) {
        const gx = f(ox + 1, oz) - f(ox - 1, oz),
          gz = f(ox, oz + 1) - f(ox, oz - 1),
          l = Math.hypot(gx, gz) || 1;
        dx = (gx / l) * (v.w - d);
        dz = (gz / l) * (v.w - d);
      }
      const q = W.collide(ox + dx, oz + dz, v.w * 0.9, 0.2);
      dx = q[0] - ox;
      dz = q[1] - oz;
      const m = Math.hypot(dx, dz);
      if (m < 1e-3) continue;
      nx += dx;
      nz += dz;
      const X = dx / m,
        Z = dz / m,
        vn = v.vx * X + v.vz * Z;
      if (vn < 0) {
        v.vx -= X * vn * 1.15;
        v.vz -= Z * vn * 1.15;
        hit = Math.max(hit, -vn);
      }
    }
    if (hit > 2) this.events.push({ crash: hit * 0.6, v });
    v.x = clamp(nx, -180, 1300);
    v.z = clamp(nz, -820, 900);
    v.u = v.vx * s2 + v.vz * c2;
    v.gas = input.y;
  }
  bob(v, dt) {
    v.t += dt;
    const k = v.size === 'yacht' ? 0.35 : 1,
      rise = clamp((v.u || 0) / 20, 0, 1);
    v.y = Math.sin(v.t * 1.1 + v.home.x) * 0.06 * k + rise * 0.35 * k;
    v.pitch = Math.sin(v.t * 0.9) * 0.008 * k - rise * 0.075 * k + (v === this.now ? Math.sin(v.t * 7) * 0.012 * rise * k : 0);
    v.bank = Math.sin(v.t * 0.7 + 2) * 0.012 * k + (v.steer || 0) * rise * 0.24 * k;
    this.pose(v);
  }

  show(v, dt) {
    const p = this.player;
    this.pose(v);
    v.solid.speed = Math.hypot(v.vx, v.vz);
    v.solid.fast = v.solid.speed > 1.5;
    v.solid.yaw = v.u < 0 ? v.yaw : v.yaw;
    p.x = v.x;
    p.z = v.z;
    p.y = v.y;
    p.yaw = v.yaw;
    p.speed = v.solid.speed;
    if (v.type === 'boat') {
      const [a, b, z] = v.helm,
        s = Math.sin(v.yaw),
        c = Math.cos(v.yaw);
      p.body.wrap.setPosition(v.x + a * c + z * s, v.y + b, v.z - a * s + z * c);
      p.body.wrap.setEulerAngles(0, v.yaw * DEG, 0);
      return;
    }
    v.spin += (v.u * dt) / v.R;
    const roll = clamp((v.r || 0) * v.u * 0.006, -0.07, 0.07),
      squat = clamp((v.gas || 0) * 0.012, -0.03, 0.02);
    if (v.type === 'car') {
      v.roll = lerp(v.roll, roll, 1 - Math.exp(-7 * dt));
      v.nose = lerp(v.nose || 0, -squat, 1 - Math.exp(-6 * dt));
      v.e.body.setLocalEulerAngles(v.nose * DEG, 0, v.roll * DEG);
      v.e.ws.forEach((q, i) => {
        q.setLocalEulerAngles(0, i < 2 ? v.steer * DEG : 0, 0);
        q.rotateLocal(v.spin * DEG, 0, 0);
      });
    } else {
      v.lean = lerp(v.lean || 0, clamp(-(v.r || 0) * v.u * 0.1, -0.5, 0.5), 1 - Math.exp(-8 * dt));
      v.e.setEulerAngles(v.pitch * DEG, v.yaw * DEG, -v.lean * DEG);
      v.e.ws.forEach((q) => q.setLocalEulerAngles(v.spin * DEG, 0, 0));
      if (v.gas > 0) v.pedal = (v.pedal || 0) + dt * (3.2 + v.u * 0.55);
      v.e.crank.setLocalEulerAngles((v.pedal || 0) * DEG, 0, 0);
    }
  }

  // sitting on a bike, feet going round. Called after the player's own pose
  rider(p) {
    const v = this.now;
    if (!v || v.type !== 'bike') return;
    const s = Math.sin(v.yaw),
      c = Math.cos(v.yaw),
      r = p.body.rig,
      a = v.pedal || 0;
    p.body.wrap.setPosition(v.x - s * 0.24, v.y + 0.37, v.z - c * 0.24);
    p.body.wrap.setEulerAngles(v.pitch * DEG, v.yaw * DEG, -(v.lean || 0) * DEG);
    r.twist('Bip01 Spine', AX, 20);
    r.twist('Bip01 Neck', AX, -14);
    for (const [side, k] of [
      ['L', 0],
      ['R', Math.PI],
    ]) {
      const q = Math.cos(a + k);
      r.twist(`Bip01 ${side} Thigh`, AX, 30 - q * 24);
      r.twist(`Bip01 ${side} Calf`, AX, -4 + q * 20);
      r.twist(`Bip01 ${side} UpperArm`, AX, -34);
      r.twist(`Bip01 ${side} Forearm`, AX, 6);
    }
  }

  // the camera hangs back, looks where you're going, and lets you look round with the mouse
  view(v, dt, input) {
    const p = this.player,
      W = this.world,
      cam = p.camera,
      looked = Math.abs(input.lookX) + Math.abs(input.lookY) > 0.0005;
    p.sinceLook = looked ? 0 : p.sinceLook + dt;
    p.lookOff = wrap((p.lookOff || 0) - input.lookX);
    p.lookUp = clamp((p.lookUp || 0) - input.lookY, -0.7, 0.35);
    if (p.sinceLook > 1.6 && Math.abs(v.u) > 1) {
      p.lookOff *= Math.exp(-2.6 * dt);
      p.lookUp *= Math.exp(-2.6 * dt);
    }
    v.zoom = clamp((v.zoom || 1) * (1 + input.zoom), 0.55, 1.8);
    input.lookX = input.lookY = input.zoom = 0;
    const sp = Math.hypot(v.vx, v.vz),
      move = sp > 3 && v.u > 0 ? Math.atan2(v.vx, v.vz) : v.yaw,
      back = wrap(v.yaw + wrap(move - v.yaw) * 0.35);
    p.camYaw2 =
      p.camYaw2 == null || p.camCar !== v ? back : wrap(p.camYaw2 + wrap(back - p.camYaw2) * (1 - Math.exp(-(v.type === 'boat' ? 2.2 : 5.5) * dt)));
    p.camCar = v;
    const yaw = p.camYaw2 + p.lookOff,
      pitch = (v.type === 'boat' ? -0.16 : -0.13) + p.lookUp,
      D = v.cam * v.zoom * (1 + sp * 0.004),
      cy = Math.cos(pitch),
      oy = v.y + v.eye,
      dx = -Math.sin(yaw) * cy,
      dy = -Math.sin(pitch),
      dz = -Math.cos(yaw) * cy;
    let hit = D;
    if (v.type !== 'boat')
      for (let d = v.half; d <= D; d += 0.3) {
        const x = v.x + dx * d,
          z = v.z + dz * d,
          y = oy + dy * d;
        if (W.sdf(W.building, x, z) > -0.3 || W.booth(x, z) || y < W.ground(x, z) + 0.25 || (W.roof && W.roof(x, z, y))) {
          hit = Math.max(1.6, d - 0.35);
          break;
        }
      }
    v.camD = v.camD == null || hit < v.camD ? hit : lerp(v.camD, hit, 1 - Math.exp(-3 * dt));
    cam.setPosition(v.x + dx * v.camD, oy + dy * v.camD, v.z + dz * v.camD);
    cam.lookAt(v.x + Math.sin(yaw) * 2, oy + (v.type === 'boat' ? 1 : 0.1), v.z + Math.cos(yaw) * 2);
    cam.camera.fov = p.fov = lerp(p.fov || 58, 58 + clamp(sp * 0.32, 0, 17), 1 - Math.exp(-3 * dt));
    p.camYaw = yaw;
    p.look = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const on = v.type === 'car' && this.dim > 0.15;
    if (this.lamp.enabled !== on) this.lamp.enabled = on;
    if (on) {
      this.lamp.light.intensity = 26 * this.dim;
      this.lamp.setPosition(v.x + Math.sin(v.yaw) * (v.half - 0.2), v.y + 0.75, v.z + Math.cos(v.yaw) * (v.half - 0.2));
      this.lamp.setEulerAngles(-88 + v.pitch * DEG + 4, 0, 0);
      const q = new pc.Quat().setFromEulerAngles(0, v.yaw * DEG, 0),
        t = new pc.Quat().setFromEulerAngles(-82, 0, 0);
      this.lamp.setRotation(q.mul(t));
    }
  }
}
