// The share image, 1080×1920 (9:16, made for Instagram Stories). It shows the card itself,
// without giving it away: the person's own tree, in its own colours and shape, mostly hidden
// under torn kraft strips (one corner peeled back), their gifts still wrapped, and the QR code as
// a gift tag tied on with a ribbon. Drawn from what is on the card right now.

import { copyText, shareMessage } from './deliver.js';
import { t } from '../i18n/index.js';
import { poster } from '../core/dom.js';
import { app } from '../core/state.js';
import { hashString, mulberry32 } from '../core/util.js';
import { roundRectPath } from '../core/canvas.js';
import { toName, fromName } from '../editor/settings.js';
import { cardWord } from '../card/words.js';
import { fitCanvas } from '../gift/draw.js';
import { drawGiftOf, giftHeight, giftPictureSrc } from '../gift/pile.js';
import { loadImage } from '../gift/images.js';
import { skinById, skinSrc } from '../skins/skins.js';
import { frontPaintings, whenPainted } from '../skins/words.js';
import { hollyCorner, loadArt, art } from './art.js';
import { drawQR } from './qr-art.js';
import { festiveRoom, fairyLights, snowfall } from './festive.js';
import { snowSceneImage } from '../card/scene.js';
import { qrUrl } from './link.js';

const W = 1080, H = 1920;
const INK = '#26211c', RED = '#97302f', GOLD = '#d9a12f';
const qrcode = window.qrcode;

let paperImg = null;
export const loadPaper = () => paperImg ? Promise.resolve(paperImg) : new Promise(resolve => {
  const img = new Image();
  img.onload = () => { paperImg = img; resolve(img); };
  img.onerror = () => resolve(null);
  img.src = 'assets/paper-texture.webp';
});

// ---------------- the tree, read off the card ----------------
function treeGlyphs() {
  const rows = [...poster.querySelectorAll('#rows .tree-row')].map(row => {
    const glyphs = [...row.querySelectorAll('.glyph')].map(g => {
      const r = g.getBoundingClientRect();
      const cs = getComputedStyle(g);
      return { text: g.textContent, r, color: cs.color, font: `${cs.fontWeight} 100px ${cs.fontFamily}` };
    }).filter(g => g.r.width > 0);
    return glyphs;
  }).filter(r => r.length);
  const trunkEl = poster.querySelector('#treeTrunk .trunk-copy');
  let trunk = null;
  if (trunkEl && trunkEl.textContent.trim()) {
    const cs = getComputedStyle(trunkEl);
    trunk = { text: trunkEl.textContent, r: trunkEl.getBoundingClientRect(), color: cs.color, font: `${cs.fontWeight} 100px ${cs.fontFamily}` };
  }
  return { rows, trunk };
}

const unionRect = rects => {
  const l = Math.min(...rects.map(r => r.left)), tp = Math.min(...rects.map(r => r.top));
  const rt = Math.max(...rects.map(r => r.right)), b = Math.max(...rects.map(r => r.bottom));
  return { left: l, top: tp, right: rt, bottom: b, width: rt - l, height: b - tp };
};

// one glyph stretched into its box (the card's letter width / height settings come along)
function drawGlyph(ctx, g, map) {
  const x = map.x(g.r.left), y = map.y(g.r.top), w = g.r.width * map.k, h = g.r.height * map.k;
  ctx.save();
  ctx.font = g.font;
  ctx.fillStyle = g.color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const mw = Math.max(1, ctx.measureText(g.text).width);
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(w / mw, h / 84);
  ctx.fillText(g.text, 0, 4);
  ctx.restore();
}

