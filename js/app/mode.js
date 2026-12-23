// Editor ⇄ result mode. Features react through events (core/state.js):
// result:enter / result:leave / reveal:reset.

import { appShell } from '../core/dom.js';
import { app, emit } from '../core/state.js';
import { fitPosterToStage, schedule } from '../tree/layout.js';
import { prepareReveal } from '../reveal/strips.js';

export function enterResultMode() {
  app.resultMode = true;
  appShell.classList.add('is-result-mode');
  fitPosterToStage();
  schedule();
  emit('result:enter');
  requestAnimationFrame(() => {
    prepareReveal();
    schedule();
  });
}

export function leaveResultMode() {
  emit('result:leave');
  app.resultMode = false;
  appShell.classList.remove('is-result-mode');
  fitPosterToStage();
  schedule();
}

// "重新覆盖": cover the tree with paper again.
export function resetReveal() {
  if (!app.resultMode) return;
  emit('reveal:reset');
  prepareReveal();
  schedule();
}
