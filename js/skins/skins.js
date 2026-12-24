// 整套风格: fifteen whole looks. A look is a cover, a tree page with its star, a way of making the
// tree's words (skins/paint.js), a letter page and three wrappings. This file is only data.
//
// The pictures are in assets/skins/<id>/: cover-zh / -en / -ms / -ja, tree, letter, top (the star),
// gift0-2 (the wrapped presents), paper0-2 (their pattern, see-through), deco* (used on the words).
// Positions are on a 900×1600 page.
//
// Append only: share links store the place in this list (share/compact.js).

const G = (family, weight) => `family=${family.replace(/ /g, '+')}${weight ? `:wght@${weight}` : ''}`;
const CN = 'https://cdn.jsdelivr.net/npm/@chinese-fonts/';
const PX = n => `https://cdn.jsdelivr.net/npm/@fontsource/fusion-pixel-${n}px-proportional-sc@5.3.1/400.css`;
const ROUND = `${CN}hcqyt@2.0.0/dist/ChillRoundFBold/result.css`;
const SMILEY = `${CN}dyh@3.0.0/dist/SmileySans-Oblique/result.css`, YOUSHE = `${CN}ysbth@3.0.0/dist/${encodeURIComponent('优设标题黑')}/result.css`;
const SANS = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif', SERIF = '"Noto Serif SC", "Songti SC", serif';

