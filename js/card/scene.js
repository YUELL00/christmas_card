// The pages' painted pieces, shared by the letter page (card/covers.js), the tree page (index.html,
// generated once from here) and the share image: snow drifts, the frame, gold sparkles.
// Each returns a standalone <svg> string; ids are numbered so several can live on one page.

import { mulberry32 } from '../core/util.js';

const f = n => Math.round(n * 10) / 10;
let made = 0;

// Soft drifts of snow for the foot of a page: a far bank in cool shadow, a near one lit warm, a
// few glints. Painted edges (a little displacement), fading out upwards into the paper.
export function snowSceneSVG({ id: base = 'sc', w = 1000, h = 400, seed = 7 } = {}) {
  const rnd = mulberry32(seed);
  const id = `${base}${(made += 1)}`;
  const W = w, H = h;
  const bank = (y, amp, n, phase) => {
    let d = `M0 ${H}L0 ${f(y)}`;
    for (let i = 0; i <= 24; i += 1) {
      const x = W * i / 24, t = i / 24;
      d += `L${f(x)} ${f(y - Math.sin(t * Math.PI * n + phase) * amp - Math.sin(t * Math.PI * n * 2.3 + phase * 2) * amp * 0.25)}`;
    }
    return `${d}L${W} ${H}Z`;
  };
  let glints = '';
  for (let i = 0; i < 26; i += 1) glints += `<circle cx="${f(rnd() * W)}" cy="${f(H * (0.55 + rnd() * 0.4))}" r="${f(0.8 + rnd() * 1.8)}" fill="${rnd() > 0.6 ? '#f3d58a' : '#ffffff'}" opacity="${f(0.5 + rnd() * 0.5)}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="${id}-back" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe6ee"/><stop offset=".4" stop-color="#eef1f3"/><stop offset="1" stop-color="#f7f6f2"/></linearGradient>
    <linearGradient id="${id}-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6ecf2"/><stop offset=".22" stop-color="#fbfbf8"/><stop offset="1" stop-color="#fffdf8"/></linearGradient>
    <filter id="${id}-paint" x="-5%" y="-10%" width="110%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".02 .05" numOctaves="2" seed="${seed}"/><feDisplacementMap in="SourceGraphic" scale="7"/></filter>
    <linearGradient id="${id}-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".22" stop-color="#fff" stop-opacity="1"/></linearGradient>
    <mask id="${id}-in"><rect width="${W}" height="${H}" fill="url(#${id}-fade)"/></mask>
  </defs>
  <g mask="url(#${id}-in)">
    <g filter="url(#${id}-paint)">
      <path d="${bank(H * 0.42, H * 0.08, 2.4, 0.7)}" fill="url(#${id}-back)"/>
      <path d="${bank(H * 0.62, H * 0.07, 1.7, 2.3)}" fill="url(#${id}-front)"/>
      <path d="${bank(H * 0.62, H * 0.07, 1.7, 2.3)}" fill="none" stroke="#ffffff" stroke-width="3" opacity=".9"/>
    </g>
    ${glints}
  </g>
</svg>`;
}

// The page's frame: a fine red rule, and inside it a gold one with its corners cut round inwards,
// a small gold star in each. In a 1000 × 1777 box (both pages are 9:16), stretched to the page.
export function frameSVG(cls = '') {
  const W = 1000, H = 1777, a = 38, b = 56, r = 30;
  const inner = `M${b + r} ${b}H${W - b - r}A${r} ${r} 0 0 0 ${W - b} ${b + r}V${H - b - r}A${r} ${r} 0 0 0 ${W - b - r} ${H - b}H${b + r}A${r} ${r} 0 0 0 ${b} ${H - b - r}V${b + r}A${r} ${r} 0 0 0 ${b + r} ${b}Z`;
  const star = (x, y, s) => `<path d="M${x} ${y - s}L${x + s * 0.28} ${y - s * 0.28}L${x + s} ${y}L${x + s * 0.28} ${y + s * 0.28}L${x} ${y + s}L${x - s * 0.28} ${y + s * 0.28}L${x - s} ${y}L${x - s * 0.28} ${y - s * 0.28}Z"/>`;
  return `<svg class="${cls}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
  <rect x="${a}" y="${a}" width="${W - a * 2}" height="${H - a * 2}" rx="8" fill="none" stroke="#a3343a" stroke-opacity=".85" stroke-width="3.2"/>
  <path d="${inner}" fill="none" stroke="#c19a4a" stroke-width="1.8"/>
  <g fill="#c19a4a">${star(b, b, 11)}${star(W - b, b, 11)}${star(b, H - b, 11)}${star(W - b, H - b, 11)}</g>
</svg>`;
}

// a scatter of small gold stars and sparkles for the empty parts of a page (1000 × 1777 box)
export function sparklesSVG(points) {
  return points.map(([x, y, s, o = 0.8]) => `<path d="M${x} ${y - s}C${x + s * 0.12} ${y - s * 0.12} ${x + s * 0.12} ${y - s * 0.12} ${x + s} ${y}C${x + s * 0.12} ${y + s * 0.12} ${x + s * 0.12} ${y + s * 0.12} ${x} ${y + s}C${x - s * 0.12} ${y + s * 0.12} ${x - s * 0.12} ${y + s * 0.12} ${x - s} ${y}C${x - s * 0.12} ${y - s * 0.12} ${x - s * 0.12} ${y - s * 0.12} ${x} ${y - s}Z" fill="#d6aa4a" opacity="${o}"/>`).join('');
}

// the same picture as an Image, for canvases (share pictures)
const cache = new Map();
export function snowSceneImage(opts = {}) {
  const key = JSON.stringify(opts);
  if (!cache.has(key)) {
    cache.set(key, new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(snowSceneSVG(opts))}`;
    }));
  }
  return cache.get(key);
}
