// The folded card's artwork: the covers (900×1600 = the card's 9:16; four drawn here, one for every look
// of js/skins as a picture with the recipient's name set on it) and the letter written inside the cover. Pure markup builders, shared by the card view and the editor preview.

import { localizeNames, t } from '../i18n/index.js';
import { app } from '../core/state.js';
import { SKINS, skinById, skinSrc, loadSkinFonts } from '../skins/skins.js';
import { cardLang, cardWord } from './words.js';
import { escapeHTML, mulberry32 } from '../core/util.js';
import { snowSceneSVG, frameSVG, sparklesSVG } from './scene.js';

export const COVERS = [
  { id: 'pine', name: '松绿烫金', bg: '#17473a', ink: '#f1dca0' },
  { id: 'berry', name: '莓果红', bg: '#a3242b', ink: '#f6ead4' },
  { id: 'night', name: '雪夜蓝', bg: '#192a4a', ink: '#eef3fb' },
  { id: 'cream', name: '奶油蝴蝶结', bg: '#f3ead9', ink: '#9e2a2f' }
];
localizeNames('covers', COVERS);
SKINS.forEach(s => COVERS.push({ id: `s-${s.id}`, skin: s.id, name: t(`skin.${s.id}`), bg: s.page, ink: s.name.c }));
export const coverById = id => COVERS.find(c => c.id === id) || COVERS[0];

const f = n => Math.round(n * 10) / 10;
const SCRIPT = `font-family="'Great Vibes','Brush Script MT',cursive"`;
const SERIF = `font-family="'Noto Serif SC','Songti SC',serif" font-weight="700"`;

function star4(x, y, r, fill, op = 1) {
  const k = r * 0.22;
  return `<path d="M${f(x)} ${f(y - r)}Q${f(x + k)} ${f(y - k)} ${f(x + r)} ${f(y)}Q${f(x + k)} ${f(y + k)} ${f(x)} ${f(y + r)}Q${f(x - k)} ${f(y + k)} ${f(x - r)} ${f(y)}Q${f(x - k)} ${f(y - k)} ${f(x)} ${f(y - r)}Z" fill="${fill}" opacity="${op}"/>`;
}

function title(y, fill, x = 450, size = 168) {
  return `<text x="${x}" y="${y}" ${SCRIPT} font-size="${size}" fill="${fill}" text-anchor="middle">Merry</text>
    <text x="${x}" y="${y + Math.round(size * 0.9)}" ${SCRIPT} font-size="${size}" fill="${fill}" text-anchor="middle">Christmas</text>`;
}

let lang = 'zh';              // the language of the cover being drawn (coverSVG)
function greeting(y, fill, x = 450) {
  return `<text x="${x}" y="${y}" ${SERIF} font-size="46" letter-spacing="${cardWord('spacing', {}, lang)}" fill="${fill}" text-anchor="middle">${escapeHTML(cardWord('greeting', {}, lang))}</text>`;
}

function tag(y, to, fill) {
  const label = to ? cardWord('to', { to: escapeHTML(to) }, lang) : "Season's Greetings";
  // the little lines stand clear of the words, however long the name is
  const half = Math.max(80, [...String(to ? cardWord('to', { to }, lang) : '')].reduce((n, c) => n + (/[\u0000-\u024f]/.test(c) ? 24 : 40), 0) / 2 + 22);
  const lines = to && half < 190 ? `M${450 - half - 60} ${y - 14}h60M${450 + half} ${y - 14}h60` : '';
  return `<g opacity=".95"><path d="${lines}" stroke="${fill}" stroke-width="2" opacity=".55"/>
    <text x="450" y="${y}" ${SERIF} font-size="40" fill="${fill}" text-anchor="middle">${label}</text></g>`;
}

