// A photo small enough to live in the card's link: 192×192, at most PHOTO_BYTES bytes.
//
// Browsers can't help here: iPhones only write JPEG, which falls apart at this size. So this is a
// small wavelet codec (the idea behind JPEG 2000): at the byte limit a photo turns soft instead
// of blocky, which suits an instant photo.
//   colours → brightness + two colour planes at half size → wavelet transform (CDF 9/7)
//   → the coefficients' bits, most important first, through an adaptive range coder
// The encoder simply stops when the bytes run out.
//
// ⚠ Part of the link format: photos already sent must keep decoding. Change nothing that the
// decoder does; a different format needs a new first byte.

export const PHOTO_SIZE = 192;
export const PHOTO_BYTES = 2400;       // about 3200 characters of link
const FORMAT = 1;
const PLANES = [{ n: 192, levels: 5, w: 1 }, { n: 96, levels: 4, w: 0.7 }, { n: 96, levels: 4, w: 0.7 }];

// ---------------- the wavelet, one line at a time ----------------
const A = -1.586134342, B = -0.05298011854, C = 0.8829110762, D = 0.4435068522, K = 1.149604398;
function forward(x, n, tmp) {
  const at = i => x[i < 0 ? -i : i >= n ? 2 * n - 2 - i : i];
  const lift = (from, k) => { for (let i = from; i < n; i += 2) x[i] += k * (at(i - 1) + at(i + 1)); };
  lift(1, A); lift(0, B); lift(1, C); lift(0, D);
  const h = n / 2;
  for (let i = 0; i < h; i += 1) { tmp[i] = x[2 * i] * K; tmp[h + i] = x[2 * i + 1] / K; }
  for (let i = 0; i < n; i += 1) x[i] = tmp[i];
}
function inverse(x, n, tmp) {
  const h = n / 2;
  for (let i = 0; i < h; i += 1) { tmp[2 * i] = x[i] / K; tmp[2 * i + 1] = x[h + i] * K; }
  for (let i = 0; i < n; i += 1) x[i] = tmp[i];
  const at = i => x[i < 0 ? -i : i >= n ? 2 * n - 2 - i : i];
  const lift = (from, k) => { for (let i = from; i < n; i += 2) x[i] -= k * (at(i - 1) + at(i + 1)); };
  lift(0, D); lift(1, C); lift(0, B); lift(1, A);
}
function transform(p, n, levels, step) {
  const line = new Float64Array(n), tmp = new Float64Array(n);
  const sizes = [...Array(levels).keys()].map(l => n >> l);
  if (step === inverse) sizes.reverse();
  for (const m of sizes) {
    const rows = () => { for (let y = 0; y < m; y += 1) { for (let i = 0; i < m; i += 1) line[i] = p[y * n + i]; step(line, m, tmp); for (let i = 0; i < m; i += 1) p[y * n + i] = line[i]; } };
    const cols = () => { for (let x = 0; x < m; x += 1) { for (let i = 0; i < m; i += 1) line[i] = p[i * n + x]; step(line, m, tmp); for (let i = 0; i < m; i += 1) p[i * n + x] = line[i]; } };
    if (step === forward) { rows(); cols(); } else { cols(); rows(); }
  }
}

