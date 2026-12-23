import { lite } from '../core/env.js';
// The text tree as a four-sided 3D pyramid. At rest the front face is shown flat, pixel-
// identical to the 2D layout; perspective only fades in while the tree is turning.
// Faces are clones of the layout source (tree/layout.js), rebuilt after every layout pass.

import { t } from '../i18n/index.js';
import { poster, composition, rowsContainer, treeTrunk } from '../core/dom.js';
import { prefersReducedMotion } from '../core/env.js';
import { app, on, emit } from '../core/state.js';
import { fillArt } from '../skins/words.js';

export const pyr = document.createElement('div');
pyr.className = 'pyr is-flat';
pyr.tabIndex = 0;
pyr.setAttribute('role', 'group');
pyr.setAttribute('aria-label', t('a11y.pyramid'));
const pyrStage = document.createElement('div');
pyrStage.className = 'pyr-stage';
const pyrRot = document.createElement('div');
pyrRot.className = 'pyr-rot';
pyrStage.appendChild(pyrRot);
pyr.appendChild(pyrStage);
export const faceEls = { canopy: [], trunk: [] };
['canopy', 'trunk'].forEach(kind => {
  for (let k = 0; k < 4; k += 1) {
    const face = document.createElement('div');
    face.className = `face face-${kind}`;
    face.dataset.face = String(k);
    if (k) face.setAttribute('aria-hidden', 'true');
    const body = document.createElement('div');
    body.className = 'face-body';
    const layer = document.createElement('div');
    layer.className = 'sticker-layer';
    face.append(body, layer);
    pyrRot.appendChild(face);
    faceEls[kind].push({ face, body, layer, stale: true });
  }
});
composition.after(pyr);
{
  const apex = composition.querySelector('.top-star').cloneNode(true);
  apex.classList.add('apex-star');
  pyr.appendChild(apex);
}
composition.classList.add('is-layout-source');

// drag: the rotation gesture in progress (tree/rotate.js), null otherwise
export const pyrState = { ang: 0, strength: 0, flat: true, geo: null, raf: 0, last: 0, spring: null, hasRotated: false, drag: null };
const PERSPECTIVE_REST = 1000000;     // effectively orthographic: no visible 3D at rest
const PERSPECTIVE_ACTIVE = 3.4;     // x tree width while the user is turning it
const SPRING_W = 12;

export const frontIndex = () => (((-Math.round(pyrState.ang / 90)) % 4) + 4) % 4;
export const isSettled = () => !pyrState.drag && !pyrState.spring
  && Math.abs(pyrState.ang / 90 - Math.round(pyrState.ang / 90)) < 1e-3;
export function canTear(sticker) {
  return !pyrState.drag && isSettled() && Number(sticker.dataset.face) === frontIndex();
}

