import * as pc from '../vendor/playcanvas.min.mjs';
import { World } from './world.js';
import { pending } from './materials.js';
import { Sky } from './sky.js';
import { Lights } from './lights.js';
import { makeGround, AREA } from './ground.js';
import { Buildings } from './buildings.js';
import { makeBoats } from './boats.js';
import { Plants } from './plants.js';
import { makePromenade } from './promenade.js';
import { makeProps } from './props.js';
import { Roads, Traffic } from './traffic.js';
import { Lap } from './lap.js';
import { makeCircuit } from './circuit.js';
import { Water } from './water.js';
import { CAFE, makeCafe, makeCup } from './cafe.js';
import { loadClips, loadPerson } from './people.js';
import { Crowd, LADIES, MEN, walkWeb } from './crowd.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Sound } from './sound.js';
import { Garage } from './vehicles.js';
import { makeShops, Wardrobe } from './shops.js';
import { cast, Play } from './play.js';
import { Race } from './race.js';
import { canvasTex, clamp, earcut2, lerp, mulberry32, smooth } from './kit.js';

let city = null;
const BASE = new URL('../', import.meta.url).href,
  $ = (id) => document.getElementById(id);
const PLACES = [
  [-159, 45, 34, 'The big pool'],
  [-155, -38, 26, 'Le Petit Quai'],
  [-205, 30, 34, 'The pits'],
  [-222, -20, 60, 'The start line'],
  [446, -588, 45, 'The hairpin'],
  [500, -665, 40, 'Portier'],
  [400, -330, 90, 'The tunnel'],
  [-165, 130, 60, 'The fair'],
  [296, -470, 90, 'Casino Square'],
  [470, 40, 170, 'The jetty'],
  [-60, -215, 160, 'North quay'],
  [120, 235, 230, 'South quay'],
  [-195, -60, 150, 'The promenade'],
  [-300, 60, 140, 'La Condamine'],
  [60, 380, 330, 'The Rock'],
  [150, -420, 260, 'Monte-Carlo'],
];

