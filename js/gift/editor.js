import { PRESET_NOTES } from '../data/presets.js';
// The 礼物 stop: up to six gifts, what is inside, the paper, the ribbon and stickers, with the
// gift itself on the stage. Swipe sideways to go through the gifts, tap one to see what is
// inside. While 贴纸 is open, stickers are moved right on the gift: drag to move, tap to turn,
// drag off the gift to peel it off.

import { tracker, turnTo, rubber, spring } from '../input/motion.js';
import { t } from '../i18n/index.js';
import { toast } from '../ui/toast.js';
import { $ } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { ensureAudio, sfx, noiseBurst, buzz } from '../fx/audio.js';
import { GIFTS, GIFT_CATEGORIES, giftById, giftThumb, defaultNote, isOwnMade } from '../data/gifts.js';
import { STICKERS, stickerSrc } from '../data/stickers.js';
import { PAPERS, paperById, paperColors, paperPattern } from './paper.js';
import { RIBBONS, RIBBON_STYLES, ribbonDef, drawRibbonSwatch } from './ribbon.js';
import { drawGift, floorShadow, drawSticker, boxLayout, fitCanvas, hitSticker } from './draw.js';
import { onImageLoad, loadImage } from './images.js';
import { giftPicture, isCoupon, isPolaroid, photoFromFile } from './special.js';
import { icon } from '../ui/icons.js';
import { MAX_GIFTS, MAX_STICKERS, NOTE_MAX, STICKER_MIN, STICKER_MAX, newGift, giftsChanged, tagText } from './model.js';
import { setTool } from '../editor/shell.js';
import { setGiftSource } from '../editor/turn.js';
import { prefersReducedMotion, desktopLayout } from '../core/env.js';

const slots = $('giftSlots');
const preview = $('giftPreview');
const nameInput = $('giftName');
const noteInput = $('giftNote');
const paperSwatches = $('paperSwatches');
const paperColorsRow = $('paperColors');
const ribbonStyles = $('ribbonStyles');
const ribbonSwatches = $('ribbonSwatches');
const stickerGrid = $('stickerGrid');

let tab = 'cover';
let sel = 0;
let cat = 'all';
let drag = null;     // sticker being moved on the preview

const current = () => app.gifts[sel] || null;

// ---------------- the open tool: inside / wrapped ----------------
// 里面 shows what is inside; 包装 / 丝带 / 贴纸 show it wrapped. With no tool open it is wrapped,
// and a tap lifts the wrapping for a look.
let sub = null;
let view = 'wrapped';
let openT = 0;          // 0 = wrapped … 1 = unwrapped (animated between)
let viewAnim = 0;
let peeked = false;

on('tab:changed', next => {
  tab = next;
  if (next === 'gifts') { setView('wrapped', { instant: true }); requestAnimationFrame(renderAll); }
});
on('tool:changed', next => {
  if (tab !== 'gifts') return;
  sub = next;
  if (next && !current()) { addGift({ stay: true }); }
  setView(next === 'item' || next === 'note' ? 'inside' : 'wrapped');
  requestAnimationFrame(renderAll);
});
on('stage:settled', () => { if (tab === 'gifts') queueRedraw(); });

function setView(next, { instant = false } = {}) {
  if (view === next && !instant) return;
  view = next;
  const target = next === 'inside' ? 1 : 0;
  cancelAnimationFrame(viewAnim);
  if (instant || tab !== 'gifts') { openT = target; drawPreview(); return; }
  const from = openT, t0 = performance.now(), dur = 520;
  if (target === 1) noiseBurst({ dur: 0.3, f0: 1800, f1: 700, q: 0.6, vol: 0.05 });
  else noiseBurst({ dur: 0.22, f0: 700, f1: 1600, q: 0.6, vol: 0.04 });
  const tick = now => {
    const k = Math.min(1, (now - t0) / dur);
    openT = from + (target - from) * k;
    drawPreview();
    if (k < 1) viewAnim = requestAnimationFrame(tick); else renderStageFoot();
  };
  viewAnim = requestAnimationFrame(tick);
}

