import { currentLang } from '../i18n/index.js';
// The home page: a finished card to play with, nothing else. A floating pill at the top:
//   制作我的贺卡  start your own card from this one (a copy with its own id) in the editor
//   Shuffle       catch another of the drifting cards
// Behind it, a snowy night with greeting cards drifting through (home/sky.js). Tap one: it flies to
// the middle and is the real card, to open and play with (data/demos.js). Tap the night: it goes back.
// 「我的」 (top left) holds everything that belongs to this browser: the cards made here, the
// gifts received from others (home/collection.js) and the wish list (home/wishlist.js).

import { smooth, sheetAway } from '../ui/transition.js';
import { pullToClose } from '../input/motion.js';
import { t } from '../i18n/index.js';
import { $, appShell } from '../core/dom.js';
import { app, on, emit } from '../core/state.js';
import { prefersReducedMotion } from '../core/env.js';
import { wait } from '../core/util.js';
import { icon } from '../ui/icons.js';
import { ensureAudio, noiseBurst, tone, buzz } from '../fx/audio.js';
import { loadDoc, baseUrl, stateToDoc } from '../share/link.js';
import { DEMOS, demoDoc } from '../data/demos.js';
import { enterResultMode, leaveResultMode } from '../app/mode.js';
import { cv, showCard, hideCard, closeCard } from '../card/view.js';
import { coverHTML } from '../card/covers.js';
import { cardLang } from '../card/words.js';
import { night, onPick } from '../card/night.js';
import { setRole, toEditor, openFromLink } from '../card/exchange.js';
import { setDefaultEditorBack, hasDraft, draftIsSent, restoreDraft } from '../editor/shell.js';
import { listCards, loadDraft, findCard, changedSinceSent, saveCard, deleteCard, restoreCard } from '../core/store.js';
import { toast } from '../ui/toast.js';
import { newCardDoc, stashEditing } from './cards.js';
import { renderCollection, collectedGifts } from './collection.js';
import { openWishes } from './wishlist.js';
import { openAbout } from './about.js';
import { envelopeHTML } from './letter.js';
import { restWords } from '../skins/words.js';
import { snowOn } from './drift.js';
import { slidingMark } from '../ui/mark.js';
import { giftThumb } from '../data/gifts.js';

const view = $('cardView');
const card = $('gc');
let index = 0;
let busy = false;
export const home = { shown: false, held: () => !!sky.held };

// ---------------- the bar ----------------
const bar = document.createElement('div');
bar.className = 'home-bar';
bar.innerHTML = `
  <button type="button" class="ui-pill is-glass-light home-mine" id="homeCards">${icon('person', { size: 19 })}<span>${t('home.mine')}</span></button>
  <div class="home-main">
    <button type="button" class="home-make" id="homeMake" aria-label="${t('a11y.homeMake')}">${t('home.make')}</button>
    <button type="button" class="ui-icon-btn is-glass-light home-shuffle" id="homeShuffle" aria-label="${t('a11y.homeShuffle')}" title="${t('home.shuffle')}">${icon('shuffle', { size: 21 })}</button>
  </div>`;
view.appendChild(bar);
const hint = document.createElement('p');
hint.className = 'home-hint';
hint.setAttribute('aria-live', 'polite');
bar.prepend(hint);

// ---------------- the night (card/night.js): cards drifting through it ----------------
const sky = night;
onPick(it => pick(it));
let hintTimer = 0;
function say(text, ms = 0) {
  clearTimeout(hintTimer);
  hint.textContent = text;
  hint.classList.toggle('is-on', !!text);
  if (ms) hintTimer = setTimeout(() => hint.classList.remove('is-on'), ms);
}
const cardsBtn = bar.querySelector('#homeCards');

// ---------------- showing a demo card ----------------
function present(i, cover) {
  index = ((i % DEMOS.length) + DEMOS.length) % DEMOS.length;
  if (app.resultMode) leaveResultMode();
  const doc = demoDoc(index);
  if (cover) doc.card.cover = cover;
  loadDoc(doc);
  app.sharedView = true;
  setRole('demo');
  enterResultMode();
  showCard({ title: '', actions: [], open: false });
}

