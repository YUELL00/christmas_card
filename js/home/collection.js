// The gifts this browser's owner has received: every kind of gift unwrapped from someone
// else's card, once each. Collected quietly at the moment the gift is revealed (nothing on
// screen says so); shown in the second tab of the cards sheet (home/home.js), newest first.
// Only the kind is kept: not how many, the wrapping, the name, the note or who sent it.

import { t, catalogName } from '../i18n/index.js';
import { app, on } from '../core/state.js';
import { collectGift, listCollection } from '../core/store.js';
import { GIFTS, giftThumb } from '../data/gifts.js';
import { drawCollection } from '../share/collection-image.js';
import { openImageSheet } from '../ui/image-sheet.js';
import { icon } from '../ui/icons.js';
import { sfx, ensureAudio, buzz } from '../fx/audio.js';

// app.received: the card on screen came from someone else (card/exchange.js setRole)
on('gift:revealed', item => { if (app.received) collectGift(item); });

export function collectedGifts() {
  const byId = new Map(GIFTS.map(g => [g.id, g]));
  return listCollection().map(id => byId.get(id)).filter(Boolean).reverse();
}

// ---------------- the shelves ----------------
export function renderCollection(root) {
  const gifts = collectedGifts();
  root.textContent = '';
  if (!gifts.length) {
    const p = document.createElement('p');
    p.className = 'cards-empty';
    p.textContent = t('collection.empty');
    root.appendChild(p);
    return;
  }
  const grid = document.createElement('div');
  grid.className = 'shelf-grid';
  gifts.forEach(g => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'shelf-item';
    b.dataset.id = g.id;
    b.setAttribute('aria-label', catalogName('gifts', g.id, g.name));
    const img = document.createElement('img');
    img.src = giftThumb(g.id);
    img.alt = '';
    img.loading = 'lazy';
    // the same visual weight whatever the shape: equal area, kept inside the shelf space
    const h = Math.min(1, 0.92 / Math.sqrt(g.a));
    img.style.height = `${Math.min(h, 0.98 / g.a) * 100}%`;
    b.appendChild(img);
    b.addEventListener('click', () => {      // it hops: they are toys, after all
      ensureAudio(); sfx.note(2 + Math.floor(Math.random() * 5)); buzz(8);
      img.classList.remove('is-hop'); void img.offsetWidth; img.classList.add('is-hop');
    });
    grid.appendChild(b);
  });
  for (let i = gifts.length; i % 4; i += 1) {      // the last shelf runs to the end of the row
    const e = document.createElement('span'); e.className = 'shelf-item is-empty'; e.setAttribute('aria-hidden', 'true'); grid.appendChild(e);
  }
  const foot = document.createElement('div');
  foot.className = 'shelf-foot';
  const share = document.createElement('button');
  share.type = 'button';
  share.id = 'collectionShare';
  share.className = 'ui-btn on-dark is-primary';
  share.innerHTML = `${icon('share', { size: 18 })}<span>${t('collection.make')}</span>`;
  share.addEventListener('click', () => openImageSheet({
    draw: c => drawCollection(c, collectedGifts()), file: 'christmas-collection.png', alt: t('collection.imageAlt'), busy: t('collection.drawing')
  }));
  foot.appendChild(share);
  root.append(grid, foot);
}
