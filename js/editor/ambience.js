// The editor's atmosphere: light snow falling behind the card, and two wide warm lights
// that breathe slowly, as if somewhere behind the card a string of fairy lights were on.
// Quiet on purpose: it must never compete with the card.

import { appShell, $ } from '../core/dom.js';
import { prefersReducedMotion } from '../core/env.js';
import { breeze } from '../fx/wind.js';

const canvas = document.createElement('canvas');
canvas.className = 'ed-sky';
canvas.setAttribute('aria-hidden', 'true');
appShell.prepend(canvas);
const g = canvas.getContext('2d');
const still = prefersReducedMotion();
const rnd = (a, b) => a + Math.random() * (b - a);
let W = 0, H = 0, flakes = [], lights = [], raf = 0, last = 0, clock = 0;

function sprite(r, stops) {
  const c = document.createElement('canvas'), s = Math.ceil(r * 2 + 2);
  c.width = c.height = s;
  const x = c.getContext('2d'), gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, r);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  x.fillStyle = gr; x.fillRect(0, 0, s, s);
  return c;
}
// soft and white, no outline: on the pale stage it is felt more than seen
const FLAKE = sprite(12, [[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]);
const GLOW = sprite(120, [[0, 'rgba(255,226,166,.42)'], [0.55, 'rgba(255,226,166,.13)'], [1, 'rgba(255,226,166,0)']]);

function resize() {
  W = canvas.clientWidth; H = canvas.clientHeight;
  if (!W || !H) return;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  flakes = Array.from({ length: Math.round(Math.min(70, W * H / 7000)) }, () => flake(true));
  const spots = [[0.04, 0.16], [0.98, 0.62]];
  lights = spots.map(([x, y]) => ({ x: x * W, y: y * H, r: rnd(150, 200), ph: rnd(0, 6.28), f: rnd(0.25, 0.5), dx: rnd(-6, 6) }));
}
function flake(anywhere) {
  const z = rnd(0.2, 1);
  return { z, x: rnd(-10, W + 10), y: anywhere ? rnd(-10, H) : rnd(-30, -6), r: 2.2 + z * 3.6, vy: 12 + z * 26, ph: rnd(0, 6.28), f: rnd(0.4, 1), a: 0.35 + z * 0.55 };
}
function frame(dt) {
  g.clearRect(0, 0, W, H);
  for (const l of lights) {                       // breathing slowly, never off
    g.globalAlpha = 0.55 + 0.45 * Math.sin(clock * l.f + l.ph);
    const d = l.r * 2;
    g.drawImage(GLOW, l.x + Math.sin(clock * 0.1 + l.ph) * l.dx - l.r, l.y - l.r, d, d);
  }
  const wind = 6 * Math.sin(clock * 0.08) + 3 * Math.sin(clock * 0.21) + breeze();
  for (const p of flakes) {
    p.y += p.vy * dt;
    p.x += (wind * p.z + Math.sin(clock * p.f + p.ph) * 7 * p.z) * dt;
    if (p.y > H + 10 || p.x < -20 || p.x > W + 20) Object.assign(p, flake(false));
    g.globalAlpha = p.a;
    const d = p.r * 2.4;
    g.drawImage(FLAKE, p.x - d / 2, p.y - d / 2, d, d);
  }
}
const active = () => !document.hidden && !appShell.classList.contains('is-home') && !appShell.classList.contains('has-card-view') && !appShell.classList.contains('is-result-mode');
function step(now) {
  raf = 0;
  if (!active()) return;
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now; clock += dt;
  if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
  frame(dt);
  raf = requestAnimationFrame(step);
}
function wake() {
  if (raf || !active()) return;
  if (!W) resize();
  if (still) { clock = 4; frame(0); return; }
  last = performance.now();
  raf = requestAnimationFrame(step);
}
new MutationObserver(wake).observe(appShell, { attributes: true, attributeFilter: ['class'] });
document.addEventListener('visibilitychange', wake);
window.addEventListener('resize', () => { W = 0; wake(); }, { passive: true });
setTimeout(wake, 300);
