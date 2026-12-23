// Sound and haptics. Everything is synthesised with WebAudio, so there are no audio files.
// Notes are music-box tines (the background music is music box); paper is soft grain; finishing a
// card has its own festive sound (sleigh bells, a warm chord, a bell).
// (The background music, with its own button, is fx/bgm.js.)

import { musicPlaying } from './bgm.js';
import { prefersReducedMotion } from '../core/env.js';

let audioCtx = null;
let noiseBuf = null, airBuf = null;
let bus = null;     // { dry, wet }: every sound goes through here

// One chain for everything, so the sounds belong together and nothing is harsh:
//   voices → dry ─┬→ soft top cut → gentle limiter → speakers
//          → wet → small warm room ┘
// The room is what makes a short tine ring like a music box in a wooden case.
function makeBus(ctx) {
  const top = ctx.createBiquadFilter(); top.type = 'lowpass'; top.frequency.value = 9500; top.Q.value = 0.5;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -16; lim.knee.value = 10; lim.ratio.value = 5; lim.attack.value = 0.004; lim.release.value = 0.2;
  const master = ctx.createGain(); master.gain.value = 0.9;
  top.connect(lim).connect(master).connect(ctx.destination);
  const dry = ctx.createGain(); dry.connect(top);
  const wet = ctx.createGain();
  try {
    const room = ctx.createConvolver();
    room.buffer = makeRoom(ctx, 1.9);
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 5200;
    const back = ctx.createGain(); back.gain.value = 0.55;
    wet.connect(room).connect(tone).connect(back).connect(top);
  } catch (_) { wet.connect(top); }
  return { dry, wet };
}
function makeRoom(ctx, secs) {
  const len = Math.floor(ctx.sampleRate * secs);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i += 1) {
      const t = i / len;
      lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45;            // a little darker than white noise
      d[i] = lp * Math.pow(1 - t, 3.2) * (i < 60 ? i / 60 : 1);
    }
  }
  return buf;
}

export function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      // follow the phone's silent switch where the browser allows it (newer iOS Safari)
      try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (_) {}
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    if (!noiseBuf) { noiseBuf = makePaperNoise(audioCtx); airBuf = makeAirNoise(audioCtx); }
    if (!bus) bus = makeBus(audioCtx);
    return audioCtx;
  } catch (_) { return null; }
}

// Paper: fine fibres giving way: grainy, but rounded off so it never scratches.
function makePaperNoise(ctx) {
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let lp = 0;
  for (let i = 0; i < len; i += 1) {
    const x = (Math.random() * 2 - 1) * (Math.random() < 0.22 ? 1 : 0.3);
    lp = lp * 0.35 + x * 0.65;
    d[i] = lp;
  }
  return buf;
}
// Air: soft pink-ish noise for whooshes, slides and swells.
function makeAirNoise(ctx) {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < len; i += 1) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + w * 0.029591; b1 = 0.985 * b1 + w * 0.032534; b2 = 0.95 * b2 + w * 0.048056;
    d[i] = (b0 + b1 + b2 + w * 0.05) * 2.2;
  }
  return buf;
}

