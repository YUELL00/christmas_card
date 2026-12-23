import { lite } from '../core/env.js';
// The home page's night: snow, and greeting cards drifting across it like leaves on dark water.
//
// Each card enters from the top or the right, drifts slowly down to the lower left and leaves;
// another comes in somewhere else. Far cards are smaller, slower and dimmer. Every card keeps
// turning, slowly, one way; now and then its turn slows down over several seconds and goes the
// other way, never to a sudden stop.
//
// A tapped card flies to the middle, turning the way it was turning until it faces you, and becomes
// the real card (card/view.js) to open and play with. Put back, it flies to where it was and drifts on.
//
// One thing among them is not a card: the letter from YUELL (home/letter.js). There is one at a time, it
// only sways so its writing can be read, and when it has left another comes in after a while.

import { coverHTML } from '../card/covers.js';
import { currentLang } from '../i18n/index.js';
import { prefersReducedMotion } from '../core/env.js';
import { breeze } from '../fx/wind.js';

const RATIO = 16 / 9;
const DIR = (() => { const x = -0.42, y = 1, l = Math.hypot(x, y); return [x / l, y / l]; })();   // down and to the left
const rnd = (a, b) => a + Math.random() * (b - a);
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

export function createSky(root, { designs, letter = null, onPick }) {
  root.innerHTML = '<canvas class="sky-snow is-back" aria-hidden="true"></canvas><div class="sky-drift"></div><div class="sky-scrim"></div><canvas class="sky-snow is-front" aria-hidden="true"></canvas>';
  const [backC, layer, , frontC] = root.children;
  layer.hidden = true;
  const items = [];
  let lastGlint = 0, cardsOn = false, W = 0, H = 0, running = false, raf = 0, last = 0, clock = 0, pace = 1, paceTo = 1, held = null;
  const still = prefersReducedMotion();

  // ---------------- snow ----------------
  const sprite = (r, soft) => {
    const c = document.createElement('canvas'), s = Math.ceil(r * 2 + 2);
    c.width = c.height = s;
    const g = c.getContext('2d'), gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, r);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(soft, 'rgba(255,255,255,.75)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    return c;
  };
  const SMALL = sprite(8, 0.35), BIG = sprite(24, 0.12);
  const GOLD = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 48;
    const g = c.getContext('2d'), gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, 'rgba(255,250,228,1)'); gr.addColorStop(0.22, 'rgba(255,222,146,.95)'); gr.addColorStop(0.45, 'rgba(255,200,110,.4)'); gr.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 48, 48);
    return c;
  })();
  let flakes = [];
  // golden for a while (a card is finished, fx/celebrate.js): the falling snow changes colour and more
  // of it comes, then it is white again
  let goldAt = -1e9, more = [];
  const goldNow = () => { const u = clock - goldAt; return u < 0 || u > 5.4 ? 0 : Math.min(1, u / 0.7) * Math.min(1, (5.4 - u) / 1.8); };
  const ctxB = backC.getContext('2d'), ctxF = frontC.getContext('2d');
  function makeFlakes() {
    const n = Math.round(Math.min(150, W * H / (lite ? 7200 : 3600)));
    flakes = [];
    for (let i = 0; i < n; i += 1) flakes.push(flake(false, true));
    for (let i = 0; i < Math.round(n / 9); i += 1) flakes.push(flake(true, true));
  }
  function flake(front, anywhere) {
    const z = front ? rnd(0.75, 1) : rnd(0.1, 0.75);
    return {
      front, z, x: rnd(-20, W + 20), y: anywhere ? rnd(-20, H) : rnd(-40, -10),
      r: front ? rnd(3.5, 7) * z : rnd(0.7, 2.4) * (0.5 + z),
      a: front ? rnd(0.25, 0.5) : rnd(0.35, 0.9) * (0.4 + z * 0.8),
      vy: front ? rnd(38, 60) : 10 + z * rnd(16, 34), ph: rnd(0, 6.28), f: rnd(0.4, 1.1)
    };
  }
  function drawSnow(dt) {
    const wind = 14 * Math.sin(clock * 0.07) + 7 * Math.sin(clock * 0.19 + 1) + breeze() * 1.3;
    const gold = goldNow();
    ctxB.clearRect(0, 0, W, H); ctxF.clearRect(0, 0, W, H);
    for (const p of flakes) {
      p.y += p.vy * dt;
      p.x += (wind * p.z + Math.sin(clock * p.f + p.ph) * 9 * p.z) * dt;
      if (p.y > H + 20 || p.x < -30 || p.x > W + 30) Object.assign(p, flake(p.front, false), { x: rnd(-20, W + 40) });
      const g = p.front ? ctxF : ctxB, s = p.front ? BIG : SMALL, d = p.r * (p.front ? 2.6 : 2.2);
      if (gold < 1) { g.globalAlpha = p.a * (1 - gold); g.drawImage(s, p.x - d / 2, p.y - d / 2, d, d); }
      if (gold > 0) { g.globalAlpha = Math.min(1, p.a * 1.2) * gold; g.drawImage(GOLD, p.x - d, p.y - d, d * 2, d * 2); }
    }
    if (gold <= 0) { more = []; return; }
    ctxB.globalCompositeOperation = 'lighter';
    for (const p of more) {
      p.y += p.vy * dt;
      p.x += (wind * p.z + Math.sin(clock * p.f + p.ph) * 16 * p.z) * dt;
      if (p.y > H + 12) { p.y = -12; p.x = rnd(0, W); }
      const born = Math.max(0, Math.min(1, (clock - goldAt - p.wait) / 0.6)), r = p.r;
      ctxB.globalAlpha = gold * born * p.a * (0.75 + 0.25 * Math.sin(clock * 3 * p.f + p.ph));
      ctxB.drawImage(GOLD, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctxB.globalCompositeOperation = 'source-over';
  }

  // ---------------- cards ----------------
  // Lanes: parallel paths down to the lower left, far enough apart that two cards never touch,
  // however they turn. In a lane every card keeps the lane's speed, so none catches up another.
  const N = [DIR[1], -DIR[0]];                       // across the lanes
  let lanes = [];
  function make(isLetter) {
    const d = isLetter ? letter : designs[made++ % designs.length];
    const el = document.createElement('button');
    el.type = 'button';
    el.className = isLetter ? 'sky-card is-letter' : 'sky-card';
    el.setAttribute('aria-label', d.label);
    el.innerHTML = isLetter ? d.html : `<span class="sky-face is-front">${coverHTML(d.cover, d.to || '', currentLang()).replace(/(\/cover-\w+)\.webp/, '$1-m.webp')}<i class="sky-sheen"></i><i class="sky-shade"></i></span>
      <span class="sky-face is-back" style="--paper:${d.bg};--ink:${d.ink}"><i class="sky-shade"></i></span>`;
    layer.appendChild(el);
    const it = { el, design: d, isLetter: !!isLetter, sheens: el.querySelectorAll('.sky-sheen'), shades: el.querySelectorAll('.sky-shade') };
    let downAt = null;
    el.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
    el.addEventListener('click', e => {
      if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 12) return;
      if (!it.fly && it !== held && it.on) onPick(it);
    });
    return it;
  }
  let made = 0;
  function card(isLetter = false) { let it = items.find(o => o.isLetter === isLetter && !o.on && !o.fly && o !== held); if (!it) { it = make(isLetter); items.push(it); } return it; }
  // the next thing to come in: a card, or the letter if there is none about and it is time
  let letterAt = 0;
  const next = () => card(!!letter && clock >= letterAt && !items.some(o => o.isLetter && (o.on || o.fly || o === held)));
  function put(it, lane, s) {
    it.on = true; it.lane = lane; it.s = s;
    it.w = it.isLetter ? Math.round(lane.w * 1.6) : lane.w; it.h = Math.round(it.isLetter ? it.w / 1.5 : it.w * RATIO);
    it.tilt = rnd(-13, 13);
    // each card its own temper: some hardly turn, some spin
    it.spin = Math.random() < 0.25 ? rnd(1.8, 2.8) : rnd(0.45, 1.3);
    it.rz = rnd(0, 360); it.w0 = rnd(5, 12) * it.spin * (Math.random() < 0.5 ? -1 : 1); it.wT = it.w0; it.next = rnd(6, 14);
    it.ph = rnd(0, 6.28); it.ph2 = rnd(0, 6.28);
    Object.assign(it.el.style, { width: `${it.w}px`, height: `${it.h}px`, zIndex: String(10 + Math.round(lane.d * 80)), visibility: '' });
    it.el.hidden = false;
    const dim = String((1 - lane.d) * 0.4);
    it.shades.forEach(x => { x.style.opacity = dim; });
    lane.last = it;
  }
  function makeLanes() {
    const base = Math.round(Math.max(84, Math.min(150, Math.min(W, 560) * 0.27)));
    const r = Math.hypot(base, base * RATIO) / 2;
    const gap = 2 * r + 16;
    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    const pN = corners.map(([x, y]) => x * N[0] + y * N[1]), pS = corners.map(([x, y]) => x * DIR[0] + y * DIR[1]);
    const lo = Math.min(...pN), hi = Math.max(...pN);
    const n = Math.max(2, Math.floor((hi - lo) / gap) + 1);
    const first = (lo + hi) / 2 - (n - 1) * gap / 2;
    const depths = [0.75, 1, 0.55, 0.9, 0.65, 1, 0.8];
    lanes = [];
    for (let k = 0; k < n; k += 1) {
      const d = depths[k % depths.length];
      lanes.push({
        p: first + k * gap, d, w: Math.round(base * lerp(0.84, 1, d)), r,
        v: rnd(9, 24) * lerp(0.85, 1.1, d) * Math.min(1.3, Math.max(0.85, H / 800)), k: 1, kT: 1, gustIn: rnd(3, 16),
        sMin: Math.min(...pS) - r, sMax: Math.max(...pS) + r, last: null, room: 0
      });
    }
    items.forEach(it => { it.on = false; it.el.hidden = true; });
    // already under way: each lane partly filled, at random distances
    for (const lane of lanes) {
      let s = lane.sMax - rnd(0, 2 * r + 120);
      while (s > lane.sMin) { put(card(), lane, s); s -= 2 * r + rnd(30, 190); }
      lane.room = 2 * r + rnd(30, 190);
    }
    // the letter takes the place of the card nearest the middle, a little high
    if (letter) {
      const far = it => { const p = pose(it); return Math.hypot(p.x - W * 0.5, p.y - H * 0.4); };
      const near = items.filter(it => it.on && !it.isLetter && it !== held).sort((a, b) => far(a) - far(b))[0];
      if (near && held !== items.find(it => it.isLetter)) { near.on = false; near.el.hidden = true; put(card(true), near.lane, near.s); }
    }
  }
  function pose(it) {
    const { lane } = it;
    const sway = Math.sin(clock * 0.21 + it.ph) * 5;
    return {
      x: lane.p * N[0] + it.s * DIR[0] + sway * N[0], y: lane.p * N[1] + it.s * DIR[1] + sway * N[1], k: 1,
      rz: it.isLetter ? it.tilt + Math.sin(clock * 0.27 + it.ph) * 7 : it.rz, ry: Math.sin(clock * 0.19 + it.ph) * 16, rx: Math.sin(clock * 0.15 + it.ph2) * 8
    };
  }
  function draw(it, p) {
    it.el.style.transform = `translate3d(${(p.x - it.w / 2).toFixed(1)}px,${(p.y - it.h / 2).toFixed(1)}px,0) perspective(${Math.round(it.w * 6)}px) scale(${p.k.toFixed(4)}) rotateZ(${p.rz.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) rotateX(${p.rx.toFixed(2)}deg)`;
    // light across the card as it tilts
    const shift = `${(p.ry * 2.2).toFixed(0)}%`, op = (0.12 + Math.abs(p.ry) / 60).toFixed(2);
    if (it.shift !== shift) { it.shift = shift; it.sheens.forEach(x => { x.style.translate = shift; x.style.opacity = op; }); }
  }

  function step(now) {
    raf = 0;
    if (!running) return;
    // on phones: 30 frames a second with cards about, 20 for snow alone; flights stay at full speed
    if (lite && now - last < (cardsOn ? 30 : 46) && !items.some(it => it.fly)) { raf = requestAnimationFrame(step); return; }
    const dt = Math.min(0.06, (now - last) / 1000 || 0);
    last = now;
    clock += dt;
    pace += (paceTo - pace) * (1 - Math.exp(-dt / 0.8));
    drawSnow(dt);
    if (cardsOn) {
      for (const lane of lanes) {
        // now and then a gust takes one lane: its cards fall and spin much faster for a few seconds
        lane.gustIn -= dt;
        if (lane.gustIn <= 0) {
          const gust = lane.kT === 1 && Math.random() < 0.55;
          lane.kT = gust ? rnd(3, 5.5) : 1;
          lane.gustIn = gust ? rnd(1.6, 3) : rnd(6, 16);
        }
        lane.k += (lane.kT - lane.k) * (1 - Math.exp(-dt / (lane.kT > lane.k ? 0.6 : 1.4)));
        lane.room -= lane.v * lane.k * pace * dt;   // room behind the last card: the next one comes in
        if (lane.room <= 0) { put(next(), lane, lane.sMin); lane.room = 2 * lane.r + rnd(30, 190); }
      }
      const flying = items.some(it => it.fly);
      for (const it of items) {
        if (it.fly) {
          const f = it.fly, t = Math.min(1, (now - f.t0) / f.dur), e = ease(t), p = {};
          for (const key of ['x', 'y', 'k', 'rz', 'ry', 'rx']) p[key] = lerp(f.from[key], f.to[key], e);
          draw(it, p);
          if (t >= 1) { it.fly = null; f.done(); }
          continue;
        }
        if (!it.on) continue;
        it.s += it.lane.v * it.lane.k * pace * dt;               // a card in hand keeps its place in the lane moving
        it.next -= dt;
        if (it.next <= 0) {                           // the turn: now and then a new speed, sometimes the other way
          it.next = rnd(7, 15);
          const keep = Math.random() < 0.7 ? Math.sign(it.wT) : -Math.sign(it.wT);
          it.wT = keep * rnd(4, 12) * it.spin;
        }
        it.w0 += (it.wT - it.w0) * (1 - Math.exp(-dt / 4));
        it.rz += it.w0 * dt * pace * (1 + (it.lane.k - 1) * 0.7);
        if (it.s > it.lane.sMax) { if (it === held) continue; it.on = false; it.el.hidden = true; if (it.isLetter) letterAt = clock + letter.pause(); continue; }
        if (it !== held && (!flying || (it.skip = !it.skip))) draw(it, pose(it));      // (behind a flight the others move every other frame)
      }
    }
    // now and then a card passing near the middle lights up: it can be picked
    if (cardsOn && !held && pace > 0.9 && clock - lastGlint > 5.5) {
      lastGlint = clock;
      const near = items.filter(it => it.on && !it.fly).map(it => ({ it, p: pose(it) }))
        .filter(({ p }) => p.x > W * 0.2 && p.x < W * 0.8 && p.y > H * 0.15 && p.y < H * 0.7)
        .sort((a, b) => b.it.lane.d - a.it.lane.d)[0];
      if (near) { near.it.el.classList.remove('is-glint'); void near.it.el.offsetWidth; near.it.el.classList.add('is-glint'); setTimeout(() => near.it.el.classList.remove('is-glint'), 1900); }
    }
    raf = requestAnimationFrame(step);
  }

  function resize() {
    W = root.clientWidth; H = root.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(lite ? 1 : 1.5, window.devicePixelRatio || 1);
    for (const [c, g] of [[backC, ctxB], [frontC, ctxF]]) {
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    makeFlakes();
    makeLanes();
    if (still) { clock = 3; drawSnow(0); items.forEach(it => { if (it.on && it !== held) draw(it, pose(it)); }); }
  }
  window.addEventListener('resize', () => { if (running) resize(); else W = 0; }, { passive: true });

  // ---------------- flights ----------------
  const fly = (it, from, to, dur) => new Promise(done => {
    if (still) { draw(it, to); done(); return; }
    it.fly = { from, to, t0: performance.now(), dur, done };
    if (!raf && running) { last = performance.now(); raf = requestAnimationFrame(step); }
  });
  // turned on the way it was turning, at least a little further, until it stands upright
  const upright = (rz, dir) => (dir >= 0 ? Math.ceil((rz + 40) / 360) : Math.floor((rz - 40) / 360)) * 360;

  return {
    start() {
      if (running) return;
      running = true;
      root.hidden = false;
      if (!W) resize();
      if (still) return;
      last = performance.now();
      raf = requestAnimationFrame(step);
    },
    stop() { running = false; cancelAnimationFrame(raf); raf = 0; },
    setCards(on) {
      cardsOn = !!on;
      layer.hidden = !cardsOn;
      if (cardsOn && still && W) items.forEach(it => { if (it.on && it !== held) draw(it, pose(it)); });
    },
    gold() {
      if (still || !running) return;
      goldAt = clock;
      more = Array.from({ length: Math.round(Math.min(170, W * H / 2200)) }, () => { const z = Math.random(); return { z: 0.3 + z * 0.7, x: rnd(0, W), y: rnd(-10, H), r: 2.4 + 6.5 * z * z, vy: 30 + 62 * z, a: 0.35 + 0.65 * z, ph: rnd(0, 6.28), f: rnd(0.5, 1.5), wait: rnd(0, 0.7) }; });
    },
    setPaused(p) { paceTo = p ? 0.3 : 1; root.classList.toggle('is-dim', !!p); },
    get held() { return held; },
    // a card that is well on screen, the nearer the likelier
    anyCard() {
      const seen = items.filter(it => it.on && !it.isLetter && it !== held && !it.fly && (() => { const p = pose(it); return p.x > it.w * 0.5 && p.x < W - it.w * 0.5 && p.y > it.h * 0.4 && p.y < H * 0.75; })());
      const list = seen.length ? seen : items.filter(it => it.on && !it.isLetter && it !== held);
      return list.sort((a, b) => b.lane.d - a.lane.d)[Math.floor(Math.random() * Math.min(3, list.length))];
    },
    // into the middle, where `rect` (the real card's cover) is
    async lift(it, rect) {
      held = it;
      it.el.classList.add('is-held');
      const from = pose(it);
      const to = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, k: rect.width / it.w, rz: it.isLetter ? 0 : upright(from.rz, it.w0), rx: 0, ry: 0 };
      await fly(it, from, to, 820);
      it.liftedRz = to.rz;
    },
    // and back to its lane, where it would be by now, to drift on
    async drop(it, rect) {
      const dur = 780;
      it.s += it.lane.v * 0.3 * dur / 1000;
      const back = pose(it);
      const rz0 = it.liftedRz || 0;
      const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, k: rect.width / it.w, rz: rz0, rx: 0, ry: 0 };
      if (!it.isLetter) back.rz = rz0 + Math.sign(it.w0 || 1) * rnd(20, 50);
      draw(it, from);
      held = null;
      const wasOn = it.on;
      it.on = false;                                  // not moved by the lane while flying
      await fly(it, from, back, dur);
      it.rz = back.rz;
      it.on = wasOn && it.s < it.lane.sMax;
      if (!it.on) it.el.hidden = true;
      it.el.classList.remove('is-held');
    },
    // back in the stream at once (leaving the home page with a card in hand)
    reset() {
      if (!held) return;
      const it = held;
      held = null;
      it.fly = null;
      it.el.classList.remove('is-held');
      it.el.style.visibility = '';
    },
    hide(it, on) { it.el.style.visibility = on ? 'hidden' : ''; }
  };
}
