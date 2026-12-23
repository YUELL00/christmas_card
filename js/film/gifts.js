// The part of the film (film.js) where the presents are unwrapped, all at once: they lift off the page
// into a grid, the bows come undone, the paper is torn away, what was inside springs out with its name
// (and note, when there is room), and everything goes back to its place on the page, unwrapped. A quick
// show, not the real unwrapping: nothing is marked as opened. Everything on screen is a function of the
// time (render).
//
// The pictures are drawn when this part begins and dropped when it is over (phones are short of canvas
// memory). Only the wrapped presents are drawn again, and only while the bows are coming undone.

import { app } from '../core/state.js';
import { giftById, giftSrc } from '../data/gifts.js';
import { stickerSrc } from '../data/stickers.js';
import { loadImage } from '../gift/images.js';
import { giftPicture, isCoupon, isPolaroid } from '../gift/special.js';
import { drawGift, drawPaper, drawStickers, boxLayout } from '../gift/draw.js';
import { bowTailEnd, bowSize } from '../gift/ribbon.js';
import { tagText } from '../gift/model.js';
import { noiseBurst, sfx, buzz } from '../fx/audio.js';

const clamp = v => Math.max(0, Math.min(1, v));
const smooth = u => u * u * (3 - 2 * u);
const back = u => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;      // overshoots a little
const mix = (a, b, u) => a + (b - a) * u;
const during = (t, a, b) => clamp((t - a) / (b - a));
const el = (cls, parent) => { const n = document.createElement('div'); n.className = cls; if (parent) parent.appendChild(n); return n; };
const DPR = () => Math.min(2, window.devicePixelRatio || 1);
function surface(cls, parent, w, h) {
  const c = document.createElement('canvas'), d = DPR();
  c.className = cls;
  c.width = Math.ceil(w * d); c.height = Math.ceil(h * d);
  c.style.width = `${w}px`; c.style.height = `${h}px`;
  parent.appendChild(c);
  const x = c.getContext('2d');
  x.scale(d, d);
  return [c, x];
}

// Where the presents stand: as many columns as give the biggest boxes; a last short row is centred.
function grid(n, W, H) {
  let best = null;
  for (let cols = 1; cols <= n; cols += 1) {
    const rows = Math.ceil(n / cols), w = Math.min(W / cols, 340), h = Math.min(H / rows, 460);
    const note = w >= 150 && h >= 230, label = note ? 82 : 34;
    const size = Math.min(w * 0.74, (h - label) * 0.78);
    const score = note ? size * 1.15 : size;      // (rather a little smaller and with the notes)
    if (!best || score > best.score) best = { cols, rows, w, h, note, label, size, score };
  }
  return best;
}

