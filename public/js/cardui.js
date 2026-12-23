// Dialogs and menus for flashcards and decks, shared by the card table, the review, the editor and the board.

import { loc, pick as _p, t as _t, T as _T, tn } from './i18n.js';
import * as S from './store.js';
import * as KB from './kb.js';
import * as D from './decks.js';
import { h, menu, modal, toast, confirmBox } from './ui.js';
import { symbol } from './symbole.js';
import { plain } from './markup.js';

const NEW = '__new';
export const DECK_COLORS = ['green', 'blue', 'amber', 'red', 'violet', 'teal', 'orange', 'pink', 'gray'];
const COLOR_NAMES = { green: 'Grün', blue: 'Blau', amber: 'Bernstein', red: 'Rot', violet: 'Violett', teal: 'Türkis', orange: 'Orange', pink: 'Pink', gray: 'Grau' };
export const deckColor = (deck) => `var(--fc-${DECK_COLORS.includes(deck?.color) ? deck.color : 'green'})`;
/** The colour used least so far, so new decks are easy to tell apart. */
const nextColor = () => {
  const used = KB.decks().map((d) => d.color);
  const count = (c) => used.filter((u) => u === c).length;
  return DECK_COLORS.reduce((best, c) => (count(c) < count(best) ? c : best));
};
export const cardsLabel = (n) => tn('{n} Karte', '{n} Karten', n, { n: Number(n).toLocaleString(loc()) });

/** Toast with an undo button that only undoes this one change. Call right after the change. */
export function undoToast(text, after, ms = 8000) {
  const undo = S.undoLast();
  toast(text, { ms, action: { label: _t('Rückgängig'), run: () => { if (undo() === false) toast(_t('Inzwischen wurde etwas anderes geändert. Rückgängig geht hier nicht mehr.')); after?.(); } } });
}

/**
 * Choose a deck or name a new one. { el, focus(), value() }: value() returns a deck id, null (no deck)
 * or undefined when a choice is missing; it creates the new deck, so call it inside the saving transaction.
 */
export function deckPicker({ value, allowNone = false } = {}) {
  const decks = KB.decks();
  if (value === undefined) value = decks.some((d) => d.id === S.settings.lastDeck) ? S.settings.lastDeck : allowNone ? '' : decks[0]?.id;
  const sel = h('select', { 'aria-label': _p('Stapel', 'Deck') },
    allowNone ? h('option', { value: '', selected: !value }, _t('Ohne Stapel')) : null,
    decks.map((d) => h('option', { value: d.id, selected: d.id === value }, KB.titleOf(d.id))),
    h('option', { value: NEW, selected: !decks.length && !allowNone }, _t('+ Neuer Stapel …')));
  const name = h('input', { placeholder: _t('Name, z. B. Japanisch'), 'aria-label': _t('Name des neuen Stapels') });
  const sync = () => { name.hidden = sel.value !== NEW; };
  sel.onchange = () => { sync(); if (!name.hidden) name.focus(); };
  sync();
  return {
    el: h('div', { class: 'deck-pick' }, sel, name),
    needsName: () => sel.value === NEW,
    focus: () => name.focus(),
    missing: () => sel.value === NEW && !name.value.trim(),
    value() {
      if (sel.value !== NEW) return sel.value || null;
      if (!name.value.trim()) return undefined;
      const id = D.createDeck(name.value, nextColor());
      sel.insertBefore(h('option', { value: id }, name.value.trim()), sel.lastChild);
      sel.value = id; name.value = ''; sync();
      return id;
    },
  };
}
const rememberDeck = (id) => { if (id && S.settings.lastDeck !== id) S.setSetting('lastDeck', id); };

/** Ask for a deck. cb(deckId | null) runs inside one transaction. */
export function pickDeck(title, { value, allowNone = true, okLabel = _t('Speichern') } = {}, cb) {
  const pick = deckPicker({ value, allowNone });
  const save = (close) => {
    if (pick.missing()) { toast(_t('Bitte einen Namen für den Stapel eingeben'), { error: true }); pick.focus(); return; }
    let id;
    const done = S.tx(() => { id = pick.value(); return cb(id); });
    rememberDeck(id);
    close(); done?.();
  };
  const m = modal(title, h('div', { class: 'field' }, h('span', {}, _p('Stapel', 'Deck')), pick.el), [
    { label: _t('Abbrechen'), class: 'ghost', run: (c) => c() }, { label: okLabel, class: 'primary', run: save }], { width: '420px' });
  m.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save(m.close); } });
  setTimeout(() => (pick.needsName() ? pick.focus() : m.el.querySelector('select').focus()));
}

