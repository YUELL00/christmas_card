// Layout of the text tree: rows → font size per row, keystone taper, fit to the card.
// The visible tree is the 3D copy in tree/pyramid.js; this lays out the hidden source.

import { t } from '../i18n/index.js';
import { $, stage, poster, composition, rowsContainer, treeTrunk, measure } from '../core/dom.js';
import { desktopLayout } from '../core/env.js';
import { app, on, emit, faceText } from '../core/state.js';
import { currentSettings } from '../editor/settings.js';
import { paletteById } from '../data/defaults.js';
import { skinById } from '../skins/skins.js';
import { dress } from '../skins/words.js';
import { applySkin } from '../skins/page.js';
import { planLines, planHeights } from './sides.js';
import { randomGlyphColorCache, parseParagraphs, widthForRow, letterSpacingForText, colorize } from './text.js';

const IDENTITY_MATRIX = 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)';
let queued = false;

export function renderRows() {
  schedule();
}

// a look in blackletter or script: Capitalised words, which such letters can carry
const titled = () => { const s = app.doc.typo.fontStyle === 'own' && skinById(app.card.skin); return !!s && !!s.words.title; };
const plain = text => (app.card.skin && !/[\u3040-\u9fff]/.test(text) ? text.replace(/[‘’]/g, "'") : text);      // (a curly one is as wide as a character in Chinese letters)
const inCase = text => (titled() ? text.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : text);

const linesOf = text => parseParagraphs(text).map(plain).map(inCase);

// a look's letters are wide rather than tall, so a line of two characters does not take half the tree:
// the size of a line that would be `size` high, and how much wider than high it is then drawn
const TALLEST = 0.25;
function sizeFor(size, W, fontScale) {
  if (!app.card.skin) return [size, 1];
  const wide = Math.min(1.5, Math.max(1, size / (W * TALLEST * fontScale)));
  return [size / wide, wide];
}
// The four sides as one tree (tree/sides.js): the lines each is set in, how tall they are drawn and how
// far apart they stand.
function planSides() {
  const settings = currentSettings(), typed = [0, 1, 2, 3].map(k => linesOf(faceText(app.doc, k)));
  const none = typed.map(lines => ({ lines, tall: 1, extra: 0 }));
  if (typed.every(l => l.join('\n') === typed[0].join('\n'))) return none;
  composition.style.setProperty('--composition-width', `${settings.treeWidth}%`);
  const W = composition.clientWidth;
  if (!W) return none;
  const gap = settings.rowGap * poster.clientWidth / 500;
  const sides = planLines(typed, app.card.skin ? TALLEST * settings.fontScale : 9, gap / W);
  measure.style.fontSize = '100px';
  const heightOf = lines => lines.reduce((h, text, i) => {
    measure.style.letterSpacing = `${letterSpacingForText(text, settings.letterSpacing)}em`;
    measure.textContent = text;
    return h + 0.84 * sizeFor(100 * W * widthForRow(i, lines.length) / Math.max(1, measure.getBoundingClientRect().width) * settings.fontScale, W, settings.fontScale)[0];
  }, 0);
  const heights = planHeights(sides.map(s => heightOf(s.slice(0, -1))), sides.map(s => s.length - 1), gap);
  return sides.map((lines, k) => ({ lines, ...heights[k] }));
}

function buildRows(lines) {
  // New content gets a fresh random palette assignment. Subsequent layout
  // passes reuse it so adjusting sizes/spacing never causes colour flicker.
  randomGlyphColorCache.zh.clear();
  randomGlyphColorCache.en.clear();
  const canopyLines = lines.slice(0, -1);
  const trunkText = lines.at(-1) || '';

  rowsContainer.replaceChildren();
  app.rows = canopyLines.map((text, index) => {
    const row = document.createElement('div');
    row.className = 'tree-row';
    row.dataset.text = text;
    row.dataset.width = String(widthForRow(index, canopyLines.length));
    row.style.zIndex = String(index + 1);
    const copy = document.createElement('span');
    copy.className = 'row-copy';
    row.appendChild(copy);
    rowsContainer.appendChild(row);
    return row;
  });

  const trunkCopy = document.createElement('span');
  trunkCopy.className = 'trunk-copy';
  trunkCopy.textContent = trunkText;
  treeTrunk.replaceChildren(trunkCopy);
  treeTrunk.hidden = !trunkText;
}

