import * as pc from '../vendor/playcanvas.min.mjs';
import { clamp, lerp } from './kit.js';
import { makeF1, TEAMS } from './formula.js';

// Sunday. Three laps of the real streets against nineteen others, with a man in a commentary box losing his mind
export const RADIO = {
  check: 'Radio check, Maddox. Loud and clear.',
  start: 'Clutch in. Watch the lights. Good luck.',
  ahead: "Car ahead is slow out of the hairpin. That's your chance.",
  behind: 'Car right behind you. Cover the inside.',
  clear: 'Clear behind. Head down, nice and tidy.',
  wall: "Careful! That was the wall. You've still got four wheels.",
  wall2: 'Bit of damage. Nothing broken. Keep going.',
  last: 'Last lap, last lap. Bring it home.',
  win: "P one! P one! You've won it! Oh, you beauty! You've won Monaco!",
  pod: "That's a podium, mate. Brilliant job. Brilliant.",
  ok: "Good points. Good drive. We'll take that.",
  bad: 'Not our day. Chin up. We go again.',
  wrong: "You're going the wrong way, Maddox. Turn it round.",
  p3: "We're in the podium places. Keep it clean.",
  lead: "That's the lead. That is the lead. Stay calm.",
};
const LAPS = 3,
  TOP = 84, // metres a second, about 300 km/h
  DEG = 180 / Math.PI,
  PRIZE = [1000000, 500000, 250000],
  $ = (id) => document.getElementById(id),
  wrap = (a) => ((((a + Math.PI) % 6.283185307) + 6.283185307) % 6.283185307) - Math.PI,
  any = (L) => L[Math.floor(Math.random() * L.length)],
  nth = (n) => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'),
  grip = (v) => 21 + 0.0125 * v * v, // the wings press harder the faster you go
  brakes = (v) => 24 + 0.28 * v,
  shove = (v) => 15.5 * (1 - Math.pow(clamp(v / TOP, 0, 1), 1.8));

