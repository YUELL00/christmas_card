// Peeling a paper strip: the fold physics, tearing off / sticking back, and the tear gesture.

import { poster } from '../core/dom.js';
import { app, on, emit } from '../core/state.js';
import { easeOutCubic, easeInCubic } from '../core/util.js';
import { ensureAudio, sfx, buzz } from '../fx/audio.js';
import { paperBurst } from '../fx/confetti.js';
import { pyr, canTear } from '../tree/pyramid.js';
import { canFlip, beginSwipeDrag } from '../share/swipe.js';

const stickerAnimations = new WeakMap();
const PEEL_GRAB = 0.012;      // radians of fold-line tilt per px of vertical drag
const PEEL_MAX_TILT = 0.45;

// Peel the sticker from one end. `f` is how far the fold line has travelled
// (px), `dir` is +1 when peeling from the left edge (dragged right) and -1
// when peeling from the right edge. The peeled part is mirrored over the
// fold line, exactly like a real sticker folding back on itself.
// The strip's torn outline (reveal/strips.js), in its own px, or its plain rectangle.
function outline(sticker, W, H) {
  const e = sticker._edge;
  if (!e) return [[0, 0], [W, 0], [W, H], [0, H]];
  const kx = W / e.W, ky = H / e.H;
  return e.pts.map(p => [p[0] * kx, p[1] * ky]);
}
// Keeps the part of polygon `poly` on the side where (x-px)*nx + (y-py)*ny >= 0.
function clipHalf(poly, px, py, nx, ny) {
  const out = [];
  const side = p => (p[0] - px) * nx + (p[1] - py) * ny;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const sa = side(a), sb = side(b);
    if (sa >= 0) out.push(a);
    if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}
const polyCss = poly => (poly.length < 3 ? 'polygon(0 0,0 0,0 0)' : `polygon(${poly.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`);

export function applyPeel(sticker, f, dir, theta, opacity = 1) {
  const remain = sticker.querySelector('.is-remain');
  const flap = sticker.querySelector('.is-flap');
  if (!remain || !flap) return;
  sticker._peel = { f, dir, theta };
  sticker.style.opacity = opacity >= 1 ? '' : String(Math.max(0, opacity));
  if (f <= 0.01) {
    remain.style.clipPath = sticker._edge ? polyCss(outline(sticker, sticker.offsetWidth, sticker.offsetHeight)) : '';
    flap.style.display = 'none';
    return;
  }
  const W = sticker.offsetWidth;
  const H = sticker.offsetHeight;
  const px = dir > 0 ? f : W - f;
  const py = H / 2;
  const nx = dir * Math.cos(theta);   // normal of the fold line, pointing to the attached side
  const ny = Math.sin(theta);
  const ux = -ny, uy = nx;            // direction along the fold line
  // the torn outline, cut at the fold: one side stays down, the other folds back
  const shape = outline(sticker, W, H);
  remain.style.clipPath = polyCss(clipHalf(shape, px, py, nx, ny));
  flap.style.display = 'block';
  flap.style.clipPath = polyCss(clipHalf(shape, px, py, -nx, -ny));
  // Reflection across the fold line: x' = R(x - P) + P, R = I - 2nnᵀ
  const a = 1 - 2 * nx * nx;
  const b = -2 * nx * ny;
  const d = 1 - 2 * ny * ny;
  const tx = (1 - a) * px - b * py;
  const ty = -b * px + (1 - d) * py;
  flap.style.transform = `matrix(${a.toFixed(5)},${b.toFixed(5)},${b.toFixed(5)},${d.toFixed(5)},${tx.toFixed(2)},${ty.toFixed(2)})`;
}

function cancelStickerAnimation(sticker) {
  const id = stickerAnimations.get(sticker);
  if (id) cancelAnimationFrame(id);
  stickerAnimations.delete(sticker);
}

