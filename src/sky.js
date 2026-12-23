import * as pc from '../vendor/playcanvas.min.mjs';

// A physically based sky: sunlight scattered through the atmosphere, plus clouds. Also lights the whole city
export function makeSky(app, sun, W = 1024, H = 512, opt = {}) {
  const Re = 6371e3,
    Ra = 6471e3,
    bR = [5.8e-6, 13.5e-6, 33.1e-6],
    bM = opt.mie || 9e-6,
    HR = 8000,
    HM = 1200,
    g = 0.78,
    N = 14,
    NL = 5,
    I = opt.I || 20;
  const ray = (oy, dy) => {
    const b = oy * dy,
      c = oy * oy - Ra * Ra;
    return -b + Math.sqrt(Math.max(0, b * b - c));
  };
  const P = new Int32Array(512);
  {
    let s = opt.seed || 7;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 256; i++) P[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [P[i], P[j]] = [P[j], P[i]];
    }
    for (let i = 0; i < 256; i++) P[i + 256] = P[i];
  }
  const vn = (x, y) => {
    const X = Math.floor(x),
      Y = Math.floor(y);
    let u = x - X,
      v = y - Y;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    const h = (a, b) => P[P[a & 255] + (b & 255)] / 255;
    return (h(X, Y) * (1 - u) + h(X + 1, Y) * u) * (1 - v) + (h(X, Y + 1) * (1 - u) + h(X + 1, Y + 1) * u) * v;
  };
  const fbm = (x, y, o) => {
    let a = 0.5,
      s = 0;
    for (let i = 0; i < o; i++) {
      s += a * vn(x, y);
      x = x * 2.03 + 17.1;
      y = y * 2.03 + 9.2;
      a *= 0.5;
    }
    return s;
  };
  const scat = (d) => {
    const L = ray(Re + 30, d[1]),
      ds = L / N,
      mu = d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2];
    const pR = (3 / (16 * Math.PI)) * (1 + mu * mu),
      pM = ((3 / (8 * Math.PI)) * ((1 - g * g) * (1 + mu * mu))) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * mu, 1.5));
    let oR = 0,
      oM = 0;
    const R = [0, 0, 0],
      M = [0, 0, 0];
    for (let i = 0; i < N; i++) {
      const t = (i + 0.5) * ds,
        x = d[0] * t,
        y = Re + 30 + d[1] * t,
        z = d[2] * t,
        r = Math.hypot(x, y, z),
        h = Math.max(0, r - Re),
        hr = Math.exp(-h / HR) * ds,
        hm = Math.exp(-h / HM) * ds;
      oR += hr;
      oM += hm;
      const cz = (x * sun[0] + y * sun[1] + z * sun[2]) / r;
      const LL = ray(r, cz) / NL;
      let lR = 0,
        lM = 0;
      for (let k = 0; k < NL; k++) {
        const tt = (k + 0.5) * LL,
          hh = Math.max(0, Math.hypot(x + sun[0] * tt, y + sun[1] * tt, z + sun[2] * tt) - Re);
        lR += Math.exp(-hh / HR) * LL;
        lM += Math.exp(-hh / HM) * LL;
      }
      for (let c = 0; c < 3; c++) {
        const ta = bR[c] * (oR + lR) + bM * 1.1 * (oM + lM),
          a = Math.exp(-ta) + 0.42 * Math.exp(-0.3 * ta);
        R[c] += a * hr;
        M[c] += a * hm;
      }
    }
    return [0, 1, 2].map((c) => I * (R[c] * bR[c] * pR + M[c] * bM * pM));
  };
  // low-res scattering grid, then full-res clouds on top
  const gw = 128,
    gh = 65,
    G = new Float32Array(gw * gh * 3);
  for (let j = 0; j < gh; j++) {
    const el = (Math.pow(j / (gh - 1), 2) * Math.PI) / 2 + 0.004;
    for (let i = 0; i < gw; i++) {
      const az = (i / gw) * 2 * Math.PI;
      const s = scat([Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)]);
      G.set(s, (j * gw + i) * 3);
    }
  }
  const look = (az, el, o) => {
    const a = ((((az / (2 * Math.PI)) % 1) + 1) % 1) * gw,
      b = Math.sqrt(Math.max(0, el) / (Math.PI / 2)) * (gh - 1);
    const i = Math.floor(a),
      j = Math.min(gh - 2, Math.floor(b)),
      u = a - i,
      v = Math.min(1, b - j);
    for (let c = 0; c < 3; c++) {
      const q = (x, y) => G[(y * gw + (((x % gw) + gw) % gw)) * 3 + c];
      o[c] = (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v;
    }
    return o;
  };
  const T = Math.exp((-1 / Math.max(0.05, sun[1])) * 0.12),
    sc = [1.0 * T + 0.05, (0.86 - 0.25 * (1 - sun[1])) * T + 0.05, (0.72 - 0.42 * (1 - sun[1])) * T + 0.05];
  const D = new Float32Array(W * H * 4),
    o = [0, 0, 0];
  const cov = opt.cover == null ? 0.47 : opt.cover;
  const horizon = look(Math.atan2(sun[0], sun[2]) + 1.6, 0.03, [0, 0, 0]);
  for (let y = 0; y < H; y++) {
    const el = (0.5 - (y + 0.5) / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      // PlayCanvas equirect: direction from uv
      const az = ((x + 0.5) / W) * 2 * Math.PI - Math.PI;
      const ce = Math.cos(el),
        d = [Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce];
      look(az, Math.max(el, 0.004), o);
      if (el < 0) {
        const k = 0.55;
        for (let c = 0; c < 3; c++) o[c] *= k;
      } else {
        const mu = d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2];
        if (el > 0.015) {
          const s = 1 / (d[1] + 0.06),
            px = d[0] * s * 1.5 + 31,
            pz = d[2] * s * 1.5 + 57;
          let w = fbm(px, pz, 6);
          let den = Math.min(1, Math.max(0, (w - cov) * 5.5));
          if (den > 0) {
            const w2 = fbm(px + sun[0] * 0.16, pz + sun[2] * 0.16, 5);
            const lit = Math.min(1, Math.max(0, 0.62 + (w - w2) * 4.2 - den * 0.22));
            const ed = Math.pow(Math.max(0, mu), 10) * (1 - den) * 2.2;
            const f = den * Math.min(1, (el - 0.015) * 7) * 0.93;
            for (let c = 0; c < 3; c++) {
              const amb = o[c] * 0.75 + 0.05,
                cl = amb + sc[c] * (lit * 1.15 + ed);
              o[c] = o[c] * (1 - f) + cl * f;
            }
          }
          const ci = fbm(px * 0.5 + 90, pz * 2.2 + 10, 5);
          const cf = Math.min(0.28, Math.max(0, (ci - 0.5) * 1.1)) * Math.min(1, el * 5);
          for (let c = 0; c < 3; c++) o[c] = o[c] * (1 - cf) + sc[c] * 1.0 * cf;
        }
        if (mu > 0.9996) {
          const k = (mu - 0.9996) / 0.0004;
          for (let c = 0; c < 3; c++) o[c] += sc[c] * Math.min(1, k * 3) * 40;
        }
      }
      const q = (y * W + x) * 4;
      D[q] = o[0];
      D[q + 1] = o[1];
      D[q + 2] = o[2];
      D[q + 3] = 1;
    }
  }
  const tex = new pc.Texture(app.graphicsDevice, {
    width: W,
    height: H,
    format: pc.PIXELFORMAT_RGBA32F,
    mipmaps: false,
    projection: pc.TEXTUREPROJECTION_EQUIRECT,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    levels: [D],
  });
  const cube = pc.EnvLighting.generateSkyboxCubemap(tex, 1024),
    src = pc.EnvLighting.generateLightingSource(tex),
    atlas = pc.EnvLighting.generateAtlas(src);
  app.scene.envAtlas = atlas;
  app.scene.skybox = cube;
  app.scene.skyboxMip = 0;
  app.scene.skyboxIntensity = opt.sky || 1;
  app.scene.exposure = opt.exp || 1;
  return horizon;
}
