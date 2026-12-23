// The folded greeting card, full screen. Closed, it shows the cover. Opened, the left-hand page
// (the inside of the cover) shows the tree, the right-hand page the letter with the gifts.
//
// The left page is a live snapshot of the real card (#poster) while the card moves. As soon as
// the tree page is at rest, the real card is laid exactly over it ("docked": same place, same
// size), so the tree can be torn, turned and swiped right there; there is no zoom. Whenever the
// card moves again (a drag, a page change, a dialog) the snapshot takes over for a moment.
// Tapping a gift opens the unwrapping screen.
//
// A tap opens the closed card. The cover also follows the finger: drag it to the left to open, to the right to close. Wide screens
// show both pages side by side. Narrow screens show one page at a time: the card opens on the
// tree (left page); the letter (right page) peeks in at the edge. A drag that starts ON the tree
// belongs to the tree (tear, turn, share swipe); a drag that starts on the other page turns the
// page or closes the cover. Taps on the other page also turn it (keyboard: Enter opens).

import { tracker, project, rubber, spring } from '../input/motion.js';
import { t } from '../i18n/index.js';
import { $, poster, appShell } from '../core/dom.js';
import { toName, fromName } from '../editor/settings.js';
import { app, on, emit } from '../core/state.js';
import { prefersReducedMotion, desktopLayout } from '../core/env.js';
import { wait, clamp01 } from '../core/util.js';
import { noiseBurst, tone, buzz, ensureAudio, sfx } from '../fx/audio.js';
import { onImageLoad } from '../gift/images.js';
import { openUnwrap } from '../gift/unwrap.js';
import { renderGiftRow } from '../gift/pile.js';
import { coverHTML, letterHTML, fitLetter } from './covers.js';
import { night } from './night.js';
import { note, showNote } from '../home/letter.js';

const view = $('cardView');
const stageEl = $('gcvStage');
const card = $('gc');
const front = $('gcFront');
const back = $('gcBack');
const page = $('gcPage');
const scene = $('gcScene');
const seal = $('gcSeal');
const coverEl = card.querySelector('.gc-cover');
const insideEl = card.querySelector('.gc-inside');
const titleEl = $('gcvTitle');
const bannerEl = $('gcvBanner');
const actionsEl = $('gcvActions');
const footEl = view.querySelector('.gcv-foot');
const hintEl = $('gcvHint');
const dialogEl = $('gcvDialog');
const dialogBox = $('gcvDialogBox');
footEl.appendChild(note);                              // YUELL's letter, once a card is done with

export const cv = {
  shown: false, open: false, locked: false, docked: false,
  mode: 'wide', focus: 'letter', pw: 0, ph: 0,
  onLockedTap: null
};

// ---------------- faces ----------------
export function renderFaces() {
  front.innerHTML = coverHTML(app.card.cover, toName());
  renderPage();
}
function renderPage() {
  page.innerHTML = letterHTML({ to: toName(), from: fromName(), msg: app.card.msg, gifts: app.gifts.length });
  fitLetter(page);
  const row = page.querySelector('.gc-gifts');
  if (row) renderGiftRow(row, row.clientWidth || cv.pw * 0.78);
}
on('card:changed', () => { if (cv.shown) renderFaces(); });
on('gifts:changed', () => { if (cv.shown) renderPage(); });
on('gift:opened', () => { if (cv.shown) renderPage(); });