// A snapshot of one face's flat layout (tree/layout.js emits it while that face is laid out).
export const faceData = [];
function snapshot(k) {
  const Wc = parseFloat(getComputedStyle(composition).width);
  const cr = composition.getBoundingClientRect();
  const sc = cr.width / Wc || 1;
  const cx = Wc / 2;
  const pts = [], strips = [];
  let first = null, last = null;
  const local = r => ({ left: (r.left - cr.left) / sc, right: (r.right - cr.left) / sc, top: (r.top - cr.top) / sc, bottom: (r.bottom - cr.top) / sc });
  const textRect = (el, sel) => {
    const range = document.createRange();
    range.selectNodeContents(el.querySelector(sel));
    const rects = Array.from(range.getClientRects()).filter(q => q.width > 0 && q.height > 0);
    const all = rects.length ? rects : [el.getBoundingClientRect()];
    return local({ left: Math.min(...all.map(q => q.left)), right: Math.max(...all.map(q => q.right)),
      top: Math.min(...all.map(q => q.top)), bottom: Math.max(...all.map(q => q.bottom)) });
  };
  app.rows.forEach(row => {
    const box = local(row.getBoundingClientRect());
    const v = textRect(row, '.row-copy');
    strips.push({ trunk: false, v, box });
    // + the sticker side bleed, so paper strips of neighbouring faces never interpenetrate
    const hw = Math.max(cx - Math.min(box.left, v.left), Math.max(box.right, v.right) - cx) + Math.max(3, poster.clientWidth * 0.009) / sc + 1;
    const top = { y: box.top, w: hw * (Number(row.dataset.taper) || 1) };
    const bot = { y: box.bottom, w: hw };
    pts.push(top, bot);
    if (!first) first = top;
    last = bot;
  });
  if (!treeTrunk.hidden) strips.push({ trunk: true, v: textRect(treeTrunk, '.trunk-copy'), box: local(treeTrunk.getBoundingClientRect()) });
  const star = composition.querySelector('.top-star');
  if (star) {
    const q = local(star.getBoundingClientRect());
    pts.push({ y: (q.top + q.bottom) / 2, w: (q.right - q.left) / 2 });
  }
  faceData[k] = {
    css: composition.style.cssText,
    nodes: Array.from(composition.children, c => c.cloneNode(true)),
    pts, strips, first, last, Wc, Hc: parseFloat(getComputedStyle(composition).height),
    yBase: local(rowsContainer.getBoundingClientRect()).bottom
  };
}

// One pyramid holds all four faces: the front sets slope and base line, and the others are
// shifted so their base lands on it.
function measureGeometry() {
  const front = faceData[0];
  if (!front || !(front.Wc > 0) || !(front.Hc > 0)) return null;
  const { Wc, Hc, yBase, first, last } = front;
  // k = half-width gained per px of height. Every corner must fit inside the plane.
  let k = 0.3;
  if (first && last && last.y - first.y > 1) k = (last.w - first.w) / (last.y - first.y);
  k = Math.min(0.8, Math.max(0.12, k));
  faceData.forEach(d => { d.dy = yBase - d.yBase; });
  const y0 = Math.min(...faceData.flatMap(d => d.pts.map(p => p.y + d.dy - p.w / k)));
  const alpha = Math.atan(k) * 180 / Math.PI;
  const b = k * (yBase - y0);
  // the trunk sits inside the canopy's outer base edge along Z
  const c = faceData.some(d => d.strips.some(s => s.trunk)) ? Math.max(0, b - Wc * 0.20) : 0;
  return { Wc, Hc, k, alpha, y0, yBase, b, c };
}

function cloneInto(o) {
  const d = faceData[Number(o.face.dataset.face)];
  o.body.style.cssText = d.css;
  o.body.style.translate = o.layer.style.translate = `0 ${d.dy}px`;
  o.body.replaceChildren(...d.nodes.map(child => {
    const n = child.cloneNode(true);
    [n, ...n.querySelectorAll('[id],[aria-live]')].forEach(x => { x.removeAttribute('id'); x.removeAttribute('aria-live'); });
    return n;
  }));
  fillArt(o.body, o.face.classList.contains('face-trunk') ? 'trunk' : 'rows');
  o.stale = false;
}

function refreshFaces(all) {
  const front = frontIndex();
  ['canopy', 'trunk'].forEach(kind => faceEls[kind].forEach((o, k) => {
    if ((all || k === front) && o.stale) cloneInto(o);
    o.face.classList.toggle('is-front', k === front);
  }));
}

