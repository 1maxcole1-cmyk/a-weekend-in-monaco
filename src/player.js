import * as pc from '../vendor/playcanvas.min.mjs';
import { clamp, lerp } from './kit.js';
import { AX, AY, AZ, clip, makePerson } from './people.js';

const TAU = Math.PI * 2,
  wrapAngle = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

// You. Walks, runs, jumps, swims, sits down and drinks coffee
export class Player {
  constructor(app, world, res, camera, input) {
    this.app = app;
    this.world = world;
    this.camera = camera;
    this.input = input;
    this.dressed = makePerson(res.player);
    this.trunks = makePerson(res.swim);
    for (const p of [this.dressed, this.trunks]) app.root.addChild(p.wrap);
    this.trunks.wrap.enabled = false;
    this.body = this.dressed;
    this.x = 0;
    this.z = 0;
    this.y = 0;
    this.vy = 0;
    this.speed = 0;
    this.yaw = 0;
    this.camYaw = 0;
    this.camPitch = -0.08;
    this.camDist = 3.7;
    this.dist = 3.7;
    this.state = 'walk';
    this.t = 0;
    this.swim = 0;
    this.lie = 0;
    this.stroke = 0;
    this.dry = 0;
    this.events = [];
    this.shoulder = 0.42;
    this.focusY = 1.5;
  }

  place(x, z, yaw) {
    this.state = 'walk';
    this.swim = 0;
    this.x = x;
    this.z = z;
    this.y = this.world.ground(x, z);
    this.yaw = this.camYaw = yaw;
  }
  emit(e) {
    this.events.push(e);
  }

  wear(p) {
    if (this.body === p) return;
    const c = this.body.rig.cur;
    this.body.wrap.enabled = false;
    this.body = p;
    p.wrap.enabled = true;
    if (c) p.rig.play(c.name, 0, c.t);
    if (this.cup) this.hold(this.cup);
  }

  hold(cup) {
    // put a cup in the right hand
    this.cup = cup;
    if (!cup) return;
    if (cup.parent) cup.parent.removeChild(cup);
    this.body.rig.byName['Bip01 R Hand'].addChild(cup);
    cup.setLocalPosition(0.105, -0.05, 0.02);
    cup.setLocalEulerAngles(0, 0, 0);
    this.steady = true;
  }

  // the level of the water you would fall into here, or null on dry land
  water(x = this.x, z = this.z) {
    const w = this.world;
    if (w.isPool(x, z)) return w.base(x, z) - 0.2;
    return w.isWater(x, z) ? 0 : null;
  }

  update(dt) {
    this.t += dt;
    if (this.state === 'drive') {
      // the garage moves you and the camera. All that is left is the body
      this.body.rig.update(dt, 1);
      this.garage.rider(this);
      if (this.cup && this.steady) this.level();
      return;
    }
    const i = this.input,
      looked = Math.abs(i.lookX) + Math.abs(i.lookY) > 0.0005;
    this.sinceLook = looked ? 0 : (this.sinceLook ?? 9) + dt;
    this.camYaw = wrapAngle(this.camYaw - i.lookX);
    this.camPitch = clamp(this.camPitch - i.lookY, -1.15, 0.75);
    this.camDist = clamp(this.camDist * (1 + i.zoom), 1.8, 9);
    const mx = i.x,
      mz = i.y,
      push = Math.min(1, Math.hypot(mx, mz));
    let want = null;
    if (push > 0.1) {
      // Pick a direction when a key goes down, then keep walking that way while the camera swings around behind you
      const combo = i.analog ? 'stick' : mx + ',' + mz;
      if (combo !== this.combo || i.analog) {
        this.combo = combo;
        this.heading = this.camYaw + Math.atan2(-mx, mz);
      } else this.heading -= i.lookX;
      want = this.heading;
      const off = wrapAngle(want - this.camYaw),
        lazy = i.analog ? 0.9 * Math.min(1, Math.abs(off)) : 2.7;
      if (this.sinceLook > 0.45 && this.state !== 'sit' && this.state !== 'ride') {
        this.follow = lerp(this.follow || 0, 1, 1 - Math.exp(-4 * dt));
        this.camYaw = wrapAngle(this.camYaw + off * (1 - Math.exp(-lazy * this.follow * dt)));
        this.camPitch = lerp(this.camPitch, this.state === 'swim' ? -0.2 : -0.1, 1 - Math.exp(-0.5 * dt));
      } else this.follow = 0;
    } else {
      this.combo = null;
      this.follow = 0;
    }
    i.lookX = i.lookY = i.zoom = 0;
    if (this.state === 'walk' || this.state === 'fall') this.walk(dt, push, want);
    else if (this.state === 'swim') this.swimming(dt, push, want);
    else if (this.state === 'sit') this.sitting(dt, push);
    else if (this.state === 'climb') this.climbing(dt);
    else if (this.state === 'ride') this.input.jump = false;
    const b = this.body;
    b.wrap.setPosition(this.x, this.y, this.z);
    b.wrap.setEulerAngles(0, (this.yaw * 180) / Math.PI, 0);
    b.rig.update(dt, this.rate || 1);
    this.pose(dt);
    if (this.cup && this.steady) this.level();
    this.look = { x: Math.sin(this.camYaw), z: Math.cos(this.camYaw) };
    this.view(dt);
  }

