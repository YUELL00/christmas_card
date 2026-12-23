// The kraft-paper strips that cover the tree: one per row and per pyramid face.
// Creating them, keeping them on their rows, counting what is torn, and the finale.

import { prefersReducedMotion } from '../core/env.js';
import { t } from '../i18n/index.js';
import { poster, composition, treeTrunk, tearHint, revealComplete, $ } from '../core/dom.js';
import { toName, fromName } from '../editor/settings.js';
import { app, on, emit, faceText } from '../core/state.js';
import { sfx, buzz } from '../fx/audio.js';
import { paperFall } from '../fx/confetti.js';
import { pyr, faceEls, pyrState, faceData, frontIndex, nudgeTree } from '../tree/pyramid.js';
import { reach } from '../skins/words.js';
import { applyPeel } from './peel.js';
import { hashString, mulberry32 } from '../core/util.js';

const revealTitle = $('revealTitle');
const revealFrom = $('revealFrom');
let removedStickers = 0;
let totalStickers = 0;
let tornAll = false;

const FACE_NAMES = ['strip.faceFront', 'strip.faceRight', 'strip.faceBack', 'strip.faceLeft'];
const STICKER_FACES = [0, 1, 2, 3];
const stickerKeys = new Set();

export function clearStickers() {
  stickerKeys.clear();
  pyr.querySelectorAll('.paper-sticker').forEach(el => el.remove());
}

// One sticker per row of each face. Each lives INSIDE its face, so it inherits the
// face's 3D transform and can never float or lag behind while the tree turns.
function ensurePaperStickers() {
  if (!app.resultMode) return;
  faceData.forEach((data, k) => data.strips.forEach((strip, index) => {
    const isTrunk = strip.trunk;
    const targetType = isTrunk ? 'trunk' : 'row';
    const key = `${targetType}-${index}-${k}`;
    if (stickerKeys.has(key)) return;
    stickerKeys.add(key);
    const label = isTrunk ? t('strip.trunk') : t('strip.row', { n: index + 1 });
    const sticker = document.createElement('button');
    sticker.type = 'button';
    sticker.className = 'paper-sticker';
    sticker.setAttribute('aria-label', t('strip.aria', { label, face: t('strip.face', { face: t(FACE_NAMES[k]) }) }));
    sticker.setAttribute('title', t('strip.title', { label }));
    Object.assign(sticker.dataset, { pieceIndex: index, targetType, targetIndex: index, face: k, label });
    sticker.style.setProperty('--texture-x', `${(index * 37 + k * 23) % 120}px`);
    sticker.style.setProperty('--texture-y', `${(index * 53 + k * 41) % 120}px`);
    const faceRemain = document.createElement('span');
    faceRemain.className = 'paper-face is-remain';
    const faceFlap = document.createElement('span');
    faceFlap.className = 'paper-face is-flap';
    sticker.append(faceRemain, faceFlap);
    sticker._peel = { f: 0, dir: 1, theta: 0 };
    faceEls[isTrunk ? 'trunk' : 'canopy'][k].layer.appendChild(sticker);
  }));
  totalStickers = stickerKeys.size;
}

// The surprise is complete once one side is bare: the tree lights up, the rest of the card goes on. Sides
// that say something else are a second helping: the tree twitches and the dots show there is more.
const bare = k => !!faceData[k] && faceData[k].strips.length > 0 && tornByFace[k] >= faceData[k].strips.length;
const words = k => faceText(app.doc, k).trim();
const waiting = k => !STICKER_FACES.some(j => bare(j) && words(j) === words(k));
const manyWords = () => STICKER_FACES.some(k => words(k) !== words(0));
const sideDone = () => totalStickers > 0 && STICKER_FACES.some(bare);
const allSeen = () => totalStickers > 0 && !STICKER_FACES.some(waiting);
// the side in front is bare, but another one still has something new to say
export const turnWanted = () => bare(frontIndex()) && !allSeen();

