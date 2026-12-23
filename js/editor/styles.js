// 换风格: the fifteen looks of js/skins. A look changes only how the card looks (cover, tree, letter page,
// wrapping): what it says and gives stays word for word the same. What it says is editor/content.js.

import { t, currentLang } from '../i18n/index.js';
import { $ } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { loadDoc, collectState, applyState } from '../share/link.js';
import { toast } from '../ui/toast.js';
import { sfx, noiseBurst, buzz } from '../fx/audio.js';
import { setTouched } from './shell.js';
import { SKINS, skinSrc } from '../skins/skins.js';
import { withLook } from '../skins/look.js';

const grid = $('styleGrid');
let chosen = '';

SKINS.forEach((s, i) => {
  const b = document.createElement('button'), pic = f => `<img src="${skinSrc(s.id, f)}" alt="" loading="lazy">`;
  b.type = 'button';
  b.className = 'style-opt is-look';
  b.dataset.style = s.id;
  b.innerHTML = `<span class="style-pic">${pic('thumb-page')}${pic(`thumb-${currentLang()}`)}</span><span class="style-name">${t(`skin.${s.id}`)}</span>`;
  b.addEventListener('click', () => wear(s, i));
  grid.appendChild(b);
});

function mark() { grid.querySelectorAll('.style-opt').forEach(b => b.classList.toggle('is-on', b.dataset.style === chosen)); }

function wear(s, i) {
  if (chosen === s.id) return;
  const before = { state: collectState(), look: app.lookChosen, touched: [app.treeTouched, app.giftsTouched, app.letterTouched] };
  loadDoc(withLook(app.doc, s.id));
  app.lookChosen = true;
  setTouched(...before.touched);
  noiseBurst({ dur: 0.26, f0: 2200, f1: 800, q: 0.7, vol: 0.06 });
  sfx.note(i % 5); buzz(8);
  $('cardPreviewFlip').animate([{ translate: '0 14px', scale: 0.94, opacity: 0.2 }, { translate: '0 0', scale: 1, opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.3,1.2,.45,1)' });
  grid.dispatchEvent(new Event('change', { bubbles: true }));        // autosave
  // trying one after another needs no words; who has worked on the card is told that all of it is still there
  if (app.treeTouched || app.giftsTouched || app.letterTouched) toast(t('style.look', { name: t(`skin.${s.id}`) }), { action: { label: t('undo.undo'), onClick: () => { applyState(before.state); app.lookChosen = before.look; setTouched(...before.touched); } } });
}

// whichever look the card has now
function detect() {
  const { skin, cover } = app.card;
  chosen = skin && cover === `s-${skin}` ? skin : '';
  mark();
}
on('doc:loaded', detect);
on('card:changed', detect);
on('tool:changed', next => {
  if (next !== 'style') return;
  detect();
  const on_ = grid.querySelector('.is-on');      // a look far along the row is brought into view
  if (on_) grid.scrollLeft = on_.offsetLeft - (grid.clientWidth - on_.offsetWidth) / 2;
});