function pyramidSync() {
  const g = measureGeometry();
  if (!g) return;
  pyrState.geo = g;
  pyr.style.setProperty('--composition-width', composition.style.getPropertyValue('--composition-width'));
  ['--tree-fit', '--tree-fit-x', '--tree-fit-y', '--star-kx', '--star-ky'].forEach(v => pyr.style.setProperty(v, composition.style.getPropertyValue(v) || '1'));
  pyr.style.width = `${g.Wc}px`;
  pyr.style.height = `${g.Hc}px`;
  const cosA = Math.cos(g.alpha * Math.PI / 180);
  faceEls.canopy.forEach((o, k) => {
    o.face.style.width = `${g.Wc}px`;
    o.face.style.height = `${g.Hc}px`;
    o.face.style.transformOrigin = `50% ${g.yBase}px`;
    // Plane through the base edge (z = b), leaning back by alpha. The 1/cos(alpha)
    // stretch is the pre-compensation that makes the 0 degree view match the flat tree.
    o.face.style.transform = `rotateY(${k * 90}deg) translateZ(${g.b}px) rotateX(${g.alpha}deg) scaleY(${1 / cosA})`;
  });
  faceEls.trunk.forEach((o, k) => {
    o.face.style.width = `${g.Wc}px`;
    o.face.style.height = `${g.Hc}px`;
    o.face.style.transformOrigin = '50% 50%';
    o.face.style.transform = `rotateY(${k * 90}deg) translateZ(${g.c}px)`;
  });
  faceEls.canopy.concat(faceEls.trunk).forEach(o => { o.stale = true; });
  refreshFaces(!pyrState.flat);
  emit('pyramid:synced');      // paper strips follow the new geometry
  renderPyr();
}

export function renderPyr() {
  pyr.classList.toggle('is-flat', pyrState.flat);
  const g = pyrState.geo;
  if (pyrState.flat || !g) return;
  const s = pyrState.strength;
  const P = 1 / (s / (g.Wc * PERSPECTIVE_ACTIVE) + (1 - s) / PERSPECTIVE_REST);
  const comp = 1 - g.b * 0.5 * (1 / P - 1 / PERSPECTIVE_REST);   // keeps the tree's apparent size steady as perspective eases in (exactly 1 at rest)
  pyrStage.style.perspective = `${P}px`;
  pyrRot.style.transform = `scale3d(${comp},${comp},${comp}) rotateY(${pyrState.ang}deg)`;
  // Gentle lighting: faces turning away from the viewer dim slightly (front stays untouched).
  faceEls.canopy.concat(faceEls.trunk).forEach(o => {
    const k = Number(o.face.dataset.face);
    const cos = Math.cos((pyrState.ang + k * 90) * Math.PI / 180);
    const shade = !lite && cos > 0 ? 1 - 0.3 * (1 - cos) : 1;
    o.face.style.filter = shade > 0.996 ? '' : `brightness(${shade.toFixed(3)})`;
  });
}

export function enter3D() {
  if (!pyrState.flat) return;
  refreshFaces(true);
  pyrState.flat = false;
  renderPyr();
}

export function kickPyr() {
  if (pyrState.raf) return;
  pyrState.last = performance.now();
  pyrState.raf = requestAnimationFrame(pyrTick);
}

function finishSpring() {
  pyrState.ang = ((pyrState.spring.T % 360) + 360) % 360;
  pyrState.spring = null;
  refreshFaces(!pyrState.flat);
  emit('pyramid:settled');     // a different side of the tree may face front now
}

function pyrTick(now) {
  pyrState.raf = 0;
  const dt = Math.min(0.05, Math.max(0.001, (now - pyrState.last) / 1000));
  pyrState.last = now;
  let busy = false;
  const sp = pyrState.spring;
  if (sp) {
    const t = (now - sp.t0) / 1000;
    const e = Math.exp(-sp.w * t);
    pyrState.ang = sp.T + (sp.A + sp.B * t) * e;
    const v = (sp.B - sp.w * (sp.A + sp.B * t)) * e;
    if ((t > 0.15 && Math.abs(pyrState.ang - sp.T) < 0.02 && Math.abs(v) < 0.3) || t > 2.5) finishSpring();
    else busy = true;
  }
  const moving = !!(pyrState.drag && pyrState.drag.started) || !!pyrState.spring;
  const target = moving ? 1 : 0;
  if (prefersReducedMotion()) pyrState.strength = target;
  else pyrState.strength += (target - pyrState.strength) * (1 - Math.exp(-dt / 0.16));
  if (Math.abs(target - pyrState.strength) < 0.004) pyrState.strength = target;
  else busy = true;
  if (!pyrState.flat && !pyrState.drag && !pyrState.spring && !app.tearing && pyrState.strength === 0) {
    refreshFaces(false);
    pyrState.flat = true;
  }
  renderPyr();
  if (busy || pyrState.drag) kickPyr();
}

