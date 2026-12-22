// Was die Startseite sagt und zeigt. Reine Regeln ohne Oberfläche, damit sie sich prüfen lassen.
import { t, tn } from './i18n.js';

/** Überschrift, Satz und wichtigster Knopf der Startkarte. */
export function heroText({ due = 0, freshAvail = 0, studied = 0 }, cards = 0, decks = 0) {
  if (!cards && decks) return { title: t('Leg deine erste Karte an'), text: t('Deine Stapel sind noch leer. Auf der Vorderseite steht die Frage, auf der Rückseite die Antwort.'), action: 'card' };
  if (!cards) return { title: t('Leg deinen ersten Stapel an'), text: t('Ein Stapel sammelt die Karten zu einem Fach oder Thema, zum Beispiel Japanisch oder Mathe.'), action: 'deck' };
  const done = studied ? tn('Heute hast du schon {n} Karte geübt.', 'Heute hast du schon {n} Karten geübt.', studied) : '';
  if (due) return { title: tn('{n} Karte ist fällig', '{n} Karten sind fällig', due), action: 'learn',
    text: [freshAvail ? tn('Dazu wartet {n} neue.', 'Dazu warten {n} neue.', freshAvail) : '', done || t('Heute hast du noch keine Karte geübt.')].filter(Boolean).join(' ') };
  if (freshAvail) return { title: tn('{n} neue Karte wartet', '{n} neue Karten warten', freshAvail), action: 'learn', text: [t('Zum Wiederholen ist nichts fällig.'), done].filter(Boolean).join(' ') };
  return { title: t('Alles aufgeholt'), text: [done, t('Im Zeitplan siehst du, wann die nächsten Karten dran sind.')].filter(Boolean).join(' '), action: 'plan' };
}

/** „Weiterarbeiten“: zuletzt Geöffnetes zuerst, dann nach Änderung. Das jüngste Canvas ist immer dabei. */
export function recentDocs(docs, lastOpen, isBoard, max = 4) {
  const sorted = [...docs].sort((a, b) => (b.updated || 0) - (a.updated || 0));
  const list = [...sorted.filter((n) => n.id === lastOpen), ...sorted.filter((n) => n.id !== lastOpen)];
  const out = list.slice(0, max), board = list.find(isBoard);
  if (board && !out.includes(board)) out[out.length - 1] = board;
  return out;
}

/** Stapel der Startseite. Gibt es mehr als max, rücken die mit fälligen Karten nach vorn. rows: [{ due, fresh }] */
export function homeDecks(rows, max = 7) {
  if (rows.length <= max) return rows;
  const rank = (r) => (r.paused ? 3 : r.due ? 0 : r.fresh ? 1 : 2);
  return [...rows].sort((a, b) => rank(a) - rank(b)).slice(0, max);
}
