// The language switch: a globe at the top left (after 「我的」 on the home page; on a received card it
// balances the music button on the right, the title between them), with a small badge
// showing the current language (EN / 中 / BM / 日). It is not a main feature, so it only shows
// where someone new may not read the page: the home page, and a card opened from a link. Not in the
// editor, the film, unwrapping, or while a panel is open. The list names every language in its own
// script, so anyone can find theirs without reading the rest.

import { LANGS, currentLang, setLang, t } from './index.js';
import { icon } from '../ui/icons.js';
import { app } from '../core/state.js';
import { cv } from '../card/view.js';

const root = document.createElement('div');
root.className = 'lang';
root.hidden = true;
const btn = document.createElement('button');
btn.type = 'button';
btn.className = 'ui-icon-btn lang-btn';
btn.setAttribute('aria-haspopup', 'true');
btn.setAttribute('aria-expanded', 'false');
const cur = () => LANGS.find(l => l.id === currentLang()) || LANGS[0];
btn.innerHTML = `${icon('globe')}<b class="lang-badge">${cur().short}</b>`;
btn.setAttribute('aria-label', `${t('a11y.language')}: ${cur().label}`);
root.appendChild(btn);

const panel = document.createElement('div');
panel.className = 'lang-panel';
panel.hidden = true;
panel.setAttribute('role', 'menu');
panel.innerHTML = LANGS.map(l => `<button type="button" role="menuitemradio" class="lang-item${l.id === currentLang() ? ' is-current' : ''}"
  aria-checked="${l.id === currentLang()}" data-lang="${l.id}" lang="${l.html}"><span>${l.label}</span>${l.id === currentLang() ? icon('check', { size: 18 }) : ''}</button>`).join('');
root.appendChild(panel);

const open = on => { panel.hidden = !on; btn.setAttribute('aria-expanded', String(on)); };
btn.addEventListener('click', e => { e.stopPropagation(); open(panel.hidden); });
panel.addEventListener('click', e => {
  const b = e.target.closest('[data-lang]');
  if (!b) return;
  open(false);
  setLang(b.dataset.lang);
});
document.addEventListener('pointerdown', e => { if (!panel.hidden && !root.contains(e.target)) open(false); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });

// shown only on the home page and on a card opened from a link, when nothing else is on top
const shut = id => { const el = document.getElementById(id); return !el || el.hidden; };
function wanted() {
  const view = document.getElementById('cardView');
  if (!view || view.hidden) return false;
  if (!(view.classList.contains('is-home') || app.sharedView)) return false;
  if (document.body.classList.contains('is-filming') || cv.docked) return false;   // the tree up close has its own ← there
  return ['unwrap', 'rewardSheet', 'gcvDialog', 'cardsSheet', 'xSheet', 'aboutSheet', 'wishSheet'].every(shut)
    && !document.querySelector('.bgm-panel:not([hidden])');
}
function check() {
  const w = wanted();
  if (root.hidden === w) { root.hidden = !w; if (!w) open(false); }
  if (!w) return;
  const mine = document.querySelector('.card-view.is-home .home-mine');
  const r = mine && mine.getBoundingClientRect();
  root.style.left = r && r.width ? `${Math.round(r.right + 4)}px` : '';
}
export function mountLangSwitch() {
  document.body.appendChild(root);
  setInterval(check, 300);
  check();
}
