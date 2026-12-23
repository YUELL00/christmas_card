// The editor's frame. Four stops, in the order a card is made:
//
//   cover 封面 → tree 圣诞树 → gifts 礼物 → letter 信
//
// 下一步 walks through them; any stop can also be tapped at any time, and 完成 is always there.
// At each stop the panel is in one of two states:
//   look  the artwork fills the screen; under it this stop's tools, the four stops and 下一步
//   edit  one tool is open in the drawer; everything else steps back until ✓
// On wide windows there is room for both, so the drawer simply stays open beside the artwork.
//
// frame() is the camera: it moves and scales the stage so the thing being worked on fills the
// room that is left, including while the phone's keyboard is up.

import { turn } from './turn.js';
import { slidingMark } from '../ui/mark.js';
import { pullToClose } from '../input/motion.js';
import { t } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/toast.js';
import { $, appShell, stage, poster, contentEditor } from '../core/dom.js';
import { desktopLayout } from '../core/env.js';
import { toName, fromName } from '../editor/settings.js';
import { app, on, emit, isCardId } from '../core/state.js';
import { handleViewportResize } from '../tree/layout.js';
import { pyr } from '../tree/pyramid.js';
import { sfx, noiseBurst, buzz } from '../fx/audio.js';
import { collectState, applyState, loadDoc } from '../share/link.js';
import { newCardDoc } from '../home/cards.js';
import { loadDraft, saveDraft, findCard } from '../core/store.js';
import { firstTime } from '../fx/guide.js';

export const STEPS = ['cover', 'tree', 'gifts', 'letter'];
const TOOLS = {
  cover: ['content', 'style', 'design', 'to'],
  tree: ['words', 'page', 'color', 'shape'],
  gifts: ['item', 'note', 'paper', 'ribbon', 'stickers'],
  letter: ['msg', 'from']
};
// at 礼物 the three ways to dress a box share one button; the drawer has a tab for each
const ROW = { gifts: ['item', 'note', 'wrap'] };
const OPENS = { wrap: 'paper' };
const TOOL_ICONS = { content: 'cards', style: 'sparkle', note: 'edit', wrap: 'bow', design: 'cover', to: 'edit', words: 'text', page: 'paper', color: 'palette', shape: 'font', item: 'gift', paper: 'paper', ribbon: 'bow', stickers: 'sticker', msg: 'edit', from: 'sign' };
const TABS = { cover: $('tabCover'), tree: $('tabTree'), gifts: $('tabGifts'), letter: $('tabLetter') };
const PANES = { cover: $('coverPane'), tree: $('treePane'), gifts: $('giftPane'), letter: $('cardPane') };
const panel = $('editorPanel');
const lookBar = $('lookBar');
const drawer = $('toolDrawer');
const body = $('panelBody');
const toolRow = $('toolRow');
const drawerTabs = $('drawerTabs');
const generate = $('generateResult');
const nextBtn = $('stepNext');
const backBtn = $('editorBack');
const DEFAULT_TEXT = contentEditor.defaultValue;

const used = new Set();            // tools this person has changed something in
function markUsed() {
  const has = id => (id === 'wrap' ? ['paper', 'ribbon', 'stickers'].some(x => used.has(x)) : id === 'to' ? !!toName() : id === 'from' ? !!fromName() : used.has(id));
  document.querySelectorAll('.tool-btn[data-tool], .drawer-tab[data-tool]').forEach(b => b.classList.toggle('is-used', has(b.dataset.tool)));
}
export function useTool(id, on_ = true) { if (on_) used.add(id); else used.delete(id); markUsed(); saveSoon(); }

export let step = 'cover';
export let tool = null;            // the open tool, or null (look)
app.treeTouched = false;
const phone = () => !desktopLayout.matches;

