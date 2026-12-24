import * as pc from '../vendor/playcanvas.min.mjs';
import { clamp, lerp, smooth } from './kit.js';

// The sky is worked out on the graphics card from where the sun is: sunlight scattered through real air, then clouds on top.
// It is redrawn every second or so and faded across, so an afternoon slides into sunset and then night.
const COMMON = `precision highp float;
uniform vec3 uSun; uniform vec2 uSize; uniform float uClock, uNightSky;
const float PI = 3.14159265;
vec3 dirOf(vec2 uv) { float az = uv.x * 2.0 * PI - PI, el = (0.5 - uv.y) * PI, c = cos(el); return vec3(sin(az) * c, sin(el), cos(az) * c); }
float h21(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p, int n) { float a = 0.5, s = 0.0; for (int i = 0; i < 7; i++) { if (i >= n) break; s += a * vn(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; } return s; }
`;
const SCATTER =
  COMMON +
  `
float ray(float oy, float dy) { float b = oy * dy, c = oy * oy - 6471e3 * 6471e3; return -b + sqrt(max(0.0, b * b - c)); }
void main() {
  vec2 uv = gl_FragCoord.xy / uSize; vec3 d = dirOf(uv); d.y = max(d.y, 0.004); d = normalize(d);
  const vec3 bR = vec3(5.8e-6, 13.5e-6, 33.1e-6); const float bM = 9e-6, g = 0.78;
  float L = ray(6371030.0, d.y), ds = L / 16.0, mu = dot(d, uSun), pR = 3.0 / (16.0 * PI) * (1.0 + mu * mu), pM = 3.0 / (8.0 * PI) * ((1.0 - g * g) * (1.0 + mu * mu)) / ((2.0 + g * g) * pow(1.0 + g * g - 2.0 * g * mu, 1.5)), oR = 0.0, oM = 0.0; vec3 R = vec3(0), M = vec3(0);
  for (int i = 0; i < 16; i++) {
    float t = (float(i) + 0.5) * ds; vec3 p = vec3(d.x * t, 6371030.0 + d.y * t, d.z * t); float r = length(p), h = max(0.0, r - 6371e3), hr = exp(-h / 8000.0) * ds, hm = exp(-h / 1200.0) * ds; oR += hr; oM += hm;
    float cz = dot(p, uSun) / r, LL = ray(r, cz) / 6.0, lR = 0.0, lM = 0.0, hit = smoothstep(-0.10, 0.0, cz + sqrt(max(0.0, 1.0 - (6371e3 / r) * (6371e3 / r))));
    for (int k = 0; k < 6; k++) { float hh = max(0.0, length(p + uSun * (float(k) + 0.5) * LL) - 6371e3); lR += exp(-hh / 8000.0) * LL; lM += exp(-hh / 1200.0) * LL; }
    vec3 ta = bR * (oR + lR) + bM * 1.1 * (oM + lM), a = (exp(-ta) + 0.42 * exp(-0.3 * ta)) * hit; R += a * hr; M += a * hm;
  }
  vec3 sk = 20.0 * (R * bR * pR + M * bM * pM); float sl = dot(sk, vec3(0.25, 0.6, 0.15)); sk = max(vec3(0.0), mix(vec3(sl), sk, 1.0 + 0.28 * smoothstep(0.02, 0.35, d.y) * smoothstep(0.05, 0.3, uSun.y))); gl_FragColor = vec4(sk, 1.0);
}`;
const CLOUDS =
  COMMON +
  `
uniform sampler2D uScatter; uniform vec3 uTint; uniform float uWarm;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize; vec3 d = dirOf(uv), o = texture2D(uScatter, vec2(uv.x, min(uv.y, 0.4985))).rgb; float el = asin(d.y);
  // night: deep blue, with the glow of the city along the horizon
  o += uNightSky * (vec3(0.0035, 0.0065, 0.017) * (0.6 + 0.6 * max(0.0, d.y)) + vec3(0.030, 0.021, 0.013) * exp(-max(0.0, el) * 9.0));
  if (el < 0.0) o *= 0.55;
  else if (el > 0.012) {
    float s = 1.0 / (d.y + 0.07); vec2 p = d.xz * s * 1.5 + vec2(31.0 + uClock * 0.05, 57.0); float w = fbm(p + 0.35 * vec2(fbm(p * 0.7, 3), fbm(p * 0.7 + 9.0, 3)), 7), den = clamp((w - 0.555) * 4.8, 0.0, 1.0);
    if (den > 0.0) { float w2 = fbm(p + uSun.xz * 0.17, 5), lit = clamp(0.6 + (w - w2) * 4.4 - den * 0.24, 0.0, 1.0), ed = pow(max(0.0, dot(d, uSun)), 10.0) * (1.0 - den) * 2.2, f = den * min(1.0, (el - 0.012) * 7.0) * 0.93; o = mix(o, o * 0.72 + uTint * (lit * 1.05 + ed) + uNightSky * vec3(0.010, 0.010, 0.013), f); }
    float ci = fbm(vec2(p.x * 0.5 + 90.0, p.y * 2.2 + 10.0), 5); o = mix(o, uTint, min(0.24, max(0.0, (ci - 0.5) * 1.0)) * min(1.0, el * 5.0));
  }
  if (uWarm > 0.0) { float l = dot(o, vec3(0.25, 0.6, 0.15)); o = mix(o, l * vec3(1.10, 1.0, 0.88), el < 0.0 ? 0.9 : uWarm); } // light in the shade also bounces off warm stone
  gl_FragColor = vec4(o, 1.0);
}`;
const DOME_VS = `attribute vec3 aPosition; varying vec3 vD; void main() { vD = aPosition; vec4 p = matrix_viewProjection * vec4(view_position + aPosition * 100.0, 1.0); gl_Position = p.xyww; }`;
const DOME_FS = `precision highp float; varying vec3 vD; uniform sampler2D uA, uB; uniform float uMix, uStars, uClock; uniform vec3 uSunDir, uSunTint, uMoon;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main() {
  vec3 d = normalize(vD); vec2 uv = vec2(atan(d.x, d.z) / 6.2831853 + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) / 3.14159265); vec3 c = mix(texture2D(uA, uv).rgb, texture2D(uB, uv).rgb, uMix);
  float m = dot(d, uSunDir); c += uSunTint * (smoothstep(0.99994, 0.99997, m) * 30.0 + pow(max(0.0, m), 900.0) * 0.6) * step(0.0, d.y);
  if (uStars > 0.01 && d.y > 0.0) {
    vec3 q = d * 210.0, i = floor(q); float r = h31(i); if (r > 0.9965) { float s = length(fract(q) - 0.5); c += vec3(0.9, 0.95, 1.1) * smoothstep(0.34, 0.0, s) * (r - 0.9965) * 200.0 * uStars * (0.7 + 0.3 * sin(uClock * 3.0 + r * 9000.0)) * min(1.0, d.y * 5.0); }
    float k = dot(d, uMoon); vec3 mc = vec3(0.95, 0.93, 0.86); c = mix(c, mc * (0.85 + 0.25 * h31(floor(d * 260.0))), smoothstep(0.99990, 0.99993, k) * uStars); c += mc * (pow(max(0.0, k), 700.0) * 0.16 + pow(max(0.0, k), 60.0) * 0.012) * uStars;
  }
  gl_FragColor = vec4(c, 1.0);
}`;

