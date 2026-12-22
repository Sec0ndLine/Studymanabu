import { t as _t, T as _T, tn } from './i18n.js';
import {answerMini,stopStudy,enterStudy,activeMini,reviewSubject} from './miniTime.js'
import {mood,xp,form} from '../werkstatt/progress.js'
import {counter} from '../werkstatt/counter.js'
import {zeichne} from '../werkstatt/life.js'
import {shine} from '../werkstatt/prism.js'
import {animus} from '../werkstatt/animus.js'
import {mnemonic} from './mnemonic.js'
import {picture,hint,indexOfWord,context} from './picture.js'
import words,{legacy,original436} from './words.js'
// Flashcard study session: due cards first, then new cards up to the daily limit.

import * as S from './store.js';
import * as KB from './kb.js';
import * as AV from './aiview.js';
import { schedule, preview, RATING_NAMES } from './fsrs.js';
import { cardFaces } from './cards.js';
import { render as renderMarkup, plain } from './markup.js';
import { h, menu } from './ui.js';
import { cardMenuItems } from './cardui.js';
import { today } from './flashcards.js';
import { scopeName } from './homes.js';
import { holeBadge } from './holebadge.js';
import { shortWord } from './dayhole.js';
import { pauseOn, pauseHelper } from './pauseHelper.js';
import { cardMotion } from './cardMotion.js';
import { growBar, rollNumber } from './motion.js';

