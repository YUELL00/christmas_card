// The share image as an airmail envelope, 1080×1920: a line in the night above it, and on the envelope who it is
// from, a stamp cut from the card's own cover, a postmark, the QR in a little window and who it is for.
// Every look of js/skins posts its card in its own envelope: its colours, its letters, its paper.

import { t } from '../i18n/index.js';
import { app } from '../core/state.js';
import { mulberry32, hashString } from '../core/util.js';
import { roundRectPath } from '../core/canvas.js';
import { toName, fromName } from '../editor/settings.js';
import { cardLang } from '../card/words.js';
import { coverById } from '../card/covers.js';
import { loadImage } from '../gift/images.js';
import { skinById, skinSrc } from '../skins/skins.js';
import { snowSceneImage } from '../card/scene.js';
import { art } from './art.js';

const W = 1080, H = 1920;
const ENV = { x: 100, y: 470, w: 880, h: 1250 };
const SERIF_HEAD = '"Cormorant Garamond", "Noto Serif SC", "Songti SC", serif';
const MONO = '"Courier Prime", "Noto Serif SC", monospace';
const CJK = /[\u3040-\u30ff\u3400-\u9fff]/;

// bg: the night behind (inside → outside), bokeh: its lights, paper: the envelope (top left → bottom right),
// stripe: the airmail border, ink: small print, name / to: the two names, band: the airmail label [ground, letters],
// pm: the postmark, rule: the line round the QR, deco: what lies on the envelope, stamp: [x, y, zoom] of the cover,
// script: the letters of the names when not the look's own
const BASE = {
  bg: ['#1d4236', '#123027', '#050d0a'], bokeh: ['233,190,110', '210,80,60', '120,200,160'], head: ['#fbf3e4', '#e9c98a'],
  paper: ['#fbf4e4', '#efe0c2'], stripe: ['#c2412e', '#2b6b68'], ink: '#5a4632', name: '#b23a2a', to: '#2b4a3a',
  band: ['#2b5f8f', '#ffffff'], pm: '#2d2a4a', rule: '#b23a2a', steps: '#8a6a48', deco: 'holly', spark: 'sparkle-gold',
  stamp: [0.5, 0.6, 2.3], value: '#2b6b68', script: ['Yellowtail', 400, 1], qr: '#1d3b2f', eye: '#a8302a'
};
const THEMES = {
  classic: { bg: ['#7c1a22', '#4e1016', '#1c0507'], bokeh: ['255,214,140', '240,120,100', '150,210,140'], paper: ['#fdf9f1', '#f0e4cc'],
    stripe: ['#a3202a', '#174634'], name: '#a3202a', to: '#174634', band: ['#174634', '#f6ead4'], rule: '#a3202a', stamp: [0.5, 0.32, 2.0], value: '#a3202a', script: null, qr: '#174634', eye: '#a3202a' },
  vintage: { stamp: [0.5, 0.72, 2.3] },
  bauhaus: { bg: ['#25407c', '#182b58', '#0a1228'], bokeh: ['243,183,27', '217,52,43', '120,160,230'], head: ['#f6efe0', '#f3b71b'],
    paper: ['#f6efdf', '#e9dfc8'], stripe: ['#1d4ea2', '#d9342b'], ink: '#17171a', name: '#d9342b', to: '#1d4ea2', band: ['#f3b71b', '#17171a'],
    pm: '#17171a', rule: '#1d4ea2', steps: '#17171a', deco: 'none', stamp: [0.5, 0.45, 1.6], value: '#d9342b', script: null, qr: '#17171a', eye: '#d9342b' },
  y2k: { bg: ['#7a5cc4', '#4a3488', '#1c1238'], bokeh: ['255,134,200', '255,240,168', '190,170,255'], head: ['#ffffff', '#fff0a8'],
    paper: ['#fdf8ff', '#ece0fb'], stripe: ['#ff86c8', '#9b7cf0'], ink: '#4a2a78', name: '#d0308a', to: '#4a2a78', band: ['#4a2a78', '#ffffff'],
    pm: '#4a2a78', rule: '#d0308a', steps: '#7a5aa8', deco: 'spark', stamp: [0.5, 0.35, 2.0], value: '#d0308a', script: null, qr: '#4a2a78', eye: '#d0308a' },
  luxe: { bg: ['#145a48', '#0b3a2f', '#03140f'], bokeh: ['233,196,119', '244,236,219', '233,196,119'], head: ['#f4ecdb', '#e9c477'],
    paper: ['#f7f0e1', '#e8dcc2'], stripe: ['#0a4a39', '#c9a050'], ink: '#3b3122', name: '#a5762c', to: '#0a4a39', band: ['#0a4a39', '#e9c477'],
    pm: '#0a4a39', rule: '#c9a050', steps: '#8a6a38', deco: 'spark', stamp: [0.55, 0.62, 2.0], value: '#a5762c', script: ['Cormorant Garamond', 600, 1.15], qr: '#0a4a39', eye: '#8a5a1a' },
  scandi: { bg: ['#2f5b66', '#1d3c45', '#0b1d22'], bokeh: ['255,232,190', '198,67,47', '170,215,200'], paper: ['#fdf9f0', '#efe6d4'],
    stripe: ['#c6432f', '#2f6a5c'], ink: '#2c3a40', name: '#c6432f', to: '#2f6a5c', band: ['#2f6a5c', '#fdf9f0'], pm: '#2c3a40',
    rule: '#c6432f', steps: '#5a6a68', deco: 'snow', stamp: [0.5, 0.45, 1.8], value: '#c6432f', script: null, qr: '#2c3a40', eye: '#c6432f' },
  craft: { bg: ['#6e4a2c', '#4a301a', '#1e1209'], bokeh: ['255,214,140', '194,64,47', '150,190,120'], paper: ['#f3e6c8', '#e2cfa6'],
    stripe: ['#c2402f', '#2c6340'], ink: '#5a3d2a', name: '#c2402f', to: '#2c6340', band: ['#2c6340', '#f3e6c8'], pm: '#5a3d2a',
    rule: '#c2402f', steps: '#7a5a3a', stamp: [0.5, 0.36, 1.9], value: '#2c6340', script: null, qr: '#2c4a30', eye: '#c2402f' },
  ascii: { bg: ['#0f3320', '#07170e', '#010402'], bokeh: ['109,255,157', '255,200,87', '109,255,157'], head: ['#dcffe8', '#6dff9d'],
    paper: ['#0e2418', '#08160e'], dark: true, stripe: ['#6dff9d', '#ffc857'], ink: '#8fdcaa', name: '#ffc857', to: '#6dff9d',
    band: ['#6dff9d', '#07120c'], pm: '#6dff9d', rule: '#6dff9d', steps: '#6dbb88', deco: 'none', spark: 'sparkle-teal', stamp: [0.5, 0.4, 1.8], value: '#6dff9d', script: null, qr: '#0b2a17', eye: '#1d7a44' },
  neon: { bg: ['#34125c', '#120a2a', '#030108'], bokeh: ['34,230,255', '255,47,168', '255,225,77'], head: ['#f0faff', '#22e6ff'],
    paper: ['#1a0f34', '#0d0820'], dark: true, glow: true, stripe: ['#22e6ff', '#ff2fa8'], ink: '#c8d4ff', name: '#ffe14d', to: '#ff86cc',
    band: ['#ff2fa8', '#ffffff'], pm: '#22e6ff', rule: '#22e6ff', steps: '#9fb4ff', deco: 'spark', spark: 'sparkle-teal', stamp: [0.5, 0.42, 1.8], value: '#ff2fa8', script: null, qr: '#1a0f34', eye: '#c0207a' },
  cozy: { bg: ['#7a3c22', '#4a2314', '#1c0c06'], bokeh: ['255,200,120', '255,150,90', '255,226,170'], paper: ['#f8eedc', '#eddcbd'],
    stripe: ['#b9493c', '#5f7a5c'], ink: '#4a2c20', name: '#b9493c', to: '#7a4a2a', band: ['#5f7a5c', '#f8eedc'], pm: '#4a2c20',
    rule: '#b9493c', steps: '#8a6248', stamp: [0.5, 0.3, 1.8], value: '#b9493c', script: null, qr: '#4a2c20', eye: '#b9493c' },
  winter: { bg: ['#3f86a0', '#22526a', '#0b2232'], bokeh: ['255,255,255', '200,230,255', '255,214,160'], paper: ['#f8fbfd', '#e3edf3'],
    stripe: ['#b8304a', '#1f4f8f'], ink: '#1d3a52', name: '#b92f35', to: '#1c5478', band: ['#1f4f8f', '#ffffff'], pm: '#1d3a52',
    rule: '#b8304a', steps: '#4a6a82', deco: 'snow', stamp: [0.5, 0.55, 1.8], value: '#1f4f8f', script: null, qr: '#1d3a52', eye: '#b8304a' },
  gothic: { bg: ['#40182a', '#1c0c14', '#060205'], bokeh: ['241,207,134', '190,40,60', '241,207,134'], head: ['#fff4d6', '#f1cf86'],
    paper: ['#f1e6cc', '#dccaa4'], stripe: ['#6e1424', '#b8913f'], ink: '#3a2a20', name: '#6e1424', to: '#2a0f18', band: ['#2a0f18', '#f1cf86'],
    pm: '#3a2a20', rule: '#6e1424', steps: '#6a4a30', deco: 'spark', stamp: [0.5, 0.3, 2.0], value: '#6e1424', script: null, qr: '#2a0f18', eye: '#6e1424' },
  bit8: { bg: ['#24407e', '#11214a', '#050c20'], bokeh: ['246,198,85', '232,86,76', '140,194,106'], head: ['#ffffff', '#f6c655'],
    paper: ['#f6f1e2', '#e6dcc2'], stripe: ['#e8564c', '#3c78c8'], ink: '#1d2f55', name: '#e8564c', to: '#1d2f55', band: ['#1d2f55', '#f6c655'],
    pm: '#1d2f55', rule: '#e8564c', steps: '#3a4a70', deco: 'snow', pixel: true, stamp: [0.5, 0.42, 1.8], value: '#e8564c', script: null, qr: '#1d2f55', eye: '#e8564c' },
  kawaii: { bg: ['#f08abb', '#c85a92', '#6e2a52'], bokeh: ['255,255,255', '255,240,168', '160,240,210'], head: ['#ffffff', '#fff0a8'],
    paper: ['#fff8fb', '#fbe6ef'], stripe: ['#ff7fb0', '#3fc79a'], ink: '#7a4a5c', name: '#ff5f9e', to: '#7a4a5c', band: ['#9a7cf0', '#ffffff'],
    pm: '#7a4a5c', rule: '#ff7fb0', steps: '#a07a8a', deco: 'spark', stamp: [0.5, 0.5, 1.9], value: '#3fc79a', script: null, qr: '#5a2e48', eye: '#d0306a' },
  malay: { bg: ['#1b7a72', '#0e4b47', '#041e1c'], bokeh: ['255,226,160', '232,100,90', '160,230,210'], head: ['#fbf1da', '#ffe2a0'],
    paper: ['#fdf5e2', '#efdfbe'], stripe: ['#7d1626', '#17706a'], ink: '#4a2e20', name: '#7d1626', to: '#17706a', band: ['#b9791a', '#ffffff'],
    pm: '#4a2e20', rule: '#7d1626', steps: '#7a5a3a', deco: 'spark', stamp: [0.5, 0.42, 1.7], value: '#7d1626', script: null, qr: '#0e4b47', eye: '#7d1626' }
};
export const envelopeTheme = id => ({ ...BASE, ...(THEMES[id] || {}) });

