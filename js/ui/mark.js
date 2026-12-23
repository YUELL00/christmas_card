// The thin gold line under the chosen one of a row (the editor's stops, a drawer's tools, the tabs of
// 「我的」): one line that slides to the next choice, instead of one going out and another coming on.
// It finds the chosen one by itself, so whoever changes the choice needs to know nothing about it.

export function slidingMark(host, chosen, { width = 0, inset = 0 } = {}) {
  const line = document.createElement('i');
  line.className = 'slide-mark';
  line.setAttribute('aria-hidden', 'true');
  let last = null, queued = false;
  function place() {
    queued = false;
    if (line.parentNode !== host) { host.appendChild(line); last = null; }
    const el = host.querySelector(chosen);
    if (!el || !el.offsetWidth) { line.style.opacity = '0'; last = null; return; }
    const w = width || el.offsetWidth - inset * 2, x = el.offsetLeft + (el.offsetWidth - w) / 2;
    if (last && last.x === x && last.w === w) return;
    line.style.transition = last ? '' : 'none';
    line.style.opacity = '1';
    line.style.width = `${w}px`;
    line.style.transform = `translateX(${x}px)`;
    if (!last) void line.offsetWidth;
    last = { x, w };
  }
  const soon = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
  new MutationObserver(list => { if (list.some(m => m.target !== line)) soon(); }).observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'hidden'] });
  if ('ResizeObserver' in window) new ResizeObserver(soon).observe(host);
  soon();
}

// The same for things chosen from a grid (a colour, a cover, a paper): the gold ring travels from the
// old choice to the new one. The lists draw themselves again when something is chosen, so this only
// looks at where the ring was before a tap and where it is after.
const GRIDS = '.palette-chips, .cover-grid, .style-grid, .paper-swatches, .color-row, .ribbon-swatches, .template-chips, .msg-chips, .gift-cats, .seg, .face-tabs, .gift-grid, .gift-slots';
const WHERE = '.palette-dots, .cover-opt-art, .style-pic';
const find = grid => { const el = grid.querySelector('.is-on, .is-active'); return el ? el.querySelector(WHERE) || el : null; };
const box = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: getComputedStyle(el).borderRadius }; };
const outside = el => (el.matches(`${WHERE}, .paper-swatch, .ribbon-swatch, .color-chip`) && !el.matches('.style-pic') ? 4 : 0);
document.addEventListener('click', e => {
  const grid = e.target.closest && e.target.closest(GRIDS);
  if (!grid || document.hidden) return;
  const was = find(grid);
  if (!was) return;
  const a = box(was);
  requestAnimationFrame(() => {
    const el = grid.isConnected && find(grid);
    if (!el) return;
    const b = box(el), clip = grid.getBoundingClientRect();
    if (!b.w || Math.hypot(a.x - b.x, a.y - b.y) < 3 || a.x + a.w < clip.left || a.x > clip.right || b.x + b.w < clip.left || b.x > clip.right) return;
    const ring = document.createElement('i'), o = outside(el);
    ring.className = 'fly-ring';
    ring.style.cssText = `left:${b.x - o}px;top:${b.y - o}px;width:${b.w + o * 2}px;height:${b.h + o * 2}px;border-radius:${b.r}`;
    document.body.appendChild(ring);
    el.classList.add('is-ringing');
    ring.animate([
      { transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${a.w / b.w}, ${a.h / b.h})` },
      { transform: 'none' }
    ], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.catch(() => {}).then(() => { el.classList.remove('is-ringing'); ring.remove(); });
  });
}, true);
