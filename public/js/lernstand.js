// Lernstand in der Seitenleiste: Ringe, fällige Karten, Filter, Übersicht und Hinweis beim Darüberfahren.
// Nur Anzeige. Ändert keine Daten und keine Funktion von Ordnern, Dokumenten oder Canvas.

import * as S from './store.js';
import * as KB from './kb.js';
import { h } from './ui.js';
import { t, tn } from './i18n.js';
import { symbol } from './symbole.js';

const DAY = 86400000;
let cache = null;          // { at, docs: Map<docId, stat> }
let filter = (() => { try { return sessionStorage.getItem('sc:standFilter') || 'alle'; } catch { return 'alle'; } })();

const empty = () => ({ total: 0, firm: 0, due: 0, fresh: 0, days: [0, 0, 0, 0, 0, 0, 0] });

/** Zahlen je Dokument oder Stapel (oberste Ebene). */
export function stats(now = Date.now()) {
  if (cache && now - cache.at < 2000) return cache.docs;
  const docs = new Map(), cardDoc = new Map();
  // Wie die Startseite: gefestigt = zweimal hintereinander „Gut“ oder „Leicht“
  const streak = new Map();
  for (const [id, , g] of S.reviews) streak.set(id, g >= 3 ? Math.min(2, (streak.get(id) || 0) + 1) : 0);
  for (const c of S.cards.values()) {
    if (c.suspended) continue;
    const doc = S.docOf(c.node); if (!doc) continue;
    let s = docs.get(doc.id); if (!s) docs.set(doc.id, s = empty());
    s.total++;
    if (streak.get(c.id) === 2) s.firm++;
    if (c.state === 'new') s.fresh++;
    else if (c.due <= now) s.due++;
    cardDoc.set(c.id, doc.id);
  }
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const t0 = start.getTime() - 6 * DAY;
  for (let i = S.reviews.length - 1; i >= 0; i--) {
    const [card, ts] = S.reviews[i];
    if (ts < t0) break;
    const s = docs.get(cardDoc.get(card)); if (!s) continue;
    s.days[Math.min(6, Math.floor((ts - t0) / DAY))]++;
  }
  cache = { at: now, docs };
  return docs;
}
export const invalidate = () => { cache = null; };

export function docStat(id) { return stats().get(id) || empty(); }
export function folderStat(fid) {
  const out = empty();
  for (const d of KB.folderContents(fid).docs) {
    const s = docStat(d.id);
    out.total += s.total; out.firm += s.firm; out.due += s.due; out.fresh += s.fresh;
    s.days.forEach((v, i) => { out.days[i] += v; });
  }
  return out;
}
export function totalStat() {
  const out = empty();
  for (const s of stats().values()) { out.total += s.total; out.firm += s.firm; out.due += s.due; out.fresh += s.fresh; s.days.forEach((v, i) => { out.days[i] += v; }); }
  return out;
}
export const pct = (s) => (s.total ? s.firm / s.total : 0);

export function ring(p, size = 18, color) {
  const r = 7.5, c = 2 * Math.PI * r;
  return `<svg class="ls-ring" viewBox="0 0 20 20" width="${size}" height="${size}"${color ? ` style="--rc:${color}"` : ''} aria-hidden="true"><circle class="bg" cx="10" cy="10" r="${r}"/><circle class="fg" cx="10" cy="10" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - p)).toFixed(2)}"${p ? '' : ' visibility="hidden"'}/></svg>`;
}

/** Rechts in der Zeile: fällige Karten rot, sonst neue Karten. */
export function badge(s) {
  if (s.due) return h('span', { class: 'ls-due', title: t('{n} fällig', { n: s.due }) }, String(s.due));
  if (s.fresh) return h('span', { class: 'ls-new', title: t('{n} neu', { n: s.fresh }) }, '+' + s.fresh);
  return null;
}
/** Passt der Eintrag zum Filter? Nur die Anzeige ändert sich, an den Daten nichts. */
export function fits(s, f = filter) {
  if (f === 'faellig') return s.due > 0;
  if (f === 'schwach') return s.total > 0 && pct(s) <= 0.5;
  return true;
}
/** Ein Ordner bleibt sichtbar, sobald ein Dokument darin passt, auch tief verschachtelt. */
export const folderFits = (fid) => filter === 'alle' || KB.folderContents(fid).docs.some((d) => fits(docStat(d.id)));
export const FILTERS = { alle: 'Alles', faellig: 'Nur Fälliges', schwach: 'Nur Schwaches' };
export const getFilter = () => filter;
export function setFilter(k) { filter = FILTERS[k] ? k : 'alle'; try { sessionStorage.setItem('sc:standFilter', filter); } catch { /* egal */ } }

