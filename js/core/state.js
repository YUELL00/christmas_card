// Shared app state, plus a tiny event bus so features can react to each other
// without importing each other.
//
// Events (name → when):
//   result:enter     the card switched to result mode (paper strips are created next frame)
//   result:leave     back to the editor
//   reveal:prepare   paper strips were (re)created
//   reveal:reset     the user asked to cover the tree again
//   reveal:complete  the last strip came off (fires once per reveal)
//   layout:rows      rows were re-rendered during a layout pass (result mode adds missing strips)
//   layout:fitted    the tree has its final size; the 3D faces must follow
//   pyramid:synced   3D faces were rebuilt from the layout (strip positions, glyph caches)
//   pyramid:settled  a rotation came to rest on a face
//   share:ready      the share link and QR for the current card are drawn
//   share:shown      the tree was swiped over to the share QR
//   share:sent       its link was copied, its picture saved, or it was shared from there
//   gifts:changed    a gift was added, removed or redesigned
//   gift:revealed    the paper is off and the gift shows, on a card (not the editor's preview; arg: item id)
//   gift:opened      the recipient finished unwrapping a gift (arg: index)
//   about:open       the about page was opened (home/letter.js: YUELL's letter has been read)
//   card:changed     cover / letter / peek setting changed
//   cta:own          the keyword sheet's "make your own" button (card/exchange.js decides)
//   doc:loaded       a whole card document was loaded (share/link.js loadDoc)

import { TYPO_DEFAULTS, defaultCard } from '../data/defaults.js';
import { PRESETS } from '../data/presets.js';

// ---------------- the card document ----------------
// app.doc is the one source of truth for the card being shown or edited. Editor inputs are
// views of it (editor/settings.js keeps them in sync); the share link is a compact form of it
// (share/link.js). Every card has a random id that does not depend on its content, so two
// cards that look the same are still different cards.
//
// doc = { id, text, to, from, typo: {…TYPO_DEFAULTS}, color: { seed, zh, en }, gifts: [], card: { cover, msg, peek } }

export function newCardId() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 2 ** 31;      // six characters, 31 bits in a link
  return n.toString(36).padStart(6, '0');
}
export const isCardId = v => typeof v === 'string' && /^[0-9a-z]{6}$/.test(v);
const randomSeed = () => Math.floor(Math.random() * 4096);

export function blankDoc(overrides = {}) {
  return {
    id: newCardId(),
    text: PRESETS[0].text,       // the front face
    sides: [null, null, null],   // right, back, left; null or blank = same as the front
    to: '',
    from: '',
    typo: { ...TYPO_DEFAULTS },
    color: { seed: randomSeed(), zh: true, en: true, palette: 'classic', custom: null },
    gifts: [],
    card: defaultCard(),
    ...overrides
  };
}

export const faceText = (doc, k) => (k && (doc.sides[k - 1] || '').trim() ? doc.sides[k - 1] : doc.text);

export const app = {
  face: 0,                  // the face the editor's text box is bound to
  doc: blankDoc(),
  resultMode: false,
  sharedView: false,        // opened from someone's share link
  received: false,          // the card on screen came from someone else and is unsealed (not a demo, not your own)
  editing: false,           // the editor holds a card of this browser's (home/cards.js stashEditing)
  rows: [],                 // .tree-row elements of the (invisible) layout source
  finaleFired: false,
  tearing: false,           // a paper strip is being held (the 3D tree must not flatten under it)
  canShare: true            // may swipe the tree into a share QR (only the card's own maker)
};

// Shorthands: views of the current doc.
//   colorSeed   random colours are derived from it, so a link reproduces the same colours
//   groupColor  colour Chinese / English words as units ({ zh, en })
//   gifts       presents under the tree (gift/model.js)
//   card        the folded card (card/model.js)
Object.defineProperties(app, {
  colorSeed: { get: () => app.doc.color.seed, set: v => { app.doc.color.seed = v; }, enumerable: true },
  groupColor: { get: () => app.doc.color, enumerable: true },
  gifts: { get: () => app.doc.gifts, set: v => { app.doc.gifts = v; }, enumerable: true },
  card: { get: () => app.doc.card, set: v => { app.doc.card = v; }, enumerable: true }
});

const listeners = new Map();

export function on(name, fn) {
  if (!listeners.has(name)) listeners.set(name, []);
  listeners.get(name).push(fn);
}

export function emit(name, ...args) {
  (listeners.get(name) || []).forEach(fn => fn(...args));
}