function tweenPeel(sticker, toF, duration, ease, { settleTilt = true, fadeOut = false, onDone } = {}) {
  cancelStickerAnimation(sticker);
  const start = sticker._peel || { f: 0, dir: 1, theta: 0 };
  const t0 = performance.now();
  const reduced = false;   // motion is never reduced (see core/env.js)
  const step = now => {
    if (!sticker.isConnected) return;
    const t = reduced ? 1 : Math.min(1, (now - t0) / duration);
    const e = ease(t);
    const f = start.f + (toF - start.f) * e;
    const theta = settleTilt ? start.theta * (1 - e) : start.theta;
    const opacity = fadeOut ? 1 - Math.max(0, (t - .6) / .4) : 1;
    applyPeel(sticker, f, start.dir, theta, opacity);
    if (t < 1) stickerAnimations.set(sticker, requestAnimationFrame(step));
    else { stickerAnimations.delete(sticker); if (onDone) onDone(); }
  };
  stickerAnimations.set(sticker, requestAnimationFrame(step));
}

function tearOff(sticker, dir, theta = 0) {
  if (!sticker || sticker.dataset.removing === 'true') return;
  const cur = sticker._peel || { f: 0 };
  sticker._peel = { f: cur.f, dir, theta };
  sticker.dataset.removing = 'true';
  sticker._hint = false;      // a hint still settling must not take over this strip's animation
  sticker.classList.remove('is-dragging');
  sfx.rip();
  buzz(18);
  paperBurst(sticker, dir);
  const W = sticker.offsetWidth;
  tweenPeel(sticker, W * 1.9, 340, easeInCubic, {
    settleTilt: false,
    fadeOut: true,
    onDone: () => {
      if (!sticker.isConnected) return;
      sticker.remove();
      emit('strip:torn', sticker);
    }
  });
}

// Not torn far enough: the paper sticks back down.
function stickBack(sticker) {
  if (!sticker) return;
  sticker.classList.remove('is-dragging');
  if ((sticker._peel && sticker._peel.f || 0) > 8) { sfx.thud(); buzz(8); }
  tweenPeel(sticker, 0, 260, easeOutCubic);
}

// ---- tear gesture: a drag that starts on a settled, front-facing strip ----

// Returns the gesture owner (see input/gestures.js), or null if this pointer does not tear.
export function startTear(event) {
  const sticker = event.target.closest('.paper-sticker');
  if (!app.resultMode || !sticker || sticker.dataset.removing === 'true') return null;
  // Other faces and a spinning tree fall through to rotation.
  if (!canTear(sticker)) return null;
  event.preventDefault();
  ensureAudio();
  cancelStickerAnimation(sticker);
  // a finger on a strip that is only lifting as a hint: lay it flat, this is a fresh grab
  if (sticker._hint) { sticker._hint = false; applyPeel(sticker, 0, 1, 0); }
  const rect = sticker.getBoundingClientRect();
  const scaleX = rect.width / Math.max(1, sticker.offsetWidth);
  const scaleY = rect.height / Math.max(1, sticker.offsetHeight);
  const cur = sticker._peel || { f: 0, dir: 1, theta: 0 };
  sticker.classList.add('is-dragging');
  try { sticker.setPointerCapture(event.pointerId); } catch (_) {}
  const st = {
    sticker,
    // Re-grabbing a half-peeled sticker continues from where it is.
    startX: event.clientX - cur.dir * cur.f * scaleX,
    startY: event.clientY - (cur.theta / PEEL_GRAB) * Math.max(0.0001, scaleY),
    scaleX, scaleY,
    f: cur.f, dir: cur.dir, theta: cur.theta,
    locked: cur.f > 0.5,   // peel direction is fixed until release
    downX: event.clientX, downY: event.clientY,
    lastX: event.clientX, lastT: performance.now(), vx: 0
  };
  app.tearing = true;
  return { move: e => moveTear(st, e), end: (e, cancelled) => endTear(st, cancelled) };
}

