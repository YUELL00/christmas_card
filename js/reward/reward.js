// The reward after the last strip comes off: draw a "2027 keyword", save or share it
// as an Instagram-story image, then a clear next step (share the card / make your own).

import { t } from '../i18n/index.js';
import { $, revealComplete } from '../core/dom.js';
import { toName, fromName } from '../editor/settings.js';
import { prefersReducedMotion } from '../core/env.js';
import { app, on, emit } from '../core/state.js';
import { downloadBlob } from '../core/util.js';
import { roundRectPath } from '../core/canvas.js';
import { REWARDS } from '../data/rewards.js';
import { ensureAudio, sfx, tone, buzz } from '../fx/audio.js';
import { paperFall } from '../fx/confetti.js';
import { baseUrl } from '../share/link.js';
import { flipTo } from '../share/swipe.js';
import { hasUnopenedGifts } from '../gift/model.js';

const qrcode = window.qrcode;   // js/vendor/qrcode.js

const rewardSheet = $('rewardSheet');
const rewardCard = $('rewardCard');
const rewardIntro = $('rewardIntro');
const rewardResult = $('rewardResult');
export const rewardOpenBtn = $('rewardOpen');
const rewardNote = $('rewardNote');
const rewardCta = $('rewardCta');
const rewardActions = rewardResult.querySelector('.reward-actions');
const rewardAgainBtn = $('rewardAgain');
let rewardItem = null;
let rewardTimer = 0;
let rewardBusy = false;

function pickReward(avoidKw) {
  for (let tries = 0; tries < 10; tries += 1) {
    let roll = Math.random() * 100;
    let tierKey = 'n';
    for (const [key, tier] of Object.entries(REWARDS)) {
      if (roll < tier.weight) { tierKey = key; break; }
      roll -= tier.weight;
    }
    const list = REWARDS[tierKey].items;
    const item = list[(Math.random() * list.length) | 0];
    if (item.kw !== avoidKw) return Object.assign({ tier: tierKey }, item);
  }
  return Object.assign({ tier: 'n' }, REWARDS.n.items[0]);
}

// Someone who opened a card they were sent is invited to make their own right away: the big button
// goes first, above save / share. The maker of the card sees share-the-card, last, as before.
function placeCta() {
  rewardCta.textContent = app.ctaText || (app.sharedView ? t('ui.rewardCta') : t('reward.ctaShare'));
  rewardCta.classList.toggle('is-first', app.sharedView);
  if (app.sharedView) rewardActions.before(rewardCta); else rewardAgainBtn.after(rewardCta);
}

function renderReward() {
  const item = rewardItem;
  rewardCard.dataset.tier = item.tier;
  const to = toName();
  $('rewardTip').textContent = to ? t('reward.tipTo', { to }) : t('ui.rewardTip');
  $('rewardTier').textContent = REWARDS[item.tier].label;
  const kw = $('rewardKw');
  kw.textContent = item.kw;
  const wide = [...item.kw].reduce((n, c) => n + (/[\u0000-\u024f]/.test(c) ? 0.56 : 1), 0);      // Latin letters are about half as wide
  kw.style.fontSize = wide > 6 ? '36px' : wide > 4 ? '46px' : '58px';
  $('rewardLine').textContent = item.line;
  placeCta();
  rewardNote.textContent = '';
  rewardIntro.hidden = true;
  rewardResult.hidden = false;
  // re-trigger the pop animation of the keyword
  kw.style.animation = 'none'; void kw.offsetWidth; kw.style.animation = '';
}

function rewardRevealSound(tier) {
  if (tier === 's') { sfx.finale(); buzz([30, 40, 30, 40, 90]); paperFall(); }
  else if (tier === 'r') { [659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => tone(f, { delay: i * 0.08, dur: 0.6, vol: 0.12 })); buzz([20, 30, 40]); }
  else { [659.25, 880].forEach((f, i) => tone(f, { delay: i * 0.1, dur: 0.5, vol: 0.12 })); buzz(14); }
}

export function openReward() {
  if (!app.resultMode) return;
  clearTimeout(rewardTimer);
  rewardSheet.hidden = false;
  placeCta();
  if (rewardItem) { renderReward(); rewardCta.focus({ preventScroll: true }); }
  else {
    rewardIntro.hidden = false;
    rewardResult.hidden = true;
    rewardOpenBtn.classList.remove('is-opening');
    rewardBusy = false;
    rewardOpenBtn.focus({ preventScroll: true });
  }
}

export function closeReward() {
  clearTimeout(rewardTimer);
  rewardSheet.hidden = true;
}

function scheduleReward() {
  clearTimeout(rewardTimer);
  rewardTimer = setTimeout(() => { if (app.finaleFired && app.resultMode) openReward(); }, 1700);
}

