import * as pc from '../vendor/playcanvas.min.mjs';
import { clamp, lerp, mulberry32 } from './kit.js';

// Animation: every clip is a table of bone rotations. A rig blends between clips and can play a second one on part of the body
let CLIPS = null,
  BONES = null;

export async function loadClips(base) {
  const [meta, bin] = await Promise.all([fetch(base + 'anims.json').then((r) => r.json()), fetch(base + 'anims.bin').then((r) => r.arrayBuffer())]);
  BONES = meta.bones;
  CLIPS = {};
  const nb = BONES.length;
  for (const c of meta.clips)
    CLIPS[c.n] = {
      frames: c.f,
      fps: c.fps,
      speed: c.v,
      rot: new Int16Array(bin, c.o, c.f * nb * 4),
      hip: new Int16Array(bin, c.o + c.f * nb * 8, c.f * 3),
      length: (c.f - 1) / c.fps,
    };
}
export const clip = (n) => CLIPS[n];

const UPPER = /Spine|Neck|Head|Clavicle|Arm|Forearm|Hand|Finger/,
  ARM_R = /R (Clavicle|UpperArm|Forearm|Hand|Finger)/;

export class Rig {
  constructor(entity) {
    this.entity = entity;
    this.bones = BONES.map((n) => entity.findByName(n));
    this.byName = Object.fromEntries(BONES.map((n, i) => [n, this.bones[i]]));
    this.hip = this.bones[0];
    this.hipRest = this.hip.getLocalPosition().clone();
    this.cur = null;
    this.prev = null;
    this.mix = 1;
    this.fade = 0.25;
    this.over = null;
    this.q = new Float32Array(BONES.length * 4);
    this.p = new Float32Array(3);
    this.masks = { upper: BONES.map((n) => UPPER.test(n)), armR: BONES.map((n) => ARM_R.test(n)) };
    this.base = CLIPS.idle.hip[1] / 1000;
  }

  play(name, fade = 0.25, t = 0) {
    if (this.cur && this.cur.name === name) return;
    this.prev = this.cur;
    this.cur = { name, c: CLIPS[name], t };
    this.mix = this.prev ? 0 : 1;
    this.fade = fade;
  }
  overlay(name, mask, t = 0) {
    this.over = name ? { c: CLIPS[name], t, mask: this.masks[mask], w: 0, out: false, hold: false } : null;
  }
  endOverlay() {
    if (this.over) this.over.out = true;
  }

  sample(s, w, mask) {
    // add clip s into the pose with weight w
    const { c, t } = s,
      f = (((t % c.length) + c.length) % c.length) * c.fps,
      i = Math.min(c.frames - 2, Math.floor(f)),
      k = f - i,
      nb = BONES.length,
      R = c.rot,
      q = this.q;
    for (let b = 0; b < nb; b++) {
      if (mask && !mask[b]) continue;
      const a = (i * nb + b) * 4,
        d = a + nb * 4,
        o = b * 4;
      let x = lerp(R[a], R[d], k),
        y = lerp(R[a + 1], R[d + 1], k),
        z = lerp(R[a + 2], R[d + 2], k),
        v = lerp(R[a + 3], R[d + 3], k);
      const l = 1 / Math.hypot(x, y, z, v);
      x *= l;
      y *= l;
      z *= l;
      v *= l;
      if (w >= 1) {
        q[o] = x;
        q[o + 1] = y;
        q[o + 2] = z;
        q[o + 3] = v;
        continue;
      }
      const s2 = q[o] * x + q[o + 1] * y + q[o + 2] * z + q[o + 3] * v < 0 ? -w : w,
        u = 1 - w;
      q[o] = q[o] * u + x * s2;
      q[o + 1] = q[o + 1] * u + y * s2;
      q[o + 2] = q[o + 2] * u + z * s2;
      q[o + 3] = q[o + 3] * u + v * s2;
      const m = 1 / (Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]) || 1);
      q[o] *= m;
      q[o + 1] *= m;
      q[o + 2] *= m;
      q[o + 3] *= m;
    }
    if (!mask)
      for (let a = 0; a < 3; a++) {
        const h = lerp(c.hip[i * 3 + a], c.hip[i * 3 + 3 + a], k) / 1000;
        this.p[a] = w >= 1 ? h : lerp(this.p[a], h, w);
      }
  }

  update(dt, rate = 1) {
    if (!this.cur) return;
    this.cur.t += dt * rate;
    if (this.prev) this.prev.t += dt * rate;
    if (this.mix < 1) this.mix = Math.min(1, this.mix + (this.fade ? dt / this.fade : 1));
    if (this.prev && this.mix < 1) {
      this.sample(this.prev, 1);
      this.sample(this.cur, this.mix * this.mix * (3 - 2 * this.mix));
    } else {
      this.prev = null;
      this.sample(this.cur, 1);
    }
    const o = this.over;
    if (o) {
      if (!o.hold) o.t += dt;
      o.w = clamp(o.w + (dt / 0.35) * (o.out ? -1 : 1), 0, 1);
      this.sample(o, o.w * o.w * (3 - 2 * o.w), o.mask);
      if (o.out && o.w <= 0) this.over = null;
    }
    const k = this.hipRest.y / this.base,
      q = this.q;
    this.hip.setLocalPosition(this.p[0] * k, this.p[1] * k, this.p[2] * k);
    for (let b = 0; b < BONES.length; b++) if (this.bones[b]) this.bones[b].setLocalRotation(q[b * 4], q[b * 4 + 1], q[b * 4 + 2], q[b * 4 + 3]);
  }

  // turn a bone around one of the body's own axes, on top of the clip
  twist(name, axis, degrees) {
    const b = this.byName[name];
    if (!b) return;
    const root = this.entity.getRotation(),
      a = root.transformVector(axis, TV);
    TQ.setFromAxisAngle(a, degrees);
    TQ.mul(b.getRotation());
    b.setRotation(TQ);
  }
}
const TQ = new pc.Quat(),
  TV = new pc.Vec3();
