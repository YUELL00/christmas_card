// A wrapped gift lying on the floor, seen from above and a little to one side: the face you
// decorate (and later unwrap) is the lid, with two walls below it and the bow standing on top.
// Used by the gifts on the letter page and in the share image.
//
// The whole design is painted on the unfolded box, once per visible face, clipped to that face:
//        [ lid ]          net x: 0..w across the lid, beyond it down the left/right wall
//        [front]          net y: 0..h down the lid, beyond it down the front wall
// so paper, ribbon and stickers run over the edges without a break. The view is parallel
// (no vanishing point), which makes every face a plain 2D transform.

import { hashString } from '../core/util.js';
import { boxAspect, drawPaper, drawStickers } from './draw.js';
import { drawBands, drawBow, bowSize, bowCenter } from './ribbon.js';

const PITCH = 37 * Math.PI / 180;                 // how far we look down; the same for every gift
const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
const LIGHT = [-0.5, -0.42, 0.76];                // from the upper left, in front (right, away, up)
const PAD = { l: 5, r: 25, t: 3, b: 7 };   // room for the soft shadow

// Geometry with the lid's short side = 100. yaw (degrees): > 0 shows the left wall, < 0 the right one.
function solid(gift, yaw) {
  const a = boxAspect(gift);
  const w = 100 * Math.max(1, a), h = 100 * Math.max(1, 1 / a);
  const H = 50 + (hashString(gift.item) % 5) * 3.5;   // not all equally tall
  const t = yaw * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
  // x right, y away from us, z up; the origin is the middle of the floor under the box
  const at = (x, y, z) => [x * c - y * s, -(x * s + y * c) * SIN - z * COS];
  const top = (nx, ny) => at(nx - w / 2, h / 2 - ny, H);
  const box = { x: 0, y: 0, w, h, s: 100 };
  const bc = bowCenter(box, gift.ribbon.style), bow = top(bc.x, bc.y);
  const S = bowSize(box);
  const pts = [];
  for (const x of [-w / 2, w / 2]) for (const y of [-h / 2, h / 2]) for (const z of [0, H]) pts.push(at(x, y, z));
  if (gift.ribbon.style !== 'none') pts.push([bow[0], bow[1] - S * 1.1]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  return {
    box, H, c, s, at, bow, S, left: yaw > 0,
    x0: Math.min(...xs) - PAD.l, x1: Math.max(...xs) + PAD.r,
    y0: Math.min(...ys) - PAD.t, y1: Math.max(...ys) + PAD.b
  };
}

// Height of the picture when it is cw wide.
export function solidHeight(cw, gift, yaw) {
  const g = solid(gift, yaw);
  return cw * (g.y1 - g.y0) / (g.x1 - g.x0);
}

const poly = pts => { const p = new Path2D(); pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return p; };

function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = list => {
    const out = [];
    for (const q of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return half(p).concat(half(p.reverse()));
}

// Only the blurred shadow of a shape: the shape itself is drawn far outside the canvas.
// (Canvas shadows ignore the transform, so offset and blur are converted to device pixels;
// ctx.filter would be simpler but Safari does not have it.)
function softShape(ctx, pts, blur, color) {
  const m = ctx.getTransform(), k = Math.hypot(m.a, m.b), far = 4000;
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * k;
  ctx.shadowOffsetX = far * k;
  ctx.fillStyle = '#000';
  ctx.fill(poly(pts.map(p => [p[0] - far, p[1]])));
  ctx.restore();
}

function drawFloorShadow(ctx, g) {
  const { w, h } = g.box;
  const foot = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => g.at(x, y, 0));
  // cast away from the light: to the right, and a little back
  const dx = g.H * 0.2, dy = -g.H * 0.05;
  softShape(ctx, hull(foot.concat(foot.map(p => [p[0] + dx, p[1] + dy]))), 11, 'rgba(74,46,22,.4)');
  softShape(ctx, foot.map(p => [p[0], p[1] + 1.5]), 4.5, 'rgba(58,34,16,.55)');   // where it touches
}

// One face. o, u, v: where the net points (0,0), (1,0), (0,1) land; rect: its part of the net;
// normal: in view space (right, away, up).
function drawFace(ctx, g, gift, { o, u, v, rect, normal }) {
  const { box, H } = g;
  const [x, y, w, h] = rect;
  ctx.save();
  ctx.transform(u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]);
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  drawPaper(ctx, gift, { x: -H, y: 0, w: box.w + H * 2, h: box.h + H, s: 100, ox: 0, oy: 0 }, false);
  drawBands(ctx, box, gift.ribbon, 0, H);
  drawStickers(ctx, gift, box);
  // light: a face turned away from it is darker, and walls get darker towards the floor
  const lit = normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2];
  ctx.fillStyle = `rgba(48,18,20,${Math.max(0, (0.76 - lit) * 0.56)})`;
  ctx.fillRect(x, y, w, h);
  const grad = (x0, y0, x1, y1, from, to) => {
    const q = ctx.createLinearGradient(x0, y0, x1, y1);
    q.addColorStop(0, from); q.addColorStop(1, to);
    ctx.fillStyle = q; ctx.fillRect(x, y, w, h);
  };
  if (normal[2]) grad(0, 0, box.w, box.h, 'rgba(255,255,255,.24)', 'rgba(255,255,255,.02)');
  else if (y >= box.h) grad(0, box.h + H * 0.35, 0, box.h + H, 'rgba(48,18,20,0)', 'rgba(48,18,20,.26)');
  else { const e = x < 0 ? 0 : box.w, d = x < 0 ? -1 : 1; grad(e + d * H * 0.35, 0, e + d * H, 0, 'rgba(48,18,20,0)', 'rgba(48,18,20,.26)'); }
  ctx.restore();
}