// ---------------- the range coder (adaptive, one bit at a time) ----------------
class Model {   // two estimates, a quick one and a slow one
  constructor() { this.a = 16384; this.b = 16384; }
  get p() { return Math.max(24, Math.min(32744, (this.a + this.b) >> 1)); }   // chance of a 0, of 32768
  learn(bit) {
    if (bit) { this.a -= this.a >> 4; this.b -= this.b >> 7; } else { this.a += (32768 - this.a) >> 4; this.b += (32768 - this.b) >> 7; }
  }
}
class Encoder {
  constructor() { this.out = []; this.low = 0; this.range = 0xffffffff; this.cache = 0; this.pending = 0; this.first = true; }
  bit(m, bit) {
    const bound = (this.range >>> 15) * m.p;
    if (bit) { this.low += bound; this.range = (this.range - bound) >>> 0; } else this.range = bound;
    m.learn(bit);
    while (this.range < 0x1000000) { this.range = (this.range * 256) >>> 0; this.shift(); }
    return bit;
  }
  shift() {
    if (this.low < 0xff000000 || this.low > 0xffffffff) {
      const carry = this.low > 0xffffffff ? 1 : 0;
      if (!this.first) this.out.push((this.cache + carry) & 255);
      this.first = false;
      for (; this.pending; this.pending -= 1) this.out.push((255 + carry) & 255);
      this.cache = Math.floor(this.low / 0x1000000) & 255;
    } else this.pending += 1;
    this.low = (this.low % 0x1000000) * 256;
  }
  get size() { return this.out.length + this.pending + 5; }
  finish() { for (let i = 0; i < 5; i += 1) this.shift(); return this.out; }
}
class Decoder {
  constructor(bytes, at) { this.b = bytes; this.at = at; this.range = 0xffffffff; this.code = 0; for (let i = 0; i < 4; i += 1) this.code = ((this.code * 256) + this.next()) >>> 0; }
  next() { return this.at < this.b.length ? this.b[this.at++] : 0; }
  bit(m) {
    const bound = (this.range >>> 15) * m.p;
    let bit = 0;
    if (this.code < bound) this.range = bound; else { bit = 1; this.code = (this.code - bound) >>> 0; this.range = (this.range - bound) >>> 0; }
    m.learn(bit);
    while (this.range < 0x1000000) { this.range = (this.range * 256) >>> 0; this.code = ((this.code * 256) + this.next()) >>> 0; }
    return bit;
  }
}

// ---------------- the coefficients, bit by bit ----------------
// The walk is the same for writing and reading: `code(model, plane, index, kind)` codes one bit
// and returns it, or returns -1 to stop.
function walk(planes, topBit, code) {
  const models = new Map();
  const model = k => { let m = models.get(k); if (!m) { m = new Model(); models.set(k, m); } return m; };
  const bands = [];
  for (let l = 5; l >= 1; l -= 1) {
    planes.forEach((p, c) => {
      const lv = l - (5 - p.levels);          // the colour planes are half size: one level fewer
      if (lv < 1) return;
      const s = p.n >> lv, chroma = c ? 1 : 0;
      if (lv === p.levels) bands.push({ p, c, x: 0, y: 0, s, o: 0, l, chroma });
      bands.push({ p, c, x: s, y: 0, s, o: 1, l, chroma }, { p, c, x: 0, y: s, s, o: 2, l, chroma }, { p, c, x: s, y: s, s, o: 3, l, chroma });
    });
  }
  for (let bit = topBit; bit >= 0; bit -= 1) {
    for (const { p, c, x: bx, y: by, s, o, l, chroma } of bands) {
      const { n, mag, neg, seen } = p;
      for (let y = 0; y < s; y += 1) for (let x = 0; x < s; x += 1) {
        const i = (by + y) * n + bx + x;
        if (mag[i]) {
          const b = code(model(`r${mag[i] === 1 ? 0 : 1}${chroma}`), c, i, 0, bit);
          if (b < 0) return;
          mag[i] = mag[i] * 2 + b;
        } else {
          const L = x > 0 ? mag[i - 1] : 0, Rr = x < s - 1 ? mag[i + 1] : 0;
          const U = y > 0 ? mag[i - n] : 0, Dn = y < s - 1 ? mag[i + n] : 0;
          let near = (L ? 1 : 0) + (Rr ? 1 : 0), far = (U ? 1 : 0) + (Dn ? 1 : 0);
          if (o === 2) { const t = near; near = far; far = t; }
          let diag = 0;
          if (y > 0) { if (x > 0 && mag[i - n - 1]) diag += 1; if (x < s - 1 && mag[i - n + 1]) diag += 1; }
          if (y < s - 1) { if (x > 0 && mag[i + n - 1]) diag += 1; if (x < s - 1 && mag[i + n + 1]) diag += 1; }
          const parent = o && (by + y) > 1 && s * 2 <= n && l < 5 && mag[((by + y) >> 1) * n + ((bx + x) >> 1)] ? 1 : 0;
          const b = code(model(`s${o === 3 ? 2 : o ? 1 : 0}${near}${far}${Math.min(2, diag)}${parent}${chroma}${l > 2 ? 1 : 0}`), c, i, 1, bit);
          if (b < 0) return;
          if (b) {
            const sg = code(model('sign'), c, i, 2, bit);
            if (sg < 0) return;
            neg[i] = sg; mag[i] = 1;
          }
        }
        seen[i] = bit;
      }
    }
  }
}
const blank = topBit => PLANES.map(p => ({ ...p, mag: new Int32Array(p.n * p.n), neg: new Uint8Array(p.n * p.n), seen: new Int8Array(p.n * p.n).fill(topBit + 1) }));