// ---------------- layout ----------------
const topProbe = document.createElement('div');       // as tall as the top edge (css --top)
topProbe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:0;height:var(--top)';
view.appendChild(topProbe);
export function layout() {
  const home = view.classList.contains('is-home');
  // a computer: the buttons stand in a column beside the card (css/desktop.css, --side)
  const side = !home && desktopLayout.matches;
  view.classList.toggle('is-side', side);
  const W = view.clientWidth - (side ? 380 : 0), H = view.clientHeight;
  // below the title (or the home page's buttons), above the actions, with air on both sides
  const fresh = view.classList.contains('is-fresh');
  const edge = topProbe.offsetHeight;
  const TOP = edge + (home ? 56 : 8 + Math.max(28, titleEl.offsetHeight + (bannerEl.hidden ? 0 : bannerEl.offsetHeight + 6)) + (fresh ? 24 : 18));
  // a finished card has more under it, in some languages on one line more
  const BOTTOM = side ? 32 : home ? 128 : fresh ? Math.max(236, footEl.offsetHeight + 10) : note.hidden ? 124 : Math.max(124, footEl.offsetHeight + 14);
  view.style.setProperty('--cv-top', `${TOP}px`);
  view.style.setProperty('--cv-bottom', `${BOTTOM}px`);
  const availW = W - 24, availH = Math.max(200, H - TOP - BOTTOM - 16);
  const byH = availH * 9 / 16;
  let pw;
  if (2 * byH <= availW - 24) { cv.mode = 'wide'; pw = byH; }
  else if ((availW - 24) / 2 >= byH * 0.8) { cv.mode = 'wide'; pw = (availW - 24) / 2; }
  else { cv.mode = 'pan'; pw = Math.min(byH, availW * 0.84); }
  // centred on whole pixels, or its picture is soft
  cv.pw = Math.floor(pw); cv.pw -= (W - cv.pw) % 2;
  cv.ph = Math.floor(cv.pw * 16 / 9); cv.ph -= (H - TOP - BOTTOM - cv.ph) & 1;
  view.style.setProperty('--pw', `${cv.pw}px`);
  view.style.setProperty('--ph', `${cv.ph}px`);
  view.classList.toggle('is-pan', cv.mode === 'pan');
  place();
  if (cv.shown) renderPage();
  refreshScene();
  refreshDock(true);
}

// Where the card sits sideways. The card element is the right-hand page; the opened cover hangs
// off its left edge. Wide: the spread is centred. Narrow: the page in focus is centred.
const openX = (focus = cv.focus) => (cv.mode === 'wide' ? cv.pw / 2 : (focus === 'letter' ? 0 : cv.pw));
function place() {
  stopSettle();
  card.style.transform = `translateX(${cv.open ? openX() : 0}px)`;
  view.classList.toggle('is-focus-scene', cv.open && cv.mode === 'pan' && cv.focus === 'scene');
  updateHint();
  refreshDock();
}

function updateHint() {
  // only the cover needs words; the tree and the gifts show how they work by themselves
  let text = '';
  if (cv.locked) text = t('card.hintLocked');
  else if (!cv.open) text = t('card.hintOpen');
  if (hintEl.textContent === text) return;
  hintEl.textContent = text;
  hintEl.classList.toggle('is-on', !!text);
  clearTimeout(hintTimer);
  if (text) hintTimer = setTimeout(() => hintEl.classList.remove('is-on'), 4800);
}
let hintTimer = 0;

// ---------------- the left page: a snapshot of the real card ----------------
let sceneQueued = false;
export function refreshScene() {
  if (!cv.shown || sceneQueued) return;
  sceneQueued = true;
  requestAnimationFrame(() => { sceneQueued = false; buildScene(); });
}

// A static copy of the real card, scaled to `width` px. Canvases are copied pixel by pixel.
export function posterSnapshot(width) {
  const w = poster.offsetWidth, h = poster.offsetHeight;
  if (!w || !h || !width) return null;
  const clone = poster.cloneNode(true);
  clone.removeAttribute('id');
  clone.classList.remove('is-docked');
  clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  clone.querySelectorAll('.morph-canvas, .share-face, .swipe-hint, .tear-hint, .reveal-complete, .gift-pile, .tree-handles').forEach(n => n.remove());
  clone.querySelectorAll('button, [tabindex]').forEach(n => n.setAttribute('tabindex', '-1'));
  clone.setAttribute('aria-hidden', 'true');
  const src = poster.querySelectorAll('canvas');
  const dst = clone.querySelectorAll('canvas');
  dst.forEach((c, i) => {
    const s = src[i];
    if (!s || !s.width) return;
    c.width = s.width; c.height = s.height;
    try { c.getContext('2d').drawImage(s, 0, 0); } catch (_) {}
  });
  clone.classList.add('gc-poster');
  clone.style.maxWidth = 'none';
  clone.style.opacity = '1';
  clone.style.width = `${w}px`;
  clone.style.height = `${h}px`;
  clone.style.transform = `scale(${width / w})`;
  return clone;
}