const foil = (id, stops) => `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${
  stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;

function pine(to) {
  const R = 210, cx = 450, cy = 600;
  let leaves = '';
  for (let i = 0; i < 40; i += 1) {
    const a = (i / 40) * Math.PI * 2;
    const r = R + (i % 2 ? 16 : -16);
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    const deg = (a * 180 / Math.PI) + 90 + (i % 2 ? 32 : -32);
    leaves += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="36" ry="12" transform="rotate(${f(deg)} ${f(x)} ${f(y)})" fill="url(#foil-pine)"/>`;
  }
  let berries = '';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R;
    [[0, 0], [14, 8], [-6, 14]].forEach(([dx, dy]) => {
      berries += `<circle cx="${f(x + dx)}" cy="${f(y + dy)}" r="10" fill="#c8413b"/><circle cx="${f(x + dx - 3)}" cy="${f(y + dy - 3)}" r="3" fill="#fff" opacity=".45"/>`;
    });
  }
  const bow = `<g transform="translate(450 ${cy + R + 6})" fill="url(#foil-pine)">
    <path d="M0 0C-30-46-104-58-108-18C-110 16-52 22 0 0Z"/><path d="M0 0C30-46 104-58 108-18C110 16 52 22 0 0Z"/>
    <path d="M-8 4L-48 96L-24 88L-10 110L6 10Z"/><path d="M8 4L48 96L24 88L10 110L-6 10Z"/>
    <rect x="-17" y="-15" width="34" height="30" rx="8"/></g>`;
  return `<defs>${foil('foil-pine', [[0, '#f8e7ad'], [0.32, '#c9973a'], [0.55, '#fcefbf'], [0.8, '#a9782a'], [1, '#e8c776']])}</defs>
    <rect x="40" y="40" width="820" height="1520" rx="26" fill="none" stroke="url(#foil-pine)" stroke-width="4"/>
    <rect x="60" y="60" width="780" height="1480" rx="16" fill="none" stroke="url(#foil-pine)" stroke-width="1.5" opacity=".6"/>
    ${leaves}${berries}${bow}
    ${star4(450, cy - R - 58, 30, 'url(#foil-pine)')}
    ${star4(170, 220, 14, '#f1dca0', 0.8)}${star4(740, 300, 18, '#f1dca0', 0.85)}${star4(760, 1000, 12, '#f1dca0', 0.7)}${star4(150, 1080, 16, '#f1dca0', 0.75)}
    ${title(1080, 'url(#foil-pine)')}
    ${greeting(1320, '#f1dca0')}
    <path d="M380 1375H520" stroke="url(#foil-pine)" stroke-width="2"/>${star4(450, 1375, 10, '#f1dca0')}
    ${tag(1460, to, '#f1dca0')}`;
}