// ---------- Übersicht unten und Marke des aktiven Filters ----------
export function drawSummary(el, onOpen) {
  if (!el) return;
  const s = totalStat();
  if (!s.total) { el.replaceChildren(); return; }
  const b = h('button', { class: 'ls-sum', onclick: onOpen, html: ring(pct(s), 20) }, h('span', {}, t('{p} % gefestigt', { p: Math.round(pct(s) * 100) })));
  attachTip(b, totalStat, () => t('Dein Lernstand'), t('Gefestigt heißt: zweimal hintereinander „Gut“ oder „Leicht“.'));
  el.replaceChildren(b);
}
export function drawFilter(el, redraw) {
  if (!el) return;
  el.hidden = filter === 'alle';
  if (el.hidden) { el.replaceChildren(); return; }
  el.replaceChildren(h('button', { title: t('Wieder alles zeigen'), onclick: () => { setFilter('alle'); redraw(); } }, t(FILTERS[filter]), h('span', { html: symbol('close', 12, 2.2) })));
}

// ---------- Hinweis beim Darüberfahren und bei Tastaturfokus ----------
let tip = null;
export function attachTip(row, getStat, title, note) {
  const show = () => {
    const s = getStat(); if (!s.total) return;
    if (!tip) { tip = h('div', { class: 'ls-tip', role: 'tooltip' }); document.body.append(tip); }
    const max = Math.max(1, ...s.days);
    const line = (name, v) => [h('dt', {}, name), h('dd', {}, v)];
    tip.replaceChildren(h('b', {}, title()),
      h('dl', {}, line(t('gefestigt'), t('{p} %', { p: Math.round(pct(s) * 100) })), line(t('fällig'), s.due), line(t('neu'), s.fresh), line(t('Karten'), s.total)),
      h('div', { class: 'ls-heat' }, s.days.map((v) => h('i', { style: { '--a': v ? 0.25 + 0.75 * v / max : 0 }, title: v ? tn('{n} Wiederholung', '{n} Wiederholungen', v) : t('Keine Wiederholungen') }))),
      h('small', {}, t('Die letzten 7 Tage')), note ? h('p', {}, note) : '');
    const b = row.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, b.right + 10)) + 'px';
    tip.style.top = Math.max(8, Math.min(innerHeight - tip.offsetHeight - 8, b.top)) + 'px';
    tip.classList.add('show');
  };
  row.addEventListener('mouseenter', show);
  row.addEventListener('mouseleave', hideTip);
  row.addEventListener('focus', () => { if (row.matches(':focus-visible')) show(); });
  row.addEventListener('blur', hideTip);
}
export const hideTip = () => tip?.classList.remove('show');

// ---------- Stapel mit Lernstand (Karteikarten liegen meist hier, nicht in Dokumenten) ----------
/** rowMenu(deckId, x, y) öffnet das Menü des Stapels. */
export function drawDecks(el, open, deckColor, rowMenu) {
  if (!el) return;
  const all = KB.decks(), list = all.map((d) => [d, docStat(d.id)]).filter(([, s]) => fits(s));
  el.replaceChildren(...list.map(([d, s]) => {
    const row = h('div', { class: 'tree-item ls-deck' + (d.priority === 'paused' ? ' paused' : ''), role: 'treeitem', tabindex: '-1', dataset: { id: d.id }, style: { '--d': 0 }, title: s.total ? null : t('Noch keine Karten'), onclick: () => open(d.id),
      oncontextmenu: (e) => { e.preventDefault(); e.stopPropagation(); hideTip(); rowMenu(d.id, e.clientX, e.clientY); } },
    h('span', { class: 'ic ls-ic', html: ring(pct(s), 16, deckColor(d)) }), h('span', { class: 't' }, KB.titleOf(d.id)), badge(s));
    attachTip(row, () => docStat(d.id), () => KB.titleOf(d.id));
    return row;
  }));
  if (!list.length) el.append(h('p', { class: 'tree-empty' }, all.length ? t('Hier passt gerade nichts zum Filter.') : t('Noch keine Stapel. Mit dem Plus oben legst du einen an.')));
}