// ---- fonts and pictures ----
let fontSheet = null;
function askFonts() {
  if (!fontSheet) fontSheet = new Promise(resolve => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;1,600&family=Courier+Prime:wght@400;700&family=Yellowtail&display=swap';
    l.onload = l.onerror = () => resolve();
    document.head.appendChild(l);
  });
  return fontSheet;
}
async function fontsFor(theme, skin, words) {
  await Promise.race([askFonts(), new Promise(r => setTimeout(r, 4000))]);
  const script = scriptFont(theme, skin);
  const wanted = [`600 92px "Cormorant Garamond"`, `italic 600 92px "Cormorant Garamond"`, `700 24px "Courier Prime"`, `400 24px "Courier Prime"`, `${script.w} 64px "${script.family}"`];
  const timeout = new Promise(r => setTimeout(r, 4000));
  try { await Promise.race([Promise.all(wanted.map(f => document.fonts.load(f, words))), timeout]); } catch (_) {}
}
const nameFont = (script, text) => (CJK.test(text) ? n => `700 ${Math.round(n * 0.78)}px "Noto Serif SC", serif` : n => `${script.w} ${n}px "${script.family}", "Noto Serif SC", serif`);
function scriptFont(theme, skin) {
  if (theme.script) return { family: theme.script[0], w: theme.script[1], k: theme.script[2] };
  const [family, w] = skin.words.latin;
  return { family, w, k: 0.8 };
}

