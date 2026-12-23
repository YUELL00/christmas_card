// Snow gathers on the home page's button while nobody is in a hurry: a thin, uneven cap that takes about
// a minute to grow, and falls off when the button is pressed.

import { crumble } from '../fx/confetti.js';
import { prefersReducedMotion } from '../core/env.js';

const STEP = 5, MOST = 8, PAD = 12;      // px between columns, the deepest it gets, room above the edge

export function snowOn(button, isUp) {
  if (prefersReducedMotion()) return;
  const c = document.createElement('canvas');
  c.className = 'snow-cap';
  c.setAttribute('aria-hidden', 'true');
  button.appendChild(c);
  let w = 0, r = 0, h = [], most = [];
  function size() {
    if (button.clientWidth === w) return;
    w = button.clientWidth;
    r = button.clientHeight / 2;
    const n = Math.floor(w / STEP) + 1, old = h;
    // it lies where the edge is flat enough: thinner towards the round ends
    most = Array.from({ length: n }, (_, i) => { const x = Math.min(i * STEP, w - i * STEP), k = Math.min(1, Math.max(0, (x - r * 0.34) / (r * 1.1))); return MOST * k * k * (3 - 2 * k) * (0.72 + 0.28 * Math.sin(i * 0.61) * Math.sin(i * 0.23 + 1)); });
    h = most.map((m, i) => Math.min(m, old[i] || 0));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(w * dpr); c.height = Math.round((PAD + r) * dpr);
    c.style.height = `${PAD + r}px`;
    c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  // the button's own upper edge at x
  const edge = x => { const d = Math.min(x, w - x); return PAD + (d < r ? r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2)) : 0); };
  function draw() {
    const g = c.getContext('2d');
    g.clearRect(0, 0, w, PAD + r);
    const on = h.map((v, i) => [i * STEP, v]).filter(p => p[1] > 0.12);
    if (on.length < 3) return;
    const top = on.map(([x, v]) => [x, edge(x) - v]), low = on.map(([x, v]) => [x, edge(x) + Math.min(2.4, v * 0.35)]).reverse();
    g.beginPath();
    g.moveTo(low[low.length - 1][0], low[low.length - 1][1]);
    for (let i = 0; i < top.length - 1; i += 1) g.quadraticCurveTo(top[i][0], top[i][1], (top[i][0] + top[i + 1][0]) / 2, (top[i][1] + top[i + 1][1]) / 2);
    g.lineTo(low[0][0], low[0][1]);
    for (let i = 0; i < low.length - 1; i += 1) g.quadraticCurveTo(low[i][0], low[i][1] + (i % 2 ? 0.8 : 0), (low[i][0] + low[i + 1][0]) / 2, (low[i][1] + low[i + 1][1]) / 2);
    g.closePath();
    g.shadowColor = 'rgba(70,80,96,.35)'; g.shadowBlur = 2.5; g.shadowOffsetY = 1.2;
    g.fillStyle = '#fff'; g.fill();
  }
  setInterval(() => {
    if (document.hidden || !isUp() || !button.clientWidth) return;
    size();
    let grew = false;
    for (let k = 0; k < 3; k += 1) {
      const i = Math.floor(Math.random() * h.length), near = ((h[i - 1] || 0) + (h[i + 1] || 0)) / 2;
      if (h[i] < most[i] && h[i] < near + 1.6) { h[i] = Math.min(most[i], h[i] + Math.max(0.12, most[i] * 0.07)); grew = true; }
    }
    if (grew) draw();
  }, 160);
  button.addEventListener('pointerdown', () => {
    const deep = Math.max(0, ...h);
    if (deep < 1.5) return;
    const b = button.getBoundingClientRect();
    crumble(b.left + r * 0.6, b.top, b.width - r * 1.2, 12 + Math.round(deep * 3));
    h = h.map(() => 0);
    draw();
  });
}
