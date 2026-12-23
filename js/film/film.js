// The little film after 完成: one unhurried camera move through the card just made. The room goes
// dark, the cover opens, the kraft paper lets go strip by strip; the page dims and the tree lights up
// from the bottom, line by line, until the star is lit. The letter is written, line after line; then
// the presents are unwrapped, all at once, to show what is inside (film/gifts.js). Then the card
// shuts, exactly where the finished card stands on the page underneath, and the celebration follows
// there (fx/celebrate.js). Eight to nine seconds, plus about four for the
// presents; one thing moves at a time.
//
// It plays to the end whatever is touched; Escape and the phone's back button end it.
// It is only a picture of the card: copies on a layer of their own; nothing of the real card (what is
// torn, opened) is touched. Everything on screen is a function of the time t (render), so the motion is
// smooth at any frame rate; sounds hang on moments (cue).
// And it must run smoothly on any phone: while it plays nothing is drawn again. Every moving part is a
// layer of its own that was painted beforehand, and a frame only moves, turns or fades layers. No filter,
// clip-path or blend mode changes from frame to frame.

import { t as tr } from '../i18n/index.js';
import { $, appShell, poster } from '../core/dom.js';
import { app } from '../core/state.js';
import { toName, fromName } from '../editor/settings.js';
import { enter3D, kickPyr, pyrState, faceData, faceEls, frontIndex } from '../tree/pyramid.js';
import { deckle } from '../reveal/strips.js';
import { musicPlaying, duck } from '../fx/bgm.js';
import { renderGiftRow } from '../gift/pile.js';
import { giftAct } from './gifts.js';
import { posterSnapshot, cv } from '../card/view.js';
import { night as snow } from '../card/night.js';
import { reach } from '../skins/words.js';
import { coverHTML, letterHTML, fitLetter } from '../card/covers.js';
import { sfx, noiseBurst, tone, buzz } from '../fx/audio.js';

const clamp = v => Math.max(0, Math.min(1, v));
const inOut = u => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const inn = u => u * u * u;
const smooth = u => u * u * (3 - 2 * u);
const mix = (a, b, u) => a + (b - a) * u;
const during = (t, a, b) => clamp((t - a) / (b - a));
// a value through keys [[time, value], …], easing in and out of every key
function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    if (t <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], inOut(during(t, keys[i - 1][0], keys[i][0])));
  }
  return keys[keys.length - 1][1];
}
const el = (cls, parent, html = '') => { const n = document.createElement('div'); n.className = cls; n.innerHTML = html; if (parent) parent.appendChild(n); return n; };

let running = null;
const played = new Set();                 // cards already shown this visit
export const filming = () => !!running;
export const quitFilm = () => { if (running) running.quit(); };
export const filmDue = () => !played.has(app.doc.id);

// Step 1, while the tree is still laid out: take the pictures. Returns { play }.
export function prepareFilm() {
  if (running) return null;
  if (frontIndex() !== 0 || pyrState.geo === null || faceEls.canopy[0].stale) enter3D();      // (the front is filled already, unless another side is being worked on)
  const page = posterSnapshot(100);
  if (!pyrState.spring && !pyrState.drag) kickPyr();      // lets the real one go flat again
  const front = faceData[0];
  if (!page || !front || !pyrState.geo) return null;
  page.querySelectorAll('.paper-sticker, .face-dots, .face:not([data-face="0"])').forEach(n => n.remove());
  return { play: opts => play({ page, front, posterW: poster.offsetWidth, ...opts }) };
}

