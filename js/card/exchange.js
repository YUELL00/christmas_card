// The gift exchange. Everything lives in links, so the link itself says who is looking:
//
//   invite  (x:1, no re)  A's card. Sealed with wax: B is asked to exchange first (make a card
//                         back). Not sealed (pk:1): it opens directly, and B may answer it.
//   reply   (re:<id>)     B's card back to A. It proves the exchange happened: opens directly.
//
// This browser remembers (localStorage) which cards it made (they open as "your card"),
// B's half-made reply (a draft per invite) and finished exchanges (so B can open A's card
// again and send the reply again). Another browser simply doesn't know, and that is fine.

import { resetGuides } from '../fx/guide.js';
import { smooth } from '../ui/transition.js';
import { t } from '../i18n/index.js';
import { $, appShell } from '../core/dom.js';
import { app, on, emit } from '../core/state.js';
import { newCardDoc } from '../home/cards.js';
import { demoDoc } from '../data/demos.js';
import { store, rememberMine, isMineId, saveCard, findCard, changedSinceSent, loadDraft } from '../core/store.js';
import { toName, fromName } from '../editor/settings.js';
import { prefersReducedMotion } from '../core/env.js';
import { wait } from '../core/util.js';
import { ensureAudio, tone, noiseBurst, buzz } from '../fx/audio.js';
import { celebrate as celebrateFx, toTheSky } from '../fx/celebrate.js';
import { baseUrl, collectState, linkOf, applyState, loadDoc, cardId } from '../share/link.js';
import { enterResultMode, leaveResultMode, resetReveal } from '../app/mode.js';
import { setTab, setTool, restoreDraft, hasDraft, draftIsSent, setDoneLabel, setEditorBack, resetTouched, introduce } from '../editor/shell.js';
import { coverHTML } from './covers.js';
import { cardLang } from './words.js';
import { toast } from '../ui/toast.js';
import { icon } from '../ui/icons.js';
import { cv, showCard, hideCard, setActions, setTitle, setBanner, showDialog, hideDialog, openCard, breakSeal, setLocked, stampSeal, setSealed, closeCard, renderFaces, arrive, layout, addNote } from './view.js';
import { openSheet } from './sheet.js';
import { prepareFilm, filmDue } from '../film/film.js';

const swap = $('gcvSwap');
const gcEl = $('gc');
const replyBanner = $('replyBanner');
const replyName = $('replyName');

// ---------------- memory ----------------
// (core/store.js) ids are the cards' own ids (share/link.js cardId), not their content.
const isMine = state => isMineId(cardId(state));
// The card shown now was made here: remember it (and keep it in the library unless it is a reply).
function rememberOwn({ sent = false } = {}) {
  const state = collectState();
  saveCard(cardId(state), state, { sent, done: true });
}

// ---------------- the flow ----------------
// role: owner (made it here) · guest (sealed invite) · open (an invite without a seal) · exchanged · reply ·
//       replying (editor) · demo (the home page's card, home/home.js)
const flow = { role: null, fresh: false, invite: null, exchange: null, replyFrom: '' };
window.__xchg = flow;

const nameOr = (s, fallback = t('common.them')) => (s || '').trim() || fallback;
const inviterName = () => nameOr(flow.invite && flow.invite.state.fr);

export function setRole(role) {
  flow.role = role;
  app.canShare = role === 'owner';
  app.received = ['open', 'exchanged', 'reply'].includes(role);
  appShell.classList.toggle('is-guest', !!role && role !== 'owner' && role !== 'replying');
  refreshCta();
}

// for the phone's back button (app/back.js)
export const roleNow = () => flow.role;
export const isSwapping = () => !!pushNow;
export const pushReply = () => { if (pushNow) pushNow(); };

