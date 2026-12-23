// Puts the painted words (skins/paint.js) on the tree. The rows stay ordinary text, laid out as always
// (tree/layout.js), so tearing, turning, the share picture and the dots all keep working; the painting
// lies over the text, which turns see-through once the painting is there.
//
// dress(face)      after a face is laid out: gives every line an empty canvas that knows its painting
// fillArt(root)    after the lines were copied to a side of the tree: draws the paintings into the copies

import { app, on, emit } from '../core/state.js';
import { poster, composition, treeTrunk } from '../core/dom.js';
import { skinById, loadSkinFonts, sheetsReady } from './skins.js';
import { paintRow, paintBack, lineWidth, BACKED } from './paint.js';

const PAGE = 900;
const art = new Map();          // key → painting (the newest at the end)
const byLine = new Map();       // the same line in whatever colours: shown while the new colours are painted
const latest = new Map();       // what a line says → its newest painting, whatever its size: shown until the exact one is done
const queue = new Map();        // key → { make, what, front }
let busy = 0;

const FALLBACK = han => (/Serif|mincho|OldSong|Ma Shan/.test(han) ? '"Noto Serif SC", "Songti SC", serif' : '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif');
export const ownStack = skin => `"${skin.words.latin[0]}", "${skin.words.han[0]}", ${FALLBACK(skin.words.han[0])}`;

// ---------------- fonts ----------------
const fontState = new Map();    // 'font|text' → true once loaded
let settling = false;
function fontsReady(faces, text) {
  const key = `${faces.join()}|${[...new Set(text)].sort().join('')}`;
  const known = fontState.get(key);
  if (known !== undefined) return known;
  fontState.set(key, false);
  if (!document.fonts || !document.fonts.load) { fontState.set(key, true); return true; }
  const late = new Promise(r => setTimeout(r, 7000));
  sheetsReady().then(() => Promise.race([late, Promise.all(faces.map(f => document.fonts.load(f, text).catch(() => 0)))])).then(() => {
    fontState.set(key, true);
    if (settling) return;       // the widths change with the letters: lay out once more
    settling = true;
    requestAnimationFrame(() => { settling = false; emit('skin:fonts'); });
  });
  return false;
}