export function startSpring(v0) {
  const x0 = pyrState.ang;
  const w = SPRING_W;
  let T;
  if (Math.abs(v0) < 60) {
    T = Math.round(x0 / 90) * 90;
  } else {
    T = Math.round((x0 + v0 / w) / 90) * 90;
    // Land on a face far enough ahead that the spring never overshoots and bounces back.
    if (v0 > 0 && (T - x0) * w < v0) T += 90;
    if (v0 < 0 && (T - x0) * w > v0) T -= 90;
  }
  if (prefersReducedMotion()) {
    pyrState.spring = { T };
    finishSpring();
    renderPyr();
    return;
  }
  pyrState.spring = { T, w, A: x0 - T, B: v0 + w * (x0 - T), t0: performance.now() };
  kickPyr();
}

// A hint: the tree twitches a few degrees and settles back (a critically damped spring kicked
// from rest, so it never swings past the front).
export function nudgeTree(deg = 13) {
  if (!isSettled() || !pyrState.geo || app.tearing) return false;
  enter3D();
  const T = Math.round(pyrState.ang / 90) * 90;
  const w = 6.5;
  pyrState.spring = { T, w, A: pyrState.ang - T, B: deg * w * Math.E * (Math.random() < 0.5 ? 1 : -1), t0: performance.now(), hint: true };
  if (prefersReducedMotion()) { finishSpring(); renderPyr(); return false; }
  kickPyr();
  return true;
}

// A finger arriving during a hint twitch: the tree is simply back at rest, and the touch is
// judged as if nothing had been moving (tear, swipe or turn, as usual).
export function cancelNudge() {
  if (!pyrState.spring || !pyrState.spring.hint) return false;
  finishSpring();
  pyrState.strength = 0;
  pyrState.flat = true;
  refreshFaces(false);
  renderPyr();
  return true;
}

// A finger on a paper strip while the spring is nearly home: finish it now, so the touch
// tears instead of spinning the tree again. Further out, the touch still catches the tree.
const CATCH_DEG = 8;
export function catchSpring() {
  const sp = pyrState.spring;
  if (!sp || Math.abs(pyrState.ang - sp.T) > CATCH_DEG) return false;
  finishSpring();
  pyrState.strength = 0;   // drop the leftover perspective
  renderPyr();
  return true;
}

export function rotateByStep(dir) {
  cancelNudge();
  if (!isSettled() || !pyrState.geo) return;
  enter3D();
  pyrState.hasRotated = true;
  const x0 = pyrState.ang;
  const T = Math.round(x0 / 90) * 90 + dir * 90;
  pyrState.spring = { T, w: SPRING_W, A: x0 - T, B: SPRING_W * (x0 - T), t0: performance.now() };
  if (prefersReducedMotion()) { finishSpring(); renderPyr(); return; }
  kickPyr();
}

on('layout:face', snapshot);
on('layout:fitted', pyramidSync);

// Turn face k to the front, the short way round.
export function showFace(k) {
  if (pyrState.drag || !pyrState.geo) return;
  enter3D();
  const x0 = pyrState.ang;
  const T = x0 + (((-k * 90 - x0) % 360) + 540) % 360 - 180;
  pyrState.spring = { T, w: SPRING_W, A: x0 - T, B: SPRING_W * (x0 - T), t0: performance.now() };
  if (prefersReducedMotion()) { finishSpring(); renderPyr(); return; }
  kickPyr();
}

pyr.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') { event.preventDefault(); rotateByStep(1); }
  else if (event.key === 'ArrowRight') { event.preventDefault(); rotateByStep(-1); }
});

window.__pyr = { state: pyrState, rotateByStep, frontIndex, enter3D, renderPyr };   // handy for debugging / tests
