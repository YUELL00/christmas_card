// A letter from YUELL: the way to the about page (home/about.js). It is the same sealed envelope wherever
// it turns up, and says who it is from by itself; no sentence asks anyone to open it.
//   - on the home page it drifts through the night among the cards (home/sky.js)
//   - under a card, once there is nothing left to do: after sending it, or after the last gift is open
//   - at the bottom of 「我的」

import { t } from '../i18n/index.js';
import { on } from '../core/state.js';
import { prefersReducedMotion } from '../core/env.js';
import { tone, noiseBurst, buzz } from '../fx/audio.js';
import { openAbout } from './about.js';

const KEY = 'ct.letter';
let read = false;
try { read = localStorage.getItem(KEY) === '1'; } catch (_) {}
export const letterRead = () => read;
on('about:open', () => {
  read = true;
  try { localStorage.setItem(KEY, '1'); } catch (_) {}
  note.classList.add('is-read');
});

// signed: with "from Yuell" written under the seal (only where it is large enough to read)
export const envelopeHTML = (signed = false) => `<svg class="env" viewBox="0 0 300 200" aria-hidden="true">
  <rect width="300" height="200" rx="6" fill="#efe0c0"/><path d="M2 5 0 195 122 98zM298 5l2 190L178 98z" fill="#ecdcb9"/>
  <path d="M4 199 128 92a34 34 0 0 1 44 0L296 199z" fill="#f7ecd5" stroke="#dcc797"/>
  ${signed ? '<text x="150" y="184" text-anchor="middle" font-family="Great Vibes, Brush Script MT, cursive" font-size="38" fill="#9e2a2f">from Yuell</text>' : ''}
  <path class="env-flap" d="M5 1h290a5 5 0 0 1 3 8L171 112a34 34 0 0 1-42 0L2 9a5 5 0 0 1 3-8z" fill="#fbf2de" stroke="#dcc797"/>
  <g class="env-seal"><path d="M150 82c7-2 11 3 17 5s9 7 8 15 4 11-1 17-8 11-16 12-13 4-19 0-13-6-14-14-4-13 1-20 8-10 13-11 6-3 11-4z" fill="#a3242b"/><circle cx="150" cy="107" r="17.500" fill="none" stroke="#cf5c62" stroke-width="1.500"/>
  <text x="149" y="116.500" text-anchor="middle" font-family="Great Vibes, Brush Script MT, cursive" font-size="27" fill="#f8dfc4">Y</text></g></svg>`;

// ---------------- under a card ----------------
export const note = document.createElement('button');
note.type = 'button';
note.id = 'cardNote';
note.className = `gcv-note${read ? ' is-read' : ''}`;
note.hidden = true;
note.setAttribute('aria-label', t('about.open'));
note.innerHTML = `${envelopeHTML()}<span aria-hidden="true">from Yuell</span>`;
note.addEventListener('click', () => { buzz(8); openAbout(); });

// fly: it comes down out of the night, as an answer to the card that has just gone up
let flying = 0;
export function showNote(isOn, { fly = false, delay = 700 } = {}) {
  clearTimeout(flying);
  const was = !note.hidden;
  note.hidden = !isOn;
  if (!isOn || !fly || was || prefersReducedMotion()) return;
  const up = -window.innerHeight * 0.72;
  const [env, name] = note.children;
  name.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: delay + 2500, fill: 'backwards' });       // signed once it has landed
  env.animate([
    { translate: `46vw ${up}px`, rotate: '38deg', scale: 0.5, opacity: 0 },
    { translate: `-16vw ${up * 0.62}px`, rotate: '-20deg', scale: 0.7, opacity: 1, offset: 0.34, easing: 'ease-in-out' },
    { translate: `11vw ${up * 0.26}px`, rotate: '14deg', scale: 0.88, opacity: 1, offset: 0.68, easing: 'ease-in-out' },
    { translate: '0 0', rotate: '0deg', scale: 1, opacity: 1 }
  ], { duration: 2600, delay, easing: 'ease-in-out', fill: 'backwards' });
  flying = setTimeout(() => {
    if (note.hidden) return;
    noiseBurst({ dur: 0.14, f0: 1500, f1: 700, q: 0.7, vol: 0.05 });
    tone(987.77, { dur: 0.8, vol: 0.035 }); tone(1318.51, { delay: 0.1, dur: 1, vol: 0.03 });
    buzz(6);
  }, delay + 2450);
}