// page     colour behind the pictures, seen while they load
// words    han / latin: [font, weight] of the tree's words; title: Capitalised instead of CAPITALS
// pal      the three word colours; each: every character its own colour (otherwise word by word)
// tree     cy: middle of the tree, h: room for it (shares of the page's height), star: its width, gap: space between rows
// letter   where the writing goes: from t to b (b1 when there are no presents), l to r; colours and font
// name     where the recipient's name goes on the cover
// gifts    [paper colour, ribbon] of the three presents
// fonts    what to fetch: g from Google Fonts, u other style sheets
export const SKINS = [
  { id: 'classic', page: '#a8202b', words: { han: ['Noto Serif SC', 900], latin: ['Berkshire Swash', 400], title: true },
    pal: ['#174634', '#a3202a', '#b58327'], each: true, tree: { cy: 0.503, h: 0.600, star: 0.2, gap: 9 },
    letter: { t: 566, b: 1080, b1: 1460, l: 120, r: 780, ink: '#3b2a1e', to: '#174634', from: '#a3202a', font: `${SERIF}`, w: 700 },
    name: { x: 450, y: 1330, s: 36, c: '#8a5a2a', font: SERIF, w: 700, max: 520 },
    gifts: [[0, 'forest'], [1, 'red'], [2, 'red']], fonts: { g: [G('Berkshire Swash')] } },
  { id: 'vintage', page: '#e9d9b0', words: { han: ['Huiwen-mincho', 400], latin: ['Yesteryear', 400], title: true },
    pal: ['#2f6f6c', '#c4492f', '#b97e1d'], each: true, tree: { cy: 0.487, h: 0.637, star: 0.3, gap: 8 },
    letter: { t: 350, b: 1080, b1: 1420, l: 120, r: 780, ink: '#46301f', to: '#2f6f6c', from: '#c4492f', font: `"Huiwen-mincho", ${SERIF}`, w: 400 },
    name: { x: 450, y: 1546, s: 36, c: '#46301f', font: `"Huiwen-mincho", ${SERIF}`, w: 400, max: 700 },
    gifts: [[0, 'twine'], [1, 'orange'], [2, 'teal']], fonts: { g: [G('Yesteryear')], u: [`${CN}hwmct@3.0.0/dist/${encodeURIComponent('汇文明朝体')}/result.css`] } },
  { id: 'bauhaus', page: '#f1e9d6', words: { han: ['Noto Sans SC', 900], latin: ['Jost', 900] },
    pal: ['#1d4ea2', '#d9342b', '#f3b71b'], each: false, tree: { cy: 0.450, h: 0.725, star: 0.15, gap: 20 },
    letter: { t: 480, b: 960, b1: 1390, l: 84, r: 816, ink: '#17171a', to: '#1d4ea2', from: '#d9342b', font: SANS, w: 700 },
    name: { x: 842, y: 1500, s: 32, c: '#17171a', font: SANS, w: 700, anchor: 'end', max: 188 },
    gifts: [[0, 'black'], [1, 'cream'], [2, 'yellow']], fonts: { g: [G('Jost', '500;900')] } },
  { id: 'y2k', page: '#c9b2f4', words: { han: ['寒蝉全圆体 Bold', 700], latin: ['Sniglet', 800] },
    pal: ['#ffffff', '#ff86c8', '#fff0a8'], each: false, tree: { cy: 0.423, h: 0.697, star: 0.25, gap: 18 },
    letter: { t: 500, b: 1040, b1: 1440, l: 110, r: 750, ink: '#4a2a78', to: '#4a2a78', from: '#d0308a', font: `"Fusion Pixel 12px Proportional SC", ${SANS}`, w: 400 },
    name: { x: 450, y: 1548, s: 44, c: '#4a2a78', font: `"Fusion Pixel 12px Proportional SC", ${SANS}`, w: 400, max: 620 },
    gifts: [[0, 'silver'], [1, 'white'], [2, 'hotpink']], fonts: { g: [G('Sniglet', '800')], u: [ROUND, PX(12)] } },
  { id: 'luxe', page: '#0b3a2f', words: { han: ['Smiley Sans Oblique', 400], latin: ['Cinzel', 900] },
    pal: ['#e9c477', '#f4ecdb', '#e9c477'], each: false, tree: { cy: 0.422, h: 0.656, star: 0.25, gap: 17 },
    letter: { t: 540, b: 1080, b1: 1500, l: 90, r: 810, ink: '#15130f', to: '#0a4a39', from: '#a5762c', font: SERIF, w: 500 },
    name: { x: 56, y: 1530, s: 60, c: '#f4ecdb', font: SERIF, w: 700, anchor: 'start', max: 600 },
    gifts: [[0, 'gold'], [1, 'cream'], [2, 'black']], fonts: { g: [G('Cinzel', '900')], u: [SMILEY] } },
  { id: 'scandi', page: '#f8f1e3', words: { han: ['LXGW Marker Gothic', 400], latin: ['Jost', 700] },
    pal: ['#2f6a5c', '#c6432f', '#c4801c'], each: true, tree: { cy: 0.456, h: 0.700, star: 0.25, gap: 21 },
    letter: { t: 420, b: 1000, b1: 1010, l: 110, r: 790, ink: '#2c3a40', to: '#c6432f', from: '#2f6a5c', font: `"LXGW Marker Gothic", ${SANS}`, w: 400 },
    name: { x: 450, y: 1486, s: 38, c: '#2f6a5c', font: `"LXGW Marker Gothic", ${SANS}`, w: 400, max: 640 },
    gifts: [[0, 'red'], [1, 'white'], [2, 'gold']], fonts: { g: [G('LXGW Marker Gothic'), G('Jost', '700')] } },
  { id: 'craft', page: '#ecdcb8', words: { han: ['寒蝉全圆体 Bold', 700], latin: ['Sniglet', 800] },
    pal: ['#2c6340', '#c2402f', '#cf8a1c'], each: true, tree: { cy: 0.477, h: 0.659, star: 0.23, gap: 16 },
    letter: { t: 320, b: 1000, b1: 1000, l: 140, r: 760, ink: '#5a3d2a', to: '#2c6340', from: '#c2402f', font: `"Xiaolai SC", "ZCOOL KuaiLe", ${SANS}`, w: 400 },
    name: { x: 450, y: 1556, s: 42, c: '#7a4a2e', font: `"Xiaolai SC", "ZCOOL KuaiLe", ${SANS}`, w: 400, max: 700 },
    gifts: [[0, 'redtwine'], [1, 'twine'], [2, 'sage']], fonts: { g: [G('Sniglet', '800')], u: [ROUND, `${CN}xiaolai@3.0.0/dist/Xiaolai/result.css`] } },
  { id: 'ascii', page: '#07120c', dark: true, words: { han: ['Noto Sans SC', 700], latin: ['JetBrains Mono', 700] },
    pal: ['#6dff9d', '#ff6b62', '#ffc857'], each: false, tree: { cy: 0.478, h: 0.781, star: 0.24, gap: 18 },
    letter: { t: 350, b: 1110, b1: 1120, l: 130, r: 770, ink: '#dcffe8', to: '#ffc857', from: '#ffc857', font: `"JetBrains Mono", "Fusion Pixel 12px Proportional SC", ${SANS}`, w: 400 },
    name: { x: 450, y: 1556, s: 40, c: '#ffc857', font: `"JetBrains Mono", "Fusion Pixel 12px Proportional SC", ${SANS}`, w: 400, max: 760, pre: '> ' },
    gifts: [[0, 'red'], [1, 'gold'], [2, 'sage']], fonts: { g: [G('JetBrains Mono', '400;700')], u: [PX(12)] } },
  { id: 'neon', page: '#0a0618', dark: true, words: { han: ['寒蝉全圆体 Bold', 700], latin: ['Tilt Neon', 400] },
    pal: ['#22e6ff', '#ff2fa8', '#ffe14d'], each: false, tree: { cy: 0.453, h: 0.719, star: 0.21, gap: 20 },
    letter: { t: 366, b: 960, b1: 960, l: 120, r: 780, ink: '#f0faff', to: '#ff86cc', from: '#ffe88a', font: `"寒蝉全圆体 Bold", ${SANS}`, w: 400 },
    name: { x: 450, y: 1484, s: 48, c: '#ffe14d', font: `"寒蝉全圆体 Bold", ${SANS}`, w: 400, max: 350, none: 'NOEL', glow: true },
    gifts: [[0, 'magenta'], [1, 'cyan'], [2, 'yellow']], fonts: { g: [G('Tilt Neon')], u: [ROUND] } },
  { id: 'cozy', page: '#f6ead4', words: { han: ['寒蝉全圆体 Bold', 700], latin: ['Fredoka', 700] },
    pal: ['#b9743a', '#b9743a', '#b9743a'], each: false, tree: { cy: 0.484, h: 0.731, star: 0.2, gap: 14 },
    letter: { t: 310, b: 1030, b1: 1030, l: 140, r: 760, ink: '#4a2c20', to: '#b9493c', from: '#5f7a5c', font: `"Yozai Medium", "ZCOOL KuaiLe", ${SANS}`, w: 500 },
    name: { x: 450, y: 1470, s: 44, c: '#7a4a2a', font: `"Yozai Medium", "ZCOOL KuaiLe", ${SANS}`, w: 500, max: 500 },
    gifts: [[0, 'cream'], [1, 'red'], [2, 'twine']], fonts: { g: [G('Fredoka', '700')], u: [ROUND, `${CN}yozai@3.0.0/dist/Yozai-Medium/result.css`] } },
  { id: 'winter', page: '#4f97a8', snow: true, words: { han: ['Noto Sans SC', 700], latin: ['Titan One', 400] },
    pal: ['#1f5a4a', '#c8963a', '#5f9482'], each: false, tree: { cy: 0.405, h: 0.680, star: 0.26, gap: 14 },
    letter: { t: 330, b: 1010, b1: 1010, l: 140, r: 760, ink: '#1d3a3a', to: '#1f5a4a', from: '#7a5a22', font: SERIF, w: 700 },
    name: { x: 450, y: 1546, s: 42, c: '#1d3a52', font: SERIF, w: 900, max: 700 },
    gifts: [[0, 'white'], [1, 'cream'], [2, 'blue']], fonts: { g: [G('Noto Sans SC', '700'), G('Titan One')] } },
  { id: 'gothic', page: '#1a0c12', dark: true, words: { han: ['KingHwa_OldSong', 400], latin: ['UnifrakturCook', 700], title: true },
    pal: ['#fff4d6', '#fff4d6', '#f1cf86'], each: false, tree: { cy: 0.473, h: 0.678, star: 0.19, gap: 30 },
    letter: { t: 400, b: 1080, b1: 1080, l: 160, r: 740, ink: '#2b1a14', to: '#6d1020', from: '#6d1020', font: `"KingHwa_OldSong", ${SERIF}`, w: 400 },
    name: { x: 450, y: 1240, s: 44, c: '#e0b768', font: `"KingHwa_OldSong", ${SERIF}`, w: 400, max: 460 },
    gifts: [[0, 'wine'], [1, 'black'], [2, 'wine']], fonts: { g: [G('UnifrakturCook', '700')], u: [`${CN}jhlst@3.0.0/dist/${encodeURIComponent('京華老宋体v2_002')}/result.css`] } },
  { id: 'bit8', page: '#11214a', dark: true, pixel: true, words: { han: ['Fusion Pixel 12px Proportional SC', 400], latin: ['Press Start 2P', 400] },
    pal: ['#8cc26a', '#e8564c', '#f6c655'], each: true, tree: { cy: 0.431, h: 0.700, star: 0.15, gap: 20 },
    letter: { t: 280, b: 1080, b1: 1080, l: 90, r: 810, ink: '#fff4dc', to: '#f6c655', from: '#f3e3bd', font: `"Fusion Pixel 12px Proportional SC", ${SANS}`, w: 400 },
    name: { x: 450, y: 1552, s: 48, c: '#1d2f55', font: `"Fusion Pixel 12px Proportional SC", ${SANS}`, w: 400, max: 700 },
    gifts: [[0, 'gold'], [1, 'cream'], [2, 'red']], fonts: { g: [G('Press Start 2P')], u: [PX(12)] } },
  { id: 'kawaii', page: '#ffdcec', words: { han: ['ZCOOL KuaiLe', 400], latin: ['Sour Gummy', 800] },
    pal: ['#3fc79a', '#ff7fb0', '#9a7cf0'], each: true, tree: { cy: 0.431, h: 0.675, star: 0.27, gap: 18 },
    letter: { t: 330, b: 1020, b1: 1020, l: 140, r: 760, ink: '#7a4a5c', to: '#f0609a', from: '#8f6fe8', font: `"ZCOOL KuaiLe", ${SANS}`, w: 400 },
    name: { x: 450, y: 1562, s: 42, c: '#7a4a5c', font: `"ZCOOL KuaiLe", ${SANS}`, w: 400, max: 700, rim: '#ffffff' },
    gifts: [[0, 'cream'], [1, 'mint'], [2, 'pink']], fonts: { g: [G('Sour Gummy', '800')] } },
  { id: 'malay', page: '#fbf1da', words: { han: ['YouSheBiaoTiHei', 400], latin: ['Alfa Slab One', 400] },
    pal: ['#17706a', '#7d1626', '#b9791a'], each: true, tree: { cy: 0.497, h: 0.738, star: 0.33, gap: 13 },
    letter: { t: 570, b: 1160, b1: 1160, l: 200, r: 760, gh: 0.42, ink: '#33251a', to: '#17706a', from: '#7d1626', font: `"LXGW WenKai TC", "LXGW WenKai", ${SERIF}`, w: 700 },
    name: { x: 181, y: 1514, s: 54, c: '#ffe2a0', font: `"YouSheBiaoTiHei", ${SANS}`, w: 400, max: 220, none: 'Noel' },
    gifts: [[0, 'gold'], [1, 'redtwine'], [2, 'teal']], fonts: { g: [G('Alfa Slab One'), G('LXGW WenKai TC', '700')], u: [YOUSHE] } }
];

const byId = new Map(SKINS.map(s => [s.id, s]));
export const skinById = id => byId.get(id) || null;
export const skinSrc = (id, file) => `assets/skins/${id}/${file}.webp`;

// ---- fonts: fetched when a look is first used ----
const asked = new Set();
function sheet(href) {
  if (asked.has(href)) return;
  asked.add(href);
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = href;
  document.head.appendChild(l);
}
export function loadSkinFonts(id) {
  const s = skinById(id);
  if (!s) return;
  if (s.fonts.g && s.fonts.g.length) sheet(`https://fonts.googleapis.com/css2?${s.fonts.g.join('&')}&display=swap`);
  (s.fonts.u || []).forEach(sheet);
}
// every sheet a look asked for has arrived (or failed); its fonts then load as they are used
export const sheetsReady = () => Promise.all([...document.querySelectorAll('link[rel="stylesheet"]')].map(l => (l.sheet || l.dataset.done ? 0
  : new Promise(r => { const done = () => { l.dataset.done = '1'; r(); }; l.addEventListener('load', done); l.addEventListener('error', done); setTimeout(done, 5000); }))));
