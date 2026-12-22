// AI tutor: a chat agent with tools over the knowledge base.
// Reading tools run directly; anything that changes notes is shown as a preview card
// that the user confirms (the model is told it is only a proposal).

import { pick, t as _t, T as _T, tn } from './i18n.js';
import * as S from './store.js';
import * as KB from './kb.js';
import * as AV from './aiview.js';
import { rememberQuestion } from './petSpeech.js';
import { chat, ensureReady, isPrivateText } from './ai.js';
import { h, icons, toast } from './ui.js';
import { deckPicker, undoToast } from './cardui.js';
import { esc, plain } from './markup.js';

const SYSTEM = () => pick(`Du bist der Lern-Tutor in Studymanabu, einer App für Notizen, ein unendliches Canvas und Karteikarten mit verteiltem Wiederholen.
- Antworte in der Sprache des Nutzers, klar und eher knapp. Nutze Markdown sparsam (Absätze, Listen, **fett**).
- Wenn es um die Notizen des Nutzers geht, lies sie zuerst mit den Werkzeugen, statt zu raten. Nenne Notizen, auf die du dich stützt, als [[Titel]].
- Änderungen (Notizen, Karteikarten, Canvas-Karten) schlägst du über die Werkzeuge vor. Sie erscheinen als Vorschau, die der Nutzer bestätigt. Sag nie, dass etwas schon gespeichert ist.
- Karteikarten-Syntax in Notizen: "Frage >> Antwort", "Begriff :: Definition" (beide Richtungen), Lückentext "Der {{Begriff}} ist ...". Eine Karte = eine Tatsache.
- Beim Abfragen: stelle eine Frage nach der anderen, warte auf die Antwort, bewerte sie fair und ergänze, was fehlt.
- Als privat markierte Notizen sind für dich unsichtbar; das ist Absicht.`,
`You are the study tutor in Studymanabu, an app for notes, an infinite canvas and flashcards with spaced repetition.
- Answer in the language of the user, clearly and rather briefly. Use Markdown sparingly (paragraphs, lists, **bold**).
- When it is about the user's notes, read them with the tools first instead of guessing. Name the notes you rely on as [[Title]].
- Suggest changes (notes, flashcards, canvas cards) through the tools. They appear as a preview that the user confirms. Never say that something has already been saved.
- Flashcard syntax in notes: "Question >> Answer", "Term :: Definition" (both directions), fill in the blank "The {{term}} is ...". One card = one fact.
- When quizzing: ask one question at a time, wait for the answer, judge it fairly and add what is missing.
- Notes marked as private are invisible to you; that is on purpose.`);

const noteSchema = () => ({ type: 'object', properties: { text: { type: 'string', description: pick('Text der Notiz (eine Zeile, Karteikarten-Syntax erlaubt)', 'Text of the note (one line, flashcard syntax allowed)') }, children: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] }, description: pick('Optionale Unterpunkte', 'Optional sub-items') } }, required: ['text'] });

