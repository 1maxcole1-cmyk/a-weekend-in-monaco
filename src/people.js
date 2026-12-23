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

const GAIT = new Set(['walk', 'stroll', 'run', 'brisk', 'brisk2', 'jog', 'sprint', 'cool', 'fwalk', 'fstroll', 'fbrisk']);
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
    this.mix = this.prev && fade ? 0 : 1;
    this.fade = fade;
    this.locked = this.prev && GAIT.has(name) && GAIT.has(this.prev.name); // keep the feet in step when a walk turns into a run
    if (this.locked) this.cur.t = ((this.prev.t % this.prev.c.length) / this.prev.c.length) * this.cur.c.length;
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
    if (this.prev) this.prev.t = this.locked ? ((this.cur.t % this.cur.c.length) / this.cur.c.length) * this.prev.c.length : this.prev.t + dt * rate;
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
  // sending a pose to the graphics card is the expensive part, so only do it when the pose has changed
  const person = { wrap, rig, model: e, fresh: true },
    skins = new Set(e.findComponents('render').flatMap((r) => r.meshInstances.map((mi) => mi.skinInstance).filter(Boolean)));
  for (const s of skins)
    for (const k of ['updateMatrices', 'updateMatrixPalette']) {
      const real = s[k].bind(s);
      s[k] = (a, b) => person.fresh && real(a, b);
    }
  for (const r of e.findComponents('render')) r.customAabb = new pc.BoundingBox(new pc.Vec3(0, 0.95, 0), new pc.Vec3(0.95, 1.15, 0.95)); // otherwise it is measured from 80 bones, every frame
  return person;
}

const WOMEN = new Set(['f1', 'f8', 'f17', 'f5', 'fp2', 'bf4', 'f3', 'f12', 'f15', 'fp1', 'bf3']);
const WALKERS = [
  'm16',
  'f8',
  'b2',
  'f1',
  'm12',
  'f17',
  'm3',
  'fp2',
  'f5',
  'bf4',
  'm06',
  'f3',
  'm10',
  'f12',
  'm14',
  'f15',
  'm01',
  'fp1',
  'bf3',
  'm16',
  'f8',
  'm12',
  'f3',
  'm06',
  'f17',
  'm14',
  'f12',
  'm01',
  'f5',
  'b2',
  'm10',
  'fp2',
  'bf4',
  'm3',
  'f1',
  'f15',
  'm16',
  'fp1',
  'm12',
  'f8',
];

// People out for a stroll. They walk between points that can see each other, so nobody walks through a wall, and the
// same few dozen always turn up wherever you are
export class Crowd {
  constructor(app, world, people, nodes, fixed) {
    this.world = world;
    this.nodes = nodes;
    this.r = mulberry32(99);
    this.list = [];
    const r = this.r;
    const add = (who) => {
      const p = makePerson(people[who]);
      app.root.addChild(p.wrap);
      p.female = WOMEN.has(who);
      p.t = r() * 10;
      p.k = Math.floor(r() * 8);
      this.list.push(p);
      return p;
    };
    for (const s of fixed) {
      const p = add(s.who);
      p.fixed = true;
      p.wrap.setPosition(s.x, s.y, s.z);
      p.wrap.setEulerAngles(0, (s.yaw * 180) / Math.PI, 0);
      p.x = s.x;
      p.z = s.z;
      p.y = s.y;
      p.reach = s.reach || 75;
      p.seat = s.seat;
      p.seats = s.seats;
      p.rig.play((p.female && s.clip !== 'phone' ? 'f' : '') + s.clip, 0, r() * 12);
    }
    WALKERS.forEach((who) => {
      const p = add(who),
        g = r();
      p.gait = g < 0.3 ? 'stroll' : g < 0.62 ? 'walk' : g < 0.86 ? 'brisk' : p.female ? 'walk' : 'cool';
      p.scale = 0.95 + r() * 0.09;
      p.wrap.setLocalScale(p.scale, p.scale, p.scale);
      p.yaw = r() * 6.28;
      p.x = p.z = 1e6;
    });
    this.walkers = this.list.filter((p) => !p.fixed);
  }