// Ratio of a row's top-edge width to its bottom-edge width (1 = rectangle).
function taperRatioForRow(index, fractions, settings) {
  if (settings.taper <= 0) return 1;
  let ratio;
  if (settings.taperMode === 'auto') {
    // Top edge of this row meets the bottom edge of the row above, so the
    // outer silhouette becomes one continuous slanted line.
    const current = fractions[index];
    const previous = index > 0
      ? fractions[index - 1]
      : (fractions.length > 1 ? 2 * fractions[0] - fractions[1] : current * 0.7);
    ratio = 1 - (1 - previous / current) * settings.taper;
  } else {
    ratio = 1 - 0.25 * settings.taper;
  }
  return Math.min(1, Math.max(0.58, ratio));
}

// Projective keystone about the element centre: bottom edge unchanged,
// top edge scaled horizontally by `ratio`, height preserved.
function taperTransform(ratio, height) {
  if (ratio >= 0.999 || height <= 0) return IDENTITY_MATRIX;
  const q = (2 / height) * (1 - ratio) / (1 + ratio);
  const c = 1 - q * height / 2;
  const alpha = 2 / (1 + ratio);
  const beta = (height / 2) * (ratio - 1) / (1 + ratio);
  const b2 = alpha * c - beta * q;
  const n = value => Number(value.toFixed(8));
  return `matrix3d(${n(c)},0,0,0,0,${n(b2)},0,${n(-q)},0,0,1,0,0,${n(beta)},0,1)`;
}

function visualBounds() {
  const elements = [
    composition.querySelector('.top-star'),
    ...app.rows.flatMap(row => [...row.querySelectorAll('.glyph')]),
    treeTrunk,
    composition.querySelector('.bottom-star')
  ].filter(element => element && !element.hidden);
  const rects = elements.map(el => el.getBoundingClientRect()).filter(r => r.width);      // (what a look leaves out has no place, and must not count)
  if (!rects.length) return { width: composition.clientWidth, height: composition.scrollHeight };
  const left = Math.min(...rects.map(r => r.left));
  const right = Math.max(...rects.map(r => r.right));
  const top = Math.min(...rects.map(r => r.top));
  const bottom = Math.max(...rects.map(r => r.bottom));
  // on phones the stage is scaled by the editor's camera; the card's own sizes are not
  const k = poster.getBoundingClientRect().width / Math.max(1, poster.offsetWidth) || 1;
  return { width: (right - left) / k, height: (bottom - top) / k };
}