export function moveCards(nodeIds, after) {
  const ids = [...new Set(nodeIds)];
  // cards without a note behind them always need a deck
  const allowNone = ids.every((id) => !KB.homeDeck(id));
  const here = new Set(ids.map((id) => KB.deckOf(id) || ''));
  pickDeck(ids.length === 1 ? _t('In Stapel verschieben') : _t('Karten in Stapel verschieben'), { value: here.size === 1 ? [...here][0] : undefined, allowNone, okLabel: _t('Verschieben') }, (deck) => {
    D.moveToDeck(ids, deck);
    return () => { undoToast(deck ? _T`Verschoben nach „${KB.titleOf(deck)}"` : _t('Aus dem Stapel genommen'), after); after?.(); };
  });
}

/** Delete cards right away (with undo), or after a question when there are several. */
export async function removeCards(cardIds, after, { ask = cardIds.length > 1 } = {}) {
  if (!cardIds.length) return;
  if (ask && !(await confirmBox(_T`${cardsLabel(cardIds.length)} löschen?`, _t('Deine Notizen bleiben erhalten. Du kannst das direkt danach rückgängig machen.'), _t('Löschen'), true))) return;
  D.deleteCards(cardIds);
  undoToast(cardIds.length === 1 ? _t('Karte gelöscht') : _T`${cardsLabel(cardIds.length)} gelöscht`, after);
  after?.();
}

// ---------- write / edit a card ----------
const TYPES = [['f', 'Frage → Antwort'], ['both', 'Beide Richtungen'], ['cloze', 'Lückentext']];

/** New card ({ deckId, front }) or edit an existing one ({ nodeId }). */
export function cardDialog({ deckId, nodeId, front = '', after } = {}) {
  const node = nodeId && S.nodes.get(nodeId);
  const f = node ? D.cardFields(node) : { type: S.settings.lastCardType || 'f', front, back: '' };
  let type = f.type;
  const pick = node ? null : deckPicker({ value: deckId });
  const front$ = h('textarea', { rows: 3 }); front$.value = f.front;
  const back$ = h('textarea', { rows: 3 }); back$.value = f.back;
  const extra$ = node?.extra ? h('textarea', { rows: 2 }) : null;
  if (extra$) extra$.value = node.extra;
  const frontLabel = h('span', {}, _t('Vorderseite'));
  const backField = h('label', { class: 'field' }, h('span', {}, _t('Rückseite')), back$);
  const gapBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
    const { selectionStart: s, selectionEnd: e, value: v } = front$;
    front$.value = `${v.slice(0, s)}{{${v.slice(s, e)}}}${v.slice(e)}`;
    front$.focus(); front$.setSelectionRange(s + 2, e + 2);
  } }, _t('Auswahl als Lücke'));
  const gapRow = h('div', { class: 'gap-row' }, gapBtn, h('small', {}, _t('Wort markieren und klicken. Jede Lücke wird eine eigene Karte.')));
  const chips = h('div', { class: 'daypick', role: 'group', 'aria-label': _t('Kartentyp') });
  const sync = () => {
    chips.innerHTML = '';
    for (const [k, l] of TYPES.map(([k, de]) => [k, _t(de)])) chips.append(h('button', { class: 'chip' + (k === type ? ' on' : ''), type: 'button', 'aria-pressed': String(k === type), onclick: () => { type = k; sync(); front$.focus(); } }, l));
    backField.hidden = type === 'cloze'; gapRow.hidden = type !== 'cloze';
    frontLabel.textContent = type === 'cloze' ? _t('Text') : _t('Vorderseite');
  };
  sync();

  function save(close, again) {
    const fields = { type, front: front$.value, back: back$.value, extra: extra$?.value };
    const fail = (msg, el) => { toast(msg, { error: true }); el.focus(); };
    if (!fields.front.trim()) return fail(type === 'cloze' ? _t('Bitte einen Text eingeben') : _t('Bitte die Vorderseite ausfüllen'), front$);
    if (type !== 'cloze' && !fields.back.trim()) return fail(_t('Bitte die Rückseite ausfüllen'), back$);
    if (type === 'cloze' && !/\{\{[^{}]+\}\}/.test(fields.front)) return fail(_t('Es fehlt noch eine Lücke: Wort markieren und „Auswahl als Lücke" klicken'), front$);
    if (pick?.missing()) return fail(_t('Bitte einen Namen für den Stapel eingeben'), pick);
    let deck;
    S.tx(() => { if (node) D.updateCard(nodeId, fields); else { deck = pick.value(); D.addCard(deck, fields); } });
    if (!node) { rememberDeck(deck); if (S.settings.lastCardType !== type) S.setSetting('lastCardType', type); }
    if (again) { toast(_T`Gespeichert in „${KB.titleOf(deck)}"`); front$.value = back$.value = ''; front$.focus(); } else { close(); toast(node ? _t('Karte geändert') : _T`Karte gespeichert in „${KB.titleOf(deck)}"`); }
    after?.();
  }
  const m = modal(node ? _t('Karte bearbeiten') : _t('Neue Karteikarte'), h('div', { class: 'card-form' },
    pick ? h('div', { class: 'field' }, h('span', {}, _p('Stapel', 'Deck')), pick.el) : null,
    h('div', { class: 'field' }, h('span', {}, _t('Art')), chips),
    h('label', { class: 'field' }, frontLabel, front$), gapRow, backField,
    extra$ ? h('label', { class: 'field' }, h('span', {}, _t('Zusatz (unter der Antwort)')), extra$) : null,
    node?.anki ? h('small', { class: 'hint' }, _t('Aus Anki importiert.'), ' ') : null,
    h('small', { class: 'hint' }, node ? _t('Strg+Eingabe speichert.') : _t('Strg+Eingabe speichert und öffnet gleich die nächste Karte.'))), [
    { label: _t('Abbrechen'), class: 'ghost', run: (c) => c() },
    node ? null : { label: _t('Speichern & nächste'), run: (c) => save(c, true) },
    { label: _t('Speichern'), class: 'primary', run: (c) => save(c) },
  ].filter(Boolean), { width: '560px' });
  m.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(m.close, !node); } });
  setTimeout(() => (pick?.needsName() ? pick.focus() : front ? back$.focus() : front$.focus()));
}