  next(p) {
    const L = p.at.links;
    if (!L.length) {
      p.goal = p.at;
      return;
    }
    let best = null,
      bs = -1e9;
    for (const [n, crossing] of L) {
      const a = Math.atan2(n.x - p.x, n.z - p.z),
        turn = Math.abs(((((a - p.yaw + Math.PI) % 6.28319) + 6.28319) % 6.28319) - Math.PI),
        s = -turn * 1.2 + this.r() * 2 - (n === p.last ? 3 : 0) - (crossing ? 1.5 : 0);
      if (s > bs) {
        bs = s;
        best = n;
      }
    }
    p.last = p.at;
    p.goal = best;
  }

  arrive(p, player, first) {
    // step in somewhere nearby where you aren't looking
    for (let k = 0; k < 30; k++) {
      const n = this.nodes[Math.floor(this.r() * this.nodes.length)],
        dx = n.x - player.x,
        dz = n.z - player.z,
        d = Math.hypot(dx, dz);
      if (d > 105 || d < (first ? 6 : 34) || (d > 60 && k < 20 && this.r() < 0.55)) continue;
      const seen = player.look && (dx * player.look.x + dz * player.look.z) / d > 0.55;
      if (!first && seen && d < 80 && k < 24) continue;
      p.x = n.x;
      p.z = n.z;
      p.y = null;
      p.at = n;
      p.yaw = this.r() * 6.28;
      this.next(p);
      return true;
    }
    return false;
  }

  // the people at the tables: when you walk on, they turn up on a terrace nearer to you
  reseat(p, player, first) {
    for (let k = 0; k < 24; k++) {
      const q = p.seats[Math.floor(this.r() * p.seats.length)],
        dx = q.x - player.x,
        dz = q.z - player.z,
        d = Math.hypot(dx, dz);
      if (q.taken || d > 58 || d < (first ? 3 : 14)) continue;
      if (!first && d < 45 && player.look && (dx * player.look.x + dz * player.look.z) / d > 0.55) continue;
      p.seat.taken = false;
      q.taken = true;
      p.seat = q;
      p.x = q.x;
      p.y = q.y;
      p.z = q.z;
      p.wrap.setPosition(q.x, q.y, q.z);
      p.wrap.setEulerAngles(0, (q.yaw * 180) / Math.PI, 0);
      return;
    }
  }

  update(dt, player, cam) {
    const first = !this.started && player.y != null;
    if (first) this.started = true;
    for (const p of this.list) {
      const dx = p.x - cam.x,
        dz = p.z - cam.z,
        d2 = dx * dx + dz * dz,
        reach = p.fixed ? Math.min(p.reach, 62) : 100,
        show = d2 < reach * reach,
        L = player.look,
        ahead = L ? dx * L.x + dz * L.z : 1,
        seen = !L || d2 < 90 || (ahead > 0 && Math.abs(dx * L.z - dz * L.x) < ahead * 1.35 + 3);
      if (p.wrap.enabled !== show) p.wrap.enabled = show;
      if (!show) {
        if (player.y != null) {
          if (!p.fixed) this.arrive(p, player, first);
          else if (p.seat) this.reseat(p, player, first);
        }
        continue;
      }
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
        for (const o of [player, ...this.walkers]) {
          if (o === p) continue;
          const ox = o.x - p.x,
            oz = o.z - p.z,
            od = Math.hypot(ox, oz);
          if (od > 2.4 || od < 1e-3) continue;
          const rel = turnTo(Math.atan2(ox, oz), p.yaw);
          if (Math.abs(rel) < 1.1) {
            want = p.yaw + (rel > 0 ? -0.9 : 0.9);
            if (od < 0.75) stop = true;
          }
        }
        for (const c of this.world.moving) {
          const ox = c.x - p.x,
            oz = c.z - p.z;
          if (ox * ox + oz * oz < 30 && c.fast && Math.abs(turnTo(Math.atan2(ox, oz), p.yaw)) < 1.2) stop = true;
        }
        p.yaw += clamp(turnTo(want, p.yaw), -2.4 * dt, 2.4 * dt);
        const g = (p.female ? 'f' : '') + p.gait,
          c = clip(g),
          v = stop ? 0 : c.speed * p.scale * 1.12;
        p.rig.play(stop ? (p.female ? 'fidle' : 'idle') : g, 0.3);
        p.rate = stop ? 1 : 1.12;
        p.x += Math.sin(p.yaw) * v * dt;
        p.z += Math.cos(p.yaw) * v * dt;
        if (d2 < 70 * 70) {
          const before = [p.x, p.z];
          [p.x, p.z] = this.world.collide(p.x, p.z, 0.3, this.world.ground(p.x, p.z));
          if (Math.hypot(p.x - before[0], p.z - before[1]) > 0.01) p.stuck = (p.stuck || 0) + dt;
          if (p.stuck > 3) {
            p.stuck = 0;
            this.next(p);
          }
        }
        const y = this.world.ground(p.x, p.z);
        p.y = p.y == null ? y : lerp(p.y, y, 1 - Math.exp(-12 * dt));
        if (seen) {
          p.wrap.setPosition(p.x, p.y, p.z);
          p.wrap.setEulerAngles(0, (p.yaw * 180) / Math.PI, 0);
        }
      }
      // only people near you cast shadows, and nobody bothers to move while they are out of sight
      const casts = d2 < (p.casts ? 28 * 28 : 24 * 24);
      if (casts !== p.casts) {
        p.casts = casts;
        for (const q of (p.renders = p.renders || p.wrap.findComponents('render'))) q.castShadows = casts;
      }
      const skip = d2 > 45 * 45 ? 4 : d2 > 24 * 24 ? 3 : p.fixed && d2 > 64 ? 2 : 1;
      p.acc = Math.min((p.acc || 0) + dt, 0.5);
      p.k++;
      p.fresh = seen && p.k % skip === 0;
      if (!p.fresh) continue;
      p.rig.update(p.acc, p.rate || 1);
      p.acc = 0;
    }
  }
}
const turnTo = (a, b) => ((((a - b + Math.PI) % 6.283185) + 6.283185) % 6.283185) - Math.PI;

