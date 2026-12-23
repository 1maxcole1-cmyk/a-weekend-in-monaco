import * as pc from '../vendor/playcanvas.min.mjs';
import { makeMaterial } from './kit.js';

const cache = new Map();
export const pending = [];

function texture(name) {
  if (cache.has(name)) return cache.get(name);
  const p = new Promise((ok) => {
    const im = new Image();
    im.onload = () => {
      const t = new pc.Texture(pc.Application.getApplication().graphicsDevice, {
        width: im.width,
        height: im.height,
        format: pc.PIXELFORMAT_RGBA8,
        mipmaps: true,
        anisotropy: 8,
        minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
        magFilter: pc.FILTER_LINEAR,
        addressU: pc.ADDRESS_REPEAT,
        addressV: pc.ADDRESS_REPEAT,
      });
      t.setSource(im);
      ok(t);
    };
    im.onerror = () => {
      console.warn('texture missing', name);
      ok(null);
    };
    im.src = new URL('../textures/' + name, import.meta.url).href;
  });
  cache.set(name, p);
  pending.push(p);
  return p;
}

// a photo-scanned surface (Poly Haven, CC0)
export function skin(m, name, bump) {
  Promise.all([texture(name + '.jpg'), texture(name + '-normal.jpg')]).then(([d, n]) => {
    m.diffuseMap = d;
    m.normalMap = n;
    m.bumpiness = bump;
    m.update();
  });
  return m;
}

export const matte = (o) => {
  const m = makeMaterial(o);
  m.useMetalness = true;
  return m;
};