// after: the card is still on its way here (ui/turn.js); the film waits for it, unseen
async function play({ page, front, posterW, onEnd, after = null }) {
  played.add(app.doc.id);
  const { pw, ph } = cv;
  const stageR = $('gcvStage').getBoundingClientRect();
  const H = window.innerHeight;
  const cx = stageR.left + stageR.width / 2, cy = stageR.top + stageR.height / 2;

  // ---------------- the set ----------------
  const root = el('film', null);
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', tr('film.aria'));
  const night = el('film-night', root);
  const lights = el('film-lights', night);
  const lamp = el('film-lamp', root);
  lamp.style.cssText = `left:${cx}px;top:${cy}px;--pw:${pw}px`;
  const cam = el('film-cam', root);
  const book = el('film-book', cam);
  book.style.cssText = `--pw:${pw}px;--ph:${ph}px;--x:${cx - pw / 2}px;--y:${cy - ph / 2}px;perspective-origin:${cx}px ${H * 0.485}px`;
  // the page and the cover are separate layers, each given the whole camera move: browsers get the
  // depth of nested, almost touching planes wrong
  const inside = el('gc-inside film-inside', book, `<div class="gc-page">${letterHTML({ to: toName(), from: fromName(), msg: app.card.msg, gifts: app.gifts.length })}</div>`);
  const cover = el('film-cover', book);
  el('gc-face gc-front', cover, coverHTML(app.card.cover, toName()));
  const leaf = el('gc-face gc-back', cover);
  const scene = el('gc-scene', leaf);
  page.style.transform = `scale(${pw / parseFloat(page.style.width)})`;
  scene.appendChild(page);
  document.body.classList.add('is-filming');
  appShell.classList.add('is-filming');
  root.style.visibility = after ? 'hidden' : '';
  document.body.appendChild(root);

  fitLetter(inside);
  const row = inside.querySelector('.gc-gifts');
  if (row) renderGiftRow(row, row.clientWidth, { interactive: false });
  makeLights(lights);

  // the tree: only its front is in the picture
  const pyrC = page.querySelector('.pyr');
  const f0 = [...pyrC.querySelectorAll('.face')];
  f0.forEach(f => f.classList.add('is-front'));
  pyrC.classList.add('is-flat');

  // It goes dark, and lights up again line by line: a dark sheet over the page, and over that the same
  // tree once more, whose lines come in one after another, each with a glow behind it.
  const dim = el('film-dim'), halo = el('film-halo'), bright = pyrC.cloneNode(true);
  const from = pyrC.querySelectorAll('canvas');
  bright.querySelectorAll('canvas').forEach((c, i) => { if (from[i].width > 1) c.getContext('2d').drawImage(from[i], 0, 0); });
  bright.classList.add('film-bright');
  pyrC.after(dim, halo, bright);
  const seen = n => n && getComputedStyle(n).visibility !== 'hidden';
  const at0 = page.getBoundingClientRect(), px = page.offsetWidth / at0.width;
  const lit = [...bright.querySelectorAll('.face-canopy .tree-row, .face-trunk .tree-trunk')].filter(seen)
    .map(n => ({ n, r: n.getBoundingClientRect() })).sort((p, q) => q.r.top - p.r.top);
  lit.forEach(l => {
    const { r } = l;
    l.glow = el('film-glow');
    l.glow.style.cssText = `left:${((r.left - at0.left - r.width * 0.12) * px).toFixed(1)}px;top:${((r.top - at0.top - r.height * 0.7) * px).toFixed(1)}px;width:${(r.width * 1.24 * px).toFixed(1)}px;height:${(r.height * 2.4 * px).toFixed(1)}px`;
    bright.before(l.glow);
  });
  const back = bright.querySelectorAll('.row-art.is-back');         // the drawn tree some looks have behind the words
  const star = bright.querySelector('.apex-star');

  // the paper strips on it, exactly like the real ones
  const bleed = Math.max(6, posterW * 0.02) + reach(), over = Math.max(3, posterW * 0.012);
  const paper = pyrC.cloneNode(false);
  paper.classList.add('film-paper');
  bright.after(paper);
  const strips = front.strips.map((s, i) => {
    const top = Math.min(s.box.top, s.v.top) - over / 2;
    const w = s.v.right - s.v.left + bleed * 2, h = Math.max(s.box.bottom, s.v.bottom) + over / 2 - top;
    return makeStrip(paper, i, s.trunk, s.v.left - bleed, top, w, h);
  });

  // what is written: each line of the letter
  const words = inside.querySelector('.gc-letter-body');
  const text = words.textContent.split('\n');
  words.textContent = '';
  text.forEach(l => writtenLines(words, l));
  const lines = [inside.querySelector('.gc-letter-to'), ...words.children, inside.querySelector('.gc-letter-from')].filter(Boolean);
  const boxes = [...inside.querySelectorAll('.lp-gift')].sort((a, b) => a.offsetLeft - b.offsetLeft);

  // ---------------- the cut ----------------
  const N = Math.max(1, strips.length);
  const gap = Math.min(0.13, 1 / N), STRIP = 1.55, BARE = STRIP + gap * (N - 1) + 0.62;
  const LIT = BARE - 0.12, rowGap = Math.min(0.15, 1.1 / N), STAR = LIT + rowGap * N + 0.05;
  const PAN = STAR + 0.95, WRITE = PAN + 0.5;
  const lineGap = Math.min(0.25, 1.4 / lines.length), WROTE = WRITE + lineGap * (lines.length - 1) + 0.6;

  // with music playing, bells without a pitch; notes only when it is quiet
  const ring = (notes, vol) => { if (musicPlaying()) sfx.jingle(vol); else notes(); };
  // then the presents, one after another; the card holds still meanwhile
  const act = giftAct(root, boxes, { start: WROTE, cy: H * 0.48, ring });
  const DONE = WROTE + act.total, SHUT = act.total ? DONE + 0.3 : WROTE + 0.35, END = SHUT + 1.05;
  // paper and card must be felt over the music
  const L = musicPlaying() ? 1.6 : 1.1;
  const tear = i => {
    noiseBurst({ dur: 0.26, f0: 4600 - (i % 3) * 500, f1: 1000, q: 0.7, vol: 0.34 * L, room: 0.1 });
    noiseBurst({ dur: 0.32, f0: 1300, f1: 420, q: 0.8, vol: 0.17 * L, room: 0.08 });
    noiseBurst({ dur: 0.05, f0: 5200, f1: 3000, q: 1, vol: 0.2 * L, delay: 0.05, room: 0 });
    buzz(9);
  };
  const cues = [
    [0.05, () => duck(true)], [END + 0, () => duck(false)],
    [0.45, () => { noiseBurst({ dur: 0.6, f0: 1500, f1: 500, q: 0.6, vol: 0.15 * L }); if (!musicPlaying()) { tone(523.25, { dur: 1.1, vol: 0.045 }); tone(659.25, { delay: 0.14, dur: 1.1, vol: 0.045 }); } }],
    ...strips.map((s, i) => [STRIP + gap * i + 0.12, () => tear(i)]),
    ...lit.map((r, i) => [LIT + rowGap * i + 0.08, () => ring(() => sfx.note(Math.min(7, i)), 0.2)]),
    [STAR + 0.05, () => { ring(() => { tone(1046.5, { dur: 1.4, vol: 0.05 }); tone(1567.98, { delay: 0.07, dur: 1.6, vol: 0.035 }); }, 0.4); buzz(12); }],
    [PAN, () => noiseBurst({ dur: 0.5, f0: 900, f1: 1900, q: 0.6, vol: 0.1 * L })],
    ...lines.map((l, i) => [WRITE + lineGap * i + 0.05, () => noiseBurst({ dur: 0.3, f0: 3000, f1: 2300, q: 1.6, vol: 0.06 * L, room: 0 })]),
    [SHUT, () => noiseBurst({ dur: 0.6, f0: 600, f1: 1700, q: 0.6, vol: 0.15 * L })],
    [0.75, () => snow.stop()], [SHUT + 0.2, () => snow.start()],      // behind the dark nobody sees it
    [END - 0.1, () => { sfx.thud(); buzz(18); }],
    ...act.cues
  ].sort((a, b) => a[0] - b[0]);

  function render(t) {
    // the camera
    const at = track(t, [[0.45, 0], [1.6, 1], [PAN, 1], [PAN + 0.95, 0], [END, 0]]);
    const s = track(t, [[0, 1], [0.55, 0.95], [1.7, 1.1], [STAR + 0.4, 1.14], [PAN + 0.5, 1.08], [WROTE, 1.11], [DONE, 1.11], [SHUT + 0.6, 1.02], [END, 1]]);
    const ry = track(t, [[0, 0], [0.6, -7], [1.7, 3], [STAR, -2], [PAN + 0.3, -4], [WROTE, 2], [DONE, 2], [SHUT + 0.3, 4], [END, 0]]);
    const rx = track(t, [[0, 0], [0.6, 4], [1.7, 2], [STAR, 0], [WROTE, 2], [DONE, 2], [END, 0]]);
    const dy = track(t, [[0, 0], [1.5, 1], [SHUT, 1], [END, 0]]) * (H * 0.485 - cy);
    const open = t < SHUT ? inOut(during(t, 0.45, 1.65)) : 1 - inOut(during(t, SHUT + 0.02, END - 0.06));
    const view = `translate3d(${(at * pw * s).toFixed(2)}px,${dy.toFixed(2)}px,0) scale(${s.toFixed(4)}) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg)`;
    inside.style.transform = view;
    cover.style.transform = `${view} translateX(${-pw / 2}px) rotateY(${(-180 * open).toFixed(2)}deg) translateX(${pw / 2}px)`;
    night.style.opacity = Math.min(smooth(during(t, 0, 0.7)), 1 - smooth(during(t, SHUT + 0.25, END))).toFixed(3);
    lights.style.transform = `translate3d(${(-60 + at * 40).toFixed(1)}px,${(-40 + rx * 2).toFixed(1)}px,0)`;
    lamp.style.opacity = track(t, [[0, 0], [1.2, 0.5], [BARE, 0.25], [STAR, 0.3], [STAR + 0.7, 0.8], [SHUT, 0.4], [END, 0]]).toFixed(3);
    lamp.style.transform = `translateY(${dy.toFixed(1)}px)`;

    // the paper lets go, one strip after another, and is carried off by the air
    strips.forEach((q, i) => {
      const u = during(t, STRIP + gap * i, STRIP + gap * i + 0.72);
      if (u <= 0 || q.done) return;
      if (u >= 1) { q.n.style.display = 'none'; q.done = true; return; }
      q.peel(q.w * 1.95 * mix(smooth(u), inn(u), 0.35));
      q.n.style.opacity = (1 - during(u, 0.66, 1)).toFixed(3);
      q.n.style.transform = `translate3d(${(q.dir * q.w * 0.3 * inn(u)).toFixed(1)}px, ${(-46 * u * u).toFixed(1)}px, 0) rotate(${(q.lean + q.dir * 9 * u * u).toFixed(2)}deg)`;
    });

    // the light climbs the tree
    if (t > STRIP && t < PAN + 1.2) {
      const down = smooth(during(t, STRIP + 0.2, BARE)), up = smooth(during(t, STAR, STAR + 0.75)), off = 1 - during(t, STAR + 0.8, STAR + 1.1);
      dim.style.opacity = (down * (1 - up)).toFixed(3);
      halo.style.opacity = (smooth(during(t, STAR, STAR + 0.45)) * (1 - 0.72 * smooth(during(t, STAR + 0.5, STAR + 1.4)))).toFixed(3);
      lit.forEach((l, i) => {
        const u = during(t, LIT + rowGap * i, LIT + rowGap * i + 0.5);
        l.n.style.opacity = (smooth(Math.min(1, u * 1.6)) * off).toFixed(3);
        l.glow.style.opacity = (Math.sin(u * Math.PI) * 0.9).toFixed(3);
      });
      back.forEach(n => { n.style.opacity = (smooth(during(t, LIT, STAR)) * off).toFixed(3); });
      if (star) {
        const u = during(t, STAR, STAR + 0.9), k = Math.sin(Math.min(1, u * 1.15) * Math.PI);
        star.style.opacity = (smooth(Math.min(1, u * 3)) * off).toFixed(3);
        star.style.scale = (1 + 0.1 * k).toFixed(3);
      }
    }

    // the letter is written
    if (t > WRITE - 0.5) lines.forEach((l, i) => {
      const u = during(t, WRITE + lineGap * i, WRITE + lineGap * i + 0.62), p = mix(-1, 118, smooth(u));
      const m = u >= 1 ? 'none' : `linear-gradient(90deg, #000 ${(p - 18).toFixed(1)}%, transparent ${p.toFixed(1)}%)`;
      if (l._m !== m) { l._m = m; l.style.webkitMaskImage = m; l.style.maskImage = m; }
    });
    act.render(t);
  }

  lines.forEach(l => { l._m = ''; l.style.webkitMaskImage = l.style.maskImage = 'linear-gradient(transparent, transparent)'; });

  // ---------------- running it ----------------
  render(0);
  let over_ = false;
  return new Promise(resolve => {
    let t = 0, last = 0, cue = 0, raf = 0;
    const land = () => {                      // the real card, underneath, takes over
      duck(false);
      if (cv.shown) snow.start();
      document.body.classList.remove('is-filming');
      appShell.classList.remove('is-filming');
      if (onEnd) onEnd();
    };
    const done = () => {
      if (over_) return;
      over_ = true;
      cancelAnimationFrame(raf);
      land();
      root.remove();
      running = null;
      resolve();
    };
    const quit = () => {
      if (over_) return;
      over_ = true;
      cancelAnimationFrame(raf);
      land();
      root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' }).finished.then(() => { root.remove(); running = null; resolve(); });
    };
    const frame = now => {
      if (over_) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;      // a slow phone plays slower, never jumps
      last = now;
      t += dt;
      while (cue < cues.length && cues[cue][0] <= t) { cues[cue][1](); cue += 1; }
      render(t);
      if (t >= END) { done(); return; }
      raf = requestAnimationFrame(frame);
    };
    window.addEventListener('keydown', function key(e) { if (!running) { window.removeEventListener('keydown', key); return; } if (e.key === 'Escape') quit(); });
    running = { quit, get t() { return t; }, marks: { STRIP, LIT, STAR, PAN, WRITE, WROTE, SHUT, END }, seek: v => { cancelAnimationFrame(raf); t = v; render(v); } };
    window.__film = running;
    // the card lies still until its parts are painted (two quick frames in a row), then it begins
    const settle = (now, was = 0, calm = 0, tries = 0) => {
      if (over_) return;
      if (calm >= 2 || tries > 24) { frame(now); return; }
      raf = requestAnimationFrame(n => settle(n, now, now - was < 34 ? calm + 1 : 0, tries + 1));
    };
    Promise.resolve(after).then(() => { root.style.visibility = ''; if (!over_) raf = requestAnimationFrame(n => settle(n)); });
  });
}

