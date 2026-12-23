// About this site: a short, quiet note from YUELL on cream paper over the snowy night: who made it,
// Instagram, GitHub, and one script "Merry Christmas" as the only flourish.
// Sized to fit one phone screen. Opened by the letter that turns up here and there (home/letter.js).

import { t } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { emit } from '../core/state.js';

const INSTAGRAM = 'https://www.instagram.com/yuell_realms/';
const GITHUB = 'https://github.com/YUELL00/christmas';

const root = document.createElement('div');
root.className = 'about';
root.id = 'aboutSheet';
root.hidden = true;
root.setAttribute('role', 'dialog');
root.setAttribute('aria-modal', 'true');
root.setAttribute('aria-labelledby', 'aboutTitle');
root.innerHTML = `
  <button type="button" class="ui-icon-btn about-close" id="aboutClose" aria-label="${t('common.close')}">${icon('close')}</button>
  <div class="about-scroll">
    <article class="about-letter">
      <svg class="about-star" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-11C1.2-1.2 1.2-1.2 11 0 1.2 1.2 1.2 1.2 0 11-1.2 1.2-1.2 1.2-11 0-1.2-1.2-1.2-1.2 0-11Z"/></svg>
      <p class="about-hi" id="aboutTitle">${t('about.hi')}</p>
      <p class="about-text">${t('about.p1')}</p>
      <p class="about-text">${t('about.p2')}</p>
      <div class="about-links">
        <a class="about-link" href="${INSTAGRAM}" target="_blank" rel="noopener"><i>${icon('insta', { size: 19 })}</i><span><b>${t('about.insta')}</b><small>${t('about.instaSub')} · @yuell_realms</small></span>${icon('external', { size: 16 })}</a>
        <a class="about-link" href="${GITHUB}" target="_blank" rel="noopener"><i>${icon('code', { size: 19 })}</i><span><b>${t('about.github')}</b><small>${t('about.githubSub')}</small></span>${icon('external', { size: 16 })}</a>
      </div>
      <p class="about-script" aria-hidden="true">Merry Christmas</p>
      <p class="about-wish">${t('about.wish')}</p>
      <p class="about-credit">${t('about.credit')}</p>
    </article>
  </div>`;
document.body.appendChild(root);

let onClosed = null;
export function openAbout(after) {
  onClosed = after || null;
  root.hidden = false;
  root.classList.remove('is-leaving');
  root.querySelector('.about-scroll').scrollTop = 0;
  emit('about:open');
}
function close(then) {
  if (root.hidden || root.classList.contains('is-leaving')) return;
  root.classList.add('is-leaving');
  setTimeout(() => {
    root.hidden = true;
    root.classList.remove('is-leaving');
    const f = onClosed; onClosed = null;
    if (then) then(); else if (f) f();
  }, 320);
}
root.querySelector('#aboutClose').addEventListener('click', () => close());
root.querySelector('.about-scroll').addEventListener('click', e => { if (e.target.classList.contains('about-scroll')) close(); });
window.addEventListener('keydown', e => { if (e.key === 'Escape' && !root.hidden) close(); });
