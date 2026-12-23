// A breath of air: moving a finger (or the pointer with its button down) over the page pushes the snow
// a little the same way, wherever snow is falling (home/sky.js, editor/ambience.js). It dies down by
// itself in about two seconds.

let v = 0, at = 0, x = 0, down = false, last = 0;
const now = () => performance.now();
const rest = () => v * Math.exp(-(now() - at) / 800);
window.addEventListener('pointerdown', e => { down = true; x = e.clientX; last = e.timeStamp; }, { capture: true, passive: true });
window.addEventListener('pointermove', e => {
  if (!down) return;
  const dt = Math.max(8, e.timeStamp - last), speed = (e.clientX - x) / dt * 1000;
  x = e.clientX; last = e.timeStamp;
  v = Math.max(-130, Math.min(130, rest() + speed * 0.03));
  at = now();
}, { capture: true, passive: true });
['pointerup', 'pointercancel'].forEach(n => window.addEventListener(n, () => { down = false; }, { capture: true, passive: true }));

// px/s sideways, for a flake right in front
export const breeze = () => (Math.abs(v) < 0.5 ? 0 : rest());
