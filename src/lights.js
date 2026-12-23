import * as pc from '../vendor/playcanvas.min.mjs';
import { mulberry32 } from './kit.js';

// Everything that glows. A light is drawn as a soft spot that always faces you, and the ones nearest to you also light up the street
const VS = `attribute vec3 aPosition; attribute vec2 aUv0; attribute vec4 aColor; varying vec2 vUv; varying vec4 vCol; uniform mat4 matrix_projection; uniform float uNight;
void main() { vec4 c = matrix_viewProjection * vec4(aPosition, 1.0); float s = aColor.a * 6.0; vUv = aUv0; vCol = aColor; float far = 1.0 + c.w * 0.006; c.xy += aUv0 * vec2(matrix_projection[0][0], matrix_projection[1][1]) * s * far; c.z -= 0.25 * step(1.0, c.w) * (c.z / c.w > 0.0 ? 0.02 : 0.0); gl_Position = uNight > 0.01 ? c : vec4(2.0, 2.0, 2.0, 1.0); }`;
const FS = `precision highp float; varying vec2 vUv; varying vec4 vCol; uniform float uNight; void main() { float r = length(vUv), a = pow(max(0.0, 1.0 - r), 2.6) * 0.55 + smoothstep(0.16, 0.05, r) * 2.4; gl_FragColor = vec4(vCol.rgb * a * uNight, 1.0); }`;

export class Lights {
  constructor(app, reflect) {
    this.app = app;
    this.reflect = reflect;
    this.spots = [];
    this.lamps = [];
    this.pool = [];
    this.t = 0;
    app.scene.clusteredLightingEnabled = true;
    const L = app.scene.lighting;
    L.maxLightsPerCell = 24;
    L.shadowsEnabled = false;
    L.cookiesEnabled = false;
    L.cells = new pc.Vec3(14, 6, 14);
    for (let i = 0; i < 22; i++) {
      const e = new pc.Entity('street light');
      e.addComponent('light', {
        type: 'omni',
        color: new pc.Color(1, 0.74, 0.44),
        intensity: 0,
        range: 17,
        castShadows: false,
        falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED,
      });
      e.enabled = false;
      app.root.addChild(e);
      this.pool.push({ e, lamp: null, k: 0 });
    }
  }

  glow(x, y, z, size = 0.8, color = [255, 190, 110]) {
    this.spots.push([x, y, z, size, color]);
  }
  lamp(x, y, z, power = 1, color = [1, 0.8, 0.55]) {
    this.lamps.push({ x, y, z, power, color });
  }

  static material() {
    const m = new pc.ShaderMaterial({
      uniqueName: 'Glow',
      attributes: { aPosition: pc.SEMANTIC_POSITION, aUv0: pc.SEMANTIC_TEXCOORD0, aColor: pc.SEMANTIC_COLOR },
      vertexGLSL: VS,
      fragmentGLSL: FS,
    });
    m.blendType = pc.BLEND_ADDITIVE;
    m.depthWrite = false;
    m.cull = pc.CULLFACE_NONE;
    return m;
  }

