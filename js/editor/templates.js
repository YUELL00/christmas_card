// Quick mode: the words of the ready-made contents, for all four sides at once, plus a dice for a random one.

import { t, currentLang } from '../i18n/index.js';
import { $, contentEditor } from '../core/dom.js';
import { presetsFor } from '../data/presets.js';
import { renderRows } from '../tree/layout.js';
import { icon } from '../ui/icons.js';
import { app, on } from '../core/state.js';

const TEMPLATES = presetsFor(currentLang());       // the ready-made contents, in the visitor's order
const templateChips = $('templateChips');
const normalizeText = value => value.replace(/\r\n?/g, '\n').split('\n').map(l => l.trim()).filter(Boolean).join('\n');
export function syncChips() {
  const current = normalizeText(app.doc.text);
  templateChips.querySelectorAll('.chip[data-template]').forEach(chip => {
    const p = TEMPLATES.find(item => item.id === chip.dataset.template);
    chip.classList.toggle('is-active', !!p && normalizeText(p.text) === current);
  });
}
export function applyTemplate(template) {
  app.doc.text = template.text;
  app.doc.sides = template.sides.slice();
  document.dispatchEvent(new Event('face:reset'));        // the text box shows its side anew
  renderRows();
  syncChips();
}
export const firstTemplate = () => TEMPLATES[0];
TEMPLATES.forEach(template => {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chip';
  chip.dataset.template = template.id;
  chip.textContent = template.title;
  chip.addEventListener('click', () => applyTemplate(template));
  templateChips.appendChild(chip);
});
const diceChip = document.createElement('button');
diceChip.type = 'button';
diceChip.className = 'chip is-dice';
diceChip.innerHTML = `${icon('dice', { size: 16 })}<span>${t('tree.dice')}</span>`;
diceChip.addEventListener('click', () => {
  const current = normalizeText(app.doc.text);
  const pool = TEMPLATES.filter(t => normalizeText(t.text) !== current);
  applyTemplate(pool[(Math.random() * pool.length) | 0]);
});
templateChips.appendChild(diceChip);
contentEditor.addEventListener('input', syncChips);
on('face:changed', syncChips);
