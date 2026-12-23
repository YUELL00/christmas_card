// Swipe up on the card: the text tree dissolves into particles that become the share QR
// (share/morph.js draws them). Swipe down turns the QR back into the tree.
//
// flip.ang is the progress in degrees, 0 = tree, 180 = QR (p = ang / 180). The finger only
// TRIGGERS the change (a clear upward swipe, or a downward one on the QR side). The particle
// show then plays on its own timeline (FLIP_MS), independent of where the finger is or goes.
// Gesture ownership is decided by input/gestures.js.

import { t } from '../i18n/index.js';
import { $, poster, shareFace } from '../core/dom.js';
import { prefersReducedMotion } from '../core/env.js';
import { app, on, emit } from '../core/state.js';
import { clamp01, smooth } from '../core/util.js';
import { ensureAudio, noiseBurst, buzz } from '../fx/audio.js';
import { pyr } from '../tree/pyramid.js';
import { buildMorph, drawMorph, showMorphCanvas, warmInk as warmInkWhenIdle } from './morph.js';
import { prepareShare } from './share-face.js';

const swipeHint = $('swipeHint');
const swipeText = swipeHint.querySelector('.swipe-text');
const swipeChev = swipeHint.querySelector('.swipe-chev');
const rewardSheet = $('rewardSheet');

const flip = { ang: 0, drag: null, spring: null, raf: 0, viaKey: false, suppressClickUntil: 0, morph: null };
const FLIP_MS = 1500;      // the particle show: tree -> QR
const FLIP_BACK_MS = 1100; // QR -> tree
const TRIGGER_PX = 36;     // how far a swipe must travel to start it
const easeInOut = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const canFlip = () => app.resultMode && app.canShare;
export const onQrSide = () => flip.ang > 90;
const isMoving = () => !!(flip.drag || flip.spring);
const warmInk = () => warmInkWhenIdle(isMoving);

function renderFlip() {
  const p = clamp01(flip.ang / 180);
  const moving = isMoving();
  const atRest = !moving && (p === 0 || p === 1);
  const onBack = p > 0.5;
  if (atRest) {
    flip.morph = null;                               // next swipe re-reads the tree (strips may have come off)
    showMorphCanvas(false);
    pyr.style.opacity = p === 1 ? '0' : '';
    shareFace.style.opacity = '';
    shareFace.style.transform = '';
  } else {
    if (!flip.morph) flip.morph = buildMorph();
    showMorphCanvas(!!flip.morph);
    // without the QR geometry yet, the tree simply fades while we wait
    pyr.style.opacity = String(1 - smooth(0.02, flip.morph ? 0.1 : 0.6, p));
    const qa = smooth(0.86, 1, p);
    shareFace.style.opacity = String(qa);
    shareFace.style.transform = `translate(-50%, calc(-50% + ${((1 - qa) * 6).toFixed(2)}px))`;
    drawMorph(flip.morph, p);
  }
  shareFace.classList.toggle('is-shown', p > 0.84);
  poster.classList.toggle('is-qr-side', p > 0.01);
  pyr.classList.toggle('is-flipping', moving);
  shareFace.classList.toggle('is-flipping', moving);
  swipeHint.classList.toggle('is-back', onBack);
  swipeText.textContent = onBack ? t('swipe.back') : t('ui.swipeText');
  swipeChev.classList.toggle('is-down', onBack);
  swipeHint.setAttribute('aria-label', onBack ? t('swipe.backAria') : t('a11y.swipeHint'));
}

function onFlipSettled() {
  const onBack = flip.ang > 90;
  pyr.inert = onBack;
  shareFace.inert = !onBack;
  if (onBack) { swipeHint.classList.add('is-used'); emit('share:shown'); }
  else warmInk();
  if (flip.viaKey) {
    flip.viaKey = false;
    (onBack ? $('copyLink') : pyr).focus({ preventScroll: true });
  }
}

function kickFlip() { if (!flip.raf) flip.raf = requestAnimationFrame(flipTick); }
function flipTick(now) {
  flip.raf = 0;
  const an = flip.spring;
  if (an) {
    const k = Math.min(1, (now - an.t0) / an.dur);
    flip.ang = an.from + (an.T - an.from) * easeInOut(k);
    if (k >= 1) {
      flip.ang = an.T;
      flip.spring = null;
      renderFlip();
      onFlipSettled();
      return;
    }
  }
  renderFlip();
  if (flip.spring) kickFlip();
}