const LAT = (43.74 * Math.PI) / 180,
  DECL = (18 * Math.PI) / 180;
export function sunAt(hour) {
  const H = ((hour - 13.5) / 24) * Math.PI * 2,
    up = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H),
    east = -Math.cos(DECL) * Math.sin(H),
    north = Math.cos(LAT) * Math.sin(DECL) - Math.sin(LAT) * Math.cos(DECL) * Math.cos(H);
  return { dir: [east, up, -north], deg: (Math.asin(up) * 180) / Math.PI };
}

export class Sky {
  constructor(app) {
    this.app = app;
    const dev = (this.dev = app.graphicsDevice);
    const tex = (w, h) =>
      new pc.Texture(dev, {
        width: w,
        height: h,
        format: pc.PIXELFORMAT_RGBA16F,
        mipmaps: false,
        projection: pc.TEXTUREPROJECTION_EQUIRECT,
        addressU: pc.ADDRESS_REPEAT,
        addressV: pc.ADDRESS_CLAMP_TO_EDGE,
        minFilter: pc.FILTER_LINEAR,
        magFilter: pc.FILTER_LINEAR,
      });
    const target = (w, h) => new pc.RenderTarget({ colorBuffer: tex(w, h), depth: false });
    this.scatter = target(256, 128);
    this.small = new pc.RenderTarget({
      colorBuffer: new pc.Texture(dev, {
        width: 512,
        height: 256,
        format: pc.PIXELFORMAT_RGBA16F,
        mipmaps: true,
        projection: pc.TEXTUREPROJECTION_EQUIRECT,
        addressU: pc.ADDRESS_REPEAT,
        addressV: pc.ADDRESS_CLAMP_TO_EDGE,
        minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
        magFilter: pc.FILTER_LINEAR,
      }),
      depth: false,
    });
    this.pair = [target(2048, 1024), target(2048, 1024)];
    this.cur = 0;
    this.mix = 1;
    const quad = (name, fs) =>
      pc.ShaderUtils.createShader(dev, {
        uniqueName: name,
        attributes: { aPosition: pc.SEMANTIC_POSITION },
        vertexGLSL: 'attribute vec2 aPosition; void main() { gl_Position = vec4(aPosition, 0.5, 1.0); }',
        fragmentGLSL: fs,
      });
    this.s1 = quad('SkyScatter', SCATTER);
    this.s2 = quad('SkyClouds', CLOUDS);
    const mat = (this.mat = new pc.ShaderMaterial({
      uniqueName: 'SkyDome',
      attributes: { aPosition: pc.SEMANTIC_POSITION },
      vertexGLSL: DOME_VS,
      fragmentGLSL: DOME_FS,
    }));
    mat.cull = pc.CULLFACE_NONE;
    mat.depthWrite = false;
    mat.depthFunc = pc.FUNC_LESSEQUAL;
    const mesh = pc.Mesh.fromGeometry(dev, new pc.SphereGeometry({ radius: 1, latitudeBands: 24, longitudeBands: 32 })),
      mi = new pc.MeshInstance(mesh, mat);
    mi.cull = false;
    const e = new pc.Entity('Sky');
    e.addComponent('render', { meshInstances: [mi], castShadows: false, layers: [pc.LAYERID_SKYBOX] });
    app.root.addChild(e);
    this.moon = [0.52, 0.62, 0.58];
    this.moon = ((l) => this.moon.map((v) => v / l))(Math.hypot(...this.moon));
    this.wait = 0;
    this.first = true;
  }

