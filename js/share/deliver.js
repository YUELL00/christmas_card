// 📤: hand the card to the phone's own share sheet (WhatsApp, Telegram, …) as a picture, and put the
// card's link on the clipboard at the same moment, so the sender can paste it under the picture and
// the other person can open the whole, tearable card.
//
// What the browser allows: sharing files needs https and a tap, and exists on phones and in Safari /
// Edge / Chrome on Windows and Mac, not in desktop Firefox. Apps decide what they keep: most take the
// picture, many drop any text or link that comes with it, which is why the link goes to the clipboard.
// The link also goes into the text sent with the picture, for the apps that keep it.
// Where files can not be shared the link alone is shared, or the picture is downloaded.

import { t } from '../i18n/index.js';
import { downloadBlob } from '../core/util.js';
import { toast } from '../ui/toast.js';

// no system share sheet (most desktop browsers): the layout promotes 复制链接 instead (share.css, card.css)
if (!navigator.share) document.documentElement.classList.add('no-native-share');

// Starts copying straight away (it must happen inside the tap) and resolves to whether it worked.
export function copyText(text) {
  const legacy = () => {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    ta.remove();
    return ok;
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(() => true, () => legacy());
  }
  return Promise.resolve(legacy());
}

// What goes on the clipboard: a line in the sender's language, then the link on its own line (chat apps
// make it tappable there).
export const shareMessage = link => `${t('share.nativeText')}\n${link}`;
// The most a picture's caption can safely be (Telegram and WhatsApp cut longer ones, which would break
// the link). Only a card with a photo in it has a link this long.
const CAPTION_MAX = 1000;

// did the card leave this page? (closing the phone's share sheet is not sending)
export const wentOut = how => how === 'files' || how === 'link' || how === 'download';

// file: a File (or a promise of one) with the card picture; link: the card's link.
export async function shareCard({ file, link, title, text }) {
  const copying = copyText(shareMessage(link));         // first, while the tap is fresh
  const caption = `${text}\n${link}`;
  const withLink = caption.length <= CAPTION_MAX;
  const f = await file;
  let how = 'none';                                     // files | link | download | cancel
  const attempt = async data => {
    try { await navigator.share(data); return 'ok'; }
    catch (e) { return e && e.name === 'AbortError' ? 'cancel' : 'fail'; }
  };
  if (f && navigator.share && navigator.canShare && navigator.canShare({ files: [f] })) {
    const r = await attempt({ files: [f], title, text: withLink ? caption : text });
    if (r === 'ok') how = 'files'; else if (r === 'cancel') how = 'cancel';
  }
  if (how === 'none' && navigator.share) {              // no file sharing here: share the link itself
    const r = await attempt({ title, text, url: link });
    if (r === 'ok') how = 'link'; else if (r === 'cancel') how = 'cancel';
  }
  if (how === 'none' && f) { downloadBlob(f, f.name); how = 'download'; }
  const copied = await copying;
  if (how === 'files') toast(t(!copied ? 'share.sentNoCopy' : withLink ? 'share.sentWithLink' : 'share.sentCopied'), { ms: 5200 });
  else if (how === 'link') toast(t('share.linkShared'), { ms: 3200 });
  else if (how === 'download') toast(t(copied ? 'share.savedCopied' : 'share.savedNoCopy'), { ms: 5200 });
  else if (how === 'cancel' && copied) toast(t('share.copiedOnly'), { ms: 3200 });
  return how;
}
