// Flashcards area with five tabs, modelled on RemNote's Flashcard Home:
//   Start      today's goal, learn-new card, weekly chart, documents by priority
//   Stapel     decks such as "Japanisch" or "Mathe": create, practise, rename, delete
//   Karten     table of every card with filters, sorting and bulk actions
//   Statistik  heat map, streak history, weekly summary, forecast, mastery
//   Prüfungen  exams with a study plan that spreads new cards until the date

import { loc, pick as _p, t as _t, T as _T, tn } from './i18n.js';
/** Zahl mit Tausenderpunkt, Einzahl und Mehrzahl. */
const some = (one, many, x, vars) => tn(one, many, x, { n: n(x), ...vars });
import * as S from './store.js';
import * as KB from './kb.js';
import * as ST from './stats.js';
import { h, toast, menu, modal, confirmBox, icons } from './ui.js';
import { cardFaces } from './cards.js';
import { plain } from './markup.js';
import { symbol } from './symbole.js';
import { growBar, rollNumber } from './motion.js';
import { formatInterval, newCardState } from './fsrs.js';
import { cardDialog, cardMenuItems, cardsLabel, deckColor, deckDialog, deckMenu, moveCards, removeCards } from './cardui.js';

export const TABS = { home: 'Start', decks: 'Stapel', table: 'Karten', stats: 'Statistik', exams: 'Prüfungen' };
export const PRIORITIES = { exam: 'Prüfung', active: 'Aktiv lernen', maintain: 'Pflegen', none: 'Ohne Priorität', paused: 'Pausiert' };
const WD = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const fmtDate = (d) => d.toLocaleDateString(loc(), { day: '2-digit', month: '2-digit', year: 'numeric' });
const n = (x) => Number(x).toLocaleString(loc());

// ---------- shared numbers (also used by the sidebar badge and the queue) ----------
export function goalSettings() {
  return {
    mode: S.settings.goalMode || 'spread', limit: Number(S.settings.goalLimit || 30),
    streakGoal: S.settings.streakGoal || 'fixed', dayStart: Number(S.settings.dayStart ?? 4),
  };
}
export function exams() { return (S.settings.exams || []).filter((e) => e && e.id); }

/** Everything the Start tab and the queue need to know about today. */
export function today(now = Date.now()) {
  const g = goalSettings();
  const { due, fresh } = KB.studyQueue(now);
  const newLeft = Math.max(0, Number(S.settings.newPerDay ?? 20) - KB.newIntroducedToday(now));
  const freshAvail = Math.min(fresh.length, newLeft);
  const week = ST.forecast([...S.cards.values()], 8, now, g.dayStart).slice(1).reduce((a, d) => a + d.review + d.learning, 0);
  const goal = ST.dailyGoal({ due: due.length, fresh: freshAvail, mode: g.mode, limit: g.limit, upcomingWeek: week });
  const studied = ST.lastDays(S.reviews, 1, now, g.dayStart)[0].count;
  const streakGoal = g.streakGoal === 'goal' ? Math.max(1, goal) : 10;
  const st = ST.streak(S.reviews, { goal: streakGoal, now, dayStart: g.dayStart });
  const remaining = Math.max(0, goal - studied);
  return { due: due.length, fresh: fresh.length, freshAvail, goal, studied, remaining, done: remaining === 0 && goal > 0, streak: st, streakGoal, minutes: Math.ceil(Math.max(remaining, 0) * 25 / 60) };
}

// filter for the card table that survives switching the tab (every tab change mounts this view again)
let nextFilter = null;
/** Open the card table showing only one deck (an id or KB.NO_DECK) or one document. */
export function showCards(filter) {
  nextFilter = filter;
  if (location.hash === '#/cards/table') window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = '#/cards/table';
}

/** Cards grouped by top-level document: Map<docId, { cards, due, fresh }>. */
function cardsByDoc(now = Date.now()) {
  const out = new Map();
  for (const c of S.cards.values()) {
    const doc = S.docOf(c.node); if (!doc) continue;
    let e = out.get(doc.id);
    if (!e) { e = { cards: [], due: 0, fresh: 0, learning: 0 }; out.set(doc.id, e); }
    e.cards.push(c);
    if (c.suspended) continue;
    if (c.state === 'new') e.fresh++; else if (c.due <= now) e.due++;
  }
  // cards that come from a note but were sorted into a deck count for that deck too
  for (const c of S.cards.values()) {
    const deck = KB.deckOf(c.node); if (!deck || KB.homeDeck(c.node)) continue;
    let e = out.get(deck);
    if (!e) { e = { cards: [], due: 0, fresh: 0, learning: 0 }; out.set(deck, e); }
    e.cards.push(c);
    if (c.suspended) continue;
    if (c.state === 'new') e.fresh++; else if (c.due <= now) e.due++;
  }
  // notes placed on a canvas from elsewhere count for that canvas too
  for (const it of S.items.values()) {
    if (it.type !== 'note' || !it.node) continue;
    const doc = S.docOf(it.node); if (!doc || doc.id === it.board) continue;
    let e = out.get(it.board);
    if (!e) { e = { cards: [], due: 0, fresh: 0, learning: 0 }; out.set(it.board, e); }
    for (const c of KB.cardsIn(it.node)) {
      if (e.cards.includes(c)) continue;
      e.cards.push(c);
      if (c.suspended) continue;
      if (c.state === 'new') e.fresh++; else if (c.due <= now) e.due++;
    }
  }
  return out;
}

export function setPriority(docId, p) {
  const node = S.nodes.get(docId); if (!node) return;
  S.putNode(docId, { priority: p === 'none' ? undefined : p });
  toast(p === 'paused' ? _T`„${KB.titleOf(docId)}" pausiert: keine Karten in der Warteschlange` : _T`Priorität: ${_t(PRIORITIES[p])}`);
}

