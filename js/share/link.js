// The share link: the whole card lives in the address after #, no server needed.
//   https://…/#AbC-9…     the link                    https://…/#.MZXW6…    the same card inside a QR code
// Between a card (app.doc) and its link there is its state: a small plain object with only what differs
// from the defaults. It is also what this browser keeps of a card (core/store.js).

import { app, emit, isCardId, blankDoc } from '../core/state.js';
import { Bits } from './bits.js';
import { pack, unpack } from './compact.js';
import { PRESETS } from '../data/presets.js';
import { presetDoc } from '../data/demos.js';
import { TYPO_DEFAULTS, TYPO_SLIDERS, PALETTES } from '../data/defaults.js';
import { encodeGifts, decodeGifts } from '../gift/model.js';
import { encodeCard, decodeCard } from '../card/model.js';
import { syncEditor } from '../editor/settings.js';
import { refreshColorToggles } from '../editor/panel.js';
import { renderRows, applyTypographySettings } from '../tree/layout.js';

const SHORT_KEYS = { treeScale: 'ts', fontScale: 'fo', letterSpacing: 'ls', rowGap: 'rg', letterHeight: 'lh', letterWidth: 'lw', treeWidth: 'tw', taper: 'tp', boxW: 'bw', boxH: 'bh' };
const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const normText = text => String(text).replace(/\r\n?/g, '\n').split('\n').map(line => line.trim()).filter(Boolean).join('\n');

// ---------------- doc → link state ----------------
// Only values that differ from the defaults go into the link, which keeps it short and the
// QR code sparse (easier to scan). Key i is the card's id.
export function docToState(doc) {
  const t = doc.typo;
  const state = { t: normText(doc.text), i: doc.id };
  const sides = doc.sides.map(s => normText(s || '') || null);
  if (sides.some(Boolean)) state.f = sides;
  if (t.fontStyle !== 'modern') state.fs = t.fontStyle;
  if (t.cjkRegion !== 'simplified') state.cr = t.cjkRegion;
  if (t.taperMode !== 'auto') state.tm = t.taperMode;
  if (t.bold === false) state.bo = 0;
  if (doc.color.palette && doc.color.palette !== 'classic') state.pl = doc.color.palette;
  if (Array.isArray(doc.color.custom)) state.pc = doc.color.custom.slice(0, 3);
  if (!doc.color.zh) state.zc = 0;
  if (!doc.color.en) state.ec = 0;
  TYPO_SLIDERS.forEach(key => {
    const value = Number(t[key]);
    if (Math.abs(value - TYPO_DEFAULTS[key]) > 1e-9) state[SHORT_KEYS[key]] = value;
  });
  if (!doc.color.zh || !doc.color.en) state.s = doc.color.seed;
  const to = (doc.to || '').trim().slice(0, 12);
  const from = (doc.from || '').trim().slice(0, 12);
  if (to) state.to = to;
  if (from) state.fr = from;
  if (doc.gifts.length) state.g = encodeGifts(doc.gifts);   // gifts under the tree
  return encodeCard(doc.card, state);                        // cover, letter, peek
}
export const collectState = () => docToState(app.doc);

// A card's id (every link carries one; '' if the link is broken).
export const cardId = state => (isCardId(state.i) ? state.i : '');

// ---------------- link state → doc ----------------
// freshId: give the doc a new id instead of the state's (a copy)
export function stateToDoc(state, { freshId = false } = {}) {
  if (!state || typeof state.t !== 'string') throw new Error('bad state');
  const pick = (v, ok, dflt) => (ok.includes(v) ? v : dflt);
  const typo = {
    ...TYPO_DEFAULTS,
    fontStyle: pick(state.fs, ['modern', 'serif', 'cute', 'own'], 'modern'),
    bold: state.bo !== 0,
    cjkRegion: pick(state.cr, ['simplified', 'traditional'], 'simplified'),
    taperMode: pick(state.tm, ['auto', 'uniform'], 'auto')
  };
  TYPO_SLIDERS.forEach(key => {
    let value = state[SHORT_KEYS[key]];
    value = Number(value);
    typo[key] = Number.isFinite(value) ? value : TYPO_DEFAULTS[key];
  });
  const base = blankDoc();
  return {
    id: (!freshId && cardId(state)) || base.id,
    text: state.t,
    sides: [0, 1, 2].map(k => (Array.isArray(state.f) && typeof state.f[k] === 'string' ? state.f[k] : null)),
    to: typeof state.to === 'string' ? state.to.slice(0, 12) : '',
    from: typeof state.fr === 'string' ? state.fr.slice(0, 12) : '',
    typo,
    color: {
      seed: Number.isFinite(state.s) ? state.s % 4096 : base.color.seed, zh: state.zc !== 0, en: state.ec !== 0,
      palette: PALETTES.some(p => p.id === state.pl) ? state.pl : 'classic',
      custom: Array.isArray(state.pc) && state.pc.length === 3 && state.pc.every(isHex) ? state.pc.slice() : null
    },
    gifts: decodeGifts(state.g),
    card: decodeCard(state)
  };
}

// An independent copy with its own id (make another from this, copy someone's card).
export const copyDoc = doc => stateToDoc(docToState(doc), { freshId: true });

// Show a doc: it becomes app.doc, the editor inputs follow, everything re-renders.
export function loadDoc(doc) {
  app.doc = doc;
  syncEditor();
  emit('doc:loaded');
  emit('card:changed');
  emit('gifts:changed');
  emit('gifts:loaded');
  refreshColorToggles();
  applyTypographySettings();
  renderRows();
}
export const applyState = (state, opts) => loadDoc(stateToDoc(state, opts));

// ---------------- link state ↔ link ----------------
let bases = null;
const readyMade = () => (bases = bases || PRESETS.map(p => { const s = docToState(presetDoc(p)); return { ...s, f: s.f || [null, null, null] }; }));

export const baseUrl = () => location.href.split('#')[0].replace(/\?r=\d+$/, '').replace(/\/index\.html$/, '/');
export const linkOf = state => `${baseUrl()}#${pack(state, readyMade()).text()}`;

// The state in an address (the text from # on), or null if there is no card in it.
export function stateFromHash(hash) {
  const m = String(hash).match(/^#(\.?)([A-Za-z0-9_-]{8,})$/);
  if (!m) return null;
  return unpack(Bits.from(m[2], m[1] ? 'qr' : 'link'), readyMade());
}
const stateOfLink = url => stateFromHash(url.slice(url.indexOf('#')));
const hasPhoto = state => (state.g || []).some(row => !!row[8]);
export const linkHasPhoto = url => hasPhoto(stateOfLink(url));

// The link as it goes into a QR code. A QR code packs capitals and digits much more densely than mixed
// letters, so there the same bits are written in capitals. A photo is far too much for a code that people
// can scan: it is left out, and the frame says so.
export function qrUrl(url) {
  const state = stateOfLink(url);
  if (hasPhoto(state)) state.g = state.g.map(row => (row[8] ? [...row.slice(0, 8), ''] : row));
  return `${url.slice(0, url.indexOf('#'))}#.${pack(state, readyMade()).text('qr')}`;
}