function berry(to) {
  const rnd = mulberry32(7);
  let snow = '';
  for (let i = 0; i < 46; i += 1) snow += `<circle cx="${f(rnd() * 900)}" cy="${f(rnd() * 1600)}" r="${f(2 + rnd() * 5)}" fill="#f6ead4" opacity="${f(0.18 + rnd() * 0.3)}"/>`;
  const ball = (x, y, r, len, kind, k) => {
    let pattern = '';
    if (kind === 'stripes') for (let s = -3; s <= 3; s += 1) pattern += `<rect x="${x - r}" y="${f(y + s * r * 0.3 - r * 0.06)}" width="${2 * r}" height="${f(r * 0.12)}" fill="#a3242b" opacity=".9"/>`;
    if (kind === 'dots') for (let a = 0; a < 3; a += 1) for (let b = -2; b <= 2; b += 1) pattern += `<circle cx="${f(x + b * r * 0.42 + (a % 2) * r * 0.21)}" cy="${f(y + (a - 1) * r * 0.42)}" r="${f(r * 0.08)}" fill="#a3242b"/>`;
    if (kind === 'zig') {
      let d = `M${x - r} ${y}`;
      for (let s = 0; s <= 10; s += 1) d += `L${f(x - r + s * r / 5)} ${f(y + (s % 2 ? -r * 0.14 : r * 0.14))}`;
      pattern = `<path d="${d}" fill="none" stroke="#a3242b" stroke-width="${f(r * 0.1)}"/><path d="${d}" transform="translate(0 ${f(r * 0.45)})" fill="none" stroke="#c9973a" stroke-width="${f(r * 0.05)}"/><path d="${d}" transform="translate(0 ${f(-r * 0.45)})" fill="none" stroke="#c9973a" stroke-width="${f(r * 0.05)}"/>`;
    }
    return `<g class="cv-sway" style="transform-origin:${x}px 0px;--k:${k}"><path d="M${x} 0V${y - r - 26}" stroke="#f6ead4" stroke-width="2.5" opacity=".7"/>
      <circle cx="${x}" cy="${y - r - 30}" r="9" fill="none" stroke="url(#foil-berry)" stroke-width="4"/>
      <rect x="${f(x - r * 0.24)}" y="${f(y - r - 24)}" width="${f(r * 0.48)}" height="34" rx="5" fill="url(#foil-berry)"/>
      <clipPath id="ball-${k}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>
      <circle cx="${x}" cy="${y}" r="${r}" fill="#f6ead4"/>
      <g clip-path="url(#ball-${k})">${pattern}<circle cx="${x + r * 0.35}" cy="${y + r * 0.4}" r="${r}" fill="#000" opacity=".08"/></g>
      <ellipse cx="${f(x - r * 0.38)}" cy="${f(y - r * 0.42)}" rx="${f(r * 0.22)}" ry="${f(r * 0.12)}" transform="rotate(-35 ${f(x - r * 0.38)} ${f(y - r * 0.42)})" fill="#fff" opacity=".55"/></g>`;
  };
  return `<defs>${foil('foil-berry', [[0, '#f8e7ad'], [0.4, '#c9973a'], [0.6, '#fcefbf'], [1, '#b8862f']])}</defs>
    ${snow}
    ${ball(250, 470, 118, 0, 'stripes', 1)}${ball(560, 640, 150, 0, 'dots', 2)}${ball(745, 330, 84, 0, 'zig', 3)}
    ${title(1060, '#f6ead4')}
    ${greeting(1300, '#f6ead4')}
    ${tag(1450, to, '#f6ead4')}
    <rect x="40" y="40" width="820" height="1520" rx="26" fill="none" stroke="#f6ead4" stroke-width="2" opacity=".45"/>`;
}

function night(to) {
  const rnd = mulberry32(11);
  const flake = (x, y, s, op) => {
    let d = '';
    for (let i = 0; i < 6; i += 1) {
      const a = i * Math.PI / 3, c = Math.cos(a), sn = Math.sin(a);
      d += `M${f(x)} ${f(y)}L${f(x + c * s)} ${f(y + sn * s)}`;
      const bx = x + c * s * 0.55, by = y + sn * s * 0.55;
      [-0.6, 0.6].forEach(o => { d += `M${f(bx)} ${f(by)}L${f(bx + Math.cos(a + o) * s * 0.3)} ${f(by + Math.sin(a + o) * s * 0.3)}`; });
    }
    return `<path d="${d}" stroke="#e6edf7" stroke-width="${f(Math.max(2, s * 0.09))}" stroke-linecap="round" fill="none" opacity="${op}"/>`;
  };
  let flakes = '';
  [[130, 170, 34], [300, 300, 20], [520, 150, 26], [140, 860, 22], [790, 760, 30], [660, 980, 16], [90, 1110, 18], [820, 1100, 22], [420, 950, 14]]
    .forEach(([x, y, s]) => { flakes += flake(x, y, s, 0.55 + rnd() * 0.4); });
  let dots = '';
  for (let i = 0; i < 60; i += 1) dots += `<circle cx="${f(rnd() * 900)}" cy="${f(rnd() * 1250)}" r="${f(1.5 + rnd() * 3)}" fill="#fff" opacity="${f(0.2 + rnd() * 0.5)}"/>`;
  const tree = (x, y, h) => `<g fill="#1d4a3f"><path d="M${x} ${y - h}L${f(x + h * 0.32)} ${f(y - h * 0.45)}H${f(x - h * 0.32)}Z"/><path d="M${x} ${f(y - h * 0.72)}L${f(x + h * 0.42)} ${y}H${f(x - h * 0.42)}Z"/></g>
    <path d="M${x} ${y - h}L${f(x + h * 0.16)} ${f(y - h * 0.72)}H${f(x - h * 0.16)}Z" fill="#fff" opacity=".85"/>`;
  return `<defs>${foil('foil-night', [[0, '#ffffff'], [0.45, '#b9c6dc'], [0.6, '#ffffff'], [1, '#c9d4e6']])}
      <linearGradient id="sky-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14213c"/><stop offset="1" stop-color="#2a4270"/></linearGradient>
      <radialGradient id="foil-home"><stop offset="0" stop-color="#ffd987" stop-opacity=".95"/><stop offset=".35" stop-color="#ffc25a" stop-opacity=".4"/><stop offset="1" stop-color="#ffb648" stop-opacity="0"/></radialGradient></defs>
    <rect width="900" height="1600" fill="url(#sky-night)" opacity=".75"/>
    <circle cx="700" cy="250" r="130" fill="#f4ecd6" opacity=".07"/><circle class="cv-moon" cx="700" cy="250" r="190" fill="url(#foil-home)" opacity="0"/><circle cx="700" cy="250" r="72" fill="#f4ecd6"/>
    <circle cx="676" cy="232" r="12" fill="#e4d9bd"/><circle cx="722" cy="276" r="8" fill="#e4d9bd"/>
    ${dots}${flakes}
    ${title(560, 'url(#foil-night)')}
    ${greeting(790, '#eef3fb')}
    <path d="M0 1215Q230 1120 470 1190T900 1160V1600H0Z" fill="#dfe7f2"/>
    ${tree(170, 1205, 170)}${tree(250, 1190, 120)}${tree(720, 1185, 190)}${tree(800, 1196, 120)}
    <g transform="translate(430 1150)"><path d="M0 40L50 0L100 40V100H0Z" fill="#8a4a3a"/><path d="M-10 44L50 -6L110 44" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/>
      <rect x="20" y="52" width="24" height="24" rx="3" fill="#f2c14e"/><rect x="58" y="60" width="22" height="40" rx="3" fill="#5a2d22"/>
      <circle class="cv-home" cx="32" cy="66" r="150" fill="url(#foil-home)" opacity="0"/></g>
    <path d="M0 1310Q300 1240 560 1300T900 1280V1600H0Z" fill="#f7f9fc"/>
    ${tag(1470, to, '#304468')}`;
}

