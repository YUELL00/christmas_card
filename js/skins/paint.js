// How each look makes the tree's words: polished metal, felt with stitches, gingerbread, ice, neon…
// Works from any text, so the words a person types get the same thickness as the pictures.
//
// paintRow(skin, row) → { canvas, x, y, w, h }: one line of the tree (box relative to the line's centre)
// paintBack(skin, rows) → the same, for what stands behind all lines (null: nothing)
// Sizes are units of a 900-wide page. The lighting runs in background workers (skins/relief.js).

import { light } from './relief.js';
import { skinSrc } from './skins.js';
import { loadImage } from '../gift/images.js';

// ---------------- workers ----------------
const workers = [];
const waiting = new Map();
let nextId = 0;
let turn = 0;
function makeWorkers() {
  if (workers.length || workers.failed) return;
  try {
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < n; i += 1) {
      const w = new Worker(new URL('./relief-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data }) => { const j = waiting.get(data.id); waiting.delete(data.id); if (j) j.done(new Uint8ClampedArray(data.out)); };
      w.onerror = () => {      // no module workers here: light everything on the page instead
        workers.failed = true;
        workers.length = 0;
        waiting.forEach(j => j.done(light(j.src, j.W, j.H, j.o)));
        waiting.clear();
      };
      workers.push(w);
    }
  } catch (_) { workers.failed = true; }
}
function lit(src, paint, W, H, o) {
  makeWorkers();
  const full = paint ? { ...o, paint } : o;
  if (workers.failed) return Promise.resolve(light(src, W, H, full));
  return new Promise(done => {
    const id = (nextId += 1);
    waiting.set(id, { done, src, W, H, o: full });
    workers[(turn += 1) % workers.length].postMessage({ id, src, paint, W, H, o });
  });
}

const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

// One lit shape. box [x, y, w, h] in units; draw(g) paints it flat. Resolves to a layer.
async function relief(box, K, draw, o) {
  const pad = Math.ceil((o.grow || 0) + (o.side || 0) + 3), x = box[0] - pad, y = box[1] - pad;
  const cv = makeCanvas((box[2] + pad * 2) * K, (box[3] + pad * 2) * K), W = cv.width, H = cv.height;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.setTransform(K, 0, 0, K, -x * K, -y * K);
  draw(g);
  const src = g.getImageData(0, 0, W, H).data;
  let paint = null;
  if (o.grow && !(o.mat && o.mat.color)) {      // the colours reach as far out as the shape grows
    const c2 = makeCanvas(W, H), q = c2.getContext('2d', { willReadFrequently: true });
    q.drawImage(cv, 0, 0);
    q.globalCompositeOperation = 'destination-over';
    for (const k of [0.5, 1.2]) for (let a = 0; a < 12; a += 1) q.drawImage(cv, Math.cos(a * 0.5236) * o.grow * K * k, Math.sin(a * 0.5236) * o.grow * K * k);
    paint = q.getImageData(0, 0, W, H).data;
  }
  const { shadow, ...opts } = o;
  const out = await lit(src, paint, W, H, { ...opts, K, x, y });
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.putImageData(new ImageData(out, W, H), 0, 0);
  return c => {
    [].concat(shadow || []).forEach(s => {
      c.save();
      c.shadowColor = s.c; c.shadowBlur = s.b * K * 2; c.shadowOffsetX = (s.x || 0) * K; c.shadowOffsetY = (s.y || 0) * K;
      c.drawImage(cv, x, y, W / K, H / K);
      c.restore();
    });
    c.drawImage(cv, x, y, W / K, H / K);
  };
}

// Draws the layers one over another. box: the part of the line that may be painted on.
async function compose(box, K, layers) {
  const list = await Promise.all(layers.flat().filter(Boolean));
  const [x, y, w, h] = box, canvas = makeCanvas(w * K, h * K), g = canvas.getContext('2d');
  g.setTransform(K, 0, 0, K, -x * K, -y * K);
  list.forEach(l => { g.save(); l(g); g.restore(); });
  return { canvas, x, y, w, h };
}

// ---------------- a line of glyphs ----------------
// how wide a line is, in ems
export function lineWidth(row) { const L = setLine({ ...row, fs: 1 }); return L ? L.adv : 1; }
const meter = makeCanvas(1, 1).getContext('2d');
// row: { glyphs: [{ ch, color, font, weight }], fs, ls }  → adds where every glyph stands; the line is centred on 0, 0
function setLine(row) {
  const { fs } = row, em = 100;
  const font = g => `${g.weight} ${em}px ${g.font}`;
  let at = 0;
  const gl = row.glyphs.map((g, i) => {
    meter.font = font(g);
    const m = meter.measureText(g.ch), next = row.glyphs[i + 1];
    const together = next && next.font === g.font ? meter.measureText(g.ch + next.ch).width - meter.measureText(next.ch).width : m.width;
    const out = { ...g, i, at, l: -m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, t: -m.actualBoundingBoxAscent, b: m.actualBoundingBoxDescent };
    at += together + row.ls * em;
    return out;
  });
  const k = fs / em, x0 = -at / 2, seen = gl.filter(g => g.ch.trim());
  if (!seen.length) return null;
  const top = Math.min(...seen.map(g => g.t)), bottom = Math.max(...seen.map(g => g.b)), base = -(top + bottom) / 2;
  seen.forEach(g => { g.X = (x0 + g.at) * k; g.Y = base * k; g.x = (x0 + g.at + g.l) * k; g.y = (base + g.t) * k; g.w = (g.r - g.l) * k; g.h = (g.b - g.t) * k; g.css = `${g.weight} ${fs}px ${g.font}`; });
  const x = Math.min(...seen.map(g => g.x)), r = Math.max(...seen.map(g => g.x + g.w)), y = Math.min(...seen.map(g => g.y)), b = Math.max(...seen.map(g => g.y + g.h));
  return { glyphs: seen, adv: at * k, box: [x, y, r - x, b - y], h: b - y, w: r - x };
}
const fillAll = (gl, color, dx = 0, dy = 0) => g => gl.forEach(q => { g.font = q.css; g.fillStyle = color || q.color; g.fillText(q.ch, q.X + dx, q.Y + dy); });
const strokeAll = (gl, color, w, dash) => g => { g.lineJoin = g.lineCap = 'round'; g.lineWidth = w; if (dash) g.setLineDash(dash); gl.forEach(q => { g.font = q.css; g.strokeStyle = color || q.color; g.strokeText(q.ch, q.X, q.Y); }); };

// ---- colours ----
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = a => `#${a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const blend = (a, b, t) => { const p = rgb(a), q = rgb(b); return toHex(p.map((v, i) => v + (q[i] - v) * t)); };
const lum = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
const metal = c => [blend(c, '#ffffff', 0.82), blend(c, '#ffffff', 0.45), blend(c, '#7a4a10', 0.12), blend(c, '#1c0c02', 0.62), blend(c, '#ffffff', 0.12), blend(c, '#ffffff', 0.7)];
const groups = gl => { const m = new Map(); gl.forEach(q => { if (!m.has(q.color)) m.set(q.color, []); m.get(q.color).push(q); }); return [...m]; };
const boundsOf = gl => { const x = Math.min(...gl.map(q => q.x)), y = Math.min(...gl.map(q => q.y)); return [x, y, Math.max(...gl.map(q => q.x + q.w)) - x, Math.max(...gl.map(q => q.y + q.h)) - y]; };

const picture = async (skin, name) => loadImage(skinSrc(skin.id, name));
const roundRect = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// ---------------- the fifteen ways ----------------
// (L, row, K, skin) → layers. row.i line number, row.n how many, row.trunk, row.gap space to the next line
const WAYS = {
  classic: L => [fillAll(L.glyphs)],

  vintage: L => { const d = Math.max(2, L.h * 0.035); return [fillAll(L.glyphs, '#e9bd62', d, d * 0.9), fillAll(L.glyphs)]; },

  bauhaus: (L, row) => {
    const K_ = '#17171a', C = '#f1e9d6', p = row.trunk ? 9 : Math.min(17, L.h * 0.2), own = L.glyphs[0].color, black = row.trunk || row.i % 7 === 0 || row.i % 7 === 5;
    const front = black ? (row.i % 7 === 5 && lum(own) > 0.4 ? own : C) : lum(own) > 0.6 ? K_ : C;
    return [g => { g.fillStyle = black ? K_ : own; g.fillRect(L.box[0] - p - 10, L.box[1] - p, L.w + (p + 10) * 2, L.h + p * 2); }, fillAll(L.glyphs, front)];
  },

  y2k: (L, row, K) => {
    if (row.trunk) {
      const [x, y, w, h] = L.box, b = [x - 26, y - 16, w + 52, h + 32];
      return [relief(b, K, g => { g.fillStyle = '#e0358f'; roundRect(g, ...b, 18); g.fill(); }, { R: 12, k: 1.2, mat: { env: 'chrome', refl: 0.25, gloss: 1, shin: 26, amb: 0.62 }, side: 8, sideColor: '#8a1766', sideColor2: '#4a0f40', shadow: { c: 'rgba(80,20,120,.5)', b: 8, y: 8 } }), fillAll(L.glyphs, '#ffffff')];
    }
    const h = L.h, big = h > 95, rw = Math.max(4.5, h * 0.045), rim = c => (lum(c) > 0.75 ? (rgb(c)[2] < 200 ? '#7a5a2a' : '#5b4a90') : blend(c, '#5a0a50', 0.62));
    return groups(L.glyphs).flatMap(([c, gl]) => { const b = boundsOf(gl), d = fillAll(gl); return [
      relief(b, K, d, { grow: rw, R: rw * 1.1, k: 1.1, mat: { color: rim(c), env: 'chrome', refl: 0.35, gloss: 1, shin: 30, amb: 0.62 }, side: Math.max(5, h * 0.07), sideColor: '#6a2a8a', sideColor2: '#35124f', shadow: { c: 'rgba(60,10,90,.45)', b: 9, y: 10 } }),
      relief(b, K, d, { R: big ? Math.min(24, h * 0.1) : Math.max(4, h * 0.09), k: 1.35, smooth: 0.22, mat: { env: 'chrome', pal: ['#ffffff', '#fff2ff', '#e6d2ff', '#b48fe0', '#ffe2f6', '#ffffff'], refl: big ? 0.2 : 0.08, metal: lum(c) > 0.95 ? 0.35 : 0, gloss: big ? 1 : 0.6, shin: 34, amb: 0.8 } })]; });
  },

  luxe: (L, row, K) => groups(L.glyphs).map(([c, gl]) => relief(boundsOf(gl), K, fillAll(gl), { R: Math.max(3, L.h * 0.055), k: 1.35, smooth: 0.12, mat: { env: 'chrome', pal: metal(c), metal: lum(c) > 0.85 ? 0.6 : 0.86, gloss: 0.9, shin: 40, amb: 0.7 }, side: Math.max(2, L.h * 0.03), sideColor: blend(c, '#3f260a', 0.55), sideColor2: '#3f260a', shadow: { c: 'rgba(0,0,0,.5)', b: 7, y: 6 } })),

  scandi: L => [fillAll(L.glyphs)],

  // Felt letters. Small lines get a shallower felt, thinner walls and a tighter shadow, so dense characters keep their
  // gaps; only the biggest lines are stitched, with a thread that grows with them.
  craft: (L, row, K) => {
    const h = L.h, big = h > 90 && !row.trunk, s = Math.min(1, h / 110), stitch = h > 120 && !row.trunk, tw = Math.max(1.6, h * 0.016), dash = Math.max(5, h * 0.05);
    return [groups(L.glyphs).map(([c, gl]) => relief(boundsOf(gl), K, fillAll(gl, row.trunk ? '#7a4a2e' : ''), { grow: big ? Math.min(4, h * 0.03) : 0.4, R: big ? 10 : Math.max(2.5, h * 0.07), k: 1.1, smooth: 0.2, bump: 'felt', bumpK: big ? 0.8 : 0.25 + 0.4 * s, mat: { env: 'soft', refl: 0.03, gloss: 0.05, shin: 6, amb: 0.6, tint: 'felt' }, side: Math.max(1.5, Math.min(8, h * 0.065)), sideColor: blend(row.trunk ? '#7a4a2e' : c, '#2a1808', 0.35), sideColor2: '#3a2412', shadow: [{ c: 'rgba(60,34,12,.45)', b: 1 + 2 * s, x: 1 + s, y: 1.5 + 2.5 * s }, { c: 'rgba(60,34,12,.22)', b: 3 + 8 * s, x: 1 + 3 * s, y: 3 + 8 * s }] })),
      stitch && (g => { g.shadowColor = 'rgba(50,28,10,.5)'; g.shadowBlur = 1.5 * K; g.shadowOffsetY = 1.2 * K; strokeAll(L.glyphs, '#fbf1dc', tw, [dash, dash * 0.9])(g); })];
  },

  ascii: (L, row, K) => {
    const glow = (g, c) => { g.shadowColor = c; g.shadowBlur = 12 * K; };
    const n = L.h > 70 ? 10 : 0, out = [];
    if (!n || row.trunk) out.push(g => { L.glyphs.forEach(q => { glow(g, q.color); fillAll([q])(g); }); });
    else out.push(g => {      // big letters are built out of small characters
      const ch = L.h / n, cw = ch * 0.66;
      g.font = `700 ${ch * 1.14}px "JetBrains Mono", monospace`; g.textAlign = 'center';
      L.glyphs.forEach((q, qi) => {
        const nx = Math.max(1, Math.round(q.w / cw)), ny = Math.max(1, Math.round(q.h / ch)), c = makeCanvas(nx * 6, ny * 6), m = c.getContext('2d', { willReadFrequently: true });
        m.scale(nx * 6 / q.w, ny * 6 / q.h); m.translate(-q.x, -q.y); m.font = q.css; m.fillText(q.ch, q.X, q.Y);
        const D = m.getImageData(0, 0, nx * 6, ny * 6).data;
        g.fillStyle = q.color; glow(g, q.color);
        for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
          let a = 0;
          for (let v = 0; v < 6; v += 1) for (let u = 0; u < 6; u += 1) a += D[((j * 6 + v) * nx * 6 + i * 6 + u) * 4 + 3];
          if (a / 9180 > 0.4) g.fillText('#%@&8'[(i * 7 + j * 3 + qi) % 5], q.x + (i + 0.5) * q.w / nx, q.y + (j + 0.86) * q.h / ny);
        }
      });
    });
    return out;
  },

  neon: (L, row, K) => {
    const big = L.h > 95, w = Math.max(2.6, Math.min(9, L.h * 0.045));
    return [g => { for (const b of [34, 14, 5]) L.glyphs.forEach(q => { g.shadowColor = q.color; g.shadowBlur = b * K; (big ? strokeAll([q], '', w) : fillAll([q]))(g); }); },
      g => { g.globalAlpha = big ? 0.95 : 0.86; (big ? strokeAll(L.glyphs, '#ffffff', w * 0.36) : fillAll(L.glyphs, '#ffffff'))(g); }];
  },

  // Gingerbread. Big lines: a cookie in the letters' shape, piped round with icing. Small lines: the piping would
  // fill a dense character's gaps, so there the letters themselves are iced, on a cookie just a little bigger.
  cozy: (L, row, K) => {
    const h = L.h, D = fillAll(L.glyphs), small = h < 70, s = Math.min(1, h / 110);
    const cookie = relief(L.box, K, D, { grow: small ? Math.max(1.6, h * 0.075) : Math.max(2.4, h * 0.055), R: Math.max(2.5, h * 0.08), k: 0.95, smooth: 0.3, bump: 'cookie', bumpK: small ? 0.4 : 0.8, mat: { env: 'soft', refl: 0.05, gloss: 0.12, shin: 9, amb: 0.56, gnd: '#7a4018', tint: 'cookie', edge: h * 0.09 }, side: Math.max(1.6, h * 0.05), sideColor: '#8a4f22', sideColor2: '#5e3212', shadow: [{ c: 'rgba(90,50,20,.42)', b: 1.5 + 2.5 * s, x: 1, y: 1.5 + 2.5 * s }, { c: 'rgba(90,50,20,.24)', b: 4 + 8 * s, x: 1 + 3 * s, y: 3 + 7 * s }] });
    const icing = small ? fillAll(L.glyphs, '#fffaf0') : strokeAll(L.glyphs, '#fffaf0', Math.max(1.4, h * 0.02));
    return [cookie, relief([L.box[0] - 6, L.box[1] - 6, L.w + 12, h + 12], K, icing, { R: small ? Math.max(1.2, h * 0.04) : 3, k: 1.2, mat: { env: 'soft', refl: 0.08, gloss: 0.7, shin: 26, amb: 0.8, gnd: '#d9c0a0' }, shadow: { c: 'rgba(80,40,10,.4)', b: small ? 1 : 2, y: small ? 1 : 2 } })];
  },

  winter: (L, row, K) => {
    const h = L.h, up = Math.max(1.2, h * 0.045), small = h < 90;      // a cap of snow on top, a little higher than the letters
    return [relief([L.box[0], L.box[1] - up, L.w, h], K, fillAll(L.glyphs, '#ffffff', 0, -up), { grow: Math.max(0.9, h * 0.022), R: Math.max(1.5, h * 0.05), k: 1, mat: { env: 'soft', refl: 0.05, gloss: 0.3, amb: 0.82, gnd: '#a9c3e2' }, side: Math.max(1.8, h * 0.075), sideColor: '#2f5f9c', sideColor2: '#173665', shadow: { c: 'rgba(14,44,80,.45)', b: Math.max(3, Math.min(9, h * 0.08)), y: Math.max(2, Math.min(8, h * 0.07)) } }),
      ...groups(L.glyphs).map(([c, gl]) => relief(boundsOf(gl), K, fillAll(gl), { R: Math.max(1.6, Math.min(20, h * 0.085)), k: 1.35, smooth: 0.2, mat: { env: 'chrome', pal: ['#ffffff', blend(c, '#ffffff', 0.8), blend(c, '#ffffff', 0.2), blend(c, '#10203a', 0.5), blend(c, '#ffffff', 0.4), '#ffffff'], refl: small ? 0.08 : 0.3, metal: small ? 0 : 0.18, gloss: 1, shin: 32, amb: 0.74 } }))];
  },

  gothic: (L, row, K) => {
    const PANE = ['#1d7a58', '#a51c34', '#1f5a9c', '#b87a1c', '#5c2d8a', '#b03a2a'], out = [];
    if (row.trunk) return [relief(L.box, K, fillAll(L.glyphs, '#e9c477'), { R: Math.max(3, L.h * 0.055), k: 1.35, smooth: 0.12, mat: { env: 'chrome', pal: metal('#e2ad56'), metal: 0.86, gloss: 0.9, shin: 40, amb: 0.7 }, side: 2, sideColor: '#8a5a1c', shadow: { c: 'rgba(0,0,0,.6)', b: 7, y: 6 } })];
    const x0 = -L.w / 2 - 34, w = L.w + 68, q = Math.min(row.gap / 2 - 2, 20), y0 = L.box[1] - q, h = L.h + q * 2, n = 4;
    out.push(relief([x0, y0, w, h], K, g => { for (let k = 0; k < n; k += 1) { g.fillStyle = PANE[(row.i * 2 + k * 3 + (row.i >> 1)) % 6]; g.fillRect(x0 + w * k / n, y0, w / n + 1, h); } }, { R: 4, k: 0.9, bump: 'glass', mat: { env: 'soft', refl: 0.05, gloss: 0.35, shin: 30, amb: 0.96, tint: 'glass' }, shadow: { c: 'rgba(0,0,0,.55)', b: 8, y: 4 } }));
    out.push(relief([x0 - 5, y0 - 5, w + 10, h + 10], K, g => { g.strokeStyle = '#5a5660'; g.lineWidth = 9; g.lineJoin = 'round'; g.strokeRect(x0, y0, w, h); for (let k = 1; k < n; k += 1) { g.beginPath(); g.moveTo(x0 + w * k / n, y0); g.lineTo(x0 + w * k / n, y0 + h); g.stroke(); } }, { R: 4.5, k: 1.4, mat: { env: 'soft', refl: 0.1, gloss: 0.7, shin: 24, amb: 0.42, gnd: '#1a1018' } }));
    out.push(g => { g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 6 * K; strokeAll(L.glyphs, '#1a0d12', Math.max(3.4, L.h * 0.05))(g); });
    out.push(relief(L.box, K, fillAll(L.glyphs), { R: Math.max(2.5, L.h * 0.04), k: 0.9, mat: { env: 'soft', refl: 0.1, gloss: 0.5, amb: 0.88, gnd: '#c99a5a' } }));
    return out;
  },

  bit8: (L, row, K) => [g => {      // set at the fonts' own size, then every dot enlarged; a dark rim, a lit top, a darker foot
    g.imageSmoothingEnabled = false;
    L.glyphs.forEach(q => {
      const first = q.font.split(',')[0], native = /Press/.test(first) ? 8 : /Fusion/.test(first) ? 12 : 14, p = row.fs / native;
      const W = Math.ceil(q.w / p) + 4, H = Math.ceil(q.h / p) + 4, c = makeCanvas(W, H), m = c.getContext('2d', { willReadFrequently: true });
      m.font = `${q.weight} ${native}px ${q.font}`;
      m.fillText(q.ch, Math.round((q.X - q.x) / p) + 2, Math.round((q.Y - q.y) / p) + 2);
      const I = m.getImageData(0, 0, W, H), S = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i += 1) S[i] = I.data[i * 4 + 3] > 110 ? 1 : 0;
      const a = rgb(q.color), hi = rgb(blend(q.color, '#fff4dc', 0.6)), lo = rgb(blend(q.color, '#3a1030', 0.36)), K_ = [11, 19, 38];
      for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
        const i = y * W + x, j = i * 4;
        let col = null;
        if (S[i]) col = y < 2 || !S[i - W] ? hi : y - 2 > (H - 4) * 0.62 || (y - 2 > (H - 4) * 0.5 && (x + y) % 2) ? lo : a;
        else {
          let near = false;
          for (let v = -1; v <= 1 && !near; v += 1) for (let u = -1; u <= 1; u += 1) { const X = x + u, Y = y + v; if (X >= 0 && Y >= 0 && X < W && Y < H && S[Y * W + X]) { near = true; break; } }
          if (near || (x > 1 && y > 1 && S[(y - 2) * W + x - 1])) col = K_;
        }
        I.data[j + 3] = col ? 255 : 0;
        if (col) { I.data[j] = col[0]; I.data[j + 1] = col[1]; I.data[j + 2] = col[2]; }
      }
      m.putImageData(I, 0, 0);
      g.drawImage(c, q.x - 2 * p, q.y - 2 * p, W * p, H * p);
    });
  }],

  kawaii: (L, row, K) => {
    const h = L.h, fat = h * 0.03, rim = Math.max(6, h * 0.075), D = fillAll(L.glyphs, row.trunk ? '#c98a5c' : '');
    return [relief(L.box, K, D, { grow: rim + fat, R: rim, k: 0.8, mat: { color: '#ffffff', env: 'soft', refl: 0.05, gloss: 0.4, amb: 0.86, gnd: '#f3b9d2' }, side: Math.max(4, h * 0.055), sideColor: '#ffb9d3', sideColor2: '#f08fb8', shadow: { c: 'rgba(170,70,120,.32)', b: 9, y: 8 } }),
      relief(L.box, K, D, { grow: fat, R: Math.max(3, h * 0.05), k: 0.7, mat: { env: 'soft', refl: 0.04, gloss: 0.35, shin: 22, amb: 0.86, gnd: '#e08ab0' } })];
  },

  malay: (L, row, K) => {
    const h = L.h, rim = Math.max(3, h * 0.035), D = fillAll(L.glyphs, row.trunk ? '#7a4526' : '');
    return [relief(L.box, K, D, { grow: rim, R: rim * 1.2, k: 1, mat: { color: '#fdf4dd', env: 'soft', refl: 0.1, gloss: 0.7, shin: 26, amb: 0.72, gnd: '#4a2412' }, side: rim, sideColor: '#d9b878', sideColor2: '#a07f45', shadow: { c: 'rgba(90,55,20,.45)', b: 9, y: 9 } }),
      relief(L.box, K, D, { R: Math.max(3.5, h * 0.06), k: 1, smooth: 0.24, mat: { env: 'soft', refl: 0.08, gloss: 0.45, shin: 30, amb: 0.62, gnd: '#4a2412' } })];
  }
};
const ROOM = { neon: 60, gothic: 60, bauhaus: 40, y2k: 50 };

export async function paintRow(skin, row, K) {
  const L = setLine(row);
  if (!L) return null;
  const side = ROOM[skin.id] || 34, up = 34, down = Math.max(40, row.half ? row.half - (L.box[1] + L.h) + row.gap + 26 : 0);
  return compose([L.box[0] - side, L.box[1] - up, L.w + side * 2, L.h + up + down], K, WAYS[skin.id](L, row, K, skin));
}

// ---------------- behind the lines ----------------
// rows: [{ top, bottom, w0, w1 }] half-widths at the top and bottom of every line, 0 = the tree's middle
export const BACKED = ['classic', 'craft', 'luxe', 'scandi', 'ascii', 'y2k', 'neon'];
export async function paintBack(skin, rows, K) {
  if (!rows.length) return null;
  const last = rows[rows.length - 1], top = rows[0].top, bottom = last.bottom;
  const wide = Math.max(...rows.map(r => r.w1)), frame = (m = 110) => [-wide - m, top - 40, (wide + m) * 2, bottom - top + 90];
  const under = i => (i < rows.length - 1 ? (rows[i].bottom + rows[i + 1].top) / 2 : rows[i].bottom + 14);      // the middle of the space below a line
  const ends = async (r0, step, gap) => {      // two small things in turn at the ends of the lines
    const im = await Promise.all([picture(skin, 'deco0'), picture(skin, 'deco1')]);
    return g => rows.forEach((q, i) => {
      if (!i || !im[0] || !im[1]) return;
      const r = r0 + step * i, w = q.w1 + gap, y = q.bottom - r * 0.86;
      g.drawImage(im[i % 2], -w - r, y, r, r); g.drawImage(im[1 - i % 2], w, y, r, r);
    });
  };
  if (skin.id === 'classic') return compose(frame(), K, [ends(40, 5.5, 8)]);
  if (skin.id === 'craft') return compose(frame(), K, [ends(28, 3, 16)]);
  if (skin.id === 'luxe') return compose(frame(), K, [picture(skin, 'deco0').then(im => g => {      // strings of pearls
    if (im) rows.slice(0, -1).forEach((q, i) => {
      const w = q.w1 + 24, y = under(i), n = Math.max(7, Math.round(w / 13));
      for (let k = 0; k < n; k += 1) { const u = k / (n - 1) * 2 - 1; g.drawImage(im, u * w - 6.5, y - 12 + 12 * (1 - u * u), 13, 13); }
    });
  })]);
  if (skin.id === 'scandi') return compose(frame(), K, [g => rows.forEach((q, i) => {      // leafy garlands
    const w = q.w1 + 26, y = under(i) - 8, n = Math.max(5, Math.round(w / 34) * 2 + 1), C = ['#c6432f', '#e3a43a', '#efbfa8'];
    g.strokeStyle = '#2f6a5c'; g.lineWidth = 3.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + 24, w, y); g.stroke();
    const leaf = (x, yy, a, c) => { g.save(); g.translate(x, yy); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(0, 8, 3.8, 8.5, 0, 0, 7); g.fill(); g.restore(); };
    for (let k = 0; k < n; k += 1) {
      const u = k / (n - 1) * 2 - 1, x = u * w, yy = y + 12 * (1 - u * u);
      if (k % 2) { g.fillStyle = C[(k + i) % 3]; g.beginPath(); g.arc(x, yy + 6, 6, 0, 7); g.fill(); } else { leaf(x, yy, 0.6, '#86a58c'); leaf(x, yy, -0.6, '#2f6a5c'); }
    }
  })]);
  if (skin.id === 'ascii') return compose(frame(90), K, [g => {      // the tree's outline
    g.font = '700 44px "JetBrains Mono", monospace'; g.textAlign = 'center'; g.fillStyle = '#2f9a5c'; g.shadowColor = '#2f9a5c'; g.shadowBlur = 8 * K;
    rows.forEach(q => { const h = q.bottom - q.top, m = h > 100 ? 2 : 1; for (let k = 0; k < m; k += 1) { const v = (k + 0.5) / m, w = q.w0 + (q.w1 - q.w0) * v + 32, y = q.top + h * v + 15; g.fillText('/', -w, y); g.fillText('\\', w, y); } });
  }]);
  if (skin.id === 'y2k') {      // a tree of dark green vinyl
    const tiers = [], n = rows.length, cut = n > 5 ? [0, Math.round(n * 0.3), Math.round(n * 0.58), Math.round(n * 0.8), n] : n > 2 ? [0, Math.ceil(n / 2), n] : [0, n];
    for (let i = 0; i < cut.length - 1; i += 1) { const a = rows[cut[i]], b = rows[cut[i + 1] - 1]; tiers.push([i ? a.top - 20 : top - 46, b.bottom + 20, i ? a.w0 : 6, b.w1 + 52]); }
    const w = Math.max(...tiers.map(q => q[3])) + 10, box = [-w, top - 60, w * 2, bottom - top + 110];
    return compose([box[0] - 50, box[1] - 40, box[2] + 100, box[3] + 100], K, [relief(box, K, g => tiers.forEach(([t, b, w0, w1]) => {
      const h = b - t;
      g.fillStyle = '#2f7a68';
      g.fill(new Path2D(`M${-w0} ${t}Q0 ${t - 14} ${w0} ${t}C${w0 + 20} ${t + h * 0.5} ${w1 - 34} ${b - 46} ${w1} ${b - 20}Q${w1 + 6} ${b + 6} ${w1 - 34} ${b + 4}Q0 ${b + 24} ${-w1 + 34} ${b + 4}Q${-w1 - 6} ${b + 6} ${-w1} ${b - 20}C${-w1 + 34} ${b - 46} ${-w0 - 20} ${t + h * 0.5} ${-w0} ${t}Z`));
    }), { R: 30, k: 1.15, smooth: 0.25, mat: { color: '#2c6f62', env: 'chrome', refl: 0.16, gloss: 0.7, shin: 18, amb: 0.5 }, side: 16, sideColor: '#173f45', sideColor2: '#0f2536', shadow: [{ c: 'rgba(255,235,255,.9)', b: 20 }, { c: 'rgba(70,20,110,.5)', b: 16, y: 16 }] })]);
  }
  if (skin.id === 'neon') {      // the tree's outline in violet tube
    const w = Math.max(...rows.map(r => r.w1)) + 56, t = top - 26, b = bottom + 18, box = [-w - 70, t - 60, w * 2 + 140, b - t + 130];
    const d = new Path2D(`M0 ${t}L${w} ${b}H${w - 130}M0 ${t}L${-w} ${b}H${-w + 130}`);
    return compose(box, K, [g => { g.lineCap = g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#8a4bff'; for (const q of [34, 14, 5]) { g.shadowColor = '#8a4bff'; g.shadowBlur = q * K; g.stroke(d); } }, g => { g.lineCap = g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke(d); }]);
  }
  return null;
}
