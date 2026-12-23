// The editor panel: wording, colour toggles, layout sliders and reset buttons.

import { t } from '../i18n/index.js';
import { $, contentEditor } from '../core/dom.js';
import { app } from '../core/state.js';
import { randomGlyphColorCache } from '../tree/text.js';
import { renderRows, schedule, applyTypographySettings } from '../tree/layout.js';
import { controls, taperModeSelect, fontStyleSelect, cjkRegionSelect, updateOutputLabels, resetTypography } from './settings.js';
import { presetOf } from '../data/presets.js';
import { applyTemplate, firstTemplate } from './templates.js';

const boldToggle = $('boldToggle');
const boldState = $('boldState');
const chineseColorToggle = $('chineseColorToggle');
const englishColorToggle = $('englishColorToggle');
const chineseColorState = $('chineseColorState');
const englishColorState = $('englishColorState');

function updateColorToggle(button, stateLabel, enabled) {
  button.setAttribute('aria-pressed', String(enabled));
  button.classList.toggle('is-off', !enabled);
  stateLabel.textContent = enabled ? t('common.on') : t('common.off');
}

export function refreshColorToggles() {
  updateColorToggle(boldToggle, boldState, app.doc.typo.bold !== false);
  updateColorToggle(chineseColorToggle, chineseColorState, app.groupColor.zh);
  updateColorToggle(englishColorToggle, englishColorState, app.groupColor.en);
}

Object.values(controls).forEach(input => {
  input.addEventListener('input', () => {
    updateOutputLabels();
    schedule();
  });
});

contentEditor.addEventListener('input', renderRows);

taperModeSelect.addEventListener('change', schedule);
fontStyleSelect.addEventListener('change', applyTypographySettings);
cjkRegionSelect.addEventListener('change', applyTypographySettings);

boldToggle.addEventListener('click', () => {
  app.doc.typo.bold = app.doc.typo.bold === false;
  refreshColorToggles();
  applyTypographySettings();
  boldToggle.dispatchEvent(new Event('change', { bubbles: true }));   // autosave, step state
});
chineseColorToggle.addEventListener('click', () => {
  app.groupColor.zh = !app.groupColor.zh;
  randomGlyphColorCache.zh.clear();
  refreshColorToggles();
  schedule();
});
englishColorToggle.addEventListener('click', () => {
  app.groupColor.en = !app.groupColor.en;
  randomGlyphColorCache.en.clear();
  refreshColorToggles();
  schedule();
});

$('resetContent').addEventListener('click', () => {
  applyTemplate(presetOf(app.doc.text) || firstTemplate());
});

$('resetControls').addEventListener('click', () => {
  resetTypography();
  applyTypographySettings();
  schedule();
});