// The label of the keyword sheet's big button (reward.js reads app.ctaText; '' = "make my own card").
// Called again once the card's names are loaded, since the label can use the sender's name.
function refreshCta() {
  const role = flow.role;
  if (role === 'exchanged' && !replySent()) app.ctaText = t('xchg.ctaSendReply', { A: inviterName() });
  else if (role === 'open') app.ctaText = t('xchg.ctaMakeReply', { A: inviterName() });
  else app.ctaText = '';
}

// The reply only reaches A once B takes its link or picture out (there is no server to do it).
const replySent = () => !!flow.exchange && flow.exchange.sent !== false;

// A card sealed with wax asks for an exchange; one without a seal just opens.
const inviteRole = () => (flow.invite && flow.invite.state.pk === 1 ? 'open' : 'guest');

// Opening a link (main.js). Returns false if the state is not usable.
export function openFromLink(state) {
  const id = cardId(state);
  if (isMine(state)) {
    setRole('owner');
    const kept = findCard(id);               // finished but not sent yet, or changed since: still to be sent
    flow.fresh = !!kept && (!kept.sent || changedSinceSent(kept));
  } else if (typeof state.re === 'string') {
    setRole('reply');
    flow.replyFrom = nameOr(state.fr);
  } else {
    flow.invite = { id, state };
    const ex = store.get(`ex:${id}`);
    if (ex) { flow.exchange = ex; setRole('exchanged'); } else setRole(inviteRole());
  }
  applyState(state);
  refreshCta();
  app.sharedView = true;
  enterResultMode();
  flow.arriving = flow.role !== 'owner';
  present();
  if (flow.arriving) { arrive(); setTimeout(() => { flow.arriving = false; }, 2900); }
  return true;
}

// The card view for the current role.
// sent: it has just gone out, so YUELL's letter comes down in return (home/letter.js)
function present({ animate = false, sent = false } = {}) {
  const letter = sent ? 'fly' : true;
  const role = flow.role;
  const A = inviterName();
  cv.onLockedTap = showInvite;
  if (role === 'owner') {
    const to = nameOr(toName());
    const name = toName();
    const again = changedSinceSent(findCard(app.doc.id));
    const wasSealed = !flow.fresh && !app.card.peek;      // a card sent sealed shows its seal again
    showCard({
      fresh: flow.fresh, note: !flow.fresh && letter,
      banner: flow.fresh && again ? t('xchg.changedNote') : '',
      title: flow.fresh ? (name ? t('xchg.ownFreshTo', { to: name }) : t('xchg.ownFresh')) : t('xchg.ownSent'),
      actions: flow.fresh
        ? [{ label: t('xchg.sendTo', { to }), primary: true, send: true, onClick: sendOwn, id: 'cardShare' }, { label: t('ui.backToEdit'), onClick: app.sharedView ? reopenOwn : backToEditor, id: 'cardEdit' }, { label: t('film.again'), onClick: replay, id: 'cardReplay' }, { label: t('cards.another'), quiet: true, onClick: makeAnother, id: 'cardAnother' }]
        : [{ label: t('xchg.shareAgain'), primary: true, send: true, onClick: shareOwn, id: 'cardShare' }, { label: t('xchg.editOwn'), onClick: editOwn }, { label: t('cards.another'), quiet: true, onClick: makeAnother, id: 'cardAnother' }]
    });
    setSealed(wasSealed);
    if (flow.fresh) showSealChoice();
  } else if (role === 'guest') {
    showCard({ title: t('xchg.fromTitle', { A }), locked: true, actions: [{ label: t('xchg.exchange'), primary: true, onClick: showInvite, id: 'cardExchange' }] });
    setTimeout(() => { if (flow.role === 'guest' && cv.shown) showInvite(); }, flow.arriving ? 3000 : 650);
  } else if (role === 'open') {
    const half = !!store.get(`draft:${flow.invite.id}`);
    showCard({
      title: flow.invite.state.fr ? t('xchg.fromTitle', { A }) : t('xchg.plainTitle'),
      actions: [{ label: half ? t('xchg.continueReply') : t('xchg.replyTo', { A }), onClick: startReply, id: 'cardMakeReply' }]
    });
  } else if (role === 'exchanged') {
    showCard({
      title: t(replySent() ? 'xchg.exchangedTitle' : 'xchg.replyWaiting', { A }), locked: animate && inviteRole() === 'guest', note: replySent() && letter,
      actions: [{ label: t(replySent() ? 'xchg.sendReplyAgain' : 'xchg.sendReplyTo', { A }), primary: !replySent(), send: !replySent(), onClick: shareReply, id: 'cardSendReply' }, { label: t('cards.copyThis'), quiet: true, onClick: copyThis, id: 'cardCopy' }]
    });
  } else if (role === 'reply') {
    showCard({
      title: t('xchg.replyTitle', { B: flow.replyFrom }),
      actions: [{ label: t('cards.copyThis'), primary: true, onClick: copyThis, id: 'cardCopy' }, { label: t('xchg.makeForOthers'), onClick: makeYourOwn }]
    });
  }
}