  walk(dt, push, want) {
    const w = this.world,
      i = this.input;
    this.going = push > 0.1 ? (this.going || 0) + dt : 0; // a stroll that turns into a jog if you keep going, or a sprint with Shift
    const top = this.hurtWalk ? (i.run ? 1.7 : 1.1) : i.run ? 6.6 : this.cup ? 2.3 : lerp(2.3, 3.7, clamp((this.going - 1.1) / 0.8, 0, 1)),
      goal = push > 0.1 ? top * Math.min(1, push * 1.1) : 0;
    this.speed += clamp(goal - this.speed, -15 * dt, 8.5 * dt);
    let turn = 0;
    if (want != null) {
      const d = wrapAngle(want - this.yaw);
      turn = clamp(d * 9, -9.5, 9.5) * dt;
      if (Math.abs(turn) > Math.abs(d)) turn = d;
      this.yaw = wrapAngle(this.yaw + turn);
      if (Math.abs(d) > 1.9 && this.speed > 1.5) this.speed *= 1 - 5 * dt;
    }
    this.lean = lerp(this.lean || 0, clamp((-turn / Math.max(dt, 1e-3)) * this.speed * 0.45, -11, 11), 1 - Math.exp(-7 * dt));
    this.tip = lerp(this.tip || 0, clamp((goal - this.speed) * 1.6, -5, 6), 1 - Math.exp(-6 * dt));
    const px = this.x,
      pz = this.z;
    let nx = px + Math.sin(this.yaw) * this.speed * dt,
      nz = pz + Math.cos(this.yaw) * this.speed * dt;
    [nx, nz] = w.collide(nx, nz, 0.32, this.y + 0.1);
    const moved = Math.hypot(nx - px, nz - pz);
    if (dt > 0 && this.speed > 0.5 && moved < this.speed * dt * 0.35) this.speed = Math.max(0.4, this.speed * (1 - 6 * dt));
    const here = w.ground(px, pz),
      ahead = w.ground(nx + Math.sin(this.yaw) * 0.25, nz + Math.cos(this.yaw) * 0.25);
    if (this.state === 'walk' && this.water(nx, nz) == null && ahead - here > 0.66) {
      nx = px;
      nz = pz;
      this.speed *= 0.5;
    } // too steep
    const e = this.bounds;
    if (e) {
      nx = clamp(nx, e.x0, e.x1);
      nz = clamp(nz, e.z0, e.z1);
    }
    this.x = nx;
    this.z = nz;
    const lake = this.water(),
      floor = lake == null ? w.ground(this.x, this.z) : -99;
    if (this.state === 'walk') {
      if (i.jump) {
        this.vy = 4.6;
        this.state = 'fall';
        this.emit('jump');
      } else if (floor < this.y - 0.7) {
        this.vy = 0;
        this.state = 'fall';
      } else this.y = lerp(this.y, floor, 1 - Math.exp(-16 * dt));
    }
    if (this.state === 'fall') {
      this.vy -= 12.5 * dt;
      this.y += this.vy * dt;
      if (lake != null && this.y < lake - 0.9) {
        this.splash(lake);
        return;
      }
      if (this.y <= floor) {
        this.y = floor;
        this.state = 'walk';
        this.emit('land');
      }
    }
    i.jump = false;
    const r = this.body.rig,
      s = this.speed,
      gait = (n, fade) => {
        r.play(n, fade);
        this.rate = s / clip(n).speed;
      };
    if (this.state === 'fall') {
      r.play('run', 0.15);
      this.rate = 0.25;
    } else if (s > (r.cur.name === 'sprint' ? 4.4 : 5)) gait('sprint', 0.25);
    else if (s > (r.cur.name === 'run' ? 2.6 : 2.9)) gait('run', 0.28);
    else if (s > (r.cur.name === 'brisk2' ? 1.2 : 1.5) && !this.hurtWalk) gait('brisk2', 0.25);
    else if (s > 0.15) gait(this.hurtWalk ? 'limp' : 'walk', 0.25);
    else {
      r.play('idle', 0.3);
      this.rate = 1;
    }
    if (s > 0.3 && this.state === 'walk') {
      this.step = (this.step || 0) + s * dt;
      if (this.step > (s > 4.8 ? 1.75 : s > 2.8 ? 1.1 : 0.9)) {
        this.step = 0;
        this.emit('step');
      }
    }
    if (this.body === this.trunks) {
      this.dry += dt;
      if (this.dry > 5) this.wear(this.dressed);
    }
  }