export function mountReview(view, scope, app) {
  const root = h('div', { class: 'review' });
  view.append(root);
  let current = null, revealed = false, shownAt = 0, turnedAt = 0, revealFn = null;
  let ember = null;
  const hole = holeBadge(), motion = cardMotion(view);
  const grades = []; // every rating of this round, for the piles at its end
  let rated = null; // set while the next card is drawn because of a rating
  const pause = pauseOn() ? pauseHelper({ root, view, redraw: () => draw() }) : null;
  // The back of the active card reacts to every answer, so it lives as long as the session.
  function liveCard(pet) {
    if (ember?.seed !== pet.seed) {
      ember?.view.stop();
      const canvas = h('canvas', { class: 'liveCard', width: 240, height: 360, 'aria-hidden': 'true' });
      ember = { seed: pet.seed, canvas, view: shine(canvas, pet) };
    }
    ember.view.mood(mood(S.settings['miniXP:' + pet.seed] || pet.record));
    return ember.canvas;
  }
  // EP of the active Mini as they are stored, and what this round has added.
  const points = (pet) => xp({ record: S.settings['miniXP:' + pet.seed] || pet.record });
  let meter = null;
  function epLine(pet) {
    if (meter?.seed !== pet.seed) { meter?.view.stop(); meter = { seed: pet.seed, from: points(pet), view: counter(points(pet)) }; }
    return meter;
  }
  function epRound(pet) {
    const view = counter(meter.from, { art: zeichne(pet, form(pet)) }), now = points(pet);
    const el = h('div', { class: 'epRound' }, view.el, h('p', {}, _T`${pet.name} bekommt ${now - meter.from} EP für diese Runde.`));
    requestAnimationFrame(() => view.to(now, 350));
    meter = null;
    return el;
  }
  let doneCount = 0, wasResting = false, lastGrade = 0, studyView, wasDone = null;
  const skipped = new Set();
  // scope: null (everything), a document/deck/folder id, KB.NO_DECK, "exam:<id>" (an exam's documents) or "_new" (only new cards)
  const newOnly = scope === '_new';
  if (newOnly) scope = null;
  const scopeTitle = !scope ? '' : scope === KB.NO_DECK ? _t('Ohne Stapel') : scopeName(scope) ? scopeName(scope) : scope.startsWith('exam:') ? ((S.settings.exams || []).find((e) => e && e.id === scope.slice(5))?.name || _t('Prüfung')) : KB.titleOf(scope);

  const opts = () => ({ retention: Number(S.settings.retention ?? 0.9) });

  function nextCard() {
    const now = Date.now();
    const { due, fresh } = KB.studyQueue(now, scope);
    const left = Math.max(0, Number(S.settings.newPerDay ?? 20) - KB.newIntroducedToday(now));
    const pool = newOnly ? [] : due.filter((c) => !skipped.has(c.id));
    const f = fresh.filter((c) => !skipped.has(c.id));
    const pos = S.settings.newCardPos || 'mix';
    // new cards: at the end (default queue), at the front, or mixed in every third card
    const takeNew = left > 0 && f.length && (!pool.length || pos === 'first' || (pos === 'mix' && doneCount % 3 === 2));
    if (takeNew) return { card: f[0], due: pool.length, fresh: Math.min(fresh.length, left) };
    if (pool.length) return { card: pool[0], due: due.length, fresh: Math.min(fresh.length, left) };
    if (newOnly) return { card: null, due: 0, fresh: 0, upcoming: left > 0 ? 0 : fresh.length };
    // learning steps due in the next minutes: show them early rather than ending the session
    const soon = (scope ? KB.cardsIn(scope) : [...S.cards.values()]).filter((c) => !c.suspended && !KB.isPausedDoc(c.node) && (c.state === 'learning' || c.state === 'relearning') && c.due <= now + 20 * 60000 && !skipped.has(c.id)).sort((a, b) => a.due - b.due);
    if (soon.length) return { card: soon[0], due: 0, fresh: 0 };
    return { card: null, due: 0, fresh: 0, upcoming: fresh.length };
  }

  function draw() {
    root.innerHTML = '';
    if (pause?.ruht()) { studyView?.stop(); current = null; revealed = false; stopStudy(); wasResting = true; pause.raum(); return; }
    const q = nextCard();
    const t = today();
    const pct = t.goal ? Math.min(100, Math.round(t.studied / t.goal * 100)) : t.studied ? 100 : 0;
    const stats = h('div', { class: 'review-stats' },
      h('div', { class: 'stat goal' }, h('b', {}, `${t.studied} / ${t.goal}`), h('span', {}, t.done ? _t('Tagesziel erreicht') : _t('Tagesziel')), h('div', { class: 'bar' }, h('i', { style: { width: pct + '%' } }))),
      h('div', { class: 'stat' }, h('b', {}, String(q.due)), h('span', {}, _t('fällig'))),
      h('div', { class: 'stat' }, h('b', {}, String(q.fresh)), h('span', {}, _t('neu heute'))),
      h('div', { class: 'stat' }, h('b', {}, String(doneCount)), h('span', {}, _t('in dieser Sitzung'))));
    root.append(h('div', { class: 'scope' }, h('button', { class: 'btn ghost', onclick: () => { location.hash = '#/cards'; } }, _t('← Übersicht')),
      scope ? h('span', {}, _t('Nur aus: '), h('b', {}, scopeTitle)) : newOnly ? h('span', {}, h('b', {}, _t('Nur neue Karten'))) : null,
      scope || newOnly ? h('button', { class: 'btn ghost', onclick: () => app.review(null) }, _t('Alle Karten')) : null, hole?.el, q.card ? pause?.kopf : null));
      root.append(stats);
      growBar(stats.querySelector('.bar i'), 'review:goal', pct);
      stats.querySelectorAll('.stat > b').forEach((b, i) => rollNumber(b, 'review:' + i, [t.studied, q.due, q.fresh, doneCount][i]));
      studyView?.stop();
      studyView=animus.study(stats,S.settings['inseln:v1'],doneCount,lastGrade,wasDone===false&&t.done);
      const pet=activeMini()
      if(pet&&!S.settings['inseln:v1'].hideStudyPet){
        const ep=epLine(pet).view
        stats.append(h('a',{href:'#/inseln',class:'miniLevel'},liveCard(pet),h('span',{class:'miniName'},pet.name,ep.el)))
        if(q.card)ep.to(points(pet),80)
      }
      wasDone=t.done;
    current = q.card;
    reviewSubject(current?.node)
    revealed = false;
    if (!current) {
      stopStudy()
      const sk = t.streak;
      let round = null;
      if (meter && pet && points(pet) > meter.from) { stats.querySelector('.miniLevel')?.remove(); meter.view.stop(); round = epRound(pet); }
      root.append(h('div', { class: 'review-done' },
        h('h2', {}, doneCount ? (t.done ? _t('Tagesziel geschafft') : _t('Geschafft für jetzt')) : _t('Nichts fällig')),
        grades.length ? motion.finish(grades, gradeNames(), !!rated) : null, round,
        h('p', {}, doneCount ? `${tn('{n} Karte geübt.', '{n} Karten geübt.', doneCount)} ${_t('Die nächsten Karten erscheinen, wenn ihr Termin gekommen ist.')}`
          : S.cards.size ? _t('Alle Karten sind für heute erledigt.') : _t('Noch keine Karteikarten. Unter Karteikarten › Stapel legst du die ersten an.')),
        sk.current ? h('p', {}, '🔥 ' + tn('{n} Tag Serie', '{n} Tage Serie', sk.current) + (sk.goalHitToday ? _t(' · heute gesichert') : ' · ' + tn('noch {n} Karte bis zur Serie', 'noch {n} Karten bis zur Serie', Math.max(0, t.streakGoal - t.studied)))) : null,
        q.upcoming ? h('p', {}, tn('{n} neue Karte wartet. Das Tageslimit lässt sich in den Einstellungen ändern.', '{n} neue Karten warten. Das Tageslimit lässt sich in den Einstellungen ändern.', q.upcoming)) : null,
        h('div', { class: 'fc-actions' },
          h('button', { class: 'btn primary', onclick: () => { location.hash = '#/cards'; } }, _t('Zur Übersicht')),
          (scope || newOnly) && t.due ? h('button', { class: 'btn', onclick: () => app.review(null) }, _T`Weiter mit allen · ${t.due} fällig`) : null,
          !scope && !newOnly && t.freshAvail ? h('button', { class: 'btn', onclick: () => app.review('_new') }, _T`${t.freshAvail} neue lernen`) : null)));
      return;
    }
    const node = S.nodes.get(current.node);
    const kids = S.childrenOf(node.id).map((id) => S.nodes.get(id)?.text || '');
    const faces = cardFaces(node, current, kids);
    if (!faces) { skipped.add(current.id); draw(); return; }
    shownAt = Date.now();
    // cards written in a deck show exactly what was typed, so ">>" is no arrow there
    const md = { resolve: KB.resolveTitle, cards: node.cardType ? 'raw' : true };
    const deck = S.nodes.get(node.deck);
    const ctx = [deck, ...S.ancestors(node.id)].filter(Boolean).map((a) => plain(a.text || '').slice(0, 40)).filter(Boolean).join(' › ');
    const openMenu = (x, y) => menu(x, y, cardMenuItems(app, S.cards.get(current.id), draw));
    const card = h('div', { class: 'fc', oncontextmenu: (e) => { e.preventDefault(); openMenu(e.clientX, e.clientY); } },
      h('button', { class: 'icon-btn fc-more', title: _t('Bearbeiten, verschieben, löschen'), 'aria-label': _t('Karte bearbeiten, verschieben oder löschen'), onclick: (e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu(r.right - 200, r.bottom + 4); } }, '⋯'),
      h('div', { class: 'fc-ctx' }, ctx || KB.titleOf(node.id), current.state === 'new' ? _t(' · neu') : ''),
      h('div', { class: 'fc-front', html: renderMarkup(faces.front, md) }));
    const back = h('div', { class: 'fc-back', hidden: true });
    if (faces.cloze) back.innerHTML = renderMarkup(faces.back, md);
    else if (faces.list) back.append(h('ul', {}, faces.list.map((t) => h('li', { html: renderMarkup(t, md) }))));
    else back.innerHTML = renderMarkup(faces.back, md);
    const index=indexOfWord(node)
    if(index>=0 && current.kind==='f'){
      if(context(index))card.append(h('small',{},context(index)))
      const [,r,m,...examples]=words[index]
      const base=[r,m,...examples].join('\n')
      const previous=[r,original436,...examples].join('\n')
      const original=faces.back.startsWith(base+'\n')||(index===435&&faces.back.startsWith(previous+'\n'))
      const oldText=faces.back.slice((index===435 && faces.back.startsWith(previous)?previous:base).length+1)
      if(original && (oldText.startsWith('Stell dir „')&&oldText.includes('Lass darin diese Bilder') ||oldText===hint(index)||oldText===node.initialMemo||oldText===legacy[index])){
        back.innerHTML=renderMarkup(base,md)
      }
      back.prepend(picture(index),h('p',{},hint(index)))
    }
    if(index<0)back.append(mnemonic(current,app));
    card.append(back);
    // What lies below: nothing on the last card, one or two edges before.
    const below = Math.min(2, Math.max(0, q.due + q.fresh - 1));
    root.append(pause ? card : h('div', { class: 'fcDeck' }, Array.from({ length: below }, () => h('i', { class: 'fcPile', 'aria-hidden': 'true' })), card));
    const actions = h('div', { class: 'fc-actions' });
    root.append(actions);
    if (wasResting) { wasResting = false; enterStudy('review', scope); }
    const showBtn = h('button', { class: 'btn primary', onclick: reveal }, _t('Antwort zeigen '), h('kbd', {}, _t('Leertaste')));
    actions.append(showBtn);
    if (!KB.homeDeck(node.id)) actions.append(h('button', { class: 'btn ghost', onclick: () => app.open(node.id, { asDoc: !!node.parent }) }, _t('Notiz öffnen')));
    actions.append(h('button', { class: 'btn ghost', title: _t('KI erklärt diese Karte'), onclick: () => { const id = current.id; app.tutor.ask(() => { const c = AV.cardText(id); return c && _T`Erkläre mir diese Karteikarte und warum die Antwort stimmt:\n\nFrage: ${c.front}\nAntwort: ${c.back}`; }); } }, _t('Erklären')));
    pause?.zeige(card, actions);

    function reveal() {
      if (revealed) return;
      revealed = true; turnedAt = performance.now();
      studyView?.play('act',12);
      const front = card.cloneNode(true); front.h = card.offsetHeight;
      back.hidden = false;
      actions.innerHTML = '';
      const pv = preview(current, Date.now(), opts());
      for (const g of [1, 2, 3, 4]) {
        actions.append(h('button', { class: `rate r${g}`, onclick: (e) => { if (!e.detail || performance.now() - turnedAt > 300) rate(g); } }, // the second click of a double click on "Show answer" is no rating
          h('span', {}, gradeNames()[g] + ` (${g})`),
          h('small', {}, pv[g].label)));
      }
      motion.flip(card, front, actions);
    }
    revealFn = reveal;
  }

  const gradeNames = () => ({ 1: _t('Nochmal'), 2: _t('Schwer'), 3: _t('Gut'), 4: _t('Leicht') });
  /** The Mini holds the card or stands in front of it: then it is its scene. */
  const taken = () => root.classList.contains('pz-zu') || pause?.ruht();
  function rate(g) {
    if (!current || !revealed) return;
    const c = S.cards.get(current.id);
    if (!c || c.reps !== current.reps) { draw(); return; } // deleted or already rated in another window
    motion.stop(); hole?.stop();
    const from = motion.lift(root.querySelector('.fc'));
    const front = root.querySelector('.fc-front'), place = front?.getBoundingClientRect(), asked = shortWord(front?.textContent);
    const next = schedule(c, g, Date.now(), opts());
    S.tx(() => {
      S.putCard(c.id, next);
      S.addReview(c.id, g, { ms: Date.now() - shownAt, rating: RATING_NAMES[g] });
    }, { undo: false });
    answerMini(g,c.id,next);
    lastGrade=g;
    doneCount++; grades.push(g);
    pause?.bewertet(g);
    rated = { g };
    try { draw(); } finally { rated = null; }
    if (!taken()) {
      const card = root.querySelector('.fc');
      if (!(hole && g >= 3)) motion.leave(from, g, next.due - next.last, card); // the hole takes the question instead
      motion.rise(card);
    }
    if (g >= 3) hole?.swallow(place, asked); else hole?.update();
  }

  function onKey(e) {
    if (!root.isConnected) return;
    // A held key must not turn and rate one card after the other.
    if (e.repeat && (e.key === ' ' || e.key === 'Enter' || /^[1-4]$/.test(e.key))) { if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) e.preventDefault(); return; }
    const a = document.activeElement;
    if (a && (a.closest('details,button:not(.rate)') || a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    if (document.querySelector('.modal-back')) return;
    if (pause && (current || pause.ruht()) && pause.taste(e)) return;
    if (!current) return;
    if ((e.key === ' ' || e.key === 'Enter') && !revealed) { e.preventDefault(); revealFn?.(); return; }
    if (revealed && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); rate(Number(e.key)); return; }
    if (revealed && e.key === ' ') { e.preventDefault(); rate(3); }
  }
  document.addEventListener('keydown', onKey);
  draw();
  return { destroy() { motion.stop(); hole?.stop(); pause?.destroy(); meter?.view.stop(); studyView?.stop(); ember?.view.stop(); document.removeEventListener('keydown', onKey); root.remove(); } };
}

// Recognise unedited hints in the first version without replacing custom notes.
