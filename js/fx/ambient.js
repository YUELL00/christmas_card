// A soft wind over the snowy home page, only while no music is playing. Made from filtered noise
// with slow gusts; it fades in and out, never starts or stops abruptly.

import { ensureAudio } from './audio.js';
import { musicPlaying } from './bgm.js';

let wind = null, armed = false;
const want = () => {
  const v = document.getElementById('cardView');
  return armed && !document.hidden && v && !v.hidden && v.classList.contains('is-home') && !musicPlaying();
};

function start(ctx) {
  const len = ctx.sampleRate * 3, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b = 0;
  for (let i = 0; i < len; i += 1) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 9; }   // brownish: soft, no hiss
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.8;
  const gust = ctx.createGain(); gust.gain.value = 0.05;
  const out = ctx.createGain(); out.gain.value = 0;
  const lfo1 = ctx.createOscillator(); lfo1.frequency.value = 0.07;
  const d1 = ctx.createGain(); d1.gain.value = 260;
  const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.113;
  const d2 = ctx.createGain(); d2.gain.value = 0.025;
  lfo1.connect(d1).connect(lp.frequency);
  lfo2.connect(d2).connect(gust.gain);
  src.connect(lp).connect(gust).connect(out).connect(ctx.destination);
  [src, lfo1, lfo2].forEach(n => n.start());
  out.gain.linearRampToValueAtTime(1, ctx.currentTime + 2.5);
  return { ctx, out, all: [src, lfo1, lfo2] };
}
function stop() {
  const w = wind; wind = null;
  const now = w.ctx.currentTime;
  w.out.gain.cancelScheduledValues(now);
  w.out.gain.setValueAtTime(w.out.gain.value, now);
  w.out.gain.linearRampToValueAtTime(0, now + 1.4);
  setTimeout(() => w.all.forEach(n => { try { n.stop(); } catch (_) {} }), 1600);
}
function check() {
  if (want() && !wind) { const ctx = ensureAudio(); if (ctx && ctx.state === 'running') wind = start(ctx); }
  else if (!want() && wind) stop();
}
window.addEventListener('pointerdown', () => { armed = true; setTimeout(check, 300); }, { once: true, capture: true });
setInterval(check, 1000);
document.addEventListener('visibilitychange', check);
