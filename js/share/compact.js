// A card as short as it can be written. Every card starts from one of the ready-made contents
// (data/presets.js) in its look, so a link says which one, and then only what is different:
// one bit for "the same" in place of the words, the letter, the look, each present.
//
//   version 2 · the card's id 31 · an answer to…? · may be peeked at? · which ready-made card 5
//   to? from? · the words? · the letter? · the look? · the presents?
//
// ⚠ Part of the link format. Once links are out in the world: lists in WIDTH may only grow at their end,
// never change order, and nothing below may change its place (or make it version 1, and keep reading 0).

import { Bits } from './bits.js';
import { GIFTS } from '../data/gifts.js';
import { STICKERS } from '../data/stickers.js';
import { PALETTES, TYPO_DEFAULTS } from '../data/defaults.js';
import { PRESETS } from '../data/presets.js';
import { PAPERS } from '../gift/paper.js';
import { RIBBONS } from '../gift/ribbon.js';
import { COVERS } from '../card/covers.js';
import { SKINS } from '../skins/skins.js';

const VERSION = 0;
// how many bits a place in each list takes: room for the list to grow
const WIDTH = { preset: 5, skin: 5, cover: 6, palette: 6, gift: 7, sticker: 6, paper: 6, ribbon: 6 };
const NUM_KEYS = ['ts', 'fo', 'ls', 'rg', 'lh', 'lw', 'tw', 'tp', 'bw', 'bh'];
const FONTS = ['modern', 'serif', 'cute', 'own'];
const TIES = ['c', 'b', 'n'];
const LOOK_KEYS = ['cv', 'sk', 'pl', 'pc', 'fs', 'cr', 'tm', 'zc', 'ec', 'bo', ...NUM_KEYS];

const place = (list, id) => Math.max(0, list.findIndex(x => x.id === id));
const at = (list, i) => (list[i] || list[0]).id;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const pickLook = s => Object.fromEntries(LOOK_KEYS.filter(k => s[k] !== undefined).map(k => [k, s[k]]));

// bases: the ready-made cards as states, in the order of PRESETS (share/link.js)
// the one with most in common: its words, its letter, its look
function nearest(state, bases) {
  const score = b => (b.t === state.t ? 4 : 0) + (b.m === state.m ? 2 : 0) + (same(b.g, state.g) ? 3 : 0) + (b.sk === state.sk ? 1 : 0) + (same(pickLook(b), pickLook(state)) ? 2 : 0);
  return bases.reduce((best, b, i) => (score(b) > score(bases[best]) ? i : best), 0);
}

export function pack(state, bases) {
  const w = new Bits(), k = nearest(state, bases), base = bases[k];
  w.put(VERSION, 2);
  w.put(parseInt(state.i, 36), 31);
  if (w.flag(state.re)) w.put(parseInt(state.re, 36), 31);
  w.flag(state.pk === 1);
  w.put(k, WIDTH.preset);
  if (w.flag(state.to)) w.str(state.to);
  if (w.flag(state.fr)) w.str(state.fr);
  // the words on the tree
  const sides = state.f || [null, null, null];
  if (w.flag(state.t !== base.t || !same(sides, base.f))) {
    if (w.flag(state.t !== base.t)) w.str(state.t);
    sides.forEach((s, i) => { if (w.flag(s !== base.f[i])) if (w.flag(s)) w.str(s); });
  }
  if (w.flag(state.m !== base.m)) w.str(state.m);
  if (w.flag(!same(pickLook(state), pickLook(base)))) packLook(w, state);
  if (Number.isFinite(state.s)) w.put(state.s, 12);
  if (w.flag(!same(state.g || [], base.g))) {
    w.put((state.g || []).length, 3);
    (state.g || []).forEach((g, i) => { if (w.flag(!same(g, base.g[i]))) packGift(w, g, state, i); });
  }
  // Sticker sizes come last, and only when one was changed: a link without them ends in nothing but
  // zeros here, so links made before sizes existed still read the same.
  const sizes = (state.g || []).flatMap(g => g[7].filter((_, k) => k % 4 === 3).map(v => Math.floor(v / 12)));
  if (sizes.some(Boolean)) {
    w.flag(true);
    sizes.forEach(code => { if (w.flag(code)) w.put(code, 5); });
  }
  return w;
}

