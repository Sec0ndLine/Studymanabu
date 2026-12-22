// Bewegung beim Üben: umdrehen, ablegen, nachrücken, und der Abschluss der Runde.
// Nur Bilder. Karte, Bewertung und Knöpfe sind schon fertig, bevor hier etwas anfängt; jede Eingabe darf alles abbrechen.

import { h } from './ui.js';
import { EASE, MS, still, troupe } from './motion.js';

const MIN = 60000, DAY = 86400000;
/** So bald kommt eine Karte noch in derselben Sitzung wieder (siehe nextCard in review.js). */
const SOON = 20 * MIN;
/**
 * Wohin eine bewertete Karte geht. Die Bewegung sagt, wann sie wiederkommt:
 * gleich wieder heißt zurück unter den Stapel, sonst liegt sie umso weiter weg, je später ihr Termin ist.
 * wait: ms bis zum Termin. Ergibt { under, x, y, turn, ms }, x als Anteil der Kartenbreite.
 */
export function wayOf(wait, grade) {
  if (wait <= SOON) return { under: true, x: grade === 1 ? .2 : .34, y: grade === 1 ? 10 : 22, turn: grade === 1 ? 2 : 4, ms: MS.slow };
  const far = Math.min(1, Math.log1p(wait / DAY) / Math.log1p(180));
  return { under: false, x: .42 + .95 * far, y: grade === 4 ? -70 : 34 - 60 * far, turn: (grade === 4 ? 9 : 3) + 7 * far, ms: Math.round(300 - 70 * far) };
}
/** Verteilt die Karten einer Runde auf vier Stapel. Höchstens `most` Lagen je Stapel, dann steht eine Lage für mehrere. */
export function roundPiles(grades, most = 14) {
  const count = [1, 2, 3, 4].map((g) => grades.filter((x) => x === g).length), each = Math.max(1, Math.max(...count) / most);
  return count.map((n, i) => ({ grade: i + 1, n, layers: n ? Math.max(1, Math.round(n / each)) : 0 }));
}

