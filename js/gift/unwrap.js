// Opening a gift, full screen: look at it → pull the bow's tail to untie it (the ribbon slips
// off) → tear the paper away with your finger → the gift itself, with its name and note.
// openUnwrap(index, { preview }) — preview: the sender trying it in the editor (not counted).
//
// The tearing itself (the strip that curls back, rips through and flutters down) is in tear.js. It works on
// an offscreen canvas holding the paper and its stickers. Coordinates on the paper are in the box's own px
// at the moment it was made, so a resize just scales the drawing.

import { finger, idleFor } from '../fx/guide.js';
import { t } from '../i18n/index.js';
import { $ } from '../core/dom.js';
import { toName, fromName } from '../editor/settings.js';
import { app, emit } from '../core/state.js';
import { prefersReducedMotion } from '../core/env.js';
import { ensureAudio, sfx, noiseBurst, buzz } from '../fx/audio.js';
import { giftById } from '../data/gifts.js';
import { giftPicture, isCoupon, isPolaroid } from './special.js';
import { stickerSrc } from '../data/stickers.js';
import { drawGift, drawPaper, drawStickers, floorShadow, boxLayout, fitCanvas } from './draw.js';
import { bowCenter, bowSize, bowTailEnd } from './ribbon.js';
import { loadImage } from './images.js';
import { tagText } from './model.js';
import { paperColors } from './paper.js';
import { createTearing } from './tear.js';

const root = $('unwrap');
const canvas = $('unwrapCanvas');
const hint = $('unwrapHint');
const help = $('unwrapHelp');
const foot = $('unwrapFoot');
const card = $('unwrapCard');

const easeOutBack = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const clamp01 = x => Math.max(0, Math.min(1, x));
const now = () => performance.now();

let S = null;   // the open session

// ---------------- open / close ----------------
export function openUnwrap(index, { preview = false } = {}) {
  const gift = app.gifts[index];
  if (!gift) return;
  ensureAudio();
  S = {
    index, gift, preview,
    phase: 'look', t0: now(), phaseT: now(),
    u: 0, pull: null, untie: null, off: 0,
    paper: null, tear: null,
    reveal: 0, sparkles: [], auto: null, raf: 0
  };
  root.classList.remove('is-leaving');
  root.hidden = false;
  card.hidden = true;
  foot.classList.remove('is-hidden');
  giftPicture(gift);
  gift.stickers.forEach(s => loadImage(stickerSrc(s.id)));
  layout();
  if (gift.opened && !preview) {
    // already unwrapped: straight back to the gift and its note
    S.phase = 'reveal';
    S.phaseT = now() - 700;
    S.t0 = now() - 650;
    setTimeout(showCard, 0);
  }
  setHint();
  $('unwrapClose').focus({ preventScroll: true });
  noiseBurst({ dur: 0.22, f0: 900, f1: 300, q: 0.6, vol: 0.08 });
  loop();
}

function close(fade = true) {
  if (!S) return;
  const { index, phase, preview } = S;
  cancelAnimationFrame(S.raf);
  S = null;
  if (fade && !prefersReducedMotion()) {
    root.classList.add('is-leaving');
    setTimeout(() => { if (!S) root.hidden = true; root.classList.remove('is-leaving'); }, 260);
  } else root.hidden = true;
  if (phase === 'reveal' && !preview && !app.gifts[index].opened) {
    app.gifts[index].opened = true;
    emit('gift:opened', index);
  }
}

$('unwrapClose').addEventListener('click', () => close());
$('unwrapDone').addEventListener('click', () => close());
$('unwrapNext').addEventListener('click', () => {
  const from = S ? S.index : -1;
  close(false);
  const next = app.gifts.findIndex((g, i) => !g.opened && i !== from);
  if (next >= 0) openUnwrap(next);
});
window.addEventListener('keydown', e => { if (S && e.key === 'Escape') { e.preventDefault(); close(); } });
window.addEventListener('resize', () => { if (S) layout(); });