// ---------------- B: the invitation ----------------
function showInvite() {
  if (!flow.invite) return;
  const A = inviterName();
  const hasDraft = !!store.get(`draft:${flow.invite.id}`);
  showDialog({
    title: t('xchg.inviteTitle'),
    body: t('xchg.inviteBody', { A: flow.invite.state.fr ? A : t('xchg.someone') }),
    buttons: [
      { label: hasDraft ? t('xchg.continueReply') : t('xchg.startReply'), primary: true, onClick: startReply, id: 'inviteMake' },
      { label: t('xchg.peek'), onClick: peek, id: 'invitePeek' }
    ]
  });
}

// Trying to look before exchanging: the sender's seal says no.
function peek() {
  const A = inviterName();
  noiseBurst({ dur: 0.12, f0: 300, f1: 200, q: 2, vol: 0.12 });
  buzz([30, 50, 30]);
  showDialog({
    art: 'assets/art/snowman2.webp',
    title: t('xchg.forbidTitle', { A }),
    body: t('xchg.forbidBody'),
    buttons: [
      { label: t('xchg.forbidMake'), primary: true, onClick: startReply, id: 'forbidMake' },
      { label: t('xchg.later'), onClick: hideDialog }
    ]
  });
}

// ---------------- B: making the reply ----------------
function startReply() {
  ensureAudio();
  const inv = flow.invite;
  if (!inv) return;
  hideDialog();
  hideCard();
  leaveResultMode();
  app.sharedView = false;
  const draft = store.get(`draft:${inv.id}`);
  if (draft) applyState(draft);
  else {
    // a finished card to make their own, not an empty one; a different one from the one received
    const doc = newCardDoc(demoDoc(demoDoc(0).text === inv.state.t ? 1 : 0));
    loadDoc({ ...doc, to: inv.state.fr || '', from: inv.state.to || '' });
  }
  resetTouched();
  setRole('replying');
  appShell.classList.add('is-replying');
  setEditorBack(backToInvite);
  replyName.textContent = inviterName();
  replyBanner.hidden = false;
  setTab('cover');
  setGenerateLabels();
  window.scrollTo(0, 0);
}

function setGenerateLabels() {
  const replying = flow.role === 'replying';
  setDoneLabel(replying ? t('xchg.finishReply') : '');
}

let draftTimer = 0;
function saveDraftSoon() {
  if (flow.role !== 'replying' || app.resultMode) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    if (flow.role === 'replying' && flow.invite) store.set(`draft:${flow.invite.id}`, collectState());
  }, 400);
}
document.querySelector('.editor-panel').addEventListener('input', saveDraftSoon);
document.querySelector('.editor-panel').addEventListener('change', saveDraftSoon);
['gifts:changed', 'card:changed'].forEach(n => on(n, saveDraftSoon));

// back to the invitation without finishing
function backToInvite() {
  if (flow.invite) store.set(`draft:${flow.invite.id}`, collectState());
  leaveReplying();
  applyState(flow.invite.state);
  app.sharedView = true;
  setRole(inviteRole());
  enterResultMode();
  present();
}

