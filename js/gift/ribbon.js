// Ribbons: straight bands (cross or band), the satin bow with two loops and two tails, and
// the kraft tag. Everything is drawn in code, so any colour works; patterned ribbons
// (gingham, candy stripe, twine) use small tiles plus the same satin shading.

import { paperTile, shade, rgba } from './paper.js';
import { localizeNames, t } from '../i18n/index.js';

export const RIBBON_STYLES = [
  { id: 'cross', name: '交叉' },
  { id: 'band', name: '环绕' },
  { id: 'none', name: '不用丝带' }
];
localizeNames('ribbonStyles', RIBBON_STYLES);

export const RIBBONS = [
  { id: 'red', name: '圣诞红缎带', color: '#c62f36' },
  { id: 'gold', name: '金色缎带', color: '#d4a23a' },
  { id: 'sage', name: '鼠尾草绿缎带', color: '#8fbf7f' },
  { id: 'cream', name: '奶油白缎带', color: '#efe4cc' },
  { id: 'pink', name: '樱花粉缎带', color: '#f2a9b9' },
  { id: 'navy', name: '深蓝缎带', color: '#26376a' },
  { id: 'gred', name: '红格子丝带', color: '#d23a3f', pattern: 'gingham' },
  { id: 'ggreen', name: '绿格子丝带', color: '#4f9a5a', pattern: 'gingham' },
  { id: 'candy', name: '拐杖糖丝带', color: '#d23a3f', pattern: 'candy' },
  { id: 'twine', name: '麻绳', color: '#c9ad82', pattern: 'twine' },
  { id: 'forest', name: '松绿缎带', color: '#14603d' },
  { id: 'orange', name: '砖橙缎带', color: '#c4492f' },
  { id: 'yellow', name: '明黄丝带', color: '#f3b71b' },
  { id: 'teal', name: '孔雀绿缎带', color: '#1f8a72' },
  { id: 'mint', name: '薄荷丝带', color: '#7fd6b6' },
  { id: 'blue', name: '湖蓝缎带', color: '#2f7fb8' },
  { id: 'cyan', name: '荧光青丝带', color: '#22d6f0' },
  { id: 'magenta', name: '荧光粉丝带', color: '#ff2fa8' },
  { id: 'hotpink', name: '亮粉缎带', color: '#ff6cbc' },
  { id: 'wine', name: '酒红缎带', color: '#8c1024' },
  { id: 'black', name: '黑色缎带', color: '#1b1a1e' },
  { id: 'silver', name: '银色缎带', color: '#c4c5d4' },
  { id: 'white', name: '白色缎带', color: '#f7f7fa' },
  { id: 'redtwine', name: '红绳', color: '#c8402c', pattern: 'twine' }
];
localizeNames('ribbons', RIBBONS);

export function ribbonDef(c) {
  return RIBBONS.find(r => r.id === c) || RIBBONS[0];
}

// ---- fills ----
let twineTile = null;
function twine(color) {
  if (twineTile && twineTile.color === color) return twineTile.canvas;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 32, 32);
  ctx.strokeStyle = shade(color, -0.35);
  ctx.lineWidth = 3;
  for (let k = -2; k <= 2; k += 1) { ctx.beginPath(); ctx.moveTo(k * 16 - 8, 32); ctx.lineTo(k * 16 + 24, 0); ctx.stroke(); }
  ctx.strokeStyle = shade(color, 0.3);
  ctx.lineWidth = 1.2;
  for (let k = -2; k <= 2; k += 1) { ctx.beginPath(); ctx.moveTo(k * 16 - 4, 32); ctx.lineTo(k * 16 + 28, 0); ctx.stroke(); }
  twineTile = { color, canvas: c };
  return c;
}

// Fill style for a ribbon `w` px wide (pattern tiles scale with it).
function ribbonFill(ctx, def, w, angle = 0) {
  if (!def.pattern) return def.color;
  const tile = def.pattern === 'twine' ? twine(def.color) : paperTile(def.pattern, '#fffdf8', def.color);
  const p = ctx.createPattern(tile, 'repeat');
  const k = (def.pattern === 'twine' ? w * 0.9 : w * 0.95) / tile.width;
  p.setTransform(new DOMMatrix().rotate(angle * 180 / Math.PI).scale(k));
  return p;
}