// Which two rows are torn open, and at which end: never neighbours, and those whose end words the rows
// above and below cover least (the rows of a tree overlap a little).
// big: rather a line of large characters (a look's letters are worth seeing)
function tornEnds(rows, strips, over, big = false) {
  const all = [];
  rows.forEach((row, i) => {
    const gl = row.slice().sort((a, b) => a.r.left - b.r.left);
    for (const left of [true, false]) {
      const side = left ? gl : gl.slice().reverse();
      // one character; letters say nothing alone, so a few of them
      const latin = /^[\u0000-\u024f]$/.test(side[0].text);
      let n = 1;
      while (n < gl.length - 1 && unionRect(side.slice(0, n).map(g => g.r)).width < strips[i].width * (latin ? 0.3 : 0.18)) n += 1;
      const glyphs = side.slice(0, n), u = unionRect(glyphs.map(g => g.r));
      let covered = 0;
      strips.forEach((s, j) => {
        if (j === i) return;
        const w = Math.min(u.right, s.right) - Math.max(u.left, s.left), h = Math.min(u.bottom, s.bottom + over) - Math.max(u.top, s.top - over);
        if (w > 0 && h > 0) covered += w * h;
      });
      const whole = n >= gl.length ? 0.5 : 0;             // some paper should be left on the row
      all.push({ row: i, left, glyphs, cost: (big ? 0.2 : 1) * covered / (u.width * u.height) + whole - (big ? Math.min(0.9, u.height / 60) : Math.min(0.25, u.height / 400)) });
    }
  });
  let best = null;
  for (const a of all) for (const b of all) {
    if (!a.left || b.left || Math.abs(a.row - b.row) < Math.min(2, rows.length - 1)) continue;
    const cost = a.cost + b.cost;
    if (!best || cost < best.cost) best = { cost, ends: [a, b] };
  }
  return best && rows.length > 1 ? best.ends : all.slice(-1);
}