async function boot() {
  const canvas = $('stage'),
    say = (t, k) => {
      $('loading-text').textContent = t;
      $('bar').style.width = k * 100 + '%';
      return new Promise((r) => setTimeout(r, 20));
    };
  await say('Unfolding the map', 0.05);
  const device = await pc.createGraphicsDevice(canvas, {
    deviceTypes: [pc.DEVICETYPE_WEBGL2],
    antialias: false,
    powerPreference: 'high-performance',
  });
  const opt = new pc.AppOptions();
  opt.graphicsDevice = device;
  opt.componentSystems = [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem];
  opt.resourceHandlers = [pc.TextureHandler, pc.ContainerHandler];
  const app = new pc.AppBase(canvas);
  app.init(opt);
  device.maxPixelRatio = Math.min(devicePixelRatio, 1.5);
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
  app.setCanvasResolution(pc.RESOLUTION_AUTO);
  addEventListener('resize', () => app.resizeCanvas());
  device.scope.resolve('uNight').setValue(0);
  const reflect = new pc.Layer({ name: 'Reflections' });
  app.scene.layers.push(reflect);

  const people = {},
    who = ['player', 'swim', 'waiter', 'police', 'medic', 'fmedic', 'guard', 'crew', 'chef', ...MEN, ...LADIES];
  const [world] = await Promise.all([
    World.load(BASE + 'data/'),
    loadClips(BASE + 'people/'),
    ...who.map((n) => loadPerson(app, BASE + `people/${n}.glb`).then((r) => (people[n] = r))),
  ]);

  const lap = (world.lap = new Lap(world.map));
  await say('Chilling the sea', 0.35);
  const cam = new pc.Entity('Camera');
  cam.addComponent('camera', {
    fov: 58,
    nearClip: 0.12,
    farClip: 9000,
    layers: [pc.LAYERID_WORLD, pc.LAYERID_DEPTH, pc.LAYERID_SKYBOX, pc.LAYERID_IMMEDIATE, pc.LAYERID_UI],
  });
  app.root.addChild(cam);
  const water = new Water(app, reflect, cam),
    lights = new Lights(app, reflect);
  lights.signs = [];
  lights.bulbs = [];
  const day = daylight(app, water, reflect, lights);

  await say('Paving the streets', 0.42);
  const { root: ground, quay, ledge } = makeGround(app, world, reflect);
  app.root.addChild(ground);
  world.quaySpots = quay;
  pools(app, world, water);
  day.update(0.01, 17.6, 0);
  await say('Planting the trees', 0.5);
  const trees = new Plants(app, world, reflect),
    cafe = makeCafe(app, world, lights),
    circuit = makeCircuit(app, world, reflect, lights),
    promenade = makePromenade(app, world, reflect, ledge, trees, lights, circuit.keep);
  await say('Opening the shops', 0.56);
  const garage = new Garage(app, world, reflect, null),
    shops = makeShops(app, world, reflect, lights, garage);
  await say('Parking the cars', 0.6);
  const SPOTS = [
      { x: -173.6, z: -16.2, yaw: 0.5, who: 'm06', clip: 'idle', role: 'bikes', reach: 80 },
      { x: -134.5, z: -16.5, yaw: 0.9, who: 'm20', clip: 'idle', role: 'boats', reach: 80 },
    ],
    keep = [[CAFE.x + 8, CAFE.z, 15], [-137, -6, 9], [-167, -13, 9], [306, -476, 12], ...promenade.used, ...circuit.keep, ...shops.keep],
    roads = new Roads(world),
    props = makeProps(app, world, reflect, keep, trees, lights, roads, lap);
  trees.finish();
  await say('Mooring the yachts', 0.7);
  const boats = makeBoats(
    app,
    world,
    quay,
    reflect,
    [
      [-134, -14, 20],
      [-128, 20, 8],
    ],
    lights,
  );
  lights.build();
  lights.pools(world);
  await say('Starting the traffic', 0.78);
  const traffic = new Traffic(app, world, reflect, roads);
  await say('Putting up the city', 0.84);
  const start = startPoint(world, promenade),
    built = (city = new Buildings(app, world, reflect));
  void built;
  while (city.update({ x: start[0], z: start[1] }, 1e9)) if (city.tick > 400) break;

  await say('Waking everyone up', 0.94);
  const input = new Input(canvas),
    sound = new Sound(),
    player = new Player(app, world, people, cam, input);
  player.bounds = { x0: AREA.x0 + 12, z0: AREA.z0 + 12, x1: AREA.x1 - 12, z1: AREA.z1 - 12 };
  player.place(...start);
  traffic.onHonk = (c, d) => sound.honk(d);
  const web = walkWeb(
    world,
    [AREA.x0 + 14, AREA.z0 + 14, AREA.x1 - 14, AREA.z1 - 14],
    [[CAFE.x + 6, CAFE.z, 9], ...promenade.used.map((u) => [u[0], u[1], u[2] * 0.72]), ...circuit.keep.map((u) => [u[0], u[1], u[2] * 0.8])],
  );
  const clear = { x: circuit.pit[0].front[0] + 5, z: circuit.pit[0].front[2] + 2 },
    crowd = new Crowd(
      app,
      world,
      people,
      web,
      [
        ...settle(cafe, promenade),
        ...cast(world, circuit, shops, [...SPOTS, { ...clear, yaw: -2, who: 'fmedic', clip: 'idle', role: 'medic', reach: 80 }]),
      ],
      [],
    );

  let drink = null,
    sips = 0,
    sipping = 0,
    started = false,
    t = 0,
    hour = 17.6;
  garage.player = player;
  player.garage = garage;
  traffic.avoid = garage.list;
  fleet(garage, world);
  const hud = new Hud(world, order),
    wheel = promenade.fair.wheel;
  const gate = (promenade.gate = { x: wheel.x + Math.cos(wheel.yaw) * -3.6, z: wheel.z + Math.sin(wheel.yaw) * 3.6 });
  if (world.sdf(world.low, gate.x, gate.z) > -1) {
    gate.x = wheel.x + Math.cos(wheel.yaw) * 3.6;
    gate.z = wheel.z - Math.sin(wheel.yaw) * 3.6;
  }
  const wardrobe = new Wardrobe(app, player),
    time = (h) => {
      if (h != null) hour = h;
      return hour;
    },
    play = new Play({
      app,
      world,
      player,
      cam,
      input,
      hud,
      sound,
      crowd,
      garage,
      shops,
      wardrobe,
      circuit,
      traffic,
      time,
      aid: { x: clear.x - 1.2, z: clear.z + 1, yaw: 1.9 },
    }),
    race = (play.race = new Race({
      app,
      world,
      player,
      cam,
      input,
      hud,
      sound,
      crowd,
      garage,
      wardrobe,
      circuit,
      traffic,
      lap,
      play,
      setTime: time,
    }));
  hud.marks = [
    { x: circuit.pit[0].front[0], z: circuit.pit[0].front[2] },
    ...shops.list.map((q) => ({ x: q.door.x, z: q.door.z, shop: true })),
    ...garage.list.filter((v) => v.mine).map((v) => ({ v, x: v.x, z: v.z, mine: true })),
    ...SPOTS.map((q) => ({ x: q.x, z: q.z, shop: true })),
  ];
  function order(d) {
    hud.menu(null);
    input.free = false;
    input.lock();
    if (!d) return;
    if (player.cup) player.cup.destroy();
    hud.pay(d.price);
    drink = d;
    sips = 0;
    const c = makeCup(app, d);
    player.hold(c);
    sound.play('order');
    hud.drink(1);
    hud.toast(`${d.name}. Find yourself a table.`);
  }
  const spots = [...cafe.tables.flatMap((T) => T.seats), ...promenade.seats, ...props.seats.map((s) => ({ ...s, bench: true }))];
  function freeSeat() {
    let b = null,
      bd = 1.35;
    for (const s of spots) {
      if (s.taken || Math.abs(s.y - player.y) > 1) continue;
      const d = Math.hypot(s.x - player.x, s.z - player.z);
      if (d < bd) {
        bd = d;
        b = s;
      }
    }
    return b;
  }

  function interact(dt) {
    const p = player,
      at = (q, d) => Math.hypot(q.x - p.x, q.z - p.z) < d;
    let line = null,
      act = null;
    if (!(p.state === 'walk' && !play.inside && at(cafe.counter, 1.9)) && play.interact(dt)) return;
    if (hud.menuOpen) {
      hud.prompt(null);
      return;
    }
    if (p.state === 'walk') {
      if (at(cafe.counter, 1.9)) {
        line = p.cup ? 'Order another' : 'See the menu';
        act = () => {
          input.free = true;
          hud.menu(hud.cafe);
        };
      } else if (at(gate, 3.4)) {
        line = 'Ride the big wheel, €8';
        act = () => {
          hud.pay(8);
          let low = null;
          for (const c of promenade.fair.cabs) if (!low || c.getPosition().y < low.getPosition().y) low = c;
          p.ride(low);
          p.rideTime = 0;
          hud.toast('Best seat in town.');
        };
      } else {
        const s = !play.inside && freeSeat();
        if (s) {
          line = 'Sit down';
          act = () => {
            p.sit(s);
            if (p.cup) hud.toast('Take your time.');
          };
        }
      }
    } else if (p.state === 'ride') {
      line = 'Get off';
      act = () => p.leave(gate.x, gate.z, p.yaw);
    } else if (p.state === 'sit') {
      if (p.cup && sips < 4) {
        line = sipping > 0 ? null : 'Take a sip';
        act =
          sipping > 0
            ? null
            : () => {
                p.sip();
                sipping = 3.5;
              };
      } else {
        line = 'Get up';
        act = () => p.stand();
      }
    } else if (p.state === 'swim' && p.exit) {
      line = 'Climb out';
      act = () => p.climbOut();
    }
    if (sipping > 0) {
      const was = sipping;
      sipping -= dt;
      if (was > 1.6 && sipping <= 1.6) {
        sips++;
        hud.drink(1 - sips / 4);
        const L = p.cup && p.cup.findByName('drink');
        if (L) {
          L.setLocalScale(1, 1 - sips * 0.24, 1);
          L.enabled = sips < 4;
        }
      }
      if (sipping <= 0) {
        p.body.rig.endOverlay();
        if (sips >= 4) {
          play.heal(20);
          hud.toast('Nothing else to do. Perfect.');
        }
      }
    }
    hud.prompt(line);
    if (input.use) {
      input.use = false;
      if (act) act();
    }
  }

  const drops = splashes(app);
  let stroke = 0;
  function update(dt) {
    t += dt;
    const c = cam.getPosition();
    if (race.on) hour = 48 + 15.2;
    else hour += started ? dt * (input.fast ? 0.75 : 1 / 60) : dt / 400;
    if (hour >= 72) hour -= 72;
    const { night } = day.update(dt, hour % 24, t);
    if (race.on) {
      race.update(dt);
      day.indoors(false);
      sound.listen(cam);
      crowd.update(dt, { x: player.x, z: player.z, y: player.y, look: player.look, racing: true }, cam.getPosition());
      city.update({ x: player.x + player.look.x * 60, z: player.z + player.look.z * 60 }, 3);
      lights.update(dt, night, player);
      promenade.update(t);
      trees.update(t);
      boats.update(t, cam.getPosition());
      water.update(dt);
      return;
    }
    day.indoors(!!play.inside);
    if (!started) {
      const a = 0.5 + t * 0.012;
      cam.setPosition(-172 + Math.sin(a * 2) * 5, 13 + Math.sin(t * 0.09) * 1.5, -96 + t * 0.5);
      cam.lookAt(-150, 7, 60);
      player.body.rig.play('idle');
      player.body.rig.update(dt);
      player.body.wrap.setPosition(player.x, player.y, player.z);
    } else {
      input.edge(dt);
      if (player.state === 'ride') {
        const q = player.cabin.getPosition();
        player.x = q.x;
        player.y = q.y - 2.3;
        player.z = q.z;
        player.yaw = (promenade.fair.wheel.yaw || 0) + Math.PI;
        player.rideTime += dt;
      }
      if (play.talk.who) input.x = input.y = 0;
      play.update(dt, night);
      if (player.knock) {
        // thrown sideways
        const k = player.knock;
        [player.x, player.z] = player.world.collide(player.x + k.x * dt * k.t * 4, player.z + k.z * dt * k.t * 4, 0.32, player.y + 0.1);
        if ((k.t -= dt) <= 0) player.knock = null;
      }
      player.update(dt);
      interact(dt);
      hud.clock(hour);
      for (const e of player.events) {
        sound.play(e === 'step' && play.inside ? 'heel' : e);
        if (e.startsWith('splash')) {
          drops.burst(player.x, player.level0, player.z, 90, 4.4);
          drink = null;
          sipping = 0;
          hud.drink(null);
          if (!play.swum) {
            play.swum = true;
            hud.toast(e === 'splash' ? 'Refreshing. Swim up to any quay to climb out.' : 'The best pool in town, all to yourself.');
          }
        }
        if (e === 'climb') drops.burst(player.x, player.level0, player.z, 26, 2);
      }
      player.events.length = 0;
      if (player.state === 'swim' && player.lie > 0.5 && Math.floor(player.stroke / Math.PI) !== stroke) {
        stroke = Math.floor(player.stroke / Math.PI);
        sound.play('stroke');
        const s = stroke % 2 ? 0.35 : -0.35;
        drops.burst(
          player.x + Math.sin(player.yaw) * 0.75 + Math.cos(player.yaw) * s,
          player.level0,
          player.z + Math.cos(player.yaw) * 0.75 - Math.sin(player.yaw) * s,
          9,
          1.5,
        );
      }
      const wet = player.state === 'swim';
      water.swimmer(player.x, player.z, wet ? 0.45 + Math.min(1, player.speed * 0.5) : 0);
      hud.minimap(player);
      let near = 1e9,
        cv = 0;
      for (const q of traffic.cars) {
        const d = Math.hypot(q.x - player.x, q.z - player.z);
        if (d < near) {
          near = d;
          cv = q.v;
        }
      }
      sound.listen(cam);
      sound.update(dt, {
        sea: Math.max(0, 1 - Math.abs(world.sdf(world.land, player.x, player.z)) / 6),
        traffic: Math.max(0, 1 - near / 38) * (0.3 + cv / 12),
        fair: Math.max(0, 1 - Math.hypot(player.x - promenade.fair.round.x, player.z - promenade.fair.round.z) / 55),
        night,
        ...play.ambience(),
      });
      let best = 'Monaco',
        bd = 1;
      for (const [x, z, r, n] of PLACES) {
        const d = Math.hypot(player.x - x, player.z - z) / r;
        if (d < bd) {
          bd = d;
          best = n;
        }
      }
      if (!play.inside) hud.place(best);
    }
    if (play.inside) {
      crowd.update(dt, { x: player.x, z: player.z, y: player.y, look: player.look, inside: true }, c);
      return;
    }
    const eye = started ? player : { x: start[0], z: start[1], y: null, look: null };
    for (const q of traffic.cars) q.solid.fast = q.v > 1.5;
    traffic.update(dt, started ? player : { x: -175, z: -60, y: 0 }, crowd.walkers, night);
    crowd.update(dt, { x: eye.x, z: eye.z, y: started ? player.y : 0, look: eye.look }, c);
    city.update(started ? player : { x: c.x, z: c.z }, started ? 4 : 8);
    lights.update(dt, night, started ? player : c);
    promenade.update(t);
    trees.update(t);
    boats.update(t, c);
    drops.update(dt);
    water.update(dt);
  }

  await Promise.all(pending);
  const frame = (day.frame = effects(app, cam)),
    tune = quality(app, frame, water, day.sun);
  app.on('update', (dt) => {
    const slow = dt > 0.05;
    if (slow) update(Math.min(dt, 0.1) / 2);
    update(slow ? Math.min(dt, 0.1) / 2 : dt);
    day.shadows();
    tune(dt);
  });
  app.start();
  await say('Ready', 1); // a slow frame counts as two, so the game keeps real time
  document.body.classList.add('ready');
  const go = () => {
    if (started) return;
    started = true;
    input.on = true;
    input.lock();
    sound.start();
    document.body.classList.add('playing');
    hud.toast('Friday afternoon. The race is on Sunday. The town is yours.');
    sound.warm('h1', 'h2', 'h3', 'h4', 'y1', 'y3', 'c5', 'c6', 'eng');
  };
  $('start').addEventListener('click', go);
  Object.assign(window, {
    game: {
      app,
      pc,
      world,
      player,
      cam,
      crowd,
      cafe,
      boats,
      props,
      circuit,
      lap,
      promenade,
      city,
      traffic,
      trees,
      lights,
      hud,
      input,
      water,
      frame,
      day,
      web,
      update,
      go,
      gate,
      order,
      play,
      race,
      garage,
      shops,
      wardrobe,
      sound,
      time,
    },
  });
}