function cream(to) {
  const band = '#b22a30', dark = '#8e1f25';
  return `<defs>${foil('foil-cream', [[0, '#e6c57a'], [0.5, '#b8862f'], [1, '#e6c57a']])}</defs>
    <rect x="752" y="0" width="74" height="1600" fill="${band}"/><rect x="760" y="0" width="3" height="1600" fill="${dark}" opacity=".5"/><rect x="815" y="0" width="3" height="1600" fill="${dark}" opacity=".5"/>
    <rect x="0" y="292" width="900" height="74" fill="${band}"/><rect x="0" y="300" width="900" height="3" fill="${dark}" opacity=".5"/><rect x="0" y="355" width="900" height="3" fill="${dark}" opacity=".5"/>
    <g transform="translate(789 329)"><g class="cv-bow">
      <path d="M-6 10L-70 150L-34 138L-14 172L10 16Z" fill="${dark}"/><path d="M6 10L60 160L30 146L10 176L-10 16Z" fill="${band}"/>
      <path d="M0 0C-40-80-170-96-176-28C-180 30-86 40 0 0Z" fill="#c2343a"/><path d="M0 0C-36-56-128-66-140-26C-146 8-80 18 0 0Z" fill="${dark}" opacity=".35"/>
      <path d="M0 0C40-80 150-92 152-26C154 30 76 38 0 0Z" fill="#c2343a"/><path d="M0 0C36-56 112-62 120-24C124 8 66 16 0 0Z" fill="${dark}" opacity=".35"/>
      <rect x="-26" y="-24" width="52" height="48" rx="14" fill="${band}"/></g></g>
    ${title(820, '#9e2a2f', 380, 138)}
    ${greeting(1040, '#1d5a43', 380)}
    <image href="assets/art/holly-cluster.webp" x="60" y="1200" width="300" height="276"/>
    ${star4(560, 1210, 18, 'url(#foil-cream)')}${star4(640, 1290, 11, 'url(#foil-cream)')}${star4(150, 520, 14, 'url(#foil-cream)')}
    <g transform="translate(110 0)">${tag(1440, to, '#9e2a2f')}</g>`;
}

