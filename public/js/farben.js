// The colours of the app from one main colour and its partner. Numbers only, no page, so it can be tested.
// Every surface, line and text gets the hue of the main colour. The partner colour marks what should stand out beside it.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const isHex = (s) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
const lin = (v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), gam = (v) => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
const rgb = (hex) => [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
/** '#rrggbb' to OKLCH: lightness 0 to 1, chroma, hue in degrees. */
export function toLch(hex) {
  const [r, g, b] = rgb(hex), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const L = .2104542553 * l + .793617785 * m - .0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, c = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return { l: L, c: Math.hypot(a, c), h: (Math.atan2(c, a) * 180 / Math.PI + 360) % 360 };
}
function raw({ l, c, h }) {
  const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180), L = (l + .3963377774 * a + .2158037573 * b) ** 3, M = (l - .1055613458 * a - .0638541728 * b) ** 3, S = (l - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + .2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - .3413193965 * S, -.0041960863 * L - .7034186147 * M + 1.707614701 * S];
}
/** OKLCH to '#rrggbb'. A colour no screen can show loses chroma until it fits. */
export function toHex(o) {
  const q = { l: clamp(o.l, 0, 1), c: Math.max(0, o.c), h: ((o.h % 360) + 360) % 360 }, fits = (v) => v.every((x) => x > -.0005 && x < 1.0005);
  let v = raw(q);
  if (!fits(v)) { let a = 0, b = q.c; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (fits(raw({ ...q, c: m }))) a = m; else b = m; } v = raw({ ...q, c: a }); }
  return '#' + v.map((x) => Math.round(clamp(gam(clamp(x, 0, 1)), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
}
const light = (hex) => { const [r, g, b] = rgb(hex); return .2126 * r + .7152 * g + .0722 * b; };
/** Contrast as WCAG counts it, 1 to 21. */
export function contrast(a, b) { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
/** The same colour, as much darker or lighter as it takes to be read on `ground`. */
export function readable(hex, ground, least = 4.5) {
  const o = toLch(hex), step = light(ground) > .18 ? -.01 : .01;
  let out = hex;
  for (let i = 0; i < 100 && contrast(out, ground) < least; i++) { o.l = clamp(o.l + step, 0, 1); out = toHex(o); }
  return out;
}

/** Partners on the colour wheel, in degrees from the main colour. */
export const HARMONY = { auto: 180, links: 150, rechts: 210, drei: 120, vier: 240 };
/** The partner of a main colour. choice: a key of HARMONY or a colour of your own. */
export function partner(main, choice = 'auto') {
  if (isHex(choice)) return choice.toLowerCase();
  const o = toLch(main), turn = HARMONY[choice] ?? 180;
  // Greys have no hue to turn. They get a warm gold, so that something stands out.
  if (o.c < .03) return toHex({ l: .55, c: .11, h: 75 + turn - 180 });
  return toHex({ l: clamp(o.l, .42, .62), c: clamp(o.c, .09, .16), h: o.h + turn });
}
export const STRENGTH = { zart: .5, mittel: 1, kraeftig: 1.9 };

/**
 * All colour variables of the page. main, comp: '#rrggbb', comp null: no partner. dark: for the dark scheme.
 * strength: how much of the main colour lies in the surfaces, a key of STRENGTH.
 */
export function palette({ main, comp = null, dark = false, strength = 'mittel' }) {
  const { c, h } = toLch(main), k = clamp(c / .11, .12, 1.25) * (STRENGTH[strength] ?? 1), tone = (l, chroma, hue = h) => toHex({ l, c: chroma * k, h: hue });
  const v = {};
  if (!dark) Object.assign(v, {
    '--bg': tone(.982, .009), '--panel': tone(.996, .002), '--card': tone(.996, .002), '--side': tone(.948, .02), '--board': tone(.964, .017), '--paper': tone(.921, .035),
    '--ink': tone(.255, .03), '--ink-2': tone(.4, .03), '--ink-3': tone(.49, .03), '--paper-ink': tone(.27, .035), '--line': tone(.868, .026), '--line-2': tone(.72, .036), '--field-line': tone(.63, .03),
    '--accent-2': tone(.922, .045), '--hero-end': tone(.955, .03), '--pad': tone(.991, .006), '--pad-guide': tone(.88, .015), '--paper-btn': tone(.988, .008), '--paper-btn-2': tone(.997, .002),
  });
  else Object.assign(v, {
    '--bg': tone(.196, .014), '--panel': tone(.252, .024), '--card': tone(.281, .027), '--side': tone(.222, .02), '--board': tone(.206, .017), '--paper': tone(.287, .036),
    '--ink': tone(.965, .018), '--ink-2': tone(.862, .028), '--ink-3': tone(.76, .032), '--paper-ink': tone(.965, .018), '--line': tone(.366, .037), '--line-2': tone(.6, .04), '--field-line': tone(.585, .034),
    '--accent-2': tone(.33, .07), '--hero-end': tone(.29, .04), '--pad-guide': tone(.37, .025),
  });
  // Text is checked on the surface that is worst for it.
  const worst = dark ? v['--card'] : v['--side'];
  for (const n of ['--ink', '--ink-2', '--ink-3']) v[n] = readable(v[n], worst, n === '--ink' ? 9 : 4.6);
  v['--paper-ink'] = readable(v['--paper-ink'], v['--paper'], 7); v['--field-line'] = readable(v['--field-line'], v['--panel'], 3);
  const strong = (hex) => { const o = toLch(hex); return readable(dark ? toHex({ l: Math.max(o.l, .78), c: Math.min(o.c, .12), h: o.h }) : hex, worst, 4.6); };
  const inkOn = (hex) => (contrast(hex, '#ffffff') >= 4.5 ? '#ffffff' : '#16110f');
  const shift = (hex) => { const o = toLch(hex); return toHex({ ...o, l: o.l + (dark ? .05 : -.07) }); };
  const acc = strong(main);
  Object.assign(v, { '--accent': acc, '--action': acc, '--action-hover': shift(acc), '--action-ink': inkOn(acc), '--accent-ink': inkOn(acc), '--sel': acc, '--hero': v['--accent-2'], '--cloze': v['--accent-2'], '--hero-line': v['--line-2'] });
  const wash = (l, a) => `oklch(${l} ${(.05 * k).toFixed(3)} ${h.toFixed(0)} / ${a})`;
  Object.assign(v, dark ? { '--hover': wash(.85, .08), '--fill': wash(.92, .075), '--fill-2': wash(.92, .14), '--hair': wash(.92, .13), '--grid': wash(.85, .24), '--scrim': wash(.12, .64), '--paper-btn': wash(.95, .13), '--paper-btn-2': wash(.95, .2) }
    : { '--hover': wash(.45, .07), '--fill': wash(.38, .07), '--fill-2': wash(.38, .125), '--hair': wash(.38, .13), '--grid': wash(.5, .36), '--scrim': wash(.25, .38) });
  return Object.assign(v, comp ? partnerVars(comp, worst, dark) : {});
}
/** Only the partner colour, for surfaces that stay as they are. */
export function partnerVars(comp, ground, dark) {
  const o = toLch(comp), line = readable(dark ? toHex({ l: Math.max(o.l, .76), c: Math.min(o.c, .13), h: o.h }) : comp, ground, 4.6);
  return { '--comp': line, '--comp-2': toHex({ l: dark ? .33 : .925, c: Math.min(o.c, dark ? .07 : .05), h: o.h }), '--comp-ink': contrast(line, '#ffffff') >= 4.5 ? '#ffffff' : '#16110f', '--hero-line': line, '--sel': line };
}