// satin shading across a straight band (axis: 'x' = vertical band, 'y' = horizontal band):
// rolled-down edges, a narrow bright sheen a third of the way across, and the fine woven selvedge
function bandShade(ctx, x, y, w, h, axis, satin) {
  // flat ribbon: only its edges roll a little; the sheen moves along it, not across
  const g = axis === 'x' ? ctx.createLinearGradient(x, 0, x + w, 0) : ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(0,0,0,.2)'); g.addColorStop(0.15, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, satin ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,0)');
  g.addColorStop(0.85, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  if (!satin) return;
  const len = axis === 'x' ? h : w;
  const s = axis === 'x' ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
  for (let k = 0; k <= 6; k += 1) s.addColorStop(k / 6, k % 2 ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,0)');
  ctx.fillStyle = s;
  ctx.fillRect(x, y, w, h);
  void len;
}

export const bowSize = box => Math.min(box.w, box.h) * 0.26;
export const ribbonWidth = box => Math.max(3, Math.min(box.w, box.h) * 0.036);
export const bowCenter = (box, style) => ({ x: box.x + box.w / 2, y: box.y + box.h * (style === 'band' ? 0.44 : 0.42) });

// The flat bands around the box. off (0..1): the ribbon slips off after being untied.
// over: how far they carry on past the box's edges (solid.js folds them down its walls).
export function drawBands(ctx, box, ribbon, off = 0, over = 0) {
  if (ribbon.style === 'none' || off >= 1) return;
  const def = ribbonDef(ribbon.c);
  const w = ribbonWidth(box);
  const c = bowCenter(box, ribbon.style);
  if (over) box = { x: box.x - over, y: box.y - over, w: box.w + over * 2, h: box.h + over * 2 };
  ctx.save();
  ctx.globalAlpha *= 1 - off;
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.w, box.h);
  ctx.clip();
  ctx.translate(0, off * box.h * 0.35);
  if (def.pattern === 'twine') {
    // twine goes round a few times, the strands never quite on top of each other
    const sw = Math.max(1.2, w * 0.34);
    [[-0.9, -0.012], [0, 0.006], [0.85, 0.016]].forEach(([d, tilt]) => {
      strand(ctx, box.x, c.y + d * sw * 1.15 - tilt * box.w / 2, box.x + box.w, c.y + d * sw * 1.15 + tilt * box.w / 2, sw, def.color);
      if (ribbon.style === 'cross') strand(ctx, c.x + d * sw * 1.15 + tilt * box.h / 2, box.y, c.x + d * sw * 1.15 - tilt * box.h / 2, box.y + box.h, sw, def.color);
    });
    ctx.restore();
    return;
  }
  const lay = (x, y, bw, bh, axis) => {
    ctx.save();
    ctx.shadowColor = 'rgba(40,20,5,.28)';
    ctx.shadowBlur = w * 0.6;
    ctx.shadowOffsetY = w * 0.18;
    ctx.fillStyle = ribbonFill(ctx, def, w);
    ctx.fillRect(x, y, bw, bh);
    ctx.restore();
    bandShade(ctx, x, y, bw, bh, axis, !def.pattern);
  };
  lay(box.x, c.y - w / 2, box.w, w, 'y');
  if (ribbon.style === 'cross') lay(c.x - w / 2, box.y, w, box.h, 'x');
  ctx.restore();
}

// one strand of twine: a twisted cord, light and dark fibres in turn
function strand(ctx, x0, y0, x1, y1, sw, color, curve = null) {
  ctx.save();
  ctx.lineCap = 'round';
  const path = new Path2D();
  path.moveTo(x0, y0);
  if (curve) path.bezierCurveTo(...curve, x1, y1); else path.lineTo(x1, y1);
  ctx.shadowColor = 'rgba(40,20,5,.3)'; ctx.shadowBlur = sw * 1.2; ctx.shadowOffsetY = sw * 0.4;
  ctx.strokeStyle = shade(color, -0.2); ctx.lineWidth = sw; ctx.stroke(path);
  ctx.shadowColor = 'transparent';
  ctx.setLineDash([sw * 0.9, sw * 0.9]);
  ctx.strokeStyle = shade(color, 0.3); ctx.lineWidth = sw * 0.55; ctx.stroke(path);
  ctx.lineDashOffset = sw * 0.9;
  ctx.strokeStyle = shade(color, -0.42); ctx.lineWidth = sw * 0.35; ctx.stroke(path);
  ctx.restore();
}