export function unpack(r, bases) {
  if (r.get(2) !== VERSION) throw new Error('unknown version');
  const id = () => r.get(31).toString(36).padStart(6, '0');
  const s = { i: id(), x: 1 };
  if (r.is()) s.re = id();
  if (r.is()) s.pk = 1;
  const base = bases[r.get(WIDTH.preset)] || bases[0];
  if (r.is()) s.to = r.readStr();
  if (r.is()) s.fr = r.readStr();
  s.t = base.t; let f = base.f.slice();
  if (r.is()) {
    if (r.is()) s.t = r.readStr();
    f = f.map(v => (r.is() ? (r.is() ? r.readStr() : null) : v));
  }
  if (f.some(Boolean)) s.f = f;
  s.m = r.is() ? r.readStr() : base.m;
  Object.assign(s, r.is() ? unpackLook(r) : pickLook(base));
  if (s.zc !== 0 || s.ec !== 0) delete s.s;
  if (s.zc === 0 || s.ec === 0) s.s = r.get(12);
  if (r.is()) {
    const n = r.get(3);
    s.g = [];
    for (let i = 0; i < n; i += 1) s.g.push(r.is() ? unpackGift(r, s, i) : base.g[i]);
    if (!n) delete s.g;
  } else s.g = base.g.slice();
  if (r.p < r.b.length && r.is()) {
    (s.g || []).forEach(g => { for (let k = 3; k < g[7].length; k += 4) if (r.is()) g[7][k] += 12 * r.get(5); });
  }
  return s;
}

// ---------------- the look ----------------
// (a look brings its own cover, colours, letters and spacing: those are one bit each while untouched)
const ownLook = skin => ({ cv: `s-${skin.id}`, pl: `s-${skin.id}`, fs: 'own', ...(skin.each ? { zc: 0, ec: 0 } : {}) });
const TYPE_KEYS = ['fs', 'cr', 'tm', 'zc', 'ec', 'bo'];
const typeOf = s => TYPE_KEYS.map(k => s[k]);
function packLook(w, s) {
  const skin = SKINS.find(x => x.id === s.sk), own = skin ? ownLook(skin) : {};
  if (w.flag(skin)) w.put(place(SKINS, s.sk), WIDTH.skin);
  if (w.flag(s.cv !== own.cv)) w.put(place(COVERS, s.cv || 'pine'), WIDTH.cover);
  if (w.flag(s.pc)) s.pc.forEach(c => w.put(parseInt(c.slice(1), 16), 24));
  else if (w.flag(s.pl !== own.pl)) w.put(place(PALETTES, s.pl || 'classic'), WIDTH.palette);
  if (w.flag(s.pc && s.pl !== own.pl)) w.put(place(PALETTES, s.pl || 'classic'), WIDTH.palette);
  if (w.flag(!same(typeOf(s), typeOf(own)))) {
    w.put(place(FONTS.map(id => ({ id })), s.fs || 'modern'), 2);
    w.flag(s.cr); w.flag(s.tm); w.flag(s.zc === 0); w.flag(s.ec === 0); w.flag(s.bo === 0);
  }
  const num = k => (k === 'rg' && skin && s.rg === undefined ? TYPO_DEFAULTS.rowGap : s[k]);
  const nums = NUM_KEYS.filter(k => num(k) !== undefined && !(k === 'rg' && skin && s.rg === skin.tree.gap));
  w.put(nums.length, 4);
  nums.forEach(k => { w.put(NUM_KEYS.indexOf(k), 4); w.int(Math.round(num(k) * 1000)); });
}
function unpackLook(r) {
  const skin = r.is() ? SKINS[r.get(WIDTH.skin)] : null, s = skin ? { sk: skin.id, ...ownLook(skin), rg: skin.tree.gap } : {};
  const palette = () => { s.pl = at(PALETTES, r.get(WIDTH.palette)); };
  if (r.is()) s.cv = at(COVERS, r.get(WIDTH.cover));
  if (r.is()) s.pc = [0, 1, 2].map(() => `#${r.get(24).toString(16).padStart(6, '0')}`); else if (r.is()) palette();
  if (r.is()) palette();
  if (r.is()) {
    TYPE_KEYS.forEach(k => delete s[k]);
    s.fs = FONTS[r.get(2)];
    if (r.is()) s.cr = 'traditional';
    if (r.is()) s.tm = 'uniform';
    if (r.is()) s.zc = 0;
    if (r.is()) s.ec = 0;
    if (r.is()) s.bo = 0;
  }
  for (let n = r.get(4); n > 0; n -= 1) { const k = NUM_KEYS[r.get(4)]; s[k] = r.readInt() / 1000; }
  return s;
}

