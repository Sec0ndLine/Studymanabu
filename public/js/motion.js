// Gemeinsame Bewegung: Dauern, Kurven und Helfer. Die Gegenstücke für CSS stehen in css/motion.css.
// Regel: Erst ist das Ergebnis da, dann läuft das Bild darüber. Wer abbricht, verliert nur das Bild.

/** Dauern in ms: Antippen, Menü, Karte, großer Weg, Abschluss. */
export const MS = { tap: 90, quick: 140, base: 220, slow: 340, grand: 620 };
/** out: kommt an, in: geht weg, move: von Ort zu Ort, settle: federt einmal nach. */
export const EASE = { out: 'cubic-bezier(.2,.8,.2,1)', in: 'cubic-bezier(.5,0,.9,.45)', move: 'cubic-bezier(.45,.05,.2,1)', settle: 'cubic-bezier(.3,1.45,.45,1)' };
/** Wenig Bewegung gewünscht? Jedes Mal neu gefragt, die Einstellung kann sich ändern. */
export const still = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Hält zusammen, was gerade läuft. run() bewegt ein Element, lend() hängt eines nur für die Bewegung ein.
 * stop() beendet alles sofort und räumt auf, hurry() bringt es schnell zu Ende.
 */
export function troupe() {
  const live = new Set();
  return {
    /** Verspricht true, wenn die Bewegung zu Ende lief, und false nach stop(). */
    run(el, frames, opts = {}) {
      if (still() || !el?.animate) return Promise.resolve(true);
      return new Promise((resolve) => {
        const a = el.animate(frames, { duration: MS.base, easing: EASE.out, ...opts });
        const one = { a, end(done) { if (!live.delete(one)) return; if (!done) a.cancel(); resolve(done); } };
        live.add(one); a.onfinish = () => one.end(true); a.oncancel = () => one.end(false);
      });
    },
    lend(el, parent) { const one = { end() { live.delete(one); el.remove(); } }; live.add(one); parent.append(el); return () => one.end(); },
    hurry(rate = 3) { for (const x of live) if (x.a) x.a.playbackRate = Math.max(x.a.playbackRate, rate); },
    stop() { for (const x of [...live]) x.end(false); },
    get busy() { return live.size; },
  };
}

// ---------- Fortschritt: bewegt sich nur, wenn sich ein Wert geändert hat ----------
const last = new Map();
/** Merkt sich den Wert und gibt den vorigen zurück, wenn er anders war. Beim ersten Mal undefined. */
export function changed(key, value) {
  const old = last.get(key); last.set(key, value);
  return old === undefined || old === value ? undefined : old;
}
/** Ein Balken wächst von dort, wo er zuletzt stand. fill hat seine neue Breite schon. */
export function growBar(fill, key, pct) {
  const old = changed(key, pct);
  if (old === undefined || !(pct > 0) || still()) return;
  fill?.animate?.([{ transform: `translateX(${(-(pct - old) / pct * 100).toFixed(2)}%)` }, { transform: 'none' }], { duration: MS.grand, easing: EASE.move });
}
/** Eine Zahl dreht sich weiter wie an einem Zählwerk: von unten herein, wenn sie größer wird. */
export function rollNumber(el, key, value) {
  const old = changed(key, value);
  if (old === undefined || !el?.animate || still()) return;
  const up = value > old ? 1 : -1;
  el.animate([{ translate: `0 ${up * .5}em`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: MS.base, easing: EASE.settle });
}
/** Lernstand-Ringe in den Zeilen einer Liste. Jede Zeile trägt ihre data-id. */
export function growRings(box, name) {
  for (const ring of box?.querySelectorAll?.('.ls-ring .fg') || []) {
    const id = ring.closest('[data-id]')?.dataset.id || '', to = parseFloat(ring.getAttribute('stroke-dashoffset')), old = changed(`ring:${name}:${id}`, to);
    if (old !== undefined && !still()) ring.animate([{ strokeDashoffset: old }, { strokeDashoffset: to }], { duration: MS.grand, easing: EASE.move });
  }
}

// ---------- Ansichten ----------
const DEPTH = { home: 0, library: 1, boards: 1, cards: 1, kana: 1, words: 1, inseln: 1, doc: 2, board: 2, review: 2 }, ROW = ['home', 'cards', 'boards', 'library', 'kana', 'words', 'inseln'];
const TAB = ['home', 'decks', 'table', 'stats', 'exams'];
/** Woher eine Ansicht kommt: 1 von rechts (tiefer hinein), -1 von links (zurück), nebenan nach der Reihenfolge der Leiste. */
export function direction(from, to) {
  if (!from) return 0;
  const a = DEPTH[from.kind] ?? 0, b = DEPTH[to.kind] ?? 0;
  if (a !== b) return b > a ? 1 : -1;
  if (from.kind !== to.kind) return a === 2 ? 0 : Math.sign(ROW.indexOf(to.kind) - ROW.indexOf(from.kind));
  return to.kind === 'cards' ? Math.sign(TAB.indexOf(to.tab) - TAB.indexOf(from.tab)) : 0;
}
let entering = [];
/** Blendet eine neue Ansicht ein. Canvas und Dokumente messen sich beim Öffnen aus, sie blenden deshalb nur ein. */
export function enterView(view, from, to) {
  for (const a of entering) a.cancel();
  entering = [];
  if (!from || still() || !view?.animate) return;
  const x = direction(from, to) * 14, tabs = from.kind === 'cards' && to.kind === 'cards', part = (tabs && view.querySelector('.fch-body')) || view;
  entering.push(part.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MS.base, easing: 'ease-out' }));
  const inner = tabs ? part : view.firstElementChild;
  if (inner && x && to.kind !== 'board' && to.kind !== 'doc') entering.push(inner.animate([{ translate: `${x}px 0` }, { translate: '0 0' }], { duration: MS.base, easing: EASE.out }));
}

/** Nimmt ein Element mit kurzem Ausblenden weg. Es zählt sofort nicht mehr: keine Klicks, keine Tasten, kein Vorlesen. */
export function fadeAway(el, frames = [{ opacity: 1 }, { opacity: 0 }], ms = MS.tap) {
  if (still() || !el.animate || !el.isConnected) { el.remove(); return; }
  el.inert = true; el.style.pointerEvents = 'none'; el.setAttribute('aria-hidden', 'true');
  el.animate(frames, { duration: ms, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => el.remove(), ms); // ein verstecktes Fenster hält Bewegungen an, die Uhr läuft weiter
}

/** Zeilen, die beim Aufklappen neu dazukommen, gleiten unter ihrem Ordner hervor. before: die Kennungen vorher. */
export function unfold(box, before) {
  if (!before.size || still()) return;
  const rows = [...box.children].filter((r) => r.dataset?.id && !before.has(r.dataset.id));
  if (![...box.children].some((r) => before.has(r.dataset?.id))) return; // eine ganz andere Liste
  rows.slice(0, 24).forEach((r, i) => r.animate?.([{ opacity: 0, translate: '0 -7px' }, { opacity: 1, translate: '0 0' }], { duration: MS.quick, delay: Math.min(i * 14, 110), easing: EASE.out, fill: 'backwards' }));
}
