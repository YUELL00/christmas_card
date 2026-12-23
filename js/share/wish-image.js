// The wish list as a picture, 1080×1920: a letter to Santa on red paper. Each wish has its gift,
// its name and a handwritten note; a wish in one's own words gets a wrapped mystery box. One wish
// fills the page as well as six. All that matters lies between y 240 and 1680: clear of the
// controls Stories put on top, and inside the 3:4 cover other apps cut from the middle.

import { t } from '../i18n/index.js';
import { giftById, giftSrc } from '../data/gifts.js';
import { mulberry32 } from '../core/util.js';
import { loadImage } from '../gift/images.js';
import { fitCanvas } from '../gift/draw.js';
import { drawSolidGift, solidHeight } from '../gift/solid.js';
import { wrap } from '../gift/special.js';
import { artImages, hollyCorner, loadArt, art } from './art.js';
import { festiveRoom, fairyLights, snowfall } from './festive.js';
import { loadPaper, resetStory } from './story.js';
import { snowflake, tag } from './collection-image.js';
import { baseUrl } from './link.js';

const W = 1080, H = 1920;
const INK = '#33271f', RED = '#a3262c';
const SERIF = '"Noto Serif SC", "Songti SC", "Source Han Serif SC", serif';
const HAND = '"ZCOOL KuaiLe", "Noto Sans SC", "PingFang SC", sans-serif';

// a wish without a picture of its own: a wrapped box, a different one each time
const LOOKS = [['dots', 0, 'gold'], ['stars', 0, 'red'], ['gingham', 0, 'ggreen'], ['snow', 0, 'cream'], ['stripes', 1, 'gold'], ['plaid', 0, 'gold']];
export function wishBox(i, w) {
  const [p, c, r] = LOOKS[i % LOOKS.length];
  const g = { item: 'baubles', paper: { p, c }, ribbon: { style: 'cross', c: r }, stickers: [] }, yaw = i % 2 ? 30 : -32;
  const cv = document.createElement('canvas');
  drawSolidGift(fitCanvas(cv, w, solidHeight(w, g, yaw)), g, w, yaw);
  return cv;
}

function fit(ctx, text, weight, size, family, width, min) {
  do { ctx.font = `${weight} ${size}px ${family}`; size -= 2; } while (ctx.measureText(text).width > width && size >= min);
  return size + 2;
}

function stamp(ctx, x, y, w, h) {      // a postage stamp with a snowman on it
  const p = new Path2D(), r = 7, step = 20;
  p.rect(0, 0, w, h);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(0.07);
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
  const s = c.getContext('2d'); s.scale(2, 2);
  s.fillStyle = '#fffdf7'; s.fill(p);
  s.globalCompositeOperation = 'destination-out';
  for (let i = step / 2; i < w; i += step) for (const e of [0, h]) { s.beginPath(); s.arc(i, e, r, 0, 7); s.fill(); }
  for (let i = step / 2; i < h; i += step) for (const e of [0, w]) { s.beginPath(); s.arc(e, i, r, 0, 7); s.fill(); }
  s.globalCompositeOperation = 'source-over';
  s.fillStyle = '#2f6b4f'; s.fillRect(14, 14, w - 28, h - 28);
  const man = artImages.snowman2;
  if (man) { const mh = h - 54, mw = mh * man.width / man.height; s.drawImage(man, (w - mw) / 2, 28, mw, mh); }
  ctx.shadowColor = 'rgba(60,32,10,.28)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.drawImage(c, 0, 0, w, h);
  ctx.restore();
}