export function cardMotion(view) {
  const now = troupe(), gone = troupe();
  const stop = () => { now.stop(); gone.stop(); };
  /** Wo die Karte liegt, bevor die Übung neu gezeichnet wird. */
  const lift = (card) => { if (still() || !card?.isConnected) return null; const r = card.getBoundingClientRect(); return r.width ? { card, x: r.left, y: r.top, w: r.width, h: r.height } : null; };

  /** Umdrehen. Die Karte zeigt schon beide Seiten; das Bild `front` ihrer Vorderseite dreht sich zuerst weg. */
  function flip(card, before, actions) {
    now.stop(); gone.hurry();
    if (still()) return;
    const at = (y, deg, z, s = 1) => ({ transform: `perspective(1500px) translateY(${y}px) rotateY(${deg}deg) scale(${s})`, opacity: z });
    before.style.cssText = `left:${card.offsetLeft}px;top:${card.offsetTop}px;width:${card.offsetWidth}px;height:${before.h}px`;
    before.classList.add('fcTurn'); before.inert = true;
    const drop = now.lend(before, card.parentNode), dark = h('i', { class: 'fcLight' }), glow = h('i', { class: 'fcLight' }), clear = now.lend(glow, card);
    before.append(dark);
    // Anheben und wegdrehen: erst träge, dann schnell. Danach fällt sie auf die andere Seite und setzt sich.
    now.run(before, [at(0, 0, 1), at(-9, 90, 1, 1.015)], { duration: 115, easing: EASE.in, fill: 'forwards' }).then(drop);
    now.run(dark, [{ opacity: 0 }, { opacity: .16 }], { duration: 115, easing: 'ease-in', fill: 'forwards' });
    now.run(card, [{ ...at(-9, -90, 0, 1.015), offset: 0 }, { ...at(-9, -90, 0, 1.015), offset: .28 }, { ...at(-9, -90, 1, 1.015), offset: .281, easing: 'cubic-bezier(.15,.7,.3,1)' }, { ...at(0, 5, 1), offset: .72, easing: 'ease-in-out' }, at(0, 0, 1)], { duration: 400, easing: 'linear' });
    now.run(glow, [{ opacity: .16 }, { opacity: .16, offset: .28 }, { opacity: 0, offset: .7 }, { opacity: 0 }], { duration: 400, easing: 'linear' }).then(clear);
    [...actions.children].forEach((b, i) => now.run(b, [{ opacity: 0, translate: '0 9px' }, { opacity: 1, translate: '0 0' }], { duration: MS.quick, delay: 60 + i * 28, fill: 'backwards' }));
  }

  /** Die nächste Karte rückt aus dem Stapel nach oben. */
  function rise(card) { now.run(card, [{ transform: 'translateY(9px) scale(.965)' }, { transform: 'none' }], { duration: MS.base }); }

  /** Legt die bewertete Karte ab. from: aus lift(), next: die neue Karte oder null. Eine ältere verschwindet sofort. */
  function leave(from, grade, wait, next) {
    gone.stop();
    if (!from || still()) return;
    const v = view.getBoundingClientRect(), way = wayOf(wait, grade), { card } = from;
    const layer = h('div', { class: 'fcFly', 'aria-hidden': 'true', style: { left: v.left + 'px', top: v.top + 'px', width: view.clientWidth + 'px', height: view.clientHeight + 'px' } }, card);
    // Beim Zurücklegen kann dieselbe Karte gleich wieder oben liegen: Ihre Antwort ist auf dem Bild deshalb nie zu sehen.
    card.inert = true; card.removeAttribute('style'); card.className = `fc r${grade}`;
    card.style.cssText = `left:${from.x - v.left}px;top:${from.y - v.top}px;width:${from.w}px;height:${from.h}px`;
    const drop = gone.lend(layer, view), x = Math.min(way.x * from.w, way.under ? 1e9 : v.right - from.x + 40);
    const far = `translate(${x.toFixed(0)}px, ${way.y.toFixed(0)}px) rotate(${way.turn.toFixed(1)}deg)`;
    if (!way.under) {
      gone.run(card, [{ transform: 'none', opacity: 1 }, { transform: far + ' scale(.94)', opacity: 1, offset: .7, easing: 'ease-out' }, { transform: far + ' scale(.92)', opacity: 0 }], { duration: way.ms, easing: 'cubic-bezier(.3,.4,.5,1)', fill: 'forwards' }).then(drop);
      return;
    }
    gone.run(card, [{ transform: 'none' }, { transform: far }], { duration: way.ms * .42, easing: 'cubic-bezier(.3,.5,.4,1)', fill: 'forwards' }).then((done) => {
      if (!done) return;
      const r = next?.isConnected && next.getBoundingClientRect(); // unten so hoch wie die neue Karte, sonst schaut sie hervor
      if (r) card.style.height = r.height + 'px';
      layer.classList.add('under');
      gone.run(card, [{ transform: far }, { transform: 'translateY(8px) scale(.95)' }], { duration: way.ms * .58, easing: EASE.move, fill: 'forwards' }).then(drop);
    });
  }

  /** Abschluss: Die Karten der Runde sammeln sich nach Bewertung auf vier Stapeln. names: die vier Bewertungen. */
  function finish(grades, names, moving) {
    const piles = roundPiles(grades), all = [];
    const el = h('ul', { class: 'roundEnd' }, piles.map((p) => h('li', { class: `r${p.grade}${p.n ? '' : ' none'}` },
      h('span', { class: 'slot', 'aria-hidden': 'true' }, Array.from({ length: p.layers }, (_, i) => {
        const y = -i * 4, turn = (i * 37 + p.grade * 11) % 7 - 3, card = h('i', { style: { transform: `translateY(${y}px) rotate(${turn * .6}deg)` } });
        all.push({ card, i, p, y, turn }); return card;
      })), h('b', {}, String(p.n)), h('span', {}, names[p.grade]))));
    if (moving && !still()) {
      all.sort((a, b) => a.i - b.i || a.p.grade - b.p.grade); // reihum ausgeteilt
      const gap = Math.min(45, 620 / all.length);
      requestAnimationFrame(() => all.forEach(({ card, y, turn, p }, n) => now.run(card, [
        { transform: `translate(${(2.5 - p.grade) * 90}px, -120px) rotate(${turn * 5}deg) scale(1.25)`, opacity: 0 },
        { transform: `translate(${(2.5 - p.grade) * 40}px, ${y - 46}px) rotate(${turn * 2}deg) scale(1.12)`, opacity: 1, offset: .5, easing: 'ease-in' },
        { transform: `translateY(${y}px) rotate(${turn * .6}deg)`, opacity: 1 }], { duration: MS.slow, delay: 80 + n * gap, easing: 'ease-out', fill: 'backwards' })));
    }
    return el;
  }
  return { lift, flip, rise, leave, finish, stop, get busy() { return now.busy + gone.busy; } };
}
