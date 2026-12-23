// The 封面 and 信 stops: the cover and who it is for, then the letter and who it is from. Both
// show the same folded card on the stage, closed or open. The card itself can be worked on:
//   swipe the cover       try the next cover
//   tap the name on it    write who it is for
//   tap the letter        write the letter; tap the signature to sign

import { tracker, turnTo, spring } from '../input/motion.js';
import { t, currentLang } from '../i18n/index.js';
import { desktopLayout } from '../core/env.js';
import { $, appShell } from '../core/dom.js';
import { toName, fromName } from '../editor/settings.js';
import { app, on, emit } from '../core/state.js';
import { noiseBurst, buzz, sfx } from '../fx/audio.js';
import { COVERS, coverHTML, coverSVG, letterHTML, fitLetter } from './covers.js';
import { MSG_MAX } from './model.js';
import { cardWord } from './words.js';
import { presetsFor } from '../data/presets.js';
import { posterSnapshot } from './view.js';
import { onImageLoad } from '../gift/images.js';
import { skinSrc, skinById, SKINS } from '../skins/skins.js';
import { withPage } from '../skins/look.js';
import { whenPainted } from '../skins/words.js';
import { loadDoc } from '../share/link.js';
import { renderGiftRow } from '../gift/pile.js';
import { openTool, setTool, setTab, tool, step } from '../editor/shell.js';

const grid = $('coverGrid');
const dots = $('coverDots');
const pages = $('pageGrid');
const msgInput = $('cardMsg');
const msgCount = $('cardMsgCount');
const msgChips = $('msgChips');
const preview = $('cardPreview');
const book = $('cardPreviewFlip');
const pFront = $('cardPreviewFront');
const pBack = $('cardPreviewBack');
const pInside = $('cardPreviewInside');
let isOpen = false;

msgInput.maxLength = MSG_MAX;

// ---------------- the cover ----------------
function renderGrid() {
  grid.textContent = '';
  dots.textContent = '';
  COVERS.forEach(c => {
    const isOn = app.card.cover === c.id;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `cover-opt${isOn ? ' is-on' : ''}`;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-selected', String(isOn));
    const art = c.skin ? `<img src="${skinSrc(c.skin, `thumb-${currentLang()}`)}" alt="" loading="lazy">` : coverSVG(c.id, '');
    b.innerHTML = `<span class="cover-opt-art cv-${c.id}" style="--cv-bg:${c.bg}">${art}</span><span class="cover-opt-name">${c.name}</span>`;
    b.addEventListener('click', () => pickCover(COVERS.indexOf(c)));
    grid.appendChild(b);
    const dot = document.createElement('i');
    dot.classList.toggle('is-on', isOn);
    dots.appendChild(dot);
  });
}

// the page the tree and the letter are on, with the lettering that belongs to it (圣诞树 › 内页)
[{ id: '', page: '#fbf3e3' }, ...SKINS].forEach(s => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'cover-opt';
  b.dataset.skin = s.id;
  b.setAttribute('role', 'option');
  b.innerHTML = `<span class="cover-opt-art" style="--cv-bg:${s.page}"><img src="${s.id ? skinSrc(s.id, 'thumb-page') : 'assets/skins/first-page.webp'}" alt="" loading="lazy"></span><span class="cover-opt-name">${t(s.id ? `skin.${s.id}` : 'skin.first')}</span>`;
  b.addEventListener('click', () => {
    if (app.card.skin === s.id) return;
    const { treeTouched, giftsTouched, letterTouched } = app;
    loadDoc(withPage(app.doc, s.id));
    Object.assign(app, { treeTouched, giftsTouched, letterTouched, lookChosen: true });
    noiseBurst({ dur: 0.2, f0: 2000, f1: 900, q: 0.7, vol: 0.05 }); buzz(6);
    pages.dispatchEvent(new Event('change', { bubbles: true }));      // autosave
  });
  pages.appendChild(b);
});
function markPages() {
  pages.querySelectorAll('.cover-opt').forEach(b => { const on_ = b.dataset.skin === app.card.skin; b.classList.toggle('is-on', on_); b.setAttribute('aria-selected', String(on_)); });
}

