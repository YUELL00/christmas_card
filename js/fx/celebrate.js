// The moment a card is done (or a sealed card cracks open): light, and golden snow. A warm lamp comes on
// behind the card; what is on its cover comes alive (the wreath lights up leaf by leaf, the baubles
// swing, the cottage's window is lit, the ribbon is pulled tight), then the script under it; the snow
// in the night turns to gold for a few seconds; the words and the buttons come last, one by one. No
// confetti: nothing crosses the names or the buttons. The film ends in exactly this (film/film.js).

import { $ } from '../core/dom.js';
import { app } from '../core/state.js';
import { prefersReducedMotion } from '../core/env.js';
import { tone, noiseBurst, buzz, sfx } from './audio.js';
import { closeCard } from '../card/view.js';
import { night } from '../card/night.js';
import { wait } from '../core/util.js';

const view = $('cardView');
const glow = document.createElement('div');
glow.className = 'cv-glow';
glow.setAttribute('aria-hidden', 'true');
view.insertBefore(glow, $('gcvStage'));
let timer = 0;

export function celebrate() {
  buzz([16, 70, 22]);
  sfx.done();          // sleigh bells and a bright chord (fx/audio.js)
  if (prefersReducedMotion()) return;
  const card = $('gc').getBoundingClientRect(), r = view.getBoundingClientRect();
  glow.style.left = `${card.left + card.width / 2 - r.left}px`;
  glow.style.top = `${card.top + card.height * 0.46 - r.top}px`;
  view.classList.remove('is-celebrate');
  void view.offsetWidth;
  view.classList.add('is-celebrate');
  clearTimeout(timer);
  timer = setTimeout(() => view.classList.remove('is-celebrate'), 5200);
  night.gold();
  shine();
}

// Light travelling over the drawing on the cover: a brighter copy of it, seen through a moving window.
// The wreath first, round once; then the script, from left to right as it is written.
let shining = 0;
function shine() {
  const front = $('gcFront'), art = front.querySelector('svg.gc-art');
  cancelAnimationFrame(shining);
  front.querySelectorAll('.cv-shine').forEach(n => n.remove());
  if (!art || art.classList.contains('is-skin')) return;      // a look's cover is one picture: the lights around it are enough
  const copy = () => { const d = document.createElement('div'); d.className = 'cv-shine'; d.setAttribute('aria-hidden', 'true'); d.appendChild(art.cloneNode(true)); front.appendChild(d); return d; };
  const cover = app.card.cover, script = copy(), ring = cover === 'pine' ? copy() : null;
  // only the lettering in one, only the drawing in the other: the paper itself never brightens
  const keep = (n, want) => [...n.querySelector('svg').children].forEach(c => { if (c.tagName !== 'defs' && (c.tagName === 'text') !== want) c.remove(); });
  keep(script, true);
  if (ring) keep(ring, false);
  const pw = front.clientWidth, t0 = performance.now(), ease = u => u * u * (3 - 2 * u), at = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const mask = (n, v) => { n.style.webkitMask = v; n.style.mask = v; n.style.webkitMaskComposite = 'source-in'; n.style.maskComposite = 'intersect'; };
  const from = ring ? 1.1 : 0.7;
  const step = now => {
    const t = (now - t0) / 1000;
    if (ring) {
      const w = at(t, 0.15, 1.75), a = -40 + 470 * ease(w);
      ring.style.opacity = (Math.min(at(w, 0, 0.12), 1 - at(w, 0.82, 1)) * 0.95).toFixed(3);
      mask(ring, `radial-gradient(circle at 50% 38%, #000 ${(pw * 0.36).toFixed(1)}px, transparent ${(pw * 0.4).toFixed(1)}px), conic-gradient(from ${(a - 150).toFixed(1)}deg at 50% 38%, transparent 0deg, rgba(0,0,0,.25) 60deg, #000 140deg, transparent 152deg)`);
    }
    const v = at(t, from, from + 1.35), x = 5 + 120 * ease(v);
    script.style.opacity = (Math.min(at(v, 0, 0.1), 1 - at(v, 0.85, 1)) * 0.95).toFixed(3);
    mask(script, `linear-gradient(100deg, transparent ${(x - 48).toFixed(1)}%, rgba(0,0,0,.3) ${(x - 30).toFixed(1)}%, #000 ${(x - 8).toFixed(1)}%, transparent ${x.toFixed(1)}%)`);
    if (v < 1 && front.contains(script)) shining = requestAnimationFrame(step);
    else front.querySelectorAll('.cv-shine').forEach(n => n.remove());
  };
  shining = requestAnimationFrame(step);
}

// Sending: a copy of the card flies up into the night and becomes a star. The card itself stays.
export async function toTheSky() {
  if (prefersReducedMotion()) return;
  if ($('gc').classList.contains('is-open')) { closeCard(); await wait(560); }
  const r = $('gcFront').getBoundingClientRect();
  if (!r.width) return;
  const ghost = document.createElement('div');
  ghost.className = 'sky-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.innerHTML = $('gcFront').innerHTML;
  Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.appendChild(ghost);
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const sx = window.innerWidth * (0.28 + Math.random() * 0.44), sy = Math.max(70, window.innerHeight * 0.1);
  const tx = sx - cx, ty = sy - cy, turn = tx > 0 ? 16 : -16;
  noiseBurst({ dur: 0.9, f0: 400, f1: 2600, q: 0.6, vol: 0.05 });
  const a = ghost.animate([
    { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
    { transform: `translate(${tx * 0.1}px, 18px) scale(.9) rotate(${-turn / 4}deg)`, opacity: 1, offset: 0.2 },
    { transform: `translate(${tx}px, ${ty}px) scale(.03) rotate(${turn}deg)`, opacity: 0.6 }
  ], { duration: 1000, easing: 'cubic-bezier(.55,.05,.2,1)', fill: 'forwards' });
  await a.finished;
  ghost.remove();
  const star = document.createElement('div');
  star.className = 'sky-star';
  star.setAttribute('aria-hidden', 'true');
  Object.assign(star.style, { left: `${sx}px`, top: `${sy}px` });
  document.body.appendChild(star);
  tone(1318.51, { dur: 1.2, vol: 0.04 }); tone(1975.53, { delay: 0.08, dur: 1.4, vol: 0.022 });
  buzz(12);
  setTimeout(() => star.remove(), 3200);
  await wait(550);                    // a moment to see it shine before the sheet comes up
}
