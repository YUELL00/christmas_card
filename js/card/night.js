// The night behind the card view (home, a finished card, a card received): falling snow, and on
// the home page greeting cards drifting through it (home/sky.js). Runs only while the view is shown.

import { $ } from '../core/dom.js';
import { t } from '../i18n/index.js';
import { coverById } from './covers.js';
import { DEMOS } from '../data/demos.js';
import { createSky } from '../home/sky.js';
import { envelopeHTML, letterRead } from '../home/letter.js';

const el = document.createElement('div');
el.className = 'home-sky';
$('cardView').prepend(el);
const DESIGNS = DEMOS.map((d, demo) => {
  const { cover } = d.card;
  const c = coverById(cover);
  return { demo, cover, bg: c.bg, ink: c.ink, to: DEMOS[demo].to || '', label: t('home.openThis') };
});
let pick = null;
export const night = createSky(el, {
  designs: DESIGNS,
  letter: { html: envelopeHTML(true), label: t('about.open'), pause: () => (letterRead() ? 45 : 5) },      // seconds until the next one
  onPick: it => { if (pick) pick(it); }
});
export const onPick = fn => { pick = fn; };