function moveTear(st, event) {
  event.preventDefault();
  const sticker = st.sticker;
  const W = sticker.offsetWidth;
  const dx = (event.clientX - st.startX) / Math.max(.25, st.scaleX);
  const dy = (event.clientY - st.startY) / Math.max(.25, st.scaleY);
  if (!st.locked) {
    // A mostly-upward swipe is not a tear: hand the pointer to the share swipe.
    const rx = event.clientX - st.downX, ry = event.clientY - st.downY;
    // steep upward = share; near-diagonal waits a little for the direction to become clear
    const upish = canFlip() && ry < 0 && -ry > Math.abs(rx) * 0.75 && Math.hypot(rx, ry) < 24;
    if (canFlip() && -ry > 8 && -ry > Math.abs(rx) * 1.3) {
      app.tearing = false;
      stickBack(sticker);
      return beginSwipeDrag(event.pointerId, event.clientY, poster);
    }
    if (!upish && Math.abs(dx) > 3) { st.dir = dx > 0 ? 1 : -1; st.locked = true; }
  }
  // Only movement along the locked direction peels; pulling back past the
  // start just lays the paper flat (it never starts peeling the other side).
  st.f = st.locked ? Math.max(0, Math.min(W * 0.98, dx * st.dir)) : 0;
  st.theta = Math.max(-PEEL_MAX_TILT, Math.min(PEEL_MAX_TILT, dy * PEEL_GRAB));
  const now = performance.now();
  const dt = Math.max(1, now - st.lastT);
  st.vx = st.vx * .6 + ((event.clientX - st.lastX) / dt) * .4;
  st.lastX = event.clientX;
  st.lastT = now;
  applyPeel(sticker, st.f, st.dir, st.theta);
  // Sound and touch follow the paper itself: a grain of fibres every few px of new tear
  // (dense when fast, sparse when slow), and a haptic tick every ~14 px.
  const dF = Math.abs(st.f - (st.sndF === undefined ? st.f : st.sndF));
  if (st.sndF === undefined) { st.sndF = st.f; st.hapF = st.f; }
  else if (st.f > 0 && dF > 3.5 && now - (st.sndT || 0) > 26) {
    const speed = Math.min(1, Math.abs(st.vx) / 1.6);
    sfx.grain(Math.min(1, 0.25 + speed * 0.75));
    st.sndF = st.f;
    st.sndT = now;
    if (Math.abs(st.f - st.hapF) > 14) { buzz(4); st.hapF = st.f; }
  }
  return undefined;
}

function endTear(st, cancelled) {
  app.tearing = false;
  const W = st.sticker.offsetWidth;
  const flung = Math.abs(st.vx) > 1 && Math.sign(st.vx) === st.dir && st.f > W * .12;
  const torn = !cancelled && (st.f >= W * .45 || flung);
  if (torn) tearOff(st.sticker, st.dir, st.theta);
  else stickBack(st.sticker);
}

// A hint, not a gesture: one end of the strip lifts a little and settles back down.
export function liftHint(sticker) {
  if (!sticker || sticker.dataset.removing === 'true' || (sticker._peel && sticker._peel.f > 0.5)) return;
  const W = sticker.offsetWidth;
  const dir = Math.random() < 0.5 ? 1 : -1;
  sticker._peel = { f: 0, dir, theta: dir * 0.1 };
  sticker._hint = true;
  const settle = () => {
    if (!sticker.isConnected || !sticker._hint || sticker.dataset.removing === 'true') return;
    tweenPeel(sticker, 0, 420, easeInCubic, { onDone: () => { sticker._hint = false; } });
    setTimeout(() => { if (sticker._hint) sfx.thud(); }, 380);
  };
  // a good third of the strip curls up, enough to glimpse what is under it, then it is pressed back
  tweenPeel(sticker, Math.max(30, W * 0.36), 620, easeOutCubic, { settleTilt: false, onDone: () => setTimeout(settle, 520) });
}

// Enter / Space on a focused strip tears it off.
pyr.addEventListener('keydown', event => {
  const sticker = event.target.closest('.paper-sticker');
  if (!sticker || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  if (!canTear(sticker)) return;
  tearOff(sticker, 1, 0);
});

on('result:leave', () => { app.tearing = false; });
