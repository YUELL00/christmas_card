// The words printed on a card (给 / Dear …) in the card's own language, read off what is written on
// it. Nothing about it is stored in the link, and a Chinese card stays Chinese on an English phone.

import { app } from '../core/state.js';
import { currentLang } from '../i18n/index.js';
import { CARD_WORDS } from '../data/card-words.js';

export function cardLang(doc = app.doc) {
  const said = `${doc.card.msg}\n${doc.text}`;
  if (/[\u3041-\u3096\u30a1-\u30fa]/.test(said)) return 'ja';
  if (/\p{Script=Han}/u.test(said)) return 'zh';
  if (!/\p{L}/u.test(said)) return currentLang();          // nothing written: the visitor's own
  // Malay and English share an alphabet: common words tell them apart, else the visitor's own decides
  if (/\b(selamat|krismas|saya|awak|tak|dah|jom|terima|kasih|tahun|hadiah|dan|yang|untuk|dengan)\b/i.test(said)) return 'ms';
  if (/\b(the|you|your|and|is|are|merry|to|of|for|my|it)\b/i.test(said)) return 'en';
  return currentLang() === 'ms' ? 'ms' : 'en';
}
export const cardWord = (key, vars = {}, lang = cardLang()) =>
  String(CARD_WORDS[lang][key]).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : String(vars[k])));
