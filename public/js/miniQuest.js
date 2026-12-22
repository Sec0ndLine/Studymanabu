// Quests: a Mini that has something for you carries a golden mark over its head, like the characters in old role-playing games.
// Only what is really there becomes a quest: cards that are due, an area to take in, cards without a question, one question a day.
import * as S from './store.js';
import * as KB from './kb.js';
import * as H from './homes.js';
import { h } from './ui.js';
import { t, tn } from './i18n.js';

export const questsOn = () => S.settings.miniQuest !== false;
const today = (now = Date.now()) => new Date(now - Number(S.settings.dayStart ?? 4) * 3600e3).toLocaleDateString('sv-SE');
/** The daily question of a board counts once a day. */
export const askedToday = (boardId, now) => (S.settings.miniQuestDay || {})[boardId] === today(now);
export function markAsked(boardId, now) {
  if (askedToday(boardId, now)) return;
  const day = today(now), keep = Object.fromEntries(Object.entries(S.settings.miniQuestDay || {}).filter(([, d]) => d === day));
  S.setSetting('miniQuestDay', { ...keep, [boardId]: day });
}

/** What the Mini that walks along has for you on this board: { kind, n } or null. */
export function boardQuest(boardId, now = Date.now()) {
  const n = KB.studyQueue(now, boardId).due.length;
  if (n) return { kind: 'due', n };
  const some = S.itemsOf(boardId).some((it) => !it.eaten && H.needsQuestion(it) && !KB.isPrivate(it.node || boardId));
  return some && !askedToday(boardId, now) ? { kind: 'daily', n: 1 } : null;
}
/** What a Mini that lives on a board has for you. `area`: something in its area that it could take in, and nobody asked about yet. */
export function homeQuest(boardId, homeId, area = 0, now = Date.now()) {
  const cards = H.cardsIn(boardId, homeId);
  if (cards.length) {
    const n = KB.studyQueue(now, H.scopeOf(boardId, homeId)).due.length;
    if (n) return { kind: 'due', n };
    const open = cards.filter(H.needsQuestion).length;
    if (open) return { kind: 'ask', n: open };
  }
  return area ? { kind: 'area', n: area } : null;
}
/** The words for a quest, for the speech box: { lead, text, yes }. */
export function questWords({ kind, n }) {
  if (kind === 'due') return { lead: t('Ein Auftrag für dich!'), text: tn('{n} Karte ist fällig. Übst du sie mit mir?', '{n} Karten sind fällig. Übst du sie mit mir?', n), yes: 'Annehmen' };
  if (kind === 'ask') return { lead: t('Ein Auftrag für dich!'), text: tn('Zu {n} Notiz fehlt mir noch eine Frage. Hilfst du mir?', 'Zu {n} Notizen fehlt mir noch eine Frage. Hilfst du mir?', n), yes: 'Annehmen' };
  if (kind === 'area') return { lead: t('Ein Auftrag für dich!'), text: tn('Hier liegt {n} Element. Soll ich es mir merken?', 'Hier liegen {n} Elemente. Soll ich sie mir merken?', n), yes: 'Alles aufnehmen' };
  return { lead: t('Frage des Tages!'), text: t('Eine Frage zu deinen Notizen habe ich heute noch. Traust du dich?'), yes: 'Annehmen' };
}

// "!" drawn from 6 x 14 squares, so it fits the Minis.
const ROWS = ['.####.', '######', '######', '######', '######', '.####.', '.####.', '.####.', '..##..', '......', '.####.', '######', '######', '.####.'];
const cells = (test) => ROWS.flatMap((row, y) => [...row].map((c, x) => (test(c, x, y) ? `<path d="M${x + 1} ${y + 1}h1v1h-1z"/>` : ''))).join('');
const full = (c) => c === '#';
const MARK = `<svg viewBox="0 0 8 16" width="24" height="48" shape-rendering="crispEdges" aria-hidden="true"><g fill="none" stroke="#4a2c08" stroke-width="2" stroke-linejoin="round">${cells(full)}</g><g fill="#ffc928">${cells(full)}</g><g fill="#fff1a6">${cells((c, x) => full(c) && x < 2)}</g><g fill="#e08e12">${cells((c, x) => full(c) && x > 4)}</g></svg>`;

/** The mark over a Mini. `run`: what a click does. set(quest) shows or hides it. */
export function questMark(host, run) {
  const el = h('span', { class: 'questMark', hidden: true, html: MARK });
  el.addEventListener('click', (e) => { e.stopPropagation(); run(); });
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  host.append(el);
  let key = '';
  return { el, get on() { return !el.hidden; }, set(q) {
    const now = q ? q.kind + q.n : '';
    if (now === key) return;
    if (!q) el.hidden = true; else { el.hidden = false; el.title = questWords(q).text; }
    key = now;
  } };
}
