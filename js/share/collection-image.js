// The picture of someone's collected gifts, 1080×1920 (9:16). The gifts themselves are stacked
// into a Christmas tree, standing in the snow between two gifts still wrapped, with a small QR
// tag that leads to the home page. Works for one gift or all of them. The title, the tree and
// the tag stay clear of the top and bottom strips that Stories cover with their own controls.

import { drawQR } from './qr-art.js';
import { t } from '../i18n/index.js';
import { giftSrc } from '../data/gifts.js';
import { mulberry32 } from '../core/util.js';
import { roundRectPath } from '../core/canvas.js';
import { loadImage } from '../gift/images.js';
import { fitCanvas } from '../gift/draw.js';
import { drawSolidGift, solidHeight } from '../gift/solid.js';
import { artImages, hollyCorner, loadArt } from './art.js';
import { loadPaper, star, treeStar, resetStory } from './story.js';
import { baseUrl } from './link.js';

const W = 1080, H = 1920;
const INK = '#26211c', RED = '#97302f', GOLD = '#d9a12f';
const TREE = { top: 590, bottom: 1376, width: 920 };
const SERIF = '"Noto Serif SC", "Songti SC", "Source Han Serif SC", serif';
const SANS = '-apple-system, "PingFang SC", "Noto Sans SC", sans-serif';

// How many gifts go in each row, top first: rows widen evenly towards the bottom.
export function treeRows(n) {
  if (n <= 2) return [n];
  let R = 2;
  while (R * (R + 1) / 2 < n) R += 1;
  const rows = [...Array(R).keys()].map(i => i + 1);
  // places left over (always fewer than R): drop the row of exactly that size, but keep the tip
  const extra = R * (R + 1) / 2 - n;
  if (extra === 1) rows[R - 1] -= 1; else if (extra > 1) rows.splice(extra - 1, 1);
  return rows;
}

// Where each gift stands: { gift, x, y (its foot), w, h }, back (top) rows first.
export function treeLayout(gifts) {
  const rows = treeRows(gifts.length);
  const most = Math.max(...rows), R = rows.length;
  const treeH = TREE.bottom - TREE.top;
  // rows overlap by about a third, neighbours by a little, so it reads as one full tree
  const size = Math.min(gifts.length === 1 ? 640 : 460, treeH / (1 + (R - 1) * 0.68), TREE.width / (1 + (most - 1) * 0.86));
  const stepY = R > 1 ? Math.min(size * 0.86, (treeH - size) / (R - 1)) : 0;
  const stepX = most > 1 ? Math.min(size * 1.0, (TREE.width - size) / (most - 1)) : 0;
  const out = [];
  let k = 0;
  rows.forEach((count, r) => {
    const y = TREE.bottom - (R - 1 - r) * stepY;
    for (let i = 0; i < count; i += 1) {
      const gift = gifts[k]; k += 1;
      const w = Math.min(size * 1.12, size * 0.98 * Math.sqrt(gift.a)), h = w / gift.a;
      const mid = (count - 1) / 2;
      out.push({ gift, x: W / 2 + (i - mid) * stepX, y: y + (count > 2 ? -Math.abs(i - mid) / mid * size * 0.05 : 0), w, h });
    }
  });
  return out;
}

export function snowflake(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i += 1) {
    const a = i * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    ctx.moveTo(x, y); ctx.lineTo(x + c * r, y + s * r);
    for (const d of [-0.7, 0.7]) { ctx.moveTo(x + c * r * 0.58, y + s * r * 0.58); ctx.lineTo(x + c * r * 0.58 + Math.cos(a + d) * r * 0.34, y + s * r * 0.58 + Math.sin(a + d) * r * 0.34); }
  }
  ctx.stroke();
}

function ground(ctx, y, bow, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, y + bow); ctx.bezierCurveTo(W * 0.28, y - bow, W * 0.62, y - bow * 0.4, W, y + bow * 0.7);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
}

