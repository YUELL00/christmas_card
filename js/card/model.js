// The folded card's own settings: cover, the letter inside, and whether the recipient may
// peek before exchanging. Stored in the share link next to the tree and the gifts.

import { COVERS } from './covers.js';
import { skinById } from '../skins/skins.js';
import { defaultCard } from '../data/defaults.js';

export const MSG_MAX = 120;

// Link keys: cv cover, sk the look of the tree page and the letter (skins/skins.js; none: the first design), m letter , pk 1 = may peek,
// x 1 = an exchange card (every card is).
export function encodeCard(card, state) {
  if (card.cover !== 'pine') state.cv = card.cover;
  if (card.skin) state.sk = card.skin;
  state.m = card.msg.replace(/\r\n?/g, '\n').slice(0, MSG_MAX);
  if (card.peek) state.pk = 1;
  state.x = 1;
  return state;
}

export function decodeCard(state) {
  return {
    cover: COVERS.some(c => c.id === state.cv) ? state.cv : 'pine',
    skin: skinById(state.sk) ? state.sk : '',
    msg: typeof state.m === 'string' ? state.m.slice(0, MSG_MAX) : defaultCard().msg,
    peek: state.pk === 1
  };
}