  // up in the big wheel
  ride(cabin) {
    this.state = 'ride';
    this.cabin = cabin;
    this.speed = 0;
    this.body.rig.play('sit', 0.3);
    this.rate = 1;
    this.camDist = 3.4;
    this.emit('sit');
  }
  leave(x, z, yaw) {
    this.state = 'walk';
    this.cabin = null;
    this.place(x, z, yaw);
    this.sy = null;
    this.emit('stand');
  }

  splash(level) {
    this.level0 = level;
    this.state = 'swim';
    this.swim = 0;
    this.dip = Math.min(1.4, Math.abs(this.vy) * 0.2);
    this.vy = 0;
    this.dry = 0;
    this.emit(this.world.isPool(this.x, this.z) ? 'splash-pool' : 'splash');
    if (this.cup) {
      this.cup.destroy();
      this.cup = null;
      this.emit('cup-lost');
    }
    this.wear(this.trunks);
    this.body.rig.play('idle', 0);
  }

  swimming(dt, push, want) {
    const w = this.world,
      i = this.input,
      goal = push > 0.1 ? (i.run ? 2.7 : 1.7) : 0;
    this.swim += dt;
    this.speed += clamp(goal - this.speed, -1.6 * dt, 1.8 * dt);
    if (want != null) this.yaw += clamp(wrapAngle(want - this.yaw), -2.8 * dt, 2.8 * dt);
    let nx = this.x + Math.sin(this.yaw) * this.speed * dt,
      nz = this.z + Math.cos(this.yaw) * this.speed * dt;
    [nx, nz] = w.collide(nx, nz, 0.45, -1);
    const pool = this.level0 !== 0,
      f = (x, z) => (pool ? w.sdf(w.pool, x, z) : -w.sdf(w.land, x, z)),
      d = f(nx, nz);
    if (d < 0.5) {
      const e = 0.5,
        gx = f(nx + e, nz) - f(nx - e, nz),
        gz = f(nx, nz + e) - f(nx, nz - e),
        l = Math.hypot(gx, gz) || 1;
      nx += (gx / l) * (0.5 - d);
      nz += (gz / l) * (0.5 - d);
    }
    const lim = this.bounds;
    if (lim) {
      nx = clamp(nx, lim.x0, lim.x1);
      nz = clamp(nz, lim.z0, lim.z1);
    }
    this.x = nx;
    this.z = nz;
    this.dip = Math.max(0, this.dip - dt * 1.5);
    this.lie = lerp(this.lie, clamp((this.speed - 0.25) / 0.6, 0, 1), 1 - Math.exp(-4 * dt));
    this.stroke += dt * (1.6 + this.speed * 1.9);
    this.y = this.level0 - this.dip + Math.sin(this.t * 1.7) * 0.03;
    this.body.rig.play('idle', 0.4);
    this.rate = 0.6;
    this.exit = this.findExit();
    if (
      this.exit &&
      (i.jump ||
        (push > 0.5 &&
          this.speed < 0.35 &&
          this.swim > 1.2 &&
          Math.abs(wrapAngle(want - Math.atan2(this.exit.x - this.x, this.exit.z - this.z))) < 0.6 &&
          (this.wait = (this.wait || 0) + dt) > 0.5))
    )
      this.climbOut();
    i.jump = false;
  }

