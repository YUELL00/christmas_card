// Wrapping paper: procedural, seamless pattern tiles in any colours, plus the crumpled-paper
// texture laid over every gift. Tiles are drawn once per (pattern, colours) and cached.

import { localizeNames, t } from '../i18n/index.js';
import { SKINS, skinSrc } from '../skins/skins.js';
import { getImage } from './images.js';

export const PAPERS = [
  // scale: one tile (two motifs) as a share of the box's short side. Append only: links store the index.
  { id: 'dots', name: '波点', scale: 0.3, palettes: [['#c8323a', '#fbf1e2'], ['#2f6b4f', '#f4e7cc'], ['#f4c3cd', '#ffffff'], ['#27396b', '#ecd9a8']] },
  { id: 'gingham', name: '格子', scale: 0.2, palettes: [['#fbf6ec', '#d9413f'], ['#fbf6ec', '#4f9a5a'], ['#fbf6ec', '#e98aa0'], ['#fbf6ec', '#3d5d9e']] },
  { id: 'stripes', name: '条纹', scale: 0.26, palettes: [['#fbf3e6', '#e0333a'], ['#fbf3e6', '#2f7a55'], ['#fff3f5', '#ee98ad'], ['#f5ecda', '#c99a3a']] },
  { id: 'candy', name: '糖果', scale: 0.28, palettes: [['#fdf9f1', '#d03238'], ['#fdf9f1', '#3d8b5b'], ['#fdf9f1', '#ef8fa6'], ['#fdf9f1', '#5a79c4']] },
  { id: 'stars', name: '星星', scale: 0.5, palettes: [['#1f7a3e', '#f2c23c'], ['#1d2d5c', '#f2d27a'], ['#b5262d', '#f6d48a'], ['#f6eedf', '#d9a12f']] },
  { id: 'snow', name: '雪花', scale: 0.36, palettes: [['#2a4878', '#ffffff'], ['#b5262d', '#fff7ee'], ['#2f6b4f', '#f6fbf7'], ['#e6edf4', '#7f9fc3']] },
  { id: 'plaid', name: '格纹', scale: 0.4, palettes: [['#b5262d', '#1d4a34'], ['#1d4a34', '#b5262d'], ['#26376a', '#c9a046'], ['#eadcc3', '#b5262d']] },
  { id: 'kraft', name: '牛皮纸', scale: 0.6, palettes: [['#c79a69', '#8a6440'], ['#dcc6a2', '#a07c55'], ['#8f5d3e', '#5d3a24'], ['#ebe2d1', '#b39b77']] },
  { id: 'cherry', name: '樱桃', scale: 0.62, palettes: [['#fbf3e1', '#de2f2b'], ['#f7dfe2', '#c8233a'], ['#e6efe0', '#d92f2c'], ['#1f3a2e', '#e2443f']] }
];
localizeNames('papers', PAPERS);
// Every look (js/skins) has a paper of its own in three versions: a colour, with a see-through picture
// (assets/skins/<id>/paper0-2) as its pattern. [colour, pattern's main colour, size of a tile]
const SKIN_PAPERS = {
  classic: [['#a8202b', '#174634'], ['#174634', '#e3c877'], ['#f6eed8', '#c9953f'], 0.62],
  vintage: [['#c69c67', '#c4492f'], ['#2f6f6c', '#d8a03c'], ['#f6e9cb', '#c4492f'], 0.62],
  bauhaus: [['#f1e9d6', '#d9342b'], ['#1d4ea2', '#f3b71b'], ['#f1e9d6', '#17171a'], 0.8],
  y2k: [['#f77cc4', '#ffffff'], ['#c9b2f2', '#8f74dc'], ['#fbf7ff', '#cfe0ff'], 0.6],
  luxe: [['#141416', '#c9a05a'], ['#0c4a39', '#d9b46a'], ['#e9d3a2', '#ffffff'], 0.5],
  scandi: [['#f8f1e3', '#c6432f'], ['#c6432f', '#fffaf0'], ['#1d3b4c', '#fffaf0'], 0.66],
  craft: [['#c49a62', '#f7ecd4'], ['#b8402f', '#fbf1dc'], ['#e6d3a8', '#2c6340'], 0.6],
  ascii: [['#07120c', '#6dff9d'], ['#071018', '#74e4ff'], ['#130f06', '#ffc857'], 0.6],
  neon: [['#120b26', '#22e6ff'], ['#120b26', '#8a4bff'], ['#120b26', '#ff2fa8'], 0.55],
  cozy: [['#f7ecd8', '#c23c34'], ['#4d6b4c', '#f1e2c4'], ['#c99a68', '#fff6e4'], 0.5],
  winter: [['#24598f', '#eef6ff'], ['#b92f35', '#f6e3d6'], ['#f6f8fb', '#8fb4d6'], 0.62],
  gothic: [['#1c151d', '#6d5a78'], ['#5a0f1e', '#b08d4e'], ['#d6c096', '#5a3a20'], 0.62],
  bit8: [['#d8433f', '#f6c655'], ['#3f9a5c', '#fff4dc'], ['#fff4dc', '#d8433f'], 0.6],
  kawaii: [['#ffb3cf', '#ffffff'], ['#ffe59a', '#fff3c9'], ['#bfe3ff', '#ffffff'], 0.56],
  malay: [['#123a6b', '#d5442f'], ['#e9e3d3', '#2a2724'], ['#8e1f2e', '#f08a5d'], 0.72]
};
SKINS.forEach(s => { const p = SKIN_PAPERS[s.id]; PAPERS.push({ id: `s-${s.id}`, skin: s.id, name: t(`skin.${s.id}`), scale: p[3], palettes: p.slice(0, 3) }); });