const ART = { pine, berry, night, cream };

// a look's cover: its picture in the words' language, and who it is for. thumb: small, without the name
const ink = document.createElement('canvas').getContext('2d');
function skinCover(c, to) {
  const s = skinById(c.skin), n = s.name;
  const words = to ? `${n.pre || ''}${cardWord('to', { to }, lang)}` : n.none || '';
  ink.font = `${n.w} 100px ${n.font}`;
  const size = Math.min(n.s, 100 * n.max / Math.max(1, ink.measureText(words).width));
  const extra = `${n.rim ? ` stroke="${n.rim}" stroke-width="10" paint-order="stroke" stroke-linejoin="round"` : ''}${n.glow ? ` style="filter:drop-shadow(0 0 5px ${n.c}) drop-shadow(0 0 14px ${n.c})"` : ''}`;
  return `<image href="${skinSrc(s.id, `cover-${['zh', 'en', 'ms', 'ja'].includes(lang) ? lang : 'en'}`)}" width="900" height="1600" preserveAspectRatio="xMidYMid slice"/>
    ${words ? `<text x="${n.x}" y="${n.y}" font-family="${n.font.replace(/"/g, "'")}" font-weight="${n.w}" font-size="${f(size)}" text-anchor="${n.anchor || 'middle'}" fill="${n.c}"${extra}>${escapeHTML(words)}</text>` : ''}`;
}

// Every copy gets its own gradient / clip ids: a copy inside a hidden element would otherwise
// own the ids, and the browser draws nothing for references to it.
let uid = 0;
// words: the language of the words on it; without one, that of the card being shown or made
export function coverSVG(id, to = '', words = cardLang()) {
  lang = words;
  const c = coverById(id);
  const n = (uid += 1);
  if (c.skin) { loadSkinFonts(c.skin); return `<svg class="gc-art is-skin" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${skinCover(c, to)}</svg>`; }
  const art = ART[c.id](to).replace(/\b(foil-[a-z]+|sky-night|ball-\d)\b/g, m => `${m}-${n}`);
  return `<svg class="gc-art" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art}</svg>`;
}

// The cover's markup: coloured paper + art. `cover` is the cover id.
export function coverHTML(id, to = '', words = cardLang()) {
  const c = coverById(id);
  return `<div class="gc-cover-paper cv-${c.id}${c.skin ? ' is-skin' : ''}" style="--cv-bg:${c.bg};--cv-ink:${c.ink}">${coverSVG(c.id, to, words)}</div>`;
}

// The letter is set as large as it fits: a few words are written big, a long letter small.
// The words (with the signature) sit in the middle of the room left on the page, a little high.
// Call once the letter is on screen (and again when its size or font changes).
// The hand arrives in pieces as its characters are first needed: letters on screen are fitted again then.
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => document.querySelectorAll('.gc-letter').forEach(l => fitLetter(l.parentNode)));

export function fitLetter(root) {
  const letter = root.querySelector('.gc-letter');
  const main = letter && letter.querySelector('.gc-letter-main');
  const text = main && main.querySelector('.gc-letter-text');
  if (!text || !main.clientHeight) return;
  const room = main.clientHeight * 0.94;
  const fits = k => { text.style.fontSize = `calc(var(--pw) * ${k.toFixed(4)})`; return text.offsetHeight <= room && text.scrollWidth <= main.clientWidth + 1; };
  const lo = 0.03;
  let hi = 0.066;
  // a line the writer kept short stays one line, if the letters need only be a little smaller for it
  const body = text.querySelector('.gc-letter-body');
  text.style.fontSize = `calc(var(--pw) * ${hi})`;
  body.style.whiteSpace = 'pre'; body.style.width = 'max-content';
  const whole = hi * main.clientWidth / Math.max(1, body.offsetWidth + 1);
  body.style.whiteSpace = ''; body.style.width = '';
  if (whole < hi && whole >= 0.045) hi = whole;
  const search = (from, to) => {
    let a = from, b = to;
    if (fits(b)) return b;
    for (let n = 0; n < 9; n += 1) { const mid = (a + b) / 2; if (fits(mid)) a = mid; else b = mid; }
    fits(a);
    return a;
  };
  letter.classList.remove('is-long');
  if (search(lo, hi) >= 0.046) return;
  letter.classList.add('is-long');              // closer lines, more room: measured again
  search(lo, 0.052);
}