  set(k, v) {
    this.dev.scope.resolve(k).setValue(v);
  }

  // colour of sunlight after it has come through the air
  static tint(deg) {
    const s = Math.max(deg, -2),
      m = 1 / (Math.sin((Math.max(s, 0.4) * Math.PI) / 180) + 0.15 * Math.pow(Math.max(s, 0.4) + 3.885, -1.253));
    return [0.045, 0.1, 0.215].map((k) => Math.exp(-k * m));
  }

  draw(target, sun, deg, night, clock) {
    const up = smooth(-7, 2, deg),
      t = Sky.tint(deg).map((v) => v * 1.02 * up + 0.012 * up);
    this.set('uSun', sun);
    this.set('uClock', clock);
    this.set('uNightSky', night);
    this.set('uSize', [256, 128]);
    pc.drawQuadWithShader(this.dev, this.scatter, this.s1);
    this.set('uSize', [2048, 1024]);
    this.set('uWarm', 0);
    this.set('uScatter', this.scatter.colorBuffer);
    this.set('uTint', t);
    pc.drawQuadWithShader(this.dev, target, this.s2);
    this.set('uSize', [512, 256]);
    this.set('uWarm', 0.3 * (1 - night));
    pc.drawQuadWithShader(this.dev, this.small, this.s2); // a small copy is plenty for lighting the city
    const src = (this.src = pc.EnvLighting.generateLightingSource(this.small.colorBuffer, this.src ? { target: this.src } : undefined));
    this.atlas = pc.EnvLighting.generateAtlas(src, { target: this.atlas, numReflectionSamples: 160, numAmbientSamples: 512 });
    this.app.scene.envAtlas = this.atlas;
  }

  // roughly what the sky looks like at the horizon, for the haze
  haze(deg, night) {
    const d = smooth(-6, 12, deg),
      s = Math.max(0, 1 - Math.abs(deg - 1) / 9);
    return [
      lerp(0.006, 0.5, d) + s * 0.16 + night * 0.012,
      lerp(0.009, 0.6, d) - s * 0.05 + night * 0.009,
      lerp(0.018, 0.7, d) - s * 0.22 * d + night * 0.008,
    ].map((v) => Math.max(0.003, v));
  }

  update(dt, hour, clock) {
    const { dir, deg } = sunAt(hour),
      night = smooth(3, -6, deg);
    this.deg = deg;
    this.night = night;
    this.dir = dir;
    this.wait -= dt;
    if (this.wait <= 0 || this.first) {
      this.cur = 1 - this.cur;
      this.draw(this.pair[this.cur], dir, deg, night, clock);
      if (this.first) {
        this.draw(this.pair[1 - this.cur], dir, deg, night, clock);
        this.first = false;
      }
      this.mix = 0;
      this.wait = 1.6;
    }
    this.mix = Math.min(1, this.mix + dt / 1.5);
    const m = this.mat;
    m.setParameter('uA', this.pair[1 - this.cur].colorBuffer);
    m.setParameter('uB', this.pair[this.cur].colorBuffer);
    m.setParameter('uMix', this.mix);
    m.setParameter('uStars', smooth(0.35, 1, night));
    m.setParameter('uClock', clock);
    m.setParameter('uSunDir', dir);
    m.setParameter('uSunTint', Sky.tint(deg));
    m.setParameter('uMoon', this.moon);
    this.set('uNight', smooth(0.25, 0.85, night));
    return { dir, deg, night };
  }
}