function drawReward(avoid) {
  if (rewardBusy) return;
  rewardBusy = true;
  ensureAudio();
  rewardOpenBtn.classList.add('is-opening');
  sfx.rip();
  buzz([10, 20, 10, 20, 10]);
  setTimeout(() => {
    rewardItem = pickReward(avoid);
    renderReward();
    rewardRevealSound(rewardItem.tier);
    rewardBusy = false;
    rewardCta.focus({ preventScroll: true });
  }, prefersReducedMotion() ? 0 : 520);
}

// 1080x1920 (IG story) image: vector shapes and text only, so it also works from file://.
async function drawRewardImage(item) {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const GREEN = '#155a45', RED = '#bd3032', GOLD = '#d9a12f', BROWN = '#a87935';
  const SANS = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  const SERIF = '"Noto Serif SC","Songti SC",serif';
  try {
    await Promise.all([
      document.fonts.load(`900 120px ${SANS}`, item.kw + item.line + '关键词圣诞快乐给的'),
      document.fonts.load(`900 120px ${SERIF}`, item.kw),
      document.fonts.load('900 40px "League Spartan"', 'MERRY CHRISTMAS')
    ]);
  } catch (_) {}
  const to = toName();
  const from = fromName();
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fbf6ec'); bg.addColorStop(1, '#f2e7d2');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = item.tier === 's' ? GOLD : RED; ctx.lineWidth = 6;
  roundRectPath(ctx, 54, 54, W - 108, H - 108, 40); ctx.stroke();
  const star = (x, y, r, color, alpha = 1) => {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.translate(x, y); ctx.scale(r / 50, r / 50);
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.bezierCurveTo(7, -15, 15, -7, 46, 0); ctx.bezierCurveTo(15, 7, 7, 15, 0, 46);
    ctx.bezierCurveTo(-7, 15, -15, 7, -46, 0); ctx.bezierCurveTo(-15, -7, -7, -15, 0, -46); ctx.fill(); ctx.restore();
  };
  star(W / 2, 250, 64, GOLD);
  [[170, 420, 20], [900, 520, 26], [140, 1180, 16], [930, 1230, 22], [240, 1540, 14], [860, 1480, 18], [820, 330, 14], [260, 640, 12]]
    .forEach(([x, y, r], i) => star(x, y, r, GOLD, 0.55 + (i % 3) * 0.15));
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const spaced = (text, x, y, spacing) => {
    if ('letterSpacing' in ctx) { ctx.letterSpacing = `${spacing}px`; ctx.fillText(text, x + spacing / 2, y); ctx.letterSpacing = '0px'; }
    else ctx.fillText(text, x, y);
  };
  ctx.fillStyle = GREEN; ctx.font = '900 46px "League Spartan", Arial, sans-serif';
  spaced('MERRY CHRISTMAS', W / 2, 400, 10);
  ctx.fillStyle = BROWN; ctx.font = `800 58px ${SANS}`;
  ctx.fillText(to ? t('reward.tipTo', { to }) : t('ui.rewardTip'), W / 2, 500);
  // tier badge
  const label = REWARDS[item.tier].label;
  ctx.font = `900 36px ${SANS}`;
  const bw = ctx.measureText(label).width + 80;
  ctx.fillStyle = item.tier === 's' ? GOLD : item.tier === 'r' ? '#fbe5e3' : '#e5eee3';
  ctx.beginPath(); roundRectPath(ctx, W / 2 - bw / 2, 560, bw, 70, 35); ctx.fill();
  ctx.fillStyle = item.tier === 's' ? '#4a2f06' : item.tier === 'r' ? RED : GREEN;
  ctx.fillText(label, W / 2, 610);
  // keyword, shrunk to fit
  let size = 300;
  ctx.font = `900 ${size}px ${SERIF}`;
  const maxW = W - 220;
  while (ctx.measureText(item.kw).width > maxW && size > 90) { size -= 8; ctx.font = `900 ${size}px ${SERIF}`; }
  const kwY = 960;
  ctx.fillStyle = 'rgba(217,161,47,.45)'; ctx.fillText(item.kw, W / 2 + 8, kwY + 8);
  if (item.tier === 's') {
    const g = ctx.createLinearGradient(W / 2 - maxW / 2, 0, W / 2 + maxW / 2, 0);
    g.addColorStop(0, '#b57d10'); g.addColorStop(0.5, '#f3cf6a'); g.addColorStop(1, '#b57d10');
    ctx.fillStyle = g;
  } else ctx.fillStyle = item.tier === 'r' ? RED : GREEN;
  ctx.fillText(item.kw, W / 2, kwY);
  // wrapped line
  ctx.fillStyle = '#214c3f'; ctx.font = `700 56px ${SANS}`;
  // Balanced wrap: split into evenly sized lines and never start a line with punctuation.
  const chars = item.line.match(/[\u0000-\u024f\u2018-\u201d]+?(?: |$)|./gu) || [];      // Latin words stay whole
  const nLines = Math.max(1, Math.ceil(ctx.measureText(item.line).width / 800));
  const target = ctx.measureText(item.line).width / nLines + 24;
  const lines = []; let cur = '';
  for (const ch of chars) {
    const tooWide = ctx.measureText(cur + ch).width > target;
    if (tooWide && cur && !'。，！？、；：”）…～'.includes(ch)) { lines.push(cur); cur = ch; } else cur += ch;
  }
  if (cur.trim()) lines.push(cur);
  lines.slice(0, 4).forEach((ln, i) => ctx.fillText(ln, W / 2, 1130 + i * 84));
  if (from) { ctx.fillStyle = BROWN; ctx.font = `800 48px ${SANS}`; ctx.fillText(`—— ${from}`, W / 2, 1130 + Math.min(lines.length, 4) * 84 + 70); }
  // footer: QR to "make your own" when the page is really hosted
  const hosted = /^https?:$/.test(location.protocol) && !/^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname);
  if (hosted) {
    try {
      const q = qrcode(0, 'M'); q.addData(baseUrl()); q.make();
      const n = q.getModuleCount(); const cell = Math.floor(240 / n); const size2 = cell * n; const pad = 22;
      const qx = W / 2 - size2 / 2, qy = 1560;
      ctx.fillStyle = '#fffdf8'; ctx.beginPath(); roundRectPath(ctx, qx - pad, qy - pad, size2 + pad * 2, size2 + pad * 2, 22); ctx.fill();
      ctx.fillStyle = '#10402f';
      for (let r = 0; r < n; r += 1) for (let col = 0; col < n; col += 1) if (q.isDark(r, col)) ctx.fillRect(qx + col * cell, qy + r * cell, cell, cell);
      ctx.fillStyle = BROWN; ctx.font = `800 40px ${SANS}`;
      ctx.fillText(t('reward.posterScan'), W / 2, qy + size2 + pad + 62);
    } catch (_) {}
  } else {
    ctx.fillStyle = BROWN; ctx.font = `800 44px ${SANS}`;
    ctx.fillText(t('reward.posterCta'), W / 2, 1700);
  }
  return c;
}

