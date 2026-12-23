// The wish list: pick gifts, add a note or write wishes of your own, and get a picture to post
// (share/wish-image.js). It is only ever a picture: nothing of it goes into a card, a link or the
// collection. The half-made list is remembered in this browser, so it can be changed and made again.

import { sheetAway } from '../ui/transition.js';
import { pullToClose } from '../input/motion.js';
import { t } from '../i18n/index.js';
import { store } from '../core/store.js';
import { GIFTS, GIFT_CATEGORIES, giftById, giftThumb, isOwnMade } from '../data/gifts.js';
import { drawWishes, wishBox } from '../share/wish-image.js';
import { openImageSheet } from '../ui/image-sheet.js';
import { toast } from '../ui/toast.js';
import { icon } from '../ui/icons.js';
import { sfx, ensureAudio, buzz } from '../fx/audio.js';

export const MAX_WISHES = 6;
const NAME_MAX = 12, TEXT_MAX = 24;
const cut = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
// the gifts that carry the giver's own words or photo can't be wished for by picture
const PICKS = GIFTS.filter(g => !isOwnMade(g.id));     // a coupon or a photo can't be wished for

// a wish: { item, note } for a gift, { text, note } for one written by hand
const saved = store.get('wishes') || {};
const list = {
  name: cut(saved.name, NAME_MAX),
  wishes: (Array.isArray(saved.wishes) ? saved.wishes : [])
    .filter(w => w && (typeof w.text === 'string' || PICKS.some(g => g.id === w.item)))
    .slice(0, MAX_WISHES)
    .map(w => (typeof w.text === 'string' ? { text: cut(w.text, TEXT_MAX), note: cut(w.note, TEXT_MAX) } : { item: w.item, note: cut(w.note, TEXT_MAX) }))
};
const save = () => store.set('wishes', list);
const ready = () => list.wishes.filter(w => w.item || w.text.trim());

// ---------------- the sheet ----------------
const sheet = document.createElement('div');
sheet.className = 'cards-sheet';
sheet.id = 'wishSheet';
sheet.hidden = true;
sheet.setAttribute('role', 'dialog');
sheet.setAttribute('aria-modal', 'true');
sheet.setAttribute('aria-labelledby', 'wishTitle');
sheet.innerHTML = `<div class="cards-panel wish-panel">
  <header class="cards-head"><h3 id="wishTitle">${t('wish.title')}</h3><button type="button" class="ui-icon-btn" id="wishClose" aria-label="${t('common.close')}">${icon('close')}</button></header>
  <div class="wish-body">
    <input class="wish-name" id="wishName" type="text" maxlength="${NAME_MAX}" autocomplete="off" placeholder="${t('wish.name')}" aria-label="${t('wish.name')}" />
    <ul class="wish-list" id="wishList"></ul>
    <button type="button" class="wish-own" id="wishOwn">${icon('edit', { size: 18 })}<span>${t('wish.own')}</span></button>
    <div class="gift-cats" id="wishCats" role="tablist" aria-label="${t('wish.cats')}"></div>
    <div class="gift-grid wish-grid" id="wishGrid" role="group" aria-label="${t('wish.pick')}"></div>
  </div>
  <div class="shelf-foot"><button type="button" class="ui-btn on-dark is-primary" id="wishMake">${icon('sparkle', { size: 18 })}<span>${t('wish.make')}</span></button></div>
</div>`;
document.body.appendChild(sheet);
const $$ = id => sheet.querySelector(`#${id}`);
const rows = $$('wishList'), grid = $$('wishGrid'), cats = $$('wishCats');
let cat = 'all';

function input(value, placeholder, onInput) {
  const el = document.createElement('input');
  el.type = 'text'; el.maxLength = TEXT_MAX; el.autocomplete = 'off';
  el.value = value; el.placeholder = placeholder;
  el.setAttribute('aria-label', placeholder);
  el.addEventListener('input', () => { onInput(el.value); save(); sync(); });
  return el;
}

