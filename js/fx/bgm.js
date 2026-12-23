// Background music: one <audio> element that lives for the whole visit. The app is a single
// page (views are shown and hidden, never reloaded), so the music carries on across every
// screen without restarting.
//
//   • Each visit starts on a random track (from the ones with auto !== false) and plays on in
//     list order; "恭喜发财" is never chosen or reached automatically, only by tapping it.
//   • Browsers refuse sound before the user has touched the page. Playback is attempted at
//     once; if it is refused, the first tap / key press / drag release starts it. It is never
//     shown as "off" while it is only waiting for that touch.
//   • The note button opens a small panel: a switch, and the list. Turning the
//     music off is remembered for this visit only (sessionStorage), not for the next one.

import { t } from '../i18n/index.js';
import { icon } from '../ui/icons.js';
import { BGM_TRACKS } from '../data/bgm.js';

const KEY = 'xmas-bgm-off';
const VOLUME = 0.45;                  // under the sound effects (ignored on iOS, where volume is the phone's)
const DIR = 'assets/audio/';

const auto = BGM_TRACKS.filter(tr => tr.auto !== false);
let current = auto.length ? BGM_TRACKS.indexOf(auto[Math.floor(Math.random() * auto.length)]) : 0;
let wantOn = true;
try { wantOn = sessionStorage.getItem(KEY) !== '1'; } catch (_) {}
let failures = 0;

// the track after `i` in list order, skipping the manual-only ones
function nextIndex(i) {
  for (let k = 1; k <= BGM_TRACKS.length; k += 1) {
    const j = (i + k) % BGM_TRACKS.length;
    if (BGM_TRACKS[j].auto !== false) return j;
  }
  return i;
}

const audio = new Audio();
// playing right now (fx/ambient.js stays quiet while it does)
// the music steps back while something is to be heard over it (iPhones do not let a page do this)
let duckTimer = 0;
export function duck(on_) {
  clearInterval(duckTimer);
  const to = on_ ? VOLUME * 0.3 : VOLUME;
  duckTimer = setInterval(() => { const d = to - audio.volume; if (Math.abs(d) < 0.02) { audio.volume = to; clearInterval(duckTimer); } else audio.volume += d * 0.25; }, 50);
}
export const musicPlaying = () => wantOn && !audio.paused;
audio.preload = 'auto';
audio.volume = VOLUME;
audio.setAttribute('playsinline', '');
const src = i => DIR + encodeURIComponent(BGM_TRACKS[i].file);

// ---------------- the control ----------------
// One round note button; a tap opens the panel (the switch and the list). The button is moved into whichever top bar the current screen has, so it sits with the
// screen's other buttons; the list is a separate floating panel.
const root = document.createElement('div');
root.className = 'bgm';
root.id = 'bgm';
root.innerHTML = `<button type="button" class="ui-icon-btn bgm-toggle" id="bgmToggle" aria-haspopup="true" aria-expanded="false" aria-controls="bgmPanel"></button>`;
const panel = document.createElement('div');
panel.className = 'bgm-panel';
panel.id = 'bgmPanel';
panel.setAttribute('role', 'group');
panel.setAttribute('aria-label', t('bgm.list'));
panel.hidden = true;
panel.innerHTML = `<button type="button" class="bgm-switch" id="bgmSwitch" role="switch"><span>${t('bgm.title')}</span><i aria-hidden="true"></i></button><ul class="bgm-list">${BGM_TRACKS.map((tr, i) => `
  <li><button type="button" class="bgm-track${tr.auto === false ? ' is-manual' : ''}" data-i="${i}">
    <span class="bgm-eq" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="bgm-title">${tr.title}</span>
  </button></li>`).join('')}</ul>`;
const toggle = root.querySelector('#bgmToggle');
const power = panel.querySelector('#bgmSwitch');
const rows = [...panel.querySelectorAll('.bgm-track')];

function refresh() {
  const playing = wantOn;
  toggle.innerHTML = icon(playing ? 'music' : 'musicOff');
  power.setAttribute('aria-checked', String(playing));
  power.setAttribute('aria-label', playing ? t('bgm.off') : t('bgm.on'));
  toggle.setAttribute('aria-label', t('bgm.title'));
  toggle.title = BGM_TRACKS[current].title;
  root.classList.toggle('is-on', playing);
  root.classList.toggle('is-playing', playing && !audio.paused);
  panel.classList.toggle('is-playing', playing && !audio.paused);
  rows.forEach((r, i) => {
    const cur = i === current;
    r.classList.toggle('is-current', cur);
    r.setAttribute('aria-current', cur ? 'true' : 'false');
  });
  if ('mediaSession' in navigator) {
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: BGM_TRACKS[current].title, artist: 'Merry Christmas' }); } catch (_) {}
  }
}