  // the nearest bit of dry land low enough to climb onto
  findExit() {
    const w = this.world;
    for (let d = 0.8; d < 2.2; d += 0.35)
      for (let a = 0; a < 16; a++) {
        const an = this.yaw + (a % 2 ? -1 : 1) * Math.ceil(a / 2) * (TAU / 16),
          x = this.x + Math.sin(an) * (d + 0.6),
          z = this.z + Math.cos(an) * (d + 0.6);
        if (this.water(x, z) != null || w.sdf(w.building, x, z) > -0.4) continue;
        const y = w.ground(x, z);
        if (y - this.level0 > 3.2) continue;
        const [cx, cz] = w.collide(x, z, 0.32, y);
        if (Math.hypot(cx - x, cz - z) > 0.05) continue;
        return { x, z, y };
      }
    return null;
  }

  climbOut() {
    const e = this.exit;
    if (!e) return;
    this.state = 'climb';
    this.wait = 0;
    this.ct = 0;
    this.from = { x: this.x, y: this.y, z: this.z, lie: this.lie };
    this.to = e;
    this.yaw = Math.atan2(e.x - this.x, e.z - this.z);
    this.speed = 0;
    this.emit('climb');
  }
  climbing(dt) {
    this.ct += dt / 1.1;
    const t = Math.min(1, this.ct),
      up = clamp(t / 0.65, 0, 1),
      over = clamp((t - 0.45) / 0.55, 0, 1),
      s = (v) => v * v * (3 - 2 * v);
    this.lie = this.from.lie * (1 - up);
    this.y = lerp(this.from.y - 1.35 * (1 - this.from.lie) * 0, this.to.y, s(up));
    this.x = lerp(this.from.x, this.to.x, s(over));
    this.z = lerp(this.from.z, this.to.z, s(over));
    this.swim = 1 - s(up);
    if (t >= 1) {
      this.state = 'walk';
      this.swim = 0;
      this.lie = 0;
      this.dry = 0;
      this.exit = null;
    }
  }

  sit(seat) {
    this.seat = seat;
    this.back = { x: this.x, z: this.z };
    this.state = 'sit';
    this.speed = 0;
    this.x = seat.x;
    this.z = seat.z;
    this.y = seat.y;
    this.yaw = seat.yaw;
    this.body.rig.play('sit', 0.5);
    this.rate = 1;
    this.stood = 0;
    this.emit('sit');
  }
  sitting(dt, push) {
    this.stood += dt;
    if (push > 0.4 && this.stood > 1) this.stand();
    this.input.jump = false;
  }
  stand() {
    this.state = 'walk';
    const s = this.seat,
      a = s.yaw - Math.PI / 2;
    let [x, z] = this.world.collide(s.x + Math.sin(a) * 0.55, s.z + Math.cos(a) * 0.55, 0.32, s.y);
    this.x = x;
    this.z = z;
    this.seat = null;
    this.body.rig.endOverlay();
    this.emit('stand');
  }

  sip() {
    const r = this.body.rig;
    r.overlay('drink', 'armR', 17.2);
    this.emit('sip');
  }

  // poses that no clip covers: carrying a cup, front crawl, treading water
  pose(dt) {
    const r = this.body.rig,
      m = this.body.model;
    if (this.state === 'swim' || (this.state === 'climb' && this.swim > 0.02)) {
      const L = this.lie,
        s = this.stroke,
        k = this.state === 'climb' ? this.swim : 1,
        U = 1 - L,
        pitch = lerp(10, 80, L) * k,
        a = (pitch * Math.PI) / 180,
        hip = 0.95;
      m.setLocalEulerAngles(pitch, 0, 0);
      m.setLocalPosition(0, lerp(-1.42, -hip * Math.cos(a) - 0.1, L) * k, -hip * Math.sin(a) * L * k);
      const roll = Math.sin(s) * 24 * L;
      r.twist('Bip01 Spine', AY, roll);
      r.twist('Bip01 Neck', AX, -34 * L);
      r.twist('Bip01 Head', AY, clamp(-Math.sin(s) * 60, -52, 10) * L);
      for (const [n, side, ph] of [
        ['L', 1, 0],
        ['R', -1, Math.PI],
      ]) {
        const w = s + ph,
          turn = ((-w * 180) / Math.PI) % 360,
          reach = Math.sin(w); // the arms go round like a windmill
        r.twist(`Bip01 ${n} UpperArm`, AZ, side * lerp(-52 - Math.sin(this.t * 2.4) * 14, 6, L));
        r.twist(`Bip01 ${n} UpperArm`, AX, lerp(-34 + Math.cos(this.t * 2.4 + ph) * 16, turn, L));
        r.twist(`Bip01 ${n} Forearm`, AX, lerp(-26, 0, L));
        if (L > 0.3) r.twist(`Bip01 ${n} Forearm`, AZ, side * Math.max(0, -reach) * 30 * L);
        const kick = Math.sin(s * 3 + ph);
        r.twist(`Bip01 ${n} Thigh`, AX, lerp(-34 + Math.sin(this.t * 3 + ph) * 24, kick * 15, L));
        r.twist(`Bip01 ${n} Calf`, AX, lerp(44 + Math.sin(this.t * 3 + ph + 1) * 24, 10 + kick * 10, L));
        r.twist(`Bip01 ${n} Foot`, AX, lerp(20, 46, L));
      }
    } else {
      m.setLocalEulerAngles(this.state === 'walk' ? this.tip || 0 : 0, 0, this.state === 'walk' ? this.lean || 0 : 0);
      m.setLocalPosition(0, 0, 0);
      if (this.state === 'fall' && this.vy < -1)
        for (const [n, side] of [
          ['L', 1],
          ['R', -1],
        ])
          r.twist(`Bip01 ${n} UpperArm`, AZ, side * 60 * Math.min(1, -this.vy / 5));
    }
    if (this.cup && !(r.over && r.over.c === clip('drink'))) {
      this.carry = Math.min(1, (this.carry || 0) + dt * 3);
      const c = this.carry;
      r.twist('Bip01 R UpperArm', AX, -14 * c);
      r.twist('Bip01 R Forearm', AX, -74 * c);
    } else if (!this.cup) this.carry = 0;
  }

