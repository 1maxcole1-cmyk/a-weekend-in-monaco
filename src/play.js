import * as pc from '../vendor/playcanvas.min.mjs';
import { MB, clamp, lerp, lin, makeMaterial, meshEntity } from './kit.js';
import { MODELS } from './vehicles.js';
import { LOOKS, STOCK } from './shops.js';
import { HAILS, HAIL_TEXT, Talk, YELLS } from './talk.js';
import { isWoman, LADIES, MEN } from './crowd.js';
import { makeCup } from './cafe.js';

export const euro = (n) => '€' + Math.round(n).toLocaleString('en-US');
const DEG = 180 / Math.PI,
  any = (L) => L[Math.floor(Math.random() * L.length)];

// Who has a job this weekend, and where they stand
export function cast(world, circuit, shops, spots) {
  const out = [],
    on = (p) => ({ x: p[0], y: p[1], z: p[2] }),
    r = (() => {
      let s = 7;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })();
  circuit.pit.forEach((g, i) => {
    const out2 = g.yaw + Math.PI;
    if (i === 0) {
      const f = g.front;
      out.push({ x: f[0], y: world.ground(f[0], f[2]), z: f[2], yaw: g.yaw + Math.PI, who: 'crew', clip: 'phone', role: 'engineer', reach: 90 });
    }
    if (i === 3) {
      const f = g.front;
      out.push({ x: f[0], y: world.ground(f[0], f[2]), z: f[2], yaw: g.yaw + Math.PI, who: 'b2', clip: 'idle', role: 'rival', reach: 80 });
    }
    g.crew
      .slice(0, i % 3 === 0 ? 3 : 2)
      .forEach((c, k) =>
        out.push({
          ...on(c),
          yaw: g.yaw + (k === 2 ? out2 - g.yaw : (r() - 0.5) * 3),
          who: 'crew',
          clip: ['idle', 'crouch', 'phone'][k],
          role: 'mechanic',
          reach: 50,
        }),
      );
  });
  for (const s of shops.list) {
    const G = s.guard.at,
      R = s.room;
    out.push({ x: G[0], y: world.ground(G[0], G[2]), z: G[2], yaw: s.guard.yaw, who: 'guard', clip: 'idle', role: 'guard', reach: 80 });
    out.push({ ...R.clerk, y: R.y, who: LOOKS[s.id].clerk, clip: 'idle', role: LOOKS[s.id].role, inside: true, reach: 66 });
    for (const q of R.staff || []) out.push({ ...q, y: R.y, inside: true, reach: 66 });
    if (R.pianist) out.push({ ...R.pianist, y: R.y + 0.08, who: 'm14', clip: 'sit', inside: true, sits: true, reach: 66 });
    // customers
    R.seats.forEach((q, i) => {
      if (r() < 0.9)
        out.push({ ...q, who: i % 2 ? any2(MEN, r) : any2(LADIES, r), clip: ['sit', 'sitlook', 'sit2'][Math.floor(r() * 3)], sits: true, reach: 66 });
    });
    if (s.id !== 'salon') {
      const n = 2;
      for (let i = 0; i < n; i++)
        out.push({
          x: R.x + (i - 0.6) * 2.4,
          y: R.y,
          z: 2.9 + i * 1.2,
          yaw: r() * 6,
          who: i % 2 ? any2(MEN, r) : any2(LADIES, r),
          clip: i % 2 ? 'look' : 'bag',
          inside: true,
          reach: 66,
        });
    }
  }
  for (const s of spots) out.push({ ...s, y: world.ground(s.x, s.z) });
  return out;
}
const any2 = (L, r) => L[Math.floor(r() * L.length)];

// Everything that happens to you: shops, cars, talking, getting hurt, sleep
export class Play {
  constructor(c) {
    Object.assign(this, c);
    this.talk = new Talk(this.sound, this.input, this.crowd);
    this.health = 100;
    this.inside = null;
    this.bought = new Set();
    this.hail = 9;
    this.chat = 5;
    this.black = document.getElementById('black');
    this.veil = document.getElementById('hurt');
    this.bubble = document.getElementById('bubble');
    this.crowd.onYell = (p) => this.shout(p, any(YELLS[isWoman(p.who) ? 'f' : 'm']));
    this.food = new pc.Entity('food');
    this.app.root.addChild(this.food);
  }