const coverIndex = () => COVERS.findIndex(c => c.id === app.card.cover);
function pickCover(i, dir = Math.sign(i - coverIndex()), slide = true) {
  const next = COVERS[(i + COVERS.length) % COVERS.length];
  if (next.id === app.card.cover) return;
  app.card.cover = next.id;
  app.lookChosen = true;
  noiseBurst({ dur: 0.2, f0: 2000, f1: 900, q: 0.7, vol: 0.05 }); buzz(6);
  emit('card:changed');
  if (slide) book.animate([{ translate: `${dir * 70}px 0`, opacity: 0.25 }, { translate: '0 0', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

// ---------------- the preview ----------------
// where the name stands on a look's cover (the older covers have theirs in the style sheet)
function namePlace() {
  const s = skinById((COVERS[coverIndex()] || {}).skin);
  if (!s) return '';
  const n = s.name, w = Math.min(n.max, 330), x = n.anchor === 'end' ? n.x - w : n.anchor === 'start' ? n.x - 14 : n.x - w / 2;
  return ` style="left:${(x / 9).toFixed(1)}%;top:${((n.y - n.s * 1.25) / 16).toFixed(1)}%;width:${(w / 9).toFixed(1)}%;height:${(n.s * 1.75 / 16).toFixed(1)}%;right:auto;bottom:auto;translate:none;transform:none"`;
}
let redraw = 0;
onImageLoad(() => {      // a wrapping or a present has arrived: draw the gifts again, once for all that come together
  if (redraw || (step !== 'letter' && step !== 'cover')) return;
  redraw = setTimeout(() => { redraw = 0; if (!appShell.classList.contains('is-result-mode')) renderPreview(); }, 120);
});

function renderPreview() {
  const to = toName(), from = fromName();
  // before there is a name, the place for it is shown as a blank to fill in
  pFront.innerHTML = `${coverHTML(app.card.cover, to || cardWord('blank'))}<span class="cp-name cv-${app.card.cover}"${namePlace()}></span>`;
  $('tabCover').style.setProperty('--step-cv', COVERS[coverIndex()] ? COVERS[coverIndex()].bg : '');      // its small picture wears the same colour
  pInside.innerHTML = letterHTML({ to, from, msg: app.card.msg, gifts: app.gifts.length });
  sizePreview();
  fitLetter(pInside);
  const row = pInside.querySelector('.gc-gifts');
  if (row) renderGiftRow(row, row.clientWidth || pw * 0.78, { interactive: false });
}

// One page fills the stage; on wide windows the open card shows both.
let pw = 0;
function sizePreview() {
  const w = preview.clientWidth, h = preview.clientHeight;
  if (!w || !h) return;
  const wide = w > (desktopLayout.matches ? 600 : 700);      // both pages side by side
  pw = Math.floor(Math.min(wide && isOpen ? w * 0.94 / 2 : w * 0.84, h * 0.97 * 9 / 16));
  pw -= (w - pw) % 2;                                     // centred on whole pixels, or its picture is soft
  book.style.setProperty('--pw', `${pw}px`);
  book.style.width = `${pw}px`;
  const ph = Math.floor(pw * 16 / 9);
  book.style.height = `${ph - (h - ph) % 2}px`;
  book.style.transform = isOpen && wide ? `translateX(${pw / 2}px)` : '';
  fitLetter(pInside);
  if (isOpen) snapshotSoon();
}

let snapQueued = false;
function snapshotSoon() {
  if (snapQueued) return;
  snapQueued = true;
  requestAnimationFrame(() => {
    snapQueued = false;
    const clone = posterSnapshot(pw);
    if (clone) pBack.replaceChildren(clone);
    if (app.card.skin && !clone?.querySelector('.is-front .has-art')) whenPainted().then(() => { if (isOpen) { const late = posterSnapshot(pw); if (late) pBack.replaceChildren(late); } });
  });
}

function setOpen(open) {
  if (isOpen === open) return;
  isOpen = open;
  book.classList.toggle('is-open', open);
  sizePreview();
  if (open) snapshotSoon();
}

// ---------------- the letter ----------------
const MESSAGES = presetsFor(currentLang()).map(p => [p.id, p.msg, p.title]);
MESSAGES.forEach(([id, text, title]) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.textContent = title;
  b.dataset.msg = text;
  b.addEventListener('click', () => {
    app.card.msg = text;
    app.letterTouched = true;
    sfx.note(MESSAGES.findIndex(m => m[0] === id) % 8);
    emit('card:changed');
  });
  msgChips.appendChild(b);
});

function renderForm() {
  if (msgInput.value !== app.card.msg) msgInput.value = app.card.msg;
  msgCount.textContent = `${msgInput.value.length} / ${MSG_MAX}`;
  msgChips.querySelectorAll('.chip').forEach(b => b.classList.toggle('is-active', b.dataset.msg === app.card.msg));
}
msgInput.addEventListener('input', () => {
  app.card.msg = msgInput.value.slice(0, MSG_MAX);
  renderForm();
  renderPreview();
});

function renderAll() { renderGrid(); markPages(); renderForm(); renderPreview(); }

// ---------------- working on the card itself ----------------
// (taps are resolved by their coordinates: hit testing inside a 3D card is unreliable)
const inRect = (el, x, y, m = 8) => { if (!el) return false; const r = el.getBoundingClientRect(); return x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m; };
let press = null, tapped = false;
// (on click, not pointerup: a touch's compatibility mousedown would steal the focus back)
book.addEventListener('click', e => { if (tapped) { tapped = false; onTap(e.clientX, e.clientY); } });
// Swiping: the neighbouring cover hangs beside this one and comes along with the finger.
let shift = 0, run = null, ghost = null, ghostDir = 0;
const stageScale = () => book.getBoundingClientRect().width / Math.max(1, book.offsetWidth) || 1;
const gap = () => book.offsetWidth + 26;
const slideTo = x => { shift = x; book.style.translate = Math.abs(x) < 0.1 ? '' : `${x.toFixed(1)}px 0`; };
function hang(dir, id) {                      // dir: 1 = on the right (the next one), -1 = on the left
  if (ghost && ghostDir === dir && ghost.dataset.id === id) return;
  dropGhost();
  ghost = document.createElement('div');
  ghost.className = 'cp-ghost';
  ghost.dataset.id = id;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.translate = `${dir * gap()}px 0`;
  ghost.innerHTML = coverHTML(id, toName() || cardWord('blank'));
  ghostDir = dir;
  book.appendChild(ghost);
}
function dropGhost() { if (ghost) ghost.remove(); ghost = null; ghostDir = 0; }
const neighbour = dir => COVERS[(coverIndex() + dir + COVERS.length) % COVERS.length].id;

book.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  const caught = !!run;
  if (run) { run.stop(); run = null; }
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, from: shift, k: stageScale(), on: caught, speed: tracker() };
  press.speed.add(e.clientX, e.timeStamp);
  try { book.setPointerCapture(e.pointerId); } catch (_) {}
});
book.addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id || isOpen) return;
  press.speed.add(e.clientX, e.timeStamp);
  if (!press.on) {
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
    press.on = true;
    press.x0 = e.clientX;
  }
  const x = Math.max(-gap(), Math.min(gap(), press.from + (e.clientX - press.x0) / press.k));
  if (x) hang(x < 0 ? 1 : -1, neighbour(x < 0 ? 1 : -1));
  slideTo(x);
});
const release = e => {
  if (!press || e.pointerId !== press.id) return;
  const { x, y, on: dragged, from, k, speed } = press;
  press = null;
  const cancelled = e.type === 'pointercancel';
  if (dragged) {
    const v = cancelled ? 0 : speed.velocity(e.timeStamp) / k;
    const dir = cancelled ? 0 : turnTo(shift, from, v, gap());
    if (dir) {
      // the neighbour is the card now, exactly where it was hanging; the old one takes its place beside it
      const old = app.card.cover, at = shift + dir * gap();
      pickCover(coverIndex() + dir, dir, false);
      hang(-dir, old);
      slideTo(at);
    }
    run = spring({ from: shift, v, response: 0.38, step: slideTo, done: () => { run = null; dropGhost(); } });
    return;
  }
  if (!cancelled) tapped = Math.hypot(e.clientX - x, e.clientY - y) < 9;
};
book.addEventListener('pointerup', release);
book.addEventListener('pointercancel', release);
book.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setTool(isOpen ? 'msg' : 'to'); } });

function onTap(x, y) {
  if (!isOpen) {
    if (inRect(pFront.querySelector('.cp-name'), x, y, 16)) setTool('to');
    else setTool(tool ? null : 'design');
    return;
  }
  if (tool) { setTool(null); return; }
  if (inRect(pInside.querySelector('.gc-letter-to'), x, y, 2)) openTool('cover', 'to');
  else if (inRect(pInside.querySelector('.gc-letter-from'), x, y)) setTool('from');
  else if (inRect(pInside.querySelector('.gc-gifts'), x, y, 0)) setTab('gifts');
  else setTool('msg');
}

['toName', 'fromName'].forEach(id => $(id).addEventListener('input', renderPreview));
on('layout:fitted', () => { if (isOpen && step === 'letter' && !appShell.classList.contains('is-result-mode')) snapshotSoon(); });
on('card:changed', renderAll);
on('gifts:changed', renderPreview);
on('doc:loaded', () => requestAnimationFrame(renderAll));
on('tab:changed', next => {
  if (next !== 'cover' && next !== 'letter') return;
  renderAll();
  setOpen(next === 'letter');
});
if ('ResizeObserver' in window) new ResizeObserver(sizePreview).observe(preview);
renderAll();