// boxes: the gifts on the film's letter page; start: when they lift; ring: the film's chime
export function giftAct(root, boxes, { start, cy, ring }) {
  const cx = window.innerWidth / 2;      // the middle of the window, wherever the card stands
  const list = boxes.map(b => ({ b, g: app.gifts[Number(b.dataset.index)] })).filter(q => q.g);
  const n = list.length, total = n ? 3.6 + 0.12 * n : 0;
  list.forEach(({ g }) => { loadImage(giftSrc(g.item)); giftPicture(g); g.stickers.forEach(s => loadImage(stickerSrc(s.id))); });

  const shroud = n ? el('film-shroud', root) : null;
  const layer = n ? el('film-acts', root) : null;
  let built = false, done = false;

  // ---------------- one present's pictures ----------------
  function build(q, i, at_) {
    const { g, b } = q;
    const inRow = i - (i % at_.cols), count = Math.min(at_.cols, n - inRow);
    const px0 = (i % at_.cols - (count - 1) / 2) * at_.w, py0 = (Math.floor(i / at_.cols) - (at_.rows - 1) / 2) * at_.h - at_.label / 2;
    const box = boxLayout(at_.size, at_.size, g, 1, 0.5);
    const act = el('film-act', layer);
    act.style.left = `${cx}px`; act.style.top = `${cy}px`;
    const glow = el('film-act-glow', act);
    glow.style.cssText = `width:${box.s * 2.6}px;height:${box.s * 2.6}px`;

    // what is inside
    const img = giftPicture(g), own = isCoupon(g) || isPolaroid(g), fit = own ? 1.16 : 1;
    let inner = null, iw = box.w;
    if (img) {
      const k = Math.min(box.w * fit / img.width, box.h * fit / img.height);
      iw = img.width * k;
      const [c, x] = surface('film-act-gift', act, iw, img.height * k);
      x.drawImage(img, 0, 0, iw, img.height * k);
      inner = c;
    }

    // the paper, cut into three along two ragged slanting lines
    const local = { x: 0, y: 0, w: box.w, h: box.h, s: box.s };
    const paper = document.createElement('canvas'), d = DPR();
    paper.width = Math.ceil(box.w * d); paper.height = Math.ceil(box.h * d);
    const px = paper.getContext('2d');
    px.scale(d, d);
    drawPaper(px, g, local);
    drawStickers(px, g, local);
    const ragged = (y0, y1) => Array.from({ length: 15 }, (_, i) => [box.w * i / 14, box.h * mix(y0, y1, i / 14) + (i % 2 ? 1 : -1) * box.s * (0.008 + (i * 7 % 5) * 0.004)]);
    const a = ragged(0.42, 0.22), z = ragged(0.8, 0.6);
    const shapes = [
      [[0, 0], [box.w, 0], ...a.slice().reverse()],
      [...a, ...z.slice().reverse()],
      [...z, [box.w, box.h], [0, box.h]]
    ];
    const pieces = shapes.map(pts => {
      const [c, x] = surface('film-act-piece', act, box.w, box.h);
      x.drawImage(paper, 0, 0, box.w, box.h);
      c.style.clipPath = `polygon(${pts.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`;
      return c;
    });
    paper.width = paper.height = 0;

    // the wrapped present, with room round it for the bow being pulled
    const W = box.w * 2.2, H = box.h * 1.9, at = { ...box, x: (W - box.w) / 2, y: (H - box.h) / 2 };
    const [wrap, wx] = surface('film-act-wrap', act, W, H);
    const tag = tagText();
    let drawn = null;
    const untie = (u, off) => {
      const key = `${u.toFixed(2)} ${off.toFixed(2)}`;
      if (key === drawn) return;
      drawn = key;
      const rest = bowTailEnd(at, g.ribbon), s = bowSize(at);
      wx.clearRect(0, 0, W, H);
      drawGift(wx, g, at, { u, off, tag, pull: u > 0 ? { x: rest.x + s * 1.5 * u, y: rest.y + s * 0.8 * u } : null });
    };
    untie(0, 0);

    const label = el('film-got', act);
    label.style.top = `${box.h / 2 + 8}px`;
    label.style.width = `${at_.w - 12}px`;
    const name = el('film-got-name', label);
    name.textContent = (own ? '' : g.name.trim()) || giftById(g.item).name;
    const note = g.note.trim();
    if (at_.note && note && !isCoupon(g)) el('film-got-note', label).textContent = note;

    // what stays on the page once it is unwrapped
    const got = document.createElement('canvas');
    got.className = 'film-opened';
    if (img) {
      got.width = Math.ceil(b.offsetWidth * 0.76 * d); got.height = Math.ceil(got.width * img.height / img.width);
      got.getContext('2d').drawImage(img, 0, 0, got.width, got.height);
    }
    b.appendChild(got);

    // where it lies on the page, as the camera sees it now
    const r = b.getBoundingClientRect();
    const slot = { x: px0, y: py0, dx: r.left + r.width / 2 - cx, dy: r.top + r.height / 2 - cy, k: r.width / box.w, back: r.width * 0.76 / iw };
    return { act, glow, inner, pieces, wrap, untie, label, got, box, slot };
  }
  function drop(q) {
    if (!q.v) return;
    q.v.act.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; });
    q.v.act.remove();
    q.v = null;
  }

  // ---------------- the time of it ----------------
  // t: seconds since they lifted; i: which present (each a hair after the one before)
  function frame(q, t, i) {
    const v = q.v, { box, slot } = v, d = i * 0.05;
    const lift = smooth(during(t, d, d + 0.55)), home = smooth(during(t, total - 0.65, total - 0.12));
    const x = mix(mix(slot.dx, slot.x, lift), slot.dx, home), y = mix(mix(slot.dy, slot.y, lift), slot.dy, home);
    const k = home > 0 ? mix(1, slot.back, home) : mix(slot.k, 1, lift);
    v.act.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${k.toFixed(4)})`;
    v.act.style.opacity = Math.min(during(t, d, d + 0.2), 1 - during(t, total - 0.18, total)).toFixed(3);

    const torn = t >= 1.3 + d;
    if (!torn) {
      v.untie(Math.round(smooth(during(t, 0.7 + d, 1.1 + d)) * 8) / 8, Math.round(during(t, 1.1 + d, 1.3 + d) * 5) / 5);
      v.wrap.style.transform = `translate(-50%,-50%) rotate(${(2.6 * Math.sin(during(t, 0.55 + d, 0.9 + d) * Math.PI * 4)).toFixed(2)}deg)`;
    }
    v.wrap.style.opacity = torn ? '0' : '1';

    // the three strips fly off together
    [[-1, -0.5, -18], [1, -0.1, 14], [-0.4, 0.8, -12]].forEach(([sx, sy, turn], k2) => {
      const p = during(t, 1.3 + d + k2 * 0.05, 1.75 + d + k2 * 0.05), f = p * p * 0.5 + p * 0.5, piece = v.pieces[k2];
      piece.style.opacity = torn ? (1 - during(p, 0.45, 1)).toFixed(3) : '0';
      piece.style.transform = `translate(-50%,-50%) translate(${(sx * box.w * 0.6 * f).toFixed(1)}px,${(sy * box.h * 0.45 * f + box.h * 0.2 * p * p).toFixed(1)}px) rotate(${(turn * f).toFixed(2)}deg)`;
    });

    if (v.inner) {
      v.inner.style.opacity = torn ? '1' : '0';
      v.inner.style.transform = `translate(-50%,-50%) scale(${(0.84 + 0.16 * back(during(t, 1.4 + d, 1.95 + d))).toFixed(4)})`;
    }
    v.glow.style.opacity = (smooth(during(t, 1.2 + d, 1.7 + d)) * (1 - home)).toFixed(3);
    const said = smooth(during(t, 1.65 + d, 2 + d));
    v.label.style.opacity = (said * (1 - during(t, total - 0.8, total - 0.65))).toFixed(3);
    v.label.style.transform = `translate(-50%,${((1 - said) * 12).toFixed(1)}px)`;

    q.b.firstElementChild.style.opacity = (1 - during(t, d, d + 0.3)).toFixed(3);
    v.got.style.opacity = during(t, total - 0.22, total - 0.05).toFixed(3);
  }

  function render(t) {
    if (!n || done) return;
    const u = t - start;
    shroud.style.opacity = Math.min(smooth(during(u, 0, 0.4)), 1 - smooth(during(u, total - 0.5, total))).toFixed(3);
    if (u <= 0) return;
    if (!built) {
      built = true;
      const at_ = grid(n, Math.min(window.innerWidth, 1100) - 16, window.innerHeight * 0.82);
      // (all measured before anything on the page moves)
      list.forEach((q, i) => { q.v = build(q, i, at_); });
    }
    list.forEach((q, i) => frame(q, Math.min(u, total), i));
    if (u >= total) { list.forEach(drop); done = true; }
  }

  const at = s => start + s;
  const cues = n ? [
    [at(0.05), () => noiseBurst({ dur: 0.3, f0: 900, f1: 1900, q: 0.6, vol: 0.11 })],
    ...[0.75, 0.88, 1.01].map((s, k) => [at(s), () => sfx.satin(0.3 + k * 0.3)]),
    [at(1.15), () => { noiseBurst({ dur: 0.35, f0: 1400, f1: 300, q: 0.5, vol: 0.14 }); buzz(10); }],
    ...[1.33, 1.41, 1.49].map((s, k) => [at(s), () => { noiseBurst({ dur: 0.26, f0: 4400 - k * 500, f1: 900, q: 0.7, vol: 0.34, room: 0.1 }); buzz(9); }]),
    ...[0, 2, 4].map((note, k) => [at(1.65 + k * 0.1), () => ring(() => sfx.note(note + 2), 0.2)])
  ] : [];

  return { total, render, cues };
}
