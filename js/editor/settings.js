// The editor's inputs are views of app.doc (core/state.js). This module keeps both in step:
// an input writes its value into the doc (its listener is registered before any other
// module's, so they all read the new value), and syncEditor() writes a loaded doc back
// into the inputs.

import { t } from '../i18n/index.js';
import { $, contentEditor, toInput, fromInput } from '../core/dom.js';
import { app , faceText } from '../core/state.js';
import { TYPO_DEFAULTS, TYPO_SLIDERS } from '../data/defaults.js';

export const defaults = Object.fromEntries(TYPO_SLIDERS.map(k => [k, TYPO_DEFAULTS[k]]));
export const taperModeSelect = $('taperMode');
export const fontStyleSelect = $('fontStyle');
export const cjkRegionSelect = $('cjkRegion');
export const controls = Object.fromEntries(
  Object.keys(defaults).map(key => [key, $(key)])
);
const outputs = Object.fromEntries(
  Object.keys(defaults).map(key => [key, $(`${key}Value`)])
);
const SELECTS = { taperMode: taperModeSelect, fontStyle: fontStyleSelect, cjkRegion: cjkRegionSelect };

const writeFace = v => { if (app.face) app.doc.sides[app.face - 1] = v; else app.doc.text = v; };

// ---------------- inputs → doc ----------------
Object.entries(controls).forEach(([key, input]) => input.addEventListener('input', () => {
  const v = Number(input.value);
  if (Number.isFinite(v)) app.doc.typo[key] = v;
}));
Object.entries(SELECTS).forEach(([key, select]) => select.addEventListener('change', () => {
  app.doc.typo[key] = select.value;
}));
contentEditor.addEventListener('input', () => { writeFace(contentEditor.value); });
toInput.addEventListener('input', () => { app.doc.to = toInput.value; });
fromInput.addEventListener('input', () => { app.doc.from = fromInput.value; });

// ---------------- doc → inputs ----------------
export function syncEditor() {
  const d = app.doc;
  const words = faceText(d, app.face);
  if (contentEditor.value !== words) contentEditor.value = words;
  toInput.value = d.to;
  fromInput.value = d.from;
  Object.entries(controls).forEach(([key, input]) => { input.value = String(d.typo[key]); });
  Object.entries(SELECTS).forEach(([key, select]) => { select.value = d.typo[key]; });
  updateOutputLabels();
}

// Replace the tree text from code (templates, reset), keeping the textarea in step.
export function setTreeText(text) {
  writeFace(text);
  contentEditor.value = text;
}

export function resetTypography() {
  Object.assign(app.doc.typo, TYPO_DEFAULTS);
  syncEditor();
}

// Trimmed names for display.
export const toName = () => (app.doc.to || '').trim();
export const fromName = () => (app.doc.from || '').trim();

export function currentSettings() {
  const t = app.doc.typo;
  return {
    treeScale: t.treeScale / 100,
    fontScale: t.fontScale / 100,
    letterSpacing: t.letterSpacing,
    rowGap: t.rowGap,
    letterHeight: t.letterHeight / 100,
    letterWidth: t.letterWidth / 100,
    treeWidth: t.treeWidth,
    taper: t.taper / 100,
    boxW: (t.boxW ?? 100) / 100,
    boxH: (t.boxH ?? 100) / 100,
    taperMode: t.taperMode
  };
}

export function updateOutputLabels() {
  const s = currentSettings();
  outputs.treeScale.textContent = `${Math.round(s.treeScale * 100)}%`;
  outputs.fontScale.textContent = `${Math.round(s.fontScale * 100)}%`;
  outputs.letterSpacing.textContent = `${s.letterSpacing.toFixed(3)} em`;
  outputs.rowGap.textContent = `${s.rowGap} px`;
  outputs.letterHeight.textContent = `${Math.round(s.letterHeight * 100)}%`;
  outputs.letterWidth.textContent = `${Math.round(s.letterWidth * 100)}%`;
  outputs.treeWidth.textContent = `${s.treeWidth}%`;
  outputs.taper.textContent = s.taper <= 0 ? t('common.off') : `${Math.round(s.taper * 100)}%`;
  outputs.boxW.textContent = `${Math.round(s.boxW * 100)}%`;
  outputs.boxH.textContent = `${Math.round(s.boxH * 100)}%`;
}