// your own car, the row outside the casino, the bikes and the boats
function fleet(garage, world) {
  garage.car('rossa', -165.5, -12.6, 1.71, { mine: true });
  const row = ['toro', 'corsa', 'phaeton', 'lime', 'spider', 'wren', 'silver'];
  let n = 0;
  for (let k = 0; k < 40 && n < row.length; k++) {
    const x = 299.5 + k * 0.72 * 0.9,
      z = -469.5 - k * 0.69 * 0.9;
    if (Math.hypot(...world.collide(x, z, 2.1, 0).map((v, i) => v - [x, z][i])) > 0.02) continue;
    garage.car(row[n++], x, z, 0.76, { valet: true });
  }
  for (let i = 0; i < 5; i++) garage.bike(-172.4 + i * 0.95, -17.6 - i * 0.12, 0.1, { locked: true });
  // the first bit of open water beside the quay long enough for a boat
  const put = (size, x0, z0, need) => {
    for (let q = 0; q < 60; q += 1.5)
      for (let a = 0; a < 32; a++) {
        const x = x0 + Math.sin(a * 0.196) * q,
          z = z0 + Math.cos(a * 0.196) * q;
        if (world.sdf(world.land, x, z) > -need) continue;
        for (let h = 0; h < 8; h++) {
          const yaw = h * 0.3927;
          let ok = true;
          for (const f of [-1, -0.5, 0, 0.5, 1]) {
            const px = x + Math.sin(yaw) * f * (size === 'yacht' ? 13 : 5),
              pz = z + Math.cos(yaw) * f * (size === 'yacht' ? 13 : 5),
              c = world.collide(px, pz, need, 0);
            if (world.sdf(world.land, px, pz) > -need || Math.hypot(c[0] - px, c[1] - pz) > 0.05) ok = false;
          }
          if (!ok) continue;
          // point it at open water
          const clear = (w) => {
            let d = 5;
            while (d < 90 && world.sdf(world.land, x + Math.sin(w) * d, z + Math.cos(w) * d) < -need) d += 3;
            return d;
          };
          return garage.boat(size, x, z, clear(yaw) > clear(yaw + Math.PI) ? yaw : yaw + Math.PI, { locked: true });
        }
      }
  };
  put('speed', -128, -14, 2);
  put('yacht', -118, -20, 4);
}