// Shared synthesis helpers take an explicit context and start time.
// Long, low or rising noises (slides, whooshes) use the soft air; short bright ones the paper grain.
function voiceNoise(ctx, t, { dur, f0, f1, q = 0.9, vol, type = 'bandpass', room = 0.12 }) {
  const air = dur >= 0.3 || Math.max(f0, f1) < 1700 || type === 'lowpass';
  const buf = air ? airBuf : noiseBuf;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filt = ctx.createBiquadFilter();
  filt.type = type;
  filt.Q.value = Math.min(q, 1.6);
  filt.frequency.setValueAtTime(Math.min(f0, 7000), t);
  filt.frequency.exponentialRampToValueAtTime(Math.max(60, Math.min(f1, 7000)), t + dur);
  const g = ctx.createGain();
  const v = Math.max(0.0002, vol * (air ? 0.9 : 0.6));
  const atk = air ? Math.min(dur * 0.35, 0.12) : Math.min(0.008, dur / 3);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt).connect(g);
  g.connect(bus.dry);
  if (room) { const r = ctx.createGain(); r.gain.value = room; g.connect(r).connect(bus.wet); }
  src.start(t, Math.random() * Math.max(0, buf.duration - dur - 0.05), dur + 0.05);
}
function osc(ctx, t, freq, type, peak, atk, decay, out, detune = 0) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t + atk + decay);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + atk + decay + 0.05);
}
// A music-box tine: a pure ring with a bright little "tink" at the start that dies at once, and
// overtones that fade faster than the note, so it is glassy first and round after.
function voiceTine(ctx, t, freq, { dur = 1.3, vol = 0.12, room = 0.45 }) {
  const out = ctx.createGain(); out.gain.value = 1;
  out.connect(bus.dry);
  const r = ctx.createGain(); r.gain.value = room; out.connect(r).connect(bus.wet);
  const len = Math.max(0.6, dur * 1.5);
  osc(ctx, t, freq, 'sine', vol, 0.003, len, out, (Math.random() - 0.5) * 4);
  osc(ctx, t, freq * 2, 'sine', vol * 0.22, 0.003, len * 0.4, out);
  osc(ctx, t, freq * 3, 'sine', vol * 0.08, 0.002, len * 0.2, out);
  osc(ctx, t, freq * 5.43, 'sine', vol * 0.09, 0.001, 0.05, out);     // the pluck of the pin on the comb
  osc(ctx, t, freq * 8.9, 'sine', vol * 0.04, 0.001, 0.025, out);
}
// Something low (a seal pressed, a card set down): a soft wooden knock, not a beep.
function voiceWood(ctx, t, freq, { vol = 0.1 }) {
  const out = ctx.createGain(); out.connect(bus.dry);
  const r = ctx.createGain(); r.gain.value = 0.15; out.connect(r).connect(bus.wet);
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(freq * 1.6, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
  osc(ctx, t, freq * 2.7, 'sine', vol * 0.25, 0.002, 0.06, out);
}
function voiceThud(ctx, t, vol = 0.12) {
  voiceWood(ctx, t, 92, { vol });
  voiceNoise(ctx, t, { dur: 0.07, f0: 900, f1: 300, q: 0.7, vol: vol * 0.35, type: 'lowpass', room: 0.05 });
}

export function noiseBurst(o) {
  const ctx = ensureAudio();
  if (!ctx || !noiseBuf) return;
  voiceNoise(ctx, ctx.currentTime + (o.delay || 0), o);
}
// Any note in the app is a music-box note (low ones a soft wooden knock).
export function tone(freq, o = {}) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const t = ctx.currentTime + (o.delay || 0);
  if (freq < 300) voiceWood(ctx, t, freq, { vol: (o.vol || 0.1) * 1.1 });
  else voiceTine(ctx, t, freq, { dur: o.dur || 1, vol: (o.vol || 0.1) * 0.9 });
}

