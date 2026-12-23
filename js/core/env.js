// Browser preferences and layout breakpoints.

// Motion is part of the product: the device's "reduce motion" setting is deliberately NOT honoured,
// so every animation plays the same everywhere. (Kept as a function so call sites stay simple.)
export const prefersReducedMotion = () => false;

// Phones and tablets: draw the background less often so touches stay responsive.
export const lite = window.matchMedia('(pointer: coarse)').matches;

export const desktopLayout = window.matchMedia('(min-width: 1101px)');
