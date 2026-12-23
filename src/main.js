import * as pc from '../vendor/playcanvas.min.mjs';
import { World } from './world.js';
import { pending } from './materials.js';
import { makeSky } from './sky.js';
import { makeGround, AREA } from './ground.js';
import { makeBuildings } from './buildings.js';
import { makeBoats } from './boats.js';
import { makeProps } from './props.js';
import { Water } from './water.js';
import { CAFE, makeCafe, makeCup } from './cafe.js';
import { Crowd, loadClips, loadPerson, makePerson, walkWeb } from './people.js';
import { Player } from './player.js';
import { Input } from './input.js';
import { Hud } from './hud.js';
import { Sound } from './sound.js';
import { canvasTex, earcut2 } from './kit.js';

const BASE = new URL('../', import.meta.url).href,
  $ = (id) => document.getElementById(id);
const START = [-141.5, -6, Math.PI * 0.94];
const PLACES = [
  [-165, 45, 60, 'The big pool'],
  [-155, -38, 26, 'Le Petit Quai'],
  [330, -455, 120, 'Casino Square'],
  [470, 40, 170, 'The jetty'],
  [-60, -215, 190, 'North quay'],
  [120, 235, 230, 'South quay'],
  [-170, 120, 130, 'The promenade'],
  [-190, -120, 110, 'Port Hercule'],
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
  const reflect = new pc.Layer({ name: 'Reflections' });
  app.scene.layers.push(reflect);

  const people = {},
    who = ['player', 'swim', 'm16', 'm12', 'm3', 'f1', 'f8', 'f17', 'f5', 'fp2', 'b2', 'bf4', 'waiter'];
  const [world] = await Promise.all([
    World.load(BASE + 'data/'),
    loadClips(BASE + 'people/'),
    ...who.map((n) => loadPerson(app, BASE + `people/${n}.glb`).then((r) => (people[n] = r))),
  ]);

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
    sun = light(app, water, reflect);

  await say('Paving the quays', 0.45);
  const { root: ground, quay } = makeGround(app, world, reflect);
  app.root.addChild(ground);
  pools(app, world, water);
  light.apply(water);
  await say('Putting up the city', 0.58);
  const city = makeBuildings(app, world, reflect);
  app.root.addChild(city);
  await say('Setting the tables', 0.76);
  const cafe = makeCafe(app, world);
  const keep = [
      [CAFE.x + 8, CAFE.z, 15],
      [-137, -6, 9],
    ],
    boats = makeBoats(app, world, quay, reflect, [
      [-134, -14, 24],
      [-128, 20, 10],
    ]),
    props = makeProps(app, world, reflect, keep);
  app.root.addChild(props.root);
  await say('Waking everyone up', 0.9);
  const input = new Input(canvas),
    sound = new Sound(),
    player = new Player(app, world, people, cam, input);
  player.bounds = { x0: AREA.x0 + 12, z0: AREA.z0 + 12, x1: AREA.x1 - 12, z1: AREA.z1 - 12 };
  player.place(...START);
  const web = walkWeb(world, [-215, -210, 330, 290], START, [[CAFE.x + 6, CAFE.z, 9]]),
    seat = (t, s, w, clip) => {
      const q = cafe.tables[t] && cafe.tables[t].seats[s];
      if (!q) return null;
      q.taken = true;
      return { ...q, who: w, clip };
    };
  const seated = [
    seat(0, 0, 'f5', 'sit'),
    seat(0, 1, 'b2', 'sitlook'),
    seat(3, 1, 'fp2', 'sitlook'),
    seat(5, 0, 'm3', 'sit'),
    { ...cafe.barista, who: 'waiter', clip: 'idle' },
  ].filter(Boolean);
  const crowd = new Crowd(app, world, people, web, seated);

  let drink = null,
    sips = 0,
    sipping = 0,
    started = false,
    t = 0;
  const hud = new Hud(world, order);
  const jetty = [505, -10],
    casino = [318, -420];
  hud.marks = [
    { id: 'coffee', ...cafe.counter },
    { id: 'harbor', x: -133, z: -12 },
    { id: 'pool', x: -159, z: 45 },
    { id: 'jetty', x: jetty[0], z: jetty[1] },
    { id: 'casino', x: casino[0], z: casino[1] },
  ];
  function win(id, text) {
    if (hud.finish(id)) {
      hud.toast(text);
      sound.play('done');
    }
  }
  function order(d) {
    hud.menu(false);
    if (!d) return;
    if (player.cup) player.cup.destroy();
    hud.pay(d.price);
    drink = d;
    sips = 0;
    const c = makeCup(app, d);
    player.hold(c);
    sound.play('order');
    hud.drink(1);
    win('coffee', `${d.name}. Find yourself a table.`);
  }
  function freeSeat() {
    let b = null,
      bd = 1.7;
    for (const T of cafe.tables)
      for (const s of T.seats) {
        if (s.taken) continue;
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
    let say = null,
      act = null;
    if (hud.menuOpen) {
      if (!at(cafe.counter, 3)) hud.menu(false);
    } else if (p.state === 'walk') {
      if (at(cafe.counter, 1.9)) {
        say = p.cup ? 'Order another' : 'See the menu';
        act = () => hud.menu(true);
      } else {
        const s = freeSeat();
        if (s) {
          say = 'Sit down';
          act = () => {
            p.sit(s);
            if (p.cup) hud.toast('Take your time.');
          };
        }
      }
    } else if (p.state === 'sit') {
      if (p.cup && sips < 4) {
        say = sipping > 0 ? null : 'Take a sip';
        act =
          sipping > 0
            ? null
            : () => {
                p.sip();
                sipping = 3.5;
              };
      } else {
        say = 'Get up';
        act = () => p.stand();
      }
    } else if (p.state === 'swim' && p.exit) {
      say = 'Climb out';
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
        if (sips >= 4) win('sit', 'Nothing else to do. Perfect.');
      }
    }
    hud.prompt(say);
    if (input.use) {
      input.use = false;
      if (act) act();
    }
  }

  const drops = splashes(app);
  let place = '',
    stroke = 0;
  function update(dt) {
    dt = Math.min(dt, 0.05);
    t += dt;
    if (!started) {
      const a = -0.5 + t * 0.018;
      cam.setPosition(-150 + Math.cos(a) * 34, 9 + Math.sin(t * 0.1), -30 + Math.sin(a) * 60);
      cam.lookAt(20, 4, -80);
      player.body.rig.play('idle');
      player.body.rig.update(dt);
      player.body.wrap.setPosition(player.x, player.y, player.z);
    } else {
      player.update(dt);
      interact(dt);
      for (const e of player.events) {
        sound.play(e);
        if (e.startsWith('splash')) {
          drops.burst(player.x, player.level0, player.z, 90, 4.4);
          drink = null;
          sipping = 0;
          hud.drink(null);
          if (e === 'splash') win('harbor', 'Refreshing. Swim up to any quay to climb out.');
          else win('pool', 'The best pool in town, all to yourself.');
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
      if (Math.hypot(player.x - jetty[0], player.z - jetty[1]) < 22) win('jetty', 'Open sea on one side, the whole city on the other.');
      if (Math.hypot(player.x - casino[0], player.z - casino[1]) < 26) win('casino', 'Look the part. That is half of it.');
      const wet = player.state === 'swim';
      water.swimmer(player.x, player.z, wet ? 0.45 + Math.min(1, player.speed * 0.5) : 0);
      sound.update(dt, Math.max(0, 1 - Math.abs(world.sdf(world.land, player.x, player.z)) / 6));
      hud.minimap(player);
      let best = 'Monaco',
        bd = 1;
      for (const [x, z, r, n] of PLACES) {
        const d = Math.hypot(player.x - x, player.z - z) / r;
        if (d < bd) {
          bd = d;
          best = n;
        }
      }
      if (best !== place) {
        place = best;
        $('place').textContent = best;
      }
    }
    crowd.update(dt, started ? player : { x: 1e9, z: 1e9 }, cam.getPosition());
    boats.update(t, cam.getPosition());
    drops.update(dt);
    water.update(dt);
  }

  await Promise.all(pending);
  const frame = effects(app, cam);
  const tune = quality(app, frame, water, sun);
  app.on('update', (dt) => {
    // a slow frame counts as two, so the game keeps real time
    if (dt > 0.05) update(Math.min(dt, 0.1) / 2);
    update(dt > 0.05 ? Math.min(dt, 0.1) / 2 : dt);
    tune(dt);
  });
  app.start();
  await say('Ready', 1);
  document.body.classList.add('ready');
  const go = () => {
    if (started) return;
    started = true;
    input.on = true;
    sound.start();
    document.body.classList.add('playing');
    hud.toast('Friday afternoon. No plans.');
  };
  $('start').addEventListener('click', go);
  Object.assign(window, {
    game: { app, pc, world, player, cam, crowd, cafe, boats, props, city, hud, input, water, frame, sun, web, update, go, jetty, casino, order },
  });
}

function light(app, water, reflect) {
  const el = (25 * Math.PI) / 180,
    az = (-42 * Math.PI) / 180,
    S = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)],
    color = [1, 0.86, 0.68],
    horizon = makeSky(app, S, 1024, 512, { exp: 0.95, cover: 0.5, sky: 1.25 }),
    q = new pc.Quat().setFromDirections(pc.Vec3.UP, new pc.Vec3(...S));
  const sun = new pc.Entity('Sun');
  sun.addComponent('light', {
    type: 'directional',
    color: new pc.Color(...color),
    intensity: 2.8,
    castShadows: true,
    shadowDistance: 200,
    numCascades: 3,
    cascadeDistribution: 0.75,
    shadowResolution: 2048,
    shadowBias: 0.2,
    normalOffsetBias: 0.08,
    shadowType: pc.SHADOW_PCF3_32F,
  });
  sun.setRotation(q);
  app.root.addChild(sun);
  const twin = new pc.Entity('Sun for reflections');
  twin.addComponent('light', { type: 'directional', color: new pc.Color(...color), intensity: 2.4, castShadows: false, layers: [reflect.id] });
  twin.setRotation(q);
  app.root.addChild(twin);
  const fog = horizon.map((v) => v * 0.82);
  app.scene.fog.type = pc.FOG_EXP2;
  app.scene.fog.color = new pc.Color(...fog.map((v) => Math.pow(Math.min(1, v), 1 / 2.2)));
  app.scene.fog.density = 0.00013;
  light.apply = (w) => w.light(S, [5.5, 4.4, 3.1], fog, 0.00013);
  light.apply(water);
  return sun;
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
    I = [];
  for (let i = 0; i < N; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  const U = [];
  for (let i = 0; i < N; i++) U.push(0, 0, 1, 0, 1, 1, 0, 1);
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
      const c = app.root.findByName('Camera'),
        r = c.right,
        u = c.up,
        q = c.getPosition();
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
    f.ssao.intensity = 0.35;
    f.ssao.radius = 1.6;
    f.ssao.samples = 8;
    f.ssao.scale = 0.5;
    f.bloom.intensity = 0.015;
    f.bloom.blurLevel = 14;
    f.vignette.intensity = 0.18;
    f.vignette.inner = 0.55;
    f.vignette.outer = 1.2;
    f.grading.enabled = true;
    f.grading.contrast = 1.1;
    f.grading.saturation = 1;
    f.grading.brightness = 1.04;
    f.grading.tint = new pc.Color(1.03, 1, 0.95);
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
    { ratio: 1.3, every: 2, cascades: 3, distance: 200, effects: true },
    { ratio: 1, every: 3, cascades: 2, distance: 130, effects: true },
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
