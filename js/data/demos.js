// The finished cards the home page shows (and Shuffle deals): the ready-made contents (data/presets.js) in
// their looks, in the visitor's order. Each is a card document (core/state.js) with a fixed id, so it never
// collides with a card someone made. "Make mine" copies one under a new id (home/home.js); a new card
// starts from the first.

import { currentLang } from '../i18n/index.js';
import { blankDoc } from '../core/state.js';
import { presetsFor, presetGifts } from './presets.js';
import { withLook } from '../skins/look.js';

// A ready-made content as a whole card, in its look.
export const presetDoc = (p, more = {}) => withLook(blankDoc({
  text: p.text, sides: p.sides.slice(), gifts: presetGifts(p),
  card: { cover: 'pine', skin: '', msg: p.msg, peek: false }, ...more
}), p.look);

export const DEMOS = presetsFor(currentLang()).map((p, i) => presetDoc(p, {
  id: `demo0${i + 1}`,
  from: p.id === 'classic' ? 'Santa' : '',
  color: { seed: 1201 + i * 77, zh: true, en: true, palette: 'classic', custom: null }
}));

// A fresh, independent copy of demo `i` (deep: nothing is shared with DEMOS).
export const demoDoc = i => JSON.parse(JSON.stringify(DEMOS[((i % DEMOS.length) + DEMOS.length) % DEMOS.length]));