async function rewardBlob() {
  const canvas = await drawRewardImage(rewardItem);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}
function rewardSay(text) { rewardNote.textContent = text; }
$('rewardSave').addEventListener('click', async () => {
  if (!rewardItem) return;
  const blob = await rewardBlob();
  if (!blob) { rewardSay(t('reward.imageFail')); return; }
  downloadBlob(blob, 'my-2027-keyword.png');
  rewardSay(t('reward.saved'));
});
$('rewardShare').addEventListener('click', async () => {
  if (!rewardItem) return;
  const blob = await rewardBlob();
  if (!blob) { rewardSay(t('reward.imageFail')); return; }
  const file = new File([blob], 'my-2027-keyword.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: t('reward.shareText', { kw: rewardItem.kw }) }); return; }
    catch (error) { if (error && error.name === 'AbortError') return; }
  }
  downloadBlob(blob, 'my-2027-keyword.png');
  rewardSay(t('reward.shareFallback'));
});
rewardOpenBtn.addEventListener('click', () => drawReward(null));
$('rewardAgain').addEventListener('click', () => {
  const avoid = rewardItem && rewardItem.kw;
  rewardItem = null;
  rewardIntro.hidden = true;
  rewardBusy = false;
  rewardItem = pickReward(avoid);
  renderReward();
  rewardRevealSound(rewardItem.tier);
});
rewardCta.addEventListener('click', () => {
  closeReward();
  if (app.sharedView) emit('cta:own');
  else flipTo(180);   // turn the tree into the share QR
});
$('rewardClose').addEventListener('click', closeReward);
rewardSheet.addEventListener('click', event => { if (event.target === rewardSheet) closeReward(); });
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !rewardSheet.hidden) { event.preventDefault(); closeReward(); }
});
revealComplete.addEventListener('click', openReward);

on('reveal:prepare', () => { closeReward(); rewardItem = null; });
// with gifts under the tree, the keyword waits until every gift is open
on('reveal:complete', () => { if (!hasUnopenedGifts()) scheduleReward(); });
on('gift:opened', () => { if (app.finaleFired && !hasUnopenedGifts()) scheduleReward(); });
on('result:leave', closeReward);
