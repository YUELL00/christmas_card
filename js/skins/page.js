// The page of a look: its picture behind the tree, its star on top, falling snow in winter.
// The words are skins/words.js, the letter page card/covers.js.

import { app, on } from '../core/state.js';
import { poster } from '../core/dom.js';
import { skinById, skinSrc } from './skins.js';
import { ownStack } from './words.js';
import { startSnow, stopSnow } from './snow.js';

const page = document.createElement('img');
page.className = 'skin-page';
page.alt = '';
page.decoding = 'async';
page.hidden = true;
poster.prepend(page);
const snow = document.createElement('canvas');
snow.className = 'skin-snow';
snow.hidden = true;
page.after(snow);

const stars = () => document.querySelectorAll('.poster .top-star');
const plain = stars()[0] ? { html: stars()[0].innerHTML, box: stars()[0].getAttribute('viewBox') } : null;
let now = '';

// before the first layout, and whenever the card's look changes
export function applySkin() {
  const skin = skinById(app.card.skin), id = skin ? skin.id : '';
  if (!skin && app.doc.typo.fontStyle === 'own') app.doc.typo.fontStyle = 'modern';
  if (id === now) return;
  now = id;
  poster.classList.toggle('has-skin', !!skin);
  poster.classList.toggle('is-dark-page', !!(skin && skin.dark));
  poster.dataset.skin = id;
  page.hidden = !skin;
  if (skin) page.src = skinSrc(id, 'tree'); else page.removeAttribute('src');
  const s = poster.style, set = (k, v) => (v == null ? s.removeProperty(k) : s.setProperty(k, v));
  set('--skin-page', skin && skin.page);
  set('--tree-cy', skin && `${skin.tree.cy * 100}%`);
  set('--skin-star', skin && skin.tree.star);
  const root = document.documentElement.style;
  if (skin) { root.setProperty('--skin-font', ownStack(skin)); root.setProperty('--skin-weight', skin.words.han[1]); }
  stars().forEach(el => {
    el.setAttribute('viewBox', skin ? '0 0 100 100' : plain.box);
    el.innerHTML = skin ? `<image href="${skinSrc(id, 'top')}" width="100" height="100"/>` : plain.html;
  });
  snow.hidden = !(skin && skin.snow);
  if (skin && skin.snow) startSnow(snow, poster); else stopSnow(snow);
}
on('card:changed', applySkin);