function layoutCurrent(face, { tall, extra }) {
  const settings = currentSettings();
  composition.style.setProperty('--composition-width', `${settings.treeWidth}%`);
  const compositionWidth = composition.clientWidth;
  if (!compositionWidth) return false;
  ['--tree-fit', '--tree-fit-x', '--tree-fit-y'].forEach(v => composition.style.setProperty(v, '1'));
  composition.style.setProperty('--star-kx', '1'); composition.style.setProperty('--star-ky', '1');
  const cardUnit = poster.clientWidth / 500;
  const requestedRowGap = settings.rowGap * cardUnit;
  const effectiveRowGap = requestedRowGap;
  composition.style.setProperty('--row-gap', `${effectiveRowGap}px`);
  rowsContainer.style.gap = extra ? `${(effectiveRowGap + extra).toFixed(2)}px` : '';
  composition.style.setProperty('--letter-spacing', `${settings.letterSpacing}em`);

  // The final line is the tree trunk. Its enlarged size is now the CSS base
  // value itself (about 1.78x the original year size), not an extra multiplier.
  // Only long custom trunk text may be reduced to fit its allotted width.
  if (!treeTrunk.hidden) {
    treeTrunk.style.removeProperty('font-size');
    const baseTrunkSize = parseFloat(getComputedStyle(treeTrunk).fontSize) || 53;
    const trunkLetterSpacing = letterSpacingForText(treeTrunk.textContent, settings.letterSpacing);
    treeTrunk.style.letterSpacing = `${trunkLetterSpacing}em`;
    measure.style.fontSize = '100px';
    measure.style.letterSpacing = `${trunkLetterSpacing}em`;
    measure.textContent = treeTrunk.textContent;
    const measuredTrunkWidth = measure.getBoundingClientRect().width * (baseTrunkSize / 100);
    const trunkMaxWidth = compositionWidth * 0.78;
    const fitScale = Math.min(1, trunkMaxWidth / Math.max(1, measuredTrunkWidth));
    if (fitScale < 1) treeTrunk.style.fontSize = `${baseTrunkSize * fitScale}px`;
    measure.style.fontSize = '100px';
    measure.style.letterSpacing = `${trunkLetterSpacing}em`;
  }

  const rowFractions = app.rows.map(row => Number(row.dataset.width));
  app.rows.forEach((row, rowIndex) => {
    const text = row.dataset.text || '';
    const targetFraction = Number(row.dataset.width);
    const targetWidth = compositionWidth * targetFraction;
    let rowCopy = row.querySelector('.row-copy');
    if (!rowCopy) {
      rowCopy = document.createElement('span');
      rowCopy.className = 'row-copy';
      row.prepend(rowCopy);
    }
    rowCopy.innerHTML = colorize(text, rowIndex);
    row.style.setProperty('--letter-width', settings.letterWidth);
    row.style.setProperty('--letter-height', settings.letterHeight);
    const rowLetterSpacing = letterSpacingForText(text, settings.letterSpacing);
    row.style.setProperty('--row-letter-spacing', `${rowLetterSpacing}em`);
    measure.style.letterSpacing = `${rowLetterSpacing}em`;
    measure.textContent = text;
    const measuredWidth = measure.getBoundingClientRect().width;
    const [fontSize, stretch] = sizeFor(100 * targetWidth / Math.max(1, measuredWidth) * settings.fontScale, compositionWidth, settings.fontScale);
    row.style.setProperty('--target-width', `${targetWidth}px`);
    row.dataset.px = String(targetWidth * settings.fontScale / stretch);
    row.style.setProperty('--letter-width', settings.letterWidth * stretch);
    row.dataset.wide = String(stretch);
    row.style.setProperty('--row-size', `${fontSize}px`);
    // Row box height = line-height (.84) * font-size, then scaled by the height slider.
    const rowHeight = fontSize * 0.84 * tall * settings.letterHeight;
    row.style.lineHeight = tall === 1 ? '' : (0.84 * tall).toFixed(4);
    row.style.setProperty('--tall', tall.toFixed(4));
    row.dataset.tall = tall.toFixed(4);
    const ratio = taperRatioForRow(rowIndex, rowFractions, settings);
    row.style.setProperty('--row-taper', taperTransform(ratio, rowHeight));
    row.dataset.taper = String(ratio);
  });
  let drawnAt = 1;
  {
    const skin = skinById(app.card.skin), room = skin ? skin.tree.h : 0.66;
    const cs = getComputedStyle(poster);
    const edge = v => (skin ? 0 : parseFloat(v) || 0);      // a look says exactly how much room its tree has
    const safeTop = edge(cs.paddingTop);
    const safeBottom = edge(cs.paddingBottom);
    const safeLeft = edge(cs.paddingLeft);
    const safeRight = edge(cs.paddingRight);
    // The tree uses a deliberate safe area inside the fixed 9:16 card.
    // Measure at scale 1, then fit the complete composition to that area.
    const widthAvailable = poster.clientWidth * 0.84 - safeLeft - safeRight;
    const heightAvailable = poster.clientHeight * room - safeTop - safeBottom;
    const bounds = visualBounds();
    const fitLimit = Math.min(
      widthAvailable / Math.max(1, bounds.width),
      heightAvailable / Math.max(1, bounds.height)
    );
    // 94% is the normal visual breathing room. The manual tree-size slider
    // scales from this auto-fit size; a small cap prevents extreme overflow.
    const preferredScale = fitLimit * (skin ? 1 : 0.94) * settings.treeScale;
    const maximumScale = fitLimit * 1.06;
    const scale = Math.max(0.001, Math.min(preferredScale, maximumScale));
    // Width and height stretch the fitted tree on their own axis, up to the room on that axis.
    // (the tree may then use the card's full width, and reach a little into the snowy scene)
    const limX = (poster.clientWidth * 0.94 - safeLeft - safeRight) / Math.max(1, bounds.width);
    const limY = (poster.clientHeight * (room + 0.12) - safeTop - safeBottom) / Math.max(1, bounds.height);
    const sx = Math.max(0.001, Math.min(scale * settings.boxW, limX));
    const sy = Math.max(0.001, Math.min(scale * settings.boxH, limY));
    const s0 = Math.min(sx, sy);
    drawnAt = sx;
    composition.style.setProperty('--tree-fit', s0.toFixed(4));
    composition.style.setProperty('--tree-fit-x', sx.toFixed(4));
    composition.style.setProperty('--tree-fit-y', sy.toFixed(4));
    // the stars keep their shape
    composition.style.setProperty('--star-kx', (s0 / sx).toFixed(4));
    composition.style.setProperty('--star-ky', (s0 / sy).toFixed(4));
  }
  dress(face, { scale: drawnAt, gap: effectiveRowGap + extra, colors: treeColors(), letterSpacing: text => letterSpacingForText(text, settings.letterSpacing) });
  return true;
}

