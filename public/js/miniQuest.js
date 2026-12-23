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

// "!" in the Minis' own pixel size (2 px): o outline, h light, g gold, s shade.
const ROWS = ['.ooooo.', 'ohhggso', 'ohgggso', 'ohgggso', '.ohgso.', '.ohgso.', '.ohgso.', '..ooo..', '..ooo..', '.ohgso.', '.ohgso.', '.ogsso.', '..ooo..'];
const TONES = { o: '#4a2c08', g: '#ffc928', h: '#fff1a6', s: '#e08e12' };
const cells = (tone) => ROWS.flatMap((row, y) => [...row].map((c, x) => (c === tone ? `M${x} ${y}h1v1h-1z` : ''))).join('');
const MARK = `<span class="questPop"><svg viewBox="0 0 7 13" width="14" height="26" shape-rendering="crispEdges" aria-hidden="true">${Object.entries(TONES).map(([tone, fill]) => `<path fill="${fill}" d="${cells(tone)}"/>`).join('')}</svg></span>`;

/** First drawn row under the mark, in screen pixels of the 96 px picture, or -1 while nothing is painted. */
function headTop(canvas) {
  const w = Math.round(canvas.width * 14 / 96), d = canvas.getContext('2d').getImageData((canvas.width - w) >> 1, 0, w, canvas.height).data;
  for (let y = 0; y < canvas.height; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) n += d[(y * w + x) * 4 + 3] > 128;
    if (n >= 8) return y * 96 / canvas.height; // sparks and embers are thinner than that
  }
  return -1;
}

/** The mark over a Mini. `run`: what a click does. set(quest) shows or hides it, place(now) after each picture keeps it above the head. */
export function questMark(host, run) {
  const el = h('span', { class: 'questMark', hidden: true, html: MARK });
  el.addEventListener('click', (e) => { e.stopPropagation(); run(); });
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  // All marks move on one beat, so the screen is drawn once per step and not once per mark.
  el.addEventListener('animationstart', (e) => { if (e.animationName === 'questLife') for (const a of e.target.getAnimations()) if (a.animationName === e.animationName) a.startTime = 0; });
  host.append(el);
  let key = '', used = -99, next = 0, seen = null, last = [];
  // Minis differ in height, and sitting, growing or changing alters it: the mark follows what is drawn.
  // The middle of the last few looks, so a hop or a trick does not drag it along.
  const place = (at = performance.now()) => {
    if (el.hidden || at < next) return;
    next = at + 400;
    const canvas = host.querySelector(':scope > canvas'), now = canvas ? headTop(canvas) : -1;
    if (now < 0) return;
    if (canvas !== seen) { seen = canvas; last = []; used = -99; } // a new picture counts at once
    last = [...last.slice(-6), now];
    const top = [...last].sort((a, b) => a - b)[last.length >> 1];
    if (Math.abs(top - used) <= 2) return; // breathing is not worth a move
    used = top; el.style.top = Math.round(top) - 31 + 'px'; // 28 px high, 3 px of air
  };
  return { el, place, get on() { return !el.hidden; }, set(q) {
    const now = q ? q.kind + q.n : '';
    if (now === key) return;
    if (!q) el.hidden = true; else { el.hidden = false; el.title = questWords(q).text; next = 0; seen = null; place(); }
    key = now;
  } };
}