const tools = () => [
  { name: 'see_context', description: pick('Was der Nutzer gerade offen hat: Dokument oder Canvas, Auswahl, sichtbare Notizen.', 'What the user has open right now: document or canvas, selection, visible notes.'), parameters: { type: 'object', properties: {} } },
  { name: 'list_documents', description: pick('Alle Dokumente und Canvas (Titel und ID).', 'All documents and canvases (title and ID).'), parameters: { type: 'object', properties: {} } },
  { name: 'search_notes', description: pick('Volltextsuche über alle Notizen. Liefert Treffer mit ID und Dokument.', 'Full-text search across all notes. Returns matches with ID and document.'), parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'read_note', description: pick('Liest eine Notiz oder ein Dokument mit allen Unterpunkten als Gliederung.', 'Reads a note or a document with all its sub-items as an outline.'), parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'read_board', description: pick('Liest ein Canvas: alle Karten mit Text und Position sowie die Pfeile zwischen ihnen.', 'Reads a canvas: all cards with text and position, and the arrows between them.'), parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'study_stats', description: pick('Wie viele Karteikarten fällig und neu sind, insgesamt oder für ein Dokument/Canvas.', 'How many flashcards are due and new, overall or for one document/canvas.'), parameters: { type: 'object', properties: { scope_id: { type: 'string' } } } },
  { name: 'propose_flashcards', description: pick('Schlägt Karteikarten vor, die unter einer Notiz/einem Dokument eingefügt werden. Der Nutzer wählt in einer Vorschau aus.', 'Suggests flashcards to be added under a note/document. The user chooses from a preview.'), parameters: { type: 'object', properties: { parent_id: { type: 'string', description: pick('ID der Notiz/des Dokuments, unter das die Karten kommen; leer = aktuelles Dokument', 'ID of the note/document the cards go under; empty = current document') }, cards: { type: 'array', items: { type: 'string', description: pick('Eine Karte in Karteikarten-Syntax', 'One card in flashcard syntax') } } }, required: ['cards'] } },
  { name: 'propose_notes', description: pick('Schlägt neue Notizen vor: entweder als neues Dokument (title angeben) oder unter einer bestehenden Notiz (parent_id).', 'Suggests new notes: either as a new document (give a title) or under an existing note (parent_id).'), parameters: { type: 'object', properties: { title: { type: 'string' }, parent_id: { type: 'string' }, notes: { type: 'array', items: noteSchema() } }, required: ['notes'] } },
  { name: 'propose_board_cards', description: pick('Schlägt Karten für ein Canvas vor (z. B. eine Mindmap). Optional mit Verbindungen: connections = Paare von Indizes in notes.', 'Suggests cards for a canvas (such as a mind map). Optionally with connections: connections = pairs of indices in notes.'), parameters: { type: 'object', properties: { board_id: { type: 'string', description: pick('leer = aktuelles Canvas', 'empty = current canvas') }, notes: { type: 'array', items: noteSchema() }, connections: { type: 'array', items: { type: 'array', items: { type: 'integer' } } } }, required: ['notes'] } },
  { name: 'open', description: pick('Öffnet ein Dokument, eine Notiz oder ein Canvas für den Nutzer.', 'Opens a document, a note or a canvas for the user.'), parameters: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
];

const CHIPS = [
  ['Frag mich ab', 'Frag mich zu dem ab, was ich gerade offen habe. Eine Frage nach der anderen.'],
  ['Zusammenfassen', 'Fasse zusammen, was ich gerade offen habe, mit den wichtigsten Punkten.'],
  ['Karteikarten', 'Schlage gute Karteikarten zu dem vor, was ich gerade offen habe.'],
  ['Lücken finden', 'Welche wichtigen Aspekte fehlen in meinen Notizen zu diesem Thema? Schlage Ergänzungen vor.'],
  ['Als Mindmap', 'Mach aus dem, was ich gerade offen habe, eine Mindmap auf einem Canvas.'],
];

export function createTutor(app) {
  const panel = document.getElementById('tutor');
  let messages = [];           // neutral format, sent to the server. A new conversation is a new array.
  const given = AV.record();   // what the AI has been shown in this conversation
  let busy = false;
  let notes = [];              // decisions on preview cards, told to the model with the next message
  let log, input, ctxLabel;

  function build() {
    panel.innerHTML = '';
    ctxLabel = h('span', { class: 'ctx' });
    const head = h('div', { class: 'tutor-head' }, h('span', { html: icons.spark }), _t('KI-Tutor'), ctxLabel,
      h('button', { class: 'icon-btn', title: _t('Neues Gespräch'), html: icons.plus, onclick: reset }),
      h('button', { class: 'icon-btn', title: _t('Schließen (Strg+J)'), onclick: close }, '✕'));
    log = h('div', { class: 'tutor-log' });
    log.addEventListener('click', (e) => {
      const a = e.target.closest('a.ref');
      if (!a) return;
      const id = KB.resolveTitle(a.dataset.title || a.textContent);
      if (id) app.open(id, { asDoc: !!S.nodes.get(id)?.parent }); else toast(_t('Keine Notiz mit diesem Titel gefunden'));
    });
    const chips = h('div', { class: 'tutor-chips' }, CHIPS.map((x) => x.map((de) => _t(de))).map(([l, q]) => h('button', { class: 'chip', onclick: () => ask(() => AV.unlessPrivate(app.context().id, q)) }, l)));
    input = h('textarea', { rows: 1, placeholder: _t('Frage stellen … (Enter senden, Umschalt+Enter neue Zeile)') });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); } });
    input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(160, input.scrollHeight) + 'px'; });
    const sendBtn = h('button', { class: 'btn primary', onclick: () => send(input.value) }, _t('Senden'));
    panel.append(head, log, chips, h('div', { class: 'tutor-input' }, input, sendBtn));
    if (!messages.length) welcome();
  }
  function welcome() {
    log.append(h('div', { class: 'msg ai', html: md(_t('Ich kenne deine Notizen, Canvas und Karteikarten. Frag mich etwas, lass dich abfragen oder lass mich Karten und Mindmaps vorschlagen. Änderungen zeige ich dir immer erst als Vorschau.')) }));
  }
  function updateCtx() { const c = app.context(); ctxLabel.textContent = c.id && KB.isPrivate(c.id) ? '· ' + _t('privat, die KI sieht das nicht') : c.title ? '· ' + c.title : ''; }
  addEventListener('hashchange', () => { if (log && !panel.hidden) setTimeout(updateCtx); });
  S.onChange((info) => { if (log && !panel.hidden && info.changes.some((c) => c.t === 'n' && c.before?.private !== c.after?.private)) updateCtx(); });
  function open() { if (!log) build(); panel.hidden = false; mark(); updateCtx(); setTimeout(() => input.focus()); }
  function close() { panel.hidden = true; mark(); }
  function mark() { const b = document.getElementById('tutorBtn'); b?.classList.toggle('on', !panel.hidden); b?.setAttribute('aria-pressed', String(!panel.hidden)); }
  function toggle() { panel.hidden ? open() : close(); }
  function forget() { messages = []; notes = []; given.reset(); }
  function reset() { forget(); log.innerHTML = ''; welcome(); }
  /** Something from this conversation is private now: the AI must not get any of it again, not even its own answers about it. */
  function forgetPrivate() {
    if (!given.stale()) return false;
    forget();
    log.append(h('div', { class: 'msg tool' }, _t('Etwas aus diesem Gespräch ist jetzt privat. Die KI bekommt deshalb nichts davon noch einmal und fängt neu an.')));
    return true;
  }

  /** Typed by the user. */
  async function send(text) {
    text = (text || '').trim();
    if (!text || !(await start(() => text))) return;
    rememberQuestion(text, app.context().id);
  }
  /**
   * Asks about something that is already written. `build` returns the question with its text from aiview.js,
   * or null when that text is private. It runs again right before sending, because that can take a moment.
   */
  const ask = (build) => (build() == null ? isPrivateText() : start(build, true));

  async function start(build, keep = false) {
    if (busy) { open(); toast(_t('Die KI antwortet noch. Bitte warte kurz.')); return false; }
    busy = true;
    try {
      if (!(await ensureReady(app))) return false;
      open();
      forgetPrivate();
      const text = given.run(build);
      if (text == null) { isPrivateText(); return false; }
      if (!keep) { input.value = ''; input.style.height = 'auto'; }
      given.run(() => say(text));
      await run();
      return true;
    } finally { busy = false; }
  }
  function say(text) {
    log.append(h('div', { class: 'msg user' }, text));
    const c = app.context();
    const prefix = messages.length ? '' : `[${pick('Kontext', 'Context')}: ${c.kind === 'board' ? _t('Canvas') : c.kind === 'doc' ? _t('Dokument') : c.kind || _t('Start')} „${c.id ? AV.title(c.id) : c.title || '-'}" (id ${c.id && !KB.isPrivate(c.id) ? c.id : '-'})]\n`;
    const told = notes.length ? `[${pick('Seit der letzten Nachricht', 'Since the last message')}: ${notes.join(' ')}]
` : '';
    notes = [];
    messages.push({ role: 'user', text: prefix + told + text });
  }

  async function run() {
    const talk = messages, before = talk.length - 1;
    const typing = h('div', { class: 'msg tool' }, h('span', { class: 'typing' }, h('i'), h('i'), h('i')));
    log.append(typing); scroll();
    try {
      for (let step = 0; step < 12; step++) {
        if (forgetPrivate()) { log.append(h('div', { class: 'msg err' }, _t('Bitte frag noch einmal.'))); break; }
        const res = await chat({ system: SYSTEM(), messages: talk, tools: tools(), maxTokens: 16000 });
        if (messages !== talk) break; // "New conversation" was clicked in the meantime
        messages.push({ role: 'assistant', text: res.text || '', toolCalls: res.toolCalls || [], raw: res.raw || undefined });
        if (res.text) log.insertBefore(h('div', { class: 'msg ai', html: md(res.text) }), typing);
        if (!res.toolCalls?.length) break;
        const results = [];
        for (const call of res.toolCalls) {
          log.insertBefore(h('div', { class: 'msg tool' }, '› ' + toolLabel(call)), typing);
          let out;
          try { out = given.run(() => runTool(call, typing)); } catch (e) { out = { error: e.message }; }
          results.push({ id: call.id, content: typeof out === 'string' ? out : JSON.stringify(out), isError: !!out?.error });
        }
        messages.push({ role: 'tool', results });
        scroll();
      }
    } catch (e) {
      if (messages === talk) log.insertBefore(h('div', { class: 'msg err' }, e.message), typing);
      // Take back the whole failed turn. A tool call without its result would make every further request fail.
      talk.length = before;
    } finally {
      typing.remove();
      scroll();
    }
  }
  const scroll = () => { log.scrollTop = log.scrollHeight; };

  function toolLabel(c) {
    const i = c.input || {};
    return ({
      see_context: _t('schaut, was offen ist'), list_documents: _t('listet Dokumente'), search_notes: _T`sucht „${i.query || ''}"`,
      read_note: _T`liest „${KB.titleOf(i.id)}"`, read_board: _T`liest Canvas „${KB.titleOf(i.id)}"`, study_stats: _t('prüft Lernstand'),
      propose_flashcards: _t('schlägt Karteikarten vor'), propose_notes: _t('schlägt Notizen vor'), propose_board_cards: _t('schlägt Canvas-Karten vor'), open: _T`öffnet „${KB.titleOf(i.id)}"`,
    })[c.name] || c.name;
  }

  // ---------- tools ----------
  function runTool(call, before) {
    const i = call.input || {};
    const c = app.context();
    switch (call.name) {
      case 'see_context': return AV.context(c);
      case 'list_documents': return AV.listDocuments();
      case 'search_notes': return AV.search(i.query);
      case 'read_note': return AV.readNote(i.id);
      case 'read_board': return AV.readBoard(i.id || (c.kind === 'board' ? c.id : null));
      case 'study_stats': {
        const q = KB.studyQueue(Date.now(), i.scope_id || null);
        return { due: q.due.length, new: q.fresh.length, total_cards: S.cards.size };
      }
      case 'open': if (S.nodes.get(i.id)) { app.open(i.id, { asDoc: !!S.nodes.get(i.id).parent && S.nodes.get(i.id).kind !== 'board' }); return pick('geöffnet', 'opened'); } return { error: pick('Unbekannte ID', 'Unknown ID') };
      case 'propose_flashcards': {
        const parent = i.parent_id && S.nodes.get(i.parent_id) ? i.parent_id : (c.kind === 'doc' ? c.id : null);
        const cards = (i.cards || []).map(String).filter((t) => t.trim());
        if (!cards.length) return { error: pick('Keine Karten übergeben.', 'No cards were passed.') };
        const decks = deckPicker({ allowNone: !!parent });
        actionCard(before, tn('{n} Karteikarte', '{n} Karteikarten', cards.length) + (parent ? _T` unter „${AV.title(parent)}"` : ''), cards.map((t) => ({ text: t })), (chosen) => {
          if (decks.missing()) { toast(_t('Bitte einen Namen für den Stapel eingeben'), { error: true }); decks.focus(); return null; }
          S.tx(() => {
            // without a note to put them under, the cards live in the deck itself
            const deck = decks.value() || undefined;
            const target = parent || deck;
            for (const x of chosen) S.putNode(S.uid(), { parent: target, pos: S.posAfter(target, undefined), text: x.text, ai: true, card: true, deck: parent ? deck : undefined });
          });
          return tn('{n} Karte gespeichert', '{n} Karten gespeichert', chosen.length);
        }, h('div', { class: 'field' }, h('span', {}, pick('Stapel', 'Deck')), decks.el));
        return pick('Vorschau angezeigt. Der Nutzer entscheidet, welche Karten gespeichert werden.', 'Preview shown. The user decides which cards are saved.');
      }
      case 'propose_notes': {
        const notes = (i.notes || []).filter((n) => n?.text);
        if (!notes.length) return { error: pick('Keine Notizen übergeben.', 'No notes were passed.') };
        const parent = i.parent_id && S.nodes.get(i.parent_id) ? i.parent_id : null;
        const label = parent ? tn('{n} Notiz unter „{x}“', '{n} Notizen unter „{x}“', notes.length, { x: AV.title(parent) }) : _T`Neues Dokument „${i.title || _t('Notizen vom Tutor')}"`;
        actionCard(before, label, notes, (chosen) => {
          let target = parent;
          S.tx(() => {
            if (!target) { target = S.uid(); S.putNode(target, { parent: null, pos: S.posAfter(null, undefined), text: i.title || _t('Notizen vom Tutor') }); }
            for (const n of chosen) {
              const id = S.uid(); S.putNode(id, { parent: target, pos: S.posAfter(target, undefined), text: n.text, ai: true });
              for (const k of n.children || []) if (k?.text) S.putNode(S.uid(), { parent: id, pos: S.posAfter(id, undefined), text: k.text, ai: true });
            }
          });
          if (!parent) app.open(target);
          return _t('gespeichert');
        });
        return pick('Vorschau angezeigt. Der Nutzer bestätigt oder verwirft.', 'Preview shown. The user confirms or discards it.');
      }
      case 'propose_board_cards': {
        const notes = (i.notes || []).filter((n) => n?.text);
        if (!notes.length) return { error: pick('Keine Karten übergeben.', 'No cards were passed.') };
        let boardId = i.board_id && S.nodes.get(i.board_id)?.kind === 'board' ? i.board_id : (c.kind === 'board' ? c.id : null);
        actionCard(before, tn('{n} Karte', '{n} Karten', notes.length) + ' ' + (boardId ? _T`auf „${AV.title(boardId)}"` : _t('auf einem neuen Canvas')), notes, (chosen) => {
          const idxMap = new Map(chosen.map((n) => [notes.indexOf(n), n]));
          S.tx(() => {
            if (!boardId) { boardId = S.uid(); S.putNode(boardId, { parent: null, pos: S.posAfter(null, undefined), text: _t('Canvas vom Tutor'), kind: 'board' }); }
            const existing = S.itemsOf(boardId).filter((it) => it.type !== 'arrow');
            const x0 = existing.length ? Math.max(...existing.map((it) => it.x + (it.w || 0))) + 200 : 0;
            const y0 = existing.length ? Math.min(...existing.map((it) => it.y)) : 0;
            const layout = radialLayout(notes.length, i.connections || []);
            const itemIds = new Map();
            let z = existing.reduce((m, it) => Math.max(m, it.z || 0), 0);
            for (const [k, n] of idxMap) {
              const nid = S.uid(); S.putNode(nid, { parent: boardId, pos: S.posAfter(boardId, undefined), text: n.text, ai: true });
              for (const ch of n.children || []) if (ch?.text) S.putNode(S.uid(), { parent: nid, pos: S.posAfter(nid, undefined), text: ch.text, ai: true });
              const iid = S.uid(); itemIds.set(k, iid);
              S.putItem(iid, { board: boardId, type: 'note', node: nid, x: x0 + layout[k][0], y: y0 + layout[k][1], w: 240, h: 64, z: ++z });
            }
            for (const [a, b] of i.connections || []) {
              if (itemIds.has(a) && itemIds.has(b)) S.putItem(S.uid(), { board: boardId, type: 'arrow', from: itemIds.get(a), to: itemIds.get(b), color: 'ink', size: 2, z: ++z });
            }
          });
          app.open(boardId);
          return _t('gespeichert');
        });
        return pick('Vorschau angezeigt. Der Nutzer bestätigt oder verwirft.', 'Preview shown. The user confirms or discards it.');
      }
    }
    return { error: pick('Unbekanntes Werkzeug', 'Unknown tool') };
  }

  /** A preview card with checkboxes; `apply(chosen)` runs when the user confirms and returns null to stay open. */
  function actionCard(before, title, entries, apply, extra = null) {
    const rows = entries.map((e) => ({ e, keep: true }));
    const card = h('div', { class: 'action-card' }, h('h5', {}, title));
    const pv = h('div', { class: 'pv' });
    for (const r of rows) {
      pv.append(h('label', {}, h('input', { type: 'checkbox', checked: true, onchange: (ev) => { r.keep = ev.target.checked; } }),
        h('span', {}, plain(r.e.text), r.e.children?.length ? h('small', { style: { display: 'block', color: 'var(--ink-3)' } }, r.e.children.map((k) => '· ' + plain(k.text || '')).join('  ')) : null)));
    }
    const status = h('small', { style: { color: 'var(--ink-3)', marginRight: 'auto' } });
    const okBtn = h('button', { class: 'btn primary', onclick: () => {
      const chosen = rows.filter((r) => r.keep).map((r) => r.e);
      if (!chosen.length) return;
      const msg = apply(chosen);
      if (msg == null) return;
      card.classList.add('done'); okBtn.disabled = noBtn.disabled = true; status.textContent = '✓ ' + msg;
      notes.push(pick(`Vorschlag „${title}“ übernommen (${chosen.length} von ${entries.length}).`, `Suggestion “${title}” accepted (${chosen.length} of ${entries.length}).`));
      undoToast(_t('Übernommen'));
    } }, _t('Übernehmen'));
    const noBtn = h('button', { class: 'btn ghost', onclick: () => { card.classList.add('done'); okBtn.disabled = noBtn.disabled = true; status.textContent = _t('Verworfen'); notes.push(pick(`Vorschlag „${title}“ verworfen.`, `Suggestion “${title}” discarded.`)); } }, _t('Verwerfen'));
    card.append(pv, ...(extra ? [extra] : []), h('div', { class: 'row' }, status, noBtn, okBtn));
    log.insertBefore(card, before);
  }

  return { open, close, toggle, ask, get busy() { return busy; } };
}

