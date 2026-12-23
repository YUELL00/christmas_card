// Line icons for the interface: 24×24, 1.6 stroke, round caps, currentColor.
// 

const P = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.9" r=".9" fill="currentColor" stroke="none"/>',
  insta: '<rect x="4" y="4" width="16" height="16" rx="4.6"/><circle cx="12" cy="12" r="3.7"/><circle cx="16.9" cy="7.1" r=".9" fill="currentColor" stroke="none"/>',
  code: '<path d="M8.5 7.5L4 12l4.5 4.5M15.5 7.5L20 12l-4.5 4.5M13.4 5.5l-2.8 13"/>',
  external: '<path d="M14 5h5v5M19 5l-8 8M17 13.5V19H5V7h5.5"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2h9.4L17.5 7M10 11v5M14 11v5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
  chevronUp: '<path d="M6 15l6-6 6 6"/>',
  more: '<circle cx="5.5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  soundOn: '<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/>',
  soundOff: '<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  music: '<path d="M9 17.5V6.2l9-1.7v11"/><circle cx="6.8" cy="17.6" r="2.3"/><circle cx="15.8" cy="15.6" r="2.3"/>',
  musicOff: '<path d="M9 17.5V6.2l9-1.7v11" opacity=".45"/><circle cx="6.8" cy="17.6" r="2.3" opacity=".45"/><circle cx="15.8" cy="15.6" r="2.3" opacity=".45"/><path d="M4 4l16 16"/>',
  rewrap: '<path d="M4.5 12a7.5 7.5 0 0113-5.1L19.5 9"/><path d="M19.5 4.5V9H15"/><path d="M19.5 12a7.5 7.5 0 01-13 5.1L4.5 15"/><path d="M4.5 19.5V15H9"/>',
  share: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5"/><path d="M5 12.5V19a1 1 0 001 1h12a1 1 0 001-1v-6.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 00-1.5-1.5H6A1.5 1.5 0 004.5 6v8A1.5 1.5 0 006 15.5h2.5"/>',
  download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
  dice: '<rect x="4.5" y="4.5" width="15" height="15" rx="3.5"/><circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>',
  shuffle: '<path d="M4 7h3.5c4 0 5 10 9 10H20"/><path d="M4 17h3.5c1.6 0 2.7-1.6 3.6-3.6M13 9.6C13.9 8 15 7 16.5 7H20"/><path d="M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"/>',
  sparkle: '<path d="M12 3.5c.8 4.6 2.6 6.4 7.5 7.5-4.9 1.1-6.7 2.9-7.5 7.5-.8-4.6-2.6-6.4-7.5-7.5 4.9-1.1 6.7-2.9 7.5-7.5z"/>',
  globe: '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.3 2.4 3.3 5 3.3 8s-1 5.6-3.3 8c-2.3-2.4-3.3-5-3.3-8s1-5.6 3.3-8z"/>',
  edit: '<path d="M5 19l1-4 9.5-9.5a2.1 2.1 0 013 3L9 18z"/><path d="M14 7l3 3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cards: '<rect x="7.5" y="5.5" width="11" height="14" rx="1.8"/><path d="M5.5 8v10.2A1.8 1.8 0 007.3 20h8.2"/>',
  share: '<path d="M12 15.5V4.5M7.8 8.5L12 4.3l4.2 4.2"/><path d="M5 12.5v5.2A1.8 1.8 0 006.8 19.5h10.4a1.8 1.8 0 001.8-1.8v-5.2"/>',
  wish: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M12.2 9.2l1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3z"/>',
  cover: '<rect x="5.5" y="3.5" width="13" height="17" rx="2"/><path d="M12 8v5M9.5 10.5h5"/><path d="M9 17h6"/>',
  text: '<path d="M5.5 7V5h13v2M12 5v14M9 19h6"/>',
  palette: '<path d="M12 4a8 8 0 100 16c1.6 0 2-1 1.6-2.1-.5-1.3.2-2.4 1.6-2.4H17a3 3 0 003-3C20 7.500 16.400 4 12 4z"/><circle cx="8" cy="11" r="1" fill="currentColor" stroke="none"/><circle cx="11" cy="7.800" r="1" fill="currentColor" stroke="none"/><circle cx="15.200" cy="8.800" r="1" fill="currentColor" stroke="none"/>',
  font: '<path d="M3.500 18.500L8.500 6l5 12.500M5.200 14.500h6.600"/><path d="M20.500 12v6.500M20.500 15.200a2.700 3.200 0 11-5.400 0 2.700 3.200 0 015.400 0z"/>',
  gift: '<path d="M4.500 9.500h15v4h-15zM6 13.500h12v6.500H6zM12 9.500V20"/><path d="M12 9.500C9 9.500 7.200 8 8 6.200S11.500 5.500 12 9.500zM12 9.500c3 0 4.800-1.500 4-3.300S12.500 5.500 12 9.500z"/>',
  paper: '<path d="M5 5h14v10l-4.500 4.500H5z"/><path d="M19 15h-4.500v4.500M8 9l3-3M8 14l8-8M10 16.500l7-7"/>',
  bow: '<path d="M12 11C9 6 4 5.500 4 9s4.500 4.500 8 2zM12 11c3-5 8-5.500 8-2s-4.500 4.500-8 2z"/><path d="M11 12.500L8 19.500M13 12.500l3 7"/>',
  sticker: '<path d="M12 4a8 8 0 108 8l-8-8z"/><path d="M12 4c0 5 2.500 8 8 8"/><path d="M8.500 14c.8 1.300 2 2 3.500 2"/>',
  sign: '<path d="M4 16c3-7 5.500-10 7-9s-1.500 7-3 8.500 4-4.500 5.500-4-1 4 .5 4 2.500-1.500 5-1.500"/><path d="M4 20h16"/>',
  person: '<circle cx="12" cy="8.500" r="3.500"/><path d="M5 19.500c.8-3.700 3.500-5.500 7-5.500s6.200 1.800 7 5.500"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>'
};

export function icon(name, { size = 22, label = '' } = {}) {
  const body = P[name] || '';
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="ui-ico" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${body}</svg>`;
}
export const ICONS = Object.keys(P);
