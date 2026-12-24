import { clamp, lerp, mulberry32 } from './kit.js';
import { clip, makePerson } from './people.js';

const WOMEN = new Set(['f1', 'f8', 'f17', 'f5', 'fp2', 'bf4', 'f3', 'f12', 'f15', 'fp1', 'bf3', 'bf2', 'f10', 'fmedic', 'chef']);
export const isWoman = (who) => WOMEN.has(who);
export const MEN = ['b2', 'm3', 'm12', 'm14', 'm16', 'm06', 'm10', 'm01', 'b1', 'b4', 'm04', 'm20'];
export const LADIES = ['f5', 'fp2', 'f1', 'f8', 'f17', 'bf4', 'f3', 'f12', 'f15', 'bf3', 'fp1', 'bf2', 'f10'];

const turnTo = (a, b) => ((((a - b + Math.PI) % 6.283185) + 6.283185) % 6.283185) - Math.PI;
// what each sort of person does with themselves, and how the clips are called
const act = (p, m, f = 'f' + m) => (p.female ? f : m);
const GAITS = { m: ['walk2', 'walk2', 'brisk', 'cool'], f: ['fwalk2', 'fwalk2', 'fproud', 'fwalk2'] };

// Everyone out and about. Some walk alone, most in twos. They keep to the pavement, cross at the zebra crossings, and now and
// then stop to look at the boats, take a photo, answer the phone or chat. The same few dozen always turn up wherever you are
export class Crowd {
  constructor(app, world, people, nodes, fixed, groups) {
    this.app = app;
    this.world = world;
    this.people = people;
    this.nodes = nodes;
    this.r = mulberry32(99);
    this.list = [];
    this.walkers = [];
    for (const s of fixed) this.settle(s);
    const r = this.r,
      men = [...MEN, ...MEN],
      women = [...LADIES, ...LADIES],
      take = (L) => L.splice(Math.floor(r() * L.length), 1)[0];
    // couples and friends
    for (let i = 0; i < 15; i++) {
      const a = this.walker(take(i % 3 === 0 ? women : men)),
        b = this.walker(take(i % 3 === 1 ? men : women));
      b.with = a;
      a.mate = b;
      b.side = r() < 0.5 ? 1 : -1;
    }
    for (let i = 0; i < 10; i++) this.walker(take(i % 2 ? women : men));
    for (const who of ['police', 'police', 'guard']) this.walker(who).gait = 'walk';
    // knots of people standing and talking, moved around the way the walkers are
    this.groups = groups.map((g) => ({ ...g, people: [] }));
    this.chats = [];
    for (let i = 0; i < 7; i++) {
      const n = i % 3 === 0 ? 3 : 2,
        G = { people: [], n, spot: null };
      for (let k = 0; k < n; k++) {
        const p = this.person(take(k % 2 ? women : men) || 'm3');
        p.chat = G;
        p.fixed = true;
        p.x = p.z = 1e6;
        p.reach = 70;
        G.people.push(p);
      }
      this.chats.push(G);
    }
  }

  person(who) {
    const p = makePerson(this.people[who] || this.people.m3);
    this.app.root.addChild(p.wrap);
    p.who = who;
    p.female = WOMEN.has(who);
    p.k = Math.floor(this.r() * 8);
    p.v = 0;
    p.rate = 1;
    p.scale = 0.96 + this.r() * 0.07;
    p.wrap.setLocalScale(p.scale, p.scale, p.scale);
    this.list.push(p);
    return p;
  }
  walker(who) {
    const p = this.person(who),
      L = p.female ? GAITS.f : GAITS.m;
    p.gait = L[Math.floor(this.r() * L.length)];
    p.yaw = this.r() * 6.28;
    p.x = p.z = 1e6;
    p.offset = (this.r() - 0.5) * 0.8;
    p.mood = 12 + this.r() * 40;
    this.walkers.push(p);
    return p;
  }
  // somebody with a place to be: at a table, behind a counter, at a door
  settle(s) {
    const p = this.person(s.who);
    p.fixed = true;
    Object.assign(p, {
      x: s.x,
      y: s.y,
      z: s.z,
      yaw: s.yaw,
      reach: s.reach || 75,
      seat: s.seat,
      seats: s.seats,
      role: s.role,
      inside: s.inside,
      home: s,
    });
    p.wrap.setPosition(s.x, s.y, s.z);
    p.wrap.setEulerAngles(0, (s.yaw * 180) / Math.PI, 0);
    const c = p.female && clip('f' + s.clip) ? 'f' + s.clip : s.clip;
    p.rest = c;
    p.rig.play(c, 0, this.r() * 12);
    if (s.scale) p.wrap.setLocalScale(s.scale, s.scale, s.scale);
    return p;
  }