export class Race {
  constructor(c) {
    Object.assign(this, c);
    this.on = false;
    this.help = true;
    this.cars = [];
    this.study();
    addEventListener('keydown', (e) => {
      if (!this.on) return;
      if (e.code === 'KeyH' && this.phase === 'race') {
        this.help = !this.help;
        this.hud.toast(this.help ? 'Driving help on.' : 'Driving help off. You are on your own.');
      } else if (e.code === 'KeyC') this.close = !this.close;
      else if (e.code === 'KeyR' && this.phase === 'race') this.recover();
      else if (e.code === 'Escape' && this.phase !== 'done') this.leave(false);
      else if ((e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') && this.phase === 'intro') this.t = Math.max(this.t, 17.2);
    });
    $('result').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.do === 'again') this.play.fade(() => this.start(), 500);
      else this.leave(true);
    });
  }

  // work out the quick way round, and how fast every bit of it can be taken
  study() {
    const L = this.lap,
      n = L.n,
      [left, right] = this.circuit.off,
      o = [...L.line],
      px = (i) => L.pts[i][0] - L.tan[i][1] * o[i],
      pz = (i) => L.pts[i][1] + L.tan[i][0] * o[i];
    for (const [m, times] of [
      [10, 60],
      [6, 90],
      [3, 120],
      [1, 60],
    ])
      for (let k = 0; k < times; k++)
        for (let i = 0; i < n; i++) {
          const a = (i - m + n) % n,
            b = (i + m) % n,
            x = (px(a) + px(b)) / 2,
            z = (pz(a) + pz(b)) / 2,
            want = (x - L.pts[i][0]) * -L.tan[i][1] + (z - L.pts[i][1]) * L.tan[i][0];
          o[i] = clamp(lerp(o[i], want, 0.5), -(Math.min(5.6, left[i]) - 1.5), Math.min(5.6, right[i]) - 1.5);
        }
    this.line = o;
    this.path = o.map((_, i) => [px(i), pz(i)]);
    const P = this.path,
      ds = (this.ds = P.map((p, i) => Math.hypot(P[(i + 1) % n][0] - p[0], P[(i + 1) % n][1] - p[1]))),
      k = P.map((p, i) => {
        const a = P[(i - 2 + n) % n],
          b = P[(i + 2) % n],
          h1 = Math.atan2(p[0] - a[0], p[1] - a[1]),
          h2 = Math.atan2(b[0] - p[0], b[1] - p[1]);
        return Math.abs(wrap(h2 - h1)) / (Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 || 1);
      }).map((_, i, A) => (A[(i - 1 + n) % n] + A[i] * 2 + A[(i + 1) % n]) / 4),
      v = k.map((q) => Math.min(TOP, q > 0.0126 ? Math.sqrt(21 / (q - 0.0125)) : TOP));
    for (let r = 0; r < 2; r++)
      for (let i = n - 1; i >= 0; i--) {
        const w = v[(i + 1) % n];
        v[i] = Math.min(v[i], Math.sqrt(w * w + 2 * brakes(w) * 0.82 * ds[i]));
      }
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < n; i++) {
        const w = v[(i - 1 + n) % n];
        v[i] = Math.min(v[i], Math.sqrt(w * w + 2 * shove(w) * ds[(i - 1 + n) % n]));
      }
    this.v = v;
    this.time = v.reduce((s, q, i) => s + ds[i] / q, 0);
    // where the well-known corners are
    let hair = 0,
      hk = 0;
    k.forEach((q, i) => {
      const s = L.s[i];
      if (s > 900 && s < L.tunnel[0] && q > hk) {
        hk = q;
        hair = s;
      }
    });
    const f = (x, z) => (L.find(x, z, 5) || { s: 0 }).s;
    this.spots = [
      ['a_ste', 120],
      ['a_cas', f(300, -455) - 60],
      ['a_hair1', hair - 95, 'a_hair2', hair - 10],
      ['a_tun1', L.tunnel[0] - 30, 'a_tun2', L.tunnel[0] + 130],
      ['a_chic', L.tunnel[1] + 40],
      ['a_pool', f(-150, 45) - 60],
      ['a_ras', f(-128, 165) - 40],
    ];
    this.hair = hair;
  }

  // ---------- getting ready ----------
  start() {
    const W = this.world;
    this.was = this.was || { x: this.player.x, z: this.player.z };
    this.on = true;
    this.run = (this.run || 0) + 1;
    this.phase = 'intro';
    this.t = 0;
    this.clock = 0;
    this.lit = 0;
    this.said = new Map();
    this.quiet = 0;
    this.walls = 0;
    this.cam2 = null;
    this.result = null;
    this.best = 1e9;
    this.input.free = true;
    if (document.pointerLockElement) document.exitPointerLock();
    this.player.state = 'race';
    this.player.wear(this.player.dressed);
    this.player.dressed.wrap.enabled = false;
    if (this.player.cup) {
      this.player.cup.destroy();
      this.player.cup = null;
      this.hud.drink(null);
    }
    this.circuit.race(true);
    this.circuit.lamps(0);
    this.quietCity(true);
    document.body.classList.add('racing');
    $('result').classList.remove('show');
    if (!this.cars.length)
      for (let i = 0; i < 20; i++) {
        const team = i % 10,
          seat = Math.floor(i / 10),
          e = makeF1(this.app, team, seat);
        this.app.root.addChild(e);
        this.cars.push({ e, team, seat, name: TEAMS[team].drivers[seat].slice(3), color: TEAMS[team].c1, pace: TEAMS[team].pace - seat * 0.006 });
      }
    // the grid: quick ones at the front, you in sixth
    const me = (this.me = this.cars[0]),
      rest = this.cars.slice(1).sort((a, b) => b.pace - a.pace);
    rest.splice(5, 0, me);
    rest.forEach((c, i) => {
      const g = this.circuit.grid[i],
        p = this.lap.at(g.s);
      Object.assign(c, {
        grid: i,
        s: g.s,
        off: g.off,
        want: g.off,
        side: 0,
        v: 0,
        spin: 0,
        steer: 0,
        laps: 1,
        done: 0,
        lapAt: 0,
        keen: c.pace * 0.952 - i * 0.0006,
        react: 0.12 + Math.random() * 0.3,
        x: p.x + p.rx * g.off,
        z: p.z + p.rz * g.off,
        yaw: Math.atan2(p.tx, p.tz),
        vx: 0,
        vz: 0,
        y: null,
        pitch: 0,
        bank: 0,
        slide: 0,
        r: 0,
      });
      c.y = W.base(c.x, c.z);
      c.e.enabled = true;
      this.show(c, 0);
    });
    this.order = rest;
    this.pos = 6;
    this.sound.warm('a_in1', 'a_in3', 'a_in2', 'a_red', 'a_go', 'a_t1', 'r_start', 'r_check', 'a_ste', 'a_cas');
    this.eng = this.eng || this.sound.engine('f1');
    this.others = this.others || [0, 1, 2].map(() => this.sound.engine('ai'));
    this.gear = 1;
    this.hud.toast('');
    this.board();
  }
  // no traffic and nobody wandering about on the road
  quietCity(on) {
    for (const c of this.traffic.cars) {
      c.solid.skip = on;
      if (on) c.e.enabled = false;
    }
    if (on && this.traffic.be) this.traffic.be.enabled = false;
    for (const v of this.garage.list) {
      const near = this.lap.find(v.x, v.z, 1);
      if (on) {
        v.away = near && near.d < 7.5 && v.type !== 'boat';
        if (v.away) {
          v.solid.skip = true;
          v.e.enabled = false;
        }
      } else if (v.away) {
        v.solid.skip = false;
        v.e.enabled = true;
        v.away = false;
      }
    }
    for (const p of this.crowd.list) if (on && !p.fixed) p.wrap.enabled = false;
  }

  leave(toTown) {
    if (this.leaving) return;
    this.leaving = true;
    this.play.fade(() => {
      this.leaving = false;
      this.on = false;
      this.quietCity(false);
      this.circuit.race(false);
      for (const c of this.cars) c.e.enabled = false;
      if (this.eng) this.eng.stop();
      if (this.others) this.others.forEach((e) => e && e.stop());
      this.eng = this.others = null;
      this.sound.hush();
      this.sound.skid(0);
      document.body.classList.remove('racing');
      $('result').classList.remove('show');
      $('lights').classList.remove('show');
      $('radio').classList.remove('show');
      const p = this.player,
        f = this.circuit.pit[0].front;
      p.dressed.wrap.enabled = true;
      p.place(f[0] - Math.sin(this.circuit.pit[0].yaw) * 3.5, f[2] - Math.cos(this.circuit.pit[0].yaw) * 3.5, this.circuit.pit[0].yaw + Math.PI);
      p.sy = null;
      p.fov = 58;
      this.was = null;
      this.input.free = false;
      this.input.lock();
      if (toTown) this.wardrobe.wear('race');
      this.setTime(48 + 17.5);
      this.hud.speed(null);
      this.hud.toast(
        toTown
          ? this.pos === 1
            ? 'You won Monaco. Tonight, everything is on the house. Almost.'
            : 'Race done. The night is young.'
          : 'Back in town. The race will be there when you are ready.',
      );
      this.crowd.started = false;
    }, 700);
  }

  // ---------- voices ----------
  // the commentator. Louder news interrupts quieter news
  say(id, rank = 1, once = 0) {
    const last = this.said.get(id);
    if (last != null && (once || this.clock - last < 45)) return false;
    if (this.sound.speaking() && (this.rank || 0) >= rank) return false;
    if (this.quiet > 0 && rank < 3) return false;
    this.sound.hush();
    this.sound.voice(id, { tv: true, solo: true, gain: 1.35 });
    this.said.set(id, this.clock);
    this.rank = rank;
    this.quiet = 1.2;
    this.silence = 0;
    return true;
  }
  radio(id, rank = 2) {
    const last = this.said.get('r' + id);
    if (last != null && this.clock - last < 40) return;
    if (this.sound.speaking() && (this.rank || 0) >= rank) return;
    this.sound.hush();
    this.sound.voice('r_' + id, { radio: true, solo: true, gain: 1.7 });
    this.said.set('r' + id, this.clock);
    this.rank = rank;
    this.quiet = 1.2;
    this.silence = 0;
    const e = $('radio');
    e.innerHTML = `<small>Your engineer</small>${RADIO[id]}`;
    e.classList.add('show');
    clearTimeout(this.rt);
    this.rt = setTimeout(() => e.classList.remove('show'), 4200);
  }
  commentary(dt) {
    this.quiet = Math.max(0, (this.quiet || 0) - (this.sound.speaking() ? 0 : dt));
    this.silence = (this.silence || 0) + dt;
    const m = this.me,
      s = m.s,
      near = (a) => s > a && s < a + 40;
    for (const [a, sa, b, sb] of this.spots) {
      if (near(sa) && (a !== 'a_ste' || m.laps > 1)) this.say(a, 1);
      else if (b && near(sb) && this.clock - (this.said.get(a) ?? -99) > 12) this.say(b, 1);
    }
    const i = this.pos - 1,
      ahead = this.order[i - 1],
      behind = this.order[i + 1],
      gap = (c) => (c ? Math.abs(this.far(c) - this.far(m)) : 999);
    if (gap(ahead) < 9 && this.silence > 7) this.say(any(['a_b1', 'a_b2', 'a_b3']), 1) || (Math.random() < 0.01 && this.radio('ahead', 1));
    else if (gap(behind) < 8 && this.silence > 9) this.radio('behind', 1);
    else if (this.silence > 13) this.say(any(['a_f1', 'a_f2', 'a_f3', 'a_b1']), 1) || (gap(behind) > 45 && this.radio('clear', 1));
  }

  far(c) {
    return c.laps * this.lap.len + c.s;
  }
  vAt(s) {
    const n = this.lap.n,
      p = this.lap.at(s),
      t = (p.s - this.lap.s[p.i]) / (this.lap.s[p.i + 1] - this.lap.s[p.i]);
    return lerp(this.v[p.i], this.v[(p.i + 1) % n], t);
  }
  lineAt(s) {
    const p = this.lap.at(s),
      t = (p.s - this.lap.s[p.i]) / (this.lap.s[p.i + 1] - this.lap.s[p.i]);
    return lerp(this.line[p.i], this.line[(p.i + 1) % this.lap.n], t);
  }

  // ---------- the other nineteen ----------
  rival(c, dt) {
    const L = this.lap,
      [left, right] = this.circuit.off;
    let goal = this.vAt(c.s + c.v * 0.05) * c.keen,
      aim = this.lineAt(c.s + 6 + c.v * 0.25);
    if (this.clock < 9) aim = lerp(c.gridOff ?? (c.gridOff = this.circuit.grid[c.grid].off), aim, clamp((this.clock - 2.5) / 6, 0, 1));
    // who is in the way, and which side has more room
    let block = null,
      bd = 1e9;
    const me = this.far(c);
    for (const o of this.order) {
      if (o === c) continue;
      const d = this.far(o) - me;
      if (d < -5 || d > 9 + c.v * 0.55) continue;
      if (Math.abs(d) <= 5.4 && Math.abs(o.off - c.off) < 2.15) {
        // side by side: hold your half of the road
        c.want += Math.sign(c.off - o.off || (c.grid % 2 ? 1 : -1)) * 3.4 * dt;
        if (d > 0 && Math.abs(o.off - c.off) < 1.75) goal = Math.min(goal, Math.max(0, o.v - 2.5));
      }
      if (d > 0 && d < bd && Math.abs(o.off - c.off) < 1.95) {
        bd = d;
        block = o;
      }
    }
    if (block) {
      const room = bd - 5.4 - c.v * 0.06;
      goal = Math.min(goal, Math.max(0, block.v + room * 0.9));
      c.held = (c.held || 0) + dt;
      if (c.held > 0.6 && Math.abs(L.at(c.s + 20).bend) < 0.012 && !c.side)
        c.side = block.off > 0.3 ? -1 : block.off < -0.3 ? 1 : c.grid % 2 ? 1 : -1;
    } else c.held = Math.max(0, (c.held || 0) - dt * 2);
    if (c.side) {
      aim = c.side * 2.8;
      c.pass = (c.pass || 0) + dt;
      if (c.pass > 3.6) c.side = c.pass = 0;
    }
    const i = L.at(c.s).i;
    c.want += clamp(aim - c.want, -3.1 * dt, 3.1 * dt);
    c.want = clamp(c.want, -(left[i] - 1.35), right[i] - 1.35);
    const old = c.off;
    c.off += clamp((c.want - c.off) * 3, -Math.min(4.2, c.v * 0.16), Math.min(4.2, c.v * 0.16)) * dt;
    c.v += clamp(goal - c.v, -brakes(c.v) * dt, shove(c.v) * 1.02 * dt);
    c.v = Math.max(0, c.v);
    const p0 = L.at(c.s),
      curve = 1 - p0.bend * c.off;
    c.s += (c.v * dt) / clamp(curve, 0.6, 1.5);
    if (c.s >= L.len) this.crossed(c);
    const p = L.at(c.s);
    c.x = p.x + p.rx * c.off;
    c.z = p.z + p.rz * c.off;
    const yaw = Math.atan2(p.tx, p.tz) - Math.atan2((c.off - old) / Math.max(dt, 1e-3), Math.max(6, c.v)),
      turn = wrap(yaw - c.yaw);
    c.steer = lerp(c.steer, clamp((turn / Math.max(dt, 1e-3) / Math.max(5, c.v)) * 3.6, -0.45, 0.45), 1 - Math.exp(-10 * dt));
    c.yaw = wrap(c.yaw + turn * (1 - Math.exp(-14 * dt)));
  }

  crossed(c) {
    c.s -= this.lap.len;
    c.laps++;
    if (c.laps > 1) {
      const T = this.clock - c.lapAt;
      if (T < this.best) {
        this.best = T;
        if (c === this.me && c.laps > 2) this.say('a_fast', 2);
      }
    }
    c.lapAt = this.clock;
    if (c.laps > LAPS && !c.done) {
      c.done = this.clock;
      if (c === this.me) this.finish();
    } else if (c === this.me && c.laps === 2) this.say('a_lap', 2, 1);
    else if (c === this.me && c.laps === LAPS) {
      this.say('a_last', 3, 1);
      setTimeout(() => this.on && this.phase === 'race' && this.radio('last', 2), 5200);
    }
  }

  // ---------- you ----------
  drive(c, dt) {
    const I = this.input,
      L = this.lap,
      W = this.world,
      [left, right] = this.circuit.off;
    let sn = Math.sin(c.yaw),
      cs = Math.cos(c.yaw),
      u = c.vx * sn + c.vz * cs,
      w = c.vx * cs - c.vz * sn;
    let gas = I.y,
      turn = -I.x;
    const here = L.at(c.s),
      G = grip(u) * (c.hurt ? 0.97 : 1);
    // help: ease off for corners, and lean toward the quick line when you aren't steering
    let pull = 0;
    if (this.help) {
      const lim = Math.min(this.vAt(c.s + u * 0.1), this.vAt(c.s + 4 + u * 0.22));
      if (u > lim * 0.995 && u > 9) gas = Math.min(gas, clamp((lim - u) * 0.5, -1, 0.05));
      const s = c.s + 7 + u * 0.3,
        p = L.at(s),
        o = this.lineAt(s),
        a = wrap(Math.atan2(p.x + p.rx * o - c.x, p.z + p.rz * o - c.z) - c.yaw);
      if (Math.abs(a) < 1.2 && u > 2) pull = clamp(Math.atan2(2 * 3.6 * Math.sin(a), 7 + u * 0.3), -0.42, 0.42) * (turn ? 0.55 : 0.94);
    }
    if (gas > 0) u += (u < -0.5 ? 22 : shove(u) * (c.hurt ? 0.985 : 1)) * gas * dt;
    else if (gas < 0) u += u > 0.6 ? Math.max(-u, -brakes(u) * -gas * dt) : -7 * clamp(1 + u / 9, 0, 1) * -gas * dt;
    u -= u * (gas > 0 ? 0.01 : 0.11) * dt;
    if (I.jump2) u -= Math.sign(u) * Math.min(Math.abs(u), 12 * dt);
    const hold = Math.min(0.46, (G * 1.02 * 3.6) / Math.max(20, u * u)),
      goal = clamp(turn * (this.help ? hold * 0.75 : hold) + pull, -hold * 1.12, hold * 1.12);
    c.steer += clamp(goal - c.steer, -2.4 * dt, 2.4 * dt);
    let r = (u * Math.tan(c.steer)) / 3.6;
    const lat = Math.abs(r * u);
    if (lat > G) r *= lerp(G / lat, 1, 0.12);
    if (I.jump2 && Math.abs(u) > 6) r *= 1.7;
    c.r = lerp(c.r, r, 1 - Math.exp(-16 * dt));
    c.yaw = wrap(c.yaw + c.r * dt);
    w -= c.r * u * dt;
    w *= Math.exp(-(I.jump2 ? 3 : 13) * dt);
    c.slide = Math.abs(w);
    sn = Math.sin(c.yaw);
    cs = Math.cos(c.yaw);
    c.vx = sn * u + cs * w;
    c.vz = cs * u - sn * w;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    // the walls
    for (const k of [1.9, -1.7]) {
      const f = L.find(c.x + sn * k, c.z + cs * k, 1, c.y);
      if (!f) continue;
      const a = right[f.i] - 0.98,
        b = -(left[f.i] - 0.98),
        over = f.off > a ? f.off - a : f.off < b ? f.off - b : 0;
      if (!over) continue;
      const p = L.at(f.s),
        nx = -p.rx * Math.sign(over),
        nz = -p.rz * Math.sign(over),
        vn = c.vx * nx + c.vz * nz;
      c.x += nx * Math.abs(over);
      c.z += nz * Math.abs(over);
      if (vn < 0) {
        c.vx -= nx * vn * 1.22;
        c.vz -= nz * vn * 1.22;
        const rub = 1 - clamp(-vn * 0.028, 0.004, 0.45);
        c.vx *= rub;
        c.vz *= rub;
        // the wall turns you back along the road
        const along = Math.atan2(p.tx, p.tz),
          e = wrap(along - c.yaw);
        if (Math.abs(e) < 1.4) c.yaw = wrap(c.yaw + e * clamp(-vn * 0.05, 0.03, 0.5));
        if (-vn > 3.2) this.hitWall(-vn, c);
      }
    }
    const f = L.find(c.x, c.z, 1, c.y);
    if (f) {
      let ds = f.s - (((c.s % L.len) + L.len) % L.len);
      if (ds > L.len / 2) ds -= L.len;
      if (ds < -L.len / 2) ds += L.len;
      c.s += ds;
      c.off = f.off;
      if (c.s >= L.len) this.crossed(c);
      else if (c.laps > 0 && c.s < 0) {
        c.s += L.len;
        c.laps--;
      }
    }
    // facing the wrong way
    const p = L.at(c.s),
      fw = c.vx * p.tx + c.vz * p.tz;
    c.lost = fw < -2 || (sn * p.tx + cs * p.tz < -0.3 && Math.abs(u) > 1) ? (c.lost || 0) + dt : 0;
    if (c.lost > 1.4) (this.radio('wrong', 3), (c.lost = -8));
    if (sn * p.tx + cs * p.tz < -0.4 && !c.round && u > 2) c.round = this.say('a_spin', 3);
    else if (sn * p.tx + cs * p.tz > 0.7) c.round = false;
    c.v = Math.max(0, fw);
    c.u = c.vx * sn + c.vz * cs;
    c.gas = gas;
    void W;
    void here;
  }
  hitWall(v, c) {
    this.sound.crash(v * 1.3);
    this.player.shake = clamp(v / 14, 0.15, 1);
    if (this.clock - (this.lastWall || -9) < 4) return;
    this.lastWall = this.clock;
    this.walls++;
    this.play.flash = clamp(v / 16, 0, 1);
    if (v > 8) c.hurt = true;
    if (!this.say(v > 11 ? any(['a_w2', 'a_w3']) : any(['a_w1', 'a_w4']), 2)) return;
    if (v > 7) setTimeout(() => this.on && this.radio(this.walls > 1 ? 'wall2' : 'wall', 2), 3600);
  }
  recover() {
    const c = this.me,
      p = this.lap.at(c.s),
      o = this.lineAt(c.s);
    Object.assign(c, {
      x: p.x + p.rx * o,
      z: p.z + p.rz * o,
      yaw: Math.atan2(p.tx, p.tz),
      vx: p.tx * 6,
      vz: p.tz * 6,
      steer: 0,
      r: 0,
      off: o,
      lost: 0,
    });
    this.cam2 = null;
  }

  // cars leaning on each other
  touch(dt) {
    const m = this.me,
      me = this.far(m);
    for (const c of this.order) {
      if (c === m) continue;
      const d = this.far(c) - me,
        o = c.off - m.off;
      if (Math.abs(d) > 5.1 || Math.abs(o) > 1.95) continue;
      const p = this.lap.at(m.s),
        rel = m.v - c.v;
      if (Math.abs(d) > 4.0 && Math.abs(o) < 1.7) {
        // nose to tail
        const push = (5.1 - Math.abs(d)) * Math.sign(d);
        m.x -= p.tx * push;
        m.z -= p.tz * push;
        if (rel * Math.sign(d) > 0) {
          const k = rel * 0.7;
          m.vx -= p.tx * k;
          m.vz -= p.tz * k;
          c.v = Math.max(0, c.v + rel * 0.35);
          if (Math.abs(rel) > 3) {
            this.sound.crash(Math.abs(rel) * 0.8);
            this.player.shake = Math.max(this.player.shake || 0, clamp(Math.abs(rel) / 20, 0.1, 0.8));
          }
        }
      } else {
        // wheel to wheel
        const push = (1.95 - Math.abs(o)) * Math.sign(o || 1),
          k = 1 - Math.exp(-14 * dt);
        m.x -= p.rx * push * 0.55 * k;
        m.z -= p.rz * push * 0.55 * k;
        c.off += push * 0.45 * k;
        c.want += push * 0.6 * k;
        if (!c.rub || this.clock - c.rub > 0.7) {
          c.rub = this.clock;
          this.sound.crash(2.5);
          this.player.shake = Math.max(this.player.shake || 0, 0.18);
        }
      }
    }
  }

  // ---------- on screen ----------
  show(c, dt) {
    const W = this.world,
      s = Math.sin(c.yaw),
      k = Math.cos(c.yaw),
      p = this.lap.at(c.s),
      tun = this.lap.inTunnel(p.s),
      g = (a, b) => (tun ? p.y + 0.01 : W.base(c.x + s * a + k * b, c.z + k * a - s * b)),
      f = g(1.8, 0),
      r = g(-1.8, 0),
      y = (f + r) / 2,
      q = 1 - Math.exp(-22 * dt);
    c.y = c.y == null || !dt ? y : lerp(c.y, y, q);
    c.pitch = lerp(c.pitch, -Math.atan2(f - r, 3.6), dt ? q : 1);
    c.bank = lerp(c.bank, Math.atan2(g(0, 0.8) - g(0, -0.8), 1.6), dt ? q : 1);
    c.e.setPosition(c.x, c.y, c.z);
    c.e.setEulerAngles(c.pitch * DEG, c.yaw * DEG, c.bank * DEG);
    const v = c === this.me ? c.u || 0 : c.v;
    c.spin = (c.spin + ((v * dt) / 0.36) * DEG) % 360;
    for (const h of c.e.ws) {
      if (h.front) h.setLocalEulerAngles(0, c.steer * DEG * 1.3, 0);
      h.spin.setLocalEulerAngles(c.spin, 0, 0);
    }
  }
  chase(c, dt) {
    const cam = this.cam,
      W = this.world,
      u = c === this.me ? Math.abs(c.u || 0) : c.v,
      back = this.close ? 0.12 : 5.9 + u * 0.012,
      up = this.close ? 1.13 : 1.95,
      move = u > 5 ? Math.atan2(c.vx || Math.sin(c.yaw), c.vz || Math.cos(c.yaw)) : c.yaw,
      goal = this.close ? c.yaw : wrap(c.yaw + wrap(move - c.yaw) * 0.4);
    this.cam2 = this.cam2 == null ? goal : wrap(this.cam2 + wrap(goal - this.cam2) * (1 - Math.exp(-(this.close ? 40 : 9) * dt)));
    const a = this.cam2;
    let D = back;
    if (!this.close)
      for (let d = 1.5; d <= back; d += 0.4)
        if (
          W.sdf(W.building, c.x - Math.sin(a) * d, c.z - Math.cos(a) * d) > -0.3 &&
          !this.lap.inTunnel(((c.s % this.lap.len) + this.lap.len) % this.lap.len)
        ) {
          D = Math.max(2, d - 0.4);
          break;
        }
    const x = c.x - Math.sin(a) * D,
      z = c.z - Math.cos(a) * D;
    this.cy = this.cy == null || Math.abs(this.cy - c.y) > 3 ? c.y : lerp(this.cy, c.y, 1 - Math.exp(-14 * dt));
    const tilt = c.pitch * 0.75;
    cam.setPosition(x, this.cy + up + Math.sin(tilt) * D * 0.9, z);
    cam.lookAt(c.x + Math.sin(a) * 9, this.cy + (this.close ? 0.95 : 0.85) - Math.sin(tilt) * 9, c.z + Math.cos(a) * 9);
    this.fov = lerp(this.fov || 60, (this.close ? 66 : 58) + clamp(u * 0.24, 0, 19), 1 - Math.exp(-4 * dt));
    cam.camera.fov = this.fov;
    if (u > 45) cam.rotateLocal(Math.sin(this.t * 61) * (u - 45) * 0.0016, 0, Math.sin(this.t * 53) * (u - 45) * 0.0016);
    if (this.player.shake > 0.01) {
      this.player.t += dt;
      this.player.wobble(dt);
    }
  }
  board() {
    const L = this.order.length ? this.order : this.cars,
      lead = this.far(L[0]),
      rows = L.map((c, i) => [c, i]).filter(([c, i]) => i < 10 || c === this.me);
    if (rows.length > 10) rows.splice(9, 1);
    $('order').innerHTML = rows
      .map(([c, i]) => {
        const gap = (lead - this.far(c)) / Math.max(18, c.v || 18);
        return `<li class="${c === this.me ? 'me' : ''}" style="--c:${c.color}">${i + 1}<i></i><span>${c.name}</span><small>${this.phase !== 'race' ? '' : i ? '+' + gap.toFixed(1) : 'Leader'}</small></li>`;
      })
      .join('');
    $('lap').innerHTML =
      this.phase === 'race' || this.phase === 'done' ? `Lap ${clamp(this.me.laps, 1, LAPS)} of ${LAPS}<small>${nth(this.pos)}</small>` : '';
  }
  noise() {
    const m = this.me,
      sp = Math.abs(m.u || 0),
      n = 8,
      hi = (g) => TOP * Math.pow(g / n, 0.8),
      map = (v, gas, st) => {
        let g = st.gear || 1;
        while (g < n && v > hi(g) * 0.975) g++;
        while (g > 1 && v < hi(g - 1) * 0.7) g--;
        st.gear = g;
        return lerp(4200, 12400, clamp((v / hi(g) - 0.45) / 0.55, 0, 1)) + (v < 2 ? gas * 5200 : 0);
      };
    const idle = this.phase === 'grid' ? 0.5 + 0.5 * Math.sin(this.t * 5) : 0;
    if (this.eng)
      this.eng.set(
        map(sp, Math.max(idle, this.input.y), m),
        clamp(this.phase === 'grid' ? 0.4 + idle * 0.5 : (m.gas || 0) * 0.9 + 0.12, 0.1, 1),
        this.phase === 'intro' ? 0.12 : 0.72,
      );
    const c = this.cam.getPosition(),
      R = this.cam.right,
      near = this.order
        .filter((q) => q !== m)
        .map((q) => [Math.hypot(q.x - c.x, q.z - c.z), q])
        .sort((a, b) => a[0] - b[0]);
    (this.others || []).forEach((e, i) => {
      if (!e || !near[i]) return;
      const [d, q] = near[i],
        side = ((q.x - c.x) * R.x + (q.z - c.z) * R.z) / Math.max(4, d),
        toward = (q.v - m.v) * (this.far(q) > this.far(m) ? -1 : 1);
      e.set(
        map(q.v, this.phase === 'grid' ? 0.6 : 0.3, q) * clamp(1 + toward / 340, 0.8, 1.2),
        0.8,
        clamp(9 / (5 + d), 0, 0.85) * (this.phase === 'intro' ? 0.3 : 0.6),
        side,
      );
    });
    this.sound.skid(this.phase === 'race' ? clamp((m.slide - 1.6) / 6, 0, 1) + (m.gas < -0.6 && sp > 20 ? 0.12 : 0) : 0);
  }

  // ---------- every frame ----------
  update(dt) {
    this.t += dt;
    const m = this.me;
    this.input.use = this.input.jump = false;
    this.input.lookX = this.input.lookY = this.input.zoom = 0;
    if (this.phase === 'intro') {
      this.intro();
      if (this.t > 17.5) {
        this.phase = 'grid';
        this.t = 0;
        this.sound.hush();
        this.radio('start', 5);
        this.cam2 = null;
        $('lights').classList.add('show');
        this.hud.toast(
          this.told ? '' : 'W to go, S to brake, A and D to steer. H turns the driving help off, C changes the camera, R puts you back on the road.',
        );
        this.told = true;
      }
    } else if (this.phase === 'grid') {
      if (!this.hold) this.hold = 9 + Math.random() * 1.6;
      const k = clamp(Math.floor((this.t - 2.6) / 1.05), 0, 5),
        out = this.t > this.hold;
      if (this.t > 2.4 && !this.said.has('a_red')) this.say('a_red', 9);
      if (k !== this.lit && !out) {
        this.lit = k;
        this.circuit.lamps(k);
        [...$('lights').children].forEach((e, i) => e.classList.toggle('on', i < k));
        this.sound.tone(520, 516, 0.07, 0.24);
      }
      this.chase(m, dt);
      if (out) {
        this.phase = 'race';
        this.clock = 0;
        this.hold = null;
        this.circuit.lamps(0);
        [...$('lights').children].forEach((e) => e.classList.remove('on'));
        setTimeout(() => $('lights').classList.remove('show'), 900);
        this.said.clear();
        this.quiet = 0;
        this.say('a_go', 9);
        setTimeout(() => this.on && this.phase === 'race' && this.say('a_t1', 3), 3900);
        for (const c of this.cars) c.gridOff = null;
        for (const c of this.cars) c.gridOff = this.circuit.grid[c.grid].off;
      }
    } else {
      this.clock += dt;
      // small steps, so nothing jumps through a wall at 300
      const n = Math.max(1, Math.ceil(dt / 0.0125));
      for (let i = 0; i < n; i++) {
        const h = dt / n;
        for (const c of this.order) if (c !== m && this.clock > c.react) this.rival(c, h);
        if (this.phase === 'race') this.drive(m, h);
        else this.rival(m, h);
        if (this.phase === 'race') this.touch(h);
      }
      if (this.phase === 'done') {
        m.u = m.v;
        m.vx = Math.sin(m.yaw) * m.v;
        m.vz = Math.cos(m.yaw) * m.v;
      }
      for (const c of this.order) this.show(c, dt);
      this.places();
      if (this.phase === 'race') {
        this.commentary(dt);
        this.chase(m, dt);
      } else this.parade(dt);
    }
    this.noise();
    this.hud.speed(this.phase === 'intro' ? null : Math.round(Math.abs(m.u || 0) * 3.6), 'km/h');
    const near = Math.min(...this.circuit.stands.map((q) => Math.abs(((q.s - m.s + this.lap.len * 1.5) % this.lap.len) - this.lap.len / 2)));
    this.roar = Math.max(0, (this.roar || 0) - dt * 0.25);
    this.sound.update(dt, {
      race: this.phase === 'race' ? clamp(0.16 + 0.75 * Math.exp(-near / 45) + this.roar, 0, 1.1) : 0.75,
      speed: Math.abs(m.u || 0),
    });
    this.boardIn = (this.boardIn || 0) - dt;
    if (this.boardIn < 0) {
      this.boardIn = 0.25;
      this.board();
    }
    this.player.x = m.x;
    this.player.z = m.z;
    this.player.y = m.y;
    this.player.yaw = m.yaw;
    this.player.camYaw = this.cam2 ?? m.yaw;
    const F = this.cam.forward,
      l = Math.hypot(F.x, F.z) || 1;
    this.player.look = { x: F.x / l, z: F.z / l };
    this.play.flash = Math.max(0, (this.play.flash || 0) - dt * 1.3);
    this.play.veil.style.opacity = this.play.flash * 0.75;
  }

  // who is where, and who just went past whom
  places() {
    const was = this.pos;
    this.order = [...this.order].sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : this.far(b) - this.far(a)));
    const now = this.order.indexOf(this.me) + 1;
    if (now === was) {
      this.steady = 0;
      return;
    }
    // it has to stick for a moment before anyone shouts about it
    this.steady = (this.steady || 0) + 1;
    if (this.steady < 18 && this.phase === 'race') return;
    this.pos = now;
    this.steady = 0;
    if (this.phase !== 'race' || this.clock < 7) return;
    if (now < was) {
      this.roar = 0.8;
      if (now === 1) this.say('a_lead', 4) && setTimeout(() => this.on && this.phase === 'race' && this.radio('lead', 2), 4600);
      else if (now === 3 && !this.said.has('a_p3'))
        this.say('a_p3', 3) && setTimeout(() => this.on && this.phase === 'race' && this.radio('p3', 2), 4200);
      else this.say(any(['a_g1', 'a_g2', 'a_g3', 'a_g4', 'a_g5', 'a_g6', 'a_g7']), 2);
    } else if (was === 1) this.say('a_lost', 3);
    else this.say(any(['a_l1', 'a_l2', 'a_l3', 'a_l4']), 2);
  }

  finish() {
    this.phase = 'done';
    this.t = 0;
    this.places();
    const p = this.order.indexOf(this.me) + 1;
    this.pos = p;
    this.me.keen = 0.7;
    this.me.want = this.me.off;
    this.said.clear();
    this.quiet = 0;
    this.roar = 1;
    this.say(p === 1 ? 'a_win' : p === 2 ? 'a_p2' : p === 3 ? 'a_pod' : p <= 10 ? 'a_pts' : 'a_out', 9);
    setTimeout(() => this.on && this.radio(p === 1 ? 'win' : p <= 3 ? 'pod' : p <= 10 ? 'ok' : 'bad', 9), 6400);
    const money = PRIZE[p - 1] || (p <= 10 ? 100000 : 25000);
    this.hud.pay(-money);
    const run = this.run;
    setTimeout(() => {
      if (!this.on || this.run !== run) return;
      const T = this.order[0].done || this.clock,
        time = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(3).padStart(6, '0')}`,
        row = (c, i) =>
          `<li class="${c === this.me ? 'me' : ''}"><span>${i + 1}</span><span>${TEAMS[c.team].drivers[c.seat]}, ${TEAMS[c.team].name}</span><span>${i ? '+' + ((c.done || this.clock + (LAPS * this.lap.len + this.lap.len - this.far(c)) / 45) - T || 0).toFixed(3) : time(T)}</span></li>`;
      $('result').innerHTML =
        `<h2>${p === 1 ? 'You won Monaco' : p <= 3 ? `${nth(p)}. That is a podium` : `You finished ${nth(p)}`}</h2><p>Prize money: €${money.toLocaleString('en-US')}</p><ol>${this.order
          .map((c, i) => [c, i])
          .filter(([c, i]) => i < 5 || c === this.me)
          .map(([c, i]) => row(c, i))
          .join('')}</ol><button data-do="town">Back to town</button><button data-do="again">Race again</button>`;
      $('result').classList.add('show');
    }, 7600);
  }

  // before the start: a look down the grid, the harbor, then your car
  intro() {
    const c = this.cam,
      t = this.t,
      L = this.lap;
    if (t > 0.6 && !this.said.has('a_in1')) this.say('a_in1', 9);
    if (t > 0.7 && !this.sound.speaking() && this.quiet <= 0.9 && this.said.has('a_in1') && t > 7.4 && !this.said.has('a_in3')) this.say('a_in3', 9);
    c.camera.fov = 46;
    if (t < 6.5) {
      // over the harbor toward the grid
      const k = t / 6.5;
      c.setPosition(lerp(-60, -150, k), lerp(52, 20, k), lerp(40, 25, k));
      c.lookAt(-225, 4, lerp(-60, 30, k));
    } else if (t < 12) {
      const k = (t - 6.5) / 5.5,
        p = L.at(lerp(8, -70, k)),
        a = L.at(-90 + 30 * k);
      c.setPosition(p.x + p.rx * -4.4, p.y + 1.25, p.z + p.rz * -4.4);
      c.lookAt(a.x, a.y + 0.5, a.z);
    } else {
      const k = (t - 12) / 5.5,
        m = this.me,
        a = m.yaw + lerp(0.75, -0.35, k),
        d = lerp(6.2, 4.4, k);
      c.setPosition(m.x + Math.sin(a) * d, m.y + lerp(0.7, 1.5, k), m.z + Math.cos(a) * d);
      c.lookAt(m.x, m.y + 0.5, m.z);
    }
  }
  // after the flag
  parade(dt) {
    const m = this.me,
      a = m.yaw + Math.PI + 0.9 + this.t * 0.12;
    void dt;
    this.cam.setPosition(m.x + Math.sin(a) * 6, m.y + 1.8, m.z + Math.cos(a) * 6);
    this.cam.lookAt(m.x, m.y + 0.6, m.z);
    this.cam.camera.fov = 52;
  }
}
void pc;
