// The gifts in the card, on the right-hand page under the letter (card/view.js renders the page
// and calls renderGiftRow; the editor's card preview does the same, without interaction).
// A small pile: the first three gifts in front, the rest a smaller row behind. Tap one to
// unwrap it; once open it shows what it was. Gifts and the tree can be opened in any order;
// the 2027 keyword waits until both are done (reward/reward.js).

import { t } from '../i18n/index.js';
import { revealComplete } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { giftById, giftSrc } from '../data/gifts.js';
import { fitCanvas, drawStickers } from './draw.js';
import { drawSolidGift, solidHeight } from './solid.js';
import { loadImage } from './images.js';
import { giftPicture, isCoupon, isPolaroid } from './special.js';
import { hasUnopenedGifts } from './model.js';
import { openUnwrap } from './unwrap.js';
import { paperById } from './paper.js';
import { skinById, skinSrc } from '../skins/skins.js';
import { getImage } from './images.js';

const cta = revealComplete.querySelector('.reveal-cta');

// [x centre %, bottom edge % of the row height, width % of the row width, yaw°], back row first.
// yaw: which way the box is turned on the floor (> 0 shows its left wall, < 0 its right one).
const LAYOUTS = {
  1: [[51, 1, 54, 30]],
  2: [[29, 5, 45, -33], [72, 0, 45, 28]],
  3: [[19, 6, 38, -34], [51, 0, 38, 27], [83, 5, 38, 36]],
  4: [[50, 40, 33, -30], [19, 6, 38, -34], [51, 0, 38, 27], [83, 5, 38, 36]],
  5: [[34, 42, 32, 32], [68, 42, 32, -28], [19, 6, 38, -34], [51, 0, 38, 27], [83, 5, 38, 36]],
  6: [[20, 41, 31, 30], [51, 45, 31, -32], [82, 41, 31, -26], [19, 6, 38, -34], [51, 0, 38, 27], [83, 5, 38, 36]]
};
// the first gifts go in front; later ones behind
const order = n => { const back = Math.max(0, n - 3); return [...Array(n).keys()].map(i => (i < 3 ? back + i : i - 3)); };

// A gift wrapped just the way its look does it (its paper, its own ribbon) is a ready
// picture, made in the look's own material, with the stickers put on its front; with another paper or
// ribbon it is drawn (gift/solid.js).
const DRAWN = ['vintage', 'bauhaus', 'neon'];      // these are drawn anyway: flat colour suits them
export function giftPictureSrc(gift) {
  const { skin } = paperById(gift.paper.p), s = skin && !DRAWN.includes(skin) && skinById(skin);
  return s && gift.ribbon.style === 'cross' && s.gifts[gift.paper.c][1] === gift.ribbon.c ? skinSrc(skin, `gift${gift.paper.c}`) : '';
}
export function giftPictureOf(gift, yaw) {
  const { skin } = paperById(gift.paper.p), src = giftPictureSrc(gift), img = src && getImage(src);
  // its left wall shows in the first and third, its right one in the second: turned round to suit the place
  return img && { img, flip: ['ascii', 'bit8'].includes(skin) ? false : (yaw > 0) !== (gift.paper.c !== 1) };
}

// draws it cw px wide, top left at 0, 0; giftHeight says how tall that is
export const giftHeight = (cw, gift, yaw) => { const p = giftPictureOf(gift, yaw); return p ? cw * p.img.height / p.img.width : solidHeight(cw, gift, yaw); };
export function drawGiftOf(ctx, gift, cw, yaw) {
  const p = giftPictureOf(gift, yaw);
  if (!p) { drawSolidGift(ctx, gift, cw, yaw); return; }
  const ch = cw * p.img.height / p.img.width;
  ctx.save();
  if (p.flip) { ctx.translate(cw, 0); ctx.scale(-1, 1); }
  ctx.drawImage(p.img, 0, 0, cw, ch);
  ctx.restore();
  const right = yaw < 0 ? 0.3 : 0.2;      // the front is the wall turned to us
  drawStickers(ctx, gift, { x: cw * right, y: ch * 0.4, w: cw * 0.46, h: ch * 0.44, s: cw * 0.62 });
}

// Fills `row` (an empty element W px wide) with the gifts. interactive: tapping unwraps.
export function renderGiftRow(row, W, { interactive = true } = {}) {
  row.textContent = '';
  const n = app.gifts.length;
  if (!n || !W) return;
  const slots = LAYOUTS[n];
  const pos = order(n);
  const items = app.gifts.map((g, i) => ({ g, i, spot: slots[pos[i]] })).sort((a, b) => b.spot[1] - a.spot[1]);
  items.forEach(({ g, i, spot }, k) => {
    const [x, y, w, yaw] = spot;
    const b = document.createElement(interactive ? 'button' : 'div');
    if (interactive) b.type = 'button';
    b.className = `lp-gift${g.opened ? ' is-opened' : ''}`;
    b.dataset.index = String(i);
    b.style.left = `${x}%`;
    b.style.bottom = `${y}%`;
    b.style.width = `${g.opened ? w * 0.76 : w}%`;   // what was inside stands taller than its box
    b.style.setProperty('--delay', `${k * 0.07}s`);
    b.style.setProperty('--hop', `${(k * 0.22).toFixed(2)}s`);      // they hop in turn (css/gift.css)
    const name = g.name.trim() || giftById(g.item).name;
    b.setAttribute('aria-label', g.opened ? t('pile.opened', { name }) : t('pile.closed', { n: i + 1 }));
    if (g.opened) {
      const own = (isCoupon(g) || isPolaroid(g)) && giftPicture(g);
      const img = document.createElement(own ? 'canvas' : 'img');
      if (own) { img.width = own.width / 2; img.height = own.height / 2; img.getContext('2d').drawImage(own, 0, 0, img.width, img.height); }
      else { img.alt = ''; img.src = giftSrc(g.item); }
      b.appendChild(img);
    } else {
      const c = document.createElement('canvas');
      b.appendChild(c);
      const cw = W * w / 100, ch = giftHeight(cw, g, yaw);
      c.style.height = `${ch}px`;
      drawGiftOf(fitCanvas(c, cw, ch), g, cw, yaw);
    }
    if (interactive) b.addEventListener('click', e => { e.stopPropagation(); openUnwrap(i); });
    row.appendChild(b);
  });
}

// the "revealed" pill on the tree: while gifts wait, it says so and opens the next one
function updateCta() {
  const left = app.gifts.filter(g => !g.opened).length;
  cta.textContent = left ? t('pile.left', { n: left }) : t('ui.revealCta');
}
revealComplete.addEventListener('click', e => {
  if (!hasUnopenedGifts()) return;
  e.stopImmediatePropagation();
  openUnwrap(app.gifts.findIndex(g => !g.opened));
}, true);

const reset = () => { app.gifts.forEach(g => { g.opened = false; }); updateCta(); };
on('result:enter', () => { reset(); app.gifts.forEach(g => { loadImage(giftSrc(g.item)); giftPicture(g); }); });
on('reveal:prepare', reset);
on('reveal:complete', updateCta);
on('gifts:changed', updateCta);
on('gift:opened', updateCta);
