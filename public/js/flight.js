// Cards that come out of a Mini and go back into it. The real cards move, together with the camera. Numbers only.

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const EACH = 640, SPREAD = 620;

/**
 * cards: [{ id, rect, first }] in units of the board; `first` ones (areas) open before the others. mouth: [x, y] on the board.
 * out: true when they come out. Returns { ms, share(id, now), rect(id, r, now), over(now) }.
 */
export function flight(cards, mouth, out, start) {
  const far = (c) => Math.hypot(c.rect.x + c.rect.w / 2 - mouth[0], c.rect.y + c.rect.h / 2 - mouth[1]);
  const areas = cards.filter((c) => c.first), rest = cards.filter((c) => !c.first).sort((a, b) => far(a) - far(b));
  const gap = rest.length > 1 ? Math.min(70, SPREAD / (rest.length - 1)) : 0, lead = areas.length && rest.length ? 220 : 0, when = new Map();
  for (const c of areas) when.set(c.id, 0);
  rest.forEach((c, i) => when.set(c.id, lead + i * gap));
  const ms = Math.max(0, ...when.values()) + EACH;
  /** 0 inside the Mini, 1 on its place. Going back is the same way in reverse. */
  const share = (id, now) => {
    if (!when.has(id)) return 1;
    const t = clamp((now - start) / ms) * ms;
    return ease(clamp(((out ? t : ms - t) - when.get(id)) / EACH));
  };
  return {
    ms, share, over: (now) => now - start >= ms, has: (id) => when.has(id),
    rect(id, r, now) {
      if (!when.has(id)) return r;
      const e = share(id, now);
      if (e >= 1) return r;
      const s = Math.max(.02, e), cx = mouth[0] + (r.x + r.w / 2 - mouth[0]) * e, cy = mouth[1] + (r.y + r.h / 2 - mouth[1]) * e - Math.sin(e * Math.PI) * Math.min(90, far({ rect: r }) * .18);
      return { x: cx - r.w * s / 2, y: cy - r.h * s / 2, w: r.w * s, h: r.h * s };
    },
  };
}
