// Gifts whose picture depends on what the sender put in: the coupon (兑换券: its note is printed
// on it) and the instant photo (拍立得: gift.photo, gift/photo.js; its name is written on the frame).
// giftPicture() returns something drawable for any gift: these two composed on a canvas, every
// other gift its ordinary picture. The pictures in assets/gifts/ (coupon, polaroid) were made
// with the same drawing code, for the picker, the collection and its image.

import { t } from '../i18n/index.js';
import { giftSrc } from '../data/gifts.js';
import { hashString, mulberry32 } from '../core/util.js';
import { getImage, imageChanged } from './images.js';
import { drawBow } from './ribbon.js';
import { decodePhoto, encodePhoto, PHOTO_SIZE } from './photo.js';

export const isCoupon = gift => gift.item === 'coupon';
export const isPolaroid = gift => gift.item === 'polaroid';
const SAMPLE = 'assets/gifts/polaroid-sample.webp';     // in the frame until there is a photo
const HAND = '"ZCOOL KuaiLe", "Noto Sans SC", "PingFang SC", sans-serif';
const SERIF = '"Noto Serif SC", "Songti SC", serif';
const INK = '#3a2c22', RED = '#b5262d';

const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export const bytesToText = bytes => { let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s); };
export const textToBytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

// ---------------- text ----------------
// Webfonts arrive in pieces (a file per group of characters): ask for these, redraw when they come.
const asked = new Set();
function needFont(font, text) {
  const key = `${font}|${text}`;
  if (!text || asked.has(key)) return;
  asked.add(key);
  if (document.fonts.check(font, text)) return;
  document.fonts.load(font, text).then(f => { if (f.length) { cache.clear(); imageChanged(); } }).catch(() => {});
}

