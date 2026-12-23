// The particle morph: every glyph of the tree (or the kraft paper still covering it) breaks
// into coloured dots; the wind lifts them, and each dot lands on one dark square of the
// share QR, turning the green or red of that square as it settles. drawMorph(M, p) renders progress p (0 = tree,
// 1 = QR); share/swipe.js drives p from the finger. The dots only stand in during the move:
// at the end the real, scannable QR fades in.

import { $, poster, shareFace } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { clamp01, smooth, easeInOutCubic, whenIdle } from '../core/util.js';
import { roundRectPath } from '../core/canvas.js';
import { pyr, pyrState, frontIndex } from '../tree/pyramid.js';
import { getShareGeo } from './share-face.js';

const morphCanvas = $('morphCanvas');
const morphCtx = morphCanvas.getContext('2d');
const shareView = $('shareView');
let inkCache = null;   // dots in the letter shapes of the tree; reset on every re-layout
const KRAFT = [[176, 132, 88], [165, 122, 78], [192, 148, 104], [154, 112, 70]];
const GOLD = [217, 161, 47];
const parseRgb = str => { const m = String(str).match(/\d+(\.\d+)?/g); return m ? m.slice(0, 3).map(Number) : [21, 90, 69]; };
// tiny seeded RNG so the same card always scatters the same way
const mulberry = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Rasterise one glyph in its own font and return its ink pixels, mapped into the glyph's
// on-screen box (q, poster-relative). So the dots start out in the exact letter shapes.
const inkCanvas = document.createElement('canvas');
const inkCtx = inkCanvas.getContext('2d', { willReadFrequently: true });
function inkPoints(g, q, step, fit, toRel) {
  // The real baseline: a zero-size inline-block sits exactly on it.
  const mark = document.createElement('span');
  mark.style.cssText = 'display:inline-block;width:0;height:0;padding:0;margin:0;border:0;vertical-align:baseline';
  g.appendChild(mark);
  const baseY = toRel(mark.getBoundingClientRect()).y;
  mark.remove();
  const cs = getComputedStyle(g);
  inkCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const text = g.textContent;
  if ('letterSpacing' in inkCtx) inkCtx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  const mt = inkCtx.measureText(text);
  const padL = Math.ceil(Math.max(0, mt.actualBoundingBoxLeft || 0)) + 2;
  const asc = Math.ceil(mt.actualBoundingBoxAscent || parseFloat(cs.fontSize)) + 2;
  const cw = Math.max(1, Math.ceil(padL + Math.max(mt.width, mt.actualBoundingBoxRight || 0) + 2));
  const ch = Math.max(1, Math.ceil(asc + (mt.actualBoundingBoxDescent || 0) + 2));
  if (inkCanvas.width !== cw || inkCanvas.height !== ch) { inkCanvas.width = cw; inkCanvas.height = ch; }
  else inkCtx.clearRect(0, 0, cw, ch);
  inkCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  if ('letterSpacing' in inkCtx) inkCtx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  inkCtx.textBaseline = 'alphabetic';
  inkCtx.textAlign = 'left';
  inkCtx.fillStyle = '#000';
  inkCtx.fillText(text, padL, asc);
  const data = inkCtx.getImageData(0, 0, cw, ch).data;
  const ls = Math.max(1, Math.round(step / Math.max(0.2, fit)));      // sample grid in local px
  const pts = [];
  for (let y = ls >> 1; y < ch; y += ls) {
    for (let x = ls >> 1; x < cw; x += ls) {
      if (data[(y * cw + x) * 4 + 3] > 110) pts.push(q.x + (x - padL) * fit, baseY + (y - asc) * fit);
    }
  }
  return pts;
}

