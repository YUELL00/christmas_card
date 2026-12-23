// Moving between screens without a cut. The browser photographs the screen before and after the
// change and blends one into the other (View Transitions); the kind sets how (css/transition.css):
//   forward   into something (home → editor)
//   back      out of it again
//   dusk      完成: the editor's daylight fades into the night of the finished card (editor/turn.js moves the card)
// (The editor's four stops do not change screens: there the card itself moves, editor/turn.js.)
// A card that is on both screens (`hero`) travels from its old place to its new one.
// Browsers without View Transitions, and reduced motion, just change at once.

import { prefersReducedMotion } from '../core/env.js';

let running = null;
export function smooth(update, kind = 'forward', { hero = null, named = [] } = {}) {
  if (!document.startViewTransition || prefersReducedMotion() || running) { update(); return Promise.resolve(); }
  const root = document.documentElement;
  root.dataset.vt = kind;
  let heroTo = null;
  if (hero && hero.from) hero.from.style.viewTransitionName = 'hero';
  named.forEach(([el, name]) => { if (el) el.style.viewTransitionName = name; });
  let vt;
  try {
    vt = document.startViewTransition(async () => {
      if (hero && hero.from) hero.from.style.viewTransitionName = '';
      await update();
      if (hero && hero.to) { heroTo = hero.to(); if (heroTo) heroTo.style.viewTransitionName = 'hero'; }
    });
  } catch (_) { update(); delete root.dataset.vt; return Promise.resolve(); }
  running = vt;
  vt.ready.catch(() => {});           // (a slow phone may skip the blend: the change itself is done)
  const tidy = () => {
    delete root.dataset.vt;
    if (heroTo) heroTo.style.viewTransitionName = '';
    if (hero && hero.from) hero.from.style.viewTransitionName = '';
    named.forEach(([el]) => { if (el) el.style.viewTransitionName = ''; });
    running = null;
  };
  vt.finished.then(tidy, tidy);
  return vt.updateCallbackDone.catch(() => {});
}

// A bottom sheet going away: it slides down while the dim behind it fades. A sheet that has just
// been pulled down by hand (input/motion.js) is already gone and only needs hiding.
export function sheetAway(sheet, panel, done) {
  if (sheet.hidden) return;
  if (prefersReducedMotion() || panel.style.translate || sheet.dataset.leaving) { if (!sheet.dataset.leaving) done(); return; }
  sheet.dataset.leaving = '1';
  const ease = 'cubic-bezier(.4,0,1,1)';
  sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'ease-in' });
  panel.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(60%)' }], { duration: 260, easing: ease })
    .finished.then(() => { delete sheet.dataset.leaving; done(); }, () => { delete sheet.dataset.leaving; done(); });
}