  // ---------- small helpers ----------
  fade(then, hold = 500) {
    if (this.fading) return;
    this.fading = true;
    this.black.classList.add('show');
    setTimeout(() => {
      then();
      setTimeout(() => {
        this.black.classList.remove('show');
        this.fading = false;
      }, hold);
    }, 380);
  }
  shout(p, id, text) {
    this.sound.voice(id, { at: p, gain: 1.1 });
    if (text) {
      this.bubble.textContent = text;
      this.over = { p, t: 2.6 };
    }
  }
  pay(n) {
    if (this.hud.money < n) {
      this.hud.toast(`That costs ${euro(n)}. You have ${euro(this.hud.money)}. Win on Sunday and come back.`);
      return false;
    }
    this.hud.pay(n);
    this.sound.play('buy');
    return true;
  }

  // ---------- going in and out ----------
  enter(shop) {
    this.fade(() => {
      const R = shop.room,
        p = this.player;
      this.inside = shop;
      this.sound.play('door');
      this.shown = [];
      const stay = new Set([R.root, p.dressed.wrap, p.trunks.wrap, this.cam, this.food, ...this.crowd.list.map((q) => q.wrap)]);
      for (const e of this.app.root.children) if (e.enabled && !stay.has(e) && e.name !== 'room light') (this.shown.push(e), (e.enabled = false));
      this.shops.show(R);
      this.outside = p.world;
      p.world = R.world;
      p.wear(p.dressed);
      p.place(R.enter.x, R.enter.z, R.enter.yaw);
      p.sy = null;
      p.camDist = 3.2;
      document.body.classList.add('indoors');
      this.hud.place(shop.title);
      this.sound.warm(
        ...['', '_buy', '_bye'].map(
          (q) => ({ vauclair: 'vau', delacour: 'del_', lysandre: 'lys', rossa: 'ros', aldwych: 'ald', salon: 'din', aurelia: 'hotel' })[shop.id] + q,
        ),
      );
    });
  }
  exit(then) {
    this.fade(() => {
      this.back();
      then && then();
    });
  }
  back() {
    const s = this.inside,
      p = this.player;
    if (!s) return;
    this.inside = null;
    this.sound.play('door');
    for (const e of this.shown) e.enabled = true;
    this.shops.show(null);
    p.world = this.outside;
    p.place(s.step[0], s.step[2], s.out);
    p.sy = null;
    p.camDist = 3.7;
    this.clearTable();
    document.body.classList.remove('indoors');
    this.crowd.started = false;
  }

  // ---------- buying ----------
  buy(it, shop) {
    const w = this.wardrobe;
    const mine = this.bought.has(it.id);
    if (!mine && !this.pay(it.price)) return;
    this.bought.add(it.id);
    const code = { vauclair: 'vau', delacour: 'del_', lysandre: 'lys', rossa: 'ros', aldwych: 'ald' }[shop.id];
    const clerk = this.crowd.list.find((q) => q.role === shop.id);
    if (!mine && code) this.sound.voice(code === 'del_' ? 'del_buy' : code + '_buy', { at: clerk, gain: 1.5, solo: true });
    if (it.wear) w.wear(it.wear);
    if (it.watch) w.watch(it.watch, it.face);
    if (it.shades) w.shades(it.shades);
    if (it.bag) w.bag(it.bag);
    if (it.car && !mine) {
      const k = shop.kerb,
        v = this.garage.car(it.car, k[0], k[2], shop.out + Math.PI / 2, { mine: true });
      v.name = MODELS[it.car].name;
      this.hud.marks.push({ id: 'car-' + it.id, v, x: v.x, z: v.z, mine: true });
      this.hud.toast(`${v.name}. She's waiting outside.`);
    } else if (!mine) this.hud.toast(it.name + '. Yours.');
  }