// The gift, filling a cw px wide picture (solidHeight px high) with its top left at 0, 0.
export function drawSolidGift(ctx, gift, cw, yaw) {
  const g = solid(gift, yaw);
  const { box, H, at, c, s } = g, { w, h } = box;
  const top = (nx, ny) => at(nx - w / 2, h / 2 - ny, H);
  const k = cw / (g.x1 - g.x0);
  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-g.x0, -g.y0);
  drawFloorShadow(ctx, g);

  const o = top(0, 0), u = top(1, 0), v = top(0, 1);
  const down = p => [p[0], p[1] + COS];           // one unit down a wall
  const lidLeft = top(0, 0), lidRight = top(w, 0), lidFront = top(0, h);
  // front wall: net y runs down it from the lid's near edge
  const fo = [lidFront[0], lidFront[1] - h * COS];
  drawFace(ctx, g, gift, { o: fo, u: [fo[0] + u[0] - o[0], fo[1] + u[1] - o[1]], v: down(fo), rect: [0, h, w, H], normal: [s, -c, 0] });
  // side wall: net x runs down it, outwards from the lid's side edge
  const so = g.left ? lidLeft : [lidRight[0], lidRight[1] - w * COS];
  const across = g.left ? [so[0], so[1] - COS] : down(so);
  drawFace(ctx, g, gift, { o: so, u: across, v: [so[0] + v[0] - o[0], so[1] + v[1] - o[1]],
    rect: g.left ? [-H, 0, H, h] : [w, 0, H, h], normal: g.left ? [-c, -s, 0] : [c, s, 0] });
  drawFace(ctx, g, gift, { o, u, v, rect: [0, 0, w, h], normal: [0, 0, 1] });

  // folded paper catches the light along the lid's near edges; the walls meet in a soft crease
  const corner = g.left ? top(0, h) : top(w, h);
  const farSide = g.left ? top(0, 0) : top(w, 0), farFront = g.left ? top(w, h) : top(0, h);
  const line = (pts, color, lw) => {
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
  };
  line([farSide, corner, farFront], 'rgba(255,255,255,.42)', 1.4);
  line([corner, [corner[0], corner[1] + H * COS]], 'rgba(255,255,255,.16)', 1.2);

  if (gift.ribbon.style !== 'none') {
    // the tails lie on the lid, the loops stand up from it
    ctx.save();
    ctx.transform(u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]);
    drawBow(ctx, box, gift.ribbon, 0, null, 1, 'tails');
    ctx.restore();
    const { bow, S } = g;
    const ring = [...Array(20).keys()].map(i => { const a = i * Math.PI / 10; return [bow[0] + S * 0.12 + Math.cos(a) * S * 0.95, bow[1] + S * 0.1 + Math.sin(a) * S * 0.3]; });
    softShape(ctx, ring, 7, 'rgba(48,18,20,.42)');
    ctx.save();
    ctx.translate(bow[0], bow[1] - S * 0.12);
    ctx.rotate(Math.atan2(u[1] - o[1], u[0] - o[0]) * 0.45);   // leans with the ribbon under it
    const bc = bowCenter(box, gift.ribbon.style);
    ctx.scale(1.08, 1.04);
    ctx.translate(-bc.x, -bc.y);
    drawBow(ctx, box, gift.ribbon, 0, null, 1, 'loops');
    ctx.restore();
  }
  ctx.restore();
}
