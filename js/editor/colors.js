// The tree's colours (圣诞树 › 颜色): colour cards as starting points, then each of the three
// word colours can be changed on its own. Picking a card again drops the changes.

import { t } from '../i18n/index.js';
import { $, poster } from '../core/dom.js';
import { app, on } from '../core/state.js';
import { PALETTES } from '../data/defaults.js';
import { skinById } from '../skins/skins.js';
import { treeColors, applyTreeColors, renderRows } from '../tree/layout.js';

const chips = $('paletteChips');
const picks = $('treeColors');
const nameEl = $('paletteName');
// tell the panel something changed (autosave listens for change events on it)
const changed = () => chips.dispatchEvent(new Event('change', { bubbles: true }));

// looks whose words stand on something dark: they are offered the bright colours
const DEEP = new Set(['luxe', 'y2k']);
const nameOf = id => (id.startsWith('s-') ? t(`skin.${id.slice(2)}`) : t(`palette.${id}`));

function render() {
  const c = app.doc.color;
  chips.textContent = '';
  // the looks' own colours: only those of the look the card has, first in the row
  const mine = PALETTES.filter(p => p.skin && (p.skin === app.card.skin || p.id === c.palette));
  const look = skinById(app.card.skin), page = look && (look.dark || DEEP.has(look.id)) ? 'dark' : 'light';
  const rest = PALETTES.filter(p => !p.skin && (p.id === c.palette || p.id !== app.card.skin) && (p.id === c.palette || ((p.on || 'light') === page && (!look || p.not !== look.id))));
  [...mine, ...rest].forEach(p => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `palette-chip${!c.custom && c.palette === p.id ? ' is-on' : ''}`;
    b.setAttribute('role', 'option');
    b.setAttribute('aria-selected', String(!c.custom && c.palette === p.id));
    b.innerHTML = `<span class="palette-dots">${p.colors.map(col => `<i style="background:${col}"></i>`).join('')}</span><span>${nameOf(p.id)}</span>`;
    b.addEventListener('click', () => {
      c.palette = p.id;
      c.custom = null;
      dye();
      apply();
    });
    chips.appendChild(b);
  });
  picks.textContent = '';
  treeColors().forEach((col, i) => {
    const label = document.createElement('label');
    label.className = 'tree-color';
    label.innerHTML = `<input type="color" value="${col}" aria-label="${t('tree.colorSlot', { n: i + 1 })}"><i style="background:${col}"></i>`;
    const input = label.querySelector('input');
    input.addEventListener('input', () => {
      const next = treeColors().slice();
      next[i] = input.value;
      c.custom = next;
      label.querySelector('i').style.background = input.value;
      applyTreeColors();
      soon();
      chips.querySelectorAll('.palette-chip').forEach(ch => { ch.classList.remove('is-on'); ch.setAttribute('aria-selected', 'false'); });
      nameEl.textContent = t('palette.custom');
    });
    input.addEventListener('change', () => render());
    picks.appendChild(label);
  });
  nameEl.textContent = c.custom ? t('palette.custom') : nameOf(c.palette || 'classic');
}

// a new set of colours runs down the tree, line after line
let dyeing = 0;
function dye() {
  poster.querySelectorAll('#rows .tree-row, .face-body').forEach(n => (n.classList.contains('tree-row') ? [n] : [...n.querySelectorAll('.tree-row')]).forEach((r, i) => r.style.setProperty('--dye', i)));
  poster.classList.add('is-dyeing');
  clearTimeout(dyeing);
  dyeing = setTimeout(() => poster.classList.remove('is-dyeing'), 1300);
}

// while a colour is being picked: the painted words follow a few times a second
let waiting = 0;
function soon() { if (!waiting) waiting = setTimeout(() => { waiting = 0; renderRows(); }, 140); }

function apply() {
  applyTreeColors();
  renderRows();
  render();
  changed();
}

on('doc:loaded', render);
render();
