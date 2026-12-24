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

const GAIT = new Set([
  'walk',
  'walk2',
  'stroll',
  'run',
  'brisk',
  'brisk2',
  'jog',
  'sprint',
  'cool',
  'limp',
  'fwalk',
  'fwalk2',
  'fproud',
  'fstroll',
  'fbrisk',
]);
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
  e.setLocalEulerAngles(0, 0, 0); // and they arrive a quarter turn off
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
