// A finished picture, shown large with 保存图片 and 分享图片 (the phone's own share sheet).
// Used by the collection and the wish list; a card is shared through card/sheet.js instead,
// because there the link matters more than the picture.

import { t } from '../i18n/index.js';
import { downloadBlob } from '../core/util.js';
import { storyFile } from '../share/story.js';
import { icon } from './icons.js';

const sheet = document.createElement('div');
sheet.className = 'xsheet is-image';
sheet.id = 'imageSheet';
sheet.hidden = true;
sheet.setAttribute('role', 'dialog');
sheet.setAttribute('aria-modal', 'true');
sheet.innerHTML = `<div class="xsheet-card">
  <button class="xsheet-close" type="button" aria-label="${t('common.close')}">×</button>
  <div class="xsheet-qr"><canvas width="1080" height="1920" role="img"></canvas><span class="share-loading"></span></div>
  <div class="xsheet-actions">
    <button class="xsheet-btn is-light" id="imageSave" type="button">${t('share.saveImage')}</button>
    <button class="share-native" id="imageNative" type="button">${icon('share')}<span>${t('ui.rewardShare')}</span></button>
  </div></div>`;
document.body.appendChild(sheet);
const canvas = sheet.querySelector('canvas');
const buttons = sheet.querySelectorAll('.xsheet-actions button');
const canShareFiles = f => !!(f && navigator.share && navigator.canShare && navigator.canShare({ files: [f] }));
let job = 0;
let ready = null;          // the finished PNG: a share sheet only opens straight after a tap
let back = null;           // where the focus returns

// draw(canvas): async, paints the picture. file: its name. alt, busy: what it is, and is being made.
export async function openImageSheet({ draw, file, alt, busy }) {
  const mine = ++job;
  ready = null;
  back = document.activeElement;
  sheet.setAttribute('aria-label', alt);
  canvas.setAttribute('aria-label', alt);
  sheet.querySelector('.share-loading').textContent = busy;
  sheet.hidden = false;
  sheet.classList.add('is-loading');
  buttons.forEach(b => { b.disabled = true; });
  sheet.querySelector('.xsheet-close').focus({ preventScroll: true });
  await draw(canvas);
  const f = await storyFile(canvas, file);
  if (mine !== job) return;
  ready = f;
  sheet.classList.toggle('no-share', !canShareFiles(f));
  sheet.classList.remove('is-loading');
  buttons.forEach(b => { b.disabled = !f; });
}
function close() {
  sheet.hidden = true; job += 1;
  if (back && back.isConnected) back.focus({ preventScroll: true });
}

sheet.querySelector('#imageSave').addEventListener('click', () => { if (ready) downloadBlob(ready, ready.name); });
// The picture alone, no text: Instagram drops out of the phone's share sheet when text comes along.
sheet.querySelector('#imageNative').addEventListener('click', () => { if (canShareFiles(ready)) navigator.share({ files: [ready] }).catch(() => {}); });
sheet.querySelector('.xsheet-close').addEventListener('click', close);
sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !sheet.hidden) { e.preventDefault(); e.stopImmediatePropagation(); close(); }
}, true);