function leaveReplying() {
  setEditorBack(null);
  appShell.classList.remove('is-replying');
  replyBanner.hidden = true;
  setRole(null);
  setGenerateLabels();
}

// "完成" in the editor. arrived: the card is on its way here from there (editor/turn.js) and what follows
// waits for it.
export async function finishEditing(arrived = null) {
  ensureAudio();
  if (flow.role === 'replying') { await finishReply(); return; }
  setRole('owner');
  flow.fresh = true;
  rememberOwn();
  // the first time a card is finished it plays as a little film (film/film.js); after going back
  // to change something it does not, but 再看一遍 is always there
  const film = filmDue() ? prepareFilm() : null;
  enterResultMode();
  present();
  if (film) film.play({ onEnd: celebrate, after: arrived }); else if (arrived) arrived.then(celebrate); else celebrate();
}
function celebrate() { celebrateFx(); }

// Under the finished card: opens directly, or sealed with wax (the recipient makes a card back
// before opening it). The seal is pressed onto the card itself; it can be changed until sending.
function showSealChoice() {
  const box = document.createElement('div');
  box.className = 'seal-choice';
  box.innerHTML = `<div class="seal-seg" role="radiogroup" aria-label="${t('seal.title')}">
      <button type="button" role="radio" id="sealNo">${t('seal.no')}</button>
      <button type="button" role="radio" id="sealYes">${t('seal.yes')}</button></div>
    <p class="seal-note" aria-live="polite"></p>`;
  const no = box.querySelector('#sealNo'), yes = box.querySelector('#sealYes'), note = box.querySelector('.seal-note');
  const sync = () => {
    const sealed = !app.card.peek;
    no.classList.toggle('is-on', !sealed); no.setAttribute('aria-checked', String(!sealed));
    yes.classList.toggle('is-on', sealed); yes.setAttribute('aria-checked', String(sealed));
    note.textContent = t(sealed ? 'seal.yesSub' : 'seal.noSub');
  };
  const choose = seal => {
    if (app.card.peek === !seal) return;
    app.card.peek = !seal;
    rememberOwn();
    if (seal) { closeCard(); stampSeal(); } else setSealed(false);
    sync();
  };
  no.addEventListener('click', () => choose(false));
  yes.addEventListener('click', () => choose(true));
  sync();
  if (!app.card.peek) setSealed(true);
  $('gcvActions').prepend(box);
  layout();                               // there is more under the card now
}

async function finishReply() {
  const inv = flow.invite;
  const mine = { ...collectState(), re: inv.id };
  delete mine.pk;
  const url = linkOf(mine);
  const ex = { url, cover: mine.cv || 'pine', to: mine.to || '', from: mine.fr || '', at: Date.now(), lang: cardLang(), sent: false };
  store.set(`ex:${inv.id}`, ex);
  store.del(`draft:${inv.id}`);
  rememberMine(cardId(mine));
  flow.exchange = ex;
  leaveReplying();
  applyState(inv.state);
  app.sharedView = true;
  setRole('exchanged');
  enterResultMode();
  present({ animate: true });
  await playExchange(ex);
  const A = inviterName();
  showDialog({
    title: t('xchg.doneTitle'),
    body: t('xchg.doneBody', { A }),
    buttons: [
      { label: t('xchg.doneSend', { A }), primary: true, onClick: () => { hideDialog(); shareReply(); }, send: true, id: 'doneSend' },
      { label: t('xchg.doneView', { A }), onClick: () => { hideDialog(); openCard(); }, id: 'doneView' }
    ]
  });
}