// Lay out each face in turn and let the pyramid take a snapshot of it. The front goes last,
// so the hidden source is left showing the front.
function layout() {
  queued = false;
  const plan = planSides();
  [1, 2, 3, 0].forEach(k => {
    buildRows(plan[k].lines);
    if (layoutCurrent(k, plan[k])) emit('layout:face', k);
  });
  requestAnimationFrame(() => emit('layout:fitted'));
}

// The word colours of the current palette (or its custom version) on the card.
export function treeColors() {
  const c = app.doc.color;
  return Array.isArray(c.custom) ? c.custom : paletteById(c.palette).colors;
}
export function applyTreeColors() {
  const [g, r, y] = treeColors();
  poster.style.setProperty('--tc-green', g);
  poster.style.setProperty('--tc-red', r);
  poster.style.setProperty('--tc-gold', y);
}

export function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(layout);
}

export function applyTypographySettings() {
  applySkin();
  const { fontStyle, cjkRegion, bold } = app.doc.typo;
  document.documentElement.dataset.fontStyle = fontStyle;
  document.documentElement.dataset.treeCase = titled() ? 'title' : '';
  document.documentElement.dataset.treeBold = bold === false ? 'off' : 'on';
  applyTreeColors();
  document.documentElement.dataset.cjkRegion = cjkRegion;
  poster.lang = cjkRegion === 'traditional' ? 'zh-Hant' : 'zh-CN';
  schedule();
  // Re-measure after a newly selected web font finishes loading.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
}

on('skin:fonts', schedule);
on('card:changed', () => { if (document.documentElement.dataset.treeCase !== (titled() ? 'title' : '')) applyTypographySettings(); });

export function fitPosterToStage() {
  const viewportHeight = window.visualViewport?.height || window.innerHeight;
  const verticalGutter = desktopLayout.matches ? (app.resultMode ? 32 : 104) : 24;
  const maxCardWidth = Math.min(stage.clientWidth, 560);
  // the stage decides the room (on phones it ends where the editing sheet begins)
  const room = stage.clientHeight || viewportHeight;
  const maxCardHeight = Math.max(200, room - verticalGutter);
  const cardWidth = Math.min(maxCardWidth, maxCardHeight * 9 / 16);
  // while editing on a phone the camera (editor/shell.js) moves in on the tree: lay the card out
  // larger to begin with, so the letters stay sharp
  const closeUp = !desktopLayout.matches && !app.resultMode ? 1.5 : 1;
  poster.style.width = `${Math.max(1, cardWidth * closeUp)}px`;
}

export function handleViewportResize() {
  fitPosterToStage();
  schedule();
}
