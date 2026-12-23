# Product Vision & UX Guidelines

## What this is

An interactive digital Christmas card that people create, open and pass on. It should feel
like a small, carefully crafted digital Christmas studio—not a form-heavy card maker or a
generic SaaS editor.

The experience should feel delightful, polished and personal, and make people want to create
something of their own and share it.

## Principles

**Make creating feel easy, not shallow.** Reduce unnecessary steps, repetition and navigation,
without removing meaningful creative choices. Presets can help people get started; leave room
for hands-on adjustment when it adds value.

**Let the artwork lead.** Give the card and its contents the attention and space the task needs.
Controls should support the work rather than compete with it. Direct manipulation is useful
when it makes an action more natural and remains reliable; it is not required everywhere.

**Design for touch first.** Prioritize comfortable use on phones, including touch targets,
thumb reach and safe areas. On smaller screens, pay particular attention to visual hierarchy,
spacing and cognitive load. Avoid simply compressing desktop interfaces; reorganize the
experience to preserve clarity and focus. Desktop layouts should adapt thoughtfully as well.

**Focus without losing the bigger picture.** Present the most relevant controls when they are
useful, allowing people to focus on the task at hand without unnecessary distraction. Keep the
overall process, completed work and remaining possibilities understandable. Guided experiences
should provide direction without feeling restrictive or unexpectedly lengthy.

**Keep the result in view.** In creation and editing experiences, the live artwork should remain
visually prominent and emotionally present. Controls should support the creative process without
unnecessarily competing with the result. The balance between preview and controls should adapt
to the needs of each task.

**Make a satisfying result easy to reach.** Help people achieve a visually pleasing and meaningful
result without requiring extensive effort. Thoughtful defaults, suggestions and optional
refinements can make the creative process feel accessible while leaving room for personal
expression.

**Prefer interaction over instruction.** Whenever possible, communicate how an interaction works through the interface itself—using visual cues, object behavior, animation, and feedback rather than explanatory text. Keep instructional copy to a minimum, adding brief hints only when the interaction would otherwise be unclear. Avoid explaining something that the interface can already demonstrate.

**Give clear, meaningful feedback.** Help people understand what the interface is doing and
what state it is in. Motion, sound and other feedback should support the action rather than
compete with it. Direct manipulation should respond naturally to input; ambient or automatic
animations should have their own deliberate timing and should not imply a false control state.

**Keep the experience visually cohesive.** Use a considered, compatible approach to typography,
spacing, alignment, surfaces, depth and controls. Establish a clear hierarchy of emphasis and
give content enough room to breathe; avoid making every element compete for attention.
Consistency means a shared visual language, not identical layouts: each screen should be
organized around its own task and hierarchy.

**Prefer predictable interactions over fragile cleverness.** Gestures and controls should behave consistently and avoid competing with one another. Choose the simplest reliable interaction that delivers the intended experience.

## Visual direction

Premium Christmas craft × interactive digital toy. Aim for warmth, tactility, depth, considered
typography and restrained colour, with real atmosphere: it should feel like a winter evening, not a web form.

## Visual direction: one lamp on a winter night

- The interface (buttons, panels, backgrounds) is kept quiet so the card can be festive. The card's pages, the share
  picture and the wish list are rich on purpose: bows, holly, snow, gifts, lights. A bare version was tried and felt lonely.
- Viewing, finishing and sharing happen at night, with the light on the card. The editor stays light, like a desk by day.
- Red means sending (and wax). Moving on in the editor is deep green; the main button on a night page is cream. A thin gold line marks what is chosen.
- Script lettering on the card and its pictures, a serif for titles and notes, a round friendly hand for the letter, a plain
  sans for everything else. The editor's four stops are small pictures without words.
- Sizes, corners and colours come from css/tokens.css; no one-off values, and no emoji as decoration.

## Fifteen whole looks

- A look (js/skins) dresses the whole card: cover, tree page, the lettering of the tree, letter page, wrapping. It never touches what
  the person wrote or chose: words, names, presents, letter. Changing a look can be undone, and its parts can be mixed.
- Each look is made of its own material, and the words are made of it too, with real thickness, shadow and light where the
  material has any: chrome, felt and thread, gingerbread and icing, ice under snow, neon tube, stained glass. Flat looks stay flat
  (Bauhaus, Scandinavian, vintage print, the classic serif). No effect is added that the material would not have.