// Surfaces in real life are never one flat colour. This adds dirt, streaks, stains and wear, worked out from the position in the world
export function grime(m, kind) {
  if (!m || m._grime) return m;
  m._grime = kind;
  const base = pc.ShaderChunks.get(pc.Application.getApplication().graphicsDevice, pc.SHADERLANGUAGE_GLSL).get('diffusePS');
  const fn = `
float cH(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(cH(i), cH(i + vec2(1.0, 0.0)), f.x), mix(cH(i + vec2(0.0, 1.0)), cH(i + vec2(1.0, 1.0)), f.x), f.y); }
`,
    wallUv = `vec3 gn = dVertexNormalW; vec2 gt = normalize(vec2(-gn.z, gn.x) + vec2(1e-4, 0.0)); vec2 gq = vec2(dot(vPositionW.xz, gt), vPositionW.y);`;
  const body = {
    wall: `${wallUv}
	float hg = vVertexColor.a * 12.0;
	if (abs(gn.y) < 0.6) { float a = cN(gq * 0.11 + 3.0) * 0.6 + cN(gq * vec2(0.55, 0.4)) * 0.4, s = cN(vec2(gq.x * 2.1, gq.y * 0.11)) * 0.62 + cN(vec2(gq.x * 7.3, gq.y * 0.23)) * 0.38; dAlbedo *= mix(0.84, 1.07, a); dAlbedo = mix(dAlbedo, dAlbedo * vec3(0.60, 0.54, 0.47), smoothstep(0.52, 0.9, s) * 0.5); dAlbedo *= mix(vec3(0.50, 0.47, 0.44), vec3(1.0), smoothstep(-0.1, 1.2 + a * 1.8, hg)); }
	else { float a = cN(vPositionW.xz * 0.22), b = cN(vPositionW.xz * 1.3); dAlbedo *= mix(0.62, 1.05, a * 0.65 + b * 0.35); }`,
    facade: `
	if (abs(dVertexNormalW.y) < 0.5) { // windows, shutters and balconies for buildings too far away to need real ones
		vec2 q = vUv0, id = floor(q), f = fract(q), w = fwidth(q) * 0.75 + 1e-4; float md = step(0.5, vVertexColor.a), sd = cH(floor(vVertexColor.rg * 255.0 + 0.5) + floor(vVertexColor.b * 255.0 + 0.5) * 3.0);
		vec2 lo = mix(vec2(0.33, 0.16), vec2(0.07, 0.10), md), hi = mix(vec2(0.67, 0.80), vec2(0.93, 0.78), md);
		vec2 e = smoothstep(lo - w, lo + w, f) * (1.0 - smoothstep(hi - w, hi + w, f)); float win = e.x * e.y, rnd = cH(id + floor(sd * 50.0));
		vec3 wall = dAlbedo * mix(0.82, 1.06, cN(q * vec2(0.4, 0.3) + sd * 9.0)) * mix(0.62, 1.0, smoothstep(-0.2, 1.1, q.y));
		vec3 gl = mix(vec3(0.020, 0.027, 0.036), vec3(0.30, 0.27, 0.22), step(0.80, rnd) * 0.6) * (0.7 + 0.6 * f.y);
		vec3 sh = sd < 0.35 ? vec3(0.07, 0.12, 0.09) : sd < 0.65 ? vec3(0.11, 0.15, 0.20) : sd < 0.85 ? vec3(0.22, 0.10, 0.06) : vec3(0.32, 0.34, 0.31);
		float sx = smoothstep(0.17 - w.x, 0.17 + w.x, f.x) * (1.0 - smoothstep(0.83 - w.x, 0.83 + w.x, f.x)) * e.y * (1.0 - e.x) * (1.0 - md) * step(0.22, fract(sd * 7.0));
		wall = mix(wall, sh, sx); wall *= 1.0 - 0.35 * (1.0 - md) * e.x * smoothstep(0.80, 0.83, f.y) * (1.0 - smoothstep(0.83, 0.90, f.y));
		wall = mix(wall, vec3(0.62, 0.61, 0.58), md * (1.0 - smoothstep(0.05, 0.07 + w.y, f.y))); wall *= 1.0 - md * 0.55 * smoothstep(0.86, 0.99, f.y);
		dAlbedo = mix(wall, gl, win); dAlbedo = mix(dAlbedo, vec3(0.30, 0.36, 0.38), md * smoothstep(0.07, 0.08, f.y) * (1.0 - smoothstep(0.34, 0.35 + w.y, f.y)) * 0.65);
	} else { float a = cN(vPositionW.xz * 0.22), b = cN(vPositionW.xz * 1.3); dAlbedo *= mix(0.62, 1.05, a * 0.65 + b * 0.35); }`,
    quay: `${wallUv} float a = cN(gq * 0.4), b = cN(gq * vec2(1.6, 0.4)); dAlbedo *= mix(0.72, 1.06, a * 0.6 + b * 0.4); dAlbedo = mix(dAlbedo, dAlbedo * vec3(0.30, 0.36, 0.26), 1.0 - smoothstep(0.15, 0.75 + a * 0.4, vPositionW.y));`,
    soft: `float a = cN(vPositionW.xz * 1.7 + vPositionW.y * 1.3), b = cN(vPositionW.xz * 9.0 + vPositionW.y * 7.0); dAlbedo *= mix(0.82, 1.04, a * 0.7 + b * 0.3);`,
    planks: `vec2 g = vPositionW.xz; float s = g.x * 0.96 + g.y * 0.28, k = floor(s / 0.16), f = fract(s / 0.16); dAlbedo *= mix(0.62, 1.15, cH(vec2(k, 3.0))) * mix(0.82, 1.08, cN(vec2(k * 3.0, dot(g, vec2(-0.28, 0.96)) * 1.7))); dAlbedo *= 1.0 - 0.7 * (1.0 - smoothstep(0.03, 0.10, min(f, 1.0 - f)));`,
    tiles: `vec3 w = vPositionW; vec2 g = abs(dVertexNormalW.y) > 0.5 ? w.xz : vec2(w.x + w.z, w.y); vec2 f = abs(fract(g / 0.3) - 0.5); dAlbedo *= mix(0.88, 1.08, cH(floor(g / 0.3))); dAlbedo = mix(dAlbedo, vec3(0.75), smoothstep(0.465, 0.485, max(f.x, f.y)) * 0.5);`,
    paint: `vec2 g = vPositionW.xz; dAlbedo *= mix(0.45, 1.0, smoothstep(0.15, 0.6, cN(g * 2.3) * 0.6 + cN(g * 11.0) * 0.4));`,
    ground: `vec2 g = vPositionW.xz; float a = cN(g * 0.13), b = cN(g * 0.9 + 7.0), c = cN(g * 5.3); dAlbedo *= mix(0.66, 1.1, a) * mix(0.86, 1.07, b) * mix(0.94, 1.04, c); dAlbedo *= 1.0 - 0.32 * smoothstep(0.7, 0.92, cN(g * 0.5 + 19.0));`,
    road: `vec2 g = vPositionW.xz; float a = cN(g * 0.07), b = cN(g * 0.6 + 7.0); dAlbedo *= mix(0.80, 1.12, a) * mix(0.92, 1.06, b);`,
    glass: `${wallUv}
	float vl = dot(dAlbedo, vec3(0.34));
	if (abs(gn.y) < 0.5) {
		if (vl < 0.05) { // an imagined room behind every window, with depth
			vec3 d = -dViewDirW; vec2 S = vec2(3.4, 3.1); vec3 r = vec3(dot(d.xz, gt), d.y, max(0.06, -dot(d, gn))); vec2 id = floor(gq / S), f = gq - id * S; float D = 3.2 + cH(id + 3.0) * 2.0;
			float tx = (r.x > 0.0 ? S.x - f.x : -f.x) / (abs(r.x) < 1e-3 ? 1e-3 : r.x), ty = (r.y > 0.0 ? S.y - f.y : -f.y) / (abs(r.y) < 1e-3 ? 1e-3 : r.y), tz = D / r.z, t = min(min(tx, ty), tz); vec3 h = vec3(f, 0.0) + r * t; float q = cH(id + 11.0);
			vec3 w = mix(vec3(0.42, 0.36, 0.29), vec3(0.30, 0.33, 0.36), q), c = w * 0.75; if (ty <= tx && ty <= tz) c = r.y > 0.0 ? vec3(0.55, 0.53, 0.50) : vec3(0.17, 0.11, 0.07); else if (tz <= tx) { c = w; float px = step(abs(h.x - S.x * (0.3 + q * 0.4)), 0.42) * step(abs(h.y - 1.55), 0.32); c = mix(c, vec3(0.10 + q * 0.2, 0.12, 0.16), px); c = mix(c, vec3(0.09, 0.07, 0.06), step(h.y, 0.75) * step(abs(h.x - S.x * 0.5), 1.0)); }
			dAlbedo = c * (0.34 - 0.24 * clamp(h.z / D, 0.0, 1.0)); if (cH(id + 29.0) > 0.9) dAlbedo += c * vec3(0.55, 0.40, 0.22);
		} else if (dAlbedo.r > dAlbedo.b * 1.05) dAlbedo *= 0.62 + 0.3 * sin(gq.x * 19.0) * sin(gq.x * 7.0 + 2.0) + 0.1; // curtains
	}`,
  }[kind];
  const i = base.lastIndexOf('}'),
    src = fn + base.slice(0, i) + '\n' + body + '\n}\n';
  m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('diffusePS', src);
  m.update();
  return m;
}
