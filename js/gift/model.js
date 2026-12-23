// The gifts under the tree: app.gifts (up to six), their defaults, and the compact form
// they take in the share link.
//
// A gift: { item, name, note, paper: { p, c }, ribbon: { style, c }, stickers: [{ id, x, y, r, z? }] }
//   item     id from data/gifts.js
//   paper.p  pattern id (gift/paper.js), paper.c which of its colours
//   ribbon   style 'cross' | 'band' | 'none'; c an id from gift/ribbon.js
//   stickers x, y: centre in the box, 0..1; r: rotation in 30° steps;
//            z: size, only when not 1
//   photo    only for a 'polaroid': the photo's bytes in base64 (gift/photo.js), at most one per card;
//   photoAway  the card has a photo, but it was left out of this (QR) link
// Runtime only (never in the link): opened.

import { cardWord } from '../card/words.js';
import { toName } from '../editor/settings.js';
import { app, emit } from '../core/state.js';
import { GIFTS, defaultNote } from '../data/gifts.js';
import { PRESET_NOTES } from '../data/presets.js';
import { STICKERS } from '../data/stickers.js';
import { PAPERS } from './paper.js';
import { RIBBONS } from './ribbon.js';

export const MAX_GIFTS = 6;
export const NAME_MAX = 16;
export const NOTE_MAX = 60;
export const MAX_STICKERS = 8;
export const STICKER_MIN = 0.5;
export const STICKER_MAX = 2.6;

// In the link form a sticker's size rides on its rotation: r (0..11) + 12 × size code. 0 is the normal
// size; otherwise (z × 10) − 4, so 1..22. Cards saved before sizes existed read as normal.
const sizeCode = z => { const n = Math.round((z || 1) * 10); return n === 10 ? 0 : n - 4; };
const codeSize = code => (code ? Math.max(STICKER_MIN, Math.min(STICKER_MAX, (code + 4) / 10)) : 1);

// Each new gift gets the next look, so a pile under the tree is varied from the start.
const STARTER_LOOKS = [
  { p: 'dots', c: 0, r: 'gold' },
  { p: 'gingham', c: 1, r: 'red' },
  { p: 'stars', c: 0, r: 'gred' },
  { p: 'stripes', c: 0, r: 'sage' },
  { p: 'snow', c: 1, r: 'cream' },
  { p: 'plaid', c: 0, r: 'gold' }
];
const STARTER_ITEMS = ['milo-dinosaur', 'gingerbread-man', 'snow-globe', 'white-rabbit', 'penguin', 'durian'];

// A new gift is wrapped like the one before it (paper and ribbon; stickers stay with their
// gift), so a pile looks like one set unless changed. The very first gets a starter look.
export function newGift(index = app.gifts.length) {
  const look = STARTER_LOOKS[index % STARTER_LOOKS.length];
  const used = new Set(app.gifts.map(g => g.item));
  const item = STARTER_ITEMS.find(id => !used.has(id)) || STARTER_ITEMS[index % STARTER_ITEMS.length];
  const prev = app.gifts[app.gifts.length - 1];
  return {
    item, name: '', note: defaultNote(item),
    paper: prev ? { ...prev.paper } : { p: look.p, c: look.c },
    ribbon: prev ? { ...prev.ribbon } : { style: 'cross', c: look.r },
    stickers: []
  };
}

export const giftsChanged = () => emit('gifts:changed');

// What the kraft tag on the bow says: the card's "给谁", or "for you".
export function tagText() {
  const to = toName();
  return to ? cardWord('tagTo', { to }) : 'for you';
}
export const hasUnopenedGifts = () => app.gifts.some(g => !g.opened);

// ---- share link form: [item, name, note, p, c, style, ribbonColor, stickers...] ----
// A note that is still the gift's own default is written as one control character: the link stays
// short, and the recipient reads it in their own language.
const DEFAULT_NOTE = '\u0001';
// One of the notes that come with the ready-made contents (data/presets.js): its place in their list.
const PRESET_NOTE = '\u0002';
const noteOut = g => { const k = PRESET_NOTES.indexOf(g.note); return g.note && g.note === defaultNote(g.item) ? DEFAULT_NOTE : k >= 0 ? PRESET_NOTE + String.fromCharCode(48 + k) : g.note; };
const noteIn = (note, item) => (note === DEFAULT_NOTE ? defaultNote(item) : String(note || '')[0] === PRESET_NOTE ? PRESET_NOTES[note.charCodeAt(1) - 48] || '' : String(note || '').slice(0, NOTE_MAX));

const STYLE_CODE = { cross: 'c', band: 'b', none: 'n' };
const CODE_STYLE = { c: 'cross', b: 'band', n: 'none' };

export function encodeGifts(gifts) {
  return gifts.map(g => [
    g.item, g.name, noteOut(g), g.paper.p, g.paper.c,
    STYLE_CODE[g.ribbon.style] || 'c', g.ribbon.c,
    g.stickers.flatMap(s => [s.id, Math.round(s.x * 1000), Math.round(s.y * 1000), s.r + 12 * sizeCode(s.z)]),
    ...(g.item === 'polaroid' && (g.photo || g.photoAway) ? [g.photo || ''] : [])
  ]);
}

export function decodeGifts(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, MAX_GIFTS).map(row => {
    const [item, name, note, p, c, style, rc, flat, photo] = Array.isArray(row) ? row : [];
    const paper = PAPERS.find(x => x.id === p) || PAPERS[0];
    const stickers = [];
    if (Array.isArray(flat)) {
      for (let i = 0; i + 3 < flat.length && stickers.length < MAX_STICKERS; i += 4) {
        if (!STICKERS.some(s => s.id === flat[i])) continue;
        const turn = Math.max(0, Math.round(+flat[i + 3]) || 0), z = codeSize(Math.floor(turn / 12));
        stickers.push({
          ...(z !== 1 ? { z } : {}),
          id: flat[i],
          x: Math.max(0, Math.min(1, (+flat[i + 1] || 0) / 1000)),
          y: Math.max(0, Math.min(1, (+flat[i + 2] || 0) / 1000)),
          r: turn % 12
        });
      }
    }
    return {
      item: GIFTS.some(g => g.id === item) ? item : GIFTS[0].id,
      name: String(name || '').slice(0, NAME_MAX),
      note: noteIn(note, item),
      paper: { p: paper.id, c: Number.isInteger(c) && c >= 0 && c < paper.palettes.length ? c : 0 },
      ribbon: {
        style: CODE_STYLE[style] || 'cross',
        c: RIBBONS.some(r => r.id === rc) ? rc : RIBBONS[0].id
      },
      stickers,
      ...(item === 'polaroid' && typeof photo === 'string' ? (/^[A-Za-z0-9+/=]{12,8000}$/.test(photo) ? { photo } : { photoAway: true }) : {})
    };
  });
}
