// Quiet hints instead of instructions. When nobody has touched anything for a few seconds,
// the thing that can be played with does a small version of what it can do:
//   cover  the closed card's cover lifts a little            (it opens by dragging)
//   paper  one end of a random kraft strip peels up and settles (it can be torn): soon after
//          the tree is in front of you and again every few seconds
//   tree   the tree twitches sideways                         (another side has different words)
//   gift   unopened gifts hop in turn and glow                (it can be opened; css/gift.css, html.is-idle)
// After a longer quiet a fingertip shows the gesture itself (fx/guide.js finger): swipe the cover open,
// tear a strip, turn the tree, tap a gift; never again once that thing has been done by hand.
// Hints never run out and never stop on their own: they keep coming every few seconds while the
// thing is on screen and nobody is touching it.

import { $ } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { prefersReducedMotion } from '../core/env.js';
import { cv, peekCover } from '../card/view.js';
import { liftHint } from '../reveal/peel.js';
import { turnWanted } from '../reveal/strips.js';
import { nudgeTree, isSettled } from '../tree/pyramid.js';
import { hasUnopenedGifts } from '../gift/model.js';
import { finger, idleFor } from './guide.js';

const IDLE = 1200;      // ms without input before a hint
const GAP = 2600;       // ms between hints
const seen = { cover: 0, paper: 0, tree: 0, gift: 0 };   // only counted, never a limit
const due = () => true;
const played = k => { seen[k] += 1; lastHint = performance.now(); };

let lastInput = performance.now();
let lastHint = 0;
let lastPaper = 0, paperGap = 0, dockedAt = 0, lastStrip = null;
let lastFinger = 0, stripsAtDock = 0, didTear = false, everOpened = false;
['pointerdown', 'keydown', 'wheel'].forEach(n => window.addEventListener(n, () => { lastInput = performance.now(); }, { capture: true, passive: true }));

const overlayOpen = () => !$('unwrap').hidden || !$('rewardSheet').hidden || !$('gcvDialog').hidden
  || ($('cardsSheet') && !$('cardsSheet').hidden) || !$('xSheet').hidden;

function tick() {
  const now = performance.now();
  if (prefersReducedMotion() || document.hidden) return;
  if (overlayOpen() || !app.resultMode || !cv.shown || document.querySelector('.is-filming, .is-arriving, .card-view.is-celebrate')) return;
  // the paper hint keeps its own, quicker rhythm (below); the others wait for a quiet moment
  if (!cv.docked && (now - lastInput < IDLE || now - lastHint < GAP)) return;
  if (cv.docked && now - lastInput < IDLE && !(due('paper') && document.querySelector('.pyr .face.is-front .paper-sticker'))) return;

  if (cv.docked) {
    // on the real tree: paper strips first, then turning
    const strips = app.finaleFired ? [] : [...document.querySelectorAll('.pyr .face.is-front .paper-sticker:not([data-removing="true"])')];
    if (due('paper') && strips.length && isSettled()) {
      if (!dockedAt) dockedAt = now;
      if (!stripsAtDock) stripsAtDock = strips.length;
      if (strips.length < stripsAtDock) didTear = true;
      if (!didTear && idleFor() > 6000 && now - lastFinger > 9000) {           // show the tearing itself
        const st = strips.filter(e => { const r = e.getBoundingClientRect(); return r.width > 40 && r.top > 60 && r.bottom < innerHeight - 60; })
          .sort((a, b) => b.offsetWidth - a.offsetWidth)[0];
        if (st) {
          const r = st.getBoundingClientRect();
          lastFinger = now; lastPaper = now;
          liftHint(st);
          finger([{ x: r.left + r.width * 0.12, y: r.top + r.height / 2 }, { x: r.left + r.width * 0.85, y: r.top + r.height / 2 - 6 }], { dur: 1000 });
          return;
        }
      }
      if (now - lastInput > 700 && now - lastPaper > paperGap && now - dockedAt > 800) {
        const pool = strips.length > 1 ? strips.filter(st => st !== lastStrip) : strips;
        lastStrip = pool[Math.floor(Math.random() * pool.length)];
        liftHint(lastStrip);
        lastPaper = now;
        paperGap = 2800 + Math.random() * 400;          // a steady beat, never a long silence
        played('paper');
      }
      return;
    }
    if (due('tree') && now - lastHint > GAP && turnWanted() && nudgeTree()) {
      played('tree');
      if (idleFor() > 6000 && now - lastFinger > 9000) {                 // and show the turning
        const r = $('poster').getBoundingClientRect();
        lastFinger = now;
        finger([{ x: r.left + r.width * 0.72, y: r.top + r.height * 0.45 }, { x: r.left + r.width * 0.28, y: r.top + r.height * 0.47 }], { dur: 900 });
      }
      return;
    }
    if (now - lastHint < GAP) return;
  } else { dockedAt = 0; stripsAtDock = 0; }
  if (!cv.open) {
    if (due('cover') && !cv.locked && !$('gc').classList.contains('is-sway')) {
      peekCover(); played('cover');
      if (!everOpened && idleFor() > 6000 && now - lastFinger > 9000) {   // show the swipe that opens it
        const r = document.querySelector('#gc .gc-cover').getBoundingClientRect();
        if (r.width) { lastFinger = now; finger([{ x: r.left + r.width * 0.78, y: r.top + r.height * 0.5 }, { x: r.left + r.width * 0.12, y: r.top + r.height * 0.52 }], { dur: 950 }); }
      }
    }
    return;
  }
  everOpened = true;
  // gifts hop and glow by themselves (css); after a longer quiet, a fingertip taps one
  const letterVisible = cv.mode === 'wide' || cv.focus === 'letter';
  if (letterVisible && hasUnopenedGifts() && !(app.gifts || []).some(g => g.opened) && idleFor() > 6000 && now - lastFinger > 9000) {
    const g = [...document.querySelectorAll('#gcPage .lp-gift:not(.is-opened)')].find(e => e.getBoundingClientRect().width > 20);
    if (g) {
      const r = g.getBoundingClientRect();
      lastFinger = now;
      finger([{ x: r.left + r.width / 2, y: r.top + r.height * 0.55 }, { x: r.left + r.width / 2, y: r.top + r.height * 0.55 }], { dur: 700, tap: true });
      played('gift');
    }
  }
}
setInterval(tick, 700);

window.__hints = { seen, tick };