  build() {
    // one mesh per block of the city
    this.mat = Lights.material();
    const groups = new Map(),
      S = 130;
    for (const s of this.spots) {
      const k = Math.floor(s[0] / S) + ',' + Math.floor(s[2] / S);
      let g = groups.get(k);
      if (!g) groups.set(k, (g = []));
      g.push(s);
    }
    for (const g of groups.values()) {
      const P = [],
        U = [],
        C = [],
        I = [];
      for (const [x, y, z, size, c] of g) {
        const b = P.length / 3;
        for (const [u, v] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          P.push(x, y, z);
          U.push(u, v);
          C.push(c[0], c[1], c[2], Math.min(255, (size / 6) * 255));
        }
        I.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const m = new pc.Mesh(this.app.graphicsDevice);
      m.setPositions(P);
      m.setUvs(0, U);
      m.setColors32(new Uint8Array(C));
      m.setIndices(I);
      m.update();
      const e = new pc.Entity('glow');
      e.addComponent('render', {
        meshInstances: [new pc.MeshInstance(m, this.mat)],
        castShadows: false,
        layers: [pc.LAYERID_WORLD, this.reflect.id],
      });
      this.app.root.addChild(e);
    }
  }

  // far away lamps don't light the street for real, so paint a soft pool of light under each one
  pools(world) {
    const groups = new Map(),
      S = 160;
    for (const l of this.lamps) {
      const k = Math.floor(l.x / S) + ',' + Math.floor(l.z / S);
      let g = groups.get(k);
      if (!g) groups.set(k, (g = []));
      g.push(l);
    }
    const mat = new pc.ShaderMaterial({
      uniqueName: 'LampPool',
      attributes: { aPosition: pc.SEMANTIC_POSITION, aUv0: pc.SEMANTIC_TEXCOORD0 },
      vertexGLSL:
        'attribute vec3 aPosition; attribute vec2 aUv0; varying vec2 vUv; varying float vD; void main() { vUv = aUv0; gl_Position = matrix_viewProjection * vec4(aPosition, 1.0); vD = distance(aPosition, view_position); gl_Position.z -= 0.0006 * gl_Position.w; }',
      fragmentGLSL:
        'precision highp float; varying vec2 vUv; varying float vD; uniform float uNight; void main() { float r = length(vUv), a = pow(max(0.0, 1.0 - r), 1.8); gl_FragColor = vec4(vec3(0.115, 0.066, 0.030) * a * uNight * smoothstep(45.0, 85.0, vD), 1.0); }',
    });
    mat.blendType = pc.BLEND_ADDITIVE;
    mat.depthWrite = false;
    mat.cull = pc.CULLFACE_NONE;
    for (const g of groups.values()) {
      const p = [],
        u = [],
        ix = [];
      for (const l of g) {
        const b = p.length / 3,
          R = 9;
        for (const [i, j] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const x = l.x + i * R,
            z = l.z + j * R;
          p.push(x, Math.min(world.base(x, z), l.y) + 0.2, z);
          u.push(i, j);
        }
        ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      const m = new pc.Mesh(this.app.graphicsDevice);
      m.setPositions(p);
      m.setUvs(0, u);
      m.setIndices(ix);
      m.update();
      const e = new pc.Entity('lamp pools');
      e.addComponent('render', { meshInstances: [new pc.MeshInstance(m, mat)], castShadows: false });
      this.app.root.addChild(e);
      this.poolRoots = this.poolRoots || [];
      this.poolRoots.push(e);
    }
  }

  update(dt, night, p) {
    if (this.poolRoots) for (const e of this.poolRoots) e.enabled = night > 0.25;
    this.t -= dt;
    const on = night > 0.3,
      power = Math.min(1, Math.max(0, (night - 0.3) / 0.4));
    if (this.t <= 0) {
      this.t = 0.35;
      const near = on
          ? this.lamps
              .map((l) => [(l.x - p.x) ** 2 + (l.z - p.z) ** 2, l])
              .filter((q) => q[0] < 75 * 75)
              .sort((a, b) => a[0] - b[0])
              .slice(0, this.pool.length)
              .map((q) => q[1])
          : [],
        want = new Set(near);
      for (const q of this.pool)
        if (q.lamp && want.has(q.lamp)) want.delete(q.lamp);
        else q.drop = !!q.lamp;
      const left = [...want];
      for (const q of this.pool)
        if (!q.lamp && left.length) {
          q.lamp = left.shift();
          q.k = 0;
          q.drop = false;
          q.e.setPosition(q.lamp.x, q.lamp.y, q.lamp.z);
          q.e.light.color = new pc.Color(...q.lamp.color);
        }
    }
    for (const q of this.pool) {
      if (!q.lamp) {
        if (q.e.enabled) q.e.enabled = false;
        continue;
      }
      q.k += (q.drop ? -dt : dt) * 2.2;
      if (q.k <= 0) {
        q.lamp = null;
        q.drop = false;
        q.e.enabled = false;
        continue;
      }
      q.k = Math.min(1, q.k);
      q.e.enabled = power > 0;
      q.e.light.intensity = 3.7 * q.lamp.power * power * q.k;
    }
  }
}
