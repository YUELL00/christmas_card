// Starting and keeping cards. Every card is independent data with its own id:
//   newCardDoc()   a new card, starting from a finished design (a demo, or a card being copied)
//   stashEditing() keeps the card being edited in this browser's library before the editor
//                  moves on to another card, so switching never loses or overwrites one

import { app } from '../core/state.js';
import { saveCard, findCard } from '../core/store.js';
import { collectState, copyDoc } from '../share/link.js';
import { demoDoc } from '../data/demos.js';

export function newCardDoc(base = demoDoc(0), { keepNames = false } = {}) {
  const d = copyDoc(base);
  if (!keepNames) { d.to = ''; d.from = ''; }
  d.card.peek = true;                  // opens directly unless the maker seals it with wax
  // a photo stays with the card it was put in: it is not passed on to someone else
  d.gifts.forEach(g => { delete g.opened; delete g.photo; delete g.photoAway; });
  return d;
}

export function stashEditing() {
  if (!app.editing || app.resultMode || app.sharedView || document.querySelector('.app-shell').classList.contains('is-replying')) return;
  const state = collectState();
  const old = findCard(state.i);
  saveCard(state.i, state, { done: !!(old && old.done) });
}
