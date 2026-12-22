// The way home for a Mini on a board: while you carry one, a door opens at the toolbar. Let go there and it leaves.
import { h } from './ui.js';
import { t } from './i18n.js';

const DOOR = '<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9M10.5 19v-5h3v5"/></svg>';

/** at(x, y): call while carrying, in client coordinates; true when letting go there sends it home. */
export function homeDoor(root) {
  let el = null, over = false;
  return {
    at(x, y) {
      if (!el) { el = h('div', { class: 'homeDoor', 'aria-hidden': 'true', html: DOOR }, h('span', {}, t('Nach Hause'))); root.append(el); }
      const inside = (n) => { const r = n?.getBoundingClientRect(); return !!r && r.width > 0 && x > r.left - 14 && x < r.right + 14 && y > r.top - 14 && y < r.bottom + 14; };
      over = inside(el) || inside(root.querySelector('.toolbar'));
      el.classList.toggle('on', over);
      return over;
    },
    /** Closes the door. True when it was let go there. */
    close() { const was = over; el?.remove(); el = null; over = false; return was; },
  };
}
