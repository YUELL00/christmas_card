// The studio light (skins/relief.js), off the page's own thread.
import { light } from './relief.js';

self.onmessage = ({ data: { id, src, paint, W, H, o } }) => {
  const out = light(new Uint8ClampedArray(src), W, H, paint ? { ...o, paint: new Uint8ClampedArray(paint) } : o);
  self.postMessage({ id, out: out.buffer }, [out.buffer]);
};
