// Working on the tree itself in the editor (the 圣诞树 stop):
//   tap the tree              write its words
//   drag it sideways          turn it (tree/rotate.js, through input/gestures.js, as everywhere)
//   drag a side handle        width (left / right) or height (top / bottom), while 字形 is open
// Also the small choices that replace drop-down lists.

import { t } from '../i18n/index.js';
import { $, poster } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { schedule } from '../tree/layout.js';
import { controls, updateOutputLabels, fontStyleSelect, cjkRegionSelect } from './settings.js';
import { setTool, frame, tool } from './shell.js';
import { pyr } from '../tree/pyramid.js';

const shell = document.querySelector('.app-shell');
const inTreeEditor = () => !app.resultMode && shell.classList.contains('is-tree-tab');

// ---------------- tap: write ----------------
let down = null;
poster.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; }, true);
poster.addEventListener('click', e => {
  if (!inTreeEditor() || e.target.closest('.tree-handle')) return;
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;      // that was a turn
  setTool(tool ? null : 'words');
});

// ---------------- choices instead of drop-down lists ----------------
function choices(root, select, cls = '') {
  const buttons = [...select.options].map(o => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = t(o.dataset.i18n);
    b.dataset.value = o.value;
    if (cls) b.className = `${cls}-${o.value}`;
    b.setAttribute('role', 'radio');
    b.addEventListener('click', () => { select.value = o.value; select.dispatchEvent(new Event('change', { bubbles: true })); sync(); });
    root.appendChild(b);
    return b;
  });
  const sync = () => buttons.forEach(b => {
    b.classList.toggle('is-active', b.dataset.value === select.value);
    if (b.dataset.value === 'own') b.hidden = !app.card.skin;          // letters of its own: only a look has them
    b.setAttribute('aria-checked', String(b.dataset.value === select.value));
  });
  on('doc:loaded', sync);
  on('card:changed', sync);
  on('tool:changed', sync);
  sync();
}
choices($('fontSeg'), fontStyleSelect, 'font');
choices($('regionSeg'), cjkRegionSelect);

// ---------------- handles: width and height ----------------
const box = document.createElement('div');
box.className = 'tree-handles';
box.innerHTML = ['l', 'r', 't', 'b'].map(side =>
  `<button type="button" class="tree-handle is-${side}" data-side="${side}" aria-label="${t(side === 'l' || side === 'r' ? 'a11y.handleW' : 'a11y.handleH')}"><i></i></button>`).join('');
poster.appendChild(box);

function place() {
  if (!inTreeEditor() || tool !== 'shape') { box.hidden = true; return; }
  const pr = poster.getBoundingClientRect();
  const r = pyr.getBoundingClientRect();
  if (!pr.width || !r.width) { box.hidden = true; return; }
  const k = pr.width / poster.offsetWidth;           // the stage may be scaled on phones
  box.hidden = false;
  box.style.left = `${(r.left - pr.left) / k}px`;
  box.style.top = `${(r.top - pr.top) / k}px`;
  box.style.width = `${r.width / k}px`;
  box.style.height = `${r.height / k}px`;
}
['layout:fitted', 'tab:changed', 'tool:changed', 'stage:settled', 'result:enter', 'result:leave', 'pyramid:synced'].forEach(n => on(n, () => requestAnimationFrame(place)));
window.addEventListener('resize', () => requestAnimationFrame(place));

let drag = null;
box.addEventListener('pointerdown', e => {
  const h = e.target.closest('.tree-handle');
  if (!h || !inTreeEditor()) return;
  e.stopPropagation();
  e.preventDefault();
  const side = h.dataset.side;
  const key = side === 'l' || side === 'r' ? 'boxW' : 'boxH';
  const r = pyr.getBoundingClientRect();
  drag = {
    id: e.pointerId, side, key, x0: e.clientX, y0: e.clientY,
    v0: Number(controls[key].value),
    half: (key === 'boxW' ? r.width : r.height) / 2
  };
  app.treeDragging = true;                           // the camera holds still while a side is pulled
  h.classList.add('is-dragging');
  try { h.setPointerCapture(e.pointerId); } catch (_) {}
});
window.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag.side === 'l' ? drag.x0 - e.clientX : drag.side === 'r' ? e.clientX - drag.x0
    : drag.side === 't' ? drag.y0 - e.clientY : e.clientY - drag.y0;
  // the tree grows from its centre, so moving one edge by d changes the size by 2d
  const v = Math.round(Math.max(60, Math.min(130, drag.v0 * (drag.half + d) / Math.max(1, drag.half))));
  const input = controls[drag.key];
  if (Number(input.value) !== v) {
    input.value = String(v);
    input.dispatchEvent(new Event('input', { bubbles: true }));   // doc, labels, layout, autosave
  }
  e.preventDefault();
}, { passive: false });
const end = e => {
  if (!drag || e.pointerId !== drag.id) return;
  box.querySelectorAll('.is-dragging').forEach(h => h.classList.remove('is-dragging'));
  drag = null;
  app.treeDragging = false;
  updateOutputLabels();
  schedule();
  setTimeout(frame, 60);
};
window.addEventListener('pointerup', end);
window.addEventListener('pointercancel', end);
requestAnimationFrame(place);