// C major pentatonic, from the middle of a music box's comb upwards (the music is music box too)
const SCALE = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093, 2349.32, 2637.02];
const at = (fn, delay) => { const ctx = ensureAudio(); if (ctx) fn(ctx, ctx.currentTime + (delay || 0)); };
export const sfx = {
  // Paper fibres giving way under the finger: a few tiny soft clicks plus a short grain.
  // The faster the finger, the denser (callers trigger it by distance).
  grain(strength) {
    const s = Math.max(0, Math.min(1, strength));
    const clicks = 1 + Math.round(s * 2);
    for (let i = 0; i < clicks; i += 1) {
      noiseBurst({ dur: 0.014 + Math.random() * 0.01, f0: 3800 + Math.random() * 1800, f1: 2600, q: 1.1, vol: 0.04 + 0.08 * s, delay: i * (0.008 + Math.random() * 0.014), room: 0 });
    }
    noiseBurst({ dur: 0.06 + 0.04 * s, f0: 1900 + Math.random() * 900 + s * 900, f1: 1100, q: 0.7, vol: 0.025 + 0.06 * s, room: 0 });
  },
  // A satin ribbon sliding through a knot: a soft breath whose brightness follows the pull.
  satin(u) { noiseBurst({ dur: 0.32, f0: 700 + u * 900, f1: 900 + u * 1100, q: 1.2, vol: 0.03 + 0.03 * u, room: 0.08 }); },
  // Card stock sliding: the cover being dragged open or shut.
  slide(speed) { noiseBurst({ dur: 0.3, f0: 500 + speed * 700, f1: 380, q: 0.6, vol: 0.02 + 0.035 * Math.min(1, speed), type: 'lowpass', room: 0.05 }); },
  // A strip coming off: a quick soft tear (bright to dull), not a scrape.
  rip() {
    noiseBurst({ dur: 0.24, f0: 4200, f1: 900, q: 0.8, vol: 0.42, room: 0.1 });
    noiseBurst({ dur: 0.3, f0: 1100, f1: 360, q: 0.8, vol: 0.18, room: 0.08 });
  },
  // Every strip plays the next note: tearing becomes a little music-box tune.
  note(i) { tone(SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length], { dur: 1.2, vol: 0.12 }); },
  thud() { at(ctx => voiceThud(ctx, ctx.currentTime)); },
  // The whole tree uncovered: the music box runs up its comb and rings a chord.
  finale() {
    const up = [1046.5, 1318.51, 1567.98, 2093, 2637.02, 3135.96];
    up.forEach((f, i) => tone(f, { delay: i * 0.085, dur: 1.2, vol: 0.075 }));
    [1046.5, 1567.98, 2093, 2637.02].forEach((f, i) => tone(f, { delay: 0.62 + i * 0.012, dur: 2.2, vol: 0.05 }));
    for (let i = 0; i < 6; i += 1) tone(SCALE[3 + Math.floor(Math.random() * 5)] * 2, { delay: 0.9 + i * 0.13 + Math.random() * 0.05, dur: 0.6, vol: 0.022 });
  },
  // A small shake of sleigh bells: bright and without a pitch, so it fits whatever music is playing.
  jingle(vol = 0.05, delay = 0) { at((ctx, t) => sleigh(ctx, t, vol), delay); },
  // A card is finished: sleigh bells trotting by; and, when no music is playing that it could clash
  // with, a bright little run on the music box that lands on a plain major chord.
  done() {
    at((ctx, t) => [0, 0.17, 0.34, 0.51, 0.68, 0.76, 0.85, 1.02].forEach((d, i) => sleigh(ctx, t + d, [0.34, 0.2, 0.3, 0.2, 0.34, 0.18, 0.24, 0.4][i])));
    if (musicPlaying()) return;
    [783.99, 1046.5, 1318.51].forEach((f, i) => tone(f, { delay: i * 0.17, dur: 0.9, vol: 0.075 }));
    [1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => tone(f, { delay: 0.51 + i * 0.018, dur: 2, vol: 0.06 }));
    tone(2637.02, { delay: 0.85, dur: 1.2, vol: 0.022 });
  }
};
function sleigh(ctx, t, vol) {
  if (!noiseBuf) return;
  const out = ctx.createGain(); out.connect(bus.dry);
  const r = ctx.createGain(); r.gain.value = 0.18; out.connect(r).connect(bus.wet);
  [[5600, 3.2, 0.11, 1], [7900, 4, 0.16, 0.8], [10400, 3, 0.09, 0.5]].forEach(([f, q, len, a]) => {
    const src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(bp).connect(g).connect(out);
    src.start(t, Math.random() * 0.7, len + 0.05);
  });
}

// Haptics. Android (and others with navigator.vibrate) get the pattern. iPhone Safari has no
// vibrate; since iOS 18, flipping a <input type="checkbox" switch> gives a light system tick,
// so a hidden one is flipped instead (one tick per call, only inside a user gesture; a
// best-effort trick that may stop working, which is harmless).
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let iosSwitch = null, lastTick = 0;
function iosTick() {
  const now = performance.now();
  if (now - lastTick < 45) return;
  lastTick = now;
  if (!iosSwitch) {
    iosSwitch = document.createElement('label');
    iosSwitch.setAttribute('aria-hidden', 'true');
    iosSwitch.style.cssText = 'position:fixed;left:-100px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    iosSwitch.appendChild(input);
    document.body.appendChild(iosSwitch);
  }
  iosSwitch.click();
}
export const buzz = pattern => {
  if (prefersReducedMotion()) return;
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
    else if (IOS) iosTick();
  } catch (_) {}
};

// Browsers only start sound from a user gesture. Rather than asking on entry, the first
// natural release (a tap, the end of a drag, a key) quietly wakes the audio; whatever that
// gesture did can already be heard.
function unlock() {
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    const b = ctx.createBuffer(1, 1, ctx.sampleRate);
    const src = ctx.createBufferSource();
    src.buffer = b; src.connect(ctx.destination); src.start(0);
  } catch (_) {}
  if (ctx.state === 'running') ['pointerup', 'touchend', 'keydown', 'click'].forEach(n => window.removeEventListener(n, unlock, true));
}
['pointerup', 'touchend', 'keydown', 'click'].forEach(n => window.addEventListener(n, unlock, true));