// on the promenade, by the flags, with the harbor on one side
function startPoint(world, promenade) {
  let b = promenade.path[0];
  for (const p of promenade.path) if (Math.abs(p.z + 40) < Math.abs(b.z + 40)) b = p;
  return [b.x - b.nx * 5.5, b.z - b.nz * 5.5, 0.12];
}

// who is sitting, serving and standing around, and where
function settle(cafe, promenade) {
  const r = mulberry32(12),
    men = MEN,
    women = LADIES,
    pick = () => (r() < 0.5 ? men[Math.floor(r() * men.length)] : women[Math.floor(r() * women.length)]),
    out = [{ ...cafe.barista, who: 'waiter', clip: 'idle' }];
  for (const [t, s] of [
    [0, 0],
    [0, 1],
    [3, 1],
    [5, 0],
  ]) {
    const q = cafe.tables[t] && cafe.tables[t].seats[s];
    if (q) {
      q.taken = true;
      out.push({ ...q, who: pick(), clip: r() < 0.5 ? 'sit' : 'sitlook' });
    }
  }
  const near = [...promenade.seats].sort((a, b) => Math.hypot(a.x + 190, a.z + 40) - Math.hypot(b.x + 190, b.z + 40));
  near
    .filter(() => r() < 0.42)
    .slice(0, 40)
    .forEach((q) => {
      q.taken = true;
      out.push({ ...q, seat: q, seats: promenade.seats, who: pick(), clip: r() < 0.5 ? 'sit' : 'sitlook', reach: 66 });
    });
  promenade.fair.stalls.forEach((s, i) => {
    out.push({ ...s, who: i % 3 ? pick() : 'waiter', clip: 'idle', reach: 55 });
    if (i % 2 === 0) {
      const [x, , z] = s.front,
        a = s.yaw + Math.PI;
      out.push(
        { x: x + 0.5 * Math.cos(a), z: z - 0.5 * Math.sin(a), y: s.y, yaw: a + Math.PI / 2 - 0.5, who: pick(), clip: 'talk', reach: 60 },
        {
          x: x - 0.5 * Math.cos(a),
          z: z + 0.5 * Math.sin(a),
          y: s.y,
          yaw: a - Math.PI / 2 + 0.4,
          who: pick(),
          clip: r() < 0.5 ? 'talk' : 'idle',
          reach: 60,
        },
      );
    }
  });
  return out;
}