function layout() {
  const W = window.innerWidth, H = window.innerHeight;
  const fill = W < 700 ? 0.74 : 0.46;
  S.W = W; S.H = H;
  S.box = boxLayout(W, H * 0.86, S.gift, fill, 0.5);
}

const hasRibbon = () => S.gift.ribbon.style !== 'none';

function setHint() {
  const p = S.phase;
  foot.classList.toggle('is-hidden', p === 'reveal' || p === 'finish' || p === 'slip');
  if (p === 'look' || p === 'untie') {
    hint.textContent = t('unwrap.untieHint');
    help.textContent = t('unwrap.untieHelp');
  } else if (p === 'tear') {
    hint.textContent = S.tear.pulls ? t('unwrap.tearMore') : t('unwrap.tearHint');
    help.textContent = t('unwrap.tearHelp');
  }
}

// ---------------- the loop ----------------
function loop() {
  if (!S) return;
  const t = now();
  step(t);
  draw(t);
  S.raf = requestAnimationFrame(loop);
}

function step(t) {
  const dt = Math.min(0.05, (t - (S.last || t)) / 1000);
  S.last = t;
  if (S.auto) S.auto(t);
  // the bow springs back if it was let go too early
  if (!S.untie && S.phase === 'look' && S.u > 0) {
    S.u = Math.max(0, S.u - dt * 3.5);
    if (S.pull) {
      const rest = bowTailEnd(S.box, S.gift.ribbon);
      S.pull = { x: S.pull.x + (rest.x - S.pull.x) * Math.min(1, dt * 12), y: S.pull.y + (rest.y - S.pull.y) * Math.min(1, dt * 12) };
      if (S.u === 0) S.pull = null;
    }
  }
  if (S.phase === 'untied') {
    S.u = Math.min(1, S.u + dt * 4);
    if (S.u >= 1) { S.phase = 'slip'; S.phaseT = t; setHint(); noiseBurst({ dur: 0.45, f0: 1400, f1: 300, q: 0.5, vol: 0.12 }); buzz([12, 30, 12]); }
  }
  if (S.phase === 'slip') {
    S.off = clamp01((t - S.phaseT) / 650);
    if (S.off >= 1) startTearing();
  }
  if (S.tear) S.tear.step(dt, () => { if (S.phase === 'tear' && S.tear.left() < 0.42) finishTearing(); });
  if (S.phase === 'finish' && t - S.phaseT > 330) {
    S.phase = 'reveal';
    S.phaseT = t;
    if (!S.preview) emit('gift:revealed', S.gift.item);
    revealSound();
    burst();
    setTimeout(showCard, prefersReducedMotion() ? 0 : 750);
  }
  for (const sp of S.sparkles) { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vx *= 1 - 0.9 * dt; sp.life -= dt; }
  S.sparkles = S.sparkles.filter(sp => sp.life > 0);
}

// ---------------- drawing ----------------
function draw(t) {
  const { W, H, box, gift } = S;
  const ctx = fitCanvas(canvas, W, H);
  const enter = prefersReducedMotion() ? 1 : clamp01((t - S.t0) / 650);
  const e = easeOutBack(enter);
  ctx.save();
  ctx.globalAlpha = Math.min(1, enter * 2);
  ctx.translate(0, (1 - e) * -H * 0.12);
  if (S.phase === 'look' || S.phase === 'untied' || S.phase === 'slip') {
    const swing = Math.sin((t - S.t0) / 520) * 0.05;
    drawGift(ctx, gift, box, { u: S.u, pull: S.pull, off: S.off, tag: tagText(), swing });
  } else {
    drawInside(ctx, t);
    if (S.tear) {
      ctx.save();
      ctx.translate(box.x, box.y); ctx.scale(box.w / S.paper.w0, box.w / S.paper.w0);
      S.tear.draw(ctx, S.phase !== 'reveal');
      ctx.restore();
    }
  }
  ctx.restore();
  drawSparkles(ctx);
}