// ---------------- where the button lives ----------------
// The first of these that is on screen: the result toolbar's pill (where the sound-effects button
// used to be), the home bar, the editor's top bar; otherwise a fixed spot at the top right.
let anchor = null;                             // the element the list opens under
function place() {
  const shell = document.querySelector('.app-shell');
  const cardView = document.getElementById('cardView');
  if (!shell) return;
  const has = c => shell.classList.contains(c);
  const toolbarShown = has('is-result-mode') && !has('has-card-view');
  const homeBar = cardView && cardView.querySelector('.home-bar');
  const editorBar = document.getElementById('editorTopbar');
  let host = null, where = 'fixed';
  if (toolbarShown) { host = document.getElementById('resultTools'); where = 'pill'; }
  else if (editorBar && !has('is-result-mode') && !has('has-card-view') && getComputedStyle(editorBar).display !== 'none') { host = editorBar; where = 'editor'; }
  if (!host) { host = document.body; where = 'fixed'; }
  const before = root.dataset.where;
  if (before !== where || root.parentNode !== host) {
    if (where === 'pill' || where === 'editor') (where === 'editor' ? host.appendChild(root) : host.insertBefore(root, host.firstChild));
    else host.appendChild(root);
    root.dataset.where = where;
    toggle.classList.toggle('is-glass-light', where !== 'pill');   // in the pill it shares the pill's glass
    if (before) setPanel(false);
  }
  anchor = where === 'pill' ? host : root;
  if (!panel.hidden) positionPanel();
}
let placeQueued = false;
const queuePlace = () => { if (placeQueued) return; placeQueued = true; requestAnimationFrame(() => { placeQueued = false; place(); }); };

function positionPanel() {
  if (!anchor) return;
  const r = anchor.getBoundingClientRect();
  panel.style.top = `${Math.round(r.bottom + 8)}px`;
  const left = r.left < innerWidth / 2;               // open towards the middle of the screen
  panel.style.left = left ? `${Math.max(12, Math.round(r.left))}px` : 'auto';
  panel.style.right = left ? 'auto' : `${Math.max(12, Math.round(innerWidth - r.right))}px`;
}

// ---------------- playback ----------------
function load(i) {
  current = i;
  audio.src = src(i);
  refresh();
}
// Starts (or resumes) playback. Resolves true when sound is actually coming out.
function play() {
  if (!audio.src) load(current);
  const p = audio.play();
  if (!p || !p.then) return Promise.resolve(!audio.paused);
  return p.then(() => true, () => false);
}
function setOn(on) {
  wantOn = on;
  try { on ? sessionStorage.removeItem(KEY) : sessionStorage.setItem(KEY, '1'); } catch (_) {}
  if (on) play().then(refresh); else audio.pause();
  refresh();
}
function pick(i) {
  failures = 0;
  load(i);
  setOn(true);
}

audio.addEventListener('ended', () => { failures = 0; load(nextIndex(current)); if (wantOn) play().then(refresh); });
audio.addEventListener('error', () => {      // a missing file: move on, but never loop forever
  failures += 1;
  if (failures >= BGM_TRACKS.length) return;
  load(nextIndex(current));
  if (wantOn) play().then(refresh);
});
audio.addEventListener('play', refresh);
audio.addEventListener('pause', refresh);

toggle.addEventListener('click', () => setPanel(panel.hidden));
power.addEventListener('click', () => setOn(!wantOn));
rows.forEach(r => r.addEventListener('click', () => pick(Number(r.dataset.i))));

function setPanel(open) {
  panel.hidden = !open;
  root.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  if (open) { positionPanel(); const c = rows[current]; if (c) c.scrollIntoView({ block: 'nearest' }); }
}
// tap elsewhere / Escape closes the list
document.addEventListener('pointerdown', e => { if (!panel.hidden && !root.contains(e.target) && !panel.contains(e.target)) setPanel(false); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { setPanel(false); toggle.focus(); } });

// ---------------- starting ----------------
// Autoplay is only allowed after a gesture (and sometimes on a returning visitor). Try now; if the
// browser says no, the next gesture that counts starts the music, then these listeners go.
const GESTURES = ['pointerup', 'touchend', 'keydown', 'click'];
function onGesture() {
  if (!wantOn) return;                       // the user turned it off: leave it
  play().then(ok => { if (ok) { GESTURES.forEach(n => window.removeEventListener(n, onGesture, true)); refresh(); } });
}

function init() {
  document.body.appendChild(panel);
  document.body.appendChild(root);
  load(current);
  place();
  const shell = document.querySelector('.app-shell'), cardView = document.getElementById('cardView');
  const mo = new MutationObserver(queuePlace);
  [shell, cardView].forEach(el => el && mo.observe(el, { attributes: true, attributeFilter: ['class', 'hidden'] }));
  window.addEventListener('resize', queuePlace);
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', () => setOn(true));
      navigator.mediaSession.setActionHandler('pause', () => setOn(false));
      navigator.mediaSession.setActionHandler('nexttrack', () => pick(nextIndex(current)));
    } catch (_) {}
  }
  if (wantOn) {
    play().then(ok => {
      if (!ok) GESTURES.forEach(n => window.addEventListener(n, onGesture, true));
      refresh();
    });
  }
}
init();