export const paperById = id => PAPERS.find(p => p.id === id) || PAPERS[0];

// [background, pattern colour] for a gift's paper choice.
export function paperColors(paper) {
  const def = paperById(paper.p);
  return def.palettes[paper.c] || def.palettes[0];
}

// ---- colour helpers ----
export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex, amount) {   // amount < 0 darkens, > 0 lightens
  const [r, g, b] = hexToRgb(hex);
  const t = amount < 0 ? 0 : 255, k = Math.abs(amount);
  const f = v => Math.round(v + (t - v) * k).toString(16).padStart(2, '0');
  return `#${f(r)}${f(g)}${f(b)}`;
}
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
export const rgba = (hex, a) => { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; };

// ---- seamless tiles (T×T px), painted: soft wobbly edges, washes that pool darker at the rim ----
const T = 256;
const tileCache = new Map();
const TAU = Math.PI * 2;

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
// draws fn at (x, y) and at its wrapped copies, so shapes crossing an edge stay seamless
function wrapped(fn, x, y, r) {
  for (const dx of [-T, 0, T]) for (const dy of [-T, 0, T]) {
    if (x + dx + r < 0 || x + dx - r > T || y + dy + r < 0 || y + dy - r > T) continue;
    fn(x + dx, y + dy);
  }
}
// a hand-painted blob: a circle whose rim wavers a little
function blob(x, y, r, rnd, wob = 0.05) {
  const p = new Path2D(), n = 36, a = rnd() * TAU, b = rnd() * TAU;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n * TAU, rr = r * (1 + wob * Math.sin(t * 3 + a) + wob * 0.6 * Math.sin(t * 5 + b));
    const px = x + Math.cos(t) * rr, py = y + Math.sin(t) * rr;
    if (i) p.lineTo(px, py); else p.moveTo(px, py);
  }
  p.closePath();
  return p;
}
// a band between two wavering edges; dir 'v' (along y) or 'h'. Waves repeat with the tile.
function band(a, b, dir, seed, amp = 1.6) {
  const p = new Path2D(), n = 32;
  const w = (t, k) => amp * (Math.sin(t * TAU * 2 + seed + k) * 0.6 + Math.sin(t * TAU * 5 + seed * 2 + k) * 0.4);
  const pt = (along, across) => (dir === 'v' ? [across, along] : [along, across]);
  for (let i = 0; i <= n; i += 1) { const t = i / n; p.lineTo(...pt(t * T, a + w(t, 0))); }
  for (let i = n; i >= 0; i -= 1) { const t = i / n; p.lineTo(...pt(t * T, b + w(t, 3))); }
  p.closePath();
  return p;
}
// watercolour wash: two thin layers (the second a hair off), a darker rim where pigment pools
function wash(ctx, path, color, strength = 1) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = Math.min(1, 0.55 * strength); ctx.fill(path);
  ctx.translate(0.7, 0.5);
  ctx.globalAlpha = Math.min(1, 0.4 * strength); ctx.fill(path);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = shade(color, -0.25);
  ctx.globalAlpha = Math.min(1, 0.4 * strength);
  ctx.lineWidth = 1.3;
  ctx.stroke(path);
  ctx.restore();
}
function starPath(x, y, r, rot = 0, inner = 0.46) {
  const p = new Path2D();
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + rot + i * Math.PI / 5, rr = i % 2 ? r * inner : r;
    // rounded points: a short curve at every tip
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i) p.lineTo(px, py); else p.moveTo(px, py);
  }
  p.closePath();
  return p;
}
function snowflake(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = i * Math.PI / 3 + 0.26;
    const ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
    ctx.moveTo(x, y); ctx.lineTo(ex, ey);
    for (const k of [0.5, 0.75]) {
      const bx = x + Math.cos(a) * r * k, by = y + Math.sin(a) * r * k, len = r * (k === 0.5 ? 0.3 : 0.2);
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a + 0.8) * len, by + Math.sin(a + 0.8) * len);
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.8) * len, by + Math.sin(a - 0.8) * len);
    }
  }
  ctx.stroke();
}
// gold leaf: a warm gradient, a little shine, and specks where the foil did not take
function foil(ctx, path, fg, x, y, r, rnd) {
  const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, shade(fg, 0.45)); g.addColorStop(0.45, fg); g.addColorStop(0.7, shade(fg, -0.18)); g.addColorStop(1, shade(fg, 0.15));
  ctx.save();
  ctx.fillStyle = g; ctx.fill(path);
  ctx.clip(path);
  for (let i = 0; i < 40; i += 1) {
    ctx.globalAlpha = 0.25 + rnd() * 0.3;
    ctx.fillStyle = rnd() > 0.5 ? shade(fg, 0.55) : shade(fg, -0.35);
    ctx.fillRect(x - r + rnd() * r * 2, y - r + rnd() * r * 2, 1.4, 1.4);
  }
  ctx.restore();
  ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = shade(fg, -0.35); ctx.lineWidth = 1; ctx.stroke(path); ctx.restore();
}