// Plays the show towards T (180 = QR, 0 = tree) on its own clock.
function settleFlip(T, fromSide) {
  if (T !== fromSide) { noiseBurst({ dur: 0.3, f0: 1500, f1: 420, q: 0.7, vol: 0.12 }); buzz(6); }
  flip.suppressClickUntil = performance.now() + 400;
  if (prefersReducedMotion()) {
    flip.spring = null;
    flip.ang = T;
    renderFlip();
    onFlipSettled();
    return;
  }
  if (T === 0) pyr.inert = false;                    // heading back to the tree: usable right away
  const dur = (T === 180 ? FLIP_MS : FLIP_BACK_MS) * Math.max(0.35, Math.abs(T - flip.ang) / 180);
  flip.spring = { T, from: flip.ang, t0: performance.now(), dur };
  kickFlip();
}

// 180 = show the QR, 0 = back to the tree (taps, keys, the reward sheet's share button).
export function flipTo(T) {
  if (!canFlip()) return;
  if (flip.spring ? flip.spring.T === T : flip.ang === T) return;
  if (T === 180) prepareShare();
  ensureAudio();
  settleFlip(T, flip.ang > 90 ? 180 : 0);
}

function resetFlip() {
  flip.drag = null;
  flip.spring = null;
  flip.ang = 0;
  renderFlip();
  onFlipSettled();
}

// ---- gesture owners (see input/gestures.js) ----

// Watches a vertical swipe and starts the show once it is clear enough. `side` is what is
// showing now: from the tree an UP swipe starts it, from the QR a DOWN swipe turns it back.
// After that the finger does nothing more (the owner lets the pointer go). Also used when a
// tear or a rotation turns out to be an upward swipe and hands the pointer over.
export function beginSwipeDrag(pointerId, y, captureEl, x = null) {
  const side = flip.ang > 90 ? 180 : 0;
  ensureAudio();
  let x0 = x;
  return {
    move(e) {
      e.preventDefault();
      if (flip.spring) return null;
      if (x0 === null) x0 = e.clientX;
      const dy = e.clientY - y, dx = e.clientX - x0;
      const up = side === 0 ? -dy : dy;
      if (up >= TRIGGER_PX && up > Math.abs(dx) * 0.8) {
        flipTo(side === 0 ? 180 : 0);
        return null;
      }
      return undefined;
    },
    end() {}
  };
}

// Pointer down while the swipe is in charge of the card: a show in flight swallows the touch;
// with the QR showing, wait to see whether this becomes a downward swipe. Otherwise null.
export function startSwipe(event) {
  if (!canFlip()) return null;
  if (flip.spring) return { move() { return undefined; }, end() {} };
  if (flip.ang <= 90) return null;
  const x0 = event.clientX, y0 = event.clientY;
  const watcher = beginSwipeDrag(event.pointerId, y0, poster, x0);
  return {
    move(e) {
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (dy > 8 && dy > Math.abs(dx) * 1.3) return watcher;
      if (Math.hypot(dx, dy) > 24) return null;      // not a downward swipe: let it go
      return undefined;
    },
    end() {}
  };
}

// ---- wiring ----

poster.addEventListener('click', event => {
  if (performance.now() < flip.suppressClickUntil) { event.preventDefault(); event.stopPropagation(); }
}, true);

// tapping the hint switches to whichever side is not showing
swipeHint.addEventListener('click', event => { flip.viaKey = event.detail === 0; flipTo(flip.ang > 90 ? 0 : 180); });

pyr.addEventListener('keydown', event => {
  if (event.key === 'ArrowUp' && canFlip()) { event.preventDefault(); flip.viaKey = true; flipTo(180); }
});
shareFace.addEventListener('keydown', event => {
  if (event.key === 'ArrowDown' && event.target.tagName !== 'INPUT') { event.preventDefault(); flip.viaKey = true; flipTo(0); }
});
window.addEventListener('keydown', event => {
  // Escape closes the reward sheet first (reward.js marks that keypress as handled)
  if (event.key === 'Escape' && !event.defaultPrevented && flip.ang > 90 && rewardSheet.hidden) { flip.viaKey = true; flipTo(0); }
});

on('result:enter', resetFlip);
on('result:leave', resetFlip);
on('reveal:reset', () => flipTo(0));
on('share:ready', () => {
  if (isMoving()) kickFlip();   // a swipe that began before the QR was ready
  warmInk();
});
on('pyramid:settled', warmInk);

window.__flip = { state: flip, flipTo, buildMorph, drawMorph: p => drawMorph(flip.morph, p) };   // handy for debugging / tests
