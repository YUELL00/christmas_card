// What this browser remembers (localStorage, prefix "xmas-card:"). The areas:
//
//   editor        the draft being edited right now: { v, state, step, touched }
//   cards         the library of cards made here: [{ id, state, at, done, sent }] (newest last;
//                 done: 完成 was pressed at least once; sent: its link or picture was taken out;
//                 sentAs: the card as it was then, to tell whether it was changed since)
//   mine          ids of every card made here, including replies (opening one of these
//                 links shows it as "your card")
//   collection    kinds of gifts unwrapped from other people's cards: [item id], oldest first
//   ex:<id>       a finished exchange with invite <id>: { url, cover, to, from, at, lang, sent }
//                 (sent: false until the reply's link or picture was taken out)
//   draft:<id>    a half-made reply to invite <id> (a share state)
//
// Nothing here is ever sent anywhere; another browser simply doesn't know.

const P = 'xmas-card:';
export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(P + k)); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (_) {} },
  del(k) { try { localStorage.removeItem(P + k); } catch (_) {} }
};

// ---------------- cards made here ----------------
export function rememberMine(id) {
  if (!id) return;
  const list = store.get('mine') || [];
  if (!list.includes(id)) { list.push(id); store.set('mine', list.slice(-200)); }
}
export const isMineId = id => !!id && (store.get('mine') || []).includes(id);

const LIBRARY_MAX = 50;
// Adds or updates a card in the library. `done` and `sent` stick once true.
export function saveCard(id, state, { sent = false, done = false } = {}) {
  if (!id) return;
  const list = (store.get('cards') || []).filter(c => c && c.id);
  const old = list.find(c => c.id === id);
  const entry = { id, state, at: Date.now(), done: done || sent || !!(old && old.done), sent: sent || !!(old && old.sent) };
  const sentAs = sent ? JSON.stringify(state) : old && old.sentAs;
  if (sentAs) entry.sentAs = sentAs;
  const next = list.filter(c => c.id !== id);
  next.push(entry);
  store.set('cards', next.slice(-LIBRARY_MAX));
  rememberMine(id);
}
export const listCards = () => (store.get('cards') || []).filter(c => c && c.id && c.state);
// A link never changes: a card edited after it was sent has to be sent again.
export const changedSinceSent = entry => !!(entry && entry.sent && entry.sentAs && entry.sentAs !== JSON.stringify(entry.state));
export const findCard = id => listCards().find(c => c.id === id) || null;

// Removes a card from the library (the id stays in `mine`, so its old links still open as "your card").
export function deleteCard(id) {
  if (!id) return null;
  const list = (store.get('cards') || []).filter(c => c && c.id);
  const gone = list.find(c => c.id === id) || null;
  if (gone) store.set('cards', list.filter(c => c.id !== id));
  return gone;
}
// Puts a deleted entry back (undo), in its original place by date.
export function restoreCard(entry) {
  if (!entry || !entry.id) return;
  const list = (store.get('cards') || []).filter(c => c && c.id && c.id !== entry.id);
  list.push(entry);
  list.sort((a, b) => (a.at || 0) - (b.at || 0));
  store.set('cards', list.slice(-LIBRARY_MAX));
}

// ---------------- gifts received ----------------
export const listCollection = () => { const l = store.get('collection'); return Array.isArray(l) ? l : []; };
export function collectGift(item) {
  const list = listCollection();
  if (item && !list.includes(item)) store.set('collection', list.concat(item));
}

// ---------------- the editor draft ----------------
export const loadDraft = () => store.get('editor');
export const saveDraft = draft => store.set('editor', draft);
export const clearDraft = () => store.del('editor');