function renderRows() {
  rows.textContent = '';
  list.wishes.forEach((w, i) => {
    const li = document.createElement('li');
    li.className = 'wish-row';
    const pic = document.createElement('span');
    pic.className = 'wish-pic';
    if (w.item) { const img = document.createElement('img'); img.src = giftThumb(w.item); img.alt = ''; pic.appendChild(img); } else pic.appendChild(wishBox(i, 96));
    const words = document.createElement('div');
    words.className = 'wish-words';
    if (w.item) { const b = document.createElement('b'); b.textContent = giftById(w.item).name; words.appendChild(b); }
    else { const text = input(w.text, t('wish.textPlaceholder'), v => { w.text = v; }); text.className = 'is-text'; words.appendChild(text); }
    words.appendChild(input(w.note, t('wish.notePlaceholder'), v => { w.note = v; }));
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'ui-icon-btn'; del.innerHTML = icon('close', { size: 18 });
    del.setAttribute('aria-label', t('wish.remove'));
    del.addEventListener('click', () => { list.wishes.splice(list.wishes.indexOf(w), 1); changed(); });
    li.append(pic, words, del);
    rows.appendChild(li);
  });
}

function renderPicks() {
  if (!cats.childElementCount) {
    [{ id: 'all', name: t('gift.catAll') }, ...GIFT_CATEGORIES.filter(c => PICKS.some(g => g.cat === c.id))].forEach(c => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'gift-cat'; b.dataset.cat = c.id; b.textContent = c.name;
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => { cat = c.id; renderPicks(); sync(); });
      cats.appendChild(b);
    });
  }
  cats.querySelectorAll('.gift-cat').forEach(b => { b.classList.toggle('is-active', b.dataset.cat === cat); b.setAttribute('aria-selected', String(b.dataset.cat === cat)); });
  if (grid.dataset.cat === cat) return;
  grid.dataset.cat = cat;
  grid.textContent = '';
  PICKS.filter(g => cat === 'all' || g.cat === cat).forEach(g => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'gift-item'; b.dataset.id = g.id; b.title = g.name;
    b.setAttribute('aria-label', g.name);
    const img = document.createElement('img');
    img.loading = 'lazy'; img.alt = ''; img.src = giftThumb(g.id);
    b.appendChild(img);
    b.addEventListener('click', () => {
      const at = list.wishes.findIndex(w => w.item === g.id);
      if (at >= 0) list.wishes.splice(at, 1);
      else if (!add({ item: g.id, note: '' })) return;
      // the list above grows or shrinks: keep the gift under the finger where it is
      const body = sheet.querySelector('.wish-body'), y = b.getBoundingClientRect().top;
      changed();
      body.scrollTop += b.getBoundingClientRect().top - y;
    });
    grid.appendChild(b);
  });
}

function add(wish) {
  if (list.wishes.length >= MAX_WISHES) { toast(t('wish.full', { n: MAX_WISHES })); return false; }
  ensureAudio(); sfx.note(list.wishes.length); buzz(8);
  list.wishes.push(wish);
  return true;
}
// what depends on the list but must not rebuild the inputs being typed in
function sync() {
  grid.querySelectorAll('.gift-item').forEach(b => {
    const isOn = list.wishes.some(w => w.item === b.dataset.id);
    b.classList.toggle('is-active', isOn);
    b.setAttribute('aria-pressed', String(isOn));
  });
  $$('wishMake').disabled = !ready().length;
}
function changed() { save(); renderRows(); sync(); }

$$('wishName').addEventListener('input', e => { list.name = e.target.value; save(); });
$$('wishOwn').addEventListener('click', () => {
  if (!add({ text: '', note: '' })) return;
  changed();
  rows.lastElementChild.querySelector('input').focus();
});
$$('wishMake').addEventListener('click', () => {
  const wishes = ready().map(w => ({ ...w }));
  openImageSheet({ draw: c => drawWishes(c, { name: list.name.trim(), wishes }), file: 'christmas-wishes.png', alt: t('wish.imageAlt'), busy: t('wish.drawing') });
});

let onClose = null;
export function openWishes(done) {
  onClose = done;
  $$('wishName').value = list.name;
  renderRows(); renderPicks(); sync();
  sheet.hidden = false;
}
function close() { sheetAway(sheet, sheet.querySelector('.cards-panel'), () => { sheet.hidden = true; if (onClose) onClose(); }); }
$$('wishClose').addEventListener('click', close);
pullToClose(sheet.querySelector('.cards-head'), sheet.querySelector('.cards-panel'), close, { leave: true });
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { e.preventDefault(); close(); } });