function buildScene() {
  const clone = posterSnapshot(cv.pw);
  if (clone) scene.replaceChildren(clone);
}

// ---------------- open / close ----------------
export function setLocked(locked) {
  cv.locked = locked;
  card.classList.toggle('is-locked', locked);
  card.classList.toggle('is-tease', !locked && !cv.open);
  updateHint();
}

function openSound() {
  noiseBurst({ dur: 0.5, f0: 1400, f1: 500, q: 0.6, vol: 0.09 });
  tone(784, { delay: 0.35, dur: 0.8, vol: 0.06 });
  buzz(12);
}

export async function openCard({ silent = false } = {}) {
  if (cv.open || cv.locked) return;
  cv.open = true;
  cv.focus = cv.mode === 'pan' ? 'scene' : 'letter';     // narrow screens open on the tree
  card.classList.remove('is-tease');
  if (card.classList.contains('is-sealed')) {
    seal.classList.add('is-breaking');
    setTimeout(() => { card.classList.remove('is-sealed'); seal.classList.remove('is-breaking'); }, 650);
  }
  card.classList.add('is-open');
  if (!silent) openSound();
  place();
  refreshScene();
  emit('card:opened');
}

export function closeCard() {
  cv.open = false;
  cv.focus = 'letter';
  view.classList.remove('is-nudge');
  card.classList.remove('is-open');
  card.classList.toggle('is-tease', !cv.locked);
  place();
}

export function setFocus(next) {
  if (cv.focus === next) return;
  cv.focus = next;
  view.classList.remove('is-nudge');
  noiseBurst({ dur: 0.18, f0: 2200, f1: 900, q: 0.7, vol: 0.04 });
  place();
}

export async function breakSeal() {
  if (prefersReducedMotion()) { setLocked(false); return; }
  seal.classList.add('is-breaking');
  tone(1046.5, { dur: 0.5, vol: 0.08 });
  tone(1318.5, { delay: 0.08, dur: 0.6, vol: 0.07 });
  buzz([10, 40, 18]);
  await wait(650);
  seal.classList.remove('is-breaking');
  setLocked(false);
}

let stampTimer = 0;
// The wax seal being pressed onto the closed card (the maker chose to seal it).
export function stampSeal() {
  card.classList.remove('is-stamp');
  void card.offsetWidth;
  card.classList.add('is-stamp');
  setTimeout(() => { tone(196, { dur: 0.25, vol: 0.09 }); noiseBurst({ dur: 0.12, f0: 500, f1: 200, q: 1.2, vol: 0.1 }); buzz(18); }, 380);
  // the seal stays on the card until the maker opens it (then it cracks)
  clearTimeout(stampTimer);
  stampTimer = setTimeout(() => { card.classList.add('is-sealed'); card.classList.remove('is-stamp'); }, 1150);
}
// A card that was sealed with wax shows its seal (the maker looking at their own card).
export function setSealed(on) {
  clearTimeout(stampTimer);
  card.classList.toggle('is-sealed', !!on);
  card.classList.remove('is-stamp');
}

// The hint of a closed card (fx/hints.js): the cover lifts a little and falls back.
export function peekCover() {
  card.classList.remove('is-tease', 'is-peek');
  void card.offsetWidth;
  card.classList.add('is-peek');
  noiseBurst({ dur: 0.16, f0: 1800, f1: 700, q: 0.7, vol: 0.04 });
  setTimeout(() => card.classList.remove('is-peek'), 700);
}