- Learned from trying: knitted letters looked odd; pink and blue snow, hand-coded pine trees and animals looked cheap; satin behind
  the ornaments fought with them. Scenes and objects are rendered, not drawn in code. Colours of one look stay in one family.
- "Malaysian" means shophouses, Peranakan tiles, batik, kopitiam and wau, not palm trees.
- Every look keeps to the same rules as the rest: the words must be readable first, only winter moves by itself (slow snow),
  no flashing, no sweeping gleams.

## Motion and feedback

- Motion that follows a finger is 1:1, with resistance at the edges and spring physics on release
  (one shared module). Page changes cross-fade and scale; nothing jumps.
- Ambient motion has its own unhurried timing and variety (each drifting card turns at its own
- Three ways of moving only: paper (turns, curls, falls, with a little weight), snow (drifts), light (comes up slowly).
  One thing moves at a time and the rest waits for it. No confetti cannons, rays or gleams; no trails after the finger;
  nothing bounces for its own sake; no animation makes anyone wait for a control they need.
- The card is one object: between screens and stops it opens, turns and travels, it is not swapped for another picture.
- Celebrations have ranks: finishing a card is the largest (light and golden snow), then uncovering the tree, then a gift.
- **Avoid cheap effects:** a gleam sweeping across the card with a "ding" was rejected as cheap. Prefer light, depth and material over shine.

## Guidance without words

People learn by seeing things move, not by reading. Hints are animations only:

- Things that can be played with invite it: unopened gifts hop like stickers and glow, a paper strip curls up a third and settles, the cover peeks open, a sealed card's wax breathes.
- After a longer quiet, a soft translucent fingertip shows the gesture once (swipe, tear, turn, tap).
- In the editor only the next step glows, and 「完成」 gleams once every step has been seen. No red dots: the card is finished from the start, so nothing may look like a task left undone.

The way to the about page is an object too: a sealed letter "from Yuell" that drifts by on the home page and comes down
once a card has been sent or every gift opened, when someone may wonder who made this. It never asks to be opened.

## Language

English (default), Chinese, Malay and Japanese. A first visit follows the phone's language when it
is one of these. Switching is a secondary feature: a globe at the top left, only where a newcomer
may not read the page (the home page and a card opened from a link), never in the way of making or
playing. The globe is a universal sign, and the list names each language in its own script, so it
can be found without reading anything else on the page.

## Sound

The background music is music box, so the sound effects belong to it: notes are music-box tines,
paper sounds are soft and rounded, and everything shares one warm, gentle room. Not everything is
music box: finishing a card has its own festive sound (sleigh bells, a warm chord, a bell).
Sound never needs a permission prompt (the first natural touch wakes it), and nothing is harsh,
sudden or loud.

## Project constraints

- Static site on GitHub Pages, with no backend. Preserve compatibility with card links that
  have already been shared, and keep each card's identity and data independent.

- Respect reduced-motion settings, browser autoplay rules and unavailable device capabilities;
  provide graceful alternatives where needed.

- Many links are opened in in-app browsers (WhatsApp, WeChat) or on older phones. A newer browser
  feature must be checked for or polyfilled (js/core/compat.js); a failure while opening a card
  looks to the recipient like "the link doesn't open".

- Shared links must open forever: lists stored by position in links are append-only, and the
  link and photo formats never change.

- Never lose someone's work: drafts are saved continuously, and a refresh in the editor returns to
  the same step. Every visit without a link starts on the home page; unfinished drafts wait in 「我的」.

- Most people use phones. Prefer short, targeted checks of what changed over long test runs.

- Understand relevant states and dependencies before changing a module. Check that layouts
  remain usable across viewport sizes, without unintended overflow or clipped controls.

## When unsure

Choose the approach that best supports the current task and creates a clear, enjoyable phone
experience while preserving creative freedom. No single layout or interaction rule fits every
screen; use context and make trade-offs deliberately.

If a proposal conflicts with an existing feature or behavior, identify the conflict and resolve
it deliberately rather than silently breaking either. Examples in these guidelines express
intent, not mandatory implementations.

现成内容（8 套）
- 打开就有一张完整的卡：四面的字、礼物、信和风格都配好，什么都不改也能送。
- 第一步先选「说什么」，再选「长什么样」。换内容不动自己写的；换风格不动任何内容。
- 文案像平时讲话，不喊口号，不硬凑潮流词。每一面有自己的小转折，撕到最后一行才揭晓。
- 撕完一面就算揭晓，其余三面是给愿意继续玩的人的彩蛋。
