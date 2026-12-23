// The phone's own back button (and the edge swipe on iPhones) steps back inside the site: it closes
// what lies on top, then goes one step back, and leaves the site only from the home page or from a
// card just received.
//
// How: while there is something to step back from, one extra entry (the guard) sits on top of the
// browser's history. Going back removes it, which is noticed here (popstate); the step is taken and
// the guard is put back if there is more. A guard that is not needed any more is left alone (removing
// it would be a navigation of its own); going back over it simply goes on out of the site.
//
// The address: the guard may sit above an entry with a card link (#…) that has been left since.
// The address is then put back to what it was, so nothing reloads (main.js hashchange).

import { $, appShell } from '../core/dom.js';
import { on } from '../core/state.js';
import { desktopLayout } from '../core/env.js';
import { app } from '../core/state.js';
import { cv, closeCard, hideDialog } from '../card/view.js';
import { roleNow, isSwapping, pushReply } from '../card/exchange.js';
import { STEPS, step, tool, setTool, goTo } from '../editor/shell.js';
import { home, showHome, putBack } from '../home/home.js';
import { smooth } from '../ui/transition.js';
import { onQrSide, flipTo } from '../share/swipe.js';
import { filming, quitFilm } from '../film/film.js';

const shown = el => !!el && !el.hidden;
const press = el => () => el.click();

// What going back does now; null: nothing here, let the browser leave.
function backStep() {
  if (filming()) return quitFilm;
  // whatever lies on top, topmost first
  const sheets = [
    [$('imageSheet'), () => $('imageSheet').querySelector('.xsheet-close')],
    [$('xSheet'), () => $('xSheetClose')],
    [$('rewardSheet'), () => $('rewardClose')],
    [$('unwrap'), () => $('unwrapClose')],
    [$('wishSheet'), () => $('wishClose')],
    [$('cardsSheet'), () => $('cardsClose')],
    [document.querySelector('.about'), () => $('aboutClose')],
    [document.querySelector('.bgm-panel'), () => $('bgmToggle')]
  ];
  const top = sheets.find(([el]) => shown(el));
  if (top) return press(top[1]());
  if (shown($('gcvDialog'))) return hideDialog;

  if (cv.shown) {
    if (isSwapping()) return pushReply;                    // half way through: finish it
    if (onQrSide()) return () => flipTo(0);
    if (cv.open) return closeCard;
    if (home.shown) return home.held() ? () => putBack() : null;
    if (roleNow() !== 'owner') return null;                // a card someone sent: back leaves, as from any page
    const edit = $('cardEdit');
    return edit ? press(edit) : () => smooth(() => showHome(), 'back');
  }
  if (app.editing || appShell.classList.contains('is-replying')) {
    if (tool && !desktopLayout.matches) return () => setTool(null);
    const i = STEPS.indexOf(step);
    return i > 0 ? () => goTo(STEPS[i - 1]) : press($('editorBack'));
  }
  return null;
}

const GUARD = 'ct-guard';
const guarded = () => !!history.state && history.state.ct === GUARD;
let address = location.href;

function check() {
  address = location.href;
  if (!guarded() && backStep()) history.pushState({ ct: GUARD }, '', address);
}
let queued = 0;
const checkSoon = () => { clearTimeout(queued); queued = setTimeout(check, 60); };

window.addEventListener('popstate', () => {
  if (guarded()) return;                                   // (forward, onto an old guard)
  if (location.href !== address && !/^#[dD]=/.test(new URL(address).hash)) history.replaceState(history.state, '', address);
  const act = backStep();
  if (!act) { history.back(); return; }
  act();
  checkSoon();
  setTimeout(check, 700);                                  // once whatever it closed is really away
});

// every way something can open: a touch, a key, or by itself (the invitation, the reward)
['click', 'pointerup', 'keyup'].forEach(n => window.addEventListener(n, checkSoon, true));
['tab:changed', 'tool:changed', 'result:enter', 'result:leave', 'card:opened', 'reveal:complete', 'gift:opened', 'share:shown', 'pyramid:settled'].forEach(n => on(n, checkSoon));
