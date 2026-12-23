// Interface language. Every visible interface string goes through t(key, vars); static HTML
// marks its strings with data-i18n="key" (text) or data-i18n-attr="aria-label:key;placeholder:key".
//
// Adding a language:
//   1. fill <id>.js with the same keys as zh.js (missing keys fall back to English, then Chinese)
//   2. a new language: add its file to LOCALES and LANGS below
//   3. content catalogs (gift names, stickers, wrapping, keywords, wording templates) are
//      overridden per id through the locale's `catalog` section, read by catalogName()
// The language switch (lang-button.js): a globe at the top right of the home page and of a card
// opened from a link.
//
// Text set by code when something happens (hints, counters, button states) is re-set by its
// module on 'lang:changed'; data-i18n is only on text that never changes after load.

import zh from './zh.js';
import en from './en.js';
import ms from './ms.js';
import ja from './ja.js';

const LOCALES = { en, zh, ms, ja };
// label: the language's own name (so anyone finds theirs); short: the badge on the globe button
export const LANGS = [
  { id: 'en', label: 'English', short: 'EN', html: 'en' },
  { id: 'zh', label: '中文', short: '中', html: 'zh-CN' },
  { id: 'ms', label: 'Bahasa Melayu', short: 'BM', html: 'ms' },
  { id: 'ja', label: '日本語', short: '日', html: 'ja' }
];
const KEY = 'xmas-card:lang';

function initialLang() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (_) {}
  if (saved && LOCALES[saved]) return saved;
  const wanted = (navigator.languages || [navigator.language || '']).map(l => String(l).toLowerCase());
  // first visit: the phone's own language if it is one of ours, else English
  const hit = wanted.map(l => LANGS.find(L => l === L.id || l.startsWith(`${L.id}-`))).find(Boolean);
  return hit ? hit.id : 'en';
}

let lang = initialLang();
export const currentLang = () => lang;

export function t(key, vars) {
  const table = LOCALES[lang] || en;
  let s = table[key];
  if (s === undefined) s = en[key];               // a pack not finished yet: English, then Chinese
  if (s === undefined) s = zh[key];
  if (s === undefined) { console.warn('i18n: missing key', key); return key; }
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k]))) : s;
}

// A content catalog entry's name in the current language (falls back to the catalog's own name).
export function catalogName(kind, id, fallback) {
  const table = LOCALES[lang];
  const c = table && table.catalog && table.catalog[kind];
  return (c && c[id]) || fallback;
}

// A content list's names in this visit's language (the page reloads on a language switch, so
// this runs once, when the list's module loads).
export function localizeNames(kind, list) {
  list.forEach(x => { x.name = catalogName(kind, x.id, x.name); });
  return list;
}

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-attr]').forEach(el => {
    el.dataset.i18nAttr.split(';').forEach(pair => {
      const [attr, key] = pair.split(':');
      if (attr && key) el.setAttribute(attr, t(key));
    });
  });
}

const listeners = [];
export const onLangChange = fn => listeners.push(fn);

// Switching reloads the page: every text (also the ones drawn into pictures) comes out in the new
// language, and the visit carries on where it was (a link stays open; the editor comes back).
export function setLang(id) {
  if (!LOCALES[id] || id === lang) return;
  lang = id;
  try { localStorage.setItem(KEY, id); } catch (_) {}
  listeners.forEach(fn => fn(id));
  document.documentElement.classList.add('is-relang');
  setTimeout(() => location.reload(), 260);
}
const setHtmlLang = () => { const L = LANGS.find(x => x.id === lang); if (L) document.documentElement.lang = L.html; };
setHtmlLang();

// Modules that use t() import this one, so it runs before any of them writes text.
applyI18n();