export function showHome(i = index) {
  stashEditing();
  app.editing = false;
  home.shown = true;
  view.classList.add('is-home');
  document.documentElement.classList.add('is-night');
  appShell.classList.add('is-home');
  history.replaceState(null, '', baseUrl());
  sky.reset();
  restWords(true);                         // no card is being looked at yet
  view.classList.add('is-drift');
  present(i);
  sky.setPaused(false);
  sky.setCards(true);
  sky.start();
  say(t('home.pick'));
}

function leaveHome() {
  restWords(false);
  home.shown = false;
  view.classList.remove('is-home');
  document.documentElement.classList.remove('is-night');
  appShell.classList.remove('is-home');
  view.classList.remove('is-drift');
  sky.setCards(false);
  sky.setPaused(false);
  sky.reset();
  say('');
}

// A draft still being made is kept in the library (「我的」), never overwritten or lost.
export function keepDraft() {
  const d = loadDraft();
  if (d && d.state && typeof d.state.t === 'string' && d.state.i) {
    const old = findCard(d.state.i);
    if (!(old && old.sent)) saveCard(d.state.i, d.state, {});
  }
}

// Make mine: this design, your own card.
function makeMine() {
  if (busy) return;
  ensureAudio();
  const doc = newCardDoc(app.doc);
  keepDraft();
  const held = !!sky.held;
  // a card in hand flies into the editor's place for it; otherwise the night opens onto the editor
  smooth(() => { leaveHome(); toEditor(doc, { fresh: true }); }, 'forward',
    { hero: held ? { from: card.querySelector('.gc-cover'), to: () => $('cardPreviewFlip') } : null });
}
$('homeMake').addEventListener('click', makeMine);
snowOn($('homeMake'), () => home.shown);
on('home:make', makeMine);

// The editor's ← leads home.
const RESUME = { zh: '继续编辑', en: 'Continue editing', ms: 'Sambung edit', ja: '編集を続ける' };
const resume = document.createElement('button');
resume.type = 'button';
resume.className = 'ui-pill is-glass-light home-resume';
resume.textContent = RESUME[currentLang()] || RESUME.en;
bar.querySelector('.home-main').before(resume);
const syncResume = () => { resume.hidden = !hasDraft() || draftIsSent(); };
new MutationObserver(syncResume).observe(view, { attributes: true, attributeFilter: ['class'] });
syncResume();
resume.addEventListener('click', () => {
  if (busy) return;
  ensureAudio();
  smooth(() => { leaveHome(); toEditor(); restoreDraft(); }, 'forward');
});
setDefaultEditorBack(() => smooth(() => showHome(), 'back'));

