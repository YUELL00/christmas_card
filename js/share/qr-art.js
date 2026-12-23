// The QR code as a little Christmas picture: soft pine-green lines with red berries, the three corners from
// assets/art/finder-bow.webp, a big tree in the middle and small things scattered around it.
//
// It must still be read by a phone, so:
//   - pictures only cover what the code's error correction can make up for (RICH), and never the corners,
//     the lines between them, the small alignment squares or the notes about the code's format;
//   - most of the small things cost nothing: a square by itself is drawn as a berry, a star or a snowflake, two
//     side by side as holly, a short upright line as a candy cane, a block of four as a present (tiny);
//   - the painted ones go where they disagree least with the squares under them (a pale snowflake on a pale spot);
//   - the corners keep the proportions scanners look for (1:1:3:1:1), and their star is an old gold: a bright
//     one reads as a hole;
//   - a card with a lot of writing makes a very fine code: that one is drawn without pictures.

import { artImages } from './art.js';
import { hashString, mulberry32 } from '../core/util.js';

const PAPER = '#fffdf8', PINE = [23, 73, 58], BERRY = [179, 33, 44];
// name, height in squares, pale?
const THINGS = [
  ['snowman2', 6.6], ['snowflake', 5.4, true], ['gift4', 5.6], ['sparkle-gold', 5.4, true], ['candy-cane', 6.4], ['holly-cluster', 4.2],
  ['snowflake', 4.6, true], ['gift5', 5.2], ['sparkle-gold', 4.6, true], ['holly-cluster', 3.8], ['snowflake', 4, true], ['gift3', 4.8], ['sparkle-gold', 4, true]
];
// level → [largest code it is used for, share of the data that may be spoilt (it could mend 30% / 25%), height of the tree]
const ROOMY = 49;
const RICH = [['H', 53, 0.2, 0.45], ['Q', 61, 0.15, 0.36]];

