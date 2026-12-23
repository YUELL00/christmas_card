// Which side of the tree is being written. The tree and the four tabs always agree:
// a tab turns the tree, and turning the tree moves the tab.
import { t } from '../i18n/index.js';
import { $, contentEditor } from '../core/dom.js';
import { app, on, emit, faceText } from '../core/state.js';
import { showFace, frontIndex } from '../tree/pyramid.js';
import { renderRows } from '../tree/layout.js';
import { syncEditor } from './settings.js';
import { parseParagraphs } from '../tree/text.js';

const NAMES = ['strip.faceFront', 'strip.faceRight', 'strip.faceBack', 'strip.faceLeft'];
const bar = $('faceTabs');
const follow = $('faceFollow');
const tabs = NAMES.map((name, k) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'face-tab';
  b.textContent = t(name);
  b.addEventListener('click', () => { contentEditor.blur(); bind(k); showFace(k); });
  bar.appendChild(b);
  return b;
});

function status() {
  tabs.forEach((b, k) => { b.classList.toggle('is-active', k === app.face); b.setAttribute('aria-pressed', String(k === app.face)); });
  const own = app.face > 0 && app.doc.sides[app.face - 1] !== null;
  follow.hidden = app.face === 0;
  follow.disabled = !own;
  follow.textContent = t(own ? 'tree.followFront' : 'tree.sameAsFront');
  const lines = parseParagraphs(faceText(app.doc, app.face));
  $('rowCount').textContent = lines.length ? t('tree.rows', { n: lines.length - 1 }) : t('tree.rowsNone');
}
function bind(k) {
  app.face = k;
  syncEditor();
  status();
  emit('face:changed');
}
follow.addEventListener('click', () => { app.doc.sides[app.face - 1] = null; bind(app.face); renderRows(); follow.dispatchEvent(new Event('change', { bubbles: true })); });
document.addEventListener('face:reset', () => { bind(app.face); });
contentEditor.addEventListener('input', status);
// commit any half-typed (IME) words to their own side before the tree moves
on('tree:turned', () => contentEditor.blur());
on('pyramid:settled', () => { if (!app.resultMode && frontIndex() !== app.face) bind(frontIndex()); });
const toFront = () => { bind(0); if (frontIndex() !== 0) showFace(0); };
on('doc:loaded', toFront);
on('result:enter', toFront);
on('result:leave', toFront);
on('layout:fitted', status);
