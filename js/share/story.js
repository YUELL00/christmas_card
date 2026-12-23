// The share image, 1080×1920 (9:16, made for Instagram Stories): the card posted in an airmail envelope
// (share/envelope.js), the QR in its window. Each look has its own envelope.

import { copyText, shareMessage } from './deliver.js';
import { loadArt } from './art.js';
import { qrUrl } from './link.js';
import { drawEnvelope } from './envelope.js';

const W = 1080, H = 1920;

let paperImg = null;
export const loadPaper = () => paperImg ? Promise.resolve(paperImg) : new Promise(resolve => {
  const img = new Image();
  img.onload = () => { paperImg = img; resolve(img); };
  img.onerror = () => resolve(null);
  img.src = 'assets/paper-texture.webp';
});

// four-pointed star and the tree's gold star (the collection and wish images draw them too)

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

// ---------------- the whole image ----------------
const geos = new WeakMap();      // canvas → where its QR modules are
const files = new WeakMap();     // canvas → the PNG File made from what is drawn on it
export const storyGeo = canvas => geos.get(canvas) || null;
// Forget what was drawn on `canvas` before drawing it again.
export const resetStory = canvas => { geos.delete(canvas); files.delete(canvas); };

export async function drawStory(canvas, link) {
  resetStory(canvas);
  await Promise.all([loadArt(), loadPaper()]);
  const code = qrUrl(link);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const geo = await drawEnvelope(ctx, code, paperImg);
  if (geo) geos.set(canvas, geo);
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