// a web of points on every pavement, linked where the way between them is clear
export function walkWeb(world, box, keepClear) {
  const r = mulberry32(5),
    pts = [],
    grid = new Map(),
    C = 26,
    key = (x, z) => Math.floor(x / C) * 7919 + Math.floor(z / C),
    around = (x, z) => {
      const o = [];
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const g = grid.get(key(x + i * C, z + j * C));
          if (g) o.push(...g);
        }
      return o;
    };
  const ok = (x, z, m) => {
    if (
      world.sdf(world.land, x, z) < m + 0.5 ||
      world.sdf(world.building, x, z) > -m ||
      world.sdf(world.pool, x, z) > -m - 0.6 ||
      world.sdf(world.green, x, z) > 0
    )
      return false;
    const w = world.wallAt(x, z);
    return !(w != null && Math.abs(w) < m + 0.2) && keepClear.every((k) => Math.hypot(k[0] - x, k[1] - z) > k[2] + m);
  };
  for (let i = 0; i < 60000 && pts.length < 2600; i++) {
    const x = lerp(box[0], box[2], r()),
      z = lerp(box[1], box[3], r());
    if (!ok(x, z, 0.7) || world.sdf(world.road, x, z) > -0.8) continue;
    if (around(x, z).some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 30)) continue;
    const p = { x, z, links: [] };
    pts.push(p);
    const k = key(x, z);
    let g = grid.get(k);
    if (!g) grid.set(k, (g = []));
    g.push(p);
  }
  const clear = (a, b) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.ceil(d * 1.3);
    let road = 0,
      y = world.ground(a.x, a.z);
    for (let i = 1; i <= n; i++) {
      const x = lerp(a.x, b.x, i / n),
        z = lerp(a.z, b.z, i / n);
      if (!ok(x, z, 0.45)) return 0;
      const h = world.ground(x, z);
      if (Math.abs(h - y) > 0.5) return 0;
      y = h;
      if (world.sdf(world.road, x, z) > 0) road += d / n;
    }
    return road > 11 ? 0 : road > 0.4 ? 2 : 1;
  };
  for (const a of pts)
    for (const b of around(a.x, a.z)) {
      if (b === a || a.links.some((q) => q[0] === b)) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > 17) continue;
      const c = clear(a, b);
      if (c) {
        a.links.push([b, c === 2]);
        b.links.push([a, c === 2]);
      }
    }
  const seen = new Set(),
    out = [];
  for (const p of pts) {
    if (seen.has(p)) continue;
    const L = [p];
    seen.add(p);
    for (let i = 0; i < L.length; i++)
      for (const [q] of L[i].links)
        if (!seen.has(q)) {
          seen.add(q);
          L.push(q);
        }
    if (L.length > 9) out.push(...L);
  }
  return out;
}