// ---------------- stops ----------------
export function setTab(next) {
  if (!STEPS.includes(next)) return;
  step = next;
  appShell.classList.toggle('is-tree-tab', next === 'tree');
  appShell.classList.toggle('is-gift-tab', next === 'gifts');
  appShell.classList.toggle('is-card-tab', next === 'cover' || next === 'letter');
  appShell.dataset.step = next;
  STEPS.forEach(k => {
    TABS[k].classList.toggle('is-active', k === next);
    if (k === next) TABS[k].setAttribute('aria-current', 'step'); else TABS[k].removeAttribute('aria-current');
    PANES[k].hidden = k !== next;
  });
  const last = next === STEPS[STEPS.length - 1];
  nextBtn.hidden = last;
  generate.hidden = !last;
  $('doneEarly').classList.toggle('is-away', last);
  renderTools();
  setTool(phone() ? null : TOOLS[next][0], { silent: true });
  emit('tab:changed', next);
  if (next === 'tree') requestAnimationFrame(handleViewportResize);
  saveSoon();
}
export const goTo = next => {
  noiseBurst({ dur: 0.16, f0: 1900, f1: 900, q: 0.7, vol: 0.04 }); buzz(6);
  turn(step, next, () => setTab(next));                    // the card itself moves there (turn.js)
};
STEPS.forEach(k => TABS[k].addEventListener('click', () => { if (k !== step) goTo(k); else if (tool && phone()) setTool(null); }));
nextBtn.addEventListener('click', () => goTo(STEPS[Math.min(STEPS.length - 1, STEPS.indexOf(step) + 1)]));
$('doneEarly').addEventListener('click', () => generate.click());

// ---------------- tools ----------------
function toolButton(id, cls) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.dataset.tool = id;
  b.innerHTML = cls === 'tool-btn' ? `${icon(TOOL_ICONS[id], { size: 20 })}<span>${t(`tool.${id}`)}</span>` : t(`tool.${id}`);
  b.addEventListener('click', () => setTool(OPENS[id] || id));
  return b;
}
function renderTools() {
  toolRow.replaceChildren(...(ROW[step] || TOOLS[step]).map(id => toolButton(id, 'tool-btn')));
  drawerTabs.replaceChildren(...TOOLS[step].map(id => { const b = toolButton(id, 'drawer-tab'); b.setAttribute('role', 'tab'); return b; }));
  markUsed();
}

export function setTool(next, { silent = false } = {}) {
  if (next && !TOOLS[step].includes(next)) return;
  if (!next && !phone()) next = TOOLS[step][0];
  const was = tool;
  tool = next;
  if (!next && drawer.contains(document.activeElement)) document.activeElement.blur();
  panel.dataset.mode = next ? 'edit' : 'look';
  appShell.classList.toggle('is-tool-open', !!next);
  appShell.dataset.tool = next || '';
  if (next) {
    PANES[step].querySelectorAll('.tool').forEach(s => { s.hidden = s.dataset.tool !== next; });
    drawerTabs.querySelectorAll('.drawer-tab').forEach(b => {
      b.classList.toggle('is-active', b.dataset.tool === next);
      b.setAttribute('aria-selected', String(b.dataset.tool === next));
    });
    if (was !== next) body.scrollTop = 0;
    if (!silent) sfx.note(TOOLS[step].indexOf(next));
  }
  emit('tool:changed', next);
  frame();
  // a name is one short word: go straight to typing it
  if (!silent && phone() && (next === 'to' || next === 'from')) $(next === 'to' ? 'toName' : 'fromName').focus({ preventScroll: true });
}
// A new card opens with the looks to choose from. The very first time the four stops and 下一步 are
// left in view for a moment before the drawer comes up over them, so the whole way can be seen.
// Whoever has already touched something goes on undisturbed.
export function introduce() {
  let touched = false;
  const touch = () => { touched = true; };
  window.addEventListener('pointerdown', touch, { capture: true, once: true });
  setTimeout(() => {
    window.removeEventListener('pointerdown', touch, { capture: true });
    if (!touched && app.editing && !app.resultMode && step === 'cover' && !tool) setTool('content', { silent: true });
  }, firstTime() ? 2400 : 420);
}
// open a tool at any stop (tapping the artwork)
export function openTool(at, id) {
  if (at !== step) setTab(at);
  setTool(id);
}
$('drawerDone').innerHTML = icon('check', { size: 20 });
// the tick while writing only finishes the typing; the tree's editor stays open
let wasWriting = false;
$('drawerDone').addEventListener('pointerdown', () => { wasWriting = tool === 'words' && (document.activeElement === contentEditor || (phone() && wordsTool.classList.contains('is-writing'))); });
$('drawerDone').addEventListener('click', () => {
  if (!wasWriting) { setTool(null); return; }
  wasWriting = false;
  contentEditor.blur(); wordsTool.classList.remove('is-writing'); frame();
});
window.addEventListener('keydown', e => { if (e.key === 'Escape' && tool && phone() && !app.resultMode) setTool(null); });
['toName', 'fromName', 'giftName', 'giftNote'].forEach(id => $(id).addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  if (phone() && (id === 'toName' || id === 'fromName')) setTool(null); else e.target.blur();
}));
// 改文字 starts with the ready-made wordings; the text box comes when it is wanted
const wordsTool = contentEditor.closest('.tool');
$('writeOwn').innerHTML = `${icon('edit', { size: 19 })}<span>${t('tree.writeOwn')}</span>`;
$('writeOwn').addEventListener('click', () => {
  wordsTool.classList.add('is-writing');
  contentEditor.focus({ preventScroll: true });
  const end = contentEditor.value.length;
  try { contentEditor.setSelectionRange(end, end); } catch (_) {}
  frame();
});
contentEditor.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== contentEditor) { wordsTool.classList.remove('is-writing'); frame(); } }, 120));

