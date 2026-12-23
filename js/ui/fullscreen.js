// Android only (iPhone has no element fullscreen): whenever the page is not fullscreen, the next
// finished tap or drag, on any screen, fills the screen again (after a screen lock, an app switch…).
// A browser never allows this without a touch, so it can not happen on page load.

// taps that open the keyboard or the system share sheet / download are left alone
const SKIP = 'input, textarea, select, label, [contenteditable]:not([contenteditable="false"]), ' +
  '#nativeShare, #saveQr, #xSheetNative, #xSheetSave, #rewardSave, #rewardShare, #doneSend, #cardSendReply';
const QUICK_EXIT = 10000;   // leaving this soon after we entered looks deliberate
const MAX_QUICK_EXITS = 2;  // that many in a row: stop for the rest of the visit

const fingers = new Set();
let pending = false, ours = false, enteredAt = 0, quickExits = 0, hiddenAt = -Infinity;

const typing = () => !!document.activeElement && document.activeElement.matches('input:not([type="range"]):not([type="checkbox"]):not([readonly]), textarea:not([readonly]), [contenteditable]:not([contenteditable="false"])');

function fill(e) {
  if (pending || fingers.size || quickExits >= MAX_QUICK_EXITS || document.fullscreenElement) return;
  if (!document.fullscreenEnabled || !/Android/i.test(navigator.userAgent)) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) return;
  if (typing() || (e.target instanceof Element && e.target.closest(SKIP))) return;
  pending = true;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    .then(() => { ours = true; enteredAt = performance.now(); }, () => {})
    .finally(() => { pending = false; });
}

// capture phase: some handlers stop propagation
window.addEventListener('pointerdown', e => { if (e.isPrimary) fingers.clear(); fingers.add(e.pointerId); }, true);
window.addEventListener('pointercancel', e => fingers.delete(e.pointerId), true);
window.addEventListener('pointerup', e => {
  fingers.delete(e.pointerId);
  if (e.pointerType !== 'mouse') fill(e);
}, true);
window.addEventListener('click', fill, true);

document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = performance.now(); });
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement || !ours) return;
  ours = false;
  const leftAt = performance.now();
  const quick = leftAt - enteredAt < QUICK_EXIT;
  // wait a moment: a screen lock or app switch may report "hidden" just after the exit
  setTimeout(() => {
    if (document.hidden || hiddenAt > leftAt - 1000) return;
    quickExits = quick ? quickExits + 1 : 0;
  }, 600);
});
