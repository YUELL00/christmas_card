// Default values of a card, with no dependencies on the page (core/state.js builds on them).

import { PRESETS } from './presets.js';
import { SKINS } from '../skins/skins.js';

// Tree typography. Sliders store these raw values; layout divides the percentages by 100.
export const TYPO_DEFAULTS = {
  treeScale: 100,
  fontScale: 100,
  letterSpacing: -0.038,
  rowGap: 4,
  letterHeight: 100,
  letterWidth: 100,
  treeWidth: 78,
  taper: 100,
  boxW: 100,                // the tree's width and height, % of its natural fitted size
  boxH: 100,
  taperMode: 'auto',        // 'auto' | 'uniform'
  fontStyle: 'modern',      // 'modern' | 'serif' | 'cute' | 'own' (the look's own letters, skins/skins.js)
  cjkRegion: 'simplified',  // 'simplified' | 'traditional'
  bold: true
};
// numeric settings
export const TYPO_SLIDERS = ['treeScale', 'fontScale', 'letterSpacing', 'rowGap', 'letterHeight', 'letterWidth', 'treeWidth', 'taper', 'boxW', 'boxH'];

// Colour cards for the tree: [the "green", "red" and "gold" word colours]. A card is a starting
// point; each colour can then be changed on its own (doc.color.custom). Links store the place in this list:
// once links are out, only add to its end.
export const PALETTES = [
  { id: 'classic', colors: ['#155a45', '#bd3032', '#d9a12f'] },
  ...SKINS.map(s => ({ id: `s-${s.id}`, skin: s.id, colors: s.pal })),      // every look brings its own
  // for light pages
  { id: 'holly', on: 'light', colors: ['#0f5a46', '#c2293f', '#5f9a6d'] },
  { id: 'ginger', on: 'light', colors: ['#7a3f22', '#c23b2e', '#cf8a35'] },
  { id: 'cane', on: 'light', colors: ['#c9242f', '#e8697c', '#a5182a'] },
  { id: 'frost', on: 'light', colors: ['#1f4e8c', '#3f8fc4', '#c49a3a'] },
  { id: 'plum', on: 'light', colors: ['#6b2a5b', '#c8426f', '#cf9440'] },
  { id: 'retro', on: 'light', colors: ['#12757a', '#dc4a2f', '#de9a1f'] },
  // for dark pages (not: a look whose words stand on coloured glass, where these get lost)
  { id: 'bulbs', on: 'dark', not: 'gothic', colors: ['#5fd39a', '#ff6f61', '#ffd062'] },
  { id: 'candle', on: 'dark', colors: ['#ffe9b8', '#f6bd5a', '#fff8e8'] },
  { id: 'aurora', on: 'dark', not: 'gothic', colors: ['#7df0c8', '#79b8ff', '#c9a6ff'] },
  { id: 'rosegold', on: 'dark', colors: ['#ffc4cd', '#ff8fa6', '#f3d2a2'] },
  { id: 'snowy', on: 'dark', colors: ['#ffffff', '#a9d8ff', '#dcefff'] }
];
export const paletteById = id => PALETTES.find(p => p.id === id) || PALETTES[0];

export const defaultCard = () => ({ cover: 'pine', skin: '', msg: PRESETS[0].msg, peek: false });