// "more" sections change the drawer's height
drawer.addEventListener('toggle', e => { frame(); if (e.target.open) e.target.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, true);

// pull the drawer's head down to put the tool away
pullToClose($('drawerHead'), drawer, () => setTool(null), { enabled: phone });

// ---------------- the camera ----------------
const isField = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text'));
const typing = () => phone() && drawer.contains(document.activeElement) && isField(document.activeElement);
let settleTimer = 0;
let baseH = 0, baseW = 0, shrunkTimer = 0;

export function frame({ animate = true } = {}) {
  if (appShell.classList.contains('is-turning')) animate = false;
  if (app.resultMode) return;
  if (!phone()) {
    ['--stage-h', '--stage-k', '--stage-y', '--kb', '--drawer-max'].forEach(v => appShell.style.removeProperty(v));
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => emit('stage:settled'), 60);
    return;
  }
  const vv = window.visualViewport;
  const zoomed = vv && vv.scale > 1.05;
  const W = window.innerWidth, H = window.innerHeight;
  const top = vv && !zoomed ? vv.offsetTop : 0;
  const bottom = vv && !zoomed ? Math.min(H, vv.offsetTop + vv.height) : H;
  // The screen without a keyboard. A keyboard may shrink the window or only cover it, depending on
  // the browser; either way the stage is not laid out again for it, only moved and scaled.
  if (W !== baseW || H >= baseH) { baseH = H; baseW = W; }
  else if (!isField(document.activeElement)) {
    clearTimeout(shrunkTimer);                    // smaller for good (left full screen, …)
    shrunkTimer = setTimeout(() => { if (!isField(document.activeElement) && window.innerHeight < baseH) { baseH = window.innerHeight; frame(); } }, 700);
  }
  const type = typing() && baseH - bottom > 120;  // a field in use and the keyboard really there
  panel.classList.toggle('is-typing', type);
  appShell.classList.toggle('is-typing', type);
  const stageH = baseH - lookBar.offsetHeight;
  appShell.style.setProperty('--stage-h', `${stageH}px`);
  appShell.style.setProperty('--kb', `${Math.max(0, H - bottom)}px`);
  appShell.style.setProperty('--drawer-max', `${Math.round((bottom - top) * (type ? 0.56 : 0.52))}px`);
  appShell.classList.toggle('is-stage-still', !animate);

  const p0 = parseFloat(getComputedStyle(stage).paddingTop) || 0;
  const pad = top + (type ? 12 : p0);
  const floor = tool ? bottom - drawer.offsetHeight : stageH;
  let k = 1, y = 0;
  if (step === 'tree' && !tool) {           // the whole page, as large as the cover and the letter are shown
    const w = poster.offsetWidth, h = poster.offsetHeight;
    k = Math.max(0.3, Math.min(W * 0.84 / w, (floor - pad - 26) * 0.97 / h));
    y = pad + (floor - pad - 26 - k * h) / 2 - k * poster.offsetTop;
  } else if (step === 'tree') {
    const now = poster.getBoundingClientRect().width / Math.max(1, poster.offsetWidth) || 1;
    const r = pyr.getBoundingClientRect();
    const w = r.width / now, h = r.height / now;
    if (w > 1 && h > 1) {
      k = Math.max(0.3, Math.min((floor - pad - 26) / h, (W - 48) / w, 1.6));
      y = (pad + floor) / 2 - k * (poster.offsetTop + poster.offsetHeight * 0.42);
    }
  } else {
    k = Math.max(0.42, Math.min(1, (floor - pad - 10) / (stageH - p0 - 6)));
    if (k > 0.965) k = 1;                     // (hardly smaller is not worth a softer picture)
    y = pad - k * p0;
  }
  if (step !== 'tree') [k, y] = onPixels(k, y, W);
  appShell.style.setProperty('--stage-k', k.toFixed(6));
  appShell.style.setProperty('--stage-y', `${y.toFixed(3)}px`);
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => { appShell.classList.remove('is-stage-still'); emit('stage:settled'); }, animate ? 480 : 40);
}
// The card is a detailed picture: it is only sharp if its edges come to lie on whole pixels. The camera's
// scale and height are moved by the hair that takes (never by as much as a pixel).
function onPixels(k, y, W) {
  const book = $('cardPreviewFlip'), w = book ? book.offsetWidth : 0;
  if (!w) return [k, y];
  const s = stage.getBoundingClientRect(), now = s.width / stage.offsetWidth || 1;
  const wide = 2 * Math.round((w * k - W % 2) / 2) + W % 2, kk = wide / w;
  const top = (book.getBoundingClientRect().top - s.top) / now * kk + stage.offsetTop + y;
  return [kk, y + Math.round(top) - top];
}
let frameQueued = false;
const frameSoon = () => { if (frameQueued) return; frameQueued = true; requestAnimationFrame(() => { frameQueued = false; frame(); }); };
drawer.addEventListener('focusin', frameSoon);
drawer.addEventListener('focusout', () => setTimeout(frame, 60));
window.addEventListener('resize', frameSoon);
if (window.visualViewport) ['resize', 'scroll'].forEach(n => window.visualViewport.addEventListener(n, frameSoon));
if ('ResizeObserver' in window) new ResizeObserver(frameSoon).observe(drawer);
on('layout:fitted', () => { if (step === 'tree' && !app.treeDragging) frameSoon(); });
on('result:leave', () => { requestAnimationFrame(() => { handleViewportResize(); frame({ animate: false }); }); });
desktopLayout.addEventListener('change', () => { setTab(step); handleViewportResize(); });

