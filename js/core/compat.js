// Older phones and in-app browsers (WhatsApp, WeChat, older Samsung / Huawei browsers, iOS before 16)
// lack a few newer drawing and array methods. Without them, opening a card with gifts used to fail and
// fall back to the home page. These small stand-ins fill the gaps; on new browsers they do nothing.

function roundRectPath(x, y, w, h, r) {
  let rr = Array.isArray(r) ? r[0] : r;
  rr = typeof rr === 'object' && rr ? (rr.x || 0) : (+rr || 0);
  rr = Math.max(0, Math.min(rr, Math.abs(w) / 2, Math.abs(h) / 2));
  this.moveTo(x + rr, y);
  this.lineTo(x + w - rr, y);
  this.arcTo(x + w, y, x + w, y + rr, rr);
  this.lineTo(x + w, y + h - rr);
  this.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  this.lineTo(x + rr, y + h);
  this.arcTo(x, y + h, x, y + h - rr, rr);
  this.lineTo(x, y + rr);
  this.arcTo(x, y, x + rr, y, rr);
  this.closePath();
}
for (const C of [window.CanvasRenderingContext2D, window.Path2D, window.OffscreenCanvasRenderingContext2D]) {
  if (C && C.prototype && !C.prototype.roundRect) C.prototype.roundRect = roundRectPath;
}
function at(n) {
  n = Math.trunc(n) || 0;
  if (n < 0) n += this.length;
  return n < 0 || n >= this.length ? undefined : this[n];
}
for (const C of [Array, String, Uint8Array, Float32Array]) {
  if (!C.prototype.at) Object.defineProperty(C.prototype, 'at', { value: at, writable: true, configurable: true });
}
for (const C of [Element, Document, DocumentFragment]) {
  if (C && !C.prototype.replaceChildren) {
    Object.defineProperty(C.prototype, 'replaceChildren', {
      value(...nodes) { while (this.lastChild) this.removeChild(this.lastChild); this.append(...nodes); },
      writable: true, configurable: true
    });
  }
}