function select(i, slide = true) {
  if (i < 0 || i >= app.gifts.length || i === sel) return;
  const dir = i > sel ? 1 : -1;
  sel = i;
  if (!sub) setView('wrapped', { instant: true });
  sfx.note(i % 5);
  renderAll();
  if (slide) preview.animate([{ transform: `translateX(${dir * 46}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
}

// ---------------- small pieces ----------------
export { toast };

function changed() {
  app.giftsTouched = true;
  giftsChanged();
  renderAll();
}

let redrawQueued = false;
function queueRedraw() {
  if (redrawQueued) return;
  redrawQueued = true;
  requestAnimationFrame(() => { redrawQueued = false; renderAll(); });
}

// ---------------- render ----------------
function renderAll() {
  if (tab !== 'gifts') return;
  const g = current();
  renderSlots();
  renderStageFoot();
  drawPreview();
  if (!g) return;
  const item = giftById(g.item);
  const kind = isCoupon(g) ? 'coupon' : isPolaroid(g) ? 'photo' : 'gift';
  $('giftNameLabel').textContent = t(`${kind}.nameLabel`);
  $('giftNoteLabel').textContent = t(`${kind}.noteLabel`);
  nameInput.placeholder = t(`${kind}.namePlaceholder`, { name: item.name });
  noteInput.placeholder = t(kind === 'coupon' ? 'coupon.notePlaceholder' : 'a11y.giftNote.placeholder');
  // on a coupon the words are the gift: they come first
  noteInput.parentElement.style.order = kind === 'coupon' ? '-1' : '';
  renderPhoto();
  if (document.activeElement !== nameInput) nameInput.value = g.name;
  if (document.activeElement !== noteInput) noteInput.value = g.note;
  renderPicker();
  renderPaper();
  renderRibbon();
  renderStickers();
}

function renderSlots() {
  slots.textContent = '';
  app.gifts.forEach((g, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `gift-slot${i === sel ? ' is-active' : ''}`;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-selected', String(i === sel));
    b.setAttribute('aria-label', t('gift.slotAria', { n: i + 1, name: g.name || giftById(g.item).name }));
    const c = document.createElement('canvas');
    b.append(c);
    b.addEventListener('click', () => select(i));
    slots.appendChild(b);
  });
  if (app.gifts.length < MAX_GIFTS) {
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'gift-slot is-add';
    add.innerHTML = icon('plus', { size: 20 });
    add.setAttribute('aria-label', t('gift.add'));
    add.addEventListener('click', () => addGift());
    slots.appendChild(add);
  }
  if (current()) {
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'gift-slot is-del';
    del.id = 'giftRemove';
    del.innerHTML = icon('trash', { size: 20 });
    del.setAttribute('aria-label', t('ui.giftRemove'));
    del.addEventListener('click', removeGift);
    slots.appendChild(del);
  }
  // draw after layout, so the canvases know their size
  slots.querySelectorAll('.gift-slot canvas').forEach((c, i) => {
    const r = { width: c.clientWidth, height: c.clientHeight };
    if (!r.width) return;
    const ctx = fitCanvas(c, r.width, r.height);
    drawGift(ctx, app.gifts[i], boxLayout(r.width, r.height, app.gifts[i], 0.78, 0.5));
  });
}

function renderStageFoot() {
  const g = current();
  $('giftStageHint').textContent = !g ? t('gift.stageEmpty')
    : view === 'inside' ? (g.name || giftById(g.item).name)
    : !sub && !peeked ? t('gift.peekHint') : '';
}

function renderPicker() {
  const cats = $('giftCats');
  if (!cats.childElementCount) {
    [{ id: 'all', name: t('gift.catAll') }, ...GIFT_CATEGORIES].forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gift-cat';
      b.dataset.cat = c.id;
      b.setAttribute('role', 'tab');
      b.textContent = c.name;
      b.addEventListener('click', () => { cat = c.id; renderPicker(); });
      cats.appendChild(b);
    });
  }
  cats.querySelectorAll('.gift-cat').forEach(b => {
    b.classList.toggle('is-active', b.dataset.cat === cat);
    b.setAttribute('aria-selected', String(b.dataset.cat === cat));
  });
  const grid = $('giftGrid');
  const own = GIFTS.filter(g => g.cat === 'heart');         // the personal ones come first
  const list = cat === 'all' ? [...own, ...GIFTS.filter(g => g.cat !== 'heart')] : GIFTS.filter(g => g.cat === cat);
  if (grid.dataset.cat !== cat) {
    grid.dataset.cat = cat;
    grid.textContent = '';
    list.forEach(item => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gift-item';
      b.dataset.id = item.id;
      b.title = item.name;
      b.setAttribute('role', 'option');
      b.setAttribute('aria-label', item.name);
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = '';
      img.src = giftThumb(item.id);
      b.appendChild(img);
      b.addEventListener('click', () => {
        if (!current()) addGift({ stay: true });
        const g = current();
        // the note follows the gift as long as it is still the previous gift's own (or empty)
        if (!g.note.trim() || g.note === defaultNote(g.item) || PRESET_NOTES.includes(g.note)) g.note = defaultNote(item.id);
        g.item = item.id;
        sfx.note(GIFTS.indexOf(item) % 5);
        changed();
        // a coupon or a photo is only a present once it is filled in: go on to that
        if (isOwnMade(item.id)) setTimeout(() => { if (current() === g && g.item === item.id && sub === 'item') setTool('note'); }, 520);
      });
      grid.appendChild(b);
    });
  }
  const g = current();
  grid.querySelectorAll('.gift-item').forEach(b => {
    const on_ = g && b.dataset.id === g.item;
    b.classList.toggle('is-active', on_);
    b.setAttribute('aria-selected', String(!!on_));
  });
}

function renderPaper() {
  const g = current();
  if (!paperSwatches.childElementCount) {
    PAPERS.forEach(p => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'paper-swatch';
      b.dataset.id = p.id;
      b.setAttribute('role', 'option');
      b.setAttribute('aria-label', t('gift.paperAria', { name: p.name }));
      b.innerHTML = `<canvas></canvas><span>${p.name}</span>`;
      b.addEventListener('click', () => {
        const gg = current();
        if (!gg) return;
        if (gg.paper.p === p.id) return;
        gg.paper = { p: p.id, c: Math.min(gg.paper.c, p.palettes.length - 1) };
        wrapAnew(changed);
      });
      paperSwatches.appendChild(b);
    });
  }
  paperSwatches.querySelectorAll('.paper-swatch').forEach(b => {
    const p = paperById(b.dataset.id);
    b.style.order = p.skin && p.skin === app.card.skin ? -1 : 0;      // the paper that goes with the card comes first
    const active = b.dataset.id === g.paper.p;
    b.classList.toggle('is-active', active);
    b.setAttribute('aria-selected', String(active));
    const c = b.querySelector('canvas');
    const r = c.getBoundingClientRect();
    if (!r.width) return;
    const ctx = fitCanvas(c, r.width, r.height);
    // the active swatch shows the gift's own colours
    const paper = active ? g.paper : { p: p.id, c: 0 };
    ctx.fillStyle = paperColors(paper)[0];
    ctx.fillRect(0, 0, r.width, r.height);
    ctx.fillStyle = paperPattern(ctx, paper, r.height * p.scale * 2.4);
    ctx.fillRect(0, 0, r.width, r.height);
  });
  // colours of the chosen pattern
  const def = paperById(g.paper.p);
  paperColorsRow.textContent = '';
  def.palettes.forEach((pal, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `color-chip${g.paper.c === i ? ' is-active' : ''}`;
    b.style.background = `linear-gradient(135deg, ${pal[0]} 0 50%, ${pal[1]} 50% 100%)`;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', t('gift.paletteAria', { n: i + 1 }));
    b.setAttribute('aria-selected', String(g.paper.c === i));
    b.addEventListener('click', () => { if (g.paper.c === i) return; g.paper.c = i; wrapAnew(changed); });
    paperColorsRow.appendChild(b);
  });
}

function renderRibbon() {
  const g = current();
  if (!ribbonStyles.childElementCount) {
    RIBBON_STYLES.forEach(st => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.style = st.id;
      b.setAttribute('role', 'radio');
      b.textContent = st.name;
      b.addEventListener('click', () => { const gg = current(); if (gg) { gg.ribbon.style = st.id; changed(); } });
      ribbonStyles.appendChild(b);
    });
  }
  ribbonStyles.querySelectorAll('button').forEach(b => {
    const on_ = b.dataset.style === g.ribbon.style;
    b.classList.toggle('is-active', on_);
    b.setAttribute('aria-checked', String(on_));
  });
  ribbonSwatches.textContent = '';
  ribbonSwatches.classList.toggle('is-off', g.ribbon.style === 'none');
  RIBBONS.forEach(r => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `ribbon-swatch${g.ribbon.c === r.id ? ' is-active' : ''}`;
    b.title = r.name;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-label', r.name);
    b.setAttribute('aria-selected', String(g.ribbon.c === r.id));
    const c = document.createElement('canvas');
    b.appendChild(c);
    b.addEventListener('click', () => { g.ribbon.c = r.id; changed(); });
    ribbonSwatches.appendChild(b);
  });
  ribbonSwatches.querySelectorAll('.ribbon-swatch canvas').forEach((c, i) => {
    const r = c.getBoundingClientRect();
    if (!r.width) return;
    const ctx = fitCanvas(c, r.width, r.height);
    ctx.fillStyle = '#fbf6ee';
    ctx.fillRect(0, 0, r.width, r.height);
    drawRibbonSwatch(ctx, r.width, r.height, RIBBONS[i].id);
  });
}

function renderStickers() {
  const g = current();
  if (!stickerGrid.childElementCount) {
    STICKERS.forEach(st => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sticker-btn';
      b.title = st.name;
      b.setAttribute('aria-label', t('gift.stickerAria', { name: st.name }));
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.alt = '';
      img.src = stickerSrc(st.id);
      b.appendChild(img);
      b.addEventListener('click', () => addSticker(st.id));
      stickerGrid.appendChild(b);
    });
  }
  const n = g.stickers.length;
  $('stickersClear').hidden = !n;
  stickerGrid.classList.toggle('is-full', n >= MAX_STICKERS);
}

// ---------------- actions ----------------
function addGift({ stay = false } = {}) {
  if (app.gifts.length >= MAX_GIFTS) return;
  ensureAudio();
  app.gifts.push(newGift());
  sel = app.gifts.length - 1;
  noiseBurst({ dur: 0.12, f0: 2600, f1: 900, q: 0.8, vol: 0.08 });
  buzz(8);
  changed();
  if (!stay) setTool('item');            // the first thing to choose is what goes in it
}

const SPOTS = [[0.22, 0.2], [0.78, 0.2], [0.24, 0.8], [0.76, 0.82], [0.5, 0.86], [0.18, 0.52], [0.82, 0.55], [0.5, 0.12]];
function addSticker(id) {
  const g = current();
  if (!g) return;
  if (g.stickers.length >= MAX_STICKERS) { toast(t('gift.stickerMax', { n: MAX_STICKERS })); return; }
  ensureAudio();
  loadImage(stickerSrc(id));
  const free = SPOTS.find(([x, y]) => !g.stickers.some(s => Math.hypot(s.x - x, s.y - y) < 0.2)) || SPOTS[g.stickers.length % SPOTS.length];
  g.stickers.push({ id, x: free[0], y: free[1], r: [11, 0, 1, 0][g.stickers.length % 4] });
  noiseBurst({ dur: 0.07, f0: 1800, f1: 3200, q: 1.2, vol: 0.07 });
  buzz(6);
  changed();
}

// ---------------- the instant photo ----------------
const photoFile = $('giftPhotoFile');
const photoPick = $('giftPhotoPick');
const holder = () => app.gifts.findIndex(g => isPolaroid(g) && g.photo);
let photoBusy = false;
function renderPhoto() {
  const g = current();
  $('giftPhoto').hidden = !isPolaroid(g);
  if (!isPolaroid(g)) return;
  const at = holder(), taken = at >= 0 && app.gifts[at] !== g;      // one photo is all a link can carry
  photoPick.disabled = taken || photoBusy;
  photoPick.classList.toggle('is-set', !!g.photo);
  $('giftPhotoLabel').textContent = t(photoBusy ? 'photo.busy' : g.photo ? 'photo.change' : 'photo.pick');
  $('giftPhotoHelp').textContent = taken ? t('photo.taken', { n: at + 1 }) : t('photo.help');
  $('giftPhotoRemove').hidden = !g.photo || photoBusy;
}
photoPick.addEventListener('click', () => photoFile.click());
photoFile.addEventListener('change', async () => {
  const file = photoFile.files[0], g = current();
  photoFile.value = '';
  if (!file || !g || !isPolaroid(g)) return;
  photoBusy = true; renderPhoto();
  let photo = '';
  try { photo = await photoFromFile(file); } catch (_) { toast(t('photo.failed'), { ms: 3600 }); }
  photoBusy = false;
  const i = app.gifts.indexOf(g), at = holder();
  if (photo && i >= 0 && (at < 0 || at === i)) {
    g.photo = photo; delete g.photoAway;
    sfx.note(4); buzz(8);
    changed();
  } else renderAll();
});
$('giftPhotoRemove').addEventListener('click', () => {
  const g = current();
  if (!g || !g.photo) return;
  const offer = undoable(t('photo.removed'));
  delete g.photo;
  changed();
  offer();
});

// Removing things offers 撤销 for a few seconds instead of asking first.
function undoable(message) {
  const before = JSON.parse(JSON.stringify(app.gifts)), selBefore = sel;
  return () => toast(message, { action: { label: t('undo.undo'), onClick: () => { app.gifts = before; sel = selBefore; changed(); } } });
}

$('stickersClear').addEventListener('click', () => {
  const g = current();
  if (!g || !g.stickers.length) return;
  const offer = undoable(t('undo.stickers'));
  g.stickers = [];
  offer();
  noiseBurst({ dur: 0.25, f0: 3000, f1: 900, q: 0.7, vol: 0.1 });
  changed();
});

function removeGift() {
  if (!current()) return;
  const offer = undoable(t('undo.gift'));
  app.gifts.splice(sel, 1);
  sel = Math.max(0, Math.min(sel, app.gifts.length - 1));
  changed();
  offer();
  // (on wide windows the drawer stays where it is: closing it would reopen 物品, which adds a gift again)
  if (!app.gifts.length && !desktopLayout.matches) setTool(null);
}

$('giftApplyAll').addEventListener('click', () => {
  const g = current();
  if (!g || app.gifts.length < 2) { toast(t('gift.onlyOne')); return; }
  app.gifts.forEach(other => {
    if (other === g) return;
    other.paper = { ...g.paper };
    other.ribbon = { ...g.ribbon };
  });
  toast(t('gift.appliedAll', { n: app.gifts.length }));
  changed();
});

nameInput.addEventListener('input', () => { const g = current(); if (g) { g.name = nameInput.value; giftsChanged(); renderSlots(); drawPreview(); } });
noteInput.addEventListener('input', () => {
  const g = current();
  if (!g) return;
  g.note = noteInput.value;
  giftsChanged();
  if (isCoupon(g)) drawPreview();
});

// ---------------- preview + sticker dragging ----------------
function stageBox() {
  const r = preview.getBoundingClientRect();
  const g = current();
  if (!g) return { r, box: null };
  const seen = r.width / 1.4;                       // css: the canvas is 140% of the stage
  const box = boxLayout(seen, r.height, g, 0.84, 0.49);
  box.x += (r.width - seen) / 2;
  return { r, box };
}

setGiftSource(() => {
  if (tab !== 'gifts' || !current()) return null;
  renderAll();
  return { index: sel, canvas: preview, box: stageBox().box };
});

// New paper goes round the box from the left: the old look stays in front and is taken back behind an
// edge that runs across.
let wrapping = null;
function wrapAnew(change) {
  const { r, box } = stageBox();
  if (prefersReducedMotion() || view !== 'wrapped' || openT > 0 || !box || !r.width) { change(); return; }
  if (wrapping) wrapping();
  const was = document.createElement('div');
  was.className = 'gift-rewrap';
  was.setAttribute('aria-hidden', 'true');
  const c = document.createElement('canvas');
  c.width = preview.width; c.height = preview.height;
  c.getContext('2d').drawImage(preview, 0, 0);
  const edge = document.createElement('i');
  was.append(c, edge);
  was.style.cssText = `left:${preview.offsetLeft}px;top:${preview.offsetTop}px;width:${preview.offsetWidth}px;height:${preview.offsetHeight}px`;
  change();
  preview.parentNode.appendChild(was);
  const k = preview.offsetWidth / r.width, x0 = box.x * k, w = box.w * k, W = preview.offsetWidth;
  edge.style.cssText = `top:${box.y * k}px;height:${box.h * k}px;left:${x0}px`;
  const opts = { duration: 460, easing: 'cubic-bezier(.55,.05,.2,1)', fill: 'forwards' };
  const at = x => ({ clipPath: `inset(0 0 0 ${(x / W * 100).toFixed(2)}%)` });
  edge.animate([{ transform: 'translateX(-14px)', opacity: 1 }, { opacity: 1, offset: 0.86 }, { transform: `translateX(${(w - 14).toFixed(1)}px)`, opacity: 0 }], opts);
  c.animate([at(x0), at(x0 + w)], opts).finished.then(() => { was.remove(); }, () => { was.remove(); });
  wrapping = () => { was.remove(); wrapping = null; };
  noiseBurst({ dur: 0.36, f0: 1500, f1: 2600, q: 0.7, vol: 0.06 });
}

function drawPreview() {
  if (tab !== 'gifts') return;
  const { r, box } = stageBox();
  if (!r.width || !r.height) return;
  const ctx = fitCanvas(preview, r.width, r.height);
  const g = current();
  if (!g) { drawEmpty(ctx, r.width, r.height); return; }
  const t = openT, e = t * t * (3 - 2 * t);
  if (t > 0) drawInside(ctx, g, box, e);
  if (t < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - e;
    // the wrapping lifts off upward and away
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    ctx.translate(cx, cy - e * box.h * 0.42);
    ctx.scale(1 + e * 0.08, 1 + e * 0.08);
    ctx.translate(-cx, -cy);
    drawGift(ctx, g, box, { tag: tagText(), skipSticker: drag ? drag.i : -1 });
    ctx.restore();
  }
  if (t > 0) return;
  if (drag) {
    ctx.save();
    if (drag.outside) ctx.globalAlpha = 0.45;
    drawSticker(ctx, g.stickers[drag.i], box, 1);
    ctx.restore();
  }
}

// The present itself, standing where the box would be.
function drawInside(ctx, g, box, e) {
  const img = giftPicture(g);
  const pop = e < 1 ? 0.82 + 0.18 * e + Math.sin(e * Math.PI) * 0.06 : 1;
  const s = Math.min(box.w, box.h) * (isCoupon(g) || isPolaroid(g) ? 1.24 : 1.08) * pop;
  ctx.save();
  ctx.globalAlpha = Math.min(1, e * 1.6);
  const gx = box.x + box.w / 2, gy = box.y + box.h;
  floorShadow(ctx, gx, gy, box.w * 0.62, box.w * 0.1, 0.18);
  floorShadow(ctx, gx, gy, box.w * 0.4, box.w * 0.04, 0.24);
  if (img) {
    const k = s / Math.max(img.width, img.height);
    const w = img.width * k, h = img.height * k;
    ctx.drawImage(img, box.x + (box.w - w) / 2, box.y + box.h - h, w, h);
  }
  ctx.restore();
}

function drawEmpty(ctx, w, h) {
  const bw = Math.min(w * 0.5, h * 0.46), bh = bw * 1.05;
  const x = (w - bw) / 2, y = (h - bh) / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(168,121,53,.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 14); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#b08a4f';
  ctx.font = `300 ${bw * 0.3}px Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+', w / 2, h / 2 - bw * 0.05);
  ctx.restore();
}

function localPoint(e) {
  const r = preview.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

// Swipe through the gifts; a tap (with nothing open) lifts the wrapping.
let swipe = null, shift = 0, run = null, old = null;
const slideTo = x => {
  shift = x;
  preview.style.translate = Math.abs(x) < 0.1 ? '' : `${x.toFixed(1)}px 0`;
  if (old) old.el.style.translate = `${(x + old.off).toFixed(1)}px 0`;
};
const dropOld = () => { if (old) old.el.remove(); old = null; };
const gap = () => preview.offsetWidth * 0.8;
// a still picture of this gift, to slide out while the next one slides in
function leaveBehind(off) {
  dropOld();
  const el = document.createElement('canvas');
  el.width = preview.width; el.height = preview.height;
  el.getContext('2d').drawImage(preview, 0, 0);
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:absolute;pointer-events:none;left:${preview.offsetLeft}px;top:${preview.offsetTop}px;width:${preview.offsetWidth}px;height:${preview.offsetHeight}px`;
  preview.parentNode.appendChild(el);
  old = { el, off };
}
// Two fingers: make a sticker bigger or smaller. The sticker is the one the first finger holds, else the
// one under the second finger, else the one nearest the middle between them.
const fingers = new Map();
let pinch = null;
const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
function startPinch(g) {
  if (view !== 'wrapped' || !g.stickers.length) return false;
  const { box } = stageBox();
  let i = drag ? drag.i : -1;
  const [a, b] = [...fingers.values()];
  if (i < 0) i = hitSticker(g, box, b.x, b.y);
  if (i < 0) i = hitSticker(g, box, a.x, a.y);
  if (i < 0) {
    const mx = ((a.x + b.x) / 2 - box.x) / box.w, my = ((a.y + b.y) / 2 - box.y) / box.h;
    const near = g.stickers.map((s, k) => [Math.hypot(s.x - mx, s.y - my), k]).sort((p, q) => p[0] - q[0])[0];
    if (near[0] > 0.45) return false;
    i = near[1];
  }
  const st = g.stickers.splice(i, 1)[0];
  g.stickers.push(st);
  st.x = Math.max(0.03, Math.min(0.97, st.x));
  st.y = Math.max(0.03, Math.min(0.97, st.y));
  if (swipe) { swipe = null; slideTo(0); }
  drag = null;
  pinch = { st, d0: Math.max(10, spread()), z0: st.z || 1 };
  preview.classList.remove('is-grabbing');
  buzz(4);
  drawPreview();
  return true;
}
function movePinch(e) {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, localPoint(e));
  if (!pinch || pinch.done || fingers.size < 2) return;
  pinch.st.z = Math.max(STICKER_MIN, Math.min(STICKER_MAX, pinch.z0 * spread() / pinch.d0));
  drawPreview();
}
function endPinch(e) {
  if (!fingers.delete(e.pointerId) || !pinch) return;
  if (!pinch.done) {                        // the first finger to lift ends it
    pinch.done = true;
    pinch.st.z = Math.round((pinch.st.z || 1) * 10) / 10;
    if (pinch.st.z === 1) delete pinch.st.z;
    changed();
  }
  if (!fingers.size) pinch = null;
}

preview.addEventListener('pointerdown', e => {
  const g = current();
  if (!g) { addGift(); return; }
  if (e.isPrimary) { fingers.clear(); pinch = null; }
  if (pinch) { fingers.set(e.pointerId, localPoint(e)); return; }
  fingers.set(e.pointerId, localPoint(e));
  if (fingers.size === 2) {
    try { preview.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault();
    startPinch(g);
    return;
  }
  const { box } = stageBox();
  const p = localPoint(e);
  const hit = view === 'wrapped' ? hitSticker(g, box, p.x, p.y) : -1;
  if (hit < 0) {
    const caught = !!run;
    if (run) { run.stop(); run = null; }
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, from: shift, on: caught, k: preview.getBoundingClientRect().width / Math.max(1, preview.offsetWidth) || 1, speed: tracker() };
    swipe.speed.add(e.clientX, e.timeStamp);
    try { preview.setPointerCapture(e.pointerId); } catch (_) {}
    return;
  }
  e.preventDefault();
  ensureAudio();
  // the picked sticker goes on top
  const st = g.stickers.splice(hit, 1)[0];
  g.stickers.push(st);
  const cx = box.x + st.x * box.w, cy = box.y + st.y * box.h;
  drag = { i: g.stickers.length - 1, id: e.pointerId, ox: p.x - cx, oy: p.y - cy, sx: p.x, sy: p.y, t0: performance.now(), moved: false, outside: false };
  try { preview.setPointerCapture(e.pointerId); } catch (_) {}
  preview.classList.add('is-grabbing');
  noiseBurst({ dur: 0.05, f0: 2200, f1: 3000, q: 1, vol: 0.05 });
  drawPreview();
});

preview.addEventListener('pointermove', e => {
  const g = current();
  if (!g) return;
  movePinch(e);
  if (pinch) return;
  if (swipe) {
    if (e.pointerId !== swipe.id) return;
    swipe.speed.add(e.clientX, e.timeStamp);
    if (!swipe.on) {
      const dx = e.clientX - swipe.x;
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - swipe.y)) return;
      swipe.on = true; swipe.x0 = e.clientX;
    }
    const x = swipe.from + (e.clientX - swipe.x0) / swipe.k;
    const edge = x > 0 ? sel === 0 : sel >= app.gifts.length - 1;      // nothing on that side
    slideTo(edge ? rubber(x, preview.offsetWidth * 0.5) : x);
    return;
  }
  const { box } = stageBox();
  const p = localPoint(e);
  if (!drag) {
    if (view === 'wrapped') preview.classList.toggle('is-grab', hitSticker(g, box, p.x, p.y) >= 0);
    return;
  }
  if (e.pointerId !== drag.id) return;
  if (Math.hypot(p.x - drag.sx, p.y - drag.sy) > 5) drag.moved = true;
  if (!drag.moved) return;
  const st = g.stickers[drag.i];
  st.x = (p.x - drag.ox - box.x) / box.w;
  st.y = (p.y - drag.oy - box.y) / box.h;
  const wasOutside = drag.outside;
  drag.outside = st.x < -0.04 || st.x > 1.04 || st.y < -0.04 || st.y > 1.04;
  if (drag.outside !== wasOutside) buzz(4);
  drawPreview();
});

function endSwipe(e) {
  if (!swipe || e.pointerId !== swipe.id) return;
  const { x, y, on: dragged, from, k, speed } = swipe;
  const cancelled = e.type === 'pointercancel';
  swipe = null;
  if (dragged) {
    const v = cancelled ? 0 : speed.velocity(e.timeStamp) / k;
    const dir = cancelled ? 0 : turnTo(shift, from, v, gap());
    if (dir && app.gifts[sel + dir]) {
      const at = shift;
      leaveBehind(-dir * gap());
      select(sel + dir, false);
      slideTo(at + dir * gap());
    }
    run = spring({ from: shift, v, response: 0.38, step: slideTo, done: () => { run = null; dropOld(); } });
    return;
  }
  if (!cancelled && Math.hypot(e.clientX - x, e.clientY - y) < 9 && !sub) { peeked = true; setView(view === 'inside' ? 'wrapped' : 'inside'); renderStageFoot(); }
}
preview.addEventListener('pointerup', endSwipe);
preview.addEventListener('pointercancel', endSwipe);

function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const g = current();
  const st = g.stickers[drag.i];
  if (!drag.moved && performance.now() - drag.t0 < 450) {
    st.r = (st.r + 1) % 12;                                   // tap: turn it a little
    noiseBurst({ dur: 0.06, f0: 2600, f1: 2000, q: 1.4, vol: 0.06 });
  } else if (drag.outside) {
    g.stickers.splice(drag.i, 1);                              // dragged off: peel it off
    noiseBurst({ dur: 0.22, f0: 3200, f1: 800, q: 0.7, vol: 0.1 });
    buzz(10);
  } else {
    st.x = Math.max(0.03, Math.min(0.97, st.x));
    st.y = Math.max(0.03, Math.min(0.97, st.y));
  }
  drag = null;
  preview.classList.remove('is-grabbing');
  changed();
}
preview.addEventListener('pointerup', endDrag);
preview.addEventListener('pointercancel', endDrag);

preview.addEventListener('pointerup', endPinch);
preview.addEventListener('pointercancel', endPinch);

// ---------------- keep in sync ----------------
onImageLoad(() => { if (tab === 'gifts') queueRedraw(); });
if ('ResizeObserver' in window) new ResizeObserver(() => { if (tab === 'gifts') queueRedraw(); }).observe(preview);
$('toName').addEventListener('input', () => { if (tab === 'gifts') drawPreview(); });
on('gifts:changed', () => {
  sel = Math.max(0, Math.min(sel, app.gifts.length - 1));
});
// a shared card arrives with its gifts
on('gifts:loaded', () => { sel = 0; queueRedraw(); });

window.__gift = { get view() { return view; }, get sub() { return sub; } };
