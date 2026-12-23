// One place decides what a drag on the card does. Each pointer gets exactly one owner:
//
//   1. a settled, front-facing paper strip  → tear it          (reveal/peel.js)
//   2. the share swipe is moving / QR shown → swipe            (share/swipe.js)
//   3. anything else on the card            → spin the tree    (tree/rotate.js)
//
// An owner is { move(event), end(event, cancelled) }. move() returns undefined to keep the
// pointer, another owner to hand it over (a tear or a spin that turns out to be an upward
// swipe becomes the share swipe), or null to let it go.

import { poster } from '../core/dom.js';
import { startTear } from '../reveal/peel.js';
import { startSwipe } from '../share/swipe.js';
import { startRotate } from '../tree/rotate.js';
import { cancelNudge, catchSpring } from '../tree/pyramid.js';

let current = null;   // { id, owner }

function onDown(event) {
  if (current) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  cancelNudge();
  if (event.target.closest('.paper-sticker')) catchSpring();
  let owner = startTear(event);
  if (!owner) {
    const t = event.target;
    if (t.closest('.reveal-complete')) return;
    // buttons and fields keep their clicks; paper strips and the swipe hint are drag surfaces
    const control = t.closest('button, a, input, select, textarea');
    if (control && !control.classList.contains('paper-sticker') && !control.classList.contains('swipe-hint')) return;
    owner = startSwipe(event) || startRotate(event);
  }
  if (owner) current = { id: event.pointerId, owner };
}

function onMove(event) {
  if (!current || event.pointerId !== current.id) return;
  const next = current.owner.move(event);
  if (next === null) current = null;
  else if (next) current.owner = next;
}

function onEnd(event, cancelled) {
  if (!current || event.pointerId !== current.id) return;
  const { owner } = current;
  current = null;
  owner.end(event, cancelled);
}

poster.addEventListener('pointerdown', onDown);
window.addEventListener('pointermove', onMove, { passive: false });
window.addEventListener('pointerup', event => onEnd(event, false));
window.addEventListener('pointercancel', event => onEnd(event, true));
