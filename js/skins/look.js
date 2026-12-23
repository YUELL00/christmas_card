// Putting a look on a card. Only how it looks changes: the words, who it is for, which presents are in it
// and the letter stay as they are.
//
// withPage(doc, id)    the tree page, its lettering and the letter page ('' = the first design)
// withLook(doc, id)    all of it: also the cover and the wrapping of every present

import { TYPO_DEFAULTS } from '../data/defaults.js';
import { skinById } from './skins.js';

export function withPage(doc, id) {
  const s = skinById(id), t = doc.typo;
  return {
    ...doc,
    typo: { ...TYPO_DEFAULTS, cjkRegion: t.cjkRegion, fontStyle: s ? 'own' : 'modern', rowGap: s ? s.tree.gap : TYPO_DEFAULTS.rowGap, taper: s && s.pixel ? 0 : TYPO_DEFAULTS.taper },
    color: { ...doc.color, palette: s ? `s-${s.id}` : 'classic', custom: null, zh: s ? !s.each : true, en: s ? !s.each : true },
    card: { ...doc.card, skin: s ? s.id : '' }
  };
}

export function wrapped(gifts, id) {
  const s = skinById(id);
  return gifts.map((g, i) => ({ ...g, paper: { p: `s-${id}`, c: s.gifts[i % 3][0] }, ribbon: { style: 'cross', c: s.gifts[i % 3][1] } }));
}

export function withLook(doc, id) {
  const d = withPage(doc, id);
  return { ...d, gifts: wrapped(d.gifts, id), card: { ...d.card, cover: `s-${id}` } };
}