function encode(text, level, version = 0) {
  const q = window.qrcode(version, level), parts = String(text).match(/^(.*#\.)([0-9A-Z]+)$/);
  if (parts) { q.addData(parts[1], 'Byte'); q.addData(parts[2], 'Alphanumeric'); } else q.addData(text);
  q.make();
  return q;
}

// what may not be covered: true for every square that tells the scanner where and how to read
function fixedSquares(n) {
  const version = (n - 17) / 4, fixed = Array.from({ length: n }, () => new Uint8Array(n));
  const block = (r, c, h, w) => { for (let i = r; i < r + h; i += 1) for (let k = c; k < c + w; k += 1) if (fixed[i] && k >= 0 && k < n) fixed[i][k] = 1; };
  block(0, 0, 9, 9); block(0, n - 8, 9, 8); block(n - 8, 0, 8, 9);
  block(6, 0, 1, n); block(0, 6, n, 1);
  if (version >= 7) { block(0, n - 11, 6, 3); block(n - 11, 0, 3, 6); }
  const squares = [];
  if (version > 1) {                                    // the alignment squares
    const count = Math.floor(version / 7) + 2, step = version === 32 ? 26 : Math.ceil((n - 13) / (count * 2 - 2)) * 2;
    const at = [6]; for (let p = n - 7; at.length < count; p -= step) at.splice(1, 0, p);
    at.forEach(r => at.forEach(c => { if (!((r < 9 && c < 9) || (r < 9 && c > n - 10) || (r > n - 10 && c < 9))) squares.push([r, c]); }));
  }
  return { fixed, squares };
}

// which byte of the data every square belongs to (-1: none): the code runs up and down in columns two wide
function byteOf(n, fixed, squares) {
  const map = Array.from({ length: n }, () => new Int16Array(n).fill(-1)), taken = fixed.map(r => r.slice());
  squares.forEach(([r, c]) => { for (let i = -2; i <= 2; i += 1) for (let k = -2; k <= 2; k += 1) taken[r + i][c + k] = 1; });
  let bit = 0, up = true;
  for (let c = n - 1; c > 0; c -= 2) {
    if (c === 6) c -= 1;
    for (let i = 0; i < n; i += 1) for (const k of [c, c - 1]) { const r = up ? n - 1 - i : i; if (!taken[r][k]) { map[r][k] = bit >> 3; bit += 1; } }
    up = !up;
  }
  return { map, bytes: bit >> 3 };
}

// one corner, 7 squares wide: frame and middle cut from the picture and set to the right sizes
function corner() {
  const c = document.createElement('canvas'), S = 420, u = S / 7, im = artImages['finder-bow'];
  c.width = c.height = S;
  const g = c.getContext('2d'), round = (a, w, r) => { g.beginPath(); g.roundRect(a, a, w, w, r); };
  round(0, S, u * 1.7); g.fillStyle = '#ab1319'; g.fill();
  if (im) { g.save(); g.clip(); g.drawImage(im, 0, 0, S, S); g.restore(); }
  round(u, u * 5, u * 0.95); g.fillStyle = PAPER; g.fill();
  round(u * 2, u * 3, u * 0.5); g.fillStyle = '#a81218'; g.fill();
  g.translate(S / 2, S / 2 + u * 0.06); g.beginPath();
  for (let i = 0; i < 10; i += 1) { const r = u * (i % 2 ? 0.46 : 0.95), a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.lineJoin = 'round'; g.lineWidth = u * 0.14; g.strokeStyle = g.fillStyle = '#b0741b'; g.fill(); g.stroke();
  return c;
}

// Draws the code of `text` with its quiet edge into the square x, y, size.
// → { m: size of a square, cells: [[x, y, colour] of the middle of every dark square] }, or null if it does not fit in a code.
export function drawQR(ctx, text, x0, y0, size, { rich = true, quiet = 3 } = {}) {
  let qr = null, plan = null;
  if (rich && artImages.tree2) for (const [level, most, cover, tall] of RICH) {
    // (a very short link would make a code with no room for pictures: it gets a slightly larger one)
    try { let q = encode(text, level); if (q.getModuleCount() < ROOMY) q = encode(text, level, (ROOMY - 17) / 4); if (q.getModuleCount() <= most) { qr = q; plan = { cover, tall }; break; } } catch (_) {}
  }
  if (!qr) { try { qr = encode(text, 'L'); } catch (_) { return null; } }
  const n = qr.getModuleCount(), m = size / (n + quiet * 2), ox = x0 + quiet * m, oy = y0 + quiet * m;
  const dark = (r, c) => r >= 0 && c >= 0 && r < n && c < n && qr.isDark(r, c);
  const inCorner = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const { fixed, squares } = fixedSquares(n);

  // ---- where the pictures go ----
  const hidden = Array.from({ length: n }, () => new Uint8Array(n)), things = [];
  if (plan) {
    const shape = document.createElement('canvas'), PX = 6;
    shape.width = shape.height = n * PX;
    const g = shape.getContext('2d', { willReadFrequently: true });
    // the squares under a picture and a thin edge around it; spoilt: the bytes in which one of them now reads wrong
    const { map, bytes } = byteOf(n, fixed, squares), spoilt = new Set();
    const wrong = cells => new Set(cells.filter(([r, c, looksDark]) => map[r][c] >= 0 && looksDark !== dark(r, c)).map(([r, c]) => map[r][c]).filter(b => !spoilt.has(b)));
    const under = t => {
      g.clearRect(0, 0, n * PX, n * PX);
      for (let a = 0; a < 8; a += 1) { g.save(); g.translate(Math.cos(a * 0.785) * PX * 0.3, Math.sin(a * 0.785) * PX * 0.3); g.scale(PX, PX); paste(g, t); g.restore(); }
      const d = g.getImageData(0, 0, n * PX, n * PX).data, out = [];
      for (let r = Math.max(0, Math.floor(t.y - t.h)); r < Math.min(n, t.y + t.h); r += 1) for (let c = Math.max(0, Math.floor(t.x - t.h)); c < Math.min(n, t.x + t.h); c += 1) {
        let on = 0, ink = 0;
        for (let i = 0; i < PX; i += 1) for (let k = 0; k < PX; k += 1) { const at = ((r * PX + i) * n * PX + c * PX + k) * 4, a = d[at + 3] / 255; if (a > 0.35) on += 1; if (i > 0 && k > 0 && i < PX - 1 && k < PX - 1) ink += a * (255 - d[at] * 0.3 - d[at + 1] * 0.59 - d[at + 2] * 0.11); }
        if (on > PX * PX * 0.22) out.push([r, c, ink / (PX - 2) ** 2 > 118]);
      }
      return out;
    };
    const left = Math.round(bytes * plan.cover);
    const tree = { name: 'tree2', x: n / 2, y: n / 2, h: n * plan.tall, rot: 0 }, mine = under(tree);
    mine.forEach(([r, c]) => { hidden[r][c] = 1; });
    wrong(mine).forEach(b => spoilt.add(b)); things.push({ ...tree, halo: true });
    // the alignment squares outside the tree stay whole
    squares.forEach(([r, c]) => { if (!hidden[r][c]) for (let i = -2; i <= 2; i += 1) for (let k = -2; k <= 2; k += 1) { fixed[r + i][c + k] = 1; hidden[r + i][c + k] = 0; } });
    const rand = mulberry32(hashString(text));
    for (const [name, h, pale] of THINGS) {
      const im = artImages[name];
      if (!im) continue;
      const w = h * im.width / im.height, rx = Math.max(w, h) / 2 + 0.4;
      const finds = [];
      for (let tries = 0; tries < 420; tries += 1) {
        const t = { name, h, x: rx + rand() * (n - rx * 2), y: rx + rand() * (n - rx * 2) };
        const apart = Math.min(...things.map(o => Math.hypot(o.x - t.x, (o.y - t.y) * (o.halo ? 0.62 : 1)) - (o.halo ? o.h * 0.3 : o.h * 0.55) - rx));
        if (apart < 0.9) continue;
        let clash = 0, bad = false;
        for (let r = Math.floor(t.y - rx); r < t.y + rx && !bad; r += 1) for (let c = Math.floor(t.x - rx); c < t.x + rx; c += 1) {
          if (r < 0 || c < 0 || r >= n || c >= n) continue;
          if (fixed[r][c]) { bad = true; break; }
          if (dark(r, c) === !!pale) clash += 1;
        }
        if (bad) continue;
        const score = Math.min(apart, 7) * 1.1 - clash / (rx * rx) * 1.6;
        finds.push({ ...t, score });
      }
      // of the likeliest places, the one that spoils least
      let best = null, cells = null, lost = null;
      finds.sort((a, b) => b.score - a.score).slice(0, 14).forEach(t => {
        t.rot = name.startsWith('gift') || name === 'snowman2' ? (rand() - 0.5) * 0.2 : (rand() - 0.5) * 0.7;
        const u = under(t), w = wrong(u);
        if (!lost || w.size < lost.size) { best = t; cells = u; lost = w; }
      });
      if (!best || spoilt.size + lost.size > left) continue;
      cells.forEach(([r, c]) => { hidden[r][c] = 1; });
      lost.forEach(b => spoilt.add(b)); things.push(best);
    }
  }

  // ---- drawing ----
  const shown = (r, c) => dark(r, c) && !inCorner(r, c) && !hidden[r][c];
  ctx.save();
  ctx.translate(ox, oy); ctx.scale(m, m);
  const cells = [], put = (r, c, colour) => cells.push([ox + (c + 0.5) * m, oy + (r + 0.5) * m, colour]);
  const drawn = Array.from({ length: n }, () => new Uint8Array(n));
  if (rich) tiny(ctx, n, shown, drawn, put);
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    if (drawn[r][c]) continue;
    if (inCorner(r, c)) { if (dark(r, c)) put(r, c, BERRY); continue; }
    if (!shown(r, c)) continue;
    const u = shown(r - 1, c), d = shown(r + 1, c), l = shown(r, c - 1), e = shown(r, c + 1), o = 0.46, lone = !u && !d && !l && !e;
    put(r, c, lone ? BERRY : PINE);
    ctx.fillStyle = `rgb(${lone ? BERRY : PINE})`;
    ctx.beginPath();
    if (lone) ctx.arc(c + 0.5, r + 0.5, 0.48, 0, Math.PI * 2);
    else ctx.roundRect(c - 0.05, r - 0.05, 1.1, 1.1, [u || l ? 0 : o, u || e ? 0 : o, d || e ? 0 : o, d || l ? 0 : o]);
    ctx.fill();
  }
  const eye = corner();
  [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([x, y]) => ctx.drawImage(eye, x, y, 7, 7));
  things.forEach(t => {
    paste(ctx, t);
    if (t.name === 'tree2') for (let k = 0; k < n * n; k += 1) if (hidden[Math.floor(k / n)][k % n] && Math.abs(k % n - n / 2) < t.h * 0.3 && Math.abs(Math.floor(k / n) - n / 2) < t.h * 0.5 && k % 2) put(Math.floor(k / n), k % n, PINE);
  });
  ctx.restore();
  return { m, cells };
}
// Shapes that already are in the code, drawn as small things. The middle of every square stays dark, which is
// where a scanner looks.
function tiny(g, n, shown, drawn, put) {
  // is a block of h × w squares dark, with nothing dark touching its sides?
  const alone = (r, c, h, w) => {
    for (let i = 0; i < h; i += 1) for (let k = 0; k < w; k += 1) if (!shown(r + i, c + k) || drawn[r + i][c + k]) return false;
    for (let i = 0; i < h; i += 1) if (shown(r + i, c - 1) || shown(r + i, c + w)) return false;
    for (let k = 0; k < w; k += 1) if (shown(r - 1, c + k) || shown(r + h, c + k)) return false;
    return true;
  };
  const take = (r, c, h, w, colour) => { for (let i = 0; i < h; i += 1) for (let k = 0; k < w; k += 1) { drawn[r + i][c + k] = 1; put(r + i, c + k, colour); } };
  const RED = '#b3212c', GREEN = '#17493a', GOLD = '#b0741b';
  let turn = 0;
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    if (!shown(r, c) || drawn[r][c]) continue;
    g.save(); g.translate(c, r); g.lineCap = 'round'; g.lineJoin = 'round';
    if (alone(r, c, 2, 2)) {                                   // a present
      take(r, c, 2, 2, BERRY);
      g.fillStyle = RED; g.beginPath(); g.roundRect(0.02, 0.1, 1.96, 1.88, 0.2); g.fill();
      g.fillStyle = GOLD; g.fillRect(0.86, 0.1, 0.28, 1.88); g.fillRect(0.02, 0.86, 1.96, 0.24);
      g.beginPath(); g.ellipse(0.7, -0.02, 0.32, 0.19, 0.5, 0, 7); g.ellipse(1.3, -0.02, 0.32, 0.19, -0.5, 0, 7); g.fill();
    } else if (alone(r, c, 3, 1) || alone(r, c, 4, 1)) {       // a candy cane: pale only between the squares
      const h = alone(r, c, 3, 1) ? 3 : 4;
      take(r, c, h, 1, BERRY);
      g.fillStyle = RED; g.beginPath(); g.roundRect(0.03, 0.02, 0.94, h - 0.04, 0.46); g.fill();
      g.strokeStyle = PAPER; g.lineWidth = 0.17; g.lineCap = 'butt';
      for (let i = 1; i < h; i += 1) { g.beginPath(); g.moveTo(0, i + 0.17); g.lineTo(1, i - 0.17); g.stroke(); }
    } else if (alone(r, c, 1, 2)) {                            // holly
      take(r, c, 1, 2, PINE);
      g.fillStyle = GREEN;
      for (const d of [-1, 1]) {
        g.save(); g.translate(1, 0.52); g.scale(d, 1); g.beginPath(); g.moveTo(0, 0);
        g.quadraticCurveTo(0.2, -0.5, 0.42, -0.4); g.quadraticCurveTo(0.6, -0.62, 0.78, -0.3); g.quadraticCurveTo(1.0, -0.3, 1.12, -0.06);
        g.quadraticCurveTo(0.95, 0.3, 0.76, 0.3); g.quadraticCurveTo(0.6, 0.6, 0.4, 0.4); g.quadraticCurveTo(0.2, 0.5, 0, 0); g.fill(); g.restore();
      }
      g.fillStyle = RED; g.beginPath(); g.arc(1, 0.56, 0.25, 0, 7); g.fill();
    } else if (alone(r, c, 1, 1)) {
      const kind = (turn += 1) % 3;
      take(r, c, 1, 1, kind === 2 ? PINE : BERRY);
      g.translate(0.5, 0.5);
      if (kind === 0) { g.fillStyle = RED; g.beginPath(); g.arc(0, 0, 0.47, 0, 7); g.fill(); }
      if (kind === 1) { g.fillStyle = g.strokeStyle = GOLD; g.lineWidth = 0.12; g.beginPath(); for (let i = 0; i < 10; i += 1) { const q = i % 2 ? 0.34 : 0.64, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); g.stroke(); }
      if (kind === 2) { g.strokeStyle = '#1f5f86'; g.lineWidth = 0.25; for (let i = 0; i < 3; i += 1) { const a = i * Math.PI / 3 + Math.PI / 6; g.beginPath(); g.moveTo(-Math.cos(a) * 0.55, -Math.sin(a) * 0.55); g.lineTo(Math.cos(a) * 0.55, Math.sin(a) * 0.55); g.stroke(); } }
    }
    g.restore();
  }
}
function paste(g, { name, x, y, h, rot = 0 }) {
  const im = artImages[name], w = h * im.width / im.height;
  g.save(); g.translate(x, y); g.rotate(rot); g.drawImage(im, -w / 2, -h / 2, w, h); g.restore();
}
