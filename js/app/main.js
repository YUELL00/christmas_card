// Entry point: loads every feature, wires the toolbar, opens a shared card from the URL,
// and starts the first layout once the fonts are ready.
//
// Module map
//   core/      dom lookups, environment, shared state + events, small helpers
//   data/      templates, reward keywords, artwork masks
//   editor/    the editor panel (wording, templates, sliders)
//   tree/      text → coloured glyphs, layout, the 3D pyramid and its rotation
//   reveal/    the paper strips: creation, peeling, finale
//   share/     share link, QR poster, the swipe-up particle morph
//   reward/    the 2027 keyword after the reveal
//   input/     who owns a drag (tear / swipe / rotate)
//   gift/      the gifts under the tree: editor, pile, unwrapping
//   card/      the folded card, the exchange (invite → reply), share sheet
//   demo/      the self-playing demo for rendering Reels

import '../core/compat.js';            // first: stand-ins for older phones
import { smooth } from '../ui/transition.js';
import { turnToCard } from '../editor/turn.js';
import { $, stage } from '../core/dom.js';
import { desktopLayout } from '../core/env.js';
import { app } from '../core/state.js';
import { ensureAudio } from '../fx/audio.js';
import { icon } from '../ui/icons.js';
import { mountLangSwitch } from '../i18n/lang-button.js';
import '../fx/confetti.js';
import { syncChips } from '../editor/templates.js';
import { refreshColorToggles } from '../editor/panel.js';
import { updateOutputLabels } from '../editor/settings.js';
import { renderRows, applyTypographySettings, fitPosterToStage, handleViewportResize } from '../tree/layout.js';
import '../editor/faces.js';
import '../tree/pyramid.js';
import '../reveal/strips.js';
import '../reveal/peel.js';
import '../share/swipe.js';
import '../reward/reward.js';
import '../input/gestures.js';
import { restoreDraft, hasDraft, draftIsSent, step } from '../editor/shell.js';
import '../editor/colors.js';
import '../editor/content.js';
import '../editor/styles.js';
import '../editor/direct.js';
import '../gift/editor.js';
import '../gift/pile.js';
import '../card/editor.js';
import { finishEditing, openFromLink, toEditor, roleNow } from '../card/exchange.js';
import { showHome, keepDraft } from '../home/home.js';
import '../fx/hints.js';
import '../fx/bgm.js';
import '../fx/ambient.js';
import '../editor/ambience.js';
import '../fx/guide.js';
import '../ui/fullscreen.js';
import './back.js';
import { baseUrl, stateFromHash } from '../share/link.js';
import { resetReveal } from './mode.js';

// "生成": the maker's card opens folded (or, while making a reply, the exchange happens).
$('generateResult').addEventListener('click', () => {
  ensureAudio();          // unlock audio inside the click
  if (roleNow() === 'replying') { smooth(() => finishEditing(), 'dusk'); return; }
  // the card shuts and glides to its place there, while the day turns to night
  smooth(() => { turnToCard(step, arrived => finishEditing(arrived), () => $('gcFront').getBoundingClientRect()); }, 'dusk', { named: [[stage, 'gone']] });
});

// language switch: a globe at the top right of the home page and of a card opened from a link
mountLangSwitch();

// Where a visit starts, in this order:
//   1. a share link in the address (#…): always the linked card, whatever this browser made before
//   2. (a draft still being made is kept in 「我的」, not opened)
//   2b. a refresh while in the editor: back in the editor (sessionStorage, this tab only)
//   3. the home page (home/home.js): a finished card to play with
// A broken link falls through to 2.
export async function route() {
  if (location.hash.length > 1) {
    try {
      const state = stateFromHash(location.hash);
      if (state) { openFromLink(state); return 'link'; }
    } catch (error) { console.warn('Invalid share link', error); }
    history.replaceState(null, '', baseUrl());
  }
  // a refresh while making a card: straight back into the editor, at the same step
  let wasEditing = false;
  try { wasEditing = sessionStorage.getItem('ct.where') === 'edit'; } catch (_) {}
  if (wasEditing && hasDraft()) return 'edit';
  // every other visit starts at home; a draft still being made waits in 「我的」
  if (hasDraft() && !draftIsSent()) keepDraft();
  return 'home';
}

function start() {
  fitPosterToStage();
  applyTypographySettings();
  refreshColorToggles();
  updateOutputLabels();
  renderRows();
  syncChips();
  if ('ResizeObserver' in window) new ResizeObserver(handleViewportResize).observe(stage);
  window.addEventListener('resize', handleViewportResize, { passive: true });
  window.addEventListener('orientationchange', handleViewportResize, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', handleViewportResize, { passive: true });
  if (desktopLayout.addEventListener) desktopLayout.addEventListener('change', handleViewportResize);
  else if (desktopLayout.addListener) desktopLayout.addListener(handleViewportResize);
  route().then(where => {
    app.entry = where;
    if (where === 'edit') {
      toEditor();
      if (!restoreDraft()) { app.entry = 'home'; showHome(0); }
    }
    if (where === 'home') showHome(0);
  });
}

// The fonts come from another server. A slow one must not keep anyone waiting before an empty page: after
// a moment the page starts without them, and is laid out again when they are there.
let started = false;
const begin = () => { if (started) return; started = true; start(); window.__ready = true; };
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (started) renderRows(); else begin(); });
setTimeout(begin, 1200);

// Pasting another card's link into the address bar only changes the hash: open it properly.
window.addEventListener('hashchange', () => { if (location.hash.length > 8) location.reload(); });