// What is under the paper: the gift itself against the night, in a warm light that comes out through the
// tears (no box or lining behind it); on reveal the gift springs out.
function drawInside(ctx, t) {
  const { box, gift } = S;
  const r = S.phase === 'reveal' ? clamp01((t - S.phaseT) / 700) : 0;
  if (r < 1) {
    ctx.save();
    ctx.globalAlpha *= 1 - r;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    floorShadow(ctx, cx, box.y + box.h, box.w * 0.76, box.w * 0.12, 0.2);
    ctx.translate(cx, cy); ctx.scale(box.w / box.s, box.h / box.s);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, box.s * 0.74);
    g.addColorStop(0, 'rgba(255,206,122,.5)'); g.addColorStop(0.45, 'rgba(255,190,100,.24)'); g.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-box.s, -box.s, box.s * 2, box.s * 2);
    ctx.restore();
  }
  const img = giftPicture(gift);
  if (!img) return;
  // the ones to read or look at come out bigger than their box
  const own = isCoupon(gift) || isPolaroid(gift), fit = own ? 0.82 + 0.34 * easeOut(r) : 0.82;
  const k = Math.min(box.w * fit / img.width, box.h * fit / img.height);
  const pop = S.phase === 'reveal' && !prefersReducedMotion() ? 1 + 0.14 * easeOutBack(r) - 0.14 * r * 0.2 : 1;
  const bob = S.phase === 'reveal' ? Math.sin((t - S.phaseT) / 600) * box.s * 0.012 * r : 0;
  const w = img.width * k * pop, h = img.height * k * pop;
  ctx.save();
  ctx.shadowColor = `rgba(60,35,15,${0.18 + 0.12 * r})`;
  ctx.shadowBlur = box.s * (0.03 + 0.05 * r);
  ctx.shadowOffsetY = box.s * (0.02 + 0.04 * r);
  const x = box.x + (box.w - w) / 2, y = box.y + (box.h - h) / 2 - box.s * (own ? 0.14 : 0.06) * r + bob;
  // an instant photo develops in front of you
  const dev = isPolaroid(gift) && !prefersReducedMotion() ? (S.phase === 'reveal' ? clamp01((t - S.phaseT - 500) / 2200) : 0) : 1;
  if (dev < 1) { ctx.drawImage(giftPicture(gift, { blank: true }), x, y, w, h); ctx.shadowColor = 'transparent'; }
  ctx.globalAlpha *= dev * dev * (3 - 2 * dev);
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
}