// four dots under a tree with different words on its sides: which are uncovered (the ring is the one in front)
const dots = document.createElement('div');
dots.className = 'face-dots';
dots.innerHTML = '<i></i><i></i><i></i><i></i>';
dots.hidden = true;
poster.appendChild(dots);
const tornByFace = [0, 0, 0, 0];
function updateDots() {
  dots.hidden = !app.resultMode || !totalStickers || !manyWords();
  [...dots.children].forEach((dot, k) => {
    dot.classList.toggle('is-done', !waiting(k));
    dot.classList.toggle('is-front', k === frontIndex());
  });
}

// Torn paper edges: an outline per strip, used as the faces' clip-path (reveal/peel.js clips it
// again at the fold, so the folded-back flap keeps the same ragged edge). Clip paths are cheap to
// draw, unlike masks. Ends are torn, long sides only a little uneven. Seeded per strip, so the
// same card always tears the same way; rebuilt only when the strip's size changes.
export function deckle(sticker, w, h) {
  const W = Math.round(w), H = Math.round(h);
  const key = `${W}x${H}`;
  if (!W || !H || sticker._deckle === key) return;
  const rnd = mulberry32(hashString(`${sticker.dataset.targetType}${sticker.dataset.targetIndex}-${sticker.dataset.face}`));
  const J = Math.min(7, W * 0.035), j = Math.min(1.4, H * 0.03);
  const pts = [];
  const step = 3.2;
  for (let x = J; x <= W - J; x += step * 3) pts.push([x, rnd() * j]);                     // top
  for (let y = 0; y <= H; y += step) pts.push([W - J * (0.15 + rnd() * 0.85), y]);           // right end
  for (let x = W - J; x >= J; x -= step * 3) pts.push([x, H - rnd() * j]);                   // bottom
  for (let y = H; y >= 0; y -= step) pts.push([J * (0.15 + rnd() * 0.85), y]);               // left end
  // drawn at the strip's current size; scaled if the strip is a hair different at draw time
  sticker._deckle = key;
  sticker._edge = { W: w, H: h, pts };
  applyPeel(sticker, sticker._peel ? sticker._peel.f : 0, sticker._peel ? sticker._peel.dir : 1, sticker._peel ? sticker._peel.theta : 0);
  if (!sticker.style.rotate) {
    sticker.style.rotate = `${((rnd() - 0.5) * 1.8).toFixed(2)}deg`;
    // each strip a slightly different piece of paper, so the layers read as separate strips
    const tone = rnd() * 2 - 1;   // -1 darker … +1 lighter
    sticker.style.setProperty('--paper-dark', Math.max(0, -tone * 0.12).toFixed(3));
    sticker.style.setProperty('--paper-light', Math.max(0, tone * 0.1).toFixed(3));
  }
}

// Stickers are positioned in the composition's own (unscaled) pixel space, which is
// exactly the coordinate system of every face.
function syncStickerPositions() {
  if (!app.resultMode) return;
  ensurePaperStickers();
  const posterWidth = poster.clientWidth;
  // Strips overlap a little (like paper slapped on in a hurry), so no letter shows between them.
  const sideBleed = Math.max(6, posterWidth * 0.02) + reach();
  const overlap = Math.max(3, posterWidth * 0.012);
  pyr.querySelectorAll('.paper-sticker').forEach(sticker => {
    if (sticker.dataset.removing === 'true') return;
    const data = faceData[Number(sticker.dataset.face)];
    const s = data && data.strips[Number(sticker.dataset.targetIndex)];
    if (!s) return;
    const top = Math.min(s.box.top, s.v.top) - overlap / 2;
    const width = s.v.right - s.v.left + sideBleed * 2;
    const height = Math.max(s.box.bottom, s.v.bottom) + overlap / 2 - top;
    Object.assign(sticker.style, { left: `${s.v.left - sideBleed}px`, top: `${top}px`, width: `${width}px`, height: `${height}px` });
    deckle(sticker, width, height);
    if (sticker._peel && sticker._peel.f > 0) applyPeel(sticker, sticker._peel.f, sticker._peel.dir, sticker._peel.theta);
  });
  updateDots();
}