export async function drawWishes(canvas, { name, wishes }) {
  resetStory(canvas);
  const title = name ? t('wish.imageTitleOf', { name: /[\x21-\x7e]$/.test(name) ? `${name} ` : name }) : t('wish.imageTitle');
  const lead = t('wish.imageLead'), end = t('wish.imageEnd');
  const items = wishes.map(w => ({ words: w.item ? giftById(w.item).name : w.text.trim(), note: w.note.trim(), item: w.item }));
  const hand = lead + end + items.map(w => w.note).join(''), print = title + items.map(w => w.words).join('');
  const [paper, , ...imgs] = await Promise.all([
    loadPaper(), loadArt(),
    ...items.map(w => (w.item ? loadImage(giftSrc(w.item)) : null)),
    document.fonts.load(`700 80px "Noto Serif SC"`, print).catch(() => {}),
    document.fonts.load(`400 40px "ZCOOL KuaiLe"`, hand).catch(() => {})
  ]);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // the same festive room as the card's picture
  festiveRoom(ctx, W, H, 1225);
  snowfall(ctx, W, H, 110, 1.5, 4, 0.25, 0.7, 31);
  fairyLights(ctx, W, -14, 3, 5);
  const rnd = mulberry32(1225);

  // the letter: ivory stationery with a fine double gold rule, a little askew
  const LX = 78, LY = 216, LW = W - 156, LH = 1236;
  ctx.save();
  ctx.translate(W / 2, LY + LH / 2); ctx.rotate(-0.011); ctx.translate(-W / 2, -(LY + LH / 2));
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 80; ctx.shadowOffsetY = 30;
  const sheet = ctx.createLinearGradient(LX, LY, LX + LW, LY + LH);
  sheet.addColorStop(0, '#fdf9f1'); sheet.addColorStop(1, '#f3ead9');
  ctx.fillStyle = sheet; ctx.beginPath(); ctx.roundRect(LX, LY, LW, LH, 10); ctx.fill();
  ctx.restore();
  if (paper) {
    ctx.save(); ctx.beginPath(); ctx.roundRect(LX, LY, LW, LH, 10); ctx.clip(); ctx.globalAlpha = 0.14;
    const pat = ctx.createPattern(paper, 'repeat'); if (pat) { ctx.fillStyle = pat; ctx.fillRect(LX, LY, LW, LH); }
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(176,134,58,.75)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.roundRect(LX + 32, LY + 32, LW - 64, LH - 64, 3); ctx.stroke();
  ctx.strokeStyle = 'rgba(176,134,58,.38)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.roundRect(LX + 44, LY + 44, LW - 88, LH - 88, 2); ctx.stroke();

  const L = LX + 84, R = LX + LW - 84;
  stamp(ctx, R - 118, LY + 62, 136, 166);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = INK; fit(ctx, lead, 400, 40, HAND, R - L - 160, 24);
  ctx.fillText(lead, L, LY + 118);
  ctx.fillStyle = RED; fit(ctx, title, 700, 82, SERIF, R - L - 150, 40);
  ctx.fillText(title, L, LY + 222);

  // the wishes
  const top = LY + 268, bottom = LY + LH - 118, n = items.length;
  const rowH = Math.min(n === 1 ? 640 : 330, (bottom - top) / n), y0 = top + (bottom - top - rowH * n) / 2;
  items.forEach((w, i) => {
    const y = y0 + i * rowH, mid = y + rowH / 2;
    let pic = imgs[i];
    if (!w.item) pic = wishBox(i, 400);
    const box = n === 1 ? 430 : Math.min(250, rowH - 22);
    const place = (cx, cy) => {
      if (!pic) return;
      const k = Math.min(box * 1.12 / pic.width, box / pic.height), pw = pic.width * k, ph = pic.height * k;
      ctx.save();
      if (w.item) { ctx.shadowColor = 'rgba(70,42,18,.28)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7; }
      ctx.drawImage(pic, cx - pw / 2, cy - ph / 2, pw, ph);
      ctx.restore();
    };
    if (n === 1) {        // a single wish takes the middle of the page
      place(W / 2, y + 236);
      ctx.textAlign = 'center';
      ctx.fillStyle = INK; fit(ctx, w.words, 700, 74, SERIF, R - L, 34);
      ctx.fillText(w.words, W / 2, y + 540);
      if (w.note) { ctx.fillStyle = RED; fit(ctx, w.note, 400, 46, HAND, R - L, 24); ctx.fillText(w.note, W / 2, y + 616); }
      return;
    }
    const side = Math.min(250, box * 1.12), tx = L + side + 40, tw = R - tx - 70;
    place(L + side / 2, mid);
    ctx.textAlign = 'left';
    const big = Math.min(58, 34 + rowH * 0.09);
    ctx.fillStyle = INK;
    let ws = fit(ctx, w.words, 700, big, SERIF, tw, 32), lines = [w.words];
    if (ctx.measureText(w.words).width > tw) lines = wrap(ctx, w.words, tw).slice(0, 2);
    const ns = Math.min(42, 26 + rowH * 0.06);
    ctx.font = `400 ${ns}px ${HAND}`;
    let notes = w.note ? (ctx.measureText(w.note).width > tw * 1.35 && rowH > 170 ? wrap(ctx, w.note, tw).slice(0, 2) : [w.note]) : [];
    const total = lines.length * ws * 1.16 + notes.length * ns * 1.28;
    let ty = mid - total / 2;
    ctx.font = `700 ${ws}px ${SERIF}`;
    lines.forEach(l => { ctx.fillText(l, tx, ty + ws * 0.92, tw); ty += ws * 1.16; });
    ctx.fillStyle = RED;
    notes.forEach(l => { fit(ctx, l, 400, ns, HAND, tw, 20); ctx.fillText(l, tx, ty + ns, tw); ty += ns * 1.28; });
    // still open: a hand-drawn box waiting for its tick
    const q = Math.min(44, rowH * 0.3), qx = R - q, qy = mid - q / 2;
    ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(qx + 1, qy + 2); ctx.lineTo(qx + q, qy - 1); ctx.lineTo(qx + q - 2, qy + q); ctx.lineTo(qx - 1, qy + q - 2); ctx.closePath(); ctx.stroke();
    if (i < n - 1) { ctx.strokeStyle = 'rgba(168,121,53,.34)'; ctx.lineWidth = 2; ctx.setLineDash([2, 10]); ctx.beginPath(); ctx.moveTo(L, y + rowH); ctx.lineTo(R, y + rowH); ctx.stroke(); ctx.setLineDash([]); }
  });
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(51,39,31,.72)';
  fit(ctx, end, 400, 36, HAND, R - L, 22);
  ctx.fillText(end, W / 2, LY + LH - 66);
  art(ctx, 'holly-cluster6', LX + 60, LY + 20, 240, -0.12);
  ctx.restore();
  art(ctx, 'gift4', 150, H - 250, 230, -0.05);
  art(ctx, 'gift5', W - 150, H - 240, 220, 0.06);

  tag(ctx, baseUrl(), 1572, paper, t('wish.scan1'), t('wish.scan2'));
  return canvas;
}
