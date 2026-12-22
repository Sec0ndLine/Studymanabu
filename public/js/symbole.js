// Einheitlich gezeichnete Symbole der Oberfläche (1,7 px Linie). symbol(name, größe) gibt SVG als Text zurück.
const P = {
  home: 'M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z',
  cards: 'M8 4h10a2 2 0 0 1 2 2v10M4 8h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z',
  library: 'M4 4h4v16H4zM8 4h4v16H8zM14.2 5l3.8-.9L21.4 19l-3.8.9z',
  kana: 'M5 7h13M11 3Q7 19 13 21M16 9C14 18 2 24 4 16C6 8 25 8 19 18L16 20',
  words: 'M12 6.5Q7 3.5 3 5.5V19Q7 17 12 20Q17 17 21 19V5.5Q17 3.5 12 6.5V20',
  album: 'M3 19 9.5 6l4.5 7.5L16.5 10 21 19zM7.2 10.7l2.3 1.8 2-2',
  spark: 'M11 4q0 7 7 7-7 0-7 8 0-8-7-8 7 0 7-7ZM19 3v4m-2-2h4M19 16v4m-2-2h4',
  search: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13ZM15.5 15.5 20 20',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6 6 18',
  filter: 'M4 7h16M7 12h10M10 17h4',
  folder: 'M3.5 7a2 2 0 0 1 2-2h3.7l2 2.2h7.3a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z',
  folderplus: 'M3.5 7a2 2 0 0 1 2-2h3.7l2 2.2h7.3a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2zM12 10.5v5M9.5 13h5',
  doc: 'M6 3.5h8l4.5 4.5v12.5H6zM14 3.5V8h4.5M9 12.5h6.5M9 16h4.5',
  board: 'M3.5 4.5h17v15h-17zM7 8h4v3.5H7zM11 9.7h2.5q2 0 2 2v1.8M14 13.5h3.5V16.5H14z',
  journal: 'M6 3.5h12v17H6zM9 3.5v17M12 8h3.5M12 11.5h3.5',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4ZM9 14.8a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4Z',
  chev: 'm9.5 6 6 6-6 6',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  play: 'M8 5.5v13l10.5-6.5z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  side: 'M3.5 5h17v14h-17zM9 5v14',
  list: 'M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01',
  trash: 'M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  move: 'M4 12h13M12.5 7l5 5-5 5',
  palette: 'M12 4a8 8 0 1 0 0 16c2 0 1-2.5 2.5-3.5S20 16 20 12c0-4.5-3.5-8-8-8ZM8 12h.01M10 8h.01M15 8.5h.01',
  lock: 'M6 11h12v8.5H6zM8.5 11V8a3.500 3.500 0 0 1 7 0v3',
  flame: 'M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.5 1 2 1.8 2C11 8.5 10.5 6 12 3Z',
};
export function symbol(name, size = 18, width = 1.7) {
  return `<svg class="i" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${name === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${name === 'dots' ? 2.6 : width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || P.doc}"/></svg>`;
}
let ids = 0;
/** Ordnersymbol, das sich von unten mit dem Lernstand füllt (share 0 bis 1). */
export function folderSymbol(share = 0, size = 18) {
  const id = 'ordner' + (++ids), y = 19 - 13.5 * Math.max(0, Math.min(1, share));
  return `<svg class="i" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><clipPath id="${id}"><path d="M0 ${y}h24V24H0z"/></clipPath><path d="${P.folder}" fill="currentColor" opacity=".16"/><path d="${P.folder}" fill="currentColor" opacity=".8" clip-path="url(#${id})"/><path d="${P.folder}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
}