export function updateRevealProgress() {
  if (removedStickers > 0 && (pyrState.hasRotated || removedStickers >= 3)) tearHint.hidden = true;
  if (sideDone()) {
    if (!app.finaleFired) { app.finaleFired = true; personalizeReveal(); playFinale(); emit('reveal:complete'); }
    poster.classList.add('is-revealed');
    revealComplete.hidden = false;
    tearHint.hidden = true;
  } else {
    app.finaleFired = false;
    poster.classList.remove('is-revealed');
    revealComplete.hidden = true;
  }
}

export function prepareReveal() {
  emit('reveal:prepare');
  clearStickers();
  removedStickers = 0;
  totalStickers = 0;
  tornAll = false;
  tornByFace.fill(0);
  ensurePaperStickers();
  poster.classList.remove('is-revealed');
  personalizeReveal();
  tearHint.hidden = false;
  revealComplete.hidden = true;
  syncStickerPositions();
  updateRevealProgress();
}

function personalizeReveal() {
  const to = toName();
  const from = fromName();
  revealTitle.textContent = to ? t('reveal.titleTo', { to }) : t('ui.revealTitle');
  revealFrom.textContent = from ? `—— ${from}` : '';
  revealFrom.hidden = !from;
  tearHint.textContent = to
    ? t('reveal.hintTo', { to })
    : t('reveal.hint');
}

// The last strip is gone: the page dims for a moment and the tree lights up from the bottom, line by
// line, until the star is lit and the light is back; then a little paper comes down.
function playFinale() {
  const rows = [...poster.querySelectorAll('.face')].flatMap(f => [...f.querySelectorAll('.tree-row')].reverse());
  const per = new Map(), GAP = 120, FIRST = 420;
  const fast = prefersReducedMotion();
  if (fast) { sfx.finale(); return; }
  rows.forEach(r => { const f = r.closest('.face'); const k = per.get(f) || 0; per.set(f, k + 1); r.style.setProperty('--lit', `${FIRST + (k + 1) * GAP}ms`); });
  poster.querySelectorAll('.face .tree-trunk').forEach(r => r.style.setProperty('--lit', `${FIRST}ms`));
  const n = Math.max(0, ...per.values()), star = FIRST + (n + 1) * GAP;
  poster.style.setProperty('--star-at', `${star}ms`);
  poster.classList.remove('is-lit'); void poster.offsetWidth; poster.classList.add('is-lit');
  for (let i = 0; i <= n; i += 1) setTimeout(() => sfx.note(Math.min(7, i)), FIRST + i * GAP);
  setTimeout(() => { sfx.finale(); buzz([30, 40, 30, 40, 90]); }, star);
  setTimeout(() => paperFall(), star + 450);
  setTimeout(() => {
    poster.classList.remove('is-lit');
    poster.style.removeProperty('--star-at');
    poster.querySelectorAll('.tree-row, .tree-trunk').forEach(r => r.style.removeProperty('--lit'));
  }, star + 2400);
}

on('pyramid:synced', syncStickerPositions);

on('pyramid:settled', updateDots);
on('strip:torn', sticker => {
  const k = sticker ? Number(sticker.dataset.face) : frontIndex();
  tornByFace[k] += 1;
  removedStickers = Math.min(totalStickers, removedStickers + 1);
  const first = !app.finaleFired;
  if (!sideDone() || app.finaleFired) sfx.note(Math.min(7, (removedStickers - 1) % 8));
  updateRevealProgress();
  updateDots();
  // this side is done and another says something else: the tree twitches, inviting a turn
  if (turnWanted()) setTimeout(() => { if (turnWanted()) nudgeTree(); }, first ? 4200 : 500);
  // every side bare, though nobody asked for it: a little more paper
  if (!tornAll && removedStickers >= totalStickers && STICKER_FACES.length > 1) { tornAll = true; paperFall(22); }
});

on('result:leave', () => {
  clearStickers();
  poster.classList.remove('is-revealed');
  totalStickers = 0;
  removedStickers = 0;
  tearHint.hidden = true;
  revealComplete.hidden = true;
  dots.hidden = true;
});
