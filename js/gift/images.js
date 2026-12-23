// Image cache for gift and sticker pictures. getImage() returns the image once it has
// loaded (null before), and starts loading it on first use; listeners hear about every load
// so canvases can redraw.

const cache = new Map();
const listeners = new Set();

export function getImage(src) {
  let entry = cache.get(src);
  if (!entry) {
    const img = new Image();
    img.decoding = 'async';
    entry = { img, ready: false, promise: null };
    entry.promise = new Promise(resolve => {
      img.onload = () => { entry.ready = true; listeners.forEach(fn => fn(src)); resolve(img); };
      img.onerror = () => resolve(null);
    });
    img.src = src;
    cache.set(src, entry);
  }
  return entry.ready ? entry.img : null;
}

export function loadImage(src) {
  getImage(src);
  return cache.get(src).promise;
}

// Something drawn from pictures changed on its own (a webfont arrived, …): redraw as after a load.
export const imageChanged = () => listeners.forEach(fn => fn(''));

export function onImageLoad(fn) { listeners.add(fn); }