// ---------- menus ----------
/** Menu entries for one card (table row or the card being practised). */
export function cardMenuItems(app, card, after, extra = []) {
  const node = S.nodes.get(card.node);
  const siblings = S.cardsOf(node.id);
  return [
    KB.homeDeck(node.id)
      ? (D.cardFields(node) ? { label: _t('Bearbeiten …'), run: () => cardDialog({ nodeId: node.id, after }) } : null)
      : { label: _t('Notiz öffnen'), run: () => app.open(node.id, { asDoc: !!node.parent, focus: node.id }) },
    { label: _t('In Stapel verschieben …'), run: () => moveCards([node.id], after) },
    { label: card.suspended ? _t('Fortsetzen') : _t('Pausieren'), run: () => { S.putCard(card.id, { suspended: !card.suspended }); after?.(); } },
    ...extra,
    '-',
    { label: _t('Karte löschen'), danger: true, run: () => removeCards([card.id], after) },
    siblings.length > 1 ? { label: siblings.length === 2 && siblings.every((c) => c.kind !== 'c') ? _t('Beide Richtungen löschen') : _T`Alle ${siblings.length} Karten dieser Notiz löschen`, danger: true, run: () => removeCards(siblings.map((c) => c.id), after, { ask: false }) } : null,
  ];
}

/** Menu entries for a note in a document or on a board: the place where notes become cards. */
export function noteCardItems(nodeId, after, icon) {
  const node = S.nodes.get(nodeId);
  const cards = S.cardsOf(nodeId);
  if (cards.length) {
    return [
      { label: _t('Karteikarte: Stapel ändern …'), icon, run: () => moveCards([nodeId], after) },
      { label: cards.length === 1 ? _t('Karteikarte löschen (Notiz bleibt)') : _T`${cards.length} Karteikarten löschen (Notiz bleibt)`, icon, run: () => removeCards(cards.map((c) => c.id), after, { ask: false }) },
    ];
  }
  return [{ label: _t('Karteikarte erstellen …'), icon, run: () => {
    // a plain note has no answer yet: write the card in the dialog, the note stays as it is
    if (!D.canBeCard(node)) { cardDialog({ front: plain(node.text || ''), after }); return; }
    pickDeck(_t('Karteikarte erstellen'), { okLabel: _t('Erstellen') }, (deck) => {
      const n = D.makeCard(nodeId, deck);
      return () => { undoToast(tn('Karteikarte erstellt', '{n} Karteikarten erstellt', n) + (deck ? _T` in „${KB.titleOf(deck)}"` : ''), after); after?.(); };
    });
  } }];
}

