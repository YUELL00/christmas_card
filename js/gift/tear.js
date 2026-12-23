// Tearing the wrapping paper off a gift (used by unwrap.js).
//
// A finger takes hold of the paper and pulls: the sheet splits along two ragged lines that run away from
// the finger, and the strip between them curls back over itself and follows it, its plain back showing.
// Letting go rips the strip through to the far side; it comes loose, bends in the air and flutters down.
//
// Everything is in the paper's own px. A strip has its own frame: s runs from its tip along the pull,
// v across it. The strip's picture (front, back, shadow) is cut out once, when its direction is known;
// the sheet itself is cut a little further every time the fold moves on.

import { noiseBurst, sfx, buzz } from '../fx/audio.js';

const BACK = '#f8f1e3', CORE = '#fffaf0';
const PI = Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = x => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

function surface(w, h, dpr) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * dpr)); c.height = Math.max(1, Math.ceil(h * dpr));
  const x = c.getContext('2d');
  x.scale(dpr, dpr);
  return [c, x];
}

// smooth noise in -1..1 with a given wavelength
function noise(wave) {
  const at = new Map(), v = i => { if (!at.has(i)) at.set(i, Math.random() * 2 - 1); return at.get(i); };
  return s => { const q = s / wave, i = Math.floor(q); return mix(v(i), v(i + 1), smooth(q - i)); };
}

