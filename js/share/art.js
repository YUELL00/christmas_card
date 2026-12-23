// Christmas artwork (WebP files in assets/art) for the share poster, and hit-testing
// against their alpha masks so QR modules under a picture can be left out.

import { ART_MASKS } from '../data/art-masks.js';

const ART_FILES = ['holly-cluster2', 'snowman2', 'tree2', 'holly-cluster6', 'holly-cluster9', 'ribbon', 'gift3', 'gift4', 'gift5', 'gift6', 'sparkle-gold',
  'finder-bow', 'snowflake', 'candy-cane', 'holly-cluster', 'holly-cluster3', 'sparkle-teal'];      // what the share images draw
const ART_CELL = 3;
export const artImages = {};
const artMaskCache = {};
export function loadArt() {
  return Promise.all(ART_FILES.map(name => artImages[name] ? null : new Promise(resolve => {
    const img = new Image();
    img.onload = () => { artImages[name] = img; resolve(); };
    img.onerror = () => resolve();
    img.src = 'assets/art/' + name + '.webp';
  })));
}
// The holly corner piece with its outer corner at (x, y), `w` wide. The picture is a top right
// corner; side < 0 mirrors it for a top left one.
export function hollyCorner(ctx, x, y, w, side) {
  const im = artImages['holly-cluster2'];
  if (!im) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(side < 0 ? -1 : 1, 1);
  ctx.drawImage(im, -w, 0, w, w * im.height / im.width);
  ctx.restore();
}
function artMask(name) {
  if (artMaskCache[name]) return artMaskCache[name];
  const m = ART_MASKS[name];
  const cw = Math.ceil(m.w / ART_CELL), ch = Math.ceil(m.h / ART_CELL);
  const bin = atob(m.b);
  const arr = new Uint8Array(cw * ch);
  for (let i = 0; i < arr.length; i += 1) arr[i] = (bin.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return (artMaskCache[name] = { w: m.w, h: m.h, cw, arr });
}
// item = { name, x, y, s }: top-left corner and scale on the poster canvas
export function artHit(item, px, py) {
  const mk = artMask(item.name);
  const lx = (px - item.x) / item.s, ly = (py - item.y) / item.s;
  if (lx < 0 || ly < 0 || lx >= mk.w || ly >= mk.h) return false;
  return mk.arr[Math.floor(ly / ART_CELL) * mk.cw + Math.floor(lx / ART_CELL)] === 1;
}

// a picture, `w` wide, centred at (x, y), turned by `rot`, mirrored if flip
export function art(ctx, name, x, y, w, rot = 0, flip = false, shadow = true) {
  const im = artImages[name];
  if (!im) return;
  const h = w * im.height / im.width;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(rot); if (flip) ctx.scale(-1, 1);
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = w * 0.06; ctx.shadowOffsetY = w * 0.03; }
  ctx.drawImage(im, -w / 2, -h / 2, w, h);
  ctx.restore();
}