const FRAME = frameSVG('gc-letter-frame');
const SPARKS = `<svg class="gc-letter-sparks" viewBox="0 0 1000 1777" preserveAspectRatio="none" aria-hidden="true">${sparklesSVG([[110, 330, 14, 0.7], [900, 420, 12, 0.65], [86, 760, 10, 0.55], [920, 860, 15, 0.6], [150, 1040, 8, 0.5], [880, 1120, 9, 0.5]])}</svg>`;

// The right-hand page: the letter, and the gifts at the bottom (an empty .gc-gifts row that
// gift/pile.js renderGiftRow fills). skin: the look it is written on, that of the card on screen unless told.
export function letterHTML({ to = '', from = '', msg = '', gifts = 0, skin = app.card.skin } = {}) {
  const s = skinById(skin);
  if (s) {
    loadSkinFonts(s.id);
    // these letters are drawn for Chinese, where curly quotes are as wide as a character: plain ones in a letter without any
    if (!/[\u3040-\u9fff]/.test(msg)) msg = msg.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
    const L = s.letter, u = v => `calc(var(--pw) * ${(v / 900).toFixed(4)})`;
    return `<div class="gc-letter is-skin sk-${s.id}${s.dark ? ' is-dark' : ''}${gifts ? ' has-gifts' : ''}" style="--lt:${u(L.t)};--lb:${u(1600 - (gifts ? L.b : L.b1))};--ll:${u(L.l)};--lr:${u(900 - L.r)};--ink:${L.ink};--ink-to:${L.to};--ink-from:${L.from};--lw:${L.w};--gh:${L.gh || 0.5};--page:${s.page};font-family:${L.font.replace(/"/g, "'")}">
    <img class="gc-letter-page" src="${skinSrc(s.id, 'letter')}" alt="" draggable="false">
    <p class="gc-letter-to">${to ? cardWord('dearTo', { to: escapeHTML(to) }) : cardWord('dear')}</p>
    <div class="gc-letter-main"><div class="gc-letter-text">
      <p class="gc-letter-body">${escapeHTML(msg)}</p>
      ${from ? `<p class="gc-letter-from">—— ${escapeHTML(from)}</p>` : ''}
    </div></div>
    ${gifts ? `<div class="gc-gifts" data-count="${gifts}"></div>` : ''}
  </div>`;
  }
  return `<div class="gc-letter${gifts ? ' has-gifts' : ''}">
    <div class="gc-letter-scene">${snowSceneSVG({ id: 'ls', w: 900, h: 420, seed: 11 })}</div>
    ${FRAME}${SPARKS}
    <img class="gc-letter-garland" src="assets/art/ribbon.webp" alt="" />
    <img class="gc-letter-holly" src="assets/art/holly-cluster9.webp" alt="" />
    <div class="gc-letter-head" aria-hidden="true"><span class="gc-letter-script">Merry Christmas</span>
      <svg class="gc-letter-orn" viewBox="0 0 120 12"><path d="M4 6H50M70 6H116" fill="none" stroke="currentColor" stroke-width=".7"/><circle cx="2" cy="6" r="1"/><circle cx="118" cy="6" r="1"/><path d="M60 .8l1.6 3.6 3.6 1.6-3.6 1.6L60 11.2l-1.6-3.6L54.8 6l3.6-1.6z"/></svg></div>
    <p class="gc-letter-to">${to ? cardWord('dearTo', { to: escapeHTML(to) }) : cardWord('dear')}</p>
    <div class="gc-letter-main"><div class="gc-letter-text">
      <p class="gc-letter-body">${escapeHTML(msg)}</p>
      ${from ? `<p class="gc-letter-from">—— ${escapeHTML(from)}</p>` : ''}
    </div></div>
    ${gifts ? `<div class="gc-gifts" data-count="${gifts}"></div>` : ''}
  </div>`;
}
