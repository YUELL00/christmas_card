// 选内容: the eight ready-made cards (data/presets.js). One tap changes what the card says and gives: the
// four sides of the tree, the presents with their notes, and the letter. What the person wrote or chose
// themselves stays: only ready-made content is replaced. The look that suits it comes along, until the
// person has chosen a look, a cover or a page of their own.

import { t, currentLang } from '../i18n/index.js';
import { $ } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { PRESETS, presetsFor, presetGifts, presetOf } from '../data/presets.js';
import { giftThumb } from '../data/gifts.js';
import { encodeGifts } from '../gift/model.js';
import { skinSrc } from '../skins/skins.js';
import { withLook, wrapped } from '../skins/look.js';
import { loadDoc, collectState, applyState } from '../share/link.js';
import { toast } from '../ui/toast.js';
import { sfx, noiseBurst, buzz } from '../fx/audio.js';
import { setTouched, useTool } from './shell.js';
import { newCardDoc } from '../home/cards.js';

const norm = s => String(s || '').split('\n').map(l => l.trim()).filter(Boolean).join('\n');
const readyWords = new Set(PRESETS.flatMap(p => [p.text, ...p.sides]).map(norm));
const readyLetters = new Set(PRESETS.map(p => norm(p.msg)));
const bare = list => JSON.stringify(encodeGifts(list.map(g => ({ ...g, paper: { p: 'dots', c: 0 }, ribbon: { style: 'cross', c: 'red' } }))));
const readyGifts = new Set(PRESETS.map(p => bare(presetGifts(p))));
const isReady = (set, key) => !key || set.has(key);
const giftsReady = list => !list.length || (list.every(g => g.paper.p.startsWith('s-')) && readyGifts.has(bare(list)));

const grid = $('contentGrid');
const list = presetsFor(currentLang());

list.forEach((p, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'content-opt';
  b.dataset.preset = p.id;
  b.innerHTML = `<img class="content-cover" src="${skinSrc(p.look, `thumb-${p.lang}`)}" alt="" loading="lazy">
    <span class="content-text"><b lang="${p.lang}">${p.title}</b><span class="content-line" lang="${p.lang}">${p.line}</span>
    <span class="content-gifts">${p.gifts.map(g => `<img src="${giftThumb(g[0])}" alt="" loading="lazy">`).join('')}</span></span>`;
  b.addEventListener('click', () => choose(p, i));
  grid.appendChild(b);
});

function mark() {
  const p = presetOf(app.doc.text);
  clearBtn.hidden = !p;
  grid.querySelectorAll('.content-opt').forEach(b => { const on_ = !!p && b.dataset.preset === p.id; b.classList.toggle('is-on', on_); b.setAttribute('aria-pressed', String(on_)); });
}

const L = { zh: ['现成模板，可以不选', '取消模板', '已取消模板'], en: ['Ready-made, optional', 'Remove template', 'Template removed'], ms: ['Templat sedia ada, tidak wajib', 'Buang templat', 'Templat dibuang'], ja: ['テンプレート（任意）', '選択を解除', '解除しました'] }[currentLang()] || [];
const head = document.createElement('div');
head.className = 'content-head';
head.innerHTML = `<span>${L[0]}</span><button type="button" class="gift-link" data-clear hidden>${L[1]}</button>`;
grid.before(head);
const clearBtn = head.querySelector('button');
let prior = null;                  // the card as it was before the first template
// back to what there was before; what the person wrote or chose themselves stays
function clear() {
  const d = app.doc, before = collectState();
  const base = prior || { ...d, text: '圣诞快乐\n给你', sides: d.sides.map(() => null), gifts: [], card: { ...d.card, msg: '' } };
  const own = x => !isReady(readyWords, norm(x));
  loadDoc({
    ...(prior && !app.lookChosen ? base : d),
    id: d.id, to: d.to, from: d.from,
    ...([d.text, ...d.sides].some(own) ? { text: d.text, sides: d.sides } : { text: base.text, sides: base.sides.slice() }),
    gifts: giftsReady(d.gifts) ? base.gifts : d.gifts,
    card: { ...(prior && !app.lookChosen ? base.card : d.card), to: d.card.to, from: d.card.from, msg: isReady(readyLetters, norm(d.card.msg)) ? base.card.msg : d.card.msg }
  });
  prior = null;
  setTouched();
  useTool('content', false);
  mark();
  grid.dispatchEvent(new Event('change', { bubbles: true }));
  useTool('content', false);
  toast(L[2], { action: { label: t('undo.undo'), onClick: () => { applyState(before); mark(); } } });
}
clearBtn.addEventListener('click', clear);

function choose(p, i) {
  const d = app.doc, now = presetOf(d.text);
  if (now && now.id === p.id) { clear(); return; }
  if (!now) prior = newCardDoc(d, { keepNames: true });
  const touched = [app.treeTouched, app.giftsTouched, app.letterTouched], look = !!app.lookChosen;
  const keep = {
    tree: ![d.text, ...d.sides].every(x => isReady(readyWords, norm(x))),
    gifts: !giftsReady(d.gifts),
    letter: !isReady(readyLetters, norm(d.card.msg))
  };
  const kept = keep.tree || keep.gifts || keep.letter;
  const before = collectState();
  let next = {
    ...d,
    ...(keep.tree ? {} : { text: p.text, sides: p.sides.slice() }),
    gifts: keep.gifts ? d.gifts : presetGifts(p),
    card: { ...d.card, msg: keep.letter ? d.card.msg : p.msg }
  };
  if (!look) next = withLook(next, p.look);
  else if (!keep.gifts) next.gifts = wrapped(next.gifts, app.card.skin || p.look);
  loadDoc(next);
  setTouched(keep.tree, keep.gifts, keep.letter);
  noiseBurst({ dur: 0.26, f0: 2200, f1: 800, q: 0.7, vol: 0.06 });
  sfx.note(i); buzz(8);
  $('cardPreviewFlip').animate([{ translate: '0 14px', scale: 0.94, opacity: 0.2 }, { translate: '0 0', scale: 1, opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.3,1.2,.45,1)' });
  grid.dispatchEvent(new Event('change', { bubbles: true }));        // autosave
  if (kept) toast(t('style.kept'), { action: { label: t('undo.undo'), onClick: () => { applyState(before); setTouched(...touched); } } });
}

on('doc:loaded', mark);
on('layout:fitted', mark);
on('tool:changed', next => {
  if (next !== 'content') return;
  mark();
  const on_ = grid.querySelector('.is-on');
  if (on_) grid.scrollLeft = on_.offsetLeft - (grid.clientWidth - on_.offsetWidth) / 2;
});
