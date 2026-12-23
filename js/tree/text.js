// Text → coloured glyph spans: line parsing, Chinese/English word segmentation and colouring.

import { app } from '../core/state.js';
import { hashString, mulberry32, escapeHTML } from '../core/util.js';

const palette = ['green', 'red', 'gold'];

// Native Chinese word segmentation: Intl.Segmenter groups Han characters
// into lexical units (for example, "圣诞快乐" => "圣诞" + "快乐").
// Each lexical unit gets one colour, while its graphemes remain separate
// spans so the existing typography effects continue to work.
const chineseWordSegmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
  ? new Intl.Segmenter('zh-CN', { granularity: 'word' })
  : null;
const englishWordSegmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
  ? new Intl.Segmenter('en', { granularity: 'word' })
  : null;
// Cache per-character random colours so slider-driven re-layouts do not
// reshuffle the poster on every animation frame. Each language has its
// own cache so the two switches remain fully independent.
export const randomGlyphColorCache = { zh: new Map(), en: new Map() };
const graphemeSegmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl
  ? new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
  : null;
const hanPattern = /\p{Script=Han}/u;

export function splitGraphemes(value) {
  return graphemeSegmenter
    ? [...graphemeSegmenter.segment(value)].map(item => item.segment)
    : Array.from(value);
}

export function letterSpacingForText(text, spacing) {
  // Chinese glyphs are naturally full-width; reduce negative tracking so
  // Chinese and mixed lines do not look cramped.
  return hanPattern.test(text) ? spacing * 0.25 : spacing;
}

// Each non-empty line is one tree tier. Blank lines are ignored.
export function parseParagraphs(value) {
  return value
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => line.replace(/\s+/gu, ' ').toUpperCase());
}

// Interpolate the original seven-tier silhouette so the default design stays unchanged.
export function widthForRow(index, count) {
  const profile = [0.32, 0.43, 0.54, 0.65, 0.76, 0.87, 1];
  if (count <= 1) return 0.65;
  // two to four lines: the first is wider, or it would have to shrink to nothing to meet the slope
  if (count <= 4) { const first = [0, 0, 0.6, 0.46, 0.38][count]; return first + (1 - first) * index / (count - 1); }
  const position = (index / (count - 1)) * (profile.length - 1);
  const lower = Math.floor(position);
  const upper = Math.min(profile.length - 1, lower + 1);
  const blend = position - lower;
  return profile[lower] + (profile[upper] - profile[lower]) * blend;
}

function splitIntoLanguageWords(text) {
  // Split only at Han/non-Han script boundaries. The language-specific
  // Segmenter then handles punctuation and word boundaries within each run.
  const chunks = text.match(/\p{Script=Han}+|[^\p{Script=Han}]+/gu) || [];
  return chunks.flatMap(chunk => {
    if (hanPattern.test(chunk)) {
      if (chineseWordSegmenter) {
        return [...chineseWordSegmenter.segment(chunk)].map(item => ({
          text: item.segment,
          language: item.isWordLike ? 'zh' : null,
          isWord: Boolean(item.isWordLike)
        }));
      }
      // Fallback: group the complete uninterrupted Han run as one unit.
      return [{ text: chunk, language: 'zh', isWord: true }];
    }

    if (englishWordSegmenter) {
      return [...englishWordSegmenter.segment(chunk)].map(item => ({
        text: item.segment,
        language: item.isWordLike ? 'en' : null,
        isWord: Boolean(item.isWordLike)
      }));
    }

    // Lightweight fallback for browsers without Intl.Segmenter.
    return (chunk.match(/[\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+/gu) || [])
      .map(part => ({
        text: part,
        language: /^[\p{L}\p{M}\p{N}]+$/u.test(part) ? 'en' : null,
        isWord: /^[\p{L}\p{M}\p{N}]+$/u.test(part)
      }));
  });
}

function randomColorsForGlyphs(language, rowIndex, text, partIndex, glyphs) {
  const cache = randomGlyphColorCache[language];
  const cacheKey = `${rowIndex}\u0000${partIndex}\u0000${text}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  // Choose a random palette colour for each character/letter. Avoid the
  // immediately preceding colour within a word so the random treatment
  // remains visibly multicoloured rather than accidentally looking solid.
  const colors = [];
  const random = mulberry32(hashString(`${app.colorSeed}|${language}|${cacheKey}`));
  let previousColor = null;
  for (let index = 0; index < glyphs.length; index += 1) {
    const choices = previousColor
      ? palette.filter(color => color !== previousColor)
      : palette;
    const color = choices[Math.floor(random() * choices.length)];
    colors.push(color);
    previousColor = color;
  }
  cache.set(cacheKey, colors);
  return colors;
}

export function colorize(text, rowIndex) {
  const parts = splitIntoLanguageWords(text);
  const wordIndexes = { zh: 0, en: 0 };
  const makeGlyph = (char, color) => {
    const isSparkle = char === 'O' || char === 'A';
    const colorClass = color ? ` ${color}` : '';
    return `<span class="glyph${colorClass}${isSparkle ? ' sparkle-cut' : ''}">${escapeHTML(char)}</span>`;
  };

  return parts.map((part, partIndex) => {
    if (!part.isWord || !part.language) return escapeHTML(part.text);
    const enabled = part.language === 'zh'
      ? app.groupColor.zh
      : app.groupColor.en;
    const glyphs = splitGraphemes(part.text);

    if (enabled) {
      const color = palette[(wordIndexes[part.language]++ + rowIndex) % palette.length];
      // Group-colour mode: all characters in the same lexical unit share
      // one colour, while remaining separate glyphs for poster effects.
      return glyphs.map(char => makeGlyph(char, color)).join('');
    }

    // Random mode: each Chinese character / English letter receives its
    // own random red, green, or gold colour.
    const colors = randomColorsForGlyphs(part.language, rowIndex, text, partIndex, glyphs);
    return glyphs.map((char, index) => makeGlyph(char, colors[index])).join('');
  }).join('');
}