// the sun, the moon, and everything that changes with them
function daylight(app, water, reflect, lights) {
  const sky = new Sky(app),
    mk = (name, o) => {
      const e = new pc.Entity(name);
      e.addComponent('light', { type: 'directional', ...o });
      app.root.addChild(e);
      return e;
    };
  const sun = mk('Sun', {
      castShadows: true,
      shadowDistance: 200,
      numCascades: 3,
      cascadeDistribution: 0.75,
      shadowResolution: 2048,
      shadowBias: 0.2,
      normalOffsetBias: 0.08,
      shadowType: pc.SHADOW_PCF3_32F,
    }),
    twin = mk('Sun for reflections', { castShadows: false, layers: [reflect.id] }),
    q = new pc.Quat();
  app.scene.fog.type = pc.FOG_EXP2;
  app.scene.fog.density = 0.00013;
  let lit = -1;
  let room = null;
  return {
    sun,
    sky,
    frame: null,
    // indoors the sun is off and the lamps do the work
    indoors(on) {
      if (on) {
        // one soft light from the ceiling, for shadows under the tables
        sun.enabled = true;
        twin.enabled = false;
        sun.setEulerAngles(16, 0, 11);
        sun.light.intensity = 1.25;
        sun.light.color = new pc.Color(1, 0.93, 0.82);
        app.scene.fog.density = 0;
        app.scene.exposure = 0.88;
        app.scene.skyboxIntensity = 0.42;
      }
      if (on !== room) {
        room = on;
        this.bloom = 9;
      }
    },
    // shadows close to you are redrawn every frame, the ones further off take turns
    shadows() {
      const T = (this.turn = (this.turn || 0) + 1) % 4;
      sun.light.shadowUpdateOverrides = [
        pc.SHADOWUPDATE_REALTIME,
        T % 2 ? pc.SHADOWUPDATE_NONE : pc.SHADOWUPDATE_THISFRAME,
        T === 1 ? pc.SHADOWUPDATE_THISFRAME : pc.SHADOWUPDATE_NONE,
      ];
    },
    update(dt, hour, t) {
      const { dir, deg, night } = sky.update(dt, hour, t),
        dark = deg < -3.5,
        D = dark ? sky.moon : dir,
        c = Sky.tint(deg),
        up = smooth(-1.5, 5, deg),
        m = Math.max(...c),
        I = dark ? 0.6 * smooth(-3.5, -8, deg) : 3.75 * up * (0.4 + 0.6 * m),
        col = dark ? [0.66, 0.77, 1] : c.map((v) => v / m);
      q.setFromDirections(pc.Vec3.UP, new pc.Vec3(...D));
      for (const l of [sun, twin]) {
        l.setRotation(q);
        l.light.color = new pc.Color(...col);
      }
      sun.light.intensity = I;
      twin.light.intensity = I * 0.85;
      sun.enabled = twin.enabled = I > 0.01;
      const fog = sky.haze(deg, night);
      app.scene.fog.color = new pc.Color(...fog.map((v) => Math.pow(clamp(v, 0, 1), 1 / 2.2)));
      app.scene.fog.density = lerp(0.00013, 0.00022, night);
      app.scene.exposure = lerp(0.84, 2.1, night);
      app.scene.skyboxIntensity = lerp(1.12, 2.3, smooth(14, 0, deg)) + 2.4 * night;
      water.light(
        D,
        col.map((v, i) => v * I * [1.9, 1.7, 1.5][i]),
        fog,
        app.scene.fog.density,
        lerp(1, 0.035, night),
      );
      const n = Math.round(smooth(0.25, 0.8, night) * 20);
      if (n !== lit) {
        lit = n;
        const k = n / 20;
        for (const b of lights.bulbs) {
          b.emissiveIntensity = b.big ? lerp(0.25, 2.6, k) : lerp(0.15, 4, k);
          b.update();
        }
        for (const b of lights.signs) {
          b.emissiveIntensity = lerp(0.08, 0.55, k);
          b.update();
        }
        const S = city && city.signMaterial;
        if (S) {
          S.emissiveIntensity = lerp(0.03, 0.5, k);
          S.update();
        }
      }
      const f = this.frame;
      if (f && Math.abs((this.bloom || 0) - night) > 0.04) {
        this.bloom = night;
        f.bloom.intensity = lerp(0.014, 0.05, night);
        f.grading.saturation = lerp(1.02, 1.08, night);
        f.grading.contrast = lerp(1.1, 1.04, night);
        f.update();
      }
      return { deg, night };
    },
  };
}