  level() {
    const c = this.cup,
      y = (this.yaw * 180) / Math.PI,
      o = this.body.rig.over,
      tip = o && !o.out ? clamp((c.getPosition().y - this.y - (this.state === 'sit' ? 0.98 : 1.32)) * 260, 0, 48) : 0;
    c.setEulerAngles(0, y, 0);
    if (tip) c.rotateLocal(-tip, 0, 0);
  }

  // a knock you can feel
  wobble(dt) {
    const k = this.shake * this.shake * 5;
    this.camera.rotateLocal(Math.sin(this.t * 41) * k * 0.5, Math.sin(this.t * 33 + 1) * k * 0.5, Math.sin(this.t * 47 + 2) * k);
    this.shake = Math.max(0, this.shake - dt * 1.7);
  }

  // third person camera that stays out of walls
  view(dt) {
    const w = this.world,
      c = this.camera,
      ride = this.state === 'ride',
      sit = this.state === 'sit' || ride,
      wet = this.state === 'swim' || this.state === 'climb',
      fy = sit ? 1.12 : wet ? 0.55 : 1.52;
    this.focusY = lerp(this.focusY, fy, 1 - Math.exp(-5 * dt));
    this.sy = this.sy == null || ride ? this.y : lerp(this.sy, this.y, 1 - Math.exp(-10 * dt));
    const cy = Math.cos(this.camPitch),
      dir = [-Math.sin(this.camYaw) * cy, -Math.sin(this.camPitch), -Math.cos(this.camYaw) * cy],
      sh = wet ? 0 : this.shoulder,
      fx = this.x - Math.cos(this.camYaw) * sh,
      fz = this.z + Math.sin(this.camYaw) * sh,
      oy = this.sy + this.focusY;
    let D = this.camDist * (this.speed > 3 ? 1.12 : 1),
      hit = D;
    for (let d = 0.3; d <= D; d += 0.18) {
      const x = fx + dir[0] * d,
        z = fz + dir[2] * d,
        y = oy + dir[1] * d;
      if (
        (!ride && (w.sdf(w.building, x, z) > -0.28 || w.booth(x, z) || (w.roof && w.roof(x, z, y)))) ||
        y < (this.water(x, z) == null ? w.ground(x, z) : this.water(x, z)) + 0.16
      ) {
        hit = Math.max(0.45, d - 0.2);
        break;
      }
    }
    this.dist = hit < this.dist ? hit : lerp(this.dist, hit, 1 - Math.exp(-4 * dt));
    const d = this.dist;
    c.setPosition(fx + dir[0] * d, oy + dir[1] * d, fz + dir[2] * d);
    c.lookAt(fx, oy, fz);
    if (this.shake > 0.01) this.wobble(dt);
    c.camera.fov = this.fov = lerp(this.fov || 58, this.speed > 4.8 ? 65 : 58, 1 - Math.exp(-3 * dt));
  }
}