// ---------------- picking a card out of the night, and putting it back ----------------
const coverRect = () => card.querySelector('.gc-cover').getBoundingClientRect();
let toldPutBack = false;
async function pick(it) {
  if (busy || !home.shown) return;
  busy = true;
  ensureAudio();
  if (sky.held) await putBack(true);
  if (it.isLetter) { await readLetter(it); return; }
  restWords(true);
  sky.setPaused(true);
  say('');
  noiseBurst({ dur: 0.5, f0: 700, f1: 2400, q: 0.5, vol: 0.035 });
  tone(783.99, { delay: 0.5, dur: 0.6, vol: 0.04 });
  // first the flight, with nothing else to do; the card itself is put together once it lies still
  const full = new Image();
  full.src = (coverHTML(it.design.cover, '').match(/href="([^"]+)"/) || [])[1] || '';
  await sky.lift(it, coverRect());
  if (sky.held !== it || !home.shown) { busy = false; restWords(false); return; }
  present(it.design.demo, it.design.cover);
  await Promise.race([full.decode ? full.decode().catch(() => 0) : 0, wait(900)]);
  await wait(80);
  restWords(false);
  if (sky.held !== it || !home.shown) { busy = false; return; }
  view.classList.remove('is-drift');
  sky.hide(it, true);
  busy = false;
  if (!toldPutBack) { toldPutBack = true; hintTimer = setTimeout(() => { if (sky.held === it && !cv.open) say(t('home.putBack'), 4000); }, 5600); }
}
// The letter from YUELL: it comes to the middle, its flap opens, and it is the about page.
async function readLetter(it) {
  const w = Math.min(320, view.clientWidth * 0.78), h = w / 1.5;
  const at = { left: (view.clientWidth - w) / 2, top: view.clientHeight * 0.44 - h / 2, width: w, height: h };
  sky.setPaused(true);
  say('');
  noiseBurst({ dur: 0.5, f0: 700, f1: 2400, q: 0.5, vol: 0.035 });
  await sky.lift(it, at);
  it.el.classList.add('is-opening');
  noiseBurst({ dur: 0.22, f0: 2200, f1: 900, q: 0.7, vol: 0.07 });
  tone(783.99, { delay: 0.05, dur: 0.6, vol: 0.04 }); tone(1174.66, { delay: 0.16, dur: 0.8, vol: 0.03 });
  buzz(10);
  await wait(prefersReducedMotion() ? 0 : 520);
  openAbout(async () => {
    it.el.classList.remove('is-opening');
    if (home.shown && sky.held === it) { sky.start(); sky.setPaused(false); await sky.drop(it, at); say(t('home.pick')); }
    busy = false;
  });
}
export async function putBack(inside = false) {
  const it = sky.held;
  if (!it || (busy && !inside)) return;
  if (!inside) busy = true;
  say('');
  if (cv.open) { closeCard(); await wait(560); }
  const r = coverRect();
  restWords(true);
  sky.hide(it, false);
  view.classList.add('is-drift');
  sky.setPaused(false);
  noiseBurst({ dur: 0.4, f0: 2000, f1: 600, q: 0.5, vol: 0.03 });
  await sky.drop(it, r);
  if (!inside) { busy = false; say(t('home.pick')); }
}
// the night around the card puts it back: a tap on nothing (not the end of a drag)
let downOn = null;
view.addEventListener('pointerdown', e => { downOn = { x: e.clientX, y: e.clientY, empty: !e.target.closest('.gc, .home-bar, .home-mine, .gcv-foot, .gcv-dialog, .sky-card, button') }; }, true);
view.addEventListener('click', e => {
  if (!home.shown || !sky.held || busy || !downOn || !downOn.empty) return;
  if (Math.hypot(e.clientX - downOn.x, e.clientY - downOn.y) > 10) return;
  putBack();
});
window.addEventListener('keydown', e => { if (e.key === 'Escape' && home.shown && sky.held && $('cardsSheet').hidden && $('wishSheet').hidden) putBack(); });

// Shuffle: catch another one
function shuffle() {
  if (busy || !home.shown) return;
  const it = sky.anyCard();
  if (it) pick(it);
}
$('homeShuffle').addEventListener('click', shuffle);

// ---------------- the cards made here, the gifts received ----------------
const sheet = document.createElement('div');
sheet.className = 'cards-sheet';
sheet.id = 'cardsSheet';
sheet.hidden = true;
sheet.setAttribute('role', 'dialog');
sheet.setAttribute('aria-modal', 'true');
sheet.innerHTML = `<div class="cards-panel">
  <header class="cards-head"><div class="cards-tabs" role="tablist" aria-label="${t('cards.tabs')}">
    <button type="button" role="tab" id="cardsTabMine" data-tab="mine" aria-controls="cardsList">${t('cards.mine')}</button>
    <button type="button" role="tab" id="cardsTabGifts" data-tab="gifts" aria-controls="collectionPane">${t('collection.tab')}</button></div><button type="button" class="ui-icon-btn" id="cardsClose" aria-label="${t('common.close')}">${icon('close')}</button></header>
  <button type="button" class="wish-banner" id="homeWish"><img src="${giftThumb('snow-globe')}" alt=""><span><b>${t('wish.title')}</b><small>${t('wish.lead')}</small></span>${icon('arrowRight', { size: 18 })}</button>
  <ul class="cards-list" id="cardsList" role="tabpanel" aria-labelledby="cardsTabMine"></ul>
  <div class="collection" id="collectionPane" role="tabpanel" aria-labelledby="cardsTabGifts" hidden></div>
  <button type="button" class="wish-banner about-entry" id="homeAbout">${envelopeHTML()}<span><b>${t('about.open')}</b><small>${t('about.openSub')}</small></span>${icon('arrowRight', { size: 18 })}</button></div>`;