function pools(app, world, water) {
  for (const f of world.map.pools) {
    const P = [];
    for (let i = 0; i < f.length; i += 2) P.push([f[i], f[i + 1]]);
    const cx = P.reduce((s, p) => s + p[0], 0) / P.length,
      cz = P.reduce((s, p) => s + p[1], 0) / P.length;
    if (cx < AREA.x0 || cx > AREA.x1 || cz < AREA.z0 || cz > AREA.z1) continue;
    const T = earcut2(P),
      m = new pc.Mesh(app.graphicsDevice),
      I = [];
    for (let i = 0; i < T.length; i += 3) I.push(T[i], T[i + 2], T[i + 1]);
    m.setPositions(P.flatMap((p) => [cx + (p[0] - cx) * 1.03, 0, cz + (p[1] - cz) * 1.03]));
    m.setIndices(I);
    m.update();
    water.surface(app, m, world.base(cx, cz) - 0.2, [0.03, 0.3, 0.38]);
  }
}

function splashes(app) {
  // little drops that fly up and fall back
  const N = 160,
    D = Array.from({ length: N }, () => ({ l: 0 })),
    m = new pc.Mesh(app.graphicsDevice),
    P = new Float32Array(N * 12),
    I = [],
    U = [];
  for (let i = 0; i < N; i++) {
    I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    U.push(0, 0, 1, 0, 1, 1, 0, 1);
  }
  m.clear(true);
  m.setPositions(P);
  m.setUvs(0, U);
  m.setIndices(I);
  m.update();
  const mat = new pc.StandardMaterial();
  mat.useLighting = false;
  mat.useSkybox = false;
  mat.emissive = new pc.Color(0.8, 0.87, 0.9);
  mat.opacityMap = canvasTex(app, 32, 32, (g) => {
    const q = g.createRadialGradient(16, 16, 2, 16, 16, 15);
    q.addColorStop(0, 'rgba(255,255,255,.95)');
    q.addColorStop(0.5, 'rgba(255,255,255,.6)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 32, 32);
  });
  mat.opacityMapChannel = 'a';
  mat.opacity = 0.8;
  mat.blendType = pc.BLEND_NORMAL;
  mat.depthWrite = false;
  mat.cull = pc.CULLFACE_NONE;
  mat.update();
  const e = new pc.Entity('Splash'),
    mi = new pc.MeshInstance(m, mat);
  mi.cull = false;
  e.addComponent('render', { meshInstances: [mi], castShadows: false });
  app.root.addChild(e);
  const cam = app.root.findByName('Camera');
  let next = 0,
    live = 0;
  return {
    burst(x, y, z, n, v) {
      for (let i = 0; i < n; i++) {
        const d = D[next++ % N],
          a = Math.random() * 6.28,
          s = Math.random() * 0.5;
        Object.assign(d, {
          l: 1,
          x: x + Math.cos(a) * s,
          y,
          z: z + Math.sin(a) * s,
          vx: Math.cos(a) * v * 0.35 * Math.random(),
          vy: v * (0.35 + Math.random() * 0.65),
          vz: Math.sin(a) * v * 0.35 * Math.random(),
          f: y,
          s: 0.012 + Math.random() * 0.03,
        });
      }
      live = 2;
    },
    update(dt) {
      if (live <= 0) {
        e.enabled = false;
        return;
      }
      e.enabled = true;
      live -= dt;
      const r = cam.right,
        u = cam.up,
        q = cam.getPosition();
      D.forEach((d, i) => {
        if (d.l > 0) {
          d.vy -= 9.8 * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.z += d.vz * dt;
          if (d.y < d.f - 0.05) d.l = 0;
        }
        const s = d.l > 0 ? d.s * Math.min(1, Math.hypot(d.x - q.x, d.y - q.y, d.z - q.z) / 2.5) : 0;
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].forEach(([a, b], k) => {
          const o = i * 12 + k * 3;
          P[o] = (d.x || 0) + (r.x * a + u.x * b) * s;
          P[o + 1] = (d.y || 0) + (r.y * a + u.y * b) * s;
          P[o + 2] = (d.z || 0) + (r.z * a + u.z * b) * s;
        });
      });
      m.setPositions(P);
      m.update();
    },
  };
}