// ---------------- the paintings ----------------
function ask(key, what, front, make, line = '') {
  if (art.has(key)) return;
  const q = queue.get(key);
  if (q) q.front = q.front || front; else queue.set(key, { make, what, front, line });
}
// while a card is flying on the home page nothing is painted: the flight has the phone to itself
let resting = false;
export function restWords(on_) { resting = on_; if (!on_) work(); }
function work() {
  while (!resting && busy < 3 && queue.size) {
    let key = null;
    for (const [k, q] of queue) if (q.front) { key = k; break; }
    if (!key) { if (busy) return; [key] = queue.keys(); }      // the other sides one at a time, once the front is done
    const { make, what, line } = queue.get(key);
    queue.delete(key);
    busy += 1;
    make().catch(e => { console.warn('words', e); return null; }).then(p => {
      busy -= 1;
      art.set(key, p);
      if (p) { latest.set(what, p); if (line) byLine.set(line, p); }
      while (art.size > 110) art.delete(art.keys().next().value);
      show(key);
      work();
    });
  }
}
const drawn = c => art.get(c.dataset.art) || latest.get(c.dataset.what) || byLine.get(c.dataset.line);
function draw(c) {
  const p = drawn(c), row = c.parentNode;
  if (row && !c.classList.contains('is-back')) row.classList.toggle('has-art', !!p);
  if (!p) return;
  const k = 1 / Number(c.dataset.u) * (c.dataset.fs ? Number(c.dataset.fs) / p.fs : 1);
  c.style.width = `${p.w * k}px`; c.style.height = `${p.h * k}px`;
  c.style.marginLeft = `${p.x * k}px`; c.style.marginTop = `${p.y * k}px`;
  const tall = Number(c.dataset.tall) || 1;
  c.style.transformOrigin = `0 ${-p.y * k}px`; c.style.transform = tall === 1 ? '' : `scaleY(${tall})`;
  c.width = p.canvas.width; c.height = p.canvas.height;
  const g = c.getContext('2d');
  g.drawImage(p.canvas, 0, 0);
  // A line that narrows sharply to its top (few words on one side) is stretched without end below its foot:
  // what the painting has there, a shadow, fades out before that.
  if (!c.dataset.foot) return;
  const px = c.height / p.h, at = v => (Number(v) / k - p.y) * px, b = at(c.dataset.end), a = at(c.dataset.foot) * 0.4 + b * 0.6;
  if (b >= c.height) return;
  const fade = g.createLinearGradient(0, a, 0, b);
  fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, a, c.width, c.height - a);
}
function show(key) {
  document.querySelectorAll('.pyr canvas[data-art]').forEach(c => { if (c.dataset.art === key) draw(c); });
  emit('skin:painted');
}
export function fillArt(root, kind) {
  root.querySelectorAll('canvas[data-art]').forEach(c => {
    const trunk = !!c.closest('.tree-trunk');
    if (trunk === (kind === 'trunk')) draw(c); else c.remove();
  });
}
// the paintings on the front, line by line, and where they are on the screen as if the lines were straight
export function frontPaintings() {
  return app.rows.map(row => {
    const c = row.querySelector('.row-art'), p = c && drawn(c);
    if (!p) return null;
    const box = row.getBoundingClientRect(), copy = row.querySelector('.row-copy').getBoundingClientRect();
    const k = box.height / Math.max(1, row.offsetHeight) / Number(c.dataset.u) * Number(c.dataset.fs) / p.fs, kx = k * Number(row.dataset.wide || 1), ky = k * Number(row.dataset.tall || 1);
    const x = (copy.left + copy.right) / 2, y = (box.top + box.bottom) / 2;
    return { canvas: p.canvas, left: x + p.x * kx, top: y + p.y * ky, width: p.w * kx, height: p.h * ky };
  });
}
// true once everything the front of the tree needs is painted
export const wordsReady = () => !busy && ![...queue.values()].some(q => q.front);
export const whenPainted = (ms = 6000) => new Promise(r => {
  const t0 = performance.now();
  (function look() { if (!app.card.skin || (wordsReady() && document.querySelector('.pyr .is-front .tree-row.has-art')) || performance.now() - t0 > ms) r(); else setTimeout(look, 60); }());
});

// ---------------- after a layout pass ----------------
const slot = (key, what, u, fs) => {
  const c = document.createElement('canvas');
  c.className = 'row-art';
  c.width = c.height = 1;
  c.setAttribute('aria-hidden', 'true');
  Object.assign(c.dataset, { art: key, what, u: String(u), ...(fs ? { fs: String(fs) } : {}) });
  return c;
};
// how far beyond its letters a line's painting reaches (a pane, a block, a thick rim), in pixels of the
// layout: the paper over it has to be that much wider
let unit = 1;
const REACH = { gothic: 40, bauhaus: 26, y2k: 40, neon: 14, kawaii: 12, cozy: 10, bit8: 14 };
export const reach = () => (app.card.skin ? (REACH[app.card.skin] || 6) / unit : 0);
const isLatin = ch => /[\u0000-\u024f\u2018-\u2026]/.test(ch);