/** Positions for a small mind map: node 0 in the centre if it connects to many, else a grid. */
function radialLayout(n, connections) {
  const deg = new Array(n).fill(0);
  for (const [a, b] of connections) { if (a < n) deg[a]++; if (b < n) deg[b]++; }
  const hub = deg.indexOf(Math.max(...deg));
  const pos = new Array(n);
  if (connections.length && deg[hub] >= 2) {
    pos[hub] = [0, 0];
    const others = [...Array(n).keys()].filter((k) => k !== hub);
    const r = Math.max(360, others.length * 60);
    others.forEach((k, j) => { const a = (j / others.length) * Math.PI * 2 - Math.PI / 2; pos[k] = [Math.cos(a) * r * 1.3, Math.sin(a) * r * 0.8]; });
  } else {
    const cols = Math.ceil(Math.sqrt(n));
    for (let k = 0; k < n; k++) pos[k] = [(k % cols) * 290, Math.floor(k / cols) * 150];
  }
  return pos;
}

/** Tiny Markdown subset -> HTML (escaped first). */
export function md(text) {
  const lines = esc(text).split('\n');
  let html = '', list = null;
  const inline = (s) => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|\W)\*([^*\n]+)\*(?=\W|$)/g, '$1<i>$2</i>')
    .replace(/\[\[([^\]]+)\]\]/g, (_, t) => `<a class="ref" data-title="${t}">${t}</a>`);
  for (const raw of lines) {
    const l = raw.trimEnd();
    const li = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l);
    if (li) { const tag = /^\s*\d/.test(l) ? 'ol' : 'ul'; if (list !== tag) { if (list) html += `</${list}>`; html += `<${tag}>`; list = tag; } html += `<li>${inline(li[1])}</li>`; continue; }
    if (list) { html += `</${list}>`; list = null; }
    const hd = /^#{1,4}\s+(.*)$/.exec(l);
    if (hd) { html += `<h4>${inline(hd[1])}</h4>`; continue; }
    if (l.trim()) html += `<p>${inline(l)}</p>`;
  }
  if (list) html += `</${list}>`;
  return html;
}