// Ink of every glyph on the front of the tree, in poster px. Expensive (rasterises each
// glyph), so it is cached and warmed up while the page is idle; any re-layout clears it.
function inkPools(pr = poster.getBoundingClientRect()) {
  const key = `${frontIndex()}|${Math.round(pr.width)}x${Math.round(pr.height)}`;
  if (inkCache && inkCache.key === key) return inkCache.list;
  const rel = q => ({ x: q.left - pr.left, y: q.top - pr.top, w: q.width, h: q.height });
  const STEP = 1.6;
  const out = [];
  // Each row is drawn through a perspective "taper" matrix. Measure its glyphs with the
  // taper switched off, sample their ink, then push the dots through the same matrix,
  // so they sit exactly on the letters as they appear.
  pyr.querySelectorAll('.face-canopy.is-front .rows .tree-row, .face-trunk.is-front .tree-trunk').forEach(row => {
    const glyphs = Array.from(row.querySelectorAll('.glyph, .trunk-copy'));   // the trunk is one plain span
    if (!glyphs.length) return;
    const cs = getComputedStyle(row);
    const mtx = cs.transform && cs.transform !== 'none' ? new DOMMatrix(cs.transform) : null;
    const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat);
    const savedTransform = row.style.transform;
    if (mtx) row.style.transform = 'none';
    const r0 = rel(row.getBoundingClientRect());
    const fit = r0.w / Math.max(1, row.offsetWidth);
    const found = glyphs.map(g => {
      const q = rel(g.getBoundingClientRect());
      return q.w < 1 ? null : { g, q, pts: inkPoints(g, q, STEP, fit, rel) };
    });
    if (mtx) row.style.transform = savedTransform;
    found.forEach(f => {
      if (!f || !f.pts.length) return;
      const pts = f.pts;
      if (mtx) {
        for (let i = 0; i < pts.length; i += 2) {
          const lx = (pts[i] - r0.x) / fit - ox, ly = (pts[i + 1] - r0.y) / fit - oy;
          const tp = mtx.transformPoint(new DOMPoint(lx, ly, 0, 1));
          pts[i] = r0.x + (tp.x / tp.w + ox) * fit;
          pts[i + 1] = r0.y + (tp.y / tp.w + oy) * fit;
        }
      }
      let mx = 0, my = 0;
      for (let i = 0; i < pts.length; i += 2) { mx += pts[i]; my += pts[i + 1]; }
      mx /= pts.length / 2; my /= pts.length / 2;
      out.push({ pts, mx, my, color: parseRgb(getComputedStyle(f.g).color) });
    });
  });
  inkCache = { key, list: out };
  return out;
}
// Pre-computes the glyph ink while the page is idle, so a swipe starts without a hitch.
// isBusy: the swipe is moving (then it is too late to warm up anyway).
export function warmInk(isBusy) {
  if (!app.resultMode || inkCache || isBusy()) return;
  whenIdle(() => {
    if (app.resultMode && !inkCache && !isBusy() && pyrState.flat) inkPools();
  }, 2000, 300);
}

