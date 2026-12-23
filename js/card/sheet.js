// A share sheet for any card link: the Christmas QR poster, copy / save / system share.
// onSent: the link was copied, the picture saved, or it was shared (only then has the card gone out).
// onClose(out): the sheet is away again; out: whether that happened.
// Used for sending a card from the card view, and for sending a reply back after the exchange.

import { sheetAway } from '../ui/transition.js';
import { t } from '../i18n/index.js';
import { $ } from '../core/dom.js';
import { downloadBlob } from '../core/util.js';
import { drawStory, saveStory, storyFile, storyGeo } from '../share/story.js';
import { linkHasPhoto } from '../share/link.js';
import { shareCard, wentOut } from '../share/deliver.js';
import { toast } from '../ui/toast.js';

const sheet = $('xSheet');
const titleEl = $('xSheetTitle');
const subEl = $('xSheetSub');
const view = $('xSheetQr');      // the whole share image: what 保存图片 saves and 📤 sends
const warn = $('xSheetWarn');
let link = '';
let job = 0;
let sent = null, closed = null, out = false;      // callbacks of whoever opened it; out: something was taken from it

export async function openSheet({ url, title, sub, file = 'christmas-card.png', onSent = null, onClose = null }) {
  link = url;
  sent = onSent; closed = onClose; out = false;
  sheet.dataset.file = file;
  titleEl.textContent = title;
  subEl.textContent = sub || '';
  sheet.hidden = false;
  sheet.classList.add('is-loading');
  const warnings = [];
  if (/^(file|blob|about):/.test(location.protocol) || /^(localhost|127\.|0\.0\.0\.0)/.test(location.hostname)) {
    warnings.push(t('share.warnLocal'));
  }
  const mine = ++job;
  let drawn = false;
  try { await drawStory(view, url); drawn = !!storyGeo(view); } catch (_) { drawn = false; }
  if (mine !== job) return;
  view.style.visibility = drawn ? '' : 'hidden';
  if (drawn) storyFile(view, file);                  // ready before 📤 is tapped
  else warnings.push(t('share.warnLong'));
  if (await linkHasPhoto(url)) warnings.unshift(t('share.photoNote'));
  warn.textContent = warnings.join(' ');
  warn.hidden = !warnings.length;
  sheet.classList.remove('is-loading');
  $('xSheetCopy').focus({ preventScroll: true });
}

export function closeSheet() {
  job += 1;
  sheetAway(sheet, sheet.querySelector('.xsheet-card'), () => {
    sheet.hidden = true;
    const f = closed; closed = null; sent = null;
    if (f) f(out);
  });
}
function gone() { out = true; if (sent) sent(); }

async function copy() {
  const b = $('xSheetCopy');
  try { await navigator.clipboard.writeText(link); } catch (_) {
    const ta = document.createElement('textarea');
    ta.value = link; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (__) {}
    ta.remove();
  }
  b.textContent = t('share.copied');
  setTimeout(() => { b.textContent = t('share.copy'); }, 1600);
  toast(t('share.copiedNext'), { ms: 3200 });
  gone();
}

$('xSheetCopy').addEventListener('click', copy);
$('xSheetSave').addEventListener('click', async () => {
  if (await saveStory(link, sheet.dataset.file, view)) { toast(t('story.saved'), { ms: 3800 }); gone(); }
});
$('xSheetNative').addEventListener('click', () => {
  shareCard({
    file: storyFile(view, sheet.dataset.file), link,
    title: t('share.nativeTitle'), text: t('share.nativeText')
  }).then(how => { if (wentOut(how)) gone(); });
});
$('xSheetClose').addEventListener('click', closeSheet);
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !sheet.hidden) { e.preventDefault(); closeSheet(); }
}, true);

export const sheetLink = () => link;