// One strip of paper that peels off without being redrawn: the paper that still lies there and the part
// folded back are two finished pictures, each seen through a window whose edge is the fold. Peeling only
// moves the windows. (The strips one tears by hand are cut anew at every step: reveal/peel.js.)
function makeStrip(host, i, trunk, left, top, w, h) {
  const dir = i % 2 ? -1 : 1, tilt = (i % 3 - 1) * 0.16;
  const n = el('film-strip', host);
  Object.assign(n.dataset, { targetType: trunk ? 'trunk' : 'row', targetIndex: i, face: 0 });
  n.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px;--texture-x:${(i * 37) % 120}px;--texture-y:${(i * 53) % 120}px`;
  n._peel = { f: 0, dir, theta: 0 };
  deckle(n, w, h);
  const lean = parseFloat(n.style.rotate) || 0;
  n.style.rotate = '';
  n.style.transform = `rotate(${lean}deg)`;
  const L = w * 1.25, M = h / 2 + L * 0.2, edge = `polygon(${n._edge.pts.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`;
  const [down, fold] = ['is-remain', 'is-fold'].map(kind => {
    const cut = el('film-cut', n), sheet = el(`film-sheet paper-face ${kind}`, cut);
    cut.style.width = `${L}px`; cut.style.height = `${M * 2}px`;
    sheet.style.width = `${w}px`; sheet.style.height = `${h}px`; sheet.style.clipPath = edge;
    return { cut, sheet };
  });
  const shade = el('film-shade', fold.cut);
  shade.style.cssText = `top:${M - h * 0.47}px;height:${h * 0.94}px`;
  const css = m => `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(v => v.toFixed(4)).join(',')})`;
  const peel = f => {
    const x = dir > 0 ? f : w - f, y = h / 2, nx = dir * Math.cos(tilt), ny = Math.sin(tilt);
    // the window: its left edge is the fold, and it opens towards the paper that still lies there
    const win = new DOMMatrix().translateSelf(x, y).rotateSelf(dir * tilt * 180 / Math.PI).scaleSelf(dir, 1).translateSelf(0, -M), back = win.inverse();
    const a = 1 - 2 * nx * nx, b = -2 * nx * ny, d = 1 - 2 * ny * ny;
    down.cut.style.transform = fold.cut.style.transform = css(win);
    down.sheet.style.transform = css(back);
    fold.cut.style.opacity = f > 0 ? '1' : '0';
    fold.sheet.style.transform = css(back.multiply(new DOMMatrix([a, b, b, d, (1 - a) * x - b * y, -b * x + (1 - d) * y])));
  };
  peel(-8);
  return { n, w, dir, lean, peel };
}

// One line of the letter as the lines it takes on the page, so that each is written from left to right.
function writtenLines(host, line) {
  const p = document.createElement('span');
  p.style.display = 'block';
  p.textContent = line || '\u00a0';
  host.appendChild(p);
  const node = p.firstChild, r = document.createRange(), rows = [];
  let top = null;
  for (let i = 0; i < node.length; i += 1) {
    r.setStart(node, i); r.setEnd(node, i + 1);
    const q = r.getClientRects()[0];
    if (rows.length && (!q || !q.width || Math.abs(q.top - top) < q.height * 0.5)) { rows[rows.length - 1] += node.data[i]; continue; }
    if (q) top = q.top;
    rows.push(node.data[i]);
  }
  if (rows.length < 2) return;
  p.remove();
  rows.forEach(s => { const n = document.createElement('span'); n.style.cssText = 'display:block;white-space:pre'; n.textContent = s; host.appendChild(n); });
}

// out-of-focus lights far away, painted once and only moved
function makeLights(host) {
  const c = document.createElement('canvas');
  const w = innerWidth + 160, h = innerHeight + 120;
  c.width = Math.round(w / 2); c.height = Math.round(h / 2);
  c.style.cssText = `width:${w}px;height:${h}px`;
  const x = c.getContext('2d');
  const tints = ['255,206,120', '255,226,170', '240,150,96', '196,226,190'];
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i += 1) {
    const px = r() * c.width, py = r() * c.height, rad = 5 + r() * 22, a = 0.03 + r() * 0.1, tint = tints[Math.floor(r() * tints.length)];
    const g = x.createRadialGradient(px, py, rad * 0.2, px, py, rad);
    g.addColorStop(0, `rgba(${tint},${a * 0.75})`); g.addColorStop(0.82, `rgba(${tint},${a})`); g.addColorStop(1, `rgba(${tint},0)`);
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
  }
  host.appendChild(c);
}
