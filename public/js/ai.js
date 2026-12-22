// Browser side of the AI features: calling the server gateway and the AI flashcard dialog.

import { loc, pick, pick as _p, t as _t, T as _T, tn } from './i18n.js';
import { api, coreText } from './net.js';
import * as S from './store.js';
import * as KB from './kb.js';
import * as AV from './aiview.js';
import { h, modal, toast } from './ui.js';
import { plain, esc } from './markup.js';
import { deckPicker, undoToast } from './cardui.js';

let configCache = null;
export async function getConfig(force = false) {
  if (configCache && !force) return configCache;
  const res = await api('/api/ai/config');
  configCache = await res.json();
  return configCache;
}
export async function setConfig(patch) {
  const res = await api('/api/ai/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
  const data = await res.json();
  if (!res.ok) { toast(data.error || _T`Fehler ${res.status}`, { error: true }); return getConfig(true); }
  configCache = data;
  return configCache;
}
export async function chat(payload) {
  const res = await api('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const data = await res.json().catch(() => ({ error: _T`Server antwortete ${res.status}` }));
  if (!res.ok || data.error) throw new Error(data.error || _T`Fehler ${res.status}`);
  if (data.stop === 'refusal') data.text = coreText(data.text);
  return data;
}

/** Make sure AI is configured; otherwise explain and open settings. */
export async function ensureReady(app) {
  const c = await getConfig(true);
  if (c.ready) return true;
  toast(c.enabled ? _t('Die KI ist noch nicht eingerichtet: Anbieter, Modell und ggf. Schlüssel eintragen.') : _t('KI-Funktionen sind ausgeschaltet.'), { error: true, action: { label: _t('Einstellungen'), run: () => app.settings('ai') } });
  return false;
}

// ---------- AI flashcards ----------
const resultCache = new Map();
const hashStr = (s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) >>> 0; return x.toString(36); };

/** Collect the source text for card generation. */
function collectSource(src) {
  if (KB.isPrivate(src.nodeId || src.boardId)) return null;
  if (src.nodeId) {
    return { title: KB.titleOf(src.nodeId), text: AV.noteText(src.nodeId, 60000), target: { kind: 'node', id: src.nodeId } };
  }
  if (src.boardId) {
    let items = S.itemsOf(src.boardId).filter((it) => it.type === 'note' || it.type === 'sticky' || it.type === 'text');
    if (src.itemIds?.length) { const set = new Set(src.itemIds); items = items.filter((it) => set.has(it.id)); }
    if (items.length && items.every(AV.itemHidden)) return null;
    return { title: KB.titleOf(src.boardId), text: AV.boardText(items), target: { kind: 'board', id: src.boardId, items: items.map((i) => i.id) } };
  }
  return null;
}

const DETAIL = {
  overview: { label: 'Überblick', hint: 'wenige Karten zu den Kernaussagen', n: '3–6' },
  important: { label: 'Wichtige Ideen', hint: 'empfohlen', n: '6–15' },
  exhaustive: { label: 'Ausführlich', hint: 'möglichst vollständige Abdeckung', n: '15–40' },
};

/** Says why the AI does not get this text. */
export const isPrivateText = () => { toast(_t('Das ist privat und geht deshalb nicht an die KI. Privat ist auch alles in einem privaten Dokument, Canvas, Ordner oder Stapel.'), { ms: 7000 }); };

export function aiCardsDialog(app, src) {
  let source = collectSource(src);
  if (!source) { isPrivateText(); return; }
  if (!source.text.trim()) { toast(_t('Hier gibt es noch keinen Text, aus dem Karten entstehen könnten.')); return; }
  const state = { detail: S.settings.aiDetail || 'important', types: S.settings.aiTypes || { qa: true, concept: true, cloze: true }, extra: S.settings.aiExtra || '' };
  const body = h('div');
  const m = modal(_T`KI-Karteikarten aus „${source.title.slice(0, 60)}"`, body, [], { width: '720px' });

  function drawSetup() {
    body.innerHTML = '';
    body.append(h('p', { style: { marginTop: 0, color: 'var(--ink-2)', fontSize: '14px' } }, _T`${source.text.length.toLocaleString(loc())} Zeichen Text. Private Notizen werden nicht gesendet.`));
    const det = h('div', { class: 'field' }, h('span', {}, _t('Detailgrad')));
    for (const [k, v] of Object.entries(DETAIL).map(([k, v]) => [k, { ...v, label: _t(v.label), hint: _t(v.hint) }])) {
      det.append(h('label', { class: 'check' }, h('input', { type: 'radio', name: 'detail', checked: state.detail === k, onchange: () => { state.detail = k; } }), _T`${v.label} (${v.n} Karten) · `, h('small', {}, v.hint)));
    }
    const types = h('div', { class: 'field' }, h('span', {}, _t('Kartentypen')));
    for (const [k, label] of [['qa', _t('Frage >> Antwort')], ['concept', _t('Begriff :: Definition (beide Richtungen)')], ['cloze', _t('Lückentext {{…}}')]]) {
      types.append(h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!state.types[k], onchange: (e) => { state.types[k] = e.target.checked; } }), label));
    }
    const extra = h('textarea', { rows: 2, placeholder: _t('Optional: z. B. „Prüfungsniveau Anatomie 2. Semester, Fachbegriffe auf Latein"') }, state.extra);
    extra.addEventListener('input', () => { state.extra = extra.value; });
    body.append(det, types, h('label', { class: 'field' }, h('span', {}, _t('Eigene Anweisungen')), extra));
    body.append(h('div', { class: 'modal-f', style: { padding: '12px 0 0', borderTop: '1px solid var(--line)' } },
      h('button', { class: 'btn ghost', onclick: () => m.close() }, _t('Abbrechen')),
      h('button', { class: 'btn primary', onclick: generate }, _t('Karten erzeugen'))));
  }

  async function generate() {
    S.setSetting('aiDetail', state.detail); S.setSetting('aiTypes', state.types); S.setSetting('aiExtra', state.extra);
    const allowed = Object.entries(state.types).filter(([, v]) => v).map(([k]) => k);
    if (!allowed.length) { toast(_t('Mindestens einen Kartentyp wählen')); return; }
    if (!(await ensureReady(app))) { m.close(); return; }
    source = collectSource(src); // something may have become private since the window opened
    if (!source) { m.close(); isPrivateText(); return; }
    body.innerHTML = '';
    body.append(h('p', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, h('span', { class: 'spinner' }), _t('Die KI schreibt Karteikarten …')));
    const system = pick('Du erstellst Karteikarten für verteiltes Wiederholen (Spaced Repetition). Regeln: Jede Karte prüft genau eine Tatsache oder Idee (Minimum-Information-Prinzip). Fragen sind eindeutig und ohne den Quelltext verständlich. Antworten sind kurz. Schreibe in der Sprache des Quelltexts, außer der Nutzer wünscht etwas anderes. Erfinde nichts, was nicht im Text steht. Antworte ausschließlich mit JSON.',
      'You write flashcards for spaced repetition. Rules: Each card tests exactly one fact or idea (minimum information principle). Questions are unambiguous and make sense without the source text. Answers are short. Write in the language of the source text, unless the user asks for something else. Never make up anything that is not in the text. Reply with JSON only.');
    const prompt = pick(`Erstelle ${DETAIL[state.detail].n} Karteikarten aus dem folgenden Text.
Erlaubte Typen: ${allowed.join(', ')}.
- "qa": {"type":"qa","front":"Frage","back":"Antwort"}
- "concept": {"type":"concept","front":"Begriff","back":"Definition"}
- "cloze": {"type":"cloze","text":"Satz mit {{Lücke}} (ein bis zwei Lücken)"}
${state.extra ? `Zusätzliche Wünsche des Nutzers: ${state.extra}\n` : ''}Gib ein JSON-Array dieser Objekte zurück, sonst nichts.

TEXT:
${source.text}`, `Write ${DETAIL[state.detail].n} flashcards from the text below.
Allowed types: ${allowed.join(', ')}.
- "qa": {"type":"qa","front":"question","back":"answer"}
- "concept": {"type":"concept","front":"term","back":"definition"}
- "cloze": {"type":"cloze","text":"sentence with a {{gap}} (one or two gaps)"}
${state.extra ? `Extra wishes of the user: ${state.extra}\n` : ''}Return a JSON array of these objects and nothing else.

TEXT:
${source.text}`);
    const key = hashStr(prompt);
    try {
      let cards = resultCache.get(key);
      if (!cards) {
        const res = await chat({ system, messages: [{ role: 'user', text: prompt }], maxTokens: 8000 });
        cards = parseCards(res.text);
        if (!cards.length) throw new Error(_t('Die Antwort enthielt keine lesbaren Karten. Bitte erneut versuchen oder ein anderes Modell wählen.'));
        resultCache.set(key, cards);
      }
      drawPreview(cards);
    } catch (e) {
      body.innerHTML = '';
      body.append(h('p', { class: 'msg err' }, e.message), h('div', { class: 'modal-f', style: { padding: '12px 0 0' } }, h('button', { class: 'btn', onclick: drawSetup }, _t('Zurück'))));
    }
  }

  function drawPreview(cards) {
    body.innerHTML = '';
    const rows = cards.map((c) => ({ ...c, keep: true }));
    body.append(h('p', { style: { marginTop: 0, fontSize: '14px', color: 'var(--ink-2)' } }, _T`${cards.length} Vorschläge. Abwählen, was du nicht brauchst, und Texte direkt bearbeiten. Neue Karten kommen in „neu lernen" und werden nach deinem Tageslimit eingeführt.`));
    const list = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '48vh', overflow: 'auto' } });
    rows.forEach((r) => {
      const line = h('div', { style: { display: 'flex', gap: '8px', alignItems: 'flex-start', padding: '8px', border: '1px solid var(--line)', borderRadius: '8px' } });
      const cb = h('input', { type: 'checkbox', checked: true, style: { marginTop: '4px' }, onchange: (e) => { r.keep = e.target.checked; line.style.opacity = r.keep ? 1 : 0.45; } });
      const txt = h('div', { contenteditable: 'plaintext-only', style: { flex: 1, outline: 'none', fontSize: '14px' } }, toNoteText(r));
      txt.addEventListener('input', () => { r.edited = txt.textContent; });
      line.append(cb, txt, h('small', { style: { color: 'var(--ink-3)' } }, _t({ qa: 'Frage', concept: 'Begriff', cloze: 'Lücke' }[r.type] || r.type)));
      list.append(line);
    });
    body.append(list);
    const pick = deckPicker({ allowNone: true });
    body.append(h('div', { class: 'field', style: { margin: '12px 0 0' } }, h('span', {}, _p('Stapel', 'Deck')), pick.el));
    const saveBtn = h('button', { class: 'btn primary', onclick: () => save(rows.filter((r) => r.keep), pick) }, _t('Karten speichern'));
    body.append(h('div', { class: 'modal-f', style: { padding: '12px 0 0' } },
      h('button', { class: 'btn ghost', onclick: drawSetup }, _t('Neu einstellen')), saveBtn));
  }

  function save(rows, pick) {
    if (!rows.length) { m.close(); return; }
    if (pick.missing()) { toast(_t('Bitte einen Namen für den Stapel eingeben'), { error: true }); pick.focus(); return; }
    const texts = rows.map((r) => r.edited ?? toNoteText(r)).filter((t) => t.trim());
    const t = source.target;
    S.tx(() => {
      const deck = pick.value() || undefined;
      if (t.kind === 'node') {
        // under a heading "KI-Karten" at the end of the source note
        const head = S.uid();
        S.putNode(head, { parent: t.id, pos: S.posAfter(t.id, undefined), text: _t('KI-Karten'), kind: 'heading', noCards: true });
        let after;
        for (const tx of texts) { const id = S.uid(); S.putNode(id, { parent: head, pos: S.posAfter(head, after), text: tx, ai: true, card: true, deck }); after = id; }
      } else {
        // a frame of new cards to the right of the source notes on the board
        const all = S.itemsOf(t.id);
        const src = all.filter((it) => t.items.includes(it.id));
        const ref = (src.length ? src : all).filter((it) => it.type !== 'arrow');
        let x = 0, y = 0;
        if (ref.length) { x = Math.max(...ref.map((it) => it.x + (it.w || 0))) + 160; y = Math.min(...ref.map((it) => it.y)); }
        const cols = Math.min(4, Math.ceil(Math.sqrt(texts.length)));
        const fw = cols * 270 + 50, fh = Math.ceil(texts.length / cols) * 130 + 70;
        S.putItem(S.uid(), { board: t.id, type: 'frame', x, y, w: fw, h: fh, title: _t('KI-Karten'), z: 0 });
        let z = all.reduce((mz, it) => Math.max(mz, it.z || 0), 0);
        texts.forEach((tx, i) => {
          const nid = S.uid();
          S.putNode(nid, { parent: t.id, pos: S.posAfter(t.id, undefined), text: tx, ai: true, card: true, deck });
          S.putItem(S.uid(), { board: t.id, type: 'note', node: nid, x: x + 25 + (i % cols) * 270, y: y + 45 + Math.floor(i / cols) * 130, w: 250, h: 64, z: ++z });
        });
      }
    });
    m.close();
    undoToast(tn('{n} Karteikarte gespeichert', '{n} Karteikarten gespeichert', texts.length));
  }

  drawSetup();
}

function toNoteText(c) {
  if (c.type === 'cloze') return c.text || '';
  if (c.type === 'concept') return `${c.front} :: ${c.back}`;
  return `${c.front} >> ${c.back}`;
}

/** Lenient JSON array extraction (models sometimes wrap JSON in prose or code fences). */
export function parseCards(text) {
  if (!text) return [];
  let s = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const a = s.indexOf('['), b = s.lastIndexOf(']');
  if (a >= 0 && b > a) s = s.slice(a, b + 1);
  let arr;
  try { arr = JSON.parse(s); } catch { return []; }
  if (!Array.isArray(arr)) arr = arr.cards || [];
  return arr.filter((c) => c && typeof c === 'object').map((c) => {
    const type = ['qa', 'concept', 'cloze'].includes(c.type) ? c.type : c.text ? 'cloze' : 'qa';
    const clean = (v) => String(v ?? '').replace(/\n+/g, ' ').trim();
    return type === 'cloze' ? { type, text: clean(c.text) } : { type, front: clean(c.front ?? c.question), back: clean(c.back ?? c.answer) };
  }).filter((c) => (c.type === 'cloze' ? /\{\{[^}]+\}\}/.test(c.text) : c.front && c.back));
}

export { esc, plain };
