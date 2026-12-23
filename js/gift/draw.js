// Draws a wrapped gift seen straight on: the box (shaped after the gift inside), paper with its crumpled
// texture and soft volume, ribbon bands, stickers, the bow and the tag.
// Used by the editor preview and the unwrapping screen; solid.js draws it lying on the floor.

import { giftById } from '../data/gifts.js';
import { stickerById, stickerSrc } from '../data/stickers.js';
import { hashString } from '../core/util.js';
import { getImage } from './images.js';
import { paperById, paperColors, paperPattern, crumpleTexture } from './paper.js';
import { drawBands, drawBow, drawTag } from './ribbon.js';

// Box proportions follow the gift: tall gifts get tall boxes, wide gifts wide ones.
export const boxAspect = gift => Math.max(0.68, Math.min(1.12, (giftById(gift.item).a || 0.85) * 0.88));

// The box rectangle centred in a cw×ch area, taking `fill` of it.
export function boxLayout(cw, ch, gift, fill = 0.7, cy = 0.5) {
  const a = boxAspect(gift);
  const w = Math.min(cw * fill, ch * fill * a);
  const h = w / a;
  return { x: (cw - w) / 2, y: ch * cy - h / 2, w, h, s: Math.min(w, h) };
}

const roundBox = (box, r = box.s * 0.022) => { const p = new Path2D(); p.roundRect(box.x, box.y, box.w, box.h, r); return p; };

// A soft oval on the floor, fading to nothing at its rim. The gradient is made after the
// transform, so it stays centred on the oval.
export function floorShadow(ctx, x, y, rx, ry, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  [[0, 1], [0.35, 0.78], [0.6, 0.42], [0.8, 0.15], [1, 0]].forEach(([at, f]) => g.addColorStop(at, `rgba(70,45,20,${a * f})`));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawShadow(ctx, box, alpha = 1, k = 1, dx = 0) {
  ctx.save();
  if (dx) ctx.translate(dx, 0);
  ctx.globalAlpha *= alpha;
  const x = box.x + box.w / 2, y = box.y + box.h;
  floorShadow(ctx, x, y, box.w * 0.76, box.w * 0.12, Math.min(.3, 0.18 * k));   // wide, faint
  floorShadow(ctx, x, y, box.w * 0.58, box.w * 0.045, Math.min(.4, 0.26 * k));  // where it touches
  ctx.shadowColor = `rgba(50,35,20,${Math.min(.3, 0.2 * k)})`;
  ctx.shadowBlur = box.s * 0.09 * k;
  ctx.shadowOffsetY = box.s * 0.03 * k;
  ctx.fillStyle = '#e9dfcf';
  ctx.fill(roundBox(box));
  ctx.restore();
}

// Paper, texture, creases and volume shading (no ribbon, no stickers). box.ox, box.oy: where the
// pattern starts, if not at the box's corner. volume false: leave the shading to the caller.
export function drawPaper(ctx, gift, box, volume = true) {
  const { ox = box.x, oy = box.y } = box;
  const def = paperById(gift.paper.p);
  const [bg] = paperColors(gift.paper);
  const body = roundBox(box);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = bg;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.fillStyle = paperPattern(ctx, gift.paper, box.s * def.scale, ox, oy);
  ctx.fillRect(box.x, box.y, box.w, box.h);
  // crumpled paper: soft light/dark blotches
  ctx.globalCompositeOperation = 'soft-light';
  ctx.globalAlpha = 0.95;                 // watercolour paper: the wash dried unevenly
  const tex = ctx.createPattern(crumpleTexture(), 'repeat');
  tex.setTransform(new DOMMatrix([box.s / 210, 0, 0, box.s / 210, box.x, box.y]));
  ctx.fillStyle = tex;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  if (!volume) { ctx.restore(); return; }
  // volume: a soft light from the upper left; the paper turns away at the far edges
  const edge = box.s * 0.07;
  const side = (x0, y0, x1, y1, a) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(0,0,0,${a})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(box.x, box.y, box.w, box.h);
  };
  side(box.x, 0, box.x + edge * 0.6, 0, 0.08);
  side(box.x + box.w, 0, box.x + box.w - edge, 0, 0.16);
  side(0, box.y + box.h, 0, box.y + box.h - edge, 0.16);
  side(0, box.y, 0, box.y + edge * 0.4, 0.05);
  const hl = ctx.createRadialGradient(box.x + box.w * 0.3, box.y + box.h * 0.25, 0, box.x + box.w * 0.3, box.y + box.h * 0.25, box.s * 0.9);
  hl.addColorStop(0, 'rgba(255,252,240,.14)');
  hl.addColorStop(1, 'rgba(255,252,240,0)');
  ctx.fillStyle = hl;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  const t = Math.max(1, box.s * 0.004);
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.fillRect(box.x, box.y, box.w, t);
  ctx.restore();
}

