// The festive room behind the share pictures: deep pine green, warm out-of-focus lights, a string of
// fairy lights across the top, snow. Shared by the card's share image and the wish list.

import { mulberry32 } from '../core/util.js';

const glow = (ctx, x, y, r, col) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
};

export function festiveRoom(ctx, W, H, seed = 7) {
  const rnd = mulberry32(seed);
  const bg = ctx.createRadialGradient(W / 2, H * 0.42, 80, W / 2, H * 0.5, H * 0.8);
  bg.addColorStop(0, '#24573f'); bg.addColorStop(0.55, '#143826'); bg.addColorStop(1, '#0a1f15');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  // bokeh: soft discs of warm light, a few red and green, at different depths
  const cols = ['255,214,140', '255,196,110', '255,232,190', '232,90,80', '255,214,140', '150,210,140'];
  for (let i = 0; i < 46; i += 1) {
    const x = rnd() * W, y = rnd() * H, r = 18 + rnd() * rnd() * 110, a = 0.06 + rnd() * 0.16, c = cols[i % cols.length];
    const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(0.85, `rgba(${c},${a * 0.8})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  glow(ctx, W / 2, H * 0.4, W * 0.75, 'rgba(255,220,160,.13)');
}

// fairy lights hung in swags from the top edge; returns nothing, draws wire and glowing bulbs
export function fairyLights(ctx, W, y0, swags = 3, seed = 3) {
  const rnd = mulberry32(seed);
  const cols = ['#ffd77a', '#ff8a6b', '#fff1c4', '#9fe0a0', '#ffd77a', '#ffb3c0'];
  const span = W / swags;
  ctx.save();
  ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(20,30,22,.85)';
  const pts = [];
  for (let k = 0; k < swags; k += 1) {
    const x0 = k * span - 20, x1 = (k + 1) * span + 20, sag = 70 + rnd() * 30;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, y0 + sag * 2, x1, y0); ctx.stroke();
    for (let i = 1; i < 8; i += 1) {
      const t = i / 8, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + x1) / 2 + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag * 2) + t * t * y0;
      pts.push([x, y, cols[(k * 7 + i) % cols.length]]);
    }
  }
  for (const [x, y, c] of pts) {
    glow(ctx, x, y + 16, 46, c.replace('#', '') && `${c}55`);
    ctx.fillStyle = '#1d2a20'; ctx.fillRect(x - 4, y - 2, 8, 9);
    const g = ctx.createRadialGradient(x - 3, y + 12, 1, x, y + 16, 11);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, c); g.addColorStop(1, c);
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y + 17, 7.5, 11, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function snowfall(ctx, W, H, count, rMin, rMax, aMin, aMax, seed = 11) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < count; i += 1) {
    const x = rnd() * W, y = rnd() * H, r = rMin + rnd() * (rMax - rMin), a = aMin + rnd() * (aMax - aMin);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.5, `rgba(255,255,255,${a * 0.75})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}
