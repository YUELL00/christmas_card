// How things move under a finger, and after it lets go. One set of rules for every drag:
//   - the thing follows the finger one to one, from wherever it happens to be (also mid-flight);
//   - past an edge it resists more and more instead of stopping dead;
//   - on release it goes where the throw was heading, starting at the finger's own speed.

// The finger's speed over its last 80 ms (px/s). A finger that stopped before letting go has none.
// Times are the events' own (e.timeStamp): a busy phone handles them late, but knows when they were.
export function tracker() {
  let pts = [];
  return {
    add(v, t = performance.now()) { pts.push([t, v]); pts = pts.filter(p => t - p[0] < 80); },
    velocity(t = performance.now()) {
      const p = pts.filter(q => t - q[0] < 80);
      if (p.length < 2) return 0;
      const a = p[0], b = p[p.length - 1];
      return b[0] - a[0] < 8 ? 0 : (b[1] - a[1]) / (b[0] - a[0]) * 1000;
    }
  };
}

// How much further a throw of v px/s would coast.
export const project = (v, d = 0.997) => (v / 1000) * d / (1 - d);

// Is it going on in the direction it was moved (`x` so far), on a way of `size`? A quick flick is
// enough by itself, however short; a slow drag has to get over a quarter of the way.
export const goesOn = (x, v, size) => {
  const d = Math.sign(x), fwd = v * d;
  return d !== 0 && fwd > -150 && (fwd > 260 || Math.abs(x) + project(fwd) > size * 0.28);
};

// Swiping through a row (`x` = how far this one is out of place, `from` = how far it was when the
// finger came down, not 0 when it was caught still arriving). 1 = on to the next, -1 = back, 0 = stay.
export function turnTo(x, from, v, size) {
  if (from * x > 0 && v * x < 0 && Math.abs(v) > 260) return v < 0 ? 1 : -1;    // one more flick
  return goesOn(x, v, size) ? (x < 0 ? 1 : -1) : 0;
}

// Resistance past an edge: `over` px beyond it, on something `size` px big.
export const rubber = (over, size) => (over * size * 0.55) / (size + 0.55 * Math.abs(over));

// A spring from `from` to `to`, starting at v units/s. damping 1 = settles without bouncing;
// response = roughly how many seconds it takes. step(value) runs every frame; returns { stop }.
export function spring({ from, to = 0, v = 0, damping = 1, response = 0.36, eps = 0.4, step, done }) {
  const w = 2 * Math.PI / response, c = 2 * damping * w, k = w * w;
  let x = from - to, last = performance.now(), raf = 0, on = true;
  const tick = now => {
    if (!on) return;
    let dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 240);
      v += (-k * x - c * v) * h;
      x += v * h;
      dt -= h;
    }
    if (Math.abs(x) < eps && Math.abs(v) < eps * 12) { on = false; step(to); if (done) done(); return; }
    step(to + x);
    raf = requestAnimationFrame(tick);
  };
  step(from);
  raf = requestAnimationFrame(tick);
  return { stop() { on = false; cancelAnimationFrame(raf); } };
}

// Pull a sheet down by its head to put it away. close() runs once it is let go downwards;
// `leave`: slide the sheet out before that (for sheets that close() simply hides).
export function pullToClose(head, panel, close, { enabled = () => true, leave = false } = {}) {
  let pull = null, y = 0, run = null, mutedUntil = 0;
  const put = v => { y = v; panel.style.translate = Math.abs(v) < 0.1 ? '' : `0 ${v.toFixed(1)}px`; };
  head.classList.add('is-pull');
  head.addEventListener('pointerdown', e => {
    if (!enabled() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (run) { run.stop(); run = null; }
    pull = { id: e.pointerId, y0: e.clientY - y, at: e.clientY, moved: Math.abs(y) > 1, speed: tracker() };
    pull.speed.add(e.clientY, e.timeStamp);
  });
  window.addEventListener('pointermove', e => {
    if (!pull || e.pointerId !== pull.id) return;
    pull.speed.add(e.clientY, e.timeStamp);
    if (!pull.moved) {
      if (Math.abs(e.clientY - pull.at) < 8) return;
      pull.moved = true;
      pull.y0 = e.clientY;
    }
    const dy = e.clientY - pull.y0;
    put(dy > 0 ? dy : rubber(dy, 60));
  });
  const end = e => {
    if (!pull || e.pointerId !== pull.id) return;
    const { moved, speed } = pull;
    pull = null;
    if (!moved) return;
    mutedUntil = performance.now() + 300;
    const v = e.type === 'pointercancel' ? 0 : speed.velocity(e.timeStamp);
    const h = panel.offsetHeight;
    const away = e.type !== 'pointercancel' && y > 0 && goesOn(y, v, Math.min(h, 400));
    if (away && leave) { run = spring({ from: y, to: h + 20, v, response: 0.3, eps: 6, step: put, done: () => { run = null; close(); put(0); } }); return; }
    if (away) close();
    run = spring({ from: y, v: away ? 0 : v, response: 0.3, step: put, done: () => { run = null; } });
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  // the button under the finger was not what the pull was about
  head.addEventListener('click', e => { if (performance.now() < mutedUntil) { e.preventDefault(); e.stopPropagation(); } }, true);
}