// ---------------- a present: [item, name, note, paper, colour, tie, ribbon, stickers, photo] ----------------
const wrapOf = (s, i) => { const k = SKINS.find(x => x.id === s.sk); return k ? [`s-${k.id}`, k.gifts[i % 3][0], 'c', k.gifts[i % 3][1]] : null; };
// notes that need no writing out: none, the present's own, one of a ready-made card (gift/model.js)
function packGift(w, [item, name, note, p, c, tie, rc, flat, photo], state, i) {
  w.put(place(GIFTS, item), WIDTH.gift);
  if (w.flag(name)) w.str(name);
  const kind = !note ? 0 : note === '\u0001' ? 1 : note[0] === '\u0002' ? 2 : 3;
  w.put(kind, 2);
  if (kind === 2) w.num(note.charCodeAt(1) - 48); else if (kind === 3) w.str(note);
  if (w.flag(!same([p, c, tie, rc], wrapOf(state, i)))) {
    w.put(place(PAPERS, p), WIDTH.paper); w.put(c, 2);
    w.put(Math.max(0, TIES.indexOf(tie)), 2); w.put(place(RIBBONS, rc), WIDTH.ribbon);
  }
  w.put(flat.length / 4, 4);
  for (let k = 0; k < flat.length; k += 4) {
    w.put(place(STICKERS, flat[k]), WIDTH.sticker);
    w.put(Math.round(flat[k + 1] * 127 / 1000), 7); w.put(Math.round(flat[k + 2] * 127 / 1000), 7); w.put(flat[k + 3] % 12, 4);
  }
  if (w.flag(typeof photo === 'string')) {       // no bytes: there is a photo, but not in this link
    const px = atob(photo);
    w.num(px.length);
    let bits = '';
    for (let k = 0; k < px.length; k += 1) bits += px.charCodeAt(k).toString(2).padStart(8, '0');
    w.b += bits;
  }
}
function unpackGift(r, s, i) {
  const item = at(GIFTS, r.get(WIDTH.gift)), name = r.is() ? r.readStr() : '', kind = r.get(2);
  const note = kind === 1 ? '\u0001' : kind === 2 ? `\u0002${String.fromCharCode(48 + r.readNum())}` : kind === 3 ? r.readStr() : '';
  const wrap = r.is() ? [at(PAPERS, r.get(WIDTH.paper)), r.get(2), TIES[r.get(2)] || 'c', at(RIBBONS, r.get(WIDTH.ribbon))] : wrapOf(s, i) || ['dots', 0, 'c', 'red'];
  const flat = [];
  for (let n = r.get(4); n > 0; n -= 1) flat.push(at(STICKERS, r.get(WIDTH.sticker)), Math.round(r.get(7) * 1000 / 127), Math.round(r.get(7) * 1000 / 127), r.get(4));
  const row = [item, name, note, ...wrap, flat];
  if (r.is()) { let px = ''; for (let n = r.readNum(); n > 0; n -= 1) px += String.fromCharCode(r.get(8)); row.push(btoa(px)); }
  return row;
}