function drawSparkles(ctx) {
  for (const sp of S.sparkles) {
    const u = sp.life / sp.max, r = sp.r * 3, g = ctx.createRadialGradient(sp.x, sp.y, 0, sp.x, sp.y, r);
    g.addColorStop(0, sp.color); g.addColorStop(0.3, sp.color); g.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.save();
    ctx.globalAlpha = clamp01(Math.min(u * 2, (1 - u) * 6));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// The gift comes out in one widening ring of warm light, and a few golden motes rise from it.
function burst() {
  if (prefersReducedMotion()) return;
  const { box } = S;
  root.classList.remove('is-glow'); void root.offsetWidth; root.classList.add('is-glow');
  for (let i = 0; i < 18; i += 1) {
    const a = Math.random() * Math.PI * 2, d = box.s * (0.3 + Math.random() * 0.25);
    S.sparkles.push({
      x: box.x + box.w / 2 + Math.cos(a) * d, y: box.y + box.h / 2 + Math.sin(a) * d, vx: Math.cos(a) * box.s * 0.2, vy: -box.s * (0.12 + Math.random() * 0.3),
      r: box.s * (0.008 + Math.random() * 0.014), color: i % 3 ? '#f6d77a' : '#fff6de', life: 1.2 + Math.random() * 1.2, max: 2.4
    });
  }
}

// ---------------- untie ----------------
function nearBow(p) {
  const c = bowCenter(S.box, S.gift.ribbon.style);
  const tail = bowTailEnd(S.box, S.gift.ribbon);
  const s = bowSize(S.box);
  return Math.hypot(p.x - c.x, p.y - c.y) < s * 1.15 || Math.hypot(p.x - tail.x, p.y - tail.y) < s * 0.7;
}

function pullTo(p) {
  const rest = bowTailEnd(S.box, S.gift.ribbon);
  const d = Math.hypot(p.x - rest.x, p.y - rest.y);
  const prev = S.u;
  S.pull = p;
  S.u = clamp01(d / (bowSize(S.box) * 2.2));
  // the ribbon whispers higher the further it is pulled; a tick every so often in the hand
  if (Math.abs(S.u - (S.lastGrain || 0)) > 0.06) {
    S.lastGrain = S.u;
    sfx.satin(S.u);
    if (Math.abs(S.u - (S.lastTick || 0)) > 0.18) { buzz(4); S.lastTick = S.u; }
  }
  if (prev < 0.55 && S.u >= 0.55) buzz(8);
}

function releaseBow() {
  if (S.u >= 0.55) { S.phase = 'untied'; S.auto = null; }
  S.untie = null;
}

// ---------------- tearing ----------------
function startTearing() {
  const { box, gift } = S;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w0 = box.w, h0 = box.h;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w0 * dpr);
  c.height = Math.ceil(h0 * dpr);
  const pctx = c.getContext('2d');
  pctx.scale(dpr, dpr);
  const local = { x: 0, y: 0, w: w0, h: h0, s: Math.min(w0, h0) };
  drawPaper(pctx, gift, local);
  drawStickers(pctx, gift, local);
  S.paper = { canvas: c, ctx: pctx, w0, h0, s: local.s, dpr };
  S.tear = createTearing(S.paper, paperColors(gift.paper)[0]);
  S.phase = 'tear';
  S.phaseT = now();
  setHint();
}

const toPaper = p => ({ x: (p.x - S.box.x) * S.paper.w0 / S.box.w, y: (p.y - S.box.y) * S.paper.w0 / S.box.w });

function beginStroke(p) { S.tear.begin(toPaper(p)); setHint(); }
const moveStroke = p => S.tear.move(toPaper(p));
const endStroke = () => S.tear.release();

function finishTearing() {
  S.phase = 'finish';
  S.phaseT = now();
  S.tear.finish();                 // what is left comes off in one go
  setHint();
}

// ---------------- the reveal ----------------
function revealSound() {
  [0, 2, 4].forEach((n, i) => setTimeout(() => sfx.note(n + 2), i * 110));
  buzz([8, 40, 8, 40, 16]);
}

function showCard() {
  if (!S || S.phase !== 'reveal') return;
  const item = giftById(S.gift.item);
  $('unwrapName').textContent = (isCoupon(S.gift) || isPolaroid(S.gift) ? '' : S.gift.name.trim()) || item.name;   // these two wear their words
  const note = $('unwrapNote');
  note.textContent = S.gift.note.trim();
  note.hidden = !S.gift.note.trim() || isCoupon(S.gift);        // a coupon has it printed on it
  canvas.setAttribute('aria-label', isCoupon(S.gift) ? S.gift.note.trim() : item.name);
  const from = $('unwrapFrom');
  const sender = fromName();
  from.textContent = sender ? `—— ${sender}` : '';
  from.hidden = !sender;
  const more = !S.preview && app.gifts.some((g, i) => !g.opened && i !== S.index);
  $('unwrapNext').hidden = !more;
  $('unwrapDone').textContent = S.preview ? t('unwrap.donePreview') : t('ui.unwrapDone');
  card.hidden = false;
  (more ? $('unwrapNext') : $('unwrapDone')).focus({ preventScroll: true });
}

// ---------------- input ----------------
let pointer = null;
const pt = e => ({ x: e.clientX, y: e.clientY });
const inBox = p => p.x >= S.box.x && p.x <= S.box.x + S.box.w && p.y >= S.box.y && p.y <= S.box.y + S.box.h;

canvas.addEventListener('pointerdown', e => {
  if (!S || pointer !== null || S.auto) return;
  const p = pt(e);
  if (S.phase === 'look') {
    if (!hasRibbon()) { S.phase = 'slip'; S.off = 1; startTearing(); }
    else if (nearBow(p)) {
      S.untie = { id: e.pointerId };
      pointer = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      pullTo(p);
      return;
    } else {
      // tapped elsewhere: the bow gives a little tug to show where to pull
      const rest = bowTailEnd(S.box, S.gift.ribbon);
      S.pull = { x: rest.x + bowSize(S.box) * 0.35, y: rest.y + bowSize(S.box) * 0.2 };
      S.u = 0.16;
      return;
    }
  }
  if (S.phase === 'tear' && inBox(p)) {
    pointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    beginStroke(p);
  }
});

canvas.addEventListener('pointermove', e => {
  if (!S || e.pointerId !== pointer) return;
  const p = pt(e);
  if (S.untie) pullTo(p);
  else if (S.phase === 'tear') moveStroke(p);
});

function up(e) {
  if (!S || e.pointerId !== pointer) return;
  pointer = null;
  if (S.untie) releaseBow();
  else if (S.tear) endStroke();
}
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);