// ---------------- top bar ----------------
// ← leaves the editor (what "back" means is decided by whoever opened it: home/home.js, the
// reply flow in card/exchange.js). 完成 finishes the card (app/main.js).
// setDefaultEditorBack: what ← does normally (home/home.js: back to the home page);
// setEditorBack(fn): a temporary override (the reply flow), setEditorBack(null) ends it.
let defaultBack = null, overrideBack = null;
const backHandler = () => overrideBack || defaultBack;
const HOME = '<svg class="ui-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 11l8-7 8 7M6 9.5V20h4.5v-5h3v5H18V9.5"/></svg>';
const syncBack = () => { backBtn.hidden = !backHandler(); backBtn.innerHTML = overrideBack ? icon('back') : HOME; };
export function setDefaultEditorBack(fn) { defaultBack = fn; syncBack(); }
export function setEditorBack(fn) { overrideBack = fn; syncBack(); }
backBtn.addEventListener('click', () => { const fn = backHandler(); if (fn) fn(); });
syncBack();
export function setDoneLabel(text) { generate.textContent = text || t('editor.done'); }
setDoneLabel();

// A small tick on the stops this person has made their own. (Nothing is ever "missing": the
// card starts finished.)
export function updateSteps() {
  const mine = {
    cover: !!toName(),
    tree: app.treeTouched,
    gifts: !!app.giftsTouched && app.gifts.length > 0,
    letter: !!fromName() || !!app.letterTouched
  };
  STEPS.forEach(k => TABS[k].classList.toggle('is-done', mine[k]));
  markUsed();
}
const usedHere = e => {
  const s = e.target.closest('.tool[data-tool]');
  if (!s || e.target.closest('#resetContent, #resetControls, [data-clear]')) return;
  if (e.type === 'click' && !e.target.closest('button:not([role="tab"]):not(.face-tab):not(.write-own)')) return;
  useTool(s.dataset.tool);
};
['click', 'input', 'change'].forEach(n => drawer.addEventListener(n, usedHere));
const touchTree = () => { app.treeTouched = true; updateSteps(); };
$('treePane').addEventListener('input', touchTree);
$('treePane').addEventListener('change', touchTree);
$('templateChips').addEventListener('click', touchTree);
['toName', 'fromName'].forEach(id => $(id).addEventListener('input', updateSteps));
$('cardMsg').addEventListener('input', () => { app.letterTouched = true; updateSteps(); });
['gifts:changed', 'card:changed', 'doc:loaded'].forEach(n => on(n, updateSteps));