// rgba: 192×192×4 bytes → Uint8Array
export function encodePhoto(rgba, limit = PHOTO_BYTES) {
  const N = PHOTO_SIZE, H = N / 2;
  const Y = new Float64Array(N * N), U = new Float64Array(H * H), V = new Float64Array(H * H);
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const i = y * N + x, r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2], j = (y >> 1) * H + (x >> 1);
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    Y[i] = l - 128; U[j] += (b - l) * 0.564 / 4; V[j] += (r - l) * 0.713 / 4;
  }
  const src = [Y, U, V];
  let max = 0;
  src.forEach((p, c) => {
    transform(p, PLANES[c].n, PLANES[c].levels, forward);
    for (let i = 0; i < p.length; i += 1) { p[i] *= PLANES[c].w; max = Math.max(max, Math.abs(p[i])); }
  });
  const topBit = Math.max(0, Math.floor(Math.log2(Math.max(1, max))));
  const enc = new Encoder();
  let count = 0;
  walk(blank(topBit), topBit, (m, c, i, kind, bit) => {
    if (enc.size + 5 >= limit) return -1;
    const v = src[c][i];
    count += 1;
    return enc.bit(m, kind === 2 ? (v < 0 ? 1 : 0) : (Math.floor(Math.abs(v)) >> bit) & 1);
  });
  return Uint8Array.from([FORMAT, topBit, count >> 16, (count >> 8) & 255, count & 255, ...enc.finish()]);
}

// Uint8Array → 192×192×4 bytes (throws on anything that is not a photo)
export function decodePhoto(bytes) {
  if (bytes[0] !== FORMAT || bytes[1] > 20 || bytes.length < 8) throw new Error('not a photo');
  const N = PHOTO_SIZE, H = N / 2, topBit = bytes[1];
  let left = (bytes[2] << 16) | (bytes[3] << 8) | bytes[4];
  const dec = new Decoder(bytes, 5), planes = blank(topBit);
  walk(planes, topBit, m => { if (left <= 0) return -1; left -= 1; return dec.bit(m); });
  const [Y, U, V] = planes.map(({ n, levels, w, mag, neg, seen }) => {
    const p = new Float64Array(n * n);
    for (let i = 0; i < p.length; i += 1) if (mag[i]) { const v = (mag[i] + 0.42) * 2 ** seen[i] / w; p[i] = neg[i] ? -v : v; }
    transform(p, n, levels, inverse);
    return p;
  });
  const out = new Uint8ClampedArray(N * N * 4);
  const up = (p, x, y) => {     // the colour planes, smoothly enlarged
    const fx = Math.max(0, Math.min(H - 1, (x - 0.5) / 2)), fy = Math.max(0, Math.min(H - 1, (y - 0.5) / 2));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(H - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), a = fx - x0, b = fy - y0;
    return (p[y0 * H + x0] * (1 - a) + p[y0 * H + x1] * a) * (1 - b) + (p[y1 * H + x0] * (1 - a) + p[y1 * H + x1] * a) * b;
  };
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const i = y * N + x, l = Y[i] + 128, r = up(V, x, y) / 0.713, b = up(U, x, y) / 0.564;
    out[i * 4] = l + r; out[i * 4 + 2] = l + b; out[i * 4 + 1] = l - (0.299 * r + 0.114 * b) / 0.587; out[i * 4 + 3] = 255;
  }
  return out;
}
