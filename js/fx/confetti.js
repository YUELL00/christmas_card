// Paper scraps and confetti, drawn on one full-screen canvas above everything.

import { $ } from '../core/dom.js';
import { prefersReducedMotion } from '../core/env.js';

const fxCanvas = $('fxCanvas');
const fxCtx = fxCanvas.getContext('2d');
let fxParts = [];
let fxRaf = 0;
let fxLast = 0;
function fxResize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  fxCanvas.width = Math.round(window.innerWidth * dpr);
  fxCanvas.height = Math.round(window.innerHeight * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function fxSpawn(part) {
  fxParts.push(Object.assign({
    x: 0, y: 0, vx: 0, vy: 0, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
    w: 8, h: 5, color: '#c4373a', g: 900, drag: 0, life: 2, age: 0, delay: 0, flip: 4 + Math.random() * 6
  }, part));
  if (!fxRaf) { fxLast = performance.now(); fxRaf = requestAnimationFrame(fxStep); }
}
function fxStep(now) {
  const dt = Math.min(0.05, (now - fxLast) / 1000);
  fxLast = now;
  fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  fxParts = fxParts.filter(p => {
    if (p.delay > 0) { p.delay -= dt; return true; }
    p.age += dt;
    if (p.age > p.life || p.y > window.innerHeight + 40) return false;
    p.vy += p.g * dt;
    p.vx -= p.vx * p.drag * dt;
    p.vy -= p.vy * p.drag * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    const fade = Math.min(1, (p.life - p.age) / (p.life * 0.25));
    if (p.flutter) p.vx += Math.sin(p.age * p.flutter + p.ph) * 260 * dt;     // paper rocks side to side as it falls
    fxCtx.save();
    fxCtx.globalAlpha = Math.max(0, fade) * (p.twinkle ? 0.45 + 0.55 * Math.abs(Math.sin(p.age * p.twinkle + p.ph)) : 1);
    fxCtx.translate(p.x, p.y);
    fxCtx.rotate(p.rot);
    if (p.kind === 'glint') drawGlint(p);
    else if (p.kind === 'dot') { fxCtx.fillStyle = p.color; fxCtx.beginPath(); fxCtx.arc(0, 0, p.w, 0, 6.29); fxCtx.fill(); }
    else {
      // a piece of paper turning over: narrower edge-on, and its back a shade darker
      const c = Math.cos(p.age * p.flip + p.ph);
      fxCtx.fillStyle = c < 0 && p.back ? p.back : p.color;
      fxCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.max(0.12, Math.abs(c)));
    }
    fxCtx.restore();
    return true;
  });
  if (fxParts.length) fxRaf = requestAnimationFrame(fxStep);
  else { fxRaf = 0; fxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight); }
}

function drawGlint(p) {
  const r = p.w, k = r * 0.24;
  fxCtx.fillStyle = p.color;
  fxCtx.shadowColor = p.color; fxCtx.shadowBlur = r * 1.6;
  fxCtx.beginPath();
  fxCtx.moveTo(0, -r); fxCtx.quadraticCurveTo(k, -k, r, 0); fxCtx.quadraticCurveTo(k, k, 0, r);
  fxCtx.quadraticCurveTo(-k, k, -r, 0); fxCtx.quadraticCurveTo(-k, -k, 0, -r);
  fxCtx.fill();
}

// Little kraft-paper scraps fly off in the direction the strip is torn.
export function paperBurst(sticker, dir) {
  if (prefersReducedMotion()) return;
  const r = sticker.getBoundingClientRect();
  const colors = ['#b98c60', '#a67a50', '#c9a077', '#8f6a44'];
  for (let i = 0; i < 14; i += 1) {
    fxSpawn({
      x: r.left + Math.random() * r.width,
      y: r.top + r.height * (0.2 + Math.random() * 0.6),
      vx: dir * (120 + Math.random() * 380), vy: -(60 + Math.random() * 280),
      w: 5 + Math.random() * 7, h: 3 + Math.random() * 4,
      color: colors[i % colors.length], g: 1100, drag: 1, life: 0.7 + Math.random() * 0.5
    });
  }
}

const PAPER = [['#c3353a', '#8e2226'], ['#17634c', '#0f4434'], ['#e0aa38', '#a8781c'], ['#fffaf0', '#d9cfbd'], ['#ef8088', '#b9545c'], ['#f4cf74', '#c39a3e']];
const GOLD = ['#ffe6a6', '#f6cd6a', '#fff4d6'];
const pickOf = a => a[(Math.random() * a.length) | 0];

// A few pieces of coloured paper coming down from above, once: the whole tree has been uncovered, a rare
// keyword has been drawn. (Finishing a card has light and golden snow instead: fx/celebrate.js.)
export function paperFall(count = 34) {
  if (prefersReducedMotion()) return;
  const W = window.innerWidth;
  for (let i = 0; i < count; i += 1) {
    const [color, back] = pickOf(PAPER), glint = i % 4 === 0;
    fxSpawn({
      kind: glint ? 'glint' : 'paper', x: W * (0.04 + 0.92 * Math.random()), y: -16 - Math.random() * 40, vx: (Math.random() - 0.5) * 50, vy: 70 + Math.random() * 70,
      w: glint ? 2.5 + Math.random() * 3 : 7 + Math.random() * 6, h: 5 + Math.random() * 4, color: glint ? pickOf(GOLD) : color, back,
      g: 70, drag: 0.45, flutter: 1.5 + Math.random() * 2, twinkle: glint ? 5 + Math.random() * 6 : 0, ph: Math.random() * 6.28,
      flip: 3 + Math.random() * 4, vr: (Math.random() - 0.5) * 4, life: 5 + Math.random() * 1.6, delay: Math.random() * 1.6
    });
  }
}

// Snow shaken off something (the home page's button, home/drift.js): round white crumbs.
export function crumble(x, y, w, count = 16) {
  if (prefersReducedMotion()) return;
  for (let i = 0; i < count; i += 1) {
    const r = 1.6 + Math.random() * 2.6;
    fxSpawn({ kind: 'dot', x: x + Math.random() * w, y: y - Math.random() * 5, vx: (Math.random() - 0.5) * 60, vy: 10 + Math.random() * 50, w: r, h: r, color: '#ffffff', g: 520, drag: 0.8, life: 0.6 + Math.random() * 0.4 });
  }
}

window.addEventListener('resize', fxResize, { passive: true });
fxResize();