// The exchange, by hand: B's reply card waits at the bottom, A's sealed card above it.
// B pushes the reply up (or taps it); the two cards cross, B's flies off to A, A's lands in
// front and its seal cracks. About 2.5 s from the push, so it can be seen happening.
let pushNow = null;
async function playExchange(ex) {
  if (prefersReducedMotion()) { setLocked(false); return; }
  const A = inviterName();
  const cardView = $('cardView');
  cardView.classList.add('is-swapping');   // title and buttons wait until the exchange is done
  swap.innerHTML = `<p class="gcv-swap-hint"><span class="gcv-swap-chev" aria-hidden="true"></span>${t('xchg.pushHint', { A })}</p>
    <button type="button" class="gcv-swap-card" aria-label="${t('xchg.pushHint', { A })}">${coverHTML(ex.cover, ex.to, ex.lang)}</button>
    <p class="gcv-swap-label">${t('xchg.yourReply')}</p>`;
  swap.hidden = false;
  const mine = swap.querySelector('.gcv-swap-card');
  const hint = swap.querySelector('.gcv-swap-hint');
  const label = swap.querySelector('.gcv-swap-label');
  const H = window.innerHeight;
  const ease = 'cubic-bezier(.2,.8,.2,1)';
  const aRest = `translateY(${-H * 0.17}px) scale(.56)`;
  const mRest = `translateY(${H * 0.2}px) scale(.74)`;

  // 1. A's card steps back; B's reply rises from the bottom
  const aIn = gcEl.animate([{ transform: 'translateY(0) scale(1)' }, { transform: aRest }], { duration: 650, easing: ease, fill: 'forwards' });
  await mine.animate([{ transform: `translateY(${H * 0.7}px) scale(.74) rotate(4deg)`, opacity: 0 }, { transform: mRest, opacity: 1 }],
    { duration: 700, delay: 120, easing: 'cubic-bezier(.3,1.2,.45,1)', fill: 'backwards' }).finished;
  mine.style.transform = mRest;
  tone(659.25, { dur: 0.35, vol: 0.06 });
  swap.classList.add('is-waiting');

  // 2. wait for the push: the card follows the finger upwards
  await new Promise(resolve => {
    let press = null, settled = false;
    const go = () => { if (settled) return; settled = true; pushNow = null; resolve(); };
    pushNow = go;
    mine.addEventListener('click', () => { if (!press || !press.moved) go(); });
    mine.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'ArrowUp') { e.preventDefault(); go(); } });
    mine.addEventListener('pointerdown', e => {
      press = { id: e.pointerId, y0: e.clientY, last: e.clientY, t: performance.now(), v: 0, moved: false };
      try { mine.setPointerCapture(e.pointerId); } catch (_) {}
      mine.style.transition = 'none';
      ensureAudio();
    });
    mine.addEventListener('pointermove', e => {
      if (!press || e.pointerId !== press.id) return;
      const dy = e.clientY - press.y0;
      const now = performance.now();
      press.v = (e.clientY - press.last) / Math.max(1, now - press.t);
      press.last = e.clientY; press.t = now;
      if (Math.abs(dy) > 6) press.moved = true;
      const lift = dy < 0 ? dy : Math.sqrt(dy) * 3;
      mine.style.transform = `translateY(${H * 0.2 + lift}px) scale(${(0.74 + Math.min(0, dy) / -H * 0.25).toFixed(3)}) rotate(${(Math.min(0, dy) / H * 6).toFixed(2)}deg)`;
      e.preventDefault();
    });
    const up = e => {
      if (!press || e.pointerId !== press.id) return;
      const dy = e.clientY - press.y0, v = performance.now() - press.t > 90 ? 0 : press.v;
      const moved = press.moved;
      press = moved ? { moved: true } : null;
      mine.style.transition = '';
      if (moved && (dy < -H * 0.1 || v < -0.55)) go();
      else if (moved) mine.style.transform = mRest;
    };
    mine.addEventListener('pointerup', up);
    mine.addEventListener('pointercancel', up);
  });

  // 3. the swap: B's card flies up and away past A's, A's comes forward
  swap.classList.remove('is-waiting');
  hint.style.opacity = '0'; label.style.opacity = '0';
  noiseBurst({ dur: 0.6, f0: 700, f1: 2800, q: 0.5, vol: 0.08 });
  buzz(14);
  const from = mine.style.transform || mRest;
  mine.style.transition = 'none';
  const out = mine.animate([
    { transform: from, offset: 0 },
    { transform: `translateY(${-H * 0.1}px) translateX(${-26}px) scale(.68) rotate(-7deg)`, offset: 0.45 },
    { transform: `translateY(${-H * 0.62}px) translateX(${-40}px) scale(.38) rotate(-12deg)`, opacity: 0, offset: 1 }
  ], { duration: 1050, easing: 'cubic-bezier(.55,.05,.2,1)', fill: 'forwards' });
  setTimeout(() => { mine.style.zIndex = '0'; swap.classList.add('is-crossed'); }, 470);   // passes behind A's card halfway
  aIn.cancel();
  const inn = gcEl.animate([
    { transform: aRest, offset: 0 },
    { transform: `translateY(${H * 0.03}px) translateX(18px) scale(.86) rotate(3deg)`, offset: 0.5 },
    { transform: 'translateY(6px) scale(1.03) rotate(0)', offset: 0.82 },
    { transform: 'translateY(0) scale(1) rotate(0)', offset: 1 }
  ], { duration: 1250, delay: 120, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  setTimeout(() => { tone(523.25, { dur: 0.3, vol: 0.05 }); buzz(8); }, 1150);
  await Promise.all([out.finished, inn.finished]);
  out.cancel();
  swap.hidden = true;
  swap.textContent = '';
  swap.classList.remove('is-crossed');

  // 4. the seal cracks
  await wait(260);
  cardView.classList.remove('is-swapping');
  await breakSeal();
  celebrateFx();
}

function replay() {
  closeCard();
  resetReveal();                        // whatever was torn or opened by hand is wrapped again
  renderFaces();
  setTimeout(() => { const film = prepareFilm(); if (film) film.play({ onEnd: celebrate }); }, cv.open ? 700 : 60);
}

// ---------------- sharing ----------------
// Before it goes out: a card without names says neither who it is for nor who sent it. Asked
// once, right here, and it can be left out.
const asked = new Set();
function sendOwn() {
  const missing = [['toName', 'card.toLabel', 'a11y.toName.placeholder'], ['fromName', 'card.fromLabel', 'a11y.fromName.placeholder']]
    .filter(([id]) => !$(id).value.trim());
  if (!missing.length || asked.has(app.doc.id)) { shareOwn(); return; }
  asked.add(app.doc.id);
  const go = () => { hideDialog(); renderFaces(); present(); shareOwn(); };
  showDialog({
    art: false,
    title: t(missing.length === 2 ? 'names.both' : missing[0][0] === 'toName' ? 'names.to' : 'names.from'),
    fields: missing.map(([id, label, ph]) => ({
      label: t(label), placeholder: t(ph),
      onInput: v => { const f = $(id); f.value = v; f.dispatchEvent(new Event('input', { bubbles: true })); renderFaces(); }
    })),
    buttons: [
      { label: t('names.go'), primary: true, send: true, id: 'namesGo', onClick: go },
      { label: t('names.skip'), id: 'namesSkip', onClick: go }
    ]
  });
}

// The card counts as sent, and flies up into the night, once its link or picture has been taken out:
// closing the sheet without that sends nothing.
async function shareOwn() {
  const state = collectState();
  const to = nameOr(toName());
  openSheet({
    url: linkOf(state),
    title: t('xchg.sendTo', { to }),
    sub: t(app.card.peek ? 'xchg.sendSubOpen' : 'xchg.sendSub'),
    file: 'christmas-card.png',
    onSent: () => rememberOwn({ sent: true }),
    onClose: async out => {
      if (!out || flow.role !== 'owner') return;
      await toTheSky();
      if (flow.role !== 'owner' || !cv.shown) return;
      flow.fresh = false;
      present({ sent: true });
    }
  });
}

async function shareReply() {
  if (!flow.exchange) return;
  const A = inviterName();
  openSheet({
    url: flow.exchange.url,
    title: t('xchg.sendReplyTo', { A }),
    sub: t('xchg.sendReplySub', { A }),
    file: 'christmas-reply.png',
    onSent: () => { flow.exchange.sent = true; store.set(`ex:${flow.invite.id}`, flow.exchange); refreshCta(); },
    onClose: async out => {
      if (!out || flow.role !== 'exchanged') return;
      await toTheSky();
      if (flow.role === 'exchanged' && cv.shown) present({ sent: true });
    }
  });
}

// a card received: the letter comes once everything in it has been opened
const allOpen = () => app.received && cv.shown && app.gifts.every(g => g.opened);
on('gift:opened', () => { if (allOpen()) addNote(); });
on('reveal:complete', () => { if (!app.gifts.length) setTimeout(() => { if (allOpen()) addNote(); }, 3600); });

// the swipe-up QR on the real card has the same buttons
on('share:sent', () => { if (flow.role === 'owner') rememberOwn({ sent: true }); });

// ---------------- leaving ----------------
function backToEditor() {
  hideCard();
  setRole(null);
  leaveResultMode();
  app.editing = true;
}

// Leaves whatever card is shown for the editor, with `doc` (or the current card) in it.
export function toEditor(doc = null, { fresh = false } = {}) {
  resetGuides();
  hideCard();
  leaveReplying();
  leaveResultMode();
  setRole(null);
  app.sharedView = false;
  flow.invite = null;
  flow.exchange = null;
  if (doc) { loadDoc(doc); resetTouched(); }
  app.editing = true;
  setTab('cover');
  if (doc && fresh) introduce();
  history.replaceState(null, '', baseUrl());
}

function reopenOwn() { toEditor(); }
// a card that is already with someone: their link keeps showing it as it was
function editOwn() { toEditor(); toast(t('xchg.editSent'), { ms: 5200, top: true }); }

export function makeYourOwn() {
  // back to this browser's own draft if there is one still being made, else a new card
  toEditor();
  if (!(hasDraft() && !draftIsSent() && restoreDraft())) loadDoc(newCardDoc());
}

// A new, independent card. The one just finished stays in the library.
function makeAnother() {
  rememberOwn();
  toEditor(newCardDoc(), { fresh: true });
}

// Someone's card, unlocked: start a card of your own from it (its own id; names cleared).
function copyThis() {
  stashEditingDraft();
  toEditor(newCardDoc(app.doc));
}

const loadDraftState = () => { const d = loadDraft(); return d && d.state && typeof d.state.t === 'string' ? d.state : null; };
// before the editor takes another card, keep this browser's unsent draft in the library
function stashEditingDraft() {
  const d = loadDraftState();
  if (d && !draftIsSent()) saveCard(d.i, d, {});
}

on('cta:own', () => {
  if (flow.role === 'exchanged' && !replySent()) shareReply();
  else if (flow.role === 'demo') emit('home:make');
  else if (flow.role === 'open') startReply();
  else if (flow.role === 'reply') copyThis();
  else makeYourOwn();
});

// demo / tests
window.__exchange = { flow, cardId, store, finishEditing, startReply, peek, showInvite, shareReply, shareOwn, makeAnother, copyThis, toEditor, pushReply: () => { const f = pushNow; if (f) f(); return !!f; } };
export { setTitle, setBanner, setActions };

// Into the editor, and back to it, without a cut (ui/transition.js).
backToEditor = (f => () => smooth(f, 'back'))(backToEditor);
editOwn = (f => () => smooth(f, 'back'))(editOwn);
reopenOwn = (f => () => smooth(f, 'back'))(reopenOwn);
makeAnother = (f => () => smooth(f, 'forward'))(makeAnother);
copyThis = (f => () => smooth(f, 'forward'))(copyThis);
startReply = (f => () => smooth(f, 'forward'))(startReply);