// Sources: what is visible on the tree right now. Targets: the QR's dark squares,
// mapped from the poster canvas to where the QR shows on the card.
export function buildMorph() {
  const geo = getShareGeo();
  if (!geo || !geo.pts.length) return null;
  const pr = poster.getBoundingClientRect();
  if (!pr.width) return null;
  const rand = mulberry((geo.pts.length / 2) * 7919 + Math.round(pr.width));

  // where the QR image sits when the card is at rest
  const savedT = shareFace.style.transform;
  shareFace.style.transform = '';
  const vr = shareView.getBoundingClientRect();
  shareFace.style.transform = savedT;
  const k = vr.width / shareView.width;           // shareView shows the whole share image
  const cell = geo.m * k;
  const targets = [];
  for (let i = 0; i < geo.pts.length; i += 2) {
    targets.push({ x: vr.left - pr.left + geo.pts[i] * k, y: vr.top - pr.top + geo.pts[i + 1] * k, colour: geo.colours[i / 2] });
  }

  // sources: paper strips still on the front, glyphs not under paper, and the star
  const rel = q => ({ x: q.left - pr.left, y: q.top - pr.top, w: q.width, h: q.height });
  const strips = Array.from(pyr.querySelectorAll('.face.is-front .paper-sticker'))
    .filter(st => st.dataset.removing !== 'true' && !st.hidden)
    .map(st => rel(st.getBoundingClientRect()))
    .filter(q => q.w > 2 && q.h > 2);
  const under = (x, y) => strips.some(q => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
  const STEP = 1.6;                                  // css px between candidate dots
  // pools: each glyph's ink pixels, each paper strip as a solid block
  const pools = [];
  strips.forEach(q => pools.push({ rect: q, weight: (q.w * q.h) / (STEP * STEP), kraft: true }));
  inkPools(pr).forEach(ink => {
    if (under(ink.mx, ink.my)) return;               // a glyph still under paper shows as paper
    pools.push({ pts: ink.pts, weight: ink.pts.length / 2, color: ink.color });
  });
  const star = pyr.querySelector('.apex-star');
  if (star) {
    const q = rel(star.getBoundingClientRect());
    pools.push({ rect: { x: q.x + q.w * 0.38, y: q.y + q.h * 0.38, w: q.w * 0.24, h: q.h * 0.24 }, weight: 30, color: GOLD });
  }
  if (!pools.length) return null;
  const total = pools.reduce((sum, a) => sum + a.weight, 0);
  const pickPool = () => {
    let t = rand() * total;
    for (const a of pools) { t -= a.weight; if (t <= 0) return a; }
    return pools[pools.length - 1];
  };
  const samplePoint = () => {
    const a = pickPool();
    const color = a.kraft ? KRAFT[Math.floor(rand() * KRAFT.length)] : a.color;
    if (a.pts) {
      const i = Math.floor(rand() * (a.pts.length / 2)) * 2;
      return { x: a.pts[i] + (rand() - 0.5) * STEP, y: a.pts[i + 1] + (rand() - 0.5) * STEP, color };
    }
    return { x: a.rect.x + rand() * a.rect.w, y: a.rect.y + rand() * a.rect.h, color };
  };
  const N = targets.length;
  const sources = [];
  for (let i = 0; i < N; i += 1) sources.push(samplePoint());
  // Pair them top-to-top (with a little shuffle) so the swarm flows instead of criss-crossing.
  const byY = list => list.map(pt => ({ pt, key: pt.y + (rand() - 0.5) * cell * 10 })).sort((a, b) => a.key - b.key).map(e => e.pt);
  const src = byY(sources), dst = byY(targets);
  const H = poster.offsetHeight || 640, W = poster.offsetWidth || 360;
  const yMin = Math.min(...src.map(q => q.y)), ySpan = Math.max(1, Math.max(...src.map(q => q.y)) - yMin);
  const unit = W / 360;
  // the white backing that gathers under the landing dots: just the QR's label on the gift tag
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  targets.forEach(q => { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); });
  const pad = cell * 3.5;
  const M_card = { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
  const parts = src.map((a, i) => {
    const b = dst[i];
    const side = rand() < 0.5 ? -1 : 1;
    return {
      x0: a.x, y0: a.y, x1: b.x, y1: b.y,
      // the wind: lift every dot well above its path, with a sideways swirl
      cx: (a.x + b.x) / 2 + side * (20 + rand() * 70) * unit,
      cy: Math.min(a.y, b.y) - (50 + rand() * 120) * unit,
      drift: (4 + rand() * 10) * unit,
      delay: 0.26 * (0.6 * (1 - (a.y - yMin) / ySpan) + 0.4 * rand()),   // top of the tree leaves first
      r0: (0.7 + rand() * 0.9) * unit,
      gold: rand() < 0.08,
      c0: a.color, c1: b.colour
    };
  });
  // Dust: more dots from the same letters that blow away and fade instead of landing.
  const dustCount = Math.max(600, Math.round(N * 1.1));
  for (let i = 0; i < dustCount; i += 1) {
    const a = samplePoint();
    const side = rand() < 0.5 ? -1 : 1;
    const ang = rand() * Math.PI * 2, rad = (40 + rand() * 150) * unit;
    const ex = vr.left - pr.left + vr.width / 2 + Math.cos(ang) * rad * 1.3, ey = vr.top - pr.top + vr.height / 2 + Math.sin(ang) * rad - 40 * unit;
    parts.push({
      x0: a.x, y0: a.y, x1: ex, y1: ey,
      cx: (a.x + ex) / 2 + side * (30 + rand() * 90) * unit,
      cy: Math.min(a.y, ey) - (60 + rand() * 140) * unit,
      drift: (4 + rand() * 12) * unit,
      delay: 0.26 * (0.6 * (1 - (a.y - yMin) / ySpan) + 0.4 * rand()),
      r0: (0.6 + rand() * 0.9) * unit,
      gold: rand() < 0.3,
      c0: a.color,
      dust: true
    });
  }
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  morphCanvas.width = Math.round(W * dpr);
  morphCanvas.height = Math.round(H * dpr);
  return { parts, dpr, cell, card: M_card };
}

export function drawMorph(M, p) {
  const ctx = morphCtx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, morphCanvas.width, morphCanvas.height);
  if (!M) return;
  ctx.setTransform(M.dpr, 0, 0, M.dpr, 0, 0);
  // the white backing of the code card gathers under the landing dots
  const cardA = smooth(0.5, 0.84, p) * (1 - smooth(0.93, 1, p));
  if (cardA > 0.004) {
    const { x, y, w, h } = M.card;
    ctx.globalAlpha = cardA;
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath(); roundRectPath(ctx, x, y, w, h, w * 0.05); ctx.fill();
  }
  const appear = smooth(0, 0.08, p);                 // dots take over from the glyphs
  const vanish = 1 - smooth(0.9, 1, p);              // ...and hand over to the real QR
  const lift = smooth(0, 0.1, p);
  const half = M.cell * 0.46;
  for (const q of M.parts) {
    const t = clamp01((p - 0.06 - q.delay) / 0.6);
    const e = easeInOutCubic(t);
    const u = 1 - e;
    let x = u * u * q.x0 + 2 * u * e * q.cx + e * e * q.x1;
    let y = u * u * q.y0 + 2 * u * e * q.cy + e * e * q.y1;
    y -= q.drift * lift * (1 - e);                   // a breath of wind before take-off
    if (q.dust) {
      // dust twinkles, shrinks and is gone before the code settles
      const fade = (1 - smooth(0.35, 0.8, t)) * appear * vanish;
      if (fade < 0.01) continue;
      ctx.globalAlpha = fade;
      const dc = q.gold && t > 0.04 ? GOLD : q.c0;
      ctx.fillStyle = `rgb(${dc[0]},${dc[1]},${dc[2]})`;
      ctx.beginPath();
      ctx.arc(x, y, q.r0 * (1 - 0.5 * smooth(0.2, 0.8, t)), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    const land = smooth(0.55, 1, t);
    const size = q.r0 + (half - q.r0) * land;
    const tint = smooth(0.35, 0.95, t);
    const c = q.gold && t > 0.05 && t < 0.85 ? GOLD : q.c0;
    const rr = c[0] + (q.c1[0] - c[0]) * tint, gg = c[1] + (q.c1[1] - c[1]) * tint, bb = c[2] + (q.c1[2] - c[2]) * tint;
    ctx.globalAlpha = appear * vanish;
    ctx.fillStyle = `rgb(${rr | 0},${gg | 0},${bb | 0})`;
    ctx.beginPath();
    if (land < 0.35) ctx.arc(x, y, size, 0, Math.PI * 2);
    else roundRectPath(ctx, x - size, y - size, size * 2, size * 2, size * (1 - 0.65 * smooth(0.35, 1, land)));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export const showMorphCanvas = visible => morphCanvas.classList.toggle('is-on', visible);

on('pyramid:synced', () => { inkCache = null; });