// ---------------- show / hide ----------------
// config: { title, locked, banner, actions: [{ label, primary, send, onClick, quiet }], open, note: false | true | 'fly' }
export function showCard(config) {
  cv.shown = true;
  view.hidden = false;
  appShell.classList.add('has-card-view');
  view.classList.toggle('is-fresh', !!config.fresh);
  titleEl.textContent = config.title || '';
  setBanner(config.banner || '');
  setActions(config.actions || []);
  showNote(!!config.note, { fly: config.note === 'fly' });
  renderFaces();
  if (config.open === false || config.locked) closeCard();
  setLocked(!!config.locked);
  layout();
  requestAnimationFrame(() => view.classList.add('is-shown'));
  setTimeout(refreshScene, 250);
  night.start();
}

// A card that has just come by link drifts down out of the night and settles in front of you.
export function arrive() {
  if (prefersReducedMotion()) return;
  view.classList.remove('is-arrive');
  void view.offsetWidth;
  view.classList.add('is-arrive');
  try {                                  // (before any touch the browser may refuse sound: never mind)
    noiseBurst({ dur: 0.9, f0: 500, f1: 1400, q: 0.4, vol: 0.03 });
    tone(659.25, { delay: 2.05, dur: 0.8, vol: 0.045 }); tone(987.77, { delay: 2.17, dur: 1.1, vol: 0.035 });
  } catch (_) {}
  setTimeout(() => view.classList.remove('is-arrive'), 2900);
}

export function hideCard() {
  undock();
  cv.shown = false;
  view.hidden = true;
  night.stop();
  card.classList.remove('is-sealed', 'is-stamp');
  view.classList.remove('is-shown', 'is-nudge');
  appShell.classList.remove('has-card-view');
  hideDialog();
  closeCard();
}

export function setBanner(text) {
  bannerEl.textContent = text;
  bannerEl.hidden = !text;
}

// send: this one hands the card over; only that is red
export function setActions(list) {
  actionsEl.textContent = '';
  list.forEach(a => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `gcv-btn${a.primary ? ' is-primary' : ''}${a.send ? ' is-send' : ''}${a.quiet ? ' is-quiet' : ''}`;
    b.textContent = a.label;
    if (a.id) b.id = a.id;
    b.addEventListener('click', a.onClick);
    actionsEl.appendChild(b);
  });
}

// the letter under the card already shown
export function addNote() {
  if (!note.hidden) return;
  showNote(true, { fly: true });
  layout();
}

export function setTitle(text) { titleEl.textContent = text; }

// ---------------- dialogs ----------------
// spec: { art, title, body, buttons: [{ label, primary, send, onClick }] }
export function showDialog(spec) {
  dialogBox.textContent = '';
  if (spec.artHTML) {
    const art = document.createElement('div');
    art.className = 'gcv-dialog-art is-html';
    art.innerHTML = spec.artHTML;
    dialogBox.appendChild(art);
  } else if (spec.art !== false) {
    const img = document.createElement('img');
    img.className = 'gcv-dialog-art';
    img.src = spec.art || 'assets/art/gift3.webp';
    img.alt = '';
    dialogBox.appendChild(img);
  }
  const h = document.createElement('h3');
  h.className = 'gcv-dialog-title';
  h.textContent = spec.title;
  dialogBox.appendChild(h);
  if (spec.fields) spec.fields.forEach(f => {
    const label = document.createElement('label');
    label.className = 'gcv-dialog-field';
    label.innerHTML = `<span>${f.label}</span>`;
    const input = document.createElement('input');
    Object.assign(input, { type: 'text', maxLength: 12, autocomplete: 'off', placeholder: f.placeholder, value: f.value || '' });
    input.addEventListener('input', () => f.onInput(input.value));
    label.appendChild(input);
    dialogBox.appendChild(label);
  });
  dialogEl.classList.toggle('has-fields', !!spec.fields);
  if (spec.body) {
    const p = document.createElement('p');
    p.className = 'gcv-dialog-body';
    p.textContent = spec.body;
    dialogBox.appendChild(p);
  }
  const row = document.createElement('div');
  row.className = 'gcv-dialog-actions';
  spec.buttons.forEach(bt => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `gcv-dialog-btn${bt.primary ? ' is-primary' : ''}${bt.send ? ' is-send' : ''}`;
    b.textContent = bt.label;
    if (bt.sub) { const sm = document.createElement('small'); sm.textContent = bt.sub; b.appendChild(sm); }
    if (bt.id) b.id = bt.id;
    b.addEventListener('click', bt.onClick);
    row.appendChild(b);
  });
  dialogBox.appendChild(row);
  dialogEl.hidden = false;
  refreshDock();
  dialogBox.classList.remove('is-in');
  void dialogBox.offsetWidth;
  dialogBox.classList.add('is-in');
  const first = row.querySelector('.is-primary') || row.querySelector('button');
  if (first && !spec.fields) first.focus({ preventScroll: true });
}

