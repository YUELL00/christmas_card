// Gives a flat drawing real thickness: its outline becomes a rounded height, the height becomes a
// surface, and the surface is lit in a small studio. Pure pixels in, pixels out (no page needed), so
// it runs in a background worker (skins/relief-worker.js) and never holds up the page.
//
// light(src, W, H, o) → Uint8ClampedArray, the lit picture
//   src     RGBA of the drawing; its alpha is the shape, its colours the paint
//   o       { K px per unit, R roundness, k steepness, grow, side, sideColor, sideColor2, smooth, bump, bumpK (how deep), mat }
//   o.mat   { env 'chrome' | 'soft', pal, metal, refl, gloss, shin, amb, holo, color, gnd, tint }

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- distance to the edge (exact, two passes) ----
function edt1(f, n, d, v, z) {
  let k = 0;
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q += 1) {
    let s;
    do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && (k -= 1) > -1);
    k += 1; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q += 1) { while (z[k + 1] < q) k += 1; const r = v[k]; d[q] = (q - r) * (q - r) + f[r]; }
}
function distance(A, W, H, inside) {
  const g = new Float64Array(W * H);
  for (let i = 0; i < W * H; i += 1) { const a = inside ? A[i] : 1 - A[i]; g[i] = a <= 0 ? 0 : a >= 1 ? 1e20 : Math.max(0, a - 0.5) ** 2; }
  const m = Math.max(W, H), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  for (let x = 0; x < W; x += 1) { for (let y = 0; y < H; y += 1) f[y] = g[y * W + x]; edt1(f, H, d, v, z); for (let y = 0; y < H; y += 1) g[y * W + x] = d[y]; }
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y += 1) { for (let x = 0; x < W; x += 1) f[x] = g[y * W + x]; edt1(f, W, d, v, z); for (let x = 0; x < W; x += 1) out[y * W + x] = Math.sqrt(Math.min(d[x], 1e8)); }
  return out;
}
function boxBlur(a, W, H, rr) {
  const r = Math.max(0, Math.round(rr));
  if (!r) return a;
  const t = new Float32Array(W * H), o = new Float32Array(W * H), n = 2 * r + 1;
  for (let y = 0; y < H; y += 1) {
    let s = 0;
    for (let x = -r; x <= r; x += 1) s += a[y * W + Math.min(W - 1, Math.max(0, x))];
    for (let x = 0; x < W; x += 1) { t[y * W + x] = s / n; s += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < W; x += 1) {
    let s = 0;
    for (let y = -r; y <= r; y += 1) s += t[Math.min(H - 1, Math.max(0, y)) * W + x];
    for (let y = 0; y < H; y += 1) { o[y * W + x] = s / n; s += t[Math.min(H - 1, y + r + 1) * W + x] - t[Math.max(0, y - r) * W + x]; }
  }
  return o;
}
const soften = (a, W, H, s) => boxBlur(boxBlur(boxBlur(a, W, H, s * 0.95), W, H, s * 0.95), W, H, s * 0.95);

// ---- surfaces that are not smooth ----
function noise(seed) {
  let s = seed | 0;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const P = new Uint8Array(512);
  for (let i = 0; i < 256; i += 1) P[i] = i;
  for (let i = 255; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [P[i], P[j]] = [P[j], P[i]]; }
  for (let i = 0; i < 256; i += 1) P[i + 256] = P[i];
  return (x, y) => {
    const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    const h = (i, j) => P[P[(X + i) & 255] + ((Y + j) & 255)] / 255;
    return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b;
  };
}
const n1 = noise(5), n2 = noise(9), n3 = noise(31), n4 = noise(33), n5 = noise(21);
const BUMPS = {
  felt: (x, y) => n1(x * 0.42, y * 0.42) * 1.5 + n2(x * 1.1, y * 1.1) * 1.3 + n1(x * 0.09, y * 0.09) * 1.6,
  cookie: (x, y) => n3(x * 0.1, y * 0.1) * 2.2 + n4(x * 0.5, y * 0.5) * 0.7,
  glass: (x, y) => n5(x * 0.022, y * 0.03) * 5 + n5(x * 0.09, y * 0.09) * 0.7
};
const TINTS = {
  felt: (x, y, c) => { const v = 0.93 + 0.14 * n2(x * 0.5, y * 0.5); return [c[0] * v, c[1] * v, c[2] * v]; },
  cookie: (x, y, c, D, m) => {        // browner towards the edge
    const e = Math.min(1, D / (m.edge || 11)), v = (0.78 + 0.24 * e) * (0.95 + 0.1 * n3(x * 0.05, y * 0.05));
    return [c[0] * v, c[1] * v * (0.95 + 0.05 * e), c[2] * v * (0.88 + 0.12 * e)];
  },
  glass: (x, y, c) => { const v = 1.12 + 0.42 * (n5(x * 0.02, y * 0.03) - 0.5); return c.map(k => Math.min(1, k * v + 0.05 * v)); }
};

// ---- what the surface sees: y up ----
function chrome(x, y, z, m) {
  const a = m.pal, w = y + 0.12 * Math.sin(x * 4);
  if (w > 0.62) return mix(a[1], a[0], ease(0.62, 0.9, w));
  if (w > 0.14) return mix(a[2], a[1], ease(0.14, 0.62, w));
  if (w > -0.06) return mix(a[3], a[2], ease(-0.06, 0.14, w));
  if (w > -0.5) return mix(a[4], a[3], ease(-0.5, -0.06, w));
  return mix(a[5], a[4], ease(-1, -0.5, w));
}
const LILAC = ['#ffffff', '#e9d9ff', '#8f7fd0', '#3b2f78', '#f7b6e6', '#ffffff'];
const LIGHT = [-0.45, 0.62, 0.64];
const HALF = (() => { const v = [LIGHT[0], LIGHT[1], LIGHT[2] + 1], q = Math.hypot(...v); return v.map(a => a / q); })();

export function light(src, W, H, o) {
  const N = W * H, K = o.K, ox = o.x || 0, oy = o.y || 0;
  let A = new Float32Array(N);
  for (let i = 0; i < N; i += 1) A[i] = src[i * 4 + 3] / 255;
  const paint = o.paint || src;
  const grow = (o.grow || 0) * K;
  if (grow) {
    const far = distance(A, W, H, false), B = new Float32Array(N);
    for (let i = 0; i < N; i += 1) B[i] = Math.min(1, Math.max(0, grow + 0.5 - far[i]));
    A = B;
  }
  const D = distance(A, W, H, true), R = (o.R || 10) * K;
  let h = new Float32Array(N);
  for (let i = 0; i < N; i += 1) { const t = Math.min(1, D[i] / R); h[i] = A[i] <= 0 ? 0 : R * Math.sqrt(t * (2 - t)); }
  h = soften(h, W, H, (o.smooth ?? 0.16) * R);
  for (let i = 0; i < N; i += 1) h[i] *= 0.35 + 0.65 * Math.min(1, D[i] / (R * 0.35));
  const bump = BUMPS[o.bump];
  const bk = K * (o.bumpK ?? 1);
  if (bump) for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const i = y * W + x; if (A[i] > 0) h[i] += bk * bump(ox + x / K, oy + y / K); }

  const M = o.mat || {};
  const m = { ...M, pal: (M.pal || LILAC).map(hex) };
  const base = m.color && hex(m.color), amb = m.amb ?? 0.5, metal = m.metal ?? 0, gloss = m.gloss ?? 0.5, shin = m.shin ?? 40, refl = m.refl ?? 0.25;
  const isChrome = m.env === 'chrome', ground = hex(m.gnd || '#806a90'), sky = [1, 1, 1], tint = TINTS[m.tint], k = o.k ?? 1;

  // the walls below the shape: how far down from the nearest edge above
  const depth = Math.round((o.side || 0) * K), wall = depth ? new Float32Array(N) : null;
  if (depth) for (let x = 0; x < W; x += 1) {
    let last = -1e9;
    for (let y = 0; y < H; y += 1) {
      const i = y * W + x;
      if (A[i] >= 1) { last = y; continue; }
      const s = y - last;
      if (s <= depth) wall[i] = 1 + s / depth;
      else if (y > 0 && s === depth + 1) wall[i] = 0.5;
    }
  }
  const w1 = hex(o.sideColor || '#553366'), w2 = hex(o.sideColor2 || o.sideColor || '#331144');
  const O = new Uint8ClampedArray(N * 4);
  const c = [0, 0, 0];
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const i = y * W + x, a = A[i], j = i * 4;
    let r = 0, g = 0, b = 0, al = 0;
    if (wall && wall[i] > 0) { const t = wall[i] > 1 ? wall[i] - 1 : 1, q = mix(w1, w2, t); r = q[0]; g = q[1]; b = q[2]; al = Math.min(1, wall[i]); }
    if (a > 0) {
      let nx = ((x ? h[i - 1] : 0) - (x < W - 1 ? h[i + 1] : 0)) * 0.5 * k, ny = ((y < H - 1 ? h[i + W] : 0) - (y ? h[i - W] : 0)) * 0.5 * k;
      const q = 1 / Math.sqrt(nx * nx + ny * ny + 1), nz = q; nx *= q; ny *= q;
      let p = base || [paint[j] / 255, paint[j + 1] / 255, paint[j + 2] / 255];
      if (tint) p = tint(ox + x / K, oy + y / K, p, D[i] / K, m);
      const rx = 2 * nz * nx, ry = 2 * nz * ny;
      const e = isChrome ? chrome(rx, ry, 0, m) : mix(ground, sky, ease(-0.8, 0.9, ry));
      const lit = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      const fr = refl + (1 - refl) * (1 - nz) ** 3 * 0.8;
      const sp = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]) ** shin * gloss, l = amb + (1 - amb) * lit * 1.35;
      for (let n = 0; n < 3; n += 1) c[n] = (p[n] * l * (1 - fr) + e[n] * fr) * (1 - metal) + e[n] * (0.35 + 0.65 * p[n]) * 1.12 * metal + sp;
      if (m.holo) { const hu = (rx * 0.8 + ry * 0.9 + (ox + x / K + oy + y / K) * 0.002) * 6.283; for (let n = 0; n < 3; n += 1) c[n] = c[n] * (1 - m.holo) + m.holo * (c[n] * 0.35 + 0.65 * (0.72 + 0.28 * Math.cos(hu + n * 2.09))); }
      r = c[0] * a + r * (1 - a); g = c[1] * a + g * (1 - a); b = c[2] * a + b * (1 - a); al = a + al * (1 - a);
    }
    O[j] = r * 255; O[j + 1] = g * 255; O[j + 2] = b * 255; O[j + 3] = al * 255;
  }
  return O;
}