// Lines of at most `width`: Chinese breaks anywhere, Latin words stay whole when they fit.
export function wrap(ctx, text, width) {
  const lines = [];
  let line = '';
  for (const part of text.match(/[A-Za-z0-9'’.,!?&-]+|\s+|[^\s]/gu) || []) {
    if (ctx.measureText(line + part).width <= width) { line += part; continue; }
    if (/^[，。！？、；：）」』”…]$/u.test(part)) { line += part; continue; }      // punctuation hangs
    if (line.trim()) lines.push(line.trim());
    line = '';
    for (const ch of part.trim()) { if (line && ctx.measureText(line + ch).width > width) { lines.push(line); line = ''; } line += ch; }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

function redBow(ctx, x, y, size, angle = 0) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  const box = { x: -size / 2, y: -size * 0.4, w: size, h: size };
  drawBow(ctx, box, { style: 'cross', c: 'red' });
  ctx.restore();
}

// ---------------- the coupon ----------------
function ticketPath(w, h, r, stub) {      // rounded corners, a bite top and bottom where it tears
  const p = new Path2D(), n = 15;
  p.moveTo(r, 0); p.lineTo(stub - n, 0); p.arc(stub, 0, n, Math.PI, 0, true); p.lineTo(w - r, 0); p.quadraticCurveTo(w, 0, w, r);
  p.lineTo(w, h - r); p.quadraticCurveTo(w, h, w - r, h); p.lineTo(stub + n, h); p.arc(stub, h, n, 0, Math.PI, true); p.lineTo(r, h);
  p.quadraticCurveTo(0, h, 0, h - r); p.lineTo(0, r); p.quadraticCurveTo(0, 0, r, 0); p.closePath();
  return p;
}
function drawCoupon(title, text) {
  const c = canvasOf(1024, 740), ctx = c.getContext('2d');
  const w = 900, h = 500, stub = 176;
  const p = ticketPath(w, h, 30, stub);
  ctx.translate(512, 420);
  // a second ticket peeps out from behind
  ctx.save(); ctx.rotate(0.045); ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(60,30,12,.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#cf4a45'; ctx.fill(p); ctx.restore();
  ctx.rotate(-0.045); ctx.translate(-w / 2, -h / 2);
  ctx.save(); ctx.shadowColor = 'rgba(60,30,12,.34)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12; ctx.fillStyle = '#fdf5e4'; ctx.fill(p); ctx.restore();
  ctx.save(); ctx.clip(p);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(1, '#f6e8cd'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const s = ctx.createLinearGradient(0, 0, stub, h);
  s.addColorStop(0, '#c9363a'); s.addColorStop(1, '#a3222a'); ctx.fillStyle = s; ctx.fillRect(0, 0, stub, h);
  const rnd = mulberry32(11);
  for (let i = 0; i < 1800; i += 1) { ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(110,70,30,.05)'; ctx.fillRect(rnd() * w, rnd() * h, 2, 2); }
  ctx.restore();
  // perforation, inner frame
  ctx.strokeStyle = 'rgba(120,60,30,.4)'; ctx.lineWidth = 4; ctx.setLineDash([4, 13]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(stub, 28); ctx.lineTo(stub, h - 28); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(181,38,45,.75)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(stub + 26, 26, w - stub - 52, h - 52, 14); ctx.stroke();
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(stub + 35, 35, w - stub - 70, h - 70, 9); ctx.stroke();
  // the stub: a little tree
  ctx.fillStyle = '#fbe9c6';
  ctx.save(); ctx.translate(stub / 2, h / 2 + 8);
  ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(37, -28); ctx.lineTo(19, -28); ctx.lineTo(50, 20); ctx.lineTo(24, 20); ctx.lineTo(60, 72); ctx.lineTo(-60, 72); ctx.lineTo(-24, 20); ctx.lineTo(-50, 20); ctx.lineTo(-19, -28); ctx.lineTo(-37, -28); ctx.closePath(); ctx.fill();
  ctx.fillRect(-11, 72, 22, 26);
  ctx.translate(0, -98); ctx.beginPath(); for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 9 : 21; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill();
  ctx.restore();
  // the words
  const cx = stub + (w - stub) / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = RED;
  const titleFont = `700 46px ${SERIF}`; needFont(titleFont, title);
  let ts = 46; ctx.font = titleFont;
  while (ctx.measureText(title).width > 420 && ts > 26) { ts -= 2; ctx.font = `700 ${ts}px ${SERIF}`; }
  ctx.fillText(title, cx, 100);
  const tw = ctx.measureText(title).width / 2 + 26;
  ctx.strokeStyle = 'rgba(181,38,45,.6)'; ctx.lineWidth = 2.4;
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + d * tw, 100); ctx.lineTo(cx + d * (tw + 62), 100); ctx.stroke(); }
  ctx.fillStyle = INK;
  needFont(`400 60px ${HAND}`, text);
  let size = 92, lines = [];
  const maxW = w - stub - 120, maxH = 262;
  for (; size > 34; size -= 4) { ctx.font = `400 ${size}px ${HAND}`; lines = wrap(ctx, text, maxW); if (lines.length * size * 1.26 <= maxH) break; }
  lines.forEach((l, i) => ctx.fillText(l, cx, 284 + (i - (lines.length - 1) / 2) * size * 1.26, maxW + size));
  ctx.fillStyle = 'rgba(58,44,34,.62)'; ctx.font = `500 22px ${SERIF}`;
  ctx.fillText('MERRY CHRISTMAS', cx, h - 62);
  redBow(ctx, stub * 0.5, 6, 330, -0.12);
  return c;
}

// ---------------- the instant photo ----------------
const photos = new Map();
function photoCanvas(photo) {
  if (photos.has(photo)) return photos.get(photo);
  let c = null;
  try {
    const px = decodePhoto(textToBytes(photo));
    c = canvasOf(PHOTO_SIZE, PHOTO_SIZE);
    c.getContext('2d').putImageData(new ImageData(px, PHOTO_SIZE, PHOTO_SIZE), 0, 0);
  } catch (_) {}
  photos.set(photo, c);
  return c;
}

function drawPolaroid(gift, picture, blank) {
  const c = canvasOf(880, 1024), ctx = c.getContext('2d');
  const w = 750, h = 884, m = 46, P = w - m * 2;
  ctx.translate(466, 548); ctx.rotate(-0.035); ctx.translate(-w / 2, -h / 2);
  const frame = new Path2D(); frame.roundRect(0, 0, w, h, 12);
  ctx.save(); ctx.shadowColor = 'rgba(60,30,12,.34)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14; ctx.fillStyle = '#fdfaf3'; ctx.fill(frame); ctx.restore();
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#fffefa'); g.addColorStop(1, '#f1eadc');
  ctx.fillStyle = g; ctx.fill(frame);
  ctx.strokeStyle = 'rgba(120,90,50,.16)'; ctx.lineWidth = 2; ctx.stroke(frame);
  ctx.save();
  ctx.translate(m, m + 6);
  ctx.beginPath(); ctx.rect(0, 0, P, P); ctx.clip();
  // the empty film: what shows before the photo has developed, or when it is not in this link
  const f = ctx.createLinearGradient(0, 0, P, P); f.addColorStop(0, '#5d6a63'); f.addColorStop(0.5, '#464f4c'); f.addColorStop(1, '#574a40');
  ctx.fillStyle = f; ctx.fillRect(0, 0, P, P);
  if (picture && !blank) {
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(picture, 0, 0, P, P);
    // film: a little grain and darker corners, which also hide how small the photo is
    const rnd = mulberry32(hashString(gift.photo || 'x'));
    for (let i = 0; i < 26000; i += 1) { ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,250,235,.07)' : 'rgba(20,10,10,.07)'; ctx.fillRect(rnd() * P, rnd() * P, 2.4, 2.4); }
    const v = ctx.createRadialGradient(P / 2, P / 2, P * 0.42, P / 2, P / 2, P * 0.78); v.addColorStop(0, 'rgba(40,16,8,0)'); v.addColorStop(1, 'rgba(40,16,8,.3)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, P, P);
  } else if (gift.photoAway && !blank) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(253,246,232,.92)';
    const a = t('photo.away1'), b = t('photo.away2');
    needFont(`400 50px ${HAND}`, a + b);
    ctx.font = `400 54px ${HAND}`; ctx.fillText(a, P / 2, P / 2 - 40, P - 60);
    ctx.font = `400 40px ${HAND}`; ctx.fillText(b, P / 2, P / 2 + 40, P - 60);
  }
  ctx.strokeStyle = 'rgba(40,24,12,.35)'; ctx.lineWidth = 5; ctx.strokeRect(0, 0, P, P);
  const shine = ctx.createLinearGradient(0, 0, P, P * 0.8);
  shine.addColorStop(0, 'rgba(255,255,255,.2)'); shine.addColorStop(0.32, 'rgba(255,255,255,.04)'); shine.addColorStop(0.33, 'rgba(255,255,255,0)');
  ctx.fillStyle = shine; ctx.fillRect(0, 0, P, P);
  ctx.restore();
  const words = gift.name.trim();
  if (words) {
    needFont(`400 60px ${HAND}`, words);
    ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let s = 72; do { ctx.font = `400 ${s}px ${HAND}`; s -= 3; } while (ctx.measureText(words).width > P - 20 && s > 30);
    ctx.fillText(words, w / 2, m + P + (h - m - P) / 2 + 6);
  }
  redBow(ctx, 44, 34, 236, -0.5);      // on the corner, clear of faces
  return c;
}

// ---------------- the picture of any gift ----------------
const cache = new Map();
// blank: the instant photo before it has developed (gift/unwrap.js fades from this to the photo)
export function giftPicture(gift, { blank = false } = {}) {
  if (!isCoupon(gift) && !isPolaroid(gift)) return getImage(giftSrc(gift.item));
  const key = [gift.item, gift.name, isCoupon(gift) ? gift.note : '', isPolaroid(gift) ? gift.photo || '' : '', gift.photoAway ? 1 : 0, blank ? 1 : 0].join('|');
  let c = cache.get(key);
  if (c) return c;
  if (isCoupon(gift)) c = drawCoupon(gift.name.trim() || t('coupon.title'), gift.note.trim() || t('coupon.blank'));
  else {
    const photo = gift.photo ? photoCanvas(gift.photo) : null;
    const picture = photo || (gift.photoAway ? null : getImage(SAMPLE));
    if (!picture && !gift.photoAway && !blank) return null;       // still loading; redrawn when it is there
    c = drawPolaroid(gift, picture, blank);
  }
  if (cache.size > 16) cache.delete(cache.keys().next().value);
  cache.set(key, c);
  return c;
}

// ---------------- from the phone's album to gift.photo ----------------
// The middle square of the picture (a little higher up in tall ones, where faces are).
export async function photoFromFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, bad) => { img.onload = ok; img.onerror = () => bad(new Error('unreadable')); img.src = url; });
    const W = img.naturalWidth, H = img.naturalHeight, s = Math.min(W, H);
    if (!s) throw new Error('empty');
    let size = Math.max(PHOTO_SIZE, Math.min(1536, s));
    size = PHOTO_SIZE * 2 ** Math.floor(Math.log2(size / PHOTO_SIZE));
    let c = canvasOf(size, size), ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (W - s) / 2, (H - s) * 0.35, s, s, 0, 0, size, size);
    while (size > PHOTO_SIZE) {      // halve step by step: one big jump would look jagged
      size /= 2;
      const n = canvasOf(size, size); const x = n.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, size, size); c = n; ctx = x;
    }
    return bytesToText(encodePhoto(ctx.getImageData(0, 0, PHOTO_SIZE, PHOTO_SIZE).data));
  } finally { URL.revokeObjectURL(url); }
}