  // ---------- the restaurant ----------
  dine() {
    const R = this.shops.shops.salon.room,
      s = R.mine[1];
    this.player.sit(s);
    this.table = s;
    setTimeout(() => this.inside && this.hud.menu({ title: 'Le Grand Salon', items: STOCK.salon }, (d) => this.order(d)), 900);
  }
  order(d) {
    this.hud.menu(null);
    this.input.free = false;
    this.input.lock();
    if (!d || !this.table) return;
    if (!this.pay(d.price)) return;
    this.hud.toast(d.name + ', on its way.');
    setTimeout(() => {
      if (!this.table) return;
      this.serve(d);
      this.sound.voice('din_eat', { gain: 0.9 });
    }, 3200);
  }
  serve(d) {
    this.clearTable();
    const m = new MB(),
      g = new MB(),
      s = this.table,
      f = [Math.sin(s.yaw), Math.cos(s.yaw)],
      x = s.x + f[0] * 0.5,
      z = s.z + f[1] * 0.5,
      y = s.y + 0.78,
      W = [250, 250, 248];
    if (d.eat === 'champagne') {
      g.tube([x, y + 0.09, z], [x, y + 0.25, z], 0.022, [236, 206, 120], 12, 0.028);
      m.tube([x, y, z], [x, y + 0.005, z], 0.032, W, 14);
      m.tube([x, y, z], [x, y + 0.09, z], 0.004, W, 6);
    } else {
      m.tube([x, y, z], [x, y + 0.018, z], 0.13, W, 26, 0.16);
      const top = y + 0.02;
      if (d.eat === 'steak') {
        m.box(x - 0.03, top + 0.015, z, 0.13, 0.035, 0.09, [92, 46, 30], 0.4);
        for (let i = 0; i < 22; i++)
          m.box(
            x + 0.07 + Math.sin(i * 5) * 0.025,
            top + 0.008 + (i % 5) * 0.008,
            z + Math.cos(i * 3) * 0.05,
            0.075,
            0.006,
            0.006,
            [232, 184, 84],
            i,
          );
      } else if (d.eat === 'lobster') {
        for (let i = 0; i < 6; i++) m.sphere(x - 0.08 + i * 0.026, top + 0.025, z, 0.03 - i * 0.0022, [206, 52, 28], 12, 0.9);
        for (const e of [-1, 1]) m.sphere(x - 0.09, top + 0.02, z + e * 0.07, 0.028, [196, 44, 24], 12, 0.6);
        m.sphere(x + 0.08, top + 0.02, z + 0.06, 0.022, [246, 214, 60], 12);
      } else if (d.eat === 'oysters')
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047;
          m.sphere(x + Math.cos(a) * 0.085, top + 0.012, z + Math.sin(a) * 0.085, 0.036, [150, 146, 136], 10, 0.4);
          m.sphere(x + Math.cos(a) * 0.085, top + 0.022, z + Math.sin(a) * 0.085, 0.022, [226, 218, 204], 10, 0.4);
        }
      else {
        m.tube([x, top, z], [x, top + 0.06, z], 0.05, W, 20);
        m.sphere(x, top + 0.072, z, 0.05, [240, 200, 100], 16, 0.7);
      }
    }
    this.food.addChild(meshEntity(this.app, 'plate', lin(m), makeMaterial({ gloss: 0.7 }), { castShadows: false }));
    if (g.count) this.food.addChild(meshEntity(this.app, 'glass', lin(g), makeMaterial({ gloss: 0.95, opacity: 0.6 }), { castShadows: false }));
    this.meal = { d, left: 3 };
  }
  clearTable() {
    for (const e of [...this.food.children]) e.destroy();
    this.meal = null;
  }
  bite() {
    const M = this.meal;
    this.player.body.rig.overlay('drink', 'armR', 17.2);
    setTimeout(() => this.player.body.rig.endOverlay(), 2300);
    this.sound.play(M.d.eat === 'champagne' ? 'sip' : 'fork');
    M.left--;
    this.heal(25);
    for (const e of this.food.children) if (e.name === 'glass') e.setLocalScale(1, 1, 1);
    if (M.left <= 0) {
      this.clearTable();
      this.hud.toast(any(['Perfect.', 'Worth every euro.', 'That was the best thing you have eaten all year.']));
    }
  }

  // ---------- getting hurt ----------
  heal(n) {
    this.health = Math.min(100, this.health + n);
  }
  hurt(n, why) {
    if (this.fading || this.safe > 0) return;
    this.health -= n;
    this.safe = 0.8;
    this.flash = 1;
    this.sound.play('hurt');
    this.player.shake = Math.min(1, n / 40);
    if (this.health <= 0) this.faint(why);
    else if (this.health < 40)
      this.hud.toast(any(["That's going to bruise. Walk it off, or go and eat something.", 'You need to sit down for a minute.']));
  }
  faint(why) {
    this.health = 0;
    const p = this.player;
    this.input.on = false;
    this.fade(() => {
      if (this.garage.now) this.garage.exit(true);
      const at = this.aid;
      p.wear(p.dressed);
      p.swim = 0;
      p.lie = 0;
      p.place(at.x, at.z, at.yaw);
      p.sy = null;
      this.health = 60;
      this.input.on = true;
      this.hud.toast(why || 'The medics got you. Nothing broken.');
      const m = this.crowd.list.find((q) => q.role === 'medic');
      if (m) setTimeout(() => this.player.state === 'walk' && this.talk.open(m, (d, q) => this.choose(d, q)), 1700);
    }, 1300);
  }

  // ---------- what people offer you ----------
  choose(does, who) {
    const hud = this.hud;
    if (does === 'race') this.toRace();
    else if (does === 'photo') {
      this.sound.play('shutter');
      this.flash2 = 1;
      who.rig.play(isWoman(who.who) ? 'fphoto' : 'photo', 0.3);
    } else if (does === 'table') this.dine();
    else if (does === 'sleep' || does === 'raceday')
      this.fade(() => {
        const h = this.time(),
          day = Math.floor(h / 24);
        this.time(does === 'raceday' ? 48 + 10 : (h % 24 < 7 ? day * 24 : (day + 1) * 24) + 8.5);
        this.health = 100;
        this.back();
        hud.toast(does === 'raceday' ? 'Race day. The engineer is waiting at your garage.' : 'Good morning. You slept very well.');
      }, 900);
    else if (does === 'bike') {
      if (!this.pay(25)) return;
      const b = this.garage.list
        .filter((v) => v.type === 'bike')
        .sort((a, c) => Math.hypot(a.x - who.x, a.z - who.z) - Math.hypot(c.x - who.x, c.z - who.z));
      for (const v of b) v.locked = false;
      hud.toast('Take whichever bike you like.');
    } else if (does === 'speedboat' || does === 'yacht') {
      const v = this.garage.list.find((q) => q.type === 'boat' && (q.size === 'yacht') === (does === 'yacht'));
      if (!v.locked) hud.toast("She's already yours for the weekend.");
      else if (this.pay(does === 'yacht' ? 12000 : 900)) {
        v.locked = false;
        this.fade(() => this.garage.enter(v));
      }
    }
  }
  toRace() {
    this.fade(() => {
      if (this.inside) this.back();
      this.race.start();
    }, 700);
  }

  // ---------- E ----------
  interact(dt) {
    const p = this.player,
      I = this.input,
      at = (q, d) => Math.hypot(q.x - p.x, q.z - p.z) < d;
    let line = null,
      act = null;
    if (this.talk.who || this.hud.menuOpen || this.fading) {
      this.hud.prompt(null);
      I.use = false;
      return true;
    }
    if (p.state === 'drive') {
      const v = this.garage.now;
      if (v && Math.hypot(v.vx, v.vz) < 6) {
        line = v.type === 'bike' ? 'Get off' : v.type === 'boat' ? 'Leave the boat' : 'Get out';
        act = () => this.garage.exit() || this.hud.toast('No room to get out here.');
      }
    } else if (p.state === 'sit' && this.table && p.seat === this.table) {
      if (this.meal) {
        line = this.meal.d.eat === 'champagne' ? 'Take a sip' : 'Take a bite';
        act = () => this.bite();
        this.wait = Math.max(0, (this.wait || 0) - dt);
        if (this.wait > 0) line = act = null;
        else {
          const f = act;
          act = () => {
            f();
            this.wait = 2.6;
          };
        }
      } else {
        line = 'Get up';
        act = () => {
          this.table = null;
          p.stand();
        };
      }
    } else if (p.state === 'walk') {
      const who = this.crowd.nearest(p.x, p.z, p.y, { x: Math.sin(p.camYaw), z: Math.cos(p.camYaw) }, this.inside),
        door = !this.inside && this.shops.list.find((s) => at(s.door, 1.5) && Math.abs(s.door.y - p.y) < 1.5),
        car = !this.inside && this.garage.nearest(p),
        R = this.inside && this.inside.room;
      let it = null;
      if (R) {
        let bd = 1e9;
        for (const s of R.spots) {
          const d = Math.hypot(s.x - p.x, s.z - p.z) - s.reach;
          if (d < 0 && d < bd) {
            bd = d;
            it = s.item;
          }
        }
      }
      if (R && p.z < 2.1 && Math.abs(p.x - R.x) < 1.5) {
        line = 'Go outside';
        act = () => this.exit();
      } else if (R && R.bed && Math.hypot(R.bed.x - p.x, R.bed.z - p.z) < 1.9) {
        line = 'Sleep until morning';
        act = () => this.choose('sleep');
      } else if (it && !(who && who.role && at(who, 1.6))) {
        const own = this.bought.has(it.id);
        if (!(own && it.car)) {
          line = own ? `Put on the ${it.name.toLowerCase()}` : `Buy: ${it.name}, ${euro(it.price)}`;
          act = () => this.buy(it, this.inside);
        } else line = null;
      } else if (door) {
        line = 'Go into ' + door.title;
        act = () => this.enter(door);
      } else if (car) {
        line =
          car.type === 'bike'
            ? 'Ride the bike'
            : car.type === 'boat'
              ? `Take the ${car.name} out`
              : car.valet
                ? `Take the ${car.name} for a spin`
                : `Drive the ${car.name}`;
        act = () => {
          if (p.cup) {
            p.cup.destroy();
            p.cup = null;
            this.hud.drink(null);
            p.body.rig.endOverlay();
          }
          this.garage.enter(car);
          if (!this.told) {
            this.told = true;
            this.hud.toast(
              car.type === 'bike'
                ? 'W to pedal, Shift to push harder.'
                : car.type === 'boat'
                  ? 'W for power, A and D to steer.'
                  : 'W to go, S to brake, Space for the handbrake.',
            );
          }
        };
      } else if (who && !who.scare && !(who.sits && !who.role)) {
        const name = {
          engineer: 'your engineer',
          rival: 'Viktor Maas',
          bikes: 'the bike man',
          boats: 'the harbor master',
          hotel: 'reception',
          medic: 'the medic',
        }[who.role];
        line =
          'Talk to ' +
          (name ||
            (who.role
              ? who.role === 'guard'
                ? 'the doorman'
                : who.role === 'mechanic'
                  ? 'the mechanic'
                  : isWoman(who.who)
                    ? 'her'
                    : 'him'
              : who.who === 'police'
                ? 'the officer'
                : isWoman(who.who)
                  ? 'her'
                  : 'him'));
        act = () => this.talk.open(who, (d, q) => this.choose(d, q));
      }
    }
    if (!line) return false;
    this.hud.prompt(line);
    if (I.use) {
      I.use = false;
      if (act) act();
    }
    return true;
  }

  // ---------- every frame ----------
  update(dt, night) {
    const p = this.player,
      G = this.garage,
      v = G.now;
    this.safe = Math.max(0, (this.safe || 0) - dt);
    G.night(night);
    this.talk.update(dt, p);
    if (!this.inside) {
      G.update(dt, this.input);
      if (G.now) this.input.jump = false;
    }
    for (const e of G.events) {
      if (typeof e === 'string') {
        this.sound.play(e);
        if (e === 'sunk') {
          this.hud.toast("That's an expensive way to go for a swim.");
          this.hurt(12);
        }
      } else {
        this.sound.crash(e.crash);
        p.shake = Math.min(1, e.crash / 16);
        if (e.crash > 9) this.hurt((e.crash - 9) * (e.v.type === 'bike' ? 7 : 3.2), 'You hit that wall hard. The medics got you out.');
        if (e.v.type === 'bike' && e.crash > 5.5 && G.now === e.v) (G.exit(true), this.hurt(14));
      }
    }
    G.events.length = 0;
    this.motor(dt);
    // stepping in front of a car
    if ((p.state === 'walk' || p.state === 'fall') && !this.inside)
      for (const q of this.traffic.cars) {
        if (q.v < 2.6) continue;
        const dx = p.x - q.x,
          dz = p.z - q.z;
        if (dx * dx + dz * dz > 14 || Math.abs((q.y ?? p.y) - p.y) > 2) continue;
        const s = Math.sin(q.solid.yaw),
          c = Math.cos(q.solid.yaw),
          f = dx * s + dz * c,
          u = dx * c - dz * s;
        if (f > 0 && f < q.solid.len + q.solid.r + 0.6 && Math.abs(u) < q.solid.r + 0.35) {
          this.hurt(q.v * 6.5, 'You were hit by a car. The medics got you.');
          p.speed = 0;
          p.knock = { x: s * q.v * 0.55 + c * Math.sign(u) * 1.5, z: c * q.v * 0.55 - s * Math.sign(u) * 1.5, t: 0.5 };
          q.v = 0;
          break;
        }
      }
    // long drops
    if (p.state === 'fall') this.top = Math.max(this.top ?? -99, p.y);
    else {
      if (this.top != null && p.state === 'walk' && this.top - p.y > 3.6)
        this.hurt((this.top - p.y - 3.6) * 17 + 8, 'That was a long way down. The medics got you.');
      this.top = null;
    }
    p.hurtWalk = this.health < 40;
    if (this.health < 100) this.health = Math.min(100, this.health + dt * (this.health < 40 ? 0.9 : 1.4));
    this.flash = Math.max(0, (this.flash || 0) - dt * 1.6);
    const red = clamp(this.flash * 0.7 + clamp((45 - this.health) / 45, 0, 1) * 0.55, 0, 1);
    if (Math.abs(red - (this.red ?? -1)) > 0.01) this.veil.style.opacity = this.red = red;
    this.hud.health(this.health);
    this.hud.speed(v ? Math.round(p.speed * (v.type === 'boat' ? 1.944 : 3.6)) : null, v && v.type === 'boat' ? 'knots' : 'km/h');
    this.wardrobe.update();
    for (const m of this.hud.marks) if (m.v) ((m.x = m.v.x), (m.z = m.v.z), (m.hide = m.v === G.now));
    this.murmurs(dt);
    if (this.over) {
      this.over.t -= dt;
      const q = this.over.p,
        c = this.cam.camera.worldToScreen(new pc.Vec3(q.x, (q.y || 0) + 1.98, q.z)),
        far = Math.hypot(q.x - p.x, q.z - p.z);
      const ok = c.z > 0 && far < 22 && this.over.t > 0;
      this.bubble.classList.toggle('show', ok);
      if (ok) this.bubble.style.transform = `translate(${c.x}px, ${c.y}px) translate(-50%, -100%)`;
      if (this.over.t <= 0) this.over = null;
    }
  }

  // people call out as you go by, and you can hear the ones who are chatting
  murmurs(dt) {
    if (this.talk.who || this.race.on) return;
    const p = this.player;
    this.hail -= dt;
    if (this.hail < 0 && !this.inside) {
      this.hail = 3;
      const w = this.crowd.walkers.filter(
        (q) => q.wrap.enabled && !q.busy && q.who !== 'police' && q.who !== 'guard' && Math.hypot(q.x - p.x, q.z - p.z) < 9,
      );
      if (w.length && Math.random() < 0.7) {
        const q = any(w),
          id = any(HAILS[isWoman(q.who) ? 'f' : 'm']);
        this.shout(q, id, HAIL_TEXT[id]);
        if (!q.pause && !q.with)
          q.pause = { clip: isWoman(q.who) ? any(['fphoto', 'fcheer']) : any(['photo', 'cheer']), t: 2.8, yaw: Math.atan2(p.x - q.x, p.z - q.z) };
        this.hail = 14 + Math.random() * 16;
      }
    }
    this.chat -= dt;
    if (this.chat < 0) {
      this.chat = 2;
      const near = this.crowd.chats.map((g) => g.people[g.turn || 0]).filter((q) => q && q.wrap.enabled && Math.hypot(q.x - p.x, q.z - p.z) < 16);
      const pool = near.length
        ? near
        : this.inside && this.inside.id === 'salon'
          ? this.crowd.list.filter((q) => q.sits && q.wrap.enabled && Math.hypot(q.x - p.x, q.z - p.z) < 8)
          : [];
      if (pool.length) {
        const q = any(pool);
        this.sound.voice(any(isWoman(q.who) ? ['c1', 'c3', 'c5', 'c8', 'c10'] : ['c2', 'c4', 'c6', 'c7', 'c9']), { at: q, gain: 0.8 });
        this.chat = 7 + Math.random() * 5;
      }
    }
  }

  // a gearbox, more or less
  motor() {
    const v = this.garage.now,
      S = this.sound;
    if (v !== this.motorOf) {
      if (this.eng) this.eng.stop();
      this.eng = v && v.type !== 'bike' ? S.engine(v.type === 'boat' ? 'boat' : v.M.voice) : null;
      this.motorOf = v;
      this.gear = 1;
    }
    if (!v) return S.skid(0);
    if (v.type === 'bike') return;
    const sp = Math.abs(v.u);
    if (v.type === 'boat') {
      this.eng && this.eng.set(900 + sp * 130 + Math.max(0, v.gas || 0) * 900, Math.max(0, v.gas || 0) * 0.7 + 0.2, 0.8);
      return;
    }
    const top = v.M.top,
      n = 7,
      hi = (g) => top * Math.pow(g / n, 0.85),
      max = v.M.voice === 'v12s' ? 5200 : v.M.voice === 'v12' ? 8600 : 7200;
    if (sp > hi(this.gear) * 0.97 && this.gear < n) this.gear++;
    else if (this.gear > 1 && sp < hi(this.gear - 1) * 0.72) this.gear--;
    const rpm = lerp(950, max, clamp(sp / hi(this.gear), 0, 1)) + (sp < 1 ? Math.max(0, v.gas || 0) * 1800 : 0);
    this.eng && this.eng.set(rpm, Math.max(0.08, v.gas || 0), 0.9);
    S.skid(clamp((v.slide - 2.2) / 7, 0, 1) * (sp > 4 ? 1 : 0));
  }

  ambience() {
    const p = this.player;
    let n = 0;
    for (const q of this.crowd.list) if (q.wrap.enabled && Math.hypot(q.x - p.x, q.z - p.z) < 26) n++;
    const g = this.circuit.pit[4].at;
    return {
      crowd: clamp(n / 16, 0, 1),
      inside: this.inside && this.inside.id,
      pits: clamp(1 - Math.hypot(g[0] - p.x, g[2] - p.z) / 150, 0, 1),
      speed: this.garage.now ? p.speed : 0,
      boat: this.garage.now && this.garage.now.type === 'boat' ? clamp(p.speed / 14, 0, 1) : 0,
    };
  }
}
void makeCup;
void DEG;
