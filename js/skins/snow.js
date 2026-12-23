// Snow that keeps falling over a winter page: far, middle and near flakes on one slow wind.
// Draws only while the page can be seen; stands still for people who prefer less motion.

import { prefersReducedMotion, lite } from '../core/env.js';

const W = 540, H = 960;
const live = new Map();       // canvas → flakes
let raf = 0;
let last = 0;
const seen = 'IntersectionObserver' in window ? new IntersectionObserver(list => { list.forEach(e => { const s = live.get(e.target); if (s) s.on = e.isIntersecting; }); kick(); }) : null;

const flakes = () => Array.from({ length: 96 }, (_, i) => {
  const z = i < 56 ? 0 : i < 88 ? 1 : 2, r = Math.random;
  return { x: r() * 600 - 30, y: r() * 980 - 10, r: [1.6, 3.4, 8.5][z] * (0.7 + r() * 0.6), v: [26, 46, 84][z] * (0.8 + r() * 0.4), p: r() * 7, a: [0.75, 0.95, 0.5][z], z, star: z === 1 && i % 3 === 0 };
});
function star(g, r) {
  for (let i = 0; i < 6; i += 1) {
    g.rotate(Math.PI / 3);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); g.moveTo(0, -r * 0.55); g.lineTo(r * 0.3, -r * 0.82); g.moveTo(0, -r * 0.55); g.lineTo(-r * 0.3, -r * 0.82); g.stroke();
  }
}
function paint(c, list, dt, now) {
  const g = c.getContext('2d'), wind = Math.sin(now / 5200) * 16 + 8;
  g.clearRect(0, 0, W, H);
  g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 1.3; g.lineCap = 'round';
  list.forEach(f => {
    f.y += f.v * dt; f.x += (wind * (0.4 + f.z * 0.4) + Math.sin(now / 900 + f.p) * 9) * dt;
    if (f.y > H + 12) { f.y = -12; f.x = Math.random() * 600 - 30; }
    if (f.x > W + 30) f.x = -28; else if (f.x < -30) f.x = W + 28;
    g.globalAlpha = f.a;
    if (f.star) { g.save(); g.translate(f.x, f.y); g.rotate(now / 4000 + f.p); star(g, f.r * 2); g.restore(); return; }
    if (f.z === 2) { const q = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; }
    g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); g.fill();
    g.fillStyle = '#fff';
  });
  g.globalAlpha = 1;
}
function tick(now) {
  raf = 0;
  if (lite && now - last < 46) { raf = requestAnimationFrame(tick); return; }
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  let any = false;
  live.forEach((s, c) => {
    if (!c.isConnected) { stopSnow(c); return; }
    if (s.on && !c.hidden) { any = true; paint(c, s.list, dt, now); }
  });
  if (any) raf = requestAnimationFrame(tick);
}
function kick() {
  if (raf || prefersReducedMotion() || document.hidden) return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange', kick);

export function startSnow(c) {
  if (live.has(c)) return;
  c.width = W; c.height = H;
  const s = { list: flakes(), on: true };
  live.set(c, s);
  paint(c, s.list, 0, performance.now());
  if (seen) seen.observe(c);
  kick();
}
export function stopSnow(c) { live.delete(c); if (seen) seen.unobserve(c); }
