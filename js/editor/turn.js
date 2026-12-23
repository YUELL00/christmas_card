// The four stops of the editor are places on one card, and going from one to another moves that card:
//   cover → tree     the cover opens                 letter → cover   it shuts again
//   tree  ↔ letter   the open card slides to its other page
//   … → gifts        one gift is picked up from the letter page and comes close; back: it is put down
// And 完成: the card shuts and glides to its place on the finished page while the day outside turns to
// night (turnToCard).
//
// How: a picture of the card (cover, both pages, the gift) is laid over the stage exactly where the
// artwork is, the editor changes underneath at once, and the picture moves to where the artwork is now
// and goes away. The camera (shell.js frame) does not animate meanwhile. Everything is a function of
// time; a second tap during a turn finishes the first one at once.

import { $, appShell, poster } from '../core/dom.js';
import { app } from '../core/state.js';
import { prefersReducedMotion } from '../core/env.js';
import { toName, fromName } from './settings.js';
import { posterSnapshot } from '../card/view.js';
import { coverHTML, letterHTML, fitLetter } from '../card/covers.js';
import { cardWord } from '../card/words.js';
import { renderGiftRow } from '../gift/pile.js';

const mix = (a, b, u) => a + (b - a) * u;
const ease = u => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);          // even enough for a page to be seen turning
const out = u => 1 - (1 - u) ** 3;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

let giftOnStage = () => null;                       // gift/editor.js: { index, canvas, box } of the gift shown
export const setGiftSource = f => { giftOnStage = f; };
let running = null, settling = 0;

const shut = () => $('cardPreviewInside').getBoundingClientRect();
// Where the card is at a stop: the middle of its right-hand page, its width, how open, how much of it shows.
function poseAt(step) {
  if (step === 'tree') {
    const r = poster.getBoundingClientRect();
    return { x: r.left + r.width * 1.5, y: r.top + r.height / 2, w: r.width, open: 1, show: 1, alone: 1 };      // (the tree stop shows this page alone)
  }
  const r = shut();
  const p = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, open: step === 'cover' ? 0 : 1, show: 1 };
  if (step === 'gifts') Object.assign(p, { y: p.y + r.height * 0.1, w: p.w * 0.9, show: 0, gift: true });
  return p;
}