document.body.appendChild(sheet);
const list = sheet.querySelector('#cardsList');
const shelf = sheet.querySelector('#collectionPane');
const tabs = [...sheet.querySelectorAll('.cards-tabs button')];
slidingMark(sheet.querySelector('.cards-tabs'), 'button[aria-selected="true"]');
function showTab(name) {
  tabs.forEach(b => {
    const isOn = b.dataset.tab === name;
    b.setAttribute('aria-selected', String(isOn));
    b.tabIndex = isOn ? 0 : -1;
  });
  list.hidden = name !== 'mine';
  shelf.hidden = name !== 'gifts';
  if (name === 'gifts') renderCollection(shelf);
}
tabs.forEach((b, i) => {
  b.addEventListener('click', () => showTab(b.dataset.tab));
  b.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const other = tabs[1 - i]; showTab(other.dataset.tab); other.focus();
  });
});

function fmtDate(ms) {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function renderCards() {
  const cards = listCards().slice().reverse();
  list.textContent = '';
  if (!cards.length) list.innerHTML = `<li class="cards-empty">${t('cards.empty')}</li>`;
  cards.forEach(entry => {
    let doc;
    try { doc = stateToDoc(entry.state); } catch (_) { return; }
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cards-item';
    b.dataset.id = entry.id;
    const status = changedSinceSent(entry) ? 'changed' : entry.sent ? 'sent' : entry.done ? 'done' : 'draft';
    const to = (doc.to || '').trim();
    b.innerHTML = `<span class="cards-thumb">${coverHTML(doc.card.cover, '', cardLang(doc)).replace(/(\/cover-\w+)\.webp/, '$1-m.webp')}</span>
      <span class="cards-meta"><b>${to ? t('cards.to', { to: to.replace(/[<>&]/g, '') }) : t('cards.untitled')}</b>
      <span>${(doc.text.split('\n')[0] || '').replace(/[<>&]/g, '')} · ${fmtDate(entry.at)}</span></span>
      <span class="cards-status is-${status}">${t(`cards.${status}`)}</span>`;
    b.addEventListener('click', () => openEntry(entry));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'ui-icon-btn cards-del';
    del.setAttribute('aria-label', t('cards.delete'));
    del.title = t('cards.delete');
    del.innerHTML = icon('trash');
    del.addEventListener('click', () => {
      const gone = deleteCard(entry.id);
      if (!gone) return;
      renderCards();
      toast(t('cards.deleted'), { action: { label: t('undo.undo'), onClick: () => { restoreCard(gone); renderCards(); } } });
    });
    li.append(b, del);
    list.appendChild(li);
  });
}
function openCards() {
  renderCards();
  showTab(listCards().length || !collectedGifts().length ? 'mine' : 'gifts');
  sheet.hidden = false;
  sky.stop();
}
function closeCards() { sheetAway(sheet, sheet.querySelector('.cards-panel'), () => { sheet.hidden = true; if (home.shown) sky.start(); }); }
cardsBtn.addEventListener('click', openCards);
$('homeAbout').addEventListener('click', () => { sheet.hidden = true; openAbout(() => { if (home.shown) sky.start(); }); });
$('homeWish').addEventListener('click', () => { sheet.hidden = true; openWishes(() => { if (home.shown) sky.start(); }); });
sheet.querySelector('#cardsClose').addEventListener('click', closeCards);
sheet.addEventListener('click', e => { if (e.target === sheet) closeCards(); });
pullToClose(sheet.querySelector('.cards-head'), sheet.querySelector('.cards-panel'), closeCards, { leave: true });

// A finished card opens as your card (share again / edit); a draft opens in the editor.
function openEntry(entry) {
  sheet.hidden = true;
  smooth(() => openEntryNow(entry), 'forward');
}
function openEntryNow(entry) {
  leaveHome();
  if (entry.done || entry.sent) { hideCard(); if (app.resultMode) leaveResultMode(); openFromLink(entry.state); }
  else toEditor(stateToDoc(entry.state));
}

window.__home = { showHome, shuffle, makeMine, openCards, pick, putBack, sky, get index() { return index; } };
