// Dragging sideways spins the tree (one face per quarter turn, with a fling).
// Started by input/gestures.js for any drag that is not a paper strip or the share swipe.

import { poster } from '../core/dom.js';
import { app, emit } from '../core/state.js';
import { pyr } from './pyramid.js';
import { pyrState, kickPyr, enter3D, startSpring } from './pyramid.js';
import { canFlip, beginSwipeDrag, flipTo } from '../share/swipe.js';
import { updateRevealProgress } from '../reveal/strips.js';

const ROT_DEG_PER_PX = () => 180 / Math.PI / Math.max(80, poster.clientWidth * 0.3);

// Is a point on the tree itself (its lines, trunk and star, with room for a finger around them)?
const FINGER = 14;
function onTree(x, y) {
  const parts = [...pyr.querySelectorAll('.face-canopy.is-front .tree-row, .face-trunk.is-front .tree-trunk')].map(n => n.getBoundingClientRect()).filter(r => r.width).sort((a, b) => a.top - b.top);
  if (!parts.length) return true;
  const star = pyr.querySelector('.apex-star');
  if (star) { const r = star.getBoundingClientRect(); if (r.width) parts.unshift(r); }
  const at = parts.findIndex(r => y < r.bottom);
  if (at < 0) return y < parts.at(-1).bottom + FINGER && x > parts.at(-1).left - FINGER && x < parts.at(-1).right + FINGER;
  const a = parts[Math.max(0, at - 1)], b = parts[at];
  if (y < parts[0].top - FINGER) return false;
  const l = y < b.top ? Math.max(a.left, b.left) : b.left, r = y < b.top ? Math.min(a.right, b.right) : b.right;
  return x > l - FINGER && x < r + FINGER;
}

// On the open card only the tree itself turns; a sideways drag on the page around it moves the card
// (card/view.js takes it over). An upward swipe works anywhere.
function startAround(event) {
  const { clientX: x0, clientY: y0 } = event;
  return {
    move(e) {
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (canFlip() && -dy > 8 && -dy > Math.abs(dx) * 1.3) return beginSwipeDrag(e.pointerId, e.clientY, poster);
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy) * 1.2) return undefined;
      emit('card:grab', { event: e, x0, y0 });
      return null;
    },
    end(e) { if (e.type === 'pointerup' && event.target.closest && event.target.closest('.swipe-hint')) flipTo(180); }
  };
}

// Returns the gesture owner, or null when there is no tree to turn yet.
export function startRotate(event) {
  if (!pyrState.geo) return null;
  if (poster.classList.contains('is-docked') && !onTree(event.clientX, event.clientY)) return startAround(event);
  const inMotion = !pyrState.flat;
  pyrState.spring = null;       // grabbing a coasting tree stops it right there
  const r = pyrState.drag = {
    id: event.pointerId, x0: event.clientX, y0: event.clientY, a0: pyrState.ang, target: event.target,
    lastX: event.clientX, lastT: performance.now(), vel: 0, started: inMotion
  };
  try { poster.setPointerCapture(event.pointerId); } catch (_) {}
  if (inMotion) poster.classList.add('is-rotating');
  kickPyr();
  return { move: e => move(r, e), end: e => end(r, e) };
}

function move(r, event) {
  if (!r.started) {
    const dx = event.clientX - r.x0, dy = event.clientY - r.y0;
    // Swipe up = turn the tree into the share QR; sideways = spin the tree.
    if (canFlip() && -dy > 8 && -dy > Math.abs(dx) * 1.3) {
      pyrState.drag = null;
      return beginSwipeDrag(event.pointerId, event.clientY, poster);
    }
    if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(dy) * 0.7) return undefined;   // a tap must not wake the 3D renderer
    r.started = true;
    r.x0 = event.clientX; r.a0 = pyrState.ang; r.lastX = event.clientX; r.lastT = performance.now();
    enter3D();
    poster.classList.add('is-rotating');
    pyrState.hasRotated = true;
    emit('tree:turned');
  }
  event.preventDefault();
  const now = performance.now();
  const k = ROT_DEG_PER_PX();
  pyrState.ang = r.a0 + (event.clientX - r.x0) * k;
  const dt = Math.max(1, now - r.lastT);
  r.vel = r.vel * 0.5 + ((event.clientX - r.lastX) * k / dt * 1000) * 0.5;
  r.lastX = event.clientX; r.lastT = now;
  kickPyr();
  return undefined;
}

function end(r, event) {
  pyrState.drag = null;
  poster.classList.remove('is-rotating');
  try { poster.releasePointerCapture(event.pointerId); } catch (_) {}
  if (!r.started) {
    // the drag captured the pointer, so a plain tap on the swipe hint has to be handled here
    if (event.type === 'pointerup' && r.target && r.target.closest && r.target.closest('.swipe-hint')) flipTo(180);
    return;
  }
  const idle = performance.now() - r.lastT > 90;      // paused before letting go: no fling
  startSpring(idle ? 0 : Math.max(-1500, Math.min(1500, r.vel)));
  if (app.resultMode) updateRevealProgress();
}