export const AX = new pc.Vec3(1, 0, 0),
  AY = new pc.Vec3(0, 1, 0),
  AZ = new pc.Vec3(0, 0, 1);

export function loadPerson(app, url) {
  return new Promise((ok, no) => {
    const a = new pc.Asset(url, 'container', { url });
    a.on('load', () => ok(a.resource));
    a.on('error', no);
    app.assets.add(a);
    app.assets.load(a);
  });
}

export function makePerson(res) {
  const wrap = new pc.Entity('person'),
    e = res.instantiateRenderEntity({ castShadows: true, receiveShadows: true });
  wrap.addChild(e);
  e.setLocalPosition(0, 0, 0);
  e.setLocalScale(1, 1, 1); // the models are already in metres
  for (const r of e.findComponents('render'))
    for (const mi of r.meshInstances) {
      const m = mi.material;
      if (m._fixed) continue;
      m._fixed = 1;
      m.gloss = 0.16;
      m.glossMap = null;
      m.metalness = 0;
      m.metalnessMap = null;
      if (/opacity/.test(m.name)) {
        m.alphaTest = 0.35;
        m.cull = pc.CULLFACE_NONE;
        m.twoSidedLighting = true;
        m.blendType = pc.BLEND_NONE;
        m.alphaToCoverage = true;
      }
      m.update();
    }
  const rig = new Rig(e);
  rig.play('idle', 0);
  rig.update(0); // stand up straight before anyone sees them
  return { wrap, rig, model: e };
}

// People out for a stroll. They walk between points that can see each other, so nobody walks through a wall
export class Crowd {
  constructor(app, world, people, nodes, seated) {
    this.world = world;
    this.nodes = nodes;
    this.r = mulberry32(99);
    this.list = [];
    this.app = app;
    const r = this.r;
    const add = (res, female) => {
      const p = makePerson(res);
      app.root.addChild(p.wrap);
      p.female = female;
      p.t = r() * 10;
      this.list.push(p);
      return p;
    };
    for (const s of seated) {
      const p = add(people[s.who], s.who[0] === 'f' || s.who === 'bf4');
      p.fixed = true;
      p.wrap.setPosition(s.x, s.y, s.z);
      p.wrap.setEulerAngles(0, (s.yaw * 180) / Math.PI, 0);
      p.x = s.x;
      p.z = s.z;
      p.rig.play((p.female && s.clip !== 'phone' ? 'f' : '') + s.clip, 0, r() * 12);
    }
    const walkers = ['m16', 'f8', 'b2', 'f1', 'm12', 'f17', 'm3', 'fp2', 'f5', 'bf4', 'm16', 'f8', 'm12', 'f1', 'b2', 'f17'];
    walkers.forEach((who, i) => {
      const p = add(people[who], who[0] === 'f' || who === 'bf4'),
        n = nodes[Math.floor((i / walkers.length) * nodes.length)];
      p.x = n.x;
      p.z = n.z;
      p.at = n;
      p.yaw = r() * 6.28;
      p.pick = 0;
      p.gait = r() < 0.45 ? 'stroll' : 'walk';
      p.scale = 0.96 + r() * 0.08;
      p.wrap.setLocalScale(p.scale, p.scale, p.scale);
      this.next(p);
    });
  }

  next(p) {
    const L = p.at.links;
    if (!L.length) {
      p.goal = p.at;
      return;
    }
    let best = null,
      bs = -1e9;
    for (const n of L) {
      const a = Math.atan2(n.x - p.x, n.z - p.z),
        turn = Math.abs(((a - p.yaw + 9.42) % 6.283) - 3.14159),
        s = -turn * 1.2 + this.r() * 2 - (n === p.last ? 3 : 0);
      if (s > bs) {
        bs = s;
        best = n;
      }
    }
    p.last = p.at;
    p.goal = best;
    p.off = (this.r() - 0.5) * 1.6;
  }