export function dress(face, { scale, gap, colors, letterSpacing }) {
  const skin = skinById(app.card.skin);
  if (!skin) return;
  loadSkinFonts(skin.id);
  const front = face === 0, pw = poster.clientWidth || 1;
  const u = scale * PAGE / pw;                                  // page units in one pixel of the layout
  unit = u;
  const K = Math.round(Math.max(0.8, Math.min(1.45, pw * (window.devicePixelRatio || 1) / PAGE)) * 8) / 8;
  const own = app.doc.typo.fontStyle === 'own', cs = getComputedStyle(app.rows[0] || treeTrunk);
  const faceOf = ch => { const [font, weight] = own ? skin.words[isLatin(ch) ? 'latin' : 'han'] : []; return own ? { font: `"${font}", ${ownStack(skin)}`, weight } : { font: cs.fontFamily, weight: cs.fontWeight }; };
  const color = el => (el.classList.contains('red') ? colors[1] : el.classList.contains('gold') ? colors[2] : colors[0]);

  const line = (el, copy, i, trunk) => {
    const glyphs = [];
    copy.childNodes.forEach(n => { const c = trunk ? colors[1] : n.nodeType === 1 ? color(n) : colors[0]; for (const ch of Intl.Segmenter ? [...seg.segment(n.textContent)].map(s => s.segment) : n.textContent) glyphs.push({ ch, color: c, ...faceOf(ch) }); });
    if (!glyphs.some(g => g.ch.trim())) return;
    const text = glyphs.map(g => g.ch).join('');
    if (!fontsReady([...new Set(glyphs.map(g => `${g.weight} 40px ${g.font}`))], text)) return;
    const ls = letterSpacing(text), ems = lineWidth({ glyphs, ls }), px = parseFloat(getComputedStyle(el).fontSize);
    const wide = trunk ? 0 : Number(el.dataset.px), fs = (wide ? wide / ems : px) * u;      // as wide as the text it replaces
    const step = 1.05 ** Math.round(Math.log(fs) / Math.log(1.05)), part = v => Math.round(v * u * step / fs / 3) * 3;
    const row = { glyphs, ls, fs: step, i, n: app.rows.length, trunk, half: part(px * 0.42), gap: part(Math.max(0, gap)) };
    const what = `${skin.id}|${i}|${trunk ? 't' : ''}|${text}|${glyphs.map(g => g.color).join('')}|${glyphs[0].font}|${ls.toFixed(3)}|${row.n}`;
    const key = `${what}|${step.toFixed(1)}|${row.half}|${row.gap}|${K}`;
    const same = `${skin.id}|${i}|${trunk ? 't' : ''}|${text}`;
    ask(key, what, front, () => paintRow(skin, row, K).then(p => p && { ...p, fs: step }), same);
    const c = slot(key, what, u, fs), taper = trunk ? 1 : Number(el.dataset.taper) || 1, tall = trunk ? 1 : Number(el.dataset.tall) || 1, h = el.offsetHeight / tall;
    Object.assign(c.dataset, { line: same, tall: String(tall) });
    if (taper < 0.8) Object.assign(c.dataset, { foot: String(h / 2), end: String(h * (0.5 + 0.3 * taper / (1 - taper))) });
    el.appendChild(c);
  };
  app.rows.forEach((row, i) => line(row, row.querySelector('.row-copy'), i, false));
  if (!treeTrunk.hidden) line(treeTrunk, treeTrunk.querySelector('.trunk-copy'), app.rows.length, true);

  composition.querySelectorAll(':scope > .row-art').forEach(c => c.remove());
  if (BACKED.includes(skin.id) && app.rows.length) {
    const q = v => Math.round(v * u / 5) * 5, y0 = app.rows[0].offsetTop + app.rows[0].offsetParent.offsetTop * (app.rows[0].offsetParent === composition ? 0 : 1);
    const rows = app.rows.map(r => { const t = r.offsetTop - app.rows[0].offsetTop, w = Number(r.dataset.px) * Number(r.dataset.wide) / 2; return { top: q(t), bottom: q(t + r.offsetHeight), w1: q(w), w0: q(w * (Number(r.dataset.taper) || 1)) }; });
    const what = `${skin.id}|back`, key = `${what}|${JSON.stringify(rows)}|${K}`;
    ask(key, what, front, () => paintBack(skin, rows, skin.id === 'y2k' ? Math.min(K, 1) : K));
    const c = slot(key, what, u);
    c.classList.add('is-back');
    c.style.top = `${y0}px`;
    composition.prepend(c);
  }
  work();
}
const seg = window.Intl && Intl.Segmenter ? new Intl.Segmenter('zh-CN', { granularity: 'grapheme' }) : null;