  // the next corner: mostly straight on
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
        turn = Math.abs(turnTo(a, p.yaw)),
        s = -turn * turn * 0.9 + this.r() * 0.9 - (n === p.last ? 4 : 0) - (crossing ? 0.35 : 0) + Math.min(1, Math.hypot(n.x - p.x, n.z - p.z) / 14);
      if (s > bs) {
        bs = s;
        best = n;
      }
    }
    p.last = p.at;
    p.goal = best;
  }

  place(player, first, near = 34) {
    for (let k = 0; k < 40; k++) {
      const n = this.nodes[Math.floor(this.r() * this.nodes.length)],
        dx = n.x - player.x,
        dz = n.z - player.z,
        d = Math.hypot(dx, dz);
      if (d > 95 || d < (first ? 6 : near) || (d > 55 && k < 26 && this.r() < 0.6)) continue;
      if (Math.abs(this.world.ground(n.x, n.z) - (player.y || 0)) > 12) continue;
      const seen = player.look && (dx * player.look.x + dz * player.look.z) / d > 0.5;
      if (!first && seen && d < 75 && k < 34) continue;
      return n;
    }
    return null;
  }
  arrive(p, player, first) {
    const n = this.place(player, first);
    if (!n) return;
    for (const q of [p, p.mate])
      if (q) {
        q.x = n.x + (q === p ? 0 : 0.7);
        q.z = n.z;
        q.y = null;
        q.at = n;
        q.pause = null;
        q.v = 0;
      }
    p.yaw = this.r() * 6.28;
    p.last = null;
    this.next(p);
    if (p.goal) p.yaw = Math.atan2(p.goal.x - p.x, p.goal.z - p.z);
    if (p.mate) p.mate.yaw = p.yaw;
  }
  // the people at the tables turn up on a terrace nearer to you
  reseat(p, player, first) {
    for (let k = 0; k < 24; k++) {
      const q = p.seats[Math.floor(this.r() * p.seats.length)],
        dx = q.x - player.x,
        dz = q.z - player.z,
        d = Math.hypot(dx, dz);
      if (q.taken || d > 56 || d < (first ? 3 : 14)) continue;
      if (!first && d < 45 && player.look && (dx * player.look.x + dz * player.look.z) / d > 0.55) continue;
      p.seat.taken = false;
      q.taken = true;
      p.seat = q;
      this.put(p, q.x, q.y, q.z, q.yaw);
      return;
    }
  }
  regroup(G, player, first) {
    const n = this.place(player, first, 26);
    if (!n) return;
    const a0 = this.r() * 6.28,
      R = G.n > 2 ? 0.72 : 0.52;
    G.people.forEach((p, i) => {
      const a = a0 + (i / G.n) * 6.283,
        x = n.x + Math.sin(a) * R,
        z = n.z + Math.cos(a) * R;
      this.put(p, x, this.world.ground(x, z), z, a + Math.PI);
    });
    G.turn = 0;
    G.wait = 0;
  }
  put(p, x, y, z, yaw) {
    Object.assign(p, { x, y, z, yaw });
    p.wrap.setPosition(x, y, z);
    p.wrap.setEulerAngles(0, (yaw * 180) / Math.PI, 0);
  }

  // take turns talking, with the others listening or laughing
  converse(G, dt) {
    G.wait = (G.wait || 0) - dt;
    if (G.wait > 0) return;
    G.wait = 4 + this.r() * 6;
    G.turn = ((G.turn || 0) + 1) % G.people.length;
    const joke = this.r() < 0.3;
    G.people.forEach((p, i) => {
      if (p.busy) return;
      p.rig.play(i === G.turn ? act(p, this.r() < 0.5 ? 'talk' : 'talk2') : joke ? act(p, 'laugh') : act(p, 'listen'), 0.5, this.r() * 3);
    });
  }

  // somebody walks: keep a line, ease round the bends, slow down behind other people, never slide sideways
  walk(p, dt, player, d2) {
    const W = this.world;
    if (p.pause) {
      p.pause.t -= dt;
      if (p.pause.t <= 0) p.pause = null;
    }
    let tx,
      tz,
      top = clip(p.gait).speed * p.scale;
    if (p.with) {
      // stay beside your friend
      const a = p.with,
        s = Math.sin(a.yaw),
        c = Math.cos(a.yaw);
      tx = a.x + c * 0.66 * p.side + s * 0.9;
      tz = a.z - s * 0.66 * p.side + c * 0.9;
      const f = (a.x - p.x) * s + (a.z - p.z) * c;
      top =
        a.v <= 0.05 && Math.hypot(a.x + c * 0.66 * p.side - p.x, a.z - s * 0.66 * p.side - p.z) < 0.5 ? 0 : clamp((a.v || 0.6) + f * 0.9, 0.35, 2.4);
      if (a.pause && top === 0 && !p.pause)
        p.pause = { clip: act(p, this.r() < 0.4 ? 'listen' : this.r() < 0.5 ? 'laugh' : 'idle'), t: a.pause.t, yaw: a.pause.yaw + 0.5 * p.side };
    } else {
      const gd = Math.hypot(p.goal.x - p.x, p.goal.z - p.z);
      if (gd < 1.7) {
        p.at = p.goal;
        this.next(p);
        p.mood -= 6;
        if (p.mood < 0 && W.sdf(W.road, p.x, p.z) < -1) {
          // stop for a moment
          const q = this.r(),
            solo = !p.mate;
          p.mood = 30 + this.r() * 60;
          p.pause = {
            clip:
              q < 0.3
                ? act(p, 'look')
                : q < 0.55
                  ? act(p, 'photo')
                  : q < 0.75
                    ? p.female
                      ? 'fphone'
                      : solo
                        ? 'call'
                        : 'phone'
                    : act(p, solo ? 'wait' : 'talk'),
            t: 5 + this.r() * 8,
            yaw: this.seaward(p),
          };
        }
      }
      const L = p.last || p.at,
        lx = p.goal.x - L.x,
        lz = p.goal.z - L.z,
        l = Math.hypot(lx, lz) || 1,
        k = clamp(((p.x - L.x) * lx + (p.z - L.z) * lz) / l + 3, 0, l);
      tx = L.x + (lx / l) * k - (lz / l) * p.offset;
      tz = L.z + (lz / l) * k + (lx / l) * p.offset;
    }
    // other people: lean away early instead of bumping and spinning round
    let push = 0,
      slow = 1;
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw);
    const near = (o, r) => {
      const ox = o.x - p.x,
        oz = o.z - p.z;
      if (ox * ox + oz * oz > 12) return;
      const f = ox * s + oz * c,
        u = ox * c - oz * s;
      if (f < 0.1 || f > 3.2 || Math.abs(u) > r) return;
      push += (u >= 0 ? -1 : 1) * (1 - Math.abs(u) / r) * (1 - f / 3.6);
      if (f < 0.85) slow = Math.min(slow, 0.25);
    };
    if (d2 < 3600) {
      for (const o of this.walkers) if (o !== p && o.with !== p && p.with !== o) near(o, 0.7);
      for (const G of this.chats) for (const o of G.people) near(o, 0.8);
      near(player, 0.8);
    }
    let stop = !!p.pause && !p.scare;
    // cars: wait at the kerb, or jump clear if one is coming at you
    for (const q of W.moving) {
      const ox = q.x - p.x,
        oz = q.z - p.z,
        o2 = ox * ox + oz * oz;
      if (o2 > 190 || !q.fast) continue;
      const f = ox * s + oz * c,
        v = q.speed || 5,
        cs = Math.sin(q.yaw),
        cc = Math.cos(q.yaw),
        ahead = -(ox * cs + oz * cc),
        off = -(ox * cc - oz * cs);
      if (q.player && ahead > -1 && ahead < 3 + v * 0.9 && Math.abs(off) < 1.7 && v > 3) p.scare = { t: 1.3, yaw: q.yaw + (off >= 0 ? 1.45 : -1.45) };
      else if (o2 < 60 && f > 0 && W.sdf(W.road, p.x, p.z) < 0.4 && W.sdf(W.road, p.x + s * 1.6, p.z + c * 1.6) > 0) stop = true;
    }
    let want = Math.atan2(tx - p.x, tz - p.z) + clamp(push, -1, 1) * 0.75,
      goal = stop ? 0 : top * slow,
      gait = p.gait,
      turn = 2.1;
    if (p.scare) {
      p.scare.t -= dt;
      want = p.scare.yaw;
      goal = 4.2;
      turn = 11;
      gait = 'run';
      if (p.scare.t <= 0) p.scare = null;
      if (!p.yelled) {
        p.yelled = 6;
        this.onYell && this.onYell(p);
      }
    }
    if (p.yelled) p.yelled = Math.max(0, p.yelled - dt);
    if (stop && p.pause && p.pause.yaw != null) want = p.pause.yaw;
    const err = turnTo(want, p.yaw);
    p.spin = lerp(p.spin || 0, clamp(err * 2.6, -turn, turn), 1 - Math.exp(-7 * dt));
    if (goal > 0 || (p.pause && Math.abs(err) > 0.06)) p.yaw += p.spin * dt;
    if (goal > 0) goal *= Math.max(0.45, 1 - Math.abs(err) * 0.45);
    p.v += clamp(goal - p.v, -3.2 * dt, 1.9 * dt * (p.scare ? 6 : 1));
    if (p.v < 0.12 && goal === 0) p.v = 0;
    if (p.v > 0.12) {
      const cl = clip(gait);
      p.rig.play(gait, 0.35);
      p.rate = clamp(p.v / (cl.speed * p.scale), 0.55, 1.5); // the feet go as fast as the ground
    } else {
      p.rig.play(p.pause ? p.pause.clip : act(p, 'idle'), 0.45);
      p.rate = 1;
    }
    if (p.v > 0) {
      const ox = p.x,
        oz = p.z;
      p.x += Math.sin(p.yaw) * p.v * dt;
      p.z += Math.cos(p.yaw) * p.v * dt;
      if (d2 < 4900) {
        [p.x, p.z] = W.collide(p.x, p.z, 0.28, W.ground(p.x, p.z));
        const went = Math.hypot(p.x - ox, p.z - oz);
        p.stuck = went < p.v * dt * 0.5 ? (p.stuck || 0) + dt : 0;
        if (p.stuck > 1.2) {
          p.stuck = 0;
          if (p.with) {
            p.side *= -1;
          } else {
            p.goal = p.last || p.goal;
            p.last = null;
          }
        }
      }
    }
    const y = W.ground(p.x, p.z);
    p.y = p.y == null ? y : lerp(p.y, y, 1 - Math.exp(-14 * dt));
  }

  // turn toward the water if there is any nearby, otherwise carry on facing the same way
  seaward(p) {
    let best = null,
      bd = 1e9;
    for (let a = 0; a < 6.28; a += 0.52)
      for (let d = 6; d < 46; d += 8)
        if (this.world.sdf(this.world.land, p.x + Math.sin(a) * d, p.z + Math.cos(a) * d) < 0 && d < bd) {
          bd = d;
          best = a;
        }
    return best;
  }

  update(dt, player, cam) {
    const first = !this.started && player.y != null;
    if (first) this.started = true;
    for (const G of this.chats) {
      const q = G.people[0],
        d = Math.hypot(q.x - player.x, q.z - player.z);
      if (d > 74 && player.y != null && !player.inside && !player.racing) this.regroup(G, player, first);
      if (d < 70) this.converse(G, dt);
    }
    for (const p of this.list) {
      const dx = p.x - cam.x,
        dz = p.z - cam.z,
        d2 = dx * dx + dz * dz,
        reach = p.fixed ? Math.min(p.reach, 66) : 100,
        show = d2 < reach * reach && !(p.inside && !player.inside) && !(player.inside && !p.inside),
        L = player.look,
        ahead = L ? dx * L.x + dz * L.z : 1,
        seen = !L || d2 < 90 || (ahead > 0 && Math.abs(dx * L.z - dz * L.x) < ahead * 1.35 + 3);
      if (p.wrap.enabled !== show) p.wrap.enabled = show;
      if (player.racing && !p.fixed) {
        p.wrap.enabled = false;
        continue;
      }
      if (!show) {
        if (player.y != null && !player.inside && !player.racing) {
          if (!p.fixed && !p.with) this.arrive(p, player, first);
          else if (p.seat) this.reseat(p, player, first);
        }
        if (p.fixed || p.with == null || d2 > 40000) continue;
      }
      if (p.busy) {
        // talking to you
        const e = turnTo(Math.atan2(player.x - p.x, player.z - p.z), p.yaw);
        if (!p.seat && !p.sits) p.yaw += clamp(e * 4, -3, 3) * dt;
        p.wrap.setEulerAngles(0, (p.yaw * 180) / Math.PI, 0);
        p.v = 0;
        p.rate = 1;
      } else if (!p.fixed) {
        this.walk(p, dt, player, d2);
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
      const skip = d2 > 50 * 50 ? 3 : d2 > 30 * 30 || (p.fixed && d2 > 100) ? 2 : 1;
      p.acc = Math.min((p.acc || 0) + dt, 0.5);
      p.k++;
      p.fresh = seen && p.k % skip === 0;
      if (!p.fresh) continue;
      p.rig.update(p.acc, p.rate || 1);
      p.acc = 0;
    }
  }

  // who is close enough to talk to, and roughly in front of you
  nearest(x, z, y, look, inside) {
    let b = null,
      bd = 2.4;
    for (const p of this.list) {
      if (!p.wrap.enabled || !!p.inside !== !!inside || Math.abs((p.y || 0) - y) > 1.6) continue;
      const dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz);
      if (d > bd || (look && (dx * look.x + dz * look.z) / (d || 1) < 0.25)) continue;
      bd = d;
      b = p;
    }
    return b;
  }
}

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
  const addPoint = (x, z) => {
    const p = { x, z, links: [] },
      k = key(x, z);
    pts.push(p);
    let g = grid.get(k);
    if (!g) grid.set(k, (g = []));
    g.push(p);
  };
  // both ends of every zebra crossing first, so there is always a way over
  for (const q of world.zebras || [])
    for (const e of [-1, 1])
      for (let o = q.w; o < q.w + 5; o += 0.4) {
        const x = q.x - q.dz * o * e,
          z = q.z + q.dx * o * e;
        if (world.sdf(world.road, x, z) < -0.9) {
          if (ok(x, z, 0.4)) addPoint(x, z);
          break;
        }
      }
  for (let i = 0; i < 80000 && pts.length < 3400; i++) {
    const x = lerp(box[0], box[2], r()),
      z = lerp(box[1], box[3], r());
    if (!ok(x, z, 0.7) || world.sdf(world.road, x, z) > -0.8) continue;
    if (around(x, z).some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 30)) continue;
    addPoint(x, z);
  }
  // race barriers are a wall, except where there is a gap in them
  const fenced = (x, z, m = 0.42) => {
    if (!world.barriers) return false;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [ax, az, bx, bz] of world.barriers.get((Math.floor(x / 6) + i) * 4096 + Math.floor(z / 6) + j) || []) {
          const dx = bx - ax,
            dz = bz - az,
            t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
          if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < m * m) return true;
        }
    return false;
  };
  const clear = (a, b) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z),
      n = Math.ceil(d * 1.3);
    let road = 0,
      off = 0,
      y = world.ground(a.x, a.z);
    for (let i = 1; i <= n; i++) {
      const x = lerp(a.x, b.x, i / n),
        z = lerp(a.z, b.z, i / n);
      if (!ok(x, z, 0.45)) return 0;
      if (fenced(x, z)) return 0;
      const h = world.ground(x, z);
      if (Math.abs(h - y) > 0.5) return 0;
      y = h;
      if (world.sdf(world.road, x, z) > 0) {
        road += d / n;
        if (
          !(world.zebras || []).some(
            (q) => Math.abs((x - q.x) * q.dx + (z - q.z) * q.dz) < 2.4 && Math.abs((z - q.z) * q.dx - (x - q.x) * q.dz) < q.w + 1,
          )
        )
          off += d / n;
      }
    }
    return road > 15 || off > 2.2 ? 0 : road > 0.4 ? 2 : 1;
  };
  for (const a of pts)
    for (const b of around(a.x, a.z)) {
      if (b === a || a.links.some((q) => q[0] === b)) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > 19) continue;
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