// the picture for the stamp: the card's own cover, or for the four drawn covers a snowy scene in their colour
async function stampPicture() {
  const cover = coverById(app.card.cover);
  if (cover.skin) {
    const lang = ['zh', 'en', 'ms', 'ja'].includes(cardLang()) ? cardLang() : 'en';
    const img = await loadImage(skinSrc(cover.skin, `cover-${lang}`));
    if (img) return { img, focus: envelopeTheme(cover.skin).stamp };
  }
  const scene = await snowSceneImage({ id: 'st', w: 600, h: 260, seed: 5 });
  const c = document.createElement('canvas');
  c.width = 600; c.height = 700;
  const g = c.getContext('2d');
  g.fillStyle = cover.bg || '#17473a'; g.fillRect(0, 0, 600, 700);
  const sky = g.createRadialGradient(300, 260, 10, 300, 260, 420);
  sky.addColorStop(0, 'rgba(255,240,200,.28)'); sky.addColorStop(1, 'rgba(255,240,200,0)');
  g.fillStyle = sky; g.fillRect(0, 0, 600, 700);
  if (scene) g.drawImage(scene, 0, 440, 600, 260);
  g.fillStyle = cover.ink || '#f1dca0';
  g.font = '400 128px "Great Vibes", cursive'; g.textAlign = 'center';
  g.fillText('Noël', 300, 330);
  return { img: c, focus: [0.5, 0.5, 1] };
}