// "帮我解开" / "帮我撕": the same motions, played by the page
help.addEventListener('click', () => {
  if (!S || S.auto) return;
  ensureAudio();
  if (S.phase === 'look' && hasRibbon()) {
    const rest = bowTailEnd(S.box, S.gift.ribbon), s = bowSize(S.box);
    const t0 = now();
    S.untie = { id: 'auto' };
    S.auto = t => {
      const k = clamp01((t - t0) / 700);
      const e = k * k * (3 - 2 * k);
      pullTo({ x: rest.x + s * 1.9 * e, y: rest.y + s * 1.1 * e });
      if (k >= 1) { S.auto = null; releaseBow(); }
    };
  } else if (S.phase === 'look' || S.phase === 'tear') {
    if (S.phase === 'look') { S.phase = 'slip'; S.off = 1; startTearing(); }
    const { box } = S;
    const paths = [[[0.12, 0.24], [1.5, 0.34]], [[0.9, 0.62], [-0.6, 0.52]], [[0.14, 0.86], [1.5, 0.8]]];
    const t0 = now();
    let i = -1;
    S.auto = t => {
      const k = (t - t0) / 640;
      const n = Math.floor(k);
      if (n >= paths.length || S.phase !== 'tear') { if (S.tear.held) endStroke(); S.auto = null; if (S.phase === 'tear') finishTearing(); return; }
      const f = clamp01((k - n) * 1.15), e = f * f * (3 - 2 * f);
      const [[x0, y0], [x1, y1]] = paths[n];
      const p = { x: box.x + box.w * (x0 + (x1 - x0) * e), y: box.y + box.h * (y0 + (y1 - y0) * e) };
      if (n !== i) { if (S.tear.held) endStroke(); beginStroke(p); i = n; } else if (S.tear.held) moveStroke(p);
    };
  }
});

// Nobody touching the gift for a while: a fingertip shows what to do: pull the ribbon's tail, then
// tear the paper. Coordinates on the canvas are its CSS pixels.
let lastShow = 0;
setInterval(() => {
  if (!S || root.hidden || document.hidden || idleFor() < 4000 || performance.now() - lastShow < 8000) return;
  const r = canvas.getBoundingClientRect(), at = (x, y) => ({ x: r.left + x, y: r.top + y });
  if ((S.phase === 'look' || S.phase === 'untie') && S.gift.ribbon.style !== 'none') {
    const tail = bowTailEnd(S.box, S.gift.ribbon);
    lastShow = performance.now();
    finger([at(tail.x, tail.y), at(tail.x + tail.S * 0.9, tail.y + tail.S * 0.7)], { dur: 900 });
  } else if (S.phase === 'tear') {
    const b = S.box;
    lastShow = performance.now();
    finger([at(b.x + b.w * 0.18, b.y + b.h * 0.3), at(b.x + b.w * 0.55, b.y + b.h * 0.45), at(b.x + b.w * 0.82, b.y + b.h * 0.6)], { dur: 1000 });
  }
}, 600);