// the picture: page and cover as two layers with the whole move each (nested planes this close to one
// another are drawn in the wrong order by some browsers), and the gift
function picture(w) {
  const root = document.createElement('div');
  root.className = 'turn';
  root.setAttribute('aria-hidden', 'true');
  const h = Math.floor(w * 16 / 9);
  root.style.cssText = `--pw:${w}px;--ph:${h}px`;
  root.innerHTML = `<div class="turn-page gc-inside"><div class="gc-page">${letterHTML({ to: toName(), from: fromName(), msg: app.card.msg, gifts: app.gifts.length })}</div></div>
    <div class="turn-cover"><div class="gc-face gc-front">${coverHTML(app.card.cover, toName() || (app.resultMode ? '' : cardWord('blank')))}</div><div class="gc-face gc-back"><div class="gc-scene"></div></div></div>`;
  const clone = posterSnapshot(w);
  if (clone) root.querySelector('.gc-scene').appendChild(clone);
  document.body.appendChild(root);
  const page = root.children[0], cover = root.children[1];
  fitLetter(page);
  const row = page.querySelector('.gc-gifts');
  if (row) renderGiftRow(row, row.clientWidth || w * 0.78, { interactive: false });
  const place = (p, lift = 0) => {
    const k = p.w / w * (1 + 0.025 * lift);
    const at = `translate3d(${(p.x - w / 2).toFixed(2)}px,${(p.y - h / 2).toFixed(2)}px,0) scale(${k.toFixed(4)}) rotateY(${(2.5 * lift).toFixed(2)}deg)`;
    page.style.transform = at;
    cover.style.transform = `${at} translateX(${-w / 2}px) rotateY(${(-180 * p.open).toFixed(2)}deg) translateX(${w / 2}px)`;
    // on the cover's faces, not the cover: opacity would flatten its two sides into one
    page.style.opacity = (clamp(p.show) * (1 - clamp(p.alone || 0))).toFixed(3);
    cover.children[0].style.opacity = cover.children[1].style.opacity = clamp(p.show).toFixed(3);
  };
  // where a gift stands on the letter page, on screen, when the card is at p
  const giftAt = (p, index) => {
    const b = page.querySelector(`.lp-gift[data-index="${index}"]`);
    if (!b) return null;
    let x = b.offsetLeft, y = b.offsetTop + b.offsetHeight / 2;            // (hangs from its middle)
    for (let n = b.offsetParent; n && n !== page; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    const k = p.w / w;
    return { x: p.x + (x - w / 2) * k, y: p.y + (y - h / 2) * k, w: b.offsetWidth * k, el: b };
  };
  return { root, place, giftAt };
}

// the gift in the hand: the big one from the stage, growing out of the small one on the page
function giftPicture(root) {
  const g = giftOnStage();
  if (!g || !g.canvas.width) return null;
  const r = g.canvas.getBoundingClientRect();
  if (!r.width) return null;
  const c = document.createElement('canvas');
  c.className = 'turn-gift';
  c.width = g.canvas.width; c.height = g.canvas.height;
  c.getContext('2d').drawImage(g.canvas, 0, 0);
  const ox = g.box.x + g.box.w / 2, oy = g.box.y + g.box.h / 2;
  c.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;transform-origin:${ox}px ${oy}px`;
  root.appendChild(c);
  return { el: c, index: g.index, x: r.left + ox, y: r.top + oy, w: g.box.w };
}

function run({ from, to, pic, gift, dur, onDone }) {
  const small = gift && pic.giftAt({ ...(to.gift ? from : to), show: 1 }, gift.index);
  const paint = u => {
    const e = ease(u), p = {};
    for (const k of ['x', 'y', 'w', 'open', 'show']) p[k] = mix(from[k], to[k], e);
    p.alone = to.alone ? clamp((u - 0.62) / 0.36) : from.alone ? 1 - clamp(u / 0.22) : 0;
    // from the shut card the cover opens first, and shuts last: a gift lies inside
    const far = gift && (from.open === 0 || to.open === 0);
    if (far) p.open = to.gift ? ease(clamp(u / 0.62)) * to.open : mix(from.open, to.open, ease(clamp((u - 0.36) / 0.64)));
    // a page being put away goes early, one coming back is there soon: the gift is what is looked at
    if (to.gift) p.show = 1 - out(clamp((u - (far ? 0.4 : 0.2)) / 0.5));
    if (from.gift) p.show = out(clamp(u / 0.4));
    pic.place(p, Math.sin(Math.PI * e));
    if (gift) {
      const g = to.gift ? (far ? ease(clamp((u - 0.24) / 0.76)) : e) : 1 - (far ? ease(clamp(u / 0.62)) : e);                                // 0 on the page … 1 in the hand
      const s = small ? mix(small.w * 0.92 / gift.w, 1, g) : mix(0.4, 1, g);
      const x = small ? mix(small.x - gift.x, 0, g) : 0, y = (small ? mix(small.y - gift.y, 0, g) : 60 * (1 - g)) - Math.sin(Math.PI * g) * 18;
      gift.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)}) rotate(${(-9 * (1 - g)).toFixed(2)}deg)`;
      gift.el.style.opacity = clamp(g * 5).toFixed(3);
      if (small) small.el.style.opacity = g > 0.02 ? clamp(1 - g * 7).toFixed(3) : '1';
    }
  };
  paint(0);
  return new Promise(resolve => {
    let t0 = 0, raf = 0, ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(raf);
      running = null;
      if (onDone) onDone();
      const a = pic.root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'linear', fill: 'forwards' });
      a.finished.then(() => pic.root.remove(), () => pic.root.remove());
      resolve();
    };
    const step = now => {
      if (ended) return;
      if (!t0) t0 = now;
      const u = Math.min(1, (now - t0) / dur);
      paint(u);
      if (u >= 1) { finish(); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    running = { finish };
    window.__turn = { paint, finish, hold: () => cancelAnimationFrame(raf) };
  });
}

// From stop `was` to stop `next`; change() switches the editor.
export function turn(was, next, change) {
  if (running) running.finish();
  if (prefersReducedMotion() || !shut().width) { change(); return; }
  let pic, from, gift = null;
  try {
    from = poseAt(was);
    pic = picture(Math.round(Math.max(120, shut().width)));
    if (was === 'gifts') gift = giftPicture(pic.root);
    pic.place(from);
  } catch (_) { if (pic) pic.root.remove(); change(); return; }
  clearTimeout(settling);
  appShell.classList.add('is-turning', 'is-turning-away');       // no moves of its own meanwhile (css/transition.css)
  change();
  const to = poseAt(next);
  if (next === 'gifts') gift = giftPicture(pic.root);
  run({ from, to, pic, gift, dur: [was, next].includes('gifts') ? ([was, next].includes('cover') ? 900 : 660) : 720, onDone: () => {
    appShell.classList.remove('is-turning-away');
    clearTimeout(settling);
    settling = setTimeout(() => appShell.classList.remove('is-turning'), 160);
  } });
}

// 完成: change() puts the finished card's page there; target() is where the card stands on it.
// Resolves when the card has arrived.
export function turnToCard(was, change, target) {
  if (running) running.finish();
  if (prefersReducedMotion() || !shut().width) { change(Promise.resolve()); return Promise.resolve(); }
  let pic, from, gift = null;
  try {
    from = poseAt(was);
    pic = picture(Math.round(Math.max(120, shut().width)));
    if (was === 'gifts') gift = giftPicture(pic.root);
    pic.root.classList.add('is-over');
    pic.place(from);
  } catch (_) { if (pic) pic.root.remove(); change(Promise.resolve()); return Promise.resolve(); }
  let arrived;
  const there = new Promise(r => { arrived = r; });
  document.body.classList.add('is-arriving');
  change(there);
  const r = target();
  const to = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, open: 0, show: 1 };
  run({ from, to, pic, gift, dur: was === 'cover' ? 760 : 980, onDone: () => { document.body.classList.remove('is-arriving'); arrived(); } });
  return there;
}