// ---------- mount ----------
export function mountFlashcards(view, tab, app) {
  if (!TABS[tab]) tab = 'home';
  const root = h('div', { class: 'fch' + (tab === 'table' ? ' wide' : '') });
  view.append(root);
  const tabs = h('div', { class: 'fch-tabs', role: 'tablist' });
  for (const [k, label] of Object.entries(TABS).map(([k, de]) => [k, _t(de)])) {
    tabs.append(h('a', { class: 'fch-tab' + (k === tab ? ' on' : ''), role: 'tab', href: k === 'home' ? '#/cards' : `#/cards/${k}`, 'aria-selected': k === tab ? 'true' : 'false' }, label));
  }
  view.oncontextmenu = (e) => { // auf freier Fläche: gleich etwas anlegen
    if (e.defaultPrevented || !view.querySelector('.fch-body') || e.target.closest('input, textarea, select, a, .modal')) return;
    e.preventDefault();
    menu(e.clientX, e.clientY, [{ label: _t('Neue Karteikarte'), run: () => cardDialog({ deckId: KB.isDeck(S.nodes.get(state.deck)) ? state.deck : undefined, after: () => app.refresh() }) }, { label: _t('Neuer Stapel'), run: () => deckDialog(null, () => app.refresh()) }, '-', { label: _t('Jetzt üben'), run: () => app.review(null) }, '-', { label: _t('Aus Anki importieren …'), run: () => app.importAnki() }]);
  };
  const body = h('div', { class: 'fch-body' });
  const heading = h('header', { class: 'study-heading' },
    h('h1', {}, _t('Karteikarten')),
    h('time', { class: 'study-date', datetime: new Date().toLocaleDateString('sv-SE') }, new Date().toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })));
  root.append(heading, tabs, body);
  let state = { q: '', doc: '', deck: '', status: 'all', sort: 'due', dir: 1, limit: 200, sel: new Set(), showAll: new Set(), ...nextFilter };
  nextFilter = null;

  function draw() {
    body.innerHTML = '';
    if (tab === 'home') drawHome(); else if (tab === 'decks') drawDecks(); else if (tab === 'table') drawTable(); else if (tab === 'stats') drawStats(); else drawExams();
  }

  // ---------- Start ----------
  function drawHome() {
    const now = Date.now();
    const t = today(now);
    const top = h('div', { class: 'fch-row' });
    // today's goal
    const goal = h('section', { class: 'fch-card goal' + (t.done ? ' hit' : '') });
    goal.append(h('h3', {}, _t('Heutiges Ziel')));
    const big = t.done ? h('div', { class: 'big' }, h('b', {}, _t('Geschafft')), h('span', {}, some('{n} Karte heute', '{n} Karten heute', t.studied)))
      : h('div', { class: 'big' }, h('b', {}, n(t.remaining)), h('span', {}, t.remaining === 1 ? _t('Karte noch bis zum Ziel') : _t('Karten noch bis zum Ziel')));
    goal.append(big);
    const pct = t.goal ? Math.min(100, Math.round(t.studied / t.goal * 100)) : t.studied ? 100 : 0;
    goal.append(h('div', { class: 'bar', title: _T`${t.studied} von ${t.goal}` }, h('i', { style: { width: pct + '%' } })));
    growBar(goal.querySelector('.bar i'), 'cards:goal', pct); rollNumber(big.firstChild, 'cards:left', t.remaining);
    goal.append(h('div', { class: 'meta' }, _T`${n(t.studied)} / ${n(t.goal)} geübt · ${n(t.due)} fällig · ${n(t.freshAvail)} neu verfügbar`));
    const acts = h('div', { class: 'acts' });
    if (!t.done && t.goal) acts.append(h('button', { class: 'btn primary', onclick: () => app.review(null) }, some('{n} Karte üben · ~{m} min', '{n} Karten üben · ~{m} min', t.remaining, { m: t.minutes })));
    else if (t.due) acts.append(h('button', { class: 'btn', onclick: () => app.review(null) }, _T`Extra üben · ${n(t.due)} fällig`));
    else acts.append(h('button', { class: 'btn ghost', disabled: true }, _t('Nichts fällig')));
    goal.append(acts);
    const sk = t.streak;
    goal.append(h('div', { class: 'streak' }, h('span', { class: 'flame', html: symbol('flame', 17) }), h('b', {}, _T`${sk.current} ${sk.current === 1 ? _t('Tag') : _t('Tage')} Serie`),
      h('small', {}, sk.goalHitToday ? _t('Serie für heute gesichert') : t.streakGoal - t.studied === 1 ? _t('Noch 1 Karte bis zur Serie') : _T`Noch ${Math.max(0, t.streakGoal - t.studied)} Karten bis zur Serie`),
      sk.freezes ? h('small', { title: _t('Ein Freeze rettet die Serie an einem Tag ohne Lernen. Alle 6 Serientage gibt es einen, höchstens 2.') }, ` · ❄ ${sk.freezes}`) : null));
    top.append(goal);
    // learn new
    const ln = h('section', { class: 'fch-card learn' });
    const exs = exams().map((e) => ({ e, plan: examPlanFor(e, now) })).filter((x) => x.plan.todayNew > 0);
    if (exs.length) {
      ln.append(h('h3', {}, _t('Neues für die Prüfung lernen')));
      for (const { e, plan } of exs.slice(0, 3)) {
        ln.append(h('div', { class: 'line' }, h('b', {}, e.name), h('span', {}, _T`${n(plan.todayNew)} neue heute` + ' · ' + tn('{n} Tag bis zur Prüfung', '{n} Tage bis zur Prüfung', plan.daysLeft))));
      }
      ln.append(h('div', { class: 'acts' }, h('button', { class: 'btn' + (!t.done && t.goal ? '' : ' primary'), onclick: () => app.review('exam:' + exs[0].e.id) }, _T`${n(exs[0].plan.todayNew)} neue lernen` + ' · ' + exs[0].e.name)));
    } else {
      ln.append(h('h3', {}, _t('Neue Karten lernen')));
      ln.append(h('div', { class: 'big' }, h('b', {}, n(t.fresh)), h('span', {}, _t('warten darauf, zum ersten Mal geübt zu werden'))));
      ln.append(h('div', { class: 'meta' }, _T`Tageslimit: ${n(Number(S.settings.newPerDay ?? 20))} neue · heute noch ${n(t.freshAvail)}`));
      ln.append(h('div', { class: 'acts' },
        t.freshAvail ? h('button', { class: 'btn', onclick: () => app.review('_new') }, _T`${n(t.freshAvail)} neue lernen`) : h('button', { class: 'btn ghost', disabled: true }, t.fresh ? _t('Limit für heute erreicht') : _t('Keine neuen Karten')),
        h('button', { class: 'btn ghost', onclick: () => app.settings('learn') }, _t('Limit ändern'))));
    }
    top.append(ln);
    body.append(top);
    body.append(weekChart(now, t));
    body.append(docList(now));
  }

  function weekChart(now, t) {
    const g = goalSettings();
    const days = ST.lastDays(S.reviews, 7, now, g.dayStart);
    const max = Math.max(t.goal, ...days.map((d) => d.count), 1);
    const sec = h('section', { class: 'fch-card chart' }, h('h3', {}, _t('Diese Woche')));
    const bars = h('div', { class: 'bars' });
    for (const d of days) {
      const isToday = d === days[days.length - 1];
      const hit = d.count >= t.streakGoal;
      bars.append(h('div', { class: 'col', title: `${_t(WD[d.date.getDay()])} ${fmtDate(d.date)}: ${some('{n} Karte', '{n} Karten', d.count)} · ${Math.round(d.ms / 60000)} min${t.streak.frozenDays.has(d.day) ? _t(' · Freeze') : ''}` },
        h('span', { class: 'v' }, d.count ? n(d.count) : ''),
        h('div', { class: 'b' + (hit ? ' hit' : '') + (t.streak.frozenDays.has(d.day) ? ' frozen' : ''), style: { height: Math.max(2, Math.round(d.count / max * 100)) + '%' } }),
        h('span', { class: 'l' + (isToday ? ' today' : '') }, _t(WD[d.date.getDay()]))));
    }
    const line = h('div', { class: 'goal-line', style: { bottom: `calc(26px + ${Math.round(t.goal / max * 120)}px)` }, title: _T`Tagesziel: ${t.goal}` });
    const wrap = h('div', { class: 'bars-wrap' }, bars, t.goal ? line : null);
    sec.append(wrap);
    const sum = ST.summary(S.reviews, 7, now, g.dayStart);
    sec.append(h('div', { class: 'meta' }, [some('{n} Antwort', '{n} Antworten', sum.reviews), some('{n} Karte', '{n} Karten', sum.cards), sum.minutes + ' min', sum.accuracy == null ? '–' : Math.round(sum.accuracy * 100) + _t(' % richtig'), _T`${sum.daysStudied} von 7 Tagen gelernt`].join(' · ')));
    return sec;
  }

  // ---------- Stapel ----------
  function drawDecks() {
    const now = Date.now();
    const count = new Map();
    for (const c of S.cards.values()) {
      const k = KB.deckOf(c.node) || KB.NO_DECK;
      let e = count.get(k);
      if (!e) { e = { total: 0, due: 0, fresh: 0 }; count.set(k, e); }
      e.total++;
      if (c.suspended || KB.isPausedDoc(c.node)) continue;
      if (c.state === 'new') e.fresh++; else if (c.due <= now) e.due++;
    }
    const decks = KB.decks();
    body.append(h('div', { class: 'fch-filters' },
      h('button', { class: 'btn primary', onclick: () => cardDialog({ after: draw }) }, _t('+ Neue Karte')),
      h('button', { class: 'btn', onclick: () => deckDialog(null, draw) }, _t('+ Neuer Stapel')),
      h('button', { class: 'btn ghost', onclick: () => app.importAnki() }, _t('Aus Anki importieren …'))));
    if (!decks.length && !count.size) {
      body.append(h('section', { class: 'fch-card' }, h('h3', {}, _t('Noch keine Stapel')),
        h('p', { class: 'empty' }, _t('Lege für jedes Thema einen Stapel an, zum Beispiel Japanisch, Mathe oder Rhetorik. Karten kommen nur hinein, wenn du sie selbst hinzufügst.'))));
      return;
    }
    const grid = h('div', { class: 'decks' });
    for (const d of decks) grid.append(deckTile(d, count.get(d.id) || { total: 0, due: 0, fresh: 0 }));
    if (count.has(KB.NO_DECK)) grid.append(deckTile(null, count.get(KB.NO_DECK)));
    body.append(grid);
  }
  function deckTile(d, e) {
    const id = d ? d.id : KB.NO_DECK;
    const name = d ? KB.titleOf(d.id) : _t('Ohne Stapel');
    const paused = d?.priority === 'paused';
    const open = () => showCards({ deck: id });
    const todo = e.due || e.fresh;
    const tile = h('section', { class: 'deck' + (d ? '' : ' none') + (paused ? ' paused' : ''), style: d ? { '--c': deckColor(d) } : null },
      h('button', { class: 'deck-name', title: _t('Karten ansehen'), onclick: open }, h('b', {}, name), h('span', {}, cardsLabel(e.total))),
      h('div', { class: 'deck-info' }, paused ? _t('Pausiert') : todo ? [e.due ? h('span', { class: 'due' }, _T`${n(e.due)} fällig`) : null, e.fresh ? h('span', {}, _t('{n} neu', { n: n(e.fresh) })) : null].filter(Boolean) : e.total ? _t('Alles erledigt') : _t('Noch leer')),
      h('div', { class: 'deck-acts' },
        h('button', { class: 'btn', disabled: paused || !todo, onclick: () => app.review(id) }, _t('Üben')),
        d ? h('button', { class: 'btn ghost', onclick: () => cardDialog({ deckId: id, after: draw }) }, _t('+ Karte')) : h('button', { class: 'btn ghost', onclick: open }, _t('Einsortieren')),
        d ? h('button', { class: 'icon-btn', title: _t('Mehr'), 'aria-label': _T`Mehr zu ${name}`, onclick: (ev) => { const r = ev.currentTarget.getBoundingClientRect(); openMenu(r.left - 160, r.bottom + 4); } }, '⋯') : null));
    const openMenu = (x, y) => deckMenu(x, y, id, { app, after: draw, show: open });
    if (d) tile.addEventListener('contextmenu', (ev) => { ev.preventDefault(); openMenu(ev.clientX, ev.clientY); });
    return tile;
  }

  function docList(now) {
    const by = cardsByDoc(now);
    const examDocs = new Set(exams().flatMap((e) => e.docs || []));
    const groups = { exam: [], active: [], maintain: [], none: [], paused: [] };
    for (const d of [...KB.decks(), ...KB.topLevel()]) {
      const e = by.get(d.id);
      const p = examDocs.has(d.id) && d.priority !== 'paused' ? 'exam' : d.priority || 'none';
      if (!e && p === 'none') continue;
      groups[p].push({ d, e: e || { cards: [], due: 0, fresh: 0 } });
    }
    const sec = h('section', { class: 'fch-card docs' }, h('h3', {}, _t('Stapel und Dokumente')));
    let any = false;
    for (const [p, rows] of Object.entries(groups)) {
      if (!rows.length) continue;
      any = true;
      const open = !(S.settings.fchCollapsed || {})[p];
      const head = h('div', { class: 'grp' + (open ? ' open' : ''), 'data-key': 'grp-' + p, 'aria-expanded': String(open), ...press(() => keepFocus(() => { const c = { ...(S.settings.fchCollapsed || {}) }; if (open) c[p] = true; else delete c[p]; S.setSetting('fchCollapsed', c); draw(); })) },
        h('span', { class: 'chev', html: icons.chevron }), h('b', {}, _t(PRIORITIES[p])), h('small', {}, _T`${rows.length} · ${n(rows.reduce((a, r) => a + r.e.due, 0))} fällig`));
      sec.append(head);
      if (!open) continue;
      const showAll = state.showAll.has(p);
      for (const r of (showAll ? rows : rows.slice(0, 6))) sec.append(docRow(r.d, r.e, p));
      if (!showAll && rows.length > 6) sec.append(h('button', { class: 'btn ghost more', onclick: () => { state.showAll.add(p); draw(); } }, _T`${rows.length - 6} weitere anzeigen`));
    }
    if (!any) sec.append(h('p', { class: 'empty' }, _t('Noch keine Karteikarten. '), h('button', { class: 'btn', onclick: () => cardDialog({ after: draw }) }, _t('+ Neue Karte'))));
    return sec;
  }

  function docRow(d, e, p) {
    const path = KB.folderPath(d.id).map((f) => KB.titleOf(f.id)).join(' / ');
    const row = h('div', { class: 'doc' + (p === 'paused' ? ' paused' : '') });
    row.append(d.kind === 'deck' ? h('span', { class: 'ic', style: { color: deckColor(d) }, html: icons.deck })
      : h('span', { class: 'ic ' + (d.kind === 'board' ? 'ic-board' : 'ic-doc'), html: d.kind === 'board' ? icons.board : icons.doc }));
    row.append(h('div', { class: 't', ...press(() => app.open(d.id), 'link') }, h('b', {}, KB.titleOf(d.id)), path ? h('small', {}, path) : null));
    row.append(h('span', { class: 'num', title: _t('Karten insgesamt') }, n(e.cards.length)));
    const btn = p === 'paused' ? h('button', { class: 'btn ghost', disabled: true }, _t('Pausiert'))
      : e.due ? h('button', { class: 'btn', onclick: () => app.review(d.id) }, _T`${n(e.due)} fällig`)
        : e.fresh ? h('button', { class: 'btn ghost', onclick: () => app.review(d.id) }, _t('{n} neu', { n: n(e.fresh) }))
          : h('button', { class: 'btn ghost', disabled: true }, _t('Erledigt'));
    row.append(btn);
    row.append(h('button', { class: 'icon-btn', title: _t('Mehr'), onclick: (ev) => docMenu(ev, d, p) }, '⋯'));
    return row;
  }
  function docMenu(ev, d, p) {
    const r = ev.currentTarget.getBoundingClientRect();
    menu(r.left - 180, r.bottom + 4, [
      { label: _t('Jetzt üben'), run: () => app.review(d.id) },
      { label: _t('Karten ansehen'), run: () => showCards(d.kind === 'deck' ? { deck: d.id } : { doc: d.id }) },
      d.kind === 'deck' ? null : { label: _t('Öffnen'), run: () => app.open(d.id) },
      '-',
      ...['active', 'maintain', 'none'].map((k) => ({ label: (p === k ? '✓ ' : '') + _t(PRIORITIES[k]), run: () => { setPriority(d.id, k); draw(); } })),
      { label: (p === 'paused' ? '✓ ' : '') + _t('Pausieren (keine Karten üben)'), run: () => { setPriority(d.id, p === 'paused' ? 'none' : 'paused'); draw(); } },
      '-',
      { label: _t('Prüfung dafür anlegen …'), run: () => newExam([d.id]) },
    ]);
  }
  /** Nicht-Knöpfe, die man anklicken kann, reagieren auch auf Eingabe und Leertaste. */
  function press(run, role = 'button') {
    return { role, tabindex: '0', onclick: run, onkeydown: (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); run(); } } };
  }
  /** Nach dem Neuzeichnen steht der Fokus wieder auf demselben Element. */
  function keepFocus(redraw) {
    const key = document.activeElement?.dataset?.key;
    redraw();
    if (key) body.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  }
  const go = (t) => { tab = t; location.hash = t === 'home' ? '#/cards' : `#/cards/${t}`; };

  // ---------- Karten (table) ----------
  function cardRows() {
    const now = Date.now();
    const rows = [];
    for (const c of S.cards.values()) {
      const node = S.nodes.get(c.node); if (!node) continue;
      const doc = S.docOf(node.id);
      const faces = cardFaces(node, c, S.childrenOf(node.id).map((id) => S.nodes.get(id)?.text || ''));
      const front = faces ? plain(faces.front) : plain(node.text || ''), back = faces ? (faces.list ? faces.list.map(plain).join('; ') : plain(faces.back)) : '';
      const status = c.suspended ? 'paused' : c.state === 'new' ? 'new' : c.state === 'review' ? (c.due <= now ? 'due' : 'review') : 'learning';
      const deck = KB.deckOf(node.id);
      rows.push({ c, node, doc, deck, deckName: deck ? KB.titleOf(deck) : _t('Ohne Stapel'), source: KB.isDeck(doc) ? '' : KB.titleOf(doc.id), front, back, status, type: c.kind === 'c' ? _t('Lücke') : c.kind === 'b' ? _t('Rückwärts') : _t('Vorwärts'), anc: S.ancestors(node.id).map((a) => plain(a.text || '').slice(0, 30)).join(' › ') });
    }
    return rows;
  }
  const STATUS = { all: _t('Alle'), due: _t('Fällig'), new: _t('Neu'), learning: _t('Lernphase'), review: _t('Geplant'), paused: _t('Pausiert') };
  const COLS = [['deck', _p('Stapel', 'Deck')], ['front', _t('Vorderseite')], ['back', _t('Rückseite')], ['type', _t('Typ')], ['status', _t('Status')], ['due', _t('Fällig')], ['s', _t('Intervall')], ['d', _t('Schwierigkeit')], ['reps', _t('Wdh.')], ['lapses', _t('Fehler')], ['last', _t('Zuletzt')]];
  function drawTable() {
    const now = Date.now();
    if (state.deck && state.deck !== KB.NO_DECK && !KB.isDeck(S.nodes.get(state.deck))) state.deck = '';
    let rows = cardRows();
    const q = state.q.trim().toLowerCase();
    if (q) rows = rows.filter((r) => (r.front + ' ' + r.back + ' ' + r.anc).toLowerCase().includes(q));
    if (state.deck) rows = rows.filter((r) => (r.deck || KB.NO_DECK) === state.deck);
    if (state.doc) rows = rows.filter((r) => r.doc?.id === state.doc);
    if (state.status !== 'all') rows = rows.filter((r) => r.status === state.status);
    const key = (r) => ({ deck: (r.deck ? '' : '\uffff') + r.deckName.toLowerCase(), front: r.front, back: r.back, type: r.type, status: r.status, due: r.c.state === 'new' ? Infinity : r.c.due, s: r.c.s || 0, d: r.c.d || 0, reps: r.c.reps || 0, lapses: r.c.lapses || 0, last: r.c.last || 0 })[state.sort];
    rows.sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * state.dir; });
    const bar = h('div', { class: 'fch-filters' });
    const search = h('input', { placeholder: _t('Karten durchsuchen …'), value: state.q });
    search.addEventListener('input', () => { state.q = search.value; drawTable(); setTimeout(() => { const s = body.querySelector('.fch-filters input'); s?.focus(); s?.setSelectionRange(s.value.length, s.value.length); }); });
    const docSel = h('select', {}, h('option', { value: '' }, _t('Alle Dokumente')), KB.topLevel().map((d) => h('option', { value: d.id, selected: d.id === state.doc }, KB.titleOf(d.id))));
    docSel.onchange = () => { state.doc = docSel.value; drawTable(); };
    const deckSel = h('select', { 'aria-label': _p('Stapel', 'Deck') }, h('option', { value: '' }, _t('Alle Stapel')), KB.decks().map((d) => h('option', { value: d.id, selected: d.id === state.deck }, KB.titleOf(d.id))), h('option', { value: KB.NO_DECK, selected: state.deck === KB.NO_DECK }, _t('Ohne Stapel')));
    deckSel.onchange = () => { state.deck = deckSel.value; drawTable(); };
    const stSel = h('select', {}, Object.entries(STATUS).map(([k, l]) => h('option', { value: k, selected: k === state.status }, l)));
    stSel.onchange = () => { state.status = stSel.value; drawTable(); };
    bar.append(h('button', { class: 'btn primary', onclick: () => cardDialog({ deckId: KB.isDeck(S.nodes.get(state.deck)) ? state.deck : undefined, after: draw }) }, _t('+ Neue Karte')), search, deckSel, docSel, stSel, h('span', { class: 'count' }, some('{n} Karte', '{n} Karten', rows.length)));
    const picked = () => rows.filter((r) => state.sel.has(r.c.id));
    const clearAndDraw = () => { state.sel.clear(); draw(); };
    for (const id of state.sel) if (!S.cards.has(id)) state.sel.delete(id);
    if (state.sel.size) {
      bar.append(h('span', { class: 'count' }, _T`${state.sel.size} ausgewählt`),
        h('button', { class: 'btn', onclick: () => moveCards(picked().map((r) => r.node.id), clearAndDraw) }, _t('In Stapel …')),
        h('button', { class: 'btn', onclick: () => bulk('pause', rows) }, _t('Pausieren')),
        h('button', { class: 'btn', onclick: () => bulk('resume', rows) }, _t('Fortsetzen')),
        h('button', { class: 'btn', onclick: () => bulk('reset', rows) }, _t('Zurücksetzen')),
        h('button', { class: 'btn danger', onclick: () => removeCards(picked().map((r) => r.c.id), clearAndDraw) }, _t('Löschen')),
        h('button', { class: 'btn ghost', onclick: clearAndDraw }, _t('Auswahl aufheben')));
    }
    body.innerHTML = '';
    body.append(bar);
    const table = h('table', { class: 'fch-table' });
    table.append(h('colgroup', {}, [36, 130, null, null, 82, 102, 66, 74, 104, 54, 62, 100].map((w) => h('col', { style: w ? { width: w + 'px' } : null }))));
    const allSel = rows.length > 0 && rows.every((r) => state.sel.has(r.c.id));
    const selAll = h('input', { type: 'checkbox', checked: allSel, title: _t('Alle auswählen') });
    selAll.onchange = () => { for (const r of rows) selAll.checked ? state.sel.add(r.c.id) : state.sel.delete(r.c.id); drawTable(); };
    const thead = h('tr', {}, h('th', {}, selAll), COLS.map(([k, l]) => h('th', { class: state.sort === k ? 'on' : '', title: l, 'data-key': 'th-' + k, 'aria-sort': state.sort !== k ? 'none' : state.dir > 0 ? 'ascending' : 'descending', ...press(() => { if (state.sort === k) state.dir = -state.dir; else { state.sort = k; state.dir = 1; } keepFocus(drawTable); }, null) }, l, state.sort === k ? (state.dir > 0 ? ' ↑' : ' ↓') : '')));
    table.append(h('thead', {}, thead));
    const tb = h('tbody');
    for (const r of rows.slice(0, state.limit)) {
      const cb = h('input', { type: 'checkbox', 'aria-label': _t('Karte auswählen'), checked: state.sel.has(r.c.id) });
      cb.onchange = () => { cb.checked ? state.sel.add(r.c.id) : state.sel.delete(r.c.id); if (state.sel.size <= 1) drawTable(); else bar.querySelector('.count:last-of-type').textContent = _T`${state.sel.size} ausgewählt`; };
      const tr = h('tr', { class: r.status },
        h('td', {}, cb),
        h('td', { class: 'doc', title: r.source ? _T`${r.deckName} · aus „${r.source}"` : r.deckName }, h('span', { class: 'ell' + (r.deck ? ' dk' : ''), style: r.deck ? { '--c': deckColor(S.nodes.get(r.deck)) } : null }, r.deckName), r.source ? h('small', { class: 'ell' }, r.source) : null),
        h('td', { class: 'txt', title: r.front }, h('span', { class: 'ell' }, r.front.slice(0, 160))),
        h('td', { class: 'txt', title: r.back }, h('span', { class: 'ell' }, r.back.slice(0, 160))),
        h('td', {}, r.type),
        h('td', {}, h('span', { class: 'st ' + r.status }, STATUS[r.status])),
        h('td', {}, r.c.suspended ? '–' : r.c.state === 'new' ? _t('Neu') : r.c.due <= now ? _t('Heute') : formatInterval(r.c.due - now)),
        h('td', {}, r.c.s ? formatInterval(r.c.s * ST.DAY) : '–'),
        h('td', {}, r.c.d ? (r.c.d).toFixed(1) : '–'),
        h('td', {}, n(r.c.reps || 0)),
        h('td', {}, n(r.c.lapses || 0)),
        h('td', {}, r.c.last ? fmtDate(new Date(r.c.last)) : '–'));
      tr.addEventListener('dblclick', () => (KB.homeDeck(r.node.id) ? cardDialog({ nodeId: r.node.id, after: draw }) : app.open(r.node.id, { asDoc: !!r.node.parent, focus: r.node.id })));
      tr.addEventListener('contextmenu', (ev) => { ev.preventDefault(); menu(ev.clientX, ev.clientY, cardMenuItems(app, r.c, draw, [
        { label: _t('Lernstand zurücksetzen'), run: () => { S.putCard(r.c.id, { ...newCardState(), suspended: r.c.suspended }); drawTable(); } },
      ])); });
      tb.append(tr);
    }
    table.append(tb);
    if (S.cards.size) body.append(h('div', { class: 'fch-table-wrap' }, table));
    if (rows.length > state.limit) body.append(h('button', { class: 'btn ghost more', onclick: () => { state.limit += 200; drawTable(); } }, _T`${n(rows.length - state.limit)} weitere laden`));
    if (!rows.length) body.append(h('p', { class: 'empty' }, S.cards.size ? _t('Keine Karten für diesen Filter.') : _t('Noch keine Karteikarten. Mit „+ Neue Karte" legst du die erste an.')));
  }
  async function bulk(what, rows) {
    const ids = rows.filter((r) => state.sel.has(r.c.id)).map((r) => r.c.id);
    if (!ids.length) return;
    if (what === 'reset' && !(await confirmBox(_t('Lernstand zurücksetzen?'), tn('{n} Karte wird wieder zu einer neuen Karte. Der Verlauf bleibt in der Statistik.', '{n} Karten werden wieder zu neuen Karten. Der Verlauf bleibt in der Statistik.', ids.length), _t('Zurücksetzen'), true))) return;
    S.tx(() => { for (const id of ids) { const c = S.cards.get(id); if (!c) continue; if (what === 'pause') S.putCard(id, { suspended: true }); else if (what === 'resume') S.putCard(id, { suspended: false }); else S.putCard(id, { ...newCardState(), suspended: c.suspended }); } });
    toast(what === 'pause' ? tn('{n} Karte pausiert', '{n} Karten pausiert', ids.length) : what === 'resume' ? tn('{n} Karte fortgesetzt', '{n} Karten fortgesetzt', ids.length) : tn('{n} Karte zurückgesetzt', '{n} Karten zurückgesetzt', ids.length));
    state.sel.clear(); drawTable();
  }

  // ---------- Statistik ----------
  function drawStats() {
    const now = Date.now();
    const g = goalSettings();
    const t = today(now);
    const grid = h('div', { class: 'fch-grid' });
    // heat map: last 26 weeks
    const days = ST.lastDays(S.reviews, 26 * 7, now, g.dayStart);
    const pad = (days[0].date.getDay() + 6) % 7;   // start on Monday
    const hm = h('section', { class: 'fch-card wide' }, h('h3', {}, _t('Lerntage · letzte 26 Wochen')));
    const cells = h('div', { class: 'heat' });
    const max = Math.max(1, ...days.map((d) => d.count));
    for (const [i, d] of days.entries()) {
      const at = { gridColumn: String(Math.floor((i + pad) / 7) + 1), gridRow: String((i + pad) % 7 + 1) };
      const lvl = !d.count ? 0 : d.count >= t.streakGoal ? (d.count >= t.goal && t.goal > t.streakGoal ? 3 : 2) : 1;
      cells.append(h('i', { class: 'l' + lvl + (t.streak.frozenDays.has(d.day) ? ' fz' : ''), style: at, title: `${_t(WD[d.date.getDay()])} ${fmtDate(d.date)}: ${some('{n} Karte', '{n} Karten', d.count)}${t.streak.frozenDays.has(d.day) ? _t(' · Freeze') : ''}` }));
    }
    let month = -1, lastCol = -9;
    days.forEach((d, i) => {
      const col = Math.floor((i + pad) / 7) + 1;
      if (d.date.getMonth() === month) return;
      const first = month < 0; month = d.date.getMonth();
      if ((first && d.date.getDate() > 14) || col - lastCol < 3 || col > 25) return;   // kein Platz für den Namen
      lastCol = col;
      cells.append(h('small', { style: { gridColumn: String(col) } }, d.date.toLocaleDateString(loc(), { month: 'short' })));
    });
    hm.append(cells, h('div', { class: 'legend' }, h('i', { class: 'l0' }), _t('nichts'), h('i', { class: 'l1' }), _t('geübt'), h('i', { class: 'l2' }), _t('Serie'), h('i', { class: 'l3' }), _t('Tagesziel'), h('i', { class: 'l1 fz' }), _t('Freeze')));
    grid.append(hm);
    // history
    const studiedTotal = ST.reviewsByDay(S.reviews, g.dayStart).size;
    const goalsHit = days.filter((d) => d.count >= t.goal && t.goal > 0).length;
    grid.append(h('section', { class: 'fch-card' }, h('h3', {}, _t('Verlauf')),
      h('div', { class: 'kvs five' }, stat(n(studiedTotal), _t('Tage gelernt')), stat(n(t.streak.longest), _t('längste Serie')), stat(n(t.streak.current), _t('aktuelle Serie')), stat(n(t.streak.freezes), _t('Freezes übrig')), stat(n(goalsHit), _t('Tagesziele erreicht (26 Wochen)')))));
    // weekly summary
    const w = ST.summary(S.reviews, 7, now, g.dayStart);
    const dist = h('div', { class: 'dist' });
    const tot = Math.max(1, w.reviews);
    for (const [k, l, cls] of [['again', _t('Nochmal'), 'r1'], ['hard', _t('Schwer'), 'r2'], ['good', _t('Gut'), 'r3'], ['easy', _t('Leicht'), 'r4']]) dist.append(h('i', { class: cls, style: { width: (w[k] / tot * 100) + '%' }, title: `${l}: ${n(w[k])}` }));
    grid.append(h('section', { class: 'fch-card' }, h('h3', {}, _t('Wochenübersicht')),
      h('div', { class: 'kvs' }, stat(n(w.reviews), _t('Antworten')), stat(n(w.cards), _t('Karten')), stat(w.minutes + ' min', _t('Lernzeit')), stat(w.accuracy == null ? '–' : _t('{p} %', { p: Math.round(w.accuracy * 100) }), _t('richtig'))),
      h('div', { class: 'meta' }, _t('Deine Antworten')), dist,
      h('div', { class: 'legend' }, h('i', { class: 'r1' }), _t('Nochmal'), h('i', { class: 'r2' }), _t('Schwer'), h('i', { class: 'r3' }), _t('Gut'), h('i', { class: 'r4' }), _t('Leicht'))));
    // cards over time (12 weeks)
    const weeks = ST.weekly(S.reviews, 12, now, g.dayStart);
    const wmax = Math.max(1, ...weeks.map((x) => x.reviews));
    const wb = h('div', { class: 'bars small' });
    for (const x of weeks) wb.append(h('div', { class: 'col', title: _T`ab ${fmtDate(x.start)}` + `: ${some('{n} Antwort', '{n} Antworten', x.reviews)} · ${Math.round(x.ms / 60000)} min` }, h('div', { class: 'b', style: { height: Math.max(2, Math.round(x.reviews / wmax * 100)) + '%' } }), h('span', { class: 'l' }, x.week === 0 ? _t('jetzt') : '')));
    const avg = Math.round(weeks.reduce((a, x) => a + x.reviews, 0) / 12);
    grid.append(h('section', { class: 'fch-card' }, h('h3', {}, _t('Karten im Zeitverlauf')), h('div', { class: 'bars-wrap short' }, wb), h('div', { class: 'meta' }, _T`Ø ${n(avg)} Antworten pro Woche (12 Wochen)`)));
    // forecast 30 days
    const fc = ST.forecast([...S.cards.values()], 30, now, g.dayStart);
    const fmax = Math.max(1, ...fc.map((x) => x.review + x.learning));
    const fb = h('div', { class: 'bars small' });
    fc.forEach((x, i) => fb.append(h('div', { class: 'col', title: `${i === 0 ? _t('Heute') : tn('In {n} Tag', 'In {n} Tagen', i)}: ${some('{n} Wiederholung', '{n} Wiederholungen', x.review)} · ${_T`${n(x.learning)} in der Lernphase`}` },
      h('div', { class: 'b stack', style: { height: Math.max(2, Math.round((x.review + x.learning) / fmax * 100)) + '%' } }, h('i', { class: 'lrn', style: { height: ((x.review + x.learning) ? (x.learning / (x.review + x.learning) * 100) : 0) + '%' } })),
      h('span', { class: 'l' }, i % 7 === 0 ? (i === 0 ? _t('heute') : '+' + i) : ''))));
    grid.append(h('section', { class: 'fch-card' }, h('h3', {}, _t('Kommende Karten · 30 Tage')), h('div', { class: 'bars-wrap short' }, fb), h('div', { class: 'meta' }, some('{n} Karte wird fällig', '{n} Karten werden fällig', fc.reduce((a, x) => a + x.review + x.learning, 0)) + ' · ' + _T`${n(fc[0].review + fc[0].learning)} heute`)));
    // mastery
    const m = ST.mastery([...S.cards.values()]);
    const mb = h('div', { class: 'dist' });
    for (const [k, l, cls] of [['new', _t('Neu'), 'm0'], ['learning', _t('Lernphase'), 'm1'], ['young', _t('Jung'), 'm2'], ['mature', _t('Gefestigt'), 'm3'], ['paused', _t('Pausiert'), 'm4']]) if (m[k]) mb.append(h('i', { class: cls, style: { width: (m[k] / Math.max(1, m.total) * 100) + '%' }, title: `${l}: ${n(m[k])}` }));
    grid.append(h('section', { class: 'fch-card' }, h('h3', {}, _t('Lernstand')), h('div', { class: 'kvs' }, stat(n(m.total), _t('Karten')), stat(n(m.mature), _t('gefestigt (≥ 3 Wochen)')), stat(n(m.young), _t('jung')), stat(n(m.new), _t('neu'))), mb,
      h('div', { class: 'legend' }, h('i', { class: 'm0' }), _t('Neu'), h('i', { class: 'm1' }), _t('Lernphase'), h('i', { class: 'm2' }), _t('Jung'), h('i', { class: 'm3' }), _t('Gefestigt'), h('i', { class: 'm4' }), _t('Pausiert'))));
    body.append(grid);
  }
  const stat = (v, l) => h('div', { class: 'kv' }, h('b', {}, v), h('span', {}, l));

  // ---------- Prüfungen ----------
  function examPlanFor(e, now = Date.now()) {
    const g = goalSettings();
    const scope = new Set();
    for (const d of e.docs || []) for (const id of KB.scopeSet(d)) scope.add(id);
    let toLearn = 0, due = 0, total = 0;
    for (const c of S.cards.values()) {
      if (!scope.has(c.node) || c.suspended) continue;
      total++;
      if (c.state === 'new') toLearn++; else if (c.due <= now) due++;
    }
    const todayIdx = ST.dayIndex(now, g.dayStart);
    const examDay = ST.dayIndex(new Date(e.date + 'T12:00:00').getTime(), g.dayStart);
    return { ...ST.examPlan({ examDay, today: todayIdx, toLearn, due, studyDays: e.studyDays || [1, 2, 3, 4, 5, 6, 0] }), toLearn, due, total, examDay, todayIdx };
  }
  function drawExams() {
    const now = Date.now();
    const list = exams().sort((a, b) => a.date.localeCompare(b.date));
    const head = h('div', { class: 'fch-filters' }, h('button', { class: 'btn primary', onclick: () => newExam() }, _t('+ Prüfung anlegen')), h('span', { class: 'count' }, _t('Ein Lernplan verteilt die neuen Karten der gewählten Stapel und Dokumente gleichmäßig auf die Tage bis zur Prüfung.')));
    body.append(head);
    if (!list.length) { body.append(h('section', { class: 'fch-card' }, h('h3', {}, _t('Meistere die nächste Prüfung mit einem Lernplan')), h('p', { class: 'empty' }, _t('Lege eine Prüfung an, wähle Stapel oder Dokumente und das Datum. Studymanabu sagt dir dann jeden Tag, wie viele neue Karten dran sind, und hält die Wiederholungen bis zum Termin frisch.')))); return; }
    for (const e of list) {
      const p = examPlanFor(e, now);
      const learned = p.total - p.toLearn;
      const status = p.daysLeft === 0 ? _t('Heute!') : p.status === 'done' ? _t('Alles gelernt · nur noch wiederholen') : p.status === 'behind' ? _t('Im Rückstand') : _t('Auf Kurs');
      const sec = h('section', { class: 'fch-card exam ' + p.status },
        h('div', { class: 'exam-head' }, h('h3', {}, e.name), h('span', { class: 'badge-st' }, status), h('button', { class: 'icon-btn', title: _t('Mehr'), onclick: (ev) => { const r = ev.currentTarget.getBoundingClientRect(); menu(r.left - 160, r.bottom + 4, [
          { label: _t('Bearbeiten …'), run: () => newExam(null, e) }, { label: _t('Löschen'), danger: true, run: async () => { if (await confirmBox(_t('Prüfung löschen?'), _T`„${e.name}" wird entfernt. Karten und Notizen bleiben.`, _t('Löschen'), true)) { S.setSetting('exams', exams().filter((x) => x.id !== e.id)); draw(); } } }]); } }, '⋯')),
        h('div', { class: 'meta' }, `${fmtDate(new Date(e.date + 'T12:00:00'))} · ${tn('in {n} Tag', 'in {n} Tagen', p.daysLeft)} · ${tn('{n} Lerntag', '{n} Lerntage', p.sessions)} · ${(e.docs || []).map((d) => KB.titleOf(d)).join(', ')}`),
        h('div', { class: 'bar' }, h('i', { style: { width: (p.total ? learned / p.total * 100 : 0) + '%' } })),
        h('div', { class: 'row' }, stat(n(p.total), _t('Karten')), stat(n(learned), _t('schon gelernt')), stat(n(p.toLearn), _t('noch neu')), stat(n(p.perDay), _t('neue pro Lerntag')), stat(n(p.due), _t('heute fällig')), stat('~' + p.minutesPerDay + ' min', _t('heute'))),
        h('div', { class: 'acts' },
          h('button', { class: 'btn primary', onclick: () => app.review('exam:' + e.id) }, p.todayNew ? _T`${n(p.todayNew)} neue lernen + ${n(p.due)} wiederholen` : p.due ? _T`${n(p.due)} wiederholen` : _t('Heute nichts zu tun')),
          h('button', { class: 'btn ghost', onclick: () => { const first = (e.docs || [])[0] || ''; showCards(KB.isDeck(S.nodes.get(first)) ? { deck: first } : { doc: first }); } }, _t('Karten ansehen'))));
      body.append(sec);
    }
  }
  function newExam(presetDocs = null, existing = null) {
    const e = existing ? { ...existing } : { id: S.uid(), name: '', date: new Date(Date.now() + 14 * ST.DAY).toISOString().slice(0, 10), docs: presetDocs || [], studyDays: [1, 2, 3, 4, 5, 6, 0] };
    const name = h('input', { value: e.name, placeholder: _t('z. B. Bio-Klausur') });
    const date = h('input', { type: 'date', value: e.date });
    const docs = h('div', { class: 'picklist' });
    const chosen = new Set(e.docs);
    for (const d of [...KB.decks(), ...KB.topLevel()]) {
      const cb = h('input', { type: 'checkbox', checked: chosen.has(d.id) });
      cb.onchange = () => cb.checked ? chosen.add(d.id) : chosen.delete(d.id);
      docs.append(h('label', { class: 'check' }, cb, KB.titleOf(d.id), h('small', {}, (d.kind === 'deck' ? _t(' · Stapel') : '') + ' · ' + some('{n} Karte', '{n} Karten', KB.cardsIn(d.id).length))));
    }
    const daysBox = h('div', { class: 'daypick' });
    const sd = new Set(e.studyDays);
    for (const dow of [1, 2, 3, 4, 5, 6, 0]) daysBox.append(h('button', { class: 'chip' + (sd.has(dow) ? ' on' : ''), onclick: (ev) => { sd.has(dow) ? sd.delete(dow) : sd.add(dow); ev.currentTarget.classList.toggle('on', sd.has(dow)); } }, _t(WD[dow])));
    const m = modal(existing ? _t('Prüfung bearbeiten') : _t('Neue Prüfung'), h('div', {},
      h('label', { class: 'field' }, h('span', {}, _t('Name')), name),
      h('label', { class: 'field' }, h('span', {}, _t('Datum')), date),
      h('div', { class: 'field' }, h('span', {}, _t('Stapel, Dokumente und Canvas')), docs),
      h('div', { class: 'field' }, h('span', {}, _t('Lerntage')), daysBox, h('small', {}, _t('An diesen Wochentagen werden neue Karten eingeplant.')))), [
      { label: _t('Abbrechen'), class: 'ghost', run: (c) => c() },
      { label: existing ? _t('Speichern') : _t('Anlegen'), class: 'primary', run: (c) => {
        if (!name.value.trim()) { toast(_t('Bitte einen Namen eingeben'), { error: true }); return; }
        if (!date.value) { toast(_t('Bitte ein Datum wählen'), { error: true }); return; }
        if (!chosen.size) { toast(_t('Bitte mindestens einen Stapel oder ein Dokument wählen'), { error: true }); return; }
        const next = { ...e, name: name.value.trim(), date: date.value, docs: [...chosen], studyDays: [...sd] };
        S.setSetting('exams', [...exams().filter((x) => x.id !== next.id), next]);
        c(); if (tab !== 'exams') go('exams'); else draw();
      } }], { width: '520px' });
    setTimeout(() => name.focus());
    return m;
  }

  draw();
  const off = S.onChange((info) => { if (info.source !== 'save' && root.isConnected && (info.changes.length || info.source === 'settings')) { clearTimeout(timer); timer = setTimeout(() => keepFocus(draw), 200); } });
  let timer = 0;
  return { draw, destroy() { off(); clearTimeout(timer); root.remove(); } };
}