  update(dt, player, cam) {
    for (const p of this.list) {
      const dx = p.x - cam.x,
        dz = p.z - cam.z,
        d2 = dx * dx + dz * dz,
        show = d2 < 150 * 150;
      if (p.wrap.enabled !== show) p.wrap.enabled = show;
      if (!show && p.fixed) continue;
      p.t += dt;
      let rate = 1;
      if (!p.fixed) {
        const gx = p.goal.x - p.x,
          gz = p.goal.z - p.z,
          gd = Math.hypot(gx, gz);
        if (gd < 1.2) {
          p.at = p.goal;
          this.next(p);
        }
        let want = Math.atan2(gx, gz),
          stop = false;
        for (const o of [player, ...this.list]) {
          if (o === p) continue;
          const ox = o.x - p.x,
            oz = o.z - p.z,
            od = Math.hypot(ox, oz);
          if (od > 2.4 || od < 1e-3) continue;
          const a = Math.atan2(ox, oz),
            rel = ((a - p.yaw + 9.42478) % 6.28319) - 3.14159;
          if (Math.abs(rel) < 1.1) {
            want = p.yaw + (rel > 0 ? -0.9 : 0.9);
            if (od < 0.75) stop = true;
          }
        }
        const turn = ((want - p.yaw + 9.42478) % 6.28319) - 3.14159;
        p.yaw += clamp(turn, -2.4 * dt, 2.4 * dt);
        const g = (p.female ? 'f' : '') + p.gait,
          c = clip(g),
          v = stop ? 0 : c.speed * p.scale;
        p.rig.play(stop ? (p.female ? 'fidle' : 'idle') : g, 0.3);
        p.x += Math.sin(p.yaw) * v * dt;
        p.z += Math.cos(p.yaw) * v * dt;
        if (d2 < 90 * 90) [p.x, p.z] = this.world.collide(p.x, p.z, 0.3, this.world.ground(p.x, p.z));
        const y = this.world.ground(p.x, p.z);
        p.y = p.y == null ? y : lerp(p.y, y, 1 - Math.exp(-12 * dt));
        p.wrap.setPosition(p.x, p.y, p.z);
        p.wrap.setEulerAngles(0, (p.yaw * 180) / Math.PI, 0);
      }
      if (!show) continue;
      const skip = d2 > 60 * 60 ? 4 : d2 > 25 * 25 ? 2 : 1;
      p.acc = (p.acc || 0) + dt;
      p.k = (p.k || 0) + 1;
      if (p.k % skip) continue;
      p.rig.update(p.acc, rate);
      p.acc = 0;
    }
  }
}

// a web of points on the pavements around the harbor, linked where the way between them is clear
export function walkWeb(world, box, start, keepClear) {
  const r = mulberry32(5),
    pts = [],
    ok = (x, z, m) =>
      world.sdf(world.land, x, z) > m + 0.5 &&
      world.sdf(world.building, x, z) < -m &&
      world.sdf(world.pool, x, z) < -m - 0.6 &&
      world.sdf(world.green, x, z) < 0 &&
      keepClear.every((k) => Math.hypot(k[0] - x, k[1] - z) > k[2]);
  for (let i = 0; i < 9000 && pts.length < 420; i++) {
    const x = lerp(box[0], box[2], r()),
      z = lerp(box[1], box[3], r());
    if (!ok(x, z, 1) || world.sdf(world.road, x, z) > -1 || world.base(x, z) > 9) continue;
    if (pts.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 49)) continue;
    pts.push({ x, z, links: [] });
  }
  const clear = (a, b) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.ceil(d);
    let road = 0;
    for (let i = 0; i <= n; i++) {
      const x = lerp(a.x, b.x, i / n),
        z = lerp(a.z, b.z, i / n);
      if (!ok(x, z, 0.5)) return false;
      if (world.sdf(world.road, x, z) > -0.3 && ++road > 0) return false;
    }
    return true;
  };
  for (let i = 0; i < pts.length; i++)
    for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i],
        b = pts[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) < 24 && clear(a, b)) {
        a.links.push(b);
        b.links.push(a);
      }
    }
  // keep the ones connected to a good number of others
  const seen = new Set(),
    out = [];
  for (const p of pts) {
    if (seen.has(p)) continue;
    const L = [p];
    seen.add(p);
    for (let i = 0; i < L.length; i++)
      for (const q of L[i].links)
        if (!seen.has(q)) {
          seen.add(q);
          L.push(q);
        }
    if (L.length > 7) out.push(...L);
  }
  return out.sort((a, b) => Math.hypot(a.x - start[0], a.z - start[1]) - Math.hypot(b.x - start[0], b.z - start[1])).slice(0, 150);
}