function effects(app, cam) {
  try {
    const f = new pc.CameraFrame(app, cam.camera);
    f.rendering.toneMapping = pc.TONEMAP_ACES;
    f.rendering.samples = 4;
    f.rendering.sharpness = 0.25;
    f.ssao.type = pc.SSAOTYPE_LIGHTING;
    f.ssao.intensity = 0.3;
    f.ssao.radius = 1.1;
    f.ssao.samples = 8;
    f.ssao.scale = 0.5;
    f.bloom.intensity = 0.015;
    f.bloom.blurLevel = 14;
    f.vignette.intensity = 0.18;
    f.vignette.inner = 0.55;
    f.vignette.outer = 1.2;
    f.grading.enabled = true;
    f.grading.contrast = 1.1;
    f.grading.saturation = 1.02;
    f.grading.brightness = 1.02;
    f.grading.tint = new pc.Color(1.02, 1, 0.97);
    f.update();
    return f;
  } catch (e) {
    console.warn('effects unavailable', e);
    return null;
  }
}

// Slow computer? Turn things down a step at a time. Some browsers cap themselves at 30, so if a step doesn't make it
// any faster, the graphics were never the problem: put everything back and leave it alone
function quality(app, frame, water, sun) {
  const ssao = frame && frame.ssao.type,
    best = Math.min(devicePixelRatio, 1.5),
    L = sun.light;
  const levels = [
    { ratio: 1.3, every: 2, cascades: 3, distance: 190, effects: true },
    { ratio: 1, every: 3, cascades: 2, distance: 120, effects: true },
    { ratio: 0.85, every: 4, cascades: 1, distance: 60, effects: false },
    { ratio: 0.65, every: 6, cascades: 1, distance: 40, effects: false },
  ];
  const set = (n) => {
    const q = levels[n];
    app.graphicsDevice.maxPixelRatio = Math.min(best, q.ratio);
    app.resizeCanvas();
    water.every = q.every;
    L.numCascades = q.cascades;
    L.shadowDistance = q.distance;
    if (frame) {
      frame.ssao.type = q.effects ? ssao : pc.SSAOTYPE_NONE;
      frame.rendering.samples = q.effects ? 4 : 1;
      frame.update();
    }
  };
  let level = 0,
    before = 0,
    sum = 0,
    n = 0,
    wait = 3,
    done = false;
  set(0);
  return (dt) => {
    if (done || document.hidden || dt > 0.4 || (wait -= dt) > 0) return;
    sum += dt;
    n++;
    if (sum < 2.5) return;
    const ms = (sum / n) * 1000;
    sum = n = 0;
    if (before && ms > before * 0.92) {
      set((level = 0));
      done = true;
      return;
    }
    if (ms < 24 || level === levels.length - 1) {
      done = level > 0 && ms < 24;
      before = 0;
      return;
    }
    before = ms;
    set(++level);
    wait = 1.5;
  };
}

boot().catch((e) => {
  console.error(e);
  $('loading-text').textContent = 'Could not start: ' + e.message;
});