// paper: { canvas, ctx, w0, h0, s, dpr }; color: its main colour (for the little scraps)
export function createTearing(paper, color) {
  const P = paper, S = P.s;
  const strips = [], scraps = [];
  let held = null;                 // what the finger holds
  let pulls = 0, last = { x: 1, y: 0 };

  // ---- where there is still paper (a coarse map) ----
  const M = 56, probe = document.createElement('canvas');
  probe.width = probe.height = M;
  const pctx = probe.getContext('2d', { willReadFrequently: true });
  let map = null;
  function survey() {
    pctx.clearRect(0, 0, M, M);
    pctx.drawImage(P.canvas, 0, 0, M, M);
    map = pctx.getImageData(0, 0, M, M).data;
  }
  survey();
  const has = (x, y) => {
    if (x < 0 || y < 0 || x >= P.w0 || y >= P.h0) return false;
    return map[(Math.floor(y / P.h0 * M) * M + Math.floor(x / P.w0 * M)) * 4 + 3] > 70;
  };
  function left() {
    survey();
    let n = 0;
    for (let i = 3; i < map.length; i += 4) if (map[i] > 60) n += 1;
    return n / (M * M);
  }
  // the part of the line o + d·t that lies on the box
  function across(o, d) {
    let a = -1e9, b = 1e9;
    for (const [p, q, w] of [[o.x, d.x, P.w0], [o.y, d.y, P.h0]]) {
      if (Math.abs(q) < 1e-6) { if (p < 0 || p > w) return null; continue; }
      const t0 = -p / q, t1 = (w - p) / q;
      a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1));
    }
    return b > a ? [a, b] : null;
  }

  // ---- a strip ----
  // from p, along d. whole: everything that is left, in one sheet.
  function makeStrip(p, d, whole = false) {
    const n = { x: -d.y, y: d.x };
    let o = { ...p }, back = 0, open = true;
    if (!whole) {
      survey();
      const step = S * 0.02;
      if (!has(o.x, o.y)) {        // the finger is on a bare spot: the paper ahead is taken
        let t = 0;
        while (t < S * 2.4 && !has(o.x + d.x * t, o.y + d.y * t)) t += step;
        if (t >= S * 2.4) return null;
        o = { x: o.x + d.x * t, y: o.y + d.y * t };
      }
      while (back < S * 0.36 && has(o.x - d.x * back, o.y - d.y * back)) back += step;
      open = back < S * 0.36;      // near an edge the strip starts at the edge; further in, at a point
      if (!open) back = S * 0.05;
    }
    const half = whole ? () => S * 4 : open
      ? s => S * 0.15 + Math.min(s, S) * 0.05
      : s => S * 0.17 * (1 - Math.exp(-Math.max(0, s) / (S * 0.11))) + Math.min(s, S) * 0.045;
    const reachV = whole ? Math.hypot(P.w0, P.h0) : S * 0.27;
    let s0 = -back, s1 = 0;
    for (let i = -4; i <= 4; i += 1) {
      const t = across({ x: o.x + n.x * reachV * i / 4, y: o.y + n.y * reachV * i / 4 }, d);
      if (!t) continue;
      s1 = Math.max(s1, t[1]);
    }
    if (whole) {
      const along = [[0, 0], [P.w0, 0], [0, P.h0], [P.w0, P.h0]].map(([x, y]) => (x - o.x) * d.x + (y - o.y) * d.y);
      s0 = Math.min(...along); s1 = Math.max(...along);
    }
    if (open && !whole) s0 -= S * 0.07;             // a little beyond the edge, so nothing is left hanging there
    const E = { x: o.x + d.x * s0, y: o.y + d.y * s0 };
    const len = s1 - s0 + 2, ds = 3, count = Math.ceil(len / ds) + 1;
    // the two torn lines: a slow wander, a quicker one, and the ragged grain of the paper
    const side = () => {
      const a = noise(S * 0.19), b = noise(S * 0.045), c = noise(5), rim = noise(S * 0.06), out = [], edge = [];
      for (let i = 0; i < count; i += 1) {
        const s = i * ds, h = half(s), k = Math.min(1, h / (S * 0.1));
        out.push(whole ? reachV : Math.max(0.4, h + (a(s) * S * 0.024 + b(s) * S * 0.010 + c(s) * 1.5 + (Math.random() - 0.5) * 1.1) * k));
        edge.push((0.45 + 0.55 * Math.abs(rim(s))) * S * 0.021 + Math.random() * 0.9);
      }
      return { out, edge };
    };
    const L = side(), R = side();
    const V = Math.min(reachV, Math.max(...L.out, ...R.out)) + 3;
    const st = { E, d, n, len, ds, L, R, V, whole, start: (p.x - E.x) * d.x + (p.y - E.y) * d.y, fold: 0, rho: 1, lat: 0, tip: 0, state: 'held', cut: 0, v: 0, age: 0 };
    paint(st);
    return st;
  }
  // the outline between s0 and s1, `out` further out than the torn lines
  function outline(st, s0, s1) {
    const p = new Path2D(), at = (a, s) => { const q = clamp(s / st.ds, 0, a.length - 1.001), i = Math.floor(q); return mix(a[i], a[i + 1], q - i); };
    const i0 = Math.ceil(s0 / st.ds), i1 = Math.floor(s1 / st.ds);
    p.moveTo(s0, -at(st.L.out, s0));
    for (let i = i0; i <= i1; i += 1) p.lineTo(i * st.ds, -st.L.out[Math.min(i, st.L.out.length - 1)]);
    p.lineTo(s1, -at(st.L.out, s1)); p.lineTo(s1, at(st.R.out, s1));
    for (let i = i1; i >= i0; i -= 1) p.lineTo(i * st.ds, st.R.out[Math.min(i, st.R.out.length - 1)]);
    p.lineTo(s0, at(st.R.out, s0));
    p.closePath();
    return p;
  }
  // front, back, a black copy (for shading) and a soft one (for the shadow)
  function paint(st) {
    const { E, d, n, len, V } = st, dpr = P.dpr;
    const shape = outline(st, 0, len);
    const [front, f] = surface(len, V * 2, dpr);
    f.translate(0, V);
    f.save(); f.clip(shape);
    f.transform(d.x, n.x, d.y, n.y, -(E.x * d.x + E.y * d.y), -(E.x * n.x + E.y * n.y));
    f.drawImage(P.canvas, 0, 0, P.w0, P.h0);
    f.restore();
    const [backC, b] = surface(len, V * 2, dpr);
    b.drawImage(front, 0, 0, len, V * 2);
    b.globalCompositeOperation = 'source-in'; b.fillStyle = BACK; b.fillRect(0, 0, len, V * 2);
    b.globalCompositeOperation = 'source-atop';
    b.globalAlpha = 0.1; b.drawImage(front, 0, 0, len, V * 2);          // the print shows through a little
    b.globalAlpha = 1;
    // soft creases across the back
    for (let i = 0, m = Math.round(len / (S * 0.12)); i < m; i += 1) {
      const x = Math.random() * len, w = S * (0.02 + Math.random() * 0.05), g = b.createLinearGradient(x, 0, x + w, S * 0.02);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.45, `rgba(120,92,56,${0.03 + Math.random() * 0.05})`); g.addColorStop(0.55, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      b.fillStyle = g; b.fillRect(x, 0, w, V * 2);
    }
    if (!st.whole) for (const c of [f, b]) {        // the torn edge shows the paper's white core
      c.save(); if (c === b) c.translate(0, V);
      c.globalCompositeOperation = 'source-atop'; c.strokeStyle = CORE; c.lineWidth = S * 0.012; c.lineJoin = 'round'; c.stroke(shape); c.restore();
    }
    const [dark, k] = surface(len, V * 2, Math.min(1, dpr));
    k.drawImage(front, 0, 0, len, V * 2); k.globalCompositeOperation = 'source-in'; k.fillStyle = '#2c1c0c'; k.fillRect(0, 0, len, V * 2);
    // shadow at a quarter size: the blur is cheap there
    const pad = 28, q = 0.25, [soft, z] = surface(len + pad * 2, V * 2 + pad * 2, q);
    z.shadowColor = '#2c1c0c'; z.shadowBlur = 5; z.shadowOffsetX = 4000;
    z.drawImage(dark, pad - 4000 / q, pad, len, V * 2);
    Object.assign(st, { front, back: backC, dark, soft, pad });
  }

  // the sheet is cut as far as the fold has come; what stays keeps a white torn edge
  function cutTo(st, s) {
    const from = Math.max(0, st.cut - 1), to = Math.min(st.len, s);
    if (to - st.cut < 0.5) return;
    const c = P.ctx, { E, d, n } = st;
    c.save();
    c.transform(d.x, d.y, n.x, n.y, E.x, E.y);
    if (!st.whole) {
      c.globalCompositeOperation = 'source-atop';
      const a = Math.floor(from / st.ds), b = Math.min(st.L.out.length - 1, Math.ceil(to / st.ds));
      for (const [q, sg] of [[st.L, -1], [st.R, 1]]) {
        for (const [grow, fill] of [[1.5, 'rgba(70,45,20,.16)'], [1, CORE]]) {
          c.beginPath();
          for (let i = a; i <= b; i += 1) c.lineTo(i * st.ds, sg * (q.out[i] - 2));
          for (let i = b; i >= a; i -= 1) c.lineTo(i * st.ds, sg * (q.out[i] + q.edge[i] * grow));
          c.closePath(); c.fillStyle = fill; c.fill();
        }
      }
    }
    c.globalCompositeOperation = 'destination-out';
    c.fill(outline(st, from, to));
    c.restore();
    st.cut = to;
  }

  // ---- the finger ----
  function begin(p) { held = { p0: p, at: p, st: null, best: 0, t: performance.now(), v: 0, grain: 0 }; pulls += 1; buzz(5); }

  function move(p) {
    if (!held) return;
    const h = held, t = performance.now();
    if (!h.st) {
      const dx = p.x - h.p0.x, dy = p.y - h.p0.y, m = Math.hypot(dx, dy);
      if (m < Math.max(7, S * 0.03)) return;
      h.st = makeStrip(h.p0, { x: dx / m, y: dy / m });
      if (!h.st) { held = { ...h, p0: p, at: p }; return; }
      strips.push(h.st);
      last = h.st.d;
      noiseBurst({ dur: 0.09, f0: 3400, f1: 1500, q: 0.8, vol: 0.12, room: 0.05 });
    }
    const st = h.st, L = (p.x - h.p0.x) * st.d.x + (p.y - h.p0.y) * st.d.y;
    const speed = Math.hypot(p.x - h.at.x, p.y - h.at.y) / Math.max(4, t - h.t) * 1000;
    h.v = mix(h.v, speed, 0.4); h.at = p; h.t = t; h.best = Math.max(h.best, L);
    st.lat = clamp((p.x - h.p0.x) * st.n.x + (p.y - h.p0.y) * st.n.y, -S * 0.22, S * 0.22);
    // turned round: this strip is done, the next one starts here
    if (h.best > S * 0.1 && L < h.best - S * 0.13) { release(); begin(p); return; }
    // the tip runs after the finger until it is right under it
    const T = (Math.max(0, st.start) + Math.max(0, L)) * smooth(L / (Math.max(0, st.start) * 0.6 + S * 0.05));
    const loose = Math.min(S * 0.055, T / PI * 0.9);
    const before = st.fold;
    st.fold = Math.min(st.len, Math.max(st.fold, (T + PI * loose) / 2));
    st.rho = clamp((2 * st.fold - T) / PI, loose, Math.max(loose, S * 0.12));
    cutTo(st, st.fold);
    h.grain += st.fold - before;
    if (h.grain > S * 0.022) { h.grain = 0; sfx.grain(Math.min(1, h.v / 1400)); buzz(3); }
    if (st.fold > st.len * 0.93) release();
  }

  function release() {
    if (!held) return;
    const h = held;
    held = null;
    if (!h.st) {                                   // only a tap: a strip comes off by itself, towards the far side
      h.st = makeStrip(h.p0, h.p0.x > P.w0 / 2 ? { x: -0.985, y: 0.17 } : { x: 0.985, y: 0.17 });
      if (!h.st) return;
      strips.push(h.st);
      last = h.st.d;
    }
    rip(h.st, h.v);
  }
  function rip(st, v = 0) {
    st.state = 'rip';
    st.v = clamp(v * 0.6, 500, 1500);
    st.rho = Math.max(st.rho, 2);
    sfx.rip();
    buzz([8, 14, 8]);
  }

  // what is left comes off in one sheet
  function finish() {
    if (held) release();
    strips.forEach(st => { if (st.state === 'rip') { cutTo(st, st.len); st.fold = st.len; } });
    const m = Math.hypot(last.x * 0.7, 1), st = makeStrip({ x: P.w0 / 2, y: P.h0 / 2 }, { x: last.x * 0.7 / m, y: -1 / m }, true);
    strips.push(st);
    rip(st, 1700);
  }

  // ---- time ----
  function step(dt, onLoose) {
    for (const st of strips) {
      st.age += dt;
      if (st.state === 'rip') {
        st.v = Math.min(3200, st.v + (st.whole ? 5200 : 6500) * dt);
        const was = st.fold;
        st.fold = Math.min(st.len, st.fold + st.v * dt);
        st.rho = mix(st.rho, S * (st.whole ? 0.11 : 0.065), 1 - Math.exp(-9 * dt));
        cutTo(st, st.fold);
        if (!st.whole && Math.random() < 0.75) scrap(st, mix(was, st.fold, Math.random()));
        if (st.fold >= st.len) { letGo(st); if (onLoose) onLoose(); }
      } else if (st.state === 'fall') {
        const f = st.f;
        f.t += dt;
        const drag = Math.exp(-1.7 * dt);
        f.vx = f.vx * drag + Math.sin(f.t * 5 + f.seed) * 420 * dt; f.vy = f.vy * drag + 2100 * dt;
        f.x += f.vx * dt; f.y += f.vy * dt;
        f.rot += f.vr * dt; f.phi += f.vf * dt;
      }
    }
    for (let i = strips.length - 1; i >= 0; i -= 1) if (strips[i].state === 'fall' && (strips[i].f.y > P.h0 * 3 + S || strips[i].f.t > 3)) strips.splice(i, 1);
    for (const c of scraps) { c.vx *= Math.exp(-2 * dt); c.vy = c.vy * Math.exp(-2 * dt) + 1500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.life -= dt; }
    for (let i = scraps.length - 1; i >= 0; i -= 1) if (scraps[i].life <= 0) scraps.splice(i, 1);
  }
  function scrap(st, s) {
    if (scraps.length > 40) return;
    const right = Math.random() < 0.5, q = right ? st.R : st.L, v = (right ? 1 : -1) * q.out[Math.min(q.out.length - 1, Math.floor(s / st.ds))];
    const x = st.E.x + st.d.x * s + st.n.x * v, y = st.E.y + st.d.y * s + st.n.y * v;
    if (!(x > 0 && y > 0 && x < P.w0 && y < P.h0)) return;
    scraps.push({ x, y, vx: st.d.x * 160 + (Math.random() - 0.5) * 220, vy: st.d.y * 160 - 90 - Math.random() * 160, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14, r: S * (0.006 + Math.random() * 0.012), c: Math.random() < 0.45 ? color : CORE, k: 0.35 + Math.random() * 0.6, life: 0.9 + Math.random() * 0.5 });
  }

  // ---- the bent strip: where each part of it is ----
  // nodes along it from the fold (or its far end) back to the tip: s on the paper, u along the pull, z height
  function bend(st) {
    const out = [];
    if (st.state !== 'fall') {
      const total = st.fold, curl = Math.min(total, st.rho * PI * 0.94), N = 11;
      let u = st.fold, z = 0, a = 0;
      const push = (th) => out.push({ s: total - a, u, z, th, v: st.lat * Math.pow(total > 0 ? a / total : 0, 1.3) });
      push(0);
      const go = (da, th) => { u -= Math.cos(th) * da; z += Math.sin(th) * da; a += da; push(th); };
      for (let i = 0; i < N; i += 1) go(curl / N, (i + 0.5) / N * curl / st.rho);
      const rest = total - curl;
      if (rest > 0.5) for (let i = 0; i < 3; i += 1) go(rest / 3, PI * (0.94 + 0.045 * (i + 1) / 3));
      return out;
    }
    const f = st.f, N = 16, w = smooth(f.t / 0.34), da = st.len / N;
    let u = 0, z = 0;
    out.push({ s: st.len, u, z, th: 0, v: 0 });
    for (let i = 0; i < N; i += 1) {
      const a = (i + 0.5) * da, held0 = Math.min(PI * 0.96, a / st.rho);
      const th = mix(held0, f.phi + f.curl * (a / st.len - 0.5) + Math.sin(a / st.len * 5 + f.t * 7) * 0.22, w);
      u -= Math.cos(th) * da; z += Math.sin(th) * da;
      out.push({ s: st.len - (i + 1) * da, u, z, th, v: st.lat * (1 - w) * Math.pow((i + 1) / N, 1.3) });
    }
    const mu = out.reduce((n, o) => n + o.u, 0) / out.length, mz = out.reduce((n, o) => n + o.z, 0) / out.length;
    out.mid = mu;
    out.forEach(o => { o.u -= mu; o.z -= mz; });
    return out;
  }
  function letGo(st) {
    cutTo(st, st.len);
    st.state = 'fall';
    st.f = { t: 0, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vr: (Math.random() - 0.5) * 2.4, phi: PI, vf: (Math.random() < 0.5 ? -1 : 1) * (2.4 + Math.random() * 2.6), curl: (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.9), seed: Math.random() * 6 };
    const mid = bend(st).mid + st.len, k = Math.min(st.v, 1500) * 0.62;
    Object.assign(st.f, { x: st.E.x + st.d.x * mid, y: st.E.y + st.d.y * mid, vx: st.d.x * k, vy: st.d.y * k - 160 });
    if (st.whole) { st.f.curl *= 0.7; st.f.vf *= 0.6; }
    noiseBurst({ dur: 0.18, f0: 2400, f1: 700, q: 0.7, vol: 0.07 });
  }

  // ---- drawing (the context is in paper px) ----
  function drawSheet(ctx) {
    ctx.save();
    ctx.shadowColor = 'rgba(50,30,12,.42)'; ctx.shadowBlur = S * 0.03 * P.dpr; ctx.shadowOffsetY = S * 0.008 * P.dpr;
    ctx.drawImage(P.canvas, 0, 0, P.w0, P.h0);
    ctx.restore();
  }
  function drawStrip(ctx, st) {
    if (st.state !== 'fall' && st.fold < 1.5) return;
    const nodes = bend(st), { len, V } = st, H = V * 2, falling = st.state === 'fall';
    const frame = () => {
      if (falling) { ctx.translate(st.f.x, st.f.y); ctx.rotate(st.f.rot); ctx.transform(st.d.x, st.d.y, st.n.x, st.n.y, 0, 0); }
      else ctx.transform(st.d.x, st.d.y, st.n.x, st.n.y, st.E.x, st.E.y);
    };
    if (!falling) {                                 // the shadow of the turned part on the paper under it
      const tip = nodes[nodes.length - 1], lift = Math.min(1, tip.z / (S * 0.1)), a = st.fold - st.rho, b = Math.max(a + 2, tip.u), w = Math.min(st.fold, b - a), pad = st.pad;
      ctx.save();
      ctx.translate(S * 0.006, S * (0.012 + 0.035 * lift));
      frame();
      ctx.globalAlpha *= 0.42;
      ctx.transform(-1, 0, 0, 1, a + w, tip.v * 0.6);         // folded over: it lies the other way round
      const q = st.soft.width / (len + pad * 2);                // only the part that is turned over
      ctx.drawImage(st.soft, 0, 0, (pad + w) * q, st.soft.height, -pad, -V - pad, pad + w, H + pad * 2);
      ctx.restore();
    }
    ctx.save();
    if (falling) { ctx.shadowColor = 'rgba(40,24,10,.22)'; }
    frame();
    const parts = [];
    for (let i = 1; i < nodes.length; i += 1) {
      const p = nodes[i - 1], q = nodes[i];             // p.s > q.s
      if (p.s - q.s < 0.05 || Math.abs(p.u - q.u) < 0.12) continue;
      parts.push([p, q, (p.z + q.z) / 2]);
    }
    if (falling) parts.sort((a, b) => a[2] - b[2]);
    for (const [p, q, z] of parts) {
      const face = Math.cos(q.th) > 0, k = (p.u - q.u) / (p.s - q.s), sc = 1 + clamp(z, -S, S) / (S * 7);
      const over = Math.min(0.7 / Math.abs(k), 3), s0 = Math.max(0, q.s - over), s1 = Math.min(len, p.s + over);
      ctx.save();
      ctx.transform(k, 0, 0, sc, q.u - q.s * k, (p.v + q.v) / 2);
      const pic = face ? st.front : st.back, kx = pic.width / len;
      ctx.drawImage(pic, s0 * kx, 0, (s1 - s0) * kx, pic.height, s0, -V, s1 - s0, H);
      const turn = Math.abs(Math.sin(q.th)), shade = face ? 0.42 * turn : 0.3 * Math.pow(turn, 1.4);
      if (shade > 0.01) {
        const kd = st.dark.width / len;
        ctx.globalAlpha *= shade;
        ctx.drawImage(st.dark, s0 * kd, 0, (s1 - s0) * kd, st.dark.height, s0, -V, s1 - s0, H);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function draw(ctx, sheet = true) {
    if (sheet) drawSheet(ctx);
    for (const st of strips) drawStrip(ctx, st);
    for (const c of scraps) {
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.scale(1, c.k);
      ctx.globalAlpha *= clamp(c.life * 3, 0, 1);
      ctx.fillStyle = c.c;
      ctx.beginPath(); ctx.moveTo(-c.r, -c.r * 0.7); ctx.lineTo(c.r * 0.9, -c.r); ctx.lineTo(c.r, c.r * 0.5); ctx.lineTo(-c.r * 0.3, c.r); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  return {
    begin, move, release, finish, step, draw, left,
    get held() { return !!held; },
    get pulls() { return pulls; },
    get busy() { return strips.some(st => st.state !== 'fall'); }
  };
}