function drawTile(ctx, id, bg, fg) {
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, T, T);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const rnd = seeded(id.length * 977 + 13);
  switch (id) {
    case 'dots': {
      for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) wrapped((px, py) => wash(ctx, blob(px, py, T * 0.075, rnd), fg, 1.35), x * T, y * T, T * 0.09);
      break;
    }
    case 'gingham': {
      wash(ctx, band(T * 0.0, T * 0.5, 'v', 1), fg, 0.62);
      wash(ctx, band(T * 0.0, T * 0.5, 'h', 2), fg, 0.62);
      break;
    }
    case 'stripes': {     // a strong stripe and a pale one, painted, on cream
      wash(ctx, band(T * 0.02, T * 0.24, 'v', 1), fg, 1.35);
      wash(ctx, band(T * 0.5, T * 0.72, 'v', 4), shade(fg, 0.38), 1.0);
      break;
    }
    case 'candy': {
      ctx.save();
      for (let k = -2; k <= 2; k += 1) {
        const o = k * T / 2;
        const p = new Path2D(), w = T * 0.16, n = 24;
        for (let i = 0; i <= n; i += 1) { const t = i / n; p.lineTo(o + t * T + Math.sin(t * TAU * 3 + k) * 1.4, T - t * T); }
        for (let i = n; i >= 0; i -= 1) { const t = i / n; p.lineTo(o + w + t * T + Math.sin(t * TAU * 4 + k) * 1.4, T - t * T); }
        p.closePath();
        wash(ctx, p, fg, 1.25);
      }
      ctx.restore();
      break;
    }
    case 'stars': {
      for (const [x, y, r, rot] of [[0.25, 0.22, 0.1, 0.2], [0.75, 0.72, 0.1, -0.15]]) {
        wrapped((px, py) => foil(ctx, starPath(px, py, r * T, rot), fg, px, py, r * T, rnd), x * T, y * T, r * T);
      }
      break;
    }
    case 'snow': {
      ctx.strokeStyle = fg;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = T * 0.012;
      for (const [x, y, r] of [[0.25, 0.26, 0.1], [0.74, 0.72, 0.085]]) wrapped((px, py) => snowflake(ctx, px, py, r * T), x * T, y * T, r * T);
      ctx.fillStyle = fg;
      for (const [x, y] of [[0.72, 0.22], [0.2, 0.74], [0.5, 0.5], [0.9, 0.45], [0.45, 0.9]]) { ctx.beginPath(); ctx.arc(x * T, y * T, T * 0.012, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      break;
    }
    case 'plaid': {
      const b = (a0, a1, k, col, s0) => { wash(ctx, band(a0 * T, a1 * T, 'v', s0), col, k); wash(ctx, band(a0 * T, a1 * T, 'h', s0 + 1), col, k); };
      b(0.06, 0.4, 0.7, fg, 1);
      b(0.16, 0.3, 0.35, '#000000', 3);
      b(0.58, 0.61, 0.8, '#f6e7b8', 5);
      b(0.8, 0.9, 0.3, '#000000', 7);
      break;
    }
    case 'kraft': {
      ctx.strokeStyle = fg;
      for (let i = 0; i < 120; i += 1) {
        const x = rnd() * T, y = rnd() * T, len = 8 + rnd() * 30, a = rnd() * Math.PI;
        ctx.globalAlpha = 0.05 + rnd() * 0.1;
        ctx.lineWidth = 0.6 + rnd() * 1.1;
        wrapped((px, py) => { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len); ctx.stroke(); }, x, y, len);
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'cherry': {     // pairs of glossy cherries on long green stems
      const stem = '#3f8a3a';
      const pair = (x, y, rot) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
        const r = T * 0.07, ax = T * 0.02, ay = -T * 0.2;
        const cl = [-T * 0.07, 0], cr = [T * 0.075, T * 0.03];
        ctx.strokeStyle = stem; ctx.lineWidth = T * 0.014;
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.moveTo(cl[0], cl[1] - r * 0.8); ctx.quadraticCurveTo(cl[0] + T * 0.01, ay * 0.6, ax, ay); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cr[0], cr[1] - r * 0.8); ctx.quadraticCurveTo(cr[0] - T * 0.02, ay * 0.5, ax, ay); ctx.stroke();
        ctx.globalAlpha = 1;
        for (const [cx, cy] of [cl, cr]) {
          wash(ctx, blob(cx, cy, r, rnd, 0.04), fg, 1.6);
          ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#000'; ctx.fill(blob(cx + r * 0.25, cy + r * 0.3, r * 0.62, rnd, 0.03)); ctx.restore();
          ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = r * 0.16;
          ctx.beginPath(); ctx.arc(cx - r * 0.1, cy - r * 0.1, r * 0.55, -2.6, -1.6); ctx.stroke();
        }
        ctx.restore();
      };
      wrapped((px, py) => pair(px, py, -0.25), T * 0.3, T * 0.36, T * 0.3);
      wrapped((px, py) => pair(px, py, 0.35), T * 0.78, T * 0.86, T * 0.3);
      break;
    }
    default: break;
  }
}