// ---------- decks ----------
export function deckDialog(deckId, after) {
  const deck = deckId && S.nodes.get(deckId);
  let color = deck?.color || nextColor();
  const name = h('input', { value: deck?.text || '', placeholder: _t('z. B. Japanisch') });
  const dots = h('div', { class: 'deck-colors', role: 'group', 'aria-label': _t('Farbe') });
  const draw = () => { dots.innerHTML = ''; for (const c of DECK_COLORS) dots.append(h('button', { class: c === color ? 'on' : '', type: 'button', title: _t(COLOR_NAMES[c]), 'aria-label': _t(COLOR_NAMES[c]), 'aria-pressed': String(c === color), style: { '--c': `var(--fc-${c})` }, onclick: () => { color = c; draw(); } })); };
  draw();
  const save = (close) => {
    const v = name.value.trim();
    if (!v) { toast(_t('Bitte einen Namen eingeben'), { error: true }); name.focus(); return; }
    if (KB.decks().some((d) => d.id !== deckId && KB.titleOf(d.id).toLowerCase() === v.toLowerCase())) { toast(_T`Den Stapel „${v}" gibt es schon`, { error: true }); name.focus(); return; }
    if (deck) S.putNode(deckId, { text: v, color }); else rememberDeck(D.createDeck(v, color));
    close(); after?.();
  };
  const m = modal(deck ? _t('Stapel bearbeiten') : _t('Neuer Stapel'), h('div', {}, h('label', { class: 'field' }, h('span', {}, _t('Name')), name), h('div', { class: 'field' }, h('span', {}, _t('Farbe')), dots)), [
    { label: _t('Abbrechen'), class: 'ghost', run: (c) => c() }, { label: deck ? _t('Speichern') : _t('Anlegen'), class: 'primary', run: save }], { width: '420px' });
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(m.close); } });
  setTimeout(() => { name.focus(); name.select(); });
}

export async function removeDeck(deckId, after) {
  const { own, linked } = D.deckCards(deckId);
  const title = KB.titleOf(deckId);
  if (own.length || linked.length) {
    const text = [
      own.length ? tn('{n} Karte in diesem Stapel wird mit gelöscht.', '{n} Karten in diesem Stapel werden mit gelöscht.', own.length) : '',
      linked.length ? tn('{n} Karte aus deinen Notizen bleibt als „Ohne Stapel“ erhalten.', '{n} Karten aus deinen Notizen bleiben als „Ohne Stapel“ erhalten.', linked.length) : '',
      _t('Du kannst das direkt danach rückgängig machen.')].filter(Boolean).join(' ');
    if (!(await confirmBox(_T`Stapel „${title}" löschen?`, text, _t('Löschen'), true))) return;
  }
  D.deleteDeck(deckId);
  undoToast(_T`Stapel „${title}" gelöscht`, after);
  after?.();
}

/** Menu entry that marks a document, canvas, folder or deck as private, or takes the mark away. */
export function privateItem(id, after) {
  const on = !!S.nodes.get(id)?.private;
  return { label: on ? _t('Privat aufheben') : _t('Privat (nie an KI senden)'), icon: symbol('lock', 16), run: () => {
    S.putNode(id, { private: on ? undefined : true }); after?.();
    if (!on) toast(_T`„${KB.titleOf(id)}“ ist privat, mit allem darin. Die KI bekommt nichts davon.`);
    else if (KB.isPrivate(id)) toast(_t('Bleibt privat, weil es in etwas Privatem liegt.'));
  } };
}

export function deckMenu(x, y, deckId, { app, after, show }) {
  const paused = S.nodes.get(deckId)?.priority === 'paused';
  menu(x, y, [
    { label: _t('Üben'), run: () => app.review(deckId) },
    { label: _t('Karten ansehen'), run: () => show(deckId) },
    { label: _t('Neue Karte …'), run: () => cardDialog({ deckId, after }) },
    { label: _t('Aus Anki importieren …'), run: () => app.importAnki() },
    '-',
    { label: _t('Umbenennen / Farbe …'), run: () => deckDialog(deckId, after) },
    { label: paused ? _t('Fortsetzen') : _t('Pausieren'), run: () => { S.putNode(deckId, { priority: paused ? undefined : 'paused' }); after?.(); } },
    { ...privateItem(deckId, after), icon: undefined },
    '-',
    { label: _t('Stapel löschen'), danger: true, run: () => removeDeck(deckId, after) },
  ]);
}