export function hideDialog() { dialogEl.hidden = true; refreshDock(); }

// ---------------- the real tree, laid over the left page ----------------
// Docked = #poster sits exactly over the scene snapshot (same corner, same size), above the
// card view, so touches reach the real tree. It never moves while docked; any change in the
// card first takes it off again (the snapshot is rebuilt so nothing jumps).
const dock = { seq: 0 };
const overlayOpen = () => !$('xSheet').hidden;
function wantDock() {
  return cv.shown && cv.open && !cv.locked && !drag && app.resultMode && dialogEl.hidden
    && !view.classList.contains('is-swapping') && !overlayOpen()
    && (cv.mode === 'wide' || cv.focus === 'scene');
}
function undock() {
  dock.seq += 1;
  if (!cv.docked) return;
  buildScene();
  poster.classList.remove('is-docked');
  poster.style.transform = '';
  cv.docked = false;
  emit('card:docked', false);
}
function placePoster() {
  poster.style.transform = 'none';
  poster.classList.add('is-docked');
  const p = poster.getBoundingClientRect();
  const s = scene.getBoundingClientRect();
  if (!p.width) return;
  poster.style.transform = `translate(${(s.left - p.left).toFixed(2)}px, ${(s.top - p.top).toFixed(2)}px) scale(${(s.width / p.width).toFixed(5)})`;
}
// keep: stay docked and just re-measure (a resize); otherwise take it off now and dock again
// once the card has come to rest.
export function refreshDock(keep = false) {
  const seq = ++dock.seq;
  if (!wantDock()) { dock.seq -= 1; undock(); return; }
  if (cv.docked && !keep) { dock.seq -= 1; undock(); dock.seq = seq; }
  let last = '', still = 0;
  const step = () => {
    if (seq !== dock.seq || !wantDock()) return;
    const r = scene.getBoundingClientRect();
    const key = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)}`;
    const busy = settle || card.getAnimations({ subtree: true }).some(a => a.playState === 'running' && a.effect && a.effect.getComputedTiming().iterations !== Infinity);
    still = key === last && !busy ? still + 1 : 0;
    last = key;
    if (still < 3) { requestAnimationFrame(step); return; }
    placePoster();
    if (!cv.docked) { cv.docked = true; emit('card:docked', true); }
  };
  requestAnimationFrame(step);
}

// ---------------- dragging: the cover and the pages follow the finger ----------------
// drag.kind: 'cover' (opening or closing; p = how open, 0..1) or 'pan' (narrow screens: x)
let drag = null;
let suppressClickUntil = 0;

function setCoverInstant(p, x) {
  coverEl.style.transition = 'none';
  card.style.transition = 'none';
  coverEl.style.transform = `translateZ(1px) rotateY(${(-180 * p).toFixed(2)}deg)`;
  card.style.transform = `translateX(${x.toFixed(1)}px)`;
}
// Where the cover and the card are right now, also in the middle of a turn.
function live() {
  const c = new DOMMatrix(getComputedStyle(coverEl).transform);
  return { p: Math.abs(Math.atan2(-c.m13, c.m11)) / Math.PI, x: new DOMMatrix(getComputedStyle(card).transform).m41 };
}
// After the finger: a spring carries on at the finger's speed. Anything else that wants to move
// the card (place()) takes over from wherever it is.
let settle = null;
function stopSettle() {
  if (!settle) return;
  settle.stop();
  settle = null;
  coverEl.style.transition = '';
  card.style.transition = '';
  coverEl.style.transform = '';
}
function settleCover(p, to, v, x, xTo) {
  // sideways the card travels with the cover; what is left of any difference fades with it
  const off = x - p * (to ? xTo : drag0.xOpen), xOpen = to ? xTo : drag0.xOpen, span = Math.abs(to - p) || 1;
  settle = spring({
    from: p * 1000, to: to * 1000, v: v * 1000, response: 0.55, eps: 0.6,
    step: q => { const c = clamp01(q / 1000); setCoverInstant(c, c * xOpen + off * Math.min(1, Math.abs(to - c) / span)); },
    done: rest
  });
}
function settlePan(x, to, v) {
  card.style.transition = 'none';
  settle = spring({ from: x, to, v, damping: Math.abs(v) > 300 ? 0.86 : 1, response: 0.4, step: q => { card.style.transform = `translateX(${q.toFixed(1)}px)`; }, done: rest });
}
// Arrived: the same place, held by the stylesheet again.
function rest() {
  settle = null;
  coverEl.style.transform = '';
  void card.offsetWidth;
  coverEl.style.transition = '';
  card.style.transition = '';
}
let drag0 = null;      // the drag that was just let go

card.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, kind: null, speed: tracker() };
  drag.speed.add(e.clientX, e.timeStamp);
});

// a drag that began on the page around the tree (tree/rotate.js): from here on it is the card's
on('card:grab', ({ event, x0, y0 }) => {
  drag = { id: event.pointerId, x0, y0, kind: null, speed: tracker() };
  drag.speed.add(x0, event.timeStamp - 16);
  moveDrag(event);
});

function moveDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
  drag.speed.add(e.clientX, e.timeStamp);
  if (!drag.kind) {
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    if (cv.locked) { drag = null; return; }
    const right = dx > 0;
    const at = live();                          // it may still be turning: catch it where it is
    const turning = at.p > 0.02 && at.p < 0.98;
    if (turning) {
      drag.kind = 'cover'; drag.p0 = at.p; drag.xOpen = openX(cv.mode === 'pan' ? 'scene' : 'letter');
    } else if (!cv.open) {
      if (right) { drag = null; return; }
      drag.kind = 'cover'; drag.p0 = 0; drag.xOpen = openX(cv.mode === 'pan' ? 'scene' : 'letter');
    } else if (cv.mode === 'wide') {
      if (!right) { drag = null; return; }
      drag.kind = 'cover'; drag.p0 = 1; drag.xOpen = openX();
    } else if (cv.focus === 'letter') {
      if (!right) { drag = null; return; }
      drag.kind = 'pan'; drag.x1 = at.x;
    } else {
      // on the tree page: right closes the cover, left goes back to the letter
      if (right) { drag.kind = 'cover'; drag.p0 = 1; drag.xOpen = openX('scene'); } else { drag.kind = 'pan'; drag.x1 = at.x; }
    }
    if (settle) { settle.stop(); settle = null; }
    if (drag.kind === 'cover') drag.off = at.x - drag.p0 * drag.xOpen;
    ensureAudio();
    undock();
    card.classList.remove('is-tease', 'is-peek');
    view.classList.remove('is-nudge');
    drag.x0 = e.clientX;
    try { card.setPointerCapture(e.pointerId); } catch (_) {}
  }
  const ddx = e.clientX - drag.x0;
  if (Math.abs(ddx - (drag.sndX || 0)) > 22) { sfx.slide(Math.min(1, Math.abs(drag.speed.velocity(e.timeStamp)) / 1200)); drag.sndX = ddx; }
  if (drag.kind === 'cover') {
    drag.p = clamp01(drag.p0 - ddx / (cv.pw * 0.95));
    drag.x = drag.p * drag.xOpen + drag.off;
    setCoverInstant(drag.p, drag.x);
  } else {
    const lo = 0, hi = cv.pw;
    let x = drag.x1 + ddx;
    if (x < lo) x = lo + rubber(x - lo, cv.pw * 0.5);
    if (x > hi) x = hi + rubber(x - hi, cv.pw * 0.5);
    card.style.transition = 'none';
    card.style.transform = `translateX(${x.toFixed(1)}px)`;
    drag.x = x;
  }
  e.preventDefault();
}
window.addEventListener('pointermove', moveDrag, { passive: false });

function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (!d.kind) return;
  suppressClickUntil = performance.now() + 350;
  drag0 = d;
  const v = e.type === 'pointercancel' ? 0 : d.speed.velocity(e.timeStamp);        // px/s, + is right
  if (d.kind === 'cover') {
    const reach = cv.pw * 0.95;
    const p = d.p == null ? d.p0 : d.p, x = d.x == null ? p * d.xOpen + d.off : d.x;
    const open = Math.abs(v) > 260 ? v < 0 : p - project(v) / reach > 0.5;
    if (open) {
      const wasOpen = cv.open;
      cv.open = false;
      openCard({ silent: wasOpen });
      if (wasOpen && cv.mode === 'pan') { cv.focus = 'scene'; place(); }
    } else {
      if (cv.open) noiseBurst({ dur: 0.35, f0: 900, f1: 400, q: 0.6, vol: 0.06 });
      closeCard();
    }
    settleCover(p, open ? 1 : 0, -v / reach, x, openX());
  } else {
    const x = d.x == null ? d.x1 : d.x;
    const toScene = Math.abs(v) > 260 ? v > 0 : x + project(v) > cv.pw / 2;
    if (toScene !== (cv.focus === 'scene')) setFocus(toScene ? 'scene' : 'letter'); else place();
    settlePan(x, openX(), v);
  }
}
window.addEventListener('pointerup', e => { endDrag(e); });
window.addEventListener('pointercancel', endDrag);

// Chrome's hit testing inside a 3D-transformed card is unreliable (a click on the tree can
// report the card itself as the target), so real clicks are resolved by their coordinates.
function hitAt(e) {
  if (!e.detail && !e.clientX && !e.clientY) {   // keyboard / scripted click: trust the target
    return { tree: !!e.target.closest('.gc-back'), letter: !!e.target.closest('.gc-inside'), gift: e.target.closest('.lp-gift') };
  }
  const x = e.clientX, y = e.clientY;
  const within = el => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const letter = within(insideEl);
  const gift = letter ? [...page.querySelectorAll('.lp-gift')].reverse().find(within) || null : null;
  return { tree: !letter && within(back), letter, gift };
}

card.addEventListener('click', e => {
  if (performance.now() < suppressClickUntil) return;
  if (!cv.open) {
    if (cv.locked) { if (cv.onLockedTap) cv.onLockedTap(); return; }
    openCard();
    return;
  }
  const hit = hitAt(e);
  if (cv.mode === 'pan') {
    if (hit.tree && cv.focus === 'letter') { setFocus('scene'); return; }
    if (hit.letter && cv.focus === 'scene') { setFocus('letter'); return; }
  }
  if (hit.gift) openUnwrap(Number(hit.gift.dataset.index));
});

card.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  if (!cv.open) { if (cv.locked) { if (cv.onLockedTap) cv.onLockedTap(); } else openCard(); }
});

// ---------------- keep the snapshot fresh ----------------
['pyramid:synced', 'reveal:prepare', 'gifts:changed'].forEach(name => on(name, () => setTimeout(refreshScene, 60)));
onImageLoad(() => { refreshScene(); if (cv.shown) renderPage(); });
if ('ResizeObserver' in window) new ResizeObserver(() => { if (cv.shown) layout(); }).observe(view);
window.addEventListener('resize', () => { if (cv.shown) layout(); }, { passive: true });

window.__card = { cv, openCard, closeCard, setFocus, refreshScene, refreshDock };
