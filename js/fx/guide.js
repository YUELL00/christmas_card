// Showing, not telling. Everything here guides with movement only, never with words:
//   - <html class="is-idle"> while nobody has touched anything for a moment; CSS lets things that can
//     be played with move only then (gifts hop and glow, the next step breathes…) and stops them the
//     instant a finger comes down
//   - finger(): a soft translucent fingertip that shows a gesture once (swipe, drag, tap)
//   - in the editor: a slow glow on the one step that comes next (nothing marks the rest: the card is
//     finished from the start, so nothing is waiting to be done), the buttons of a step hopping in turn
//     when it is first shown, a gleam on 「完成」 once every step has been seen, and a nudge of the gift
//     preview when there are more gifts.
// Reduced motion: the next step keeps a still ring, nothing moves.

import { $, appShell } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { prefersReducedMotion } from '../core/env.js';

const root = document.documentElement;
let lastInput = performance.now();
const touched = () => {
  lastInput = performance.now();
  root.classList.remove('is-idle');
  document.querySelectorAll('.hint-finger').forEach(f => f.remove());
};
['pointerdown', 'keydown', 'wheel'].forEach(n => window.addEventListener(n, touched, { capture: true, passive: true }));
export const idleFor = () => performance.now() - lastInput;
setInterval(() => { if (!prefersReducedMotion()) root.classList.toggle('is-idle', idleFor() > 1500 && !document.hidden); }, 300);

// A fingertip: appears at the first point, presses, travels through the others, lifts and fades.
export function finger(points, { dur = 1100, tap = false } = {}) {
  if (prefersReducedMotion() || !points.length) return Promise.resolve();
  const f = document.createElement('div');
  f.className = 'hint-finger';
  f.setAttribute('aria-hidden', 'true');
  document.body.appendChild(f);
  const at = (p, extra = '') => `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) ${extra}`;
  const a = points[0], z = points[points.length - 1];
  const frames = [
    { transform: at(a, 'scale(.7)'), opacity: 0, offset: 0 },
    { transform: at(a, 'scale(1.1)'), opacity: 0.95, offset: 0.16 },
    { transform: at(a, 'scale(.88)'), opacity: 0.95, offset: 0.26 }
  ];
  if (tap) frames.push({ transform: at(a, 'scale(1.1)'), opacity: 0.95, offset: 0.4 }, { transform: at(a, 'scale(.88)'), opacity: 0.95, offset: 0.52 });
  const mid = points.slice(1, -1), start = tap ? 0.52 : 0.26;
  mid.forEach((p, i) => frames.push({ transform: at(p, 'scale(.88)'), opacity: 0.95, offset: start + (0.84 - start) * (i + 1) / (mid.length + 1) }));
  frames.push({ transform: at(z, 'scale(.88)'), opacity: 0.95, offset: 0.84 }, { transform: at(z, 'scale(1.15)'), opacity: 0, offset: 1 });
  const anim = f.animate(frames, { duration: dur + 700, easing: 'cubic-bezier(.55,.05,.2,1)', fill: 'forwards' });
  return anim.finished.then(() => f.remove(), () => f.remove());
}

// ---------------- the editor ----------------
const STEPS = ['cover', 'tree', 'gifts', 'letter'];
const TABS = { cover: 'tabCover', tree: 'tabTree', gifts: 'tabGifts', letter: 'tabLetter' };
// The steps seen are remembered in this browser for good (not per card, not per visit).
const KEY = 'ct.guides';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) {}
const seenSteps = new Set(saved.steps || []);
const remember = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...saved, steps: [...seenSteps] })); } catch (_) {} };
const curStep = () => appShell.dataset.step || 'cover';

// the first time ever in the editor (editor/shell.js introduce): asked once, then remembered
export function firstTime() { if (saved.intro || seenSteps.size > 1) return false; saved.intro = true; remember(); return true; }

export function resetGuides() { paint(); }
function paint() {
  const next = STEPS.find((s, i) => !seenSteps.has(s) && i > STEPS.indexOf(curStep())) || STEPS.find(s => !seenSteps.has(s));
  for (const s of STEPS) {
    const b = $(TABS[s]);
    if (!b) continue;
    b.classList.toggle('is-next', s === next);
  }
  const ready = STEPS.every(s => seenSteps.has(s));
  const done = $('generateResult');
  if (done) done.classList.toggle('is-ready', ready);
  const early = document.querySelector('.done-early');
  if (early) early.classList.toggle('is-ready', ready);
}
on('tab:changed', s => {
  seenSteps.add(s); remember();
  paint();
  // the step's buttons hop in turn, once, so what can be changed here is seen at a glance
  const row = $('toolRow');
  if (row && !prefersReducedMotion()) {
    [...row.children].forEach((b, i) => b.style.setProperty('--i', String(i)));
    row.classList.remove('is-arrive'); void row.offsetWidth; row.classList.add('is-arrive');
    setTimeout(() => row.classList.remove('is-arrive'), 1400);
  }
});
paint();

// more than one gift: now and then the preview leans aside, as if the next one were just there
let lastNudge = 0;
setInterval(() => {
  if (prefersReducedMotion() || document.hidden || !app.editing || appShell.classList.contains('is-home')) return;
  if (curStep() !== 'gifts' || (app.gifts || []).length < 2 || idleFor() < 4500 || performance.now() - lastNudge < 9000) return;
  if ($('editorPanel').dataset.mode === 'edit' && appShell.dataset.tool && appShell.dataset.tool !== 'item') return;
  const p = $('giftPreview');
  if (!p || !p.offsetWidth) return;
  lastNudge = performance.now();
  p.animate([{ translate: '0 0' }, { translate: '-14% 0', offset: 0.4 }, { translate: '2% 0', offset: 0.75 }, { translate: '0 0' }], { duration: 1300, easing: 'cubic-bezier(.55,.05,.2,1)' });
}, 700);