export function lidOver() {}

// Sticker geometry in canvas px: centre, size (by area, so labels and round ones feel equal), angle.
export function stickerRect(st, box) {
  const def = stickerById(st.id);
  const a = def ? def.a : 1;
  const base = box.s * 0.18 * (st.z || 1);
  return { cx: box.x + st.x * box.w, cy: box.y + st.y * box.h, w: base * Math.sqrt(a), h: base / Math.sqrt(a), rot: st.r * Math.PI / 6 };
}

export function drawStickers(ctx, gift, box, skip = -1) {
  gift.stickers.forEach((st, i) => {
    if (i === skip) return;
    drawSticker(ctx, st, box);
  });
}

export function drawSticker(ctx, st, box, lift = 0) {
  const img = getImage(stickerSrc(st.id));
  if (!img) return;
  const r = stickerRect(st, box);
  ctx.save();
  ctx.translate(r.cx, r.cy);
  ctx.rotate(r.rot);
  const k = 1 + lift * 0.08;
  ctx.scale(k, k);
  ctx.shadowColor = `rgba(60,35,15,${0.22 + lift * 0.15})`;
  ctx.shadowBlur = box.s * (0.02 + lift * 0.04);
  ctx.shadowOffsetY = box.s * (0.008 + lift * 0.025);
  ctx.drawImage(img, -r.w / 2, -r.h / 2, r.w, r.h);
  ctx.restore();
}

// Which sticker (topmost) is under canvas point (px, py), or -1.
export function hitSticker(gift, box, px, py) {
  for (let i = gift.stickers.length - 1; i >= 0; i -= 1) {
    const r = stickerRect(gift.stickers[i], box);
    const dx = px - r.cx, dy = py - r.cy;
    const lx = dx * Math.cos(-r.rot) - dy * Math.sin(-r.rot);
    const ly = dx * Math.sin(-r.rot) + dy * Math.cos(-r.rot);
    if (Math.abs(lx) <= r.w * 0.48 && Math.abs(ly) <= r.h * 0.48) return i;
  }
  return -1;
}

// The whole wrapped gift. state: { u, pull, off, tag, tagAlpha, skipSticker, liftSticker }
export function drawGift(ctx, gift, box, state = {}) {
  const { u = 0, pull = null, off = 0, tag = '', tagAlpha = 1, skipSticker = -1, swing = 0 } = state;
  drawShadow(ctx, box);
  drawPaper(ctx, gift, box);
  drawBands(ctx, box, gift.ribbon, off);
  drawStickers(ctx, gift, box, skipSticker);
  drawBow(ctx, box, gift.ribbon, u, pull, 1 - off);
  drawTag(ctx, box, gift.ribbon, tag, tagAlpha * (1 - Math.min(1, u * 2)) * (1 - off), swing);
}

// Fit a canvas to its CSS box at device resolution; returns the 2D context scaled to CSS px.
export function fitCanvas(canvas, w, h) {
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}
