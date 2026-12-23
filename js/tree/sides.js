// Four sides, one tree. People write two lines on one side and eight on another; left alone, the short
// side is a flat little triangle under a star that floats far above it. Here every side is given the
// height of the same tree:
//   1. its lines are drawn a little taller, or lower;
//   2. a side that would still be far too short has its longest lines broken in two, between words, and
//      if there is nothing left to break its words are said again further down (never on the front: there
//      it is the other sides that come down to it);
//   3. what is left goes into the space between the lines.
// Sides of (nearly) the same height are left exactly as they are, and so is a tree with one text all
// round. Which lines are broken is decided from the text alone (not from measured letters), so it comes
// out the same on every phone, before and after the fonts arrive.

import { splitGraphemes, widthForRow } from './text.js';

const TALLER = 1.42, LOWER = 0.72;         // how far a line may be drawn out of its shape
const FRONT = 1.95, LOWEST = 0.62;         // and with a front of very few words: the front, and the others beside it
const wide = /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uff60\p{Extended_Pictographic}]/u;
const han = /^\p{Script=Han}+$/u;
const closing = /^[\s\p{Pe}\p{Pf}\p{Po}ー〜~]/u;
const ems = text => splitGraphemes(text).reduce((n, ch) => n + (wide.test(ch) ? 1 : ch === ' ' ? 0.28 : /[IJ.,'’!:;|]/.test(ch) ? 0.36 : 0.66), 0) || 1;

const words = window.Intl && Intl.Segmenter ? new Intl.Segmenter('zh-CN', { granularity: 'word' }) : null;
// a line in two, at the break between words nearest its middle; null if it is one word
function halve(line) {
  const parts = words ? [...words.segment(line)].map(s => s.segment) : line.split(/(\s+)/);
  const total = ems(line);
  let best = null, at = '';
  for (let i = 0; i < parts.length - 1; i += 1) {
    at += parts[i];
    const rest = line.slice(at.length);
    if (!at.trim() || !rest.trim() || closing.test(rest.trim()) || /[\p{Ps}\p{Pi}]$/u.test(at)) continue;
    // letters of one Latin word, or a number and its unit, stay together
    if (!/\s$/.test(at) && !/^\s/.test(rest) && !wide.test(at.slice(-1)) && !wide.test(rest[0])) continue;
    if (ems(at.trim()) < 1.25 || ems(rest.trim()) < 1.25) continue;      // no single character on a line of its own
    const off = Math.abs(ems(at.trim()) / total - 0.46);
    if (!best || off < best.off) best = { off, pair: [at.trim(), rest.trim()] };
  }
  if (best) return best.pair;
  const g = splitGraphemes(line);
  if (han.test(line) && g.length > 3) { const m = Math.floor(g.length / 2); return [g.slice(0, m).join(''), g.slice(m).join('')]; }
  return null;
}

// height of the lines above the trunk, for a tree 1 wide
const lineHeight = (em, i, n, cap) => { const w = widthForRow(i, n) / em; return 0.84 * w / Math.min(1.5, Math.max(1, w / cap)); };
export const naturalHeight = (sizes, cap, gap) => sizes.reduce((h, em, i) => h + lineHeight(em, i, sizes.length, cap), 0) + gap * Math.max(0, sizes.length - 1);

// sides: the lines of each side (the last is the trunk). cap: a line is never taller than this (in widths).
// → the lines to set on each side
export function planLines(sides, cap, gap) {
  const same = s => s.join('\n') === sides[0].join('\n');
  if (sides.every(same)) return sides;
  const h = s => naturalHeight(s.slice(0, -1).map(ems), cap, gap);
  const all = sides.map(h), goal = target(all);
  const plan = sides.map((side, k) => {
    if (!side.length || (all[k] * (k ? TALLER : FRONT) >= goal && side.length > 2)) return side;
    let rows = side.slice(0, -1), foot = side.at(-1);
    if (!rows.length) {                                   // one line only: it is the tree; what stands under it comes from its end
      const two = halve(foot);
      if (two) { rows = [two[0]]; foot = two[1]; } else { rows = [foot]; foot = k ? sides[0].at(-1) : ''; }
    }
    const size = r => naturalHeight(r.map(ems), cap, gap);
    for (let n = 0; n < 10 && size(rows) * 1.25 < goal; n += 1) {
      const next = rows.map((line, i) => ({ i, em: ems(line), two: halve(line) })).filter(x => x.two && x.em > 1.9).sort((a, b) => b.em - a.em)[0];
      if (!next) break;
      const tried = [...rows.slice(0, next.i), ...next.two, ...rows.slice(next.i + 1)];
      if (size(tried) * LOWER > goal) break;
      rows = tried;
    }
    // said again: 新年 快乐 新年 快乐; a word that is all there is stands above the front's trunk
    const alone = side.length === 1 && foot === sides[0].at(-1), once = alone ? rows : [...rows, foot];
    while (k && (size(rows) * TALLER < goal * 0.8 || rows.length < 2) && rows.length + once.length <= 9) rows = alone ? [...rows, ...once] : [...once, ...rows];
    return [...rows, foot].filter(Boolean);
  });
  return plan;
}

// The height all sides come to: the front's, unless another side is much taller. Then the front grows as
// far as it can and the others come down to it.
function target(all) {
  const top = Math.max(...all);
  return Math.max(all[0], Math.min(top * LOWER, Math.max(all[0] * FRONT, top * LOWEST)));
}

// heights: the measured height of the lines of each side (gaps left out); counts: how many lines.
// → for each side how much taller its lines are drawn, and the space to add between two of them
export function planHeights(heights, counts, gap) {
  const full = heights.map((h, k) => h + gap * Math.max(0, counts[k] - 1));
  const fit = (k, goal) => {
    if (!heights[k] || Math.abs(full[k] - goal) < goal * 0.03) return { tall: 1, extra: 0 };
    const n = Math.max(0, counts[k] - 1), gaps = gap * n;
    const tall = Math.max(0.45, Math.min(k ? TALLER : FRONT, (goal - gaps) / heights[k]));
    const left = goal - gaps - heights[k] * tall;
    return { tall, extra: n && left > 0 ? Math.min(left / n, heights[k] * tall / counts[k] * 0.55) : 0 };
  };
  const front = fit(0, target(full)), n0 = Math.max(0, counts[0] - 1);
  const goal = heights[0] ? heights[0] * front.tall + (gap + front.extra) * n0 : target(full);      // what the front really comes to
  return full.map((f, k) => (k ? fit(k, goal) : front));
}