// a kraft strip with torn ends, slightly askew. peel: 0..1 of its right end folded back.
// left: it was torn from its left end instead.
function drawStrip(ctx, x, y, w, h, seed, peel = 0, left = false) {
  const rnd = mulberry32(seed);
  const J = Math.min(12, w * 0.04), j = 2;
  const keep = w * (1 - peel);
  const pts = [];
  for (let px = J; px <= keep - (peel ? 0 : J); px += 12) pts.push([px, rnd() * j]);
  if (peel) pts.push([keep, 0], [keep, h]);
  else for (let py = 0; py <= h; py += 5) pts.push([w - J * (0.15 + rnd() * 0.85), py]);
  for (let px = (peel ? keep : w - J); px >= J; px -= 12) pts.push([px, h - rnd() * j]);
  for (let py = h; py >= 0; py -= 5) pts.push([J * (0.15 + rnd() * 0.85), py]);
  const path = new Path2D();
  pts.forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1])));
  path.closePath();
  const tone = rnd() * 2 - 1;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((rnd() - 0.5) * 0.03);
  if (left) ctx.scale(-1, 1);
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(60,32,10,.32)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#b98c60';
  ctx.fill(path);
  ctx.shadowColor = 'transparent';
  ctx.save();
  ctx.clip(path);
  if (paperImg) {
    const pat = ctx.createPattern(paperImg, 'repeat');
    if (pat) {
      ctx.globalAlpha = 0.9;
      ctx.translate(-(seed % 200), -((seed >>> 4) % 200));
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w + 400, h + 400);
    }
  }
  ctx.restore();
  ctx.save();
  ctx.clip(path);
  ctx.fillStyle = tone > 0 ? `rgba(255,244,226,${(tone * 0.12).toFixed(3)})` : `rgba(40,22,8,${(-tone * 0.14).toFixed(3)})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
  if (peel) {
    // the peeled end, folded back over itself: the paper's lighter back, with a soft shade
    const fw = w * peel * 0.62;
    const flap = new Path2D();
    flap.moveTo(keep, 0); flap.lineTo(keep - fw, h * 0.18); flap.lineTo(keep - fw * 0.82, h); flap.lineTo(keep, h); flap.closePath();
    ctx.shadowColor = 'rgba(60,32,10,.35)'; ctx.shadowBlur = 10; ctx.shadowOffsetX = left ? 3 : -3;
    ctx.fillStyle = '#d7b48d';
    ctx.fill(flap);
    ctx.shadowColor = 'transparent';
    const g = ctx.createLinearGradient(keep - fw, 0, keep, 0);
    g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(90,55,25,.25)');
    ctx.fillStyle = g;
    ctx.fill(flap);
  }
  ctx.restore();
}

export function star(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s / 100, s / 100); ctx.translate(-80, -80);
  ctx.fillStyle = color;
  ctx.fill(new Path2D('M80 31C87 58 95 69 129 80C95 91 87 102 80 129C73 102 65 91 31 80C65 69 73 58 80 31Z'));
  ctx.restore();
}

// the star on top of the tree: folded gold foil, the same facets as in index.html. s: its width
const FACETS = [
  ['M80 86L80.0 20.0L100.2 58.2Z', '#d79d36'],
  ['M80 86L100.2 58.2L142.8 65.6Z', '#f2cb71'],
  ['M80 86L142.8 65.6L112.6 96.6Z', '#c18627'],
  ['M80 86L112.6 96.6L118.8 139.4Z', '#ebba4f'],
  ['M80 86L118.8 139.4L80.0 120.3Z', '#b77b21'],
  ['M80 86L80.0 120.3L41.2 139.4Z', '#eec25f'],
  ['M80 86L41.2 139.4L47.4 96.6Z', '#c78c2b'],
  ['M80 86L47.4 96.6L17.2 65.6Z', '#f8d88b'],
  ['M80 86L17.2 65.6L59.8 58.2Z', '#daa138'],
  ['M80 86L59.8 58.2L80.0 20.0Z', '#fade96']
];
export function treeStar(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s / 126, s / 126); ctx.translate(-80, -81);
  ctx.lineWidth = 1.4; ctx.lineJoin = 'round';
  for (const [d, c] of FACETS) { const p = new Path2D(d); ctx.fillStyle = c; ctx.strokeStyle = c; ctx.fill(p); ctx.stroke(p); }
  ctx.restore();
}

// ---------------- the QR as a gift tag ----------------
function drawTag(ctx, link, cx, cy, size) {
  const tagW = size + 76, tagH = size + 154;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.045);
  // the tag: an ivory card with clipped top corners, a fine double gold rule and a gold eyelet
  const x0 = -tagW / 2, y0 = -tagH / 2, cut = 52;
  const shape = (inset = 0) => {
    const p = new Path2D(), a = x0 + inset, b = y0 + inset, w = tagW - inset * 2, h = tagH - inset * 2, c = cut - inset * 0.4, r = Math.max(4, 14 - inset);
    p.moveTo(a + c, b); p.lineTo(a + w - c, b); p.lineTo(a + w, b + c);
    p.lineTo(a + w, b + h - r); p.quadraticCurveTo(a + w, b + h, a + w - r, b + h);
    p.lineTo(a + r, b + h); p.quadraticCurveTo(a, b + h, a, b + h - r);
    p.lineTo(a, b + c); p.closePath();
    return p;
  };
  const tag = shape();
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 50; ctx.shadowOffsetY = 22;
  const paper = ctx.createLinearGradient(x0, y0, x0 + tagW, y0 + tagH);
  paper.addColorStop(0, '#fffaf0'); paper.addColorStop(1, '#efe5d2');
  ctx.fillStyle = paper;
  ctx.fill(tag);
  ctx.shadowColor = 'transparent';
  if (paperImg) {
    ctx.save(); ctx.clip(tag); ctx.globalAlpha = 0.18;
    const pat = ctx.createPattern(paperImg, 'repeat'); if (pat) { ctx.fillStyle = pat; ctx.fillRect(x0, y0, tagW, tagH); }
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(176,134,58,.7)'; ctx.lineWidth = 2.2; ctx.stroke(shape(16));
  ctx.strokeStyle = 'rgba(176,134,58,.38)'; ctx.lineWidth = 1.2; ctx.stroke(shape(24));
  const ey = y0 + 42;
  const ring = ctx.createLinearGradient(-20, ey - 20, 20, ey + 20);
  ring.addColorStop(0, '#f8e2a0'); ring.addColorStop(0.5, '#d4a640'); ring.addColorStop(1, '#8c6118');
  ctx.beginPath(); ctx.arc(0, ey, 19, 0, Math.PI * 2); ctx.fillStyle = ring; ctx.fill();
  ctx.beginPath(); ctx.arc(0, ey, 10, 0, Math.PI * 2); ctx.fillStyle = '#2a1d10'; ctx.fill();
  // the code on white
  const qx = -size / 2, qy = y0 + 78;
  ctx.fillStyle = '#fffdf8';
  ctx.beginPath(); roundRectPath(ctx, qx - 6, qy - 6, size + 12, size + 12, 10); ctx.fill();
  const code = drawQR(ctx, link, qx, qy, size);
  if (!code) { ctx.restore(); return null; }
  // under the code
  ctx.fillStyle = '#1f3a2e';
  ctx.textAlign = 'center';
  const scan = t('story.scan');
  let fs = 34;
  do { ctx.font = `700 ${fs}px "Noto Serif SC", "Songti SC", serif`; fs -= 1; } while (fs > 18 && ctx.measureText(scan).width > tagW - 84);
  ctx.fillText(scan, 0, qy + size + 48);
  ctx.restore();
  // where the dark modules ended up on the canvas (the swipe-up morph flies the particles there)
  const cos = Math.cos(-0.045), sin = Math.sin(-0.045), pts = [];
  code.cells.forEach(([x, y]) => pts.push(cx + x * cos - y * sin, cy + x * sin + y * cos));
  return { m: code.m, pts, colours: code.cells.map(c => c[2]) };
}

// ---------------- the whole image ----------------
const geos = new WeakMap();      // canvas → where its QR modules are
const files = new WeakMap();     // canvas → the PNG File made from what is drawn on it
export const storyGeo = canvas => geos.get(canvas) || null;
// Forget what was drawn on `canvas` before drawing it again.
export const resetStory = canvas => { geos.delete(canvas); files.delete(canvas); };

export async function drawStory(canvas, link) {
  resetStory(canvas);
  const [, , scene] = await Promise.all([loadArt(), loadPaper(), snowSceneImage({ id: 'sh', w: 1000, h: 420, seed: 3 })]);
  try {
    await Promise.all([
      document.fonts.load('400 120px "Great Vibes"', 'Merry Christmas'),
      document.fonts.load('700 40px "Noto Serif SC"', t('story.scan') + t('story.toYou'))
    ]);
  } catch (_) {}
  const skin = skinById(app.card.skin);
  const [skinPage, skinStar] = skin ? await Promise.all([loadImage(skinSrc(skin.id, 'tree')), loadImage(skinSrc(skin.id, 'top')), whenPainted(5000), ...app.gifts.map(g => (giftPictureSrc(g) ? loadImage(giftPictureSrc(g)) : 0))]) : [];
  const code = qrUrl(link);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  // a warm, festive room: pine green, soft lights, a string of fairy lights, falling snow
  festiveRoom(ctx, W, H, hashString(app.doc.id || 'x'));
  const snow = (count, rMin, rMax, aMin, aMax) => snowfall(ctx, W, H, count, rMin, rMax, aMin, aMax, hashString(`${app.doc.id}${count}`));
  snow(120, 1.5, 4, 0.25, 0.7);
  fairyLights(ctx, W, -14, 3, hashString(app.doc.id || 'y'));

  // the card: ivory stationery, a fine double gold rule, slightly turned on the night
  const CX = 110, CY = 160, CW = W - 220, CH = 930;
  ctx.save();
  ctx.translate(W / 2, CY + CH / 2); ctx.rotate(-0.018); ctx.translate(-W / 2, -(CY + CH / 2));
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 90; ctx.shadowOffsetY = 36;
  const card = ctx.createLinearGradient(CX, CY, CX + CW, CY + CH);
  card.addColorStop(0, '#fdf9f1'); card.addColorStop(1, '#f3ead9');
  ctx.fillStyle = card;
  ctx.beginPath(); roundRectPath(ctx, CX, CY, CW, CH, 10); ctx.fill();
  ctx.restore();
  if (paperImg) {
    ctx.save(); ctx.beginPath(); roundRectPath(ctx, CX, CY, CW, CH, 10); ctx.clip(); ctx.globalAlpha = 0.14;
    const pat = ctx.createPattern(paperImg, 'repeat'); if (pat) { ctx.fillStyle = pat; ctx.fillRect(CX, CY, CW, CH); }
    ctx.restore();
  }
  if (skinPage) {      // a look: its own page instead, as wide as the card, and no other decoration
    const ph = CW * skinPage.height / skinPage.width;
    ctx.save(); ctx.beginPath(); roundRectPath(ctx, CX, CY, CW, CH, 10); ctx.clip();
    ctx.imageSmoothingEnabled = !skin.pixel;
    ctx.drawImage(skinPage, CX, CY - (ph - CH) * 0.16, CW, ph);
    ctx.restore();
  } else {
  // the same frame as the card's pages: a fine red rule, a gold one inside with its corners cut round
  ctx.strokeStyle = 'rgba(163,52,58,.85)'; ctx.lineWidth = 3.4;
  ctx.beginPath(); roundRectPath(ctx, CX + 30, CY + 30, CW - 60, CH - 60, 8); ctx.stroke();
  const b = 48, r = 28, x0 = CX + b, y0 = CY + b, x1 = CX + CW - b, y1 = CY + CH - b;
  ctx.strokeStyle = '#c19a4a'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0); ctx.arc(x1, y0, r, Math.PI, Math.PI / 2, true);
  ctx.lineTo(x1, y1 - r); ctx.arc(x1, y1, r, -Math.PI / 2, Math.PI, true);
  ctx.lineTo(x0 + r, y1); ctx.arc(x0, y1, r, 0, -Math.PI / 2, true);
  ctx.lineTo(x0, y0 + r); ctx.arc(x0, y0, r, Math.PI / 2, 0, true);
  ctx.stroke();
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) star(ctx, x, y, 22, '#c19a4a');

  // a winter landscape along the foot of the card: tall snowy pines up both sides, a lit cottage
  if (scene) {
    const sw = CW - 64, sh = sw * 0.4;
    ctx.drawImage(scene, CX + 32, CY + CH - 32 - sh, sw, sh);
  }
  art(ctx, 'tree2', CX + CW - 150, CY + CH - 250, 190, 0.02);
  art(ctx, 'snowman2', CX + 140, CY + CH - 190, 160, -0.03);
  ctx.save();
  ctx.strokeStyle = 'rgba(201,152,47,.6)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const [x, y, r] of [[CX + 120, CY + 560, 22], [CX + CW - 130, CY + 640, 26], [CX + CW - 170, CY + 470, 14]]) {
    ctx.beginPath();
    for (let k = 0; k < 3; k += 1) { const a = k * Math.PI / 3; ctx.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.stroke();
  }
  ctx.restore();
  star(ctx, CX + 170, CY + 420, 34, 'rgba(201,152,47,.75)');
  star(ctx, CX + CW - 120, CY + 860, 30, 'rgba(201,152,47,.7)');

  // heading: the script greeting, a small gold ornament, who it is for
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9e2a2f';
  ctx.font = '400 108px "Great Vibes", "Brush Script MT", cursive';
  ctx.fillText('Merry Christmas', W / 2, CY + 200);
  ctx.strokeStyle = '#b0863a'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(W / 2 - 170, CY + 246); ctx.lineTo(W / 2 - 26, CY + 246); ctx.moveTo(W / 2 + 26, CY + 246); ctx.lineTo(W / 2 + 170, CY + 246); ctx.stroke();
  star(ctx, W / 2, CY + 246, 30, '#b0863a');
  }
  const to = toName();
  ctx.fillStyle = '#1f3a2e'; ctx.textAlign = 'center';
  const line = to ? cardWord('to', { to }) : t('story.toYou');
  let size = 42;
  const setFont = () => { ctx.font = `700 ${size}px "Noto Serif SC", "Songti SC", serif`; };
  setFont();
  while (size > 26 && ctx.measureText(line).width > CW - 150) { size -= 1; setFont(); }   // long lines get smaller, never cut
  if (skinPage) {      // who it is for, on a slip of paper over the card's top edge
    const lw = ctx.measureText(line).width + 90, ly = CY - 8;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath(); roundRectPath(ctx, W / 2 - lw / 2, ly - 42, lw, 84, 10); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(176,134,58,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); roundRectPath(ctx, W / 2 - lw / 2 + 9, ly - 33, lw - 18, 66, 5); ctx.stroke();
    ctx.restore();
    ctx.fillText(line, W / 2, ly + size * 0.36);
  } else ctx.fillText(line, W / 2, CY + 318);

  // the tree, then paper over it
  const { rows, trunk } = treeGlyphs();
  const top = skinPage ? CY + 290 : CY + 400, boxH = skinPage ? 430 : 320, boxW = skinPage ? CW - 270 : CW - 350, over = 8, bleed = 14;
  if (rows.length) {
    // Two strips are already torn back, one from the left end and one from the right, each showing a word.
    // Those two rows get a little air above and below, so the paper of the rows around them (which overlap
    // on the tree) neither covers what is shown nor lies under it.
    const flat = rows.map(r => unionRect(r.map(g => g.r))).concat(trunk ? [trunk.r] : []);
    const k0 = Math.min(boxW / unionRect(flat).width, boxH / unionRect(flat).height);
    const ends = tornEnds(rows, flat, over / k0, !!skin), torn = i => ends.some(e => e.row === i);
    const shift = [0];
    for (let i = 1; i < flat.length; i += 1) {
      const need = torn(i) || torn(i - 1) ? flat[i - 1].bottom - flat[i].top + (over + (skin ? 16 : 7)) / k0 : 0;
      shift[i] = shift[i - 1] + Math.max(0, need);
    }
    const strips = flat.map((r, i) => ({ left: r.left, right: r.right, width: r.width, height: r.height, top: r.top + shift[i], bottom: r.bottom + shift[i] }));
    const b = unionRect(strips), k = Math.min(boxW / b.width, boxH / b.height);
    const ox = W / 2 - b.width * k / 2, oy = top + (boxH - b.height * k) / 2;
    const map = dy => ({ k, x: v => ox + (v - b.left) * k, y: v => oy + (v + dy - b.top) * k });
    if (skinStar) { const s = Math.min(170, CW * skin.tree.star * 0.72); ctx.imageSmoothingEnabled = !skin.pixel; ctx.drawImage(skinStar, W / 2 - s / 2, oy - s - 6, s, s); ctx.imageSmoothingEnabled = true; } else treeStar(ctx, W / 2, oy - 40, 78);
    const made = skin ? frontPaintings() : [];
    ends.forEach(e => {
      const at = map(shift[e.row]), p = made[e.row], xs = e.glyphs.map(g => g.r);
      if (!p) { e.glyphs.forEach(g => drawGlyph(ctx, g, at)); return; }
      // the line as it was made, only as much of it as the paper leaves bare
      const cut = e.left ? at.x(Math.max(...xs.map(q => q.right))) + 14 : at.x(Math.min(...xs.map(q => q.left))) - 14;
      ctx.save();
      ctx.beginPath(); ctx.rect(e.left ? 0 : cut, 0, e.left ? cut : W, H); ctx.clip();
      ctx.drawImage(p.canvas, at.x(p.left), at.y(p.top), p.width * at.k, p.height * at.k);
      ctx.restore();
    });
    const m = map(0);
    strips.map((r, i) => i).sort((p, q) => torn(q) - torn(p)).forEach(i => {       // the torn ones first, under the rest
      const r = strips[i], end = ends.find(e => e.row === i);
      const sx = m.x(r.left) - bleed, sw = r.width * k + bleed * 2;
      const at = [sx, m.y(r.top) - over, sw, r.height * k + over * 2, hashString(`${app.doc.id}|${i}`)];
      if (!end) { drawStrip(ctx, ...at); return; }
      const xs = end.glyphs.map(g => g.r);
      const open = end.left ? m.x(Math.max(...xs.map(q => q.right))) + 5 - sx : sx + sw - m.x(Math.min(...xs.map(q => q.left))) + 5;
      drawStrip(ctx, ...at, Math.max(0.1, Math.min(0.7, open / sw)), end.left);
    });
  }

  // the gifts, still wrapped, along the bottom of the card
  const gifts = app.gifts.slice(0, 6);
  if (gifts.length) {
    const slot = Math.min(170, (CW - 200) / gifts.length);
    const gy = CY + CH - 74;
    const floor = ctx.createRadialGradient(W / 2, gy, 10, W / 2, gy, CW * 0.42);
    floor.addColorStop(0, 'rgba(120,85,40,.16)'); floor.addColorStop(1, 'rgba(120,85,40,0)');
    ctx.save(); ctx.translate(0, gy); ctx.scale(1, 0.12); ctx.fillStyle = floor; ctx.fillRect(CX, -CW, CW, CW * 2); ctx.restore();
    gifts.forEach((g, i) => {
      const yaw = i % 2 ? 28 : -33;
      const cw = slot * 1.04, ch = giftHeight(cw, g, yaw);
      const c = document.createElement('canvas');
      drawGiftOf(fitCanvas(c, cw, ch), g, cw, yaw);
      const x = W / 2 + (i - (gifts.length - 1) / 2) * slot - cw / 2;
      ctx.drawImage(c, x, gy - ch, cw, ch);
    });
  }
  if (!skinPage) {
    art(ctx, 'holly-cluster6', CX + 70, CY + 40, 250, -0.1);
    art(ctx, 'holly-cluster6', CX + CW - 70, CY + 40, 250, 0.1, true);
    art(ctx, 'ribbon', W / 2, CY - 6, 300, 0);
  }
  ctx.restore();
  art(ctx, 'sparkle-gold', CX + CW + 8, CY + 380, 90, 0.2, false, false);
  art(ctx, 'sparkle-gold', CX - 6, CY + 760, 64, -0.3, false, false);

  // painted presents piled at the foot of the card, either side of the tag
  art(ctx, 'gift4', 150, CY + CH + 330, 270, -0.06);
  art(ctx, 'gift3', 112, CY + CH + 560, 230, 0.05);
  art(ctx, 'gift5', W - 130, CY + CH + 360, 260, 0.07);
  art(ctx, 'gift6', W - 100, CY + CH + 590, 220, -0.04);

  snow(14, 6, 12, 0.18, 0.4);       // a few large flakes in front, but none on the code

  // the tag hangs from the card on a fine satin ribbon
  const tagSize = 540, tagH = tagSize + 154;      // big enough for the little pictures in the code to be seen
  const tagCX = W / 2 + 14, tagCY = CY + CH + 26 + tagH / 2;
  const ribbon = new Path2D();
  ribbon.moveTo(W / 2 - 40, CY + CH - 30);
  ribbon.bezierCurveTo(W / 2 - 170, CY + CH + 40, W / 2 + 120, CY + CH + 10, tagCX + 6, tagCY - tagH / 2 + 42);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 12; ctx.stroke(ribbon);
  ctx.strokeStyle = '#a72a31'; ctx.lineWidth = 9; ctx.stroke(ribbon);
  ctx.strokeStyle = 'rgba(255,200,200,.45)'; ctx.lineWidth = 2.5; ctx.stroke(ribbon);
  const geo = drawTag(ctx, code, tagCX, tagCY, tagSize);
  geos.set(canvas, geo);

  // the signature in the night
  const from = fromName();
  if (from) {
    ctx.fillStyle = 'rgba(239,230,210,.82)';
    ctx.textAlign = 'center';
    ctx.font = '700 34px "Noto Serif SC", "Songti SC", serif';
    ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10;
    ctx.fillText(t('story.from', { from }), W / 2, H - 40);
    ctx.shadowColor = 'transparent';
  }
  return canvas;
}

// The PNG of what is drawn on `canvas`, made once and kept, so a tap on 保存图片 / 📤 finds it ready
// (phones only let a share sheet open right after a tap).
export function storyFile(canvas, name = 'christmas-card-story.png') {
  let p = files.get(canvas);
  if (!p) {
    p = new Promise(resolve => canvas.toBlob(b => resolve(b ? new File([b], name, { type: 'image/png' }) : null), 'image/png'));
    files.set(canvas, p);
  }
  return p;
}

// Saves the image and copies the message with the link (for the Stories link sticker). Call from a tap.
// `canvas`: the preview that is already drawn; without it the image is drawn here.
export async function saveStory(link, file = 'christmas-card-story.png', canvas = null) {
  await copyText(shareMessage(link));
  if (!canvas || !geos.has(canvas)) { canvas = document.createElement('canvas'); await drawStory(canvas, link); }
  const f = await storyFile(canvas, file);
  if (!f) return false;
  const blob = f;
  // phones: the share sheet can save to photos or post directly; elsewhere: download
  if (navigator.canShare && navigator.canShare({ files: [f] }) && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) {
    try { await navigator.share({ files: [f] }); return true; } catch (_) {}
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  return true;
}

window.__story = { drawStory };