// ---- pieces ----
const year = () => { const d = new Date(); return d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; };

function fitFont(ctx, make, text, max, size, min = 18) {
  let s = size;
  do { ctx.font = make(s); s -= 1; } while (s > min && ctx.measureText(text).width > max);
  return s + 1;
}

function night(ctx, th, seed) {
  const bg = ctx.createRadialGradient(W / 2, H * 0.58, 40, W / 2, H * 0.55, H * 0.75);
  bg.addColorStop(0, th.bg[0]); bg.addColorStop(0.5, th.bg[1]); bg.addColorStop(1, th.bg[2]);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const rnd = mulberry32(seed);
  for (let i = 0; i < 34; i += 1) {
    const x = rnd() * W, y = rnd() * H, r = 18 + rnd() * rnd() * 90, a = 0.05 + rnd() * 0.12, c = th.bokeh[i % th.bokeh.length];
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(0.7, `rgba(${c},${a * 0.6})`); g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 110; i += 1) {
    const x = rnd() * W, y = rnd() * H, r = 1.2 + rnd() * 3.2;
    if (x > ENV.x - 20 && x < ENV.x + ENV.w + 20 && y > ENV.y - 20 && y < ENV.y + ENV.h + 20) continue;   // none on the envelope
    if (y > 100 && y < 420 && x > 60 && x < W - 60) continue;                                            // nor on the words
    ctx.globalAlpha = 0.3 + r / 8; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function heading(ctx, th, giftCount) {
  const one = t('story.head1'), two = t('story.head2');
  const sub = giftCount > 1 ? t('story.subN', { n: giftCount }) : giftCount === 1 ? t('story.sub1') : t('story.sub0');
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 4;
  const cjk = CJK.test(one + two);
  const head = s => `${cjk ? 700 : 600} ${s}px ${SERIF_HEAD}`, ital = s => `${cjk ? '700' : 'italic 600'} ${s}px ${SERIF_HEAD}`;   // (Chinese and Japanese are never slanted)
  const s1 = fitFont(ctx, head, one, W - 140, cjk ? 80 : 92, 40);
  ctx.fillStyle = th.head[0]; ctx.font = head(s1); ctx.fillText(one, W / 2, 196);
  const s2 = fitFont(ctx, ital, two, W - 140, cjk ? 80 : 92, 40);
  ctx.fillStyle = th.head[1]; ctx.font = ital(s2); ctx.fillText(two, W / 2, 196 + Math.max(s1, s2) * 1.02);
  ctx.shadowBlur = 16;
  const s3 = fitFont(ctx, s => `${cjk ? '500' : 'italic 600'} ${s}px ${SERIF_HEAD}`, sub, W - 160, cjk ? 36 : 44, 24);
  ctx.globalAlpha = 0.82; ctx.fillStyle = th.head[0]; ctx.fillText(sub, W / 2, 196 + Math.max(s1, s2) * 1.02 + s3 + 30);
  ctx.globalAlpha = 1; ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}

// the envelope's paper and its airmail border (diagonal stripes, 30 wide, all round)
function paper(ctx, th, paperImg) {
  const { w, h } = ENV;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 60; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 26;
  const p = ctx.createLinearGradient(0, 0, w * 0.4, h);
  p.addColorStop(0, th.paper[0]); p.addColorStop(1, th.paper[1]);
  ctx.fillStyle = p; ctx.beginPath(); roundRectPath(ctx, 0, 0, w, h, 10); ctx.fill();
  ctx.restore();
  ctx.save(); ctx.beginPath(); roundRectPath(ctx, 0, 0, w, h, 10); ctx.clip();
  if (paperImg && !th.dark) {
    ctx.globalAlpha = 0.15; ctx.globalCompositeOperation = 'multiply';
    const pat = ctx.createPattern(paperImg, 'repeat'); if (pat) { ctx.fillStyle = pat; ctx.fillRect(0, 0, w, h); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  if (th.dark) {      // a faint grid, as on a screen
    ctx.strokeStyle = 'rgba(255,255,255,.035)'; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 22) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 22) { ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(w, y); ctx.stroke(); }
  }
  // worn edges
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, th.dark ? 'rgba(0,0,0,.35)' : 'rgba(120,80,30,.18)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
  // the border: everything outside the inner rectangle
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(30, 30, w - 60, h - 60); ctx.clip('evenodd');
  ctx.translate(w / 2, h / 2); ctx.rotate(-Math.PI / 4);
  const L = Math.hypot(w, h);
  if (th.glow) { ctx.shadowBlur = 14; }
  for (let x = -L; x < L; x += 92) {
    ctx.fillStyle = th.stripe[0]; if (th.glow) ctx.shadowColor = th.stripe[0]; ctx.fillRect(x, -L, 30, L * 2);
    ctx.fillStyle = th.stripe[1]; if (th.glow) ctx.shadowColor = th.stripe[1]; ctx.fillRect(x + 46, -L, 30, L * 2);
  }
  ctx.restore();
}

function fromBlock(ctx, th, script) {
  const name = fromName() || t('story.fromAnon');
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = th.ink; ctx.globalAlpha = 0.8;
  spaced(ctx, t('story.fromLabel'), 150, 104, `700 21px ${MONO}`, 0.3);
  ctx.globalAlpha = 1;
  ctx.fillStyle = th.name;
  if (th.glow) { ctx.shadowColor = th.name; ctx.shadowBlur = 18; }
  const s = fitFont(ctx, nameFont(script, name), name, 380, Math.round(64 * script.k), 26);
  ctx.fillText(name, 150, 104 + 24 + s);
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  ctx.fillStyle = th.ink; ctx.globalAlpha = 0.85; ctx.font = `400 22px ${MONO}`;
  const y0 = 104 + 24 + s + 36;
  ctx.fillText(t('story.addr1', { year: year() }), 150, y0);
  ctx.fillText(t('story.addr2'), 150, y0 + 30);
  ctx.globalAlpha = 1;
}

// letters spread apart (canvas letterSpacing is not everywhere yet)
function spaced(ctx, text, x, y, font, em, align = 'left') {
  ctx.font = font;
  const size = parseFloat(font.match(/(\d+)px/)[1]), gap = size * em, chars = [...text];
  const width = chars.reduce((a, c) => a + ctx.measureText(c).width, 0) + gap * (chars.length - 1);
  let at = align === 'center' ? x - width / 2 : x;
  const was = ctx.textAlign; ctx.textAlign = 'left';
  for (const c of chars) { ctx.fillText(c, at, y); at += ctx.measureText(c).width + gap; }
  ctx.textAlign = was;
  return width;
}

function stamp(ctx, th, pic) {
  const w = 196, h = 240, x = ENV.w - 74 - w, y = 66;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out';
  for (let px = 0; px <= w; px += 20) for (const py of [0, h]) { g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.fill(); }
  for (let py = 0; py <= h; py += 20) for (const px of [0, w]) { g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  const iw = w - 32, ih = h - 60;
  if (pic && pic.img) {
    const im = pic.img, [fx, fy, zoom] = pic.focus, sw = im.width / zoom, sh = sw * ih / iw;
    const sx = Math.max(0, Math.min(im.width - sw, im.width * fx - sw / 2)), sy = Math.max(0, Math.min(im.height - sh, im.height * fy - sh / 2));
    g.imageSmoothingEnabled = !th.pixel;
    g.drawImage(im, sx, sy, sw, sh, 16, 16, iw, ih);
    g.imageSmoothingEnabled = true;
  }
  g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 1; g.strokeRect(16.5, 16.5, iw - 1, ih - 1);
  g.fillStyle = th.value; g.font = `700 20px ${MONO}`; g.textBaseline = 'alphabetic';
  g.textAlign = 'left'; g.fillText('25', 16, h - 14);
  g.textAlign = 'right'; g.fillText('NOËL', w - 16, h - 14);
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(0.06);
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
  ctx.drawImage(c, -w / 2, -h / 2);
  ctx.restore();
}

function postmark(ctx, th) {
  ctx.save();
  ctx.translate(ENV.w - 215 - 330, 150);
  ctx.translate(230, 100); ctx.rotate(-0.14); ctx.translate(-230, -100);
  ctx.globalAlpha = 0.78; ctx.strokeStyle = th.pm; ctx.fillStyle = th.pm; ctx.lineWidth = 3.2;
  if (th.glow) { ctx.shadowColor = th.pm; ctx.shadowBlur = 10; }
  ctx.beginPath(); ctx.arc(230, 100, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(230, 100, 58, 0, Math.PI * 2); ctx.stroke();
  for (let k = 0; k < 4; k += 1) {
    const y = 64 + k * 28;
    ctx.beginPath(); ctx.moveTo(0, y);
    for (let x = 30; x < 160; x += 40) { ctx.quadraticCurveTo(x + 10, y - 12, x + 20, y); ctx.quadraticCurveTo(x + 30, y + 12, x + 40, y); }
    ctx.stroke();
  }
  // round the top of the inner ring
  ctx.font = `700 15px ${MONO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const word = 'NORTH POLE', r = 66, span = 1.75, step = span / (word.length - 1);
  [...word].forEach((ch, i) => {
    const a = -Math.PI / 2 - span / 2 + i * step;
    ctx.save(); ctx.translate(230 + Math.cos(a) * r, 100 + Math.sin(a) * r); ctx.rotate(a + Math.PI / 2); ctx.fillText(ch, 0, 0); ctx.restore();
  });
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 26px ${MONO}`; ctx.fillText('DEC 25', 230, 108);
  ctx.font = `700 15px ${MONO}`; ctx.fillText(String(year()), 230, 132);
  ctx.restore();
}

function airBand(ctx, th) {
  ctx.save();
  ctx.translate(78, 330); ctx.rotate(-0.035);
  const text = 'BY AIR MAIL · PAR AVION';
  ctx.font = `700 21px ${MONO}`;
  const size = 21, gap = size * 0.24, w = [...text].reduce((a, c) => a + ctx.measureText(c).width, 0) + gap * (text.length - 1);
  ctx.fillStyle = th.band[0];
  if (th.glow) { ctx.shadowColor = th.band[0]; ctx.shadowBlur = 18; }
  ctx.fillRect(0, 0, w + 36, 40);
  ctx.shadowBlur = 0;
  ctx.fillStyle = th.band[1]; ctx.textBaseline = 'middle';
  spaced(ctx, text, 18, 21, `700 21px ${MONO}`, 0.24);
  ctx.restore();
}

// The code in plain squares, which every phone reads (level M; L when the card says a lot), with round corner eyes.
// cells: the middle of every dark square on ctx and its colour, for the morph.
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function plainQR(ctx, text, x, y, size, th) {
  const make = level => {
    try {
      const q = window.qrcode(0, level), parts = String(text).match(/^(.*#\.)([0-9A-Z]+)$/);
      if (parts) { q.addData(parts[1], 'Byte'); q.addData(parts[2], 'Alphanumeric'); } else q.addData(text);
      q.make(); return q;
    } catch (_) { return null; }
  };
  let q = make('M');
  if (!q || q.getModuleCount() > 73) q = make('L') || q;          // a long card: bigger squares rather than more mending
  if (!q) return null;
  const n = q.getModuleCount(), quiet = 2, m = size / (n + quiet * 2), ox = x + quiet * m, oy = y + quiet * m;
  const eye = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const cells = [], ink = rgb(th.qr), red = rgb(th.eye);
  ctx.fillStyle = th.qr;
  ctx.beginPath();
  for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) {
    if (!q.isDark(r, c)) continue;
    if (eye(r, c)) { const ring = !(r % (n - 7) >= 2 && r % (n - 7) <= 4 && c % (n - 7) >= 2 && c % (n - 7) <= 4); cells.push([ox + (c + 0.5) * m, oy + (r + 0.5) * m, ring ? red : ink]); continue; }
    ctx.rect(ox + (c + 0.06) * m, oy + (r + 0.06) * m, m * 0.88, m * 0.88);
    cells.push([ox + (c + 0.5) * m, oy + (r + 0.5) * m, ink]);
  }
  ctx.fill();
  for (const [r, c] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const ex = ox + c * m, ey = oy + r * m;
    ctx.strokeStyle = th.eye; ctx.lineWidth = m;
    ctx.beginPath(); roundRectPath(ctx, ex + 0.5 * m, ey + 0.5 * m, 6 * m, 6 * m, 1.6 * m); ctx.stroke();
    ctx.fillStyle = th.qr;
    ctx.beginPath(); roundRectPath(ctx, ex + 2 * m, ey + 2 * m, 3 * m, 3 * m, 0.8 * m); ctx.fill();
  }
  return { m, cells };
}

// the window with the code; returns where its dark squares are on the canvas (for the swipe-up morph)
function qrWindow(ctx, th, code) {
  const size = 540, pad = 26, x = 170, y = 420;
  ctx.save();
  ctx.shadowColor = 'rgba(90,60,20,.22)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(x, y, size + pad * 2, size + pad * 2);
  ctx.restore();
  ctx.strokeStyle = th.rule; ctx.globalAlpha = 0.9; ctx.lineWidth = 2;
  ctx.strokeRect(x + 9, y + 9, size + pad * 2 - 18, size + pad * 2 - 18);
  ctx.globalAlpha = 1;
  const qr = plainQR(ctx, code, x + pad, y + pad, size, th);
  if (!qr) return null;
  const m = ctx.getTransform(), pts = [];
  qr.cells.forEach(([cx, cy]) => pts.push(m.a * cx + m.c * cy + m.e, m.b * cx + m.d * cy + m.f));
  return { m: qr.m, pts, colours: qr.cells.map(c => c[2]) };
}

function toLine(ctx, th, script) {
  const to = toName(), line = to ? t('story.toName', { to }) : t('story.toAnon');
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = th.to;
  if (th.glow) { ctx.shadowColor = th.to; ctx.shadowBlur = 22; }
  const s = fitFont(ctx, nameFont(script, line), line, ENV.w - 200, Math.round(96 * script.k), 30);
  ctx.fillText(line, ENV.w / 2, 1006 + s * 0.8);
  ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
  const steps = t('story.steps');
  ctx.fillStyle = th.steps;
  if (CJK.test(steps)) { ctx.font = `700 26px "Noto Serif SC", serif`; ctx.fillText(steps, ENV.w / 2, 1006 + s * 0.8 + 66); } else spaced(ctx, steps, ENV.w / 2, 1006 + s * 0.8 + 62, `700 24px ${MONO}`, 0.2, 'center');
}

function decorate(ctx, th) {
  if (th.deco === 'holly') {
    art(ctx, 'holly-cluster', ENV.x + 28, ENV.y + 1175 + 100, 240, 0.07);
    art(ctx, 'holly-cluster3', ENV.x + 24, ENV.y + 26, 200, -0.14);
  } else if (th.deco === 'snow') {
    art(ctx, 'snowflake', ENV.x + 8, ENV.y + 1220, 150, 0.2, false, false);
    art(ctx, 'snowflake', ENV.x + ENV.w - 20, ENV.y - 10, 110, -0.3, false, false);
  }
  if (th.deco !== 'none') {
    art(ctx, th.spark, ENV.x + 725, ENV.y + 415, 70, 0.2, false, false);
    art(ctx, th.spark, ENV.x + 147, ENV.y + 957, 54, -0.3, false, false);
    art(ctx, th.spark, ENV.x + 793, ENV.y + 1143, 46, 0.1, false, false);
  }
}

// Draws the whole image on ctx (W×H). Returns where the QR's dark squares are, or null when the link is too long.
export async function drawEnvelope(ctx, code, paperImg) {
  const skin = skinById(app.card.skin), th = envelopeTheme(skin ? skin.id : '');
  const script = scriptFont(th, skin);
  const pic = await stampPicture();
  await fontsFor(th, skin, `${fromName()}${toName()}${t('story.toAnon')}${t('story.head1')}`);
  night(ctx, th, hashString(app.doc.id || 'x'));
  heading(ctx, th, app.gifts.length);
  ctx.save();
  ctx.translate(ENV.x + ENV.w / 2, ENV.y + ENV.h / 2); ctx.rotate(-0.038); ctx.translate(-ENV.w / 2, -ENV.h / 2);
  paper(ctx, th, paperImg);
  fromBlock(ctx, th, script);
  airBand(ctx, th);
  stamp(ctx, th, pic);
  postmark(ctx, th);
  const geo = qrWindow(ctx, th, code);
  toLine(ctx, th, script);
  ctx.restore();
  decorate(ctx, th);
  return geo;
}