export function paperTile(id, bg, fg) {
  const key = `${id}|${bg}|${fg}`;
  let tile = tileCache.get(key);
  if (!tile) {
    tile = document.createElement('canvas');
    tile.width = tile.height = T;
    drawTile(tile.getContext('2d'), id, bg, fg);
    tileCache.set(key, tile);
  }
  return tile;
}

// A fill style for this paper, scaled so one tile is `size` px wide, anchored at (ox, oy).
export function paperPattern(ctx, paper, size, ox = 0, oy = 0) {
  const [bg, fg] = paperColors(paper), { skin } = paperById(paper.p);
  // a look's pattern is a picture: until it is here (gift/images.js then tells everyone to draw again), plain paper
  const picture = skin && getImage(skinSrc(skin, `paper${paper.c}`));
  if (skin && !picture) return bg;
  const tile = picture || paperTile(paper.p, bg, fg);
  const pattern = ctx.createPattern(tile, 'repeat');
  const k = size / tile.width;
  pattern.setTransform(new DOMMatrix([k, 0, 0, k, ox, oy]));
  return pattern;
}

// ---- watercolour paper: blotches where the wash dried unevenly, fine fibres, grain ----
let crumple = null;
export function crumpleTexture() {
  if (crumple) return crumple;
  const S = 256;
  crumple = document.createElement('canvas');
  crumple.width = crumple.height = S;
  const ctx = crumple.getContext('2d');
  const img = ctx.createImageData(S, S), d = img.data;
  const rnd = seeded(42);
  // periodic value noise at a few sizes
  const layers = [[4, 30], [8, 18], [32, 9], [128, 7]].map(([n, amp]) => ({ n, amp, v: Array.from({ length: n * n }, () => rnd() * 2 - 1) }));
  const smooth = t => t * t * (3 - 2 * t);
  for (let y = 0; y < S; y += 1) for (let x = 0; x < S; x += 1) {
    let v = 128;
    for (const L of layers) {
      const fx = x / S * L.n, fy = y / S * L.n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = smooth(fx - x0), ty = smooth(fy - y0);
      const at = (i, j) => L.v[((j % L.n) + L.n) % L.n * L.n + ((i % L.n) + L.n) % L.n];
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx, b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      v += (a + (b - a) * ty) * L.amp;
    }
    v += (rnd() - 0.5) * 10;
    const k = (y * S + x) * 4;
    d[k] = d[k + 1] = d[k + 2] = Math.max(0, Math.min(255, v)); d[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // fibres
  ctx.lineCap = 'round';
  for (let i = 0; i < 90; i += 1) {
    const x = rnd() * S, y = rnd() * S, len = 4 + rnd() * 14, a = rnd() * Math.PI;
    ctx.strokeStyle = rnd() > 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.12)';
    ctx.lineWidth = 0.6;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { ctx.beginPath(); ctx.moveTo(x + dx, y + dy); ctx.lineTo(x + dx + Math.cos(a) * len, y + dy + Math.sin(a) * len); ctx.stroke(); }
  }
  return crumple;
}