// ---------------- autosave ----------------
let saveTimer = 0;
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 500);
}
function save() {
  if (app.resultMode || app.sharedView || appShell.classList.contains('is-replying')) return;
  saveDraft({ v: 2, state: collectState(), step, touched: app.treeTouched, touchedMore: [!!app.giftsTouched, !!app.letterTouched], look: !!app.lookChosen, used: [...used] });
}
panel.addEventListener('input', saveSoon);
panel.addEventListener('change', saveSoon);
['gifts:changed', 'card:changed'].forEach(n => on(n, saveSoon));
on('tab:changed', saveSoon);
// leaving the page (a refresh too): save now, and remember whether the editor was open, so a refresh
// comes back to it (main.js route) instead of the home page
const inEditor = () => app.editing && !app.resultMode && !app.sharedView
  && !appShell.classList.contains('is-replying') && !appShell.classList.contains('is-home');
window.addEventListener('pagehide', () => {
  const here = inEditor();
  if (here) { clearTimeout(saveTimer); save(); }
  try { if (here) sessionStorage.setItem('ct.where', 'edit'); else sessionStorage.removeItem('ct.where'); } catch (_) {}
});

export function setTouched(tree = false, gifts = false, letter = false) {
  app.treeTouched = !!tree; app.giftsTouched = !!gifts; app.letterTouched = !!letter;
  updateSteps();
}
export const resetTouched = () => { app.lookChosen = false; used.clear(); setTouched(); };

// On a plain visit: bring back what was being made last time.
export function hasDraft() {
  const saved = loadDraft();
  return !!(saved && saved.state && typeof saved.state.t === 'string' && isCardId(saved.state.i));
}
// A draft of a card that was already sent: starting something new should not reopen it.
export function draftIsSent() {
  const saved = loadDraft();
  const card = saved && saved.state && findCard(saved.state.i);
  return !!(card && card.sent);
}
export function restoreDraft() {
  if (!hasDraft()) return false;
  const saved = loadDraft();
  try {
    applyState(saved.state);
  } catch (_) { return false; }
  setTouched(saved.touched, ...(saved.touchedMore || []));
  app.lookChosen = !!saved.look;
  used.clear(); (saved.used || []).forEach(x => used.add(x));
  updateSteps();
  setTab(saved.step || 'cover');
  return true;
}

$('restartEditor').addEventListener('click', () => {
  // no "are you sure?": it can be undone for a few seconds
  const before = collectState();
  const id = app.doc.id;
  loadDoc({ ...newCardDoc(), id });
  toast(t('undo.restart'), { action: { label: t('undo.undo'), onClick: () => { applyState(before); saveSoon(); } } });
  resetTouched();
  setTab('cover');
  saveSoon();
});

// ---------------- start ----------------
slidingMark(document.querySelector('.step-nav'), '.step.is-active', { width: 22 });
slidingMark(drawerTabs, '.drawer-tab.is-active', { inset: 11 });
setTab('cover');
updateSteps();
window.__shell = { setTab, setTool, openTool, frame, get step() { return step; }, get tool() { return tool; } };
