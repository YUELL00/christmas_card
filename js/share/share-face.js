// The QR side of the tree: builds the share link + poster, and the copy / save / share buttons.
// Cached per card, so swiping back and forth never redraws; a new card redraws once.

import { t } from '../i18n/index.js';
import { $, shareFace } from '../core/dom.js';
import { app, on, emit } from '../core/state.js';
import { downloadBlob, whenIdle } from '../core/util.js';
import { baseUrl, collectState, linkOf, linkHasPhoto } from './link.js';
import { drawStory, saveStory, storyFile, storyGeo } from './story.js';
import { shareCard, wentOut } from './deliver.js';
import { toast } from '../ui/toast.js';

const shareView = $('shareView');   // the whole share image (the one 保存图片 saves), shown where the tree was
const shareLink = $('shareLink');
const shareWarn = $('shareWarn');

let shareJob = null;
let shareJobKey = '';

// Where the QR's dark modules are on the share image (null until drawn).
export const getShareGeo = () => storyGeo(shareView);

export function prepareShare() {
  const key = `${baseUrl()}|${JSON.stringify(collectState())}`;
  if (shareJob && key === shareJobKey) return shareJob;
  shareJobKey = key;
  shareFace.classList.add('is-loading');
  shareJob = (async () => {
    const link = linkOf(collectState());
    if (shareJobKey !== key) return;
    shareLink.value = link;
    const warnings = [];
    if (/^(file|blob|about):/.test(location.protocol) || /^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname)) {
      warnings.push(t('share.warnLocal'));
    }
    let drawn = false;
    try { await drawStory(shareView, link); drawn = !!storyGeo(shareView); } catch (_) { drawn = false; }
    if (shareJobKey !== key) return;
    shareView.style.visibility = drawn ? '' : 'hidden';
    if (drawn) storyFile(shareView, 'christmas-card.png');     // ready before 📤 is tapped
    if (!drawn) warnings.push(t('share.warnLong'));
    if (linkHasPhoto(link)) warnings.unshift(t('share.photoNote'));
    shareWarn.textContent = warnings.join(' ');
    shareWarn.hidden = warnings.length === 0;
    shareFace.classList.remove('is-loading');
    emit('share:ready');
  })();
  return shareJob;
}

async function copyShareLink() {
  const button = $('copyLink');
  try {
    await navigator.clipboard.writeText(shareLink.value);
  } catch (_) {
    shareLink.focus();
    shareLink.select();
    try { document.execCommand('copy'); } catch (__) {}
  }
  button.textContent = t('share.copied');
  setTimeout(() => { button.textContent = t('share.copy'); }, 1600);
  toast(t('share.copiedNext'), { ms: 3200 });
  emit('share:sent');
}

async function saveQrImage() {
  if (await saveStory(shareLink.value, 'christmas-card.png', shareView)) { toast(t('story.saved'), { ms: 3800 }); emit('share:sent'); }
}

$('copyLink').addEventListener('click', copyShareLink);
$('saveQr').addEventListener('click', saveQrImage);
$('nativeShare').addEventListener('click', () => {
  shareCard({
    file: storyFile(shareView, 'christmas-card.png'), link: shareLink.value,
    title: t('share.nativeTitle'), text: t('share.nativeText')
  }).then(how => { if (wentOut(how)) emit('share:sent'); });
});
shareLink.addEventListener('focus', () => shareLink.select());

// Draw the QR in the background so it is ready before the first swipe.
on('result:enter', () => whenIdle(() => { if (app.resultMode && app.canShare) prepareShare(); }, 1500, 900));