function oval(ctx, x, y, rx, ry, a) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(84,58,30,${a})`); g.addColorStop(0.5, `rgba(84,58,30,${a * 0.5})`); g.addColorStop(1, 'rgba(84,58,30,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// "今年圣诞，我收到了" over a big count. The count sits in a line of text: "12 种礼物".
function title(ctx, n) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `500 42px ${SERIF}`;
  ctx.fillText(t('collection.imageLead'), W / 2, 322);
  const num = String(n), unit = t('collection.imageUnit');
  const numFont = `700 138px ${SERIF}`, unitFont = `700 64px ${SERIF}`;
  ctx.font = numFont; const nw = ctx.measureText(num).width;
  ctx.font = unitFont; const uw = ctx.measureText(unit).width;
  const x = W / 2 - (nw + 22 + uw) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = RED;
  ctx.font = numFont; ctx.fillText(num, x, 458);
  ctx.font = unitFont; ctx.fillText(unit, x + nw + 22, 454);
}

// a kraft tag lying on the snow: the code on the left, a line of words beside it
export function tag(ctx, url, cy, paper, l1, l2) {
  const size = 168;
  ctx.font = `600 36px ${SANS}`; let tw = ctx.measureText(l1).width;
  ctx.font = `400 28px ${SANS}`; tw = Math.max(tw, ctx.measureText(l2).width);
  const w = 26 + size + 30 + tw + 44, h = size + 44;
  ctx.save();
  ctx.translate(W / 2, cy);
  const x = -w / 2, y = -h / 2, p = new Path2D();
  roundRectPath(p, x, y, w, h, 22);
  ctx.save();
  ctx.shadowColor = 'rgba(60,32,10,.26)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 9;
  ctx.fillStyle = '#dcbf97'; ctx.fill(p);
  ctx.restore();
  if (paper) {
    ctx.save(); ctx.clip(p); ctx.globalAlpha = 0.3;
    ctx.fillStyle = ctx.createPattern(paper, 'repeat'); ctx.fillRect(x, y, w, h);
    ctx.restore();
  }
  const qx = x + 22, qy = -size / 2;
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath(); roundRectPath(ctx, qx, qy, size, size, 12); ctx.fill();
  drawQR(ctx, url, qx, qy, size, { rich: false, quiet: 2 });
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.font = `600 36px ${SANS}`; ctx.fillText(l1, qx + size + 30, -8);
  ctx.fillStyle = 'rgba(38,33,28,.72)';
  ctx.font = `400 28px ${SANS}`; ctx.fillText(l2, qx + size + 30, 38);
  ctx.restore();
}

export async function drawCollection(canvas, gifts) {
  resetStory(canvas);
  const words = ['imageLead', 'imageUnit', 'scan1', 'scan2'].map(k => t(`collection.${k}`)).join('') + '0123456789';
  const [paper, , ...imgs] = await Promise.all([
    loadPaper(), loadArt(),
    ...gifts.map(g => loadImage(giftSrc(g.id))),
    ...[`500 42px "Noto Serif SC"`, `700 138px "Noto Serif SC"`].map(f => document.fonts.load(f, words).catch(() => {}))
  ]);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // warm paper, with a glow behind the tree
  const bg = ctx.createRadialGradient(W / 2, 900, 80, W / 2, 940, 1180);
  bg.addColorStop(0, '#fffaf0'); bg.addColorStop(0.5, '#f7eedf'); bg.addColorStop(1, '#e9dcc7');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const rnd = mulberry32(2026);
  ctx.fillStyle = 'rgba(120,96,60,.06)';
  for (let i = 0; i < 2600; i += 1) ctx.fillRect(rnd() * W, rnd() * H, 1.6, 1.6);

  const spots = treeLayout(gifts);
  const top = Math.min(...spots.map(s => s.y - s.h));
  const half = r => Math.max(...spots.filter(s => Math.abs(s.y - r) < 220).map(s => Math.abs(s.x - W / 2) + s.w / 2), 0);

  // gold flakes and stars falling around the tree, never behind it
  ctx.lineCap = 'round';
  const flakes = [];
  for (let i = 0; flakes.length < 20 && i < 600; i += 1) {
    const x = 50 + rnd() * (W - 100), y = 130 + rnd() * 1080, r = 10 + rnd() * 17;
    if (y < 490 && Math.abs(x - W / 2) < 330) continue;
    if (y < 230 && Math.abs(x - W / 2) > 300) continue;             // the holly
    if (flakes.some(f => Math.hypot(f[0] - x, f[1] - y) < 95)) continue;
    if (Math.abs(x - W / 2) < Math.max(half(y), 130) + 60) continue;
    ctx.globalAlpha = 0.35 + rnd() * 0.4;
    if (flakes.length % 3) { ctx.strokeStyle = GOLD; ctx.lineWidth = 2.6; snowflake(ctx, x, y, r); } else star(ctx, x, y, r * 1.7, GOLD);
    flakes.push([x, y]);
  }
  ctx.globalAlpha = 1;
  hollyCorner(ctx, 40, 44, 160, -1);
  hollyCorner(ctx, W - 40, 44, 160, 1);

  // snow
  ground(ctx, 1282, 34, '#efe3cf');
  ground(ctx, 1442, 26, '#fbf5ea');

  title(ctx, gifts.length);

  // the tree
  const base = spots.filter(s => s.y > TREE.bottom - 60);
  const baseHalf = Math.max(...base.map(s => Math.abs(s.x - W / 2) + s.w / 2));
  oval(ctx, W / 2, TREE.bottom + 4, baseHalf * 1.15, 44, 0.34);

  // two gifts still wrapped, one on each side, where there is room for them
  const box = (item, p, c, r, yaw, cw, x, y) => {
    const g = { item, paper: { p, c }, ribbon: { style: 'cross', c: r }, stickers: [] }, ch = solidHeight(cw, g, yaw);
    const cv = document.createElement('canvas');
    drawSolidGift(fitCanvas(cv, cw, ch), g, cw, yaw);
    ctx.drawImage(cv, x - cw / 2, y - ch, cw, ch);
  };
  const room = W / 2 - baseHalf;
  if (room > 190) {
    const cw = Math.min(230, room - 40);
    box('penguin', 'dots', 0, 'gold', -33, cw, Math.max(cw / 2 + 24, W / 2 - baseHalf - cw * 0.52), TREE.bottom + 46);
    box('toast', 'stars', 0, 'red', 30, cw * 0.88, Math.min(W - cw / 2 - 16, W / 2 + baseHalf + cw * 0.5), TREE.bottom + 38);
  }

  const size = Math.max(...spots.map(s => s.w));
  spots.forEach((s, i) => {
    const img = imgs[i];
    if (!img) return;
    ctx.save();
    ctx.shadowColor = 'rgba(70,42,18,.3)'; ctx.shadowBlur = size * 0.09; ctx.shadowOffsetY = size * 0.035;
    ctx.drawImage(img, s.x - s.w / 2, s.y - s.h, s.w, s.h);
    ctx.restore();
  });
  ctx.save();
  ctx.shadowColor = 'rgba(217,161,47,.55)'; ctx.shadowBlur = 34;
  treeStar(ctx, W / 2, top - 38, 108);
  ctx.restore();

  tag(ctx, baseUrl(), 1552, paper, t('collection.scan1'), t('collection.scan2'));
  // small company at the very bottom, where Stories may cover it
  [['snowman2', 150, 186], ['tree2', W - 150, 232]].forEach(([name, x, h]) => {
    const im = artImages[name];
    if (im) { const w = h * im.width / im.height; oval(ctx, x, 1846, w * 0.62, 12, 0.3); ctx.drawImage(im, x - w / 2, 1850 - h, w, h); }
  });
  return canvas;
}
