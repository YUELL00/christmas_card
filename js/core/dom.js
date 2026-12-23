// Elements that several modules share. Modules run after the document is parsed
// (type="module" scripts are deferred), so every lookup here finds its element.

export const $ = id => document.getElementById(id);

export const appShell = document.querySelector('.app-shell');
export const stage = document.querySelector('.stage');
export const poster = $('poster');
export const composition = $('composition');
export const rowsContainer = $('rows');
export const treeTrunk = $('treeTrunk');
export const measure = $('measure');

export const contentEditor = $('contentEditor');
export const toInput = $('toName');
export const fromInput = $('fromName');

export const tearHint = $('tearHint');
export const revealComplete = $('revealComplete');
export const shareFace = $('shareFace');
