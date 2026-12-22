// What a Mini does because of what it is: how it appears on a board and how it makes cards disappear. No DOM.

import { figure } from '../werkstatt/life.js';
import { bodies, classOf } from '../werkstatt/genes.js';
import { isSoft } from './miniMoves.js';

export const ENTRIES = ['fire', 'water', 'frost', 'leaves', 'steel', 'stars', 'pages', 'petals', 'pop'];
const BODY = { flame: 'fire', candle: 'fire', blade: 'steel', axe: 'steel', hammer: 'steel', mace: 'steel', whale: 'water', drop: 'water', jelly: 'water', star: 'stars', moon: 'stars', book: 'pages', acorn: 'leaves', cactus: 'leaves', trunk: 'leaves' };
const WORLD = { glut: 'fire', meer: 'water', winter: 'frost', wald: 'leaves', garten: 'leaves', schmiede: 'steel', himmel: 'stars', nacht: 'stars', studierstube: 'pages', schrein: 'petals' };
/** The body counts first: a flame from the snow still comes out of a fire. */
export const entryOf = (k) => BODY[figure(k).body] || WORLD[k.genes?.world] || 'pop';
/** 'cut', 'suck' (vortex), 'snap' (one bite) or 'magic' (gone in a sparkle). */
export function awayOf(k) {
  if (isSoft(k)) return 'suck';
  const is = k.genes ? classOf(k.genes) : '';
  return is === 'waffe' || is === 'ritter' ? 'cut' : is === 'fabel' || is === 'wunder' || is === 'ding' ? 'magic' : is ? 'snap' : 'cut';
}
/** How it takes in a card it should remember: 'suck' or a key of WAYS in miniKeep.js. Older Minis without genes go by their body. */
export function keepOf(k) {
  if (isSoft(k)) return 'suck';
  const { body } = figure(k), is = k.genes ? classOf(k.genes) : bodies.includes(body) ? classOf({ body }) : 'fabel';
  return { waffe: 'fold', ritter: 'fold', tier: 'nibble', monster: 'crumple', ding: 'read', fabel: 'orbit', wunder: 'juggle' }[is];
}