// ---- the bow ----
// A small, neat bow of narrow ribbon: two slim loops, a tight knot, two long tails with V-cut
// ends, the way a florist ties it. Twine makes the same bow from doubled cord.
// u (0..1): how far it is untied; pull: where the pulled tail is held (null = at rest).
// part: only the 'tails', or only the 'loops' and knot (default: all of it).
export function drawBow(ctx, box, ribbon, u = 0, pull = null, alpha = 1, part = '') {
  if (ribbon.style === 'none' || alpha <= 0) return;
  const def = ribbonDef(ribbon.c);
  const S = bowSize(box);
  const { x: cx, y: cy } = bowCenter(box, ribbon.style);
  const w = ribbonWidth(box);
  const cord = def.pattern === 'twine';
  const satin = !def.pattern;
  const dark = shade(def.color, -0.45), light = shade(def.color, 0.5);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const drop = () => { ctx.shadowColor = 'rgba(40,20,5,.3)'; ctx.shadowBlur = w * 1.1; ctx.shadowOffsetY = w * 0.35; };

  // ---- tails ----
  const restL = { x: cx - S * 0.42, y: cy + S * 1.45 };
  const restR = { x: cx + S * 0.62, y: cy + S * 1.3 };
  const tail = (side, end) => {
    const sx = cx + side * w * 0.3, sy = cy + w * 0.4;
    const dx = end.x - sx, dy = end.y - sy, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    const c1 = { x: sx + dx * 0.3 + nx * side * S * 0.12, y: sy + dy * 0.3 + ny * side * S * 0.12 };
    const c2 = { x: sx + dx * 0.7 - nx * side * S * 0.08, y: sy + dy * 0.7 - ny * side * S * 0.08 };
    if (cord) {
      for (const k of [-0.6, 0.6]) strand(ctx, sx + nx * k * w * 0.4, sy, end.x + nx * k * w * 0.9, end.y, Math.max(1.2, w * 0.34), def.color,
        [c1.x + nx * k * w * 0.5, c1.y, c2.x + nx * k * w * 0.7, c2.y]);
      return;
    }
    const hw = w * 0.52;
    const p = new Path2D();
    p.moveTo(sx + nx * hw, sy + ny * hw);
    p.bezierCurveTo(c1.x + nx * hw, c1.y + ny * hw, c2.x + nx * hw, c2.y + ny * hw, end.x + nx * hw, end.y + ny * hw);
    p.lineTo(end.x + ux * w * 0.55 + nx * hw * 0.1, end.y + uy * w * 0.55 + ny * hw * 0.1);
    p.lineTo(end.x, end.y);                                        // the V
    p.lineTo(end.x + ux * w * 0.55 - nx * hw * 0.1, end.y + uy * w * 0.55 - ny * hw * 0.1);
    p.lineTo(end.x - nx * hw, end.y - ny * hw);
    p.bezierCurveTo(c2.x - nx * hw, c2.y - ny * hw, c1.x - nx * hw, c1.y - ny * hw, sx - nx * hw, sy - ny * hw);
    p.closePath();
    ctx.save();
    drop();
    ctx.fillStyle = ribbonFill(ctx, def, w, Math.atan2(dy, dx));
    ctx.fill(p);
    ctx.restore();
    ctx.save();
    ctx.clip(p);
    // satin: a long soft sheen down one side, deeper where the ribbon turns
    const g = ctx.createLinearGradient(sx + nx * hw, sy + ny * hw, sx - nx * hw, sy - ny * hw);
    g.addColorStop(0, 'rgba(0,0,0,.12)'); g.addColorStop(0.25, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.16)');
    ctx.fillStyle = g; ctx.fill(p);
    // satin catches the light in long soft patches as the tail curves; it turns over once
    const along = ctx.createLinearGradient(sx, sy, end.x, end.y);
    along.addColorStop(0, rgba(dark, 0.35)); along.addColorStop(0.12, rgba(dark, 0));
    along.addColorStop(0.3, satin ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.1)'); along.addColorStop(0.45, 'rgba(255,255,255,0)');
    along.addColorStop(0.62, rgba(dark, 0.22)); along.addColorStop(0.72, rgba(dark, 0));
    along.addColorStop(0.86, satin ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.08)'); along.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = along; ctx.fill(p);
    ctx.restore();
  };
  const shrink = 1 - u * 0.85;
  if (part !== 'loops') tail(-1, { x: cx + (restL.x - cx) * shrink, y: cy + (restL.y - cy) * shrink });
  if (part !== 'loops') tail(1, pull ? { x: pull.x, y: pull.y } : restR);

  // ---- loops: the ribbon goes out, turns over at the tip and comes back under ----
  const ls = 1 - smoothstep(0.08, 0.95, u);
  if (ls > 0.02 && part !== 'tails') {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(side * (0.12 + u * 0.5));
      ctx.scale(side * ls, ls);
      const L = side < 0 ? 1.06 : 1.0;          // never quite symmetrical
      const top = new Path2D(), under = new Path2D();
      top.moveTo(-w * 0.2, -w * 0.1);
      top.bezierCurveTo(-S * 0.3 * L, -S * 0.42, -S * 0.86 * L, -S * 0.5, -S * 0.98 * L, -S * 0.22);
      under.moveTo(-S * 0.98 * L, -S * 0.22);
      under.bezierCurveTo(-S * 1.04 * L, -S * 0.02, -S * 0.62 * L, S * 0.1, -w * 0.2, w * 0.25);
      if (cord) {
        for (const k of [-0.5, 0.5]) {
          const p = new Path2D(top); p.addPath(under);
          ctx.save(); ctx.translate(0, k * w * 0.7);
          ctx.restore();
        }
        const both = new Path2D();
        both.moveTo(-w * 0.2, -w * 0.1);
        both.bezierCurveTo(-S * 0.3 * L, -S * 0.42, -S * 0.86 * L, -S * 0.5, -S * 0.98 * L, -S * 0.22);
        both.bezierCurveTo(-S * 1.04 * L, -S * 0.02, -S * 0.62 * L, S * 0.1, -w * 0.2, w * 0.25);
        for (const k of [0, 1]) {
          ctx.save(); ctx.translate(0, k * w * 0.55); ctx.scale(1 - k * 0.12, 1 - k * 0.12);
          const sw = Math.max(1.2, w * 0.34);
          ctx.shadowColor = 'rgba(40,20,5,.3)'; ctx.shadowBlur = sw; ctx.shadowOffsetY = sw * 0.4;
          ctx.strokeStyle = shade(def.color, -0.2); ctx.lineWidth = sw; ctx.stroke(both);
          ctx.shadowColor = 'transparent';
          ctx.setLineDash([sw * 0.9, sw * 0.9]);
          ctx.strokeStyle = shade(def.color, 0.3); ctx.lineWidth = sw * 0.55; ctx.stroke(both);
          ctx.setLineDash([]);
          ctx.restore();
        }
        ctx.restore();
        continue;
      }
      ctx.save();
      drop();
      ctx.strokeStyle = ribbonFill(ctx, def, w);
      ctx.lineWidth = w;
      ctx.stroke(under);
      ctx.restore();
      // the underside: the back of the ribbon, in shadow
      ctx.strokeStyle = rgba(dark, 0.42); ctx.lineWidth = w; ctx.stroke(under);
      ctx.save();
      drop();
      ctx.strokeStyle = ribbonFill(ctx, def, w);
      ctx.lineWidth = w * 1.04;
      ctx.stroke(top);
      ctx.restore();
      // light falls on the outer half of the loop; the part near the knot is gathered and darker
      const lit = ctx.createLinearGradient(0, 0, -S * 0.98, -S * 0.3);
      lit.addColorStop(0, rgba(dark, 0.4)); lit.addColorStop(0.25, rgba(dark, 0));
      lit.addColorStop(0.6, satin ? 'rgba(255,255,255,.38)' : 'rgba(255,255,255,.12)'); lit.addColorStop(1, 'rgba(255,255,255,.05)');
      ctx.strokeStyle = lit; ctx.lineWidth = w * 1.04; ctx.stroke(top);
      // where it turns over at the tip
      ctx.fillStyle = rgba(light, satin ? 0.5 : 0.2);
      ctx.beginPath(); ctx.ellipse(-S * 0.985 * L, -S * 0.21, w * 0.32, w * 0.55, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  // ---- the knot ----
  const ks = 1 - smoothstep(0.8, 1, u);
  if (ks > 0.02 && part !== 'tails') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(ks, ks);
    if (cord) {
      ctx.fillStyle = shade(def.color, -0.15);
      ctx.beginPath(); ctx.ellipse(0, w * 0.1, w * 0.75, w * 0.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = shade(def.color, -0.45); ctx.lineWidth = Math.max(0.8, w * 0.15);
      ctx.beginPath(); ctx.moveTo(-w * 0.5, -w * 0.2); ctx.lineTo(w * 0.5, w * 0.4); ctx.stroke();
    } else {
      const k = new Path2D();
      k.roundRect(-w * 0.78, -w * 0.62, w * 1.56, w * 1.3, w * 0.45);
      drop();
      ctx.fillStyle = ribbonFill(ctx, def, w);
      ctx.fill(k);
      ctx.shadowColor = 'transparent';
      const g = ctx.createLinearGradient(-w * 0.78, 0, w * 0.78, 0);
      g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(0.35, satin ? 'rgba(255,255,255,.5)' : 'rgba(255,255,255,.15)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
      ctx.fillStyle = g; ctx.fill(k);
      ctx.strokeStyle = rgba(dark, 0.45); ctx.lineWidth = Math.max(0.6, w * 0.08);
      ctx.beginPath(); ctx.moveTo(-w * 0.3, -w * 0.55); ctx.quadraticCurveTo(-w * 0.12, 0, -w * 0.3, w * 0.62); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

// The tail the recipient pulls (for hit-testing): where its end sits at rest.
export function bowTailEnd(box, ribbon) {
  const S = bowSize(box);
  const c = bowCenter(box, ribbon.style);
  return { x: c.x + S * 0.62, y: c.y + S * 1.3, S };
}

// ---- the gift tag: a small cream card on a thin string, written by hand ----
export function drawTag(ctx, box, ribbon, text, alpha = 1, swing = 0) {
  if (ribbon.style === 'none' || alpha <= 0 || !text) return;
  const S = bowSize(box);
  const { x: cx, y: cy } = bowCenter(box, ribbon.style);
  const ax = cx + S * 0.05, ay = cy + S * 0.05;
  const th = S * 0.36, FACE = /^[\u0000-\u024f\s]*$/.test(text) ? '"Gochi Hand", "Patrick Hand", "Comic Sans MS", cursive' : '"ZCOOL KuaiLe", "Noto Sans SC", sans-serif';
  // a longer name gets a longer tag, up to a point
  ctx.font = `400 ${th * 0.44}px ${FACE}`;
  const tw = Math.max(S * 0.78, Math.min(S * 1.12, ctx.measureText(text).width + th * 0.8));
  const tx = cx + S * 0.62, ty = cy + S * 0.62;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = '#9c8058'; ctx.lineWidth = Math.max(0.8, S * 0.01);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(ax + S * 0.32, ay + S * 0.4, tx + th * 0.2, ty); ctx.stroke();
  ctx.translate(tx, ty);
  ctx.rotate(-0.24 + swing);
  const c = th * 0.28;
  const p = new Path2D();
  p.moveTo(c, -th / 2); p.lineTo(tw, -th / 2); p.lineTo(tw, th / 2); p.lineTo(c, th / 2); p.lineTo(0, th / 2 - c); p.lineTo(0, -th / 2 + c); p.closePath();
  ctx.shadowColor = 'rgba(40,25,10,.28)'; ctx.shadowBlur = S * 0.07; ctx.shadowOffsetY = S * 0.025;
  ctx.fillStyle = '#f9f3e5'; ctx.fill(p);
  ctx.shadowColor = 'transparent';
  ctx.save(); ctx.clip(p);
  const g = ctx.createLinearGradient(0, -th / 2, 0, th / 2); g.addColorStop(0, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(150,120,80,.12)');
  ctx.fillStyle = g; ctx.fillRect(0, -th / 2, tw, th);
  ctx.restore();
  ctx.strokeStyle = 'rgba(150,120,80,.3)'; ctx.lineWidth = Math.max(0.6, S * 0.006); ctx.stroke(p);
  // a small ring round the hole
  ctx.beginPath(); ctx.arc(th * 0.22, 0, th * 0.1, 0, Math.PI * 2); ctx.fillStyle = '#c9a25a'; ctx.fill();
  ctx.beginPath(); ctx.arc(th * 0.22, 0, th * 0.05, 0, Math.PI * 2); ctx.fillStyle = '#6b5233'; ctx.fill();
  const latin = /^[\x20-\x7e]+$/.test(text);
  let fs = th * (latin ? 0.56 : 0.46);
  const set = () => { ctx.font = `400 ${fs}px ${FACE}`; };
  set();
  while (ctx.measureText(text).width > tw - th * 0.6 && fs > th * 0.22) { fs *= 0.92; set(); }
  ctx.fillStyle = '#3b3530';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, th * 0.42 + (tw - th * 0.42) / 2, th * 0.04);
  ctx.restore();
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// A short straight piece of ribbon, for the colour swatches in the editor.
export function drawRibbonSwatch(ctx, w, h, c) {
  const def = ribbonDef(c);
  const bw = h * 0.62, y = (h - bw) / 2;
  ctx.fillStyle = ribbonFill(ctx, def, bw);
  ctx.fillRect(0, y, w, bw);
  bandShade(ctx, 0, y, w, bw, 'y', !def.pattern);
}

// the tag's handwriting: start loading it early, so the first gift drawn already has it
try { if (document.fonts) document.fonts.load('400 20px "Gochi Hand"', 'for you'); } catch (_) {}
