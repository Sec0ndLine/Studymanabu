// "Aus Anki importieren": choose a file, look at what is in it, take it over as one step that can be
// undone. Everything happens in this window; nothing is sent anywhere.

import { t as _t, T as _T, tn, loc } from './i18n.js';
import * as S from './store.js';
import * as KB from './kb.js';
import { h, modal, toast } from './ui.js';
import { api } from './net.js';
import { render, esc } from './markup.js';
import { cardFaces, clozes } from './cards.js';
import { DECK_COLORS, cardsLabel } from './cardui.js';
import { showCards } from './flashcards.js';
import { readAnki, breathe, LIMITS } from './ankiRead.js';
import { convert, choose, build, importedCards, imageType } from './ankiImport.js';

const SAVE_LIMIT = 48e6; // bytes of one change; the server takes 64 MB
const EXTENSION = /\.(apkg|colpkg)$/i;
const fail = (code) => { throw Object.assign(new Error(code), { code }); };
const num = (x) => Number(x).toLocaleString(loc());

/** What went wrong, in words. Nothing was saved in any of these cases. */
export function errorText(e) {
  return ({
    notZip: _t('Das ist keine Anki-Datei. Wähle eine Datei, die auf .apkg oder .colpkg endet.'),
    notAnki: _t('In dieser Datei steckt keine Anki-Sammlung.'),
    damaged: _t('Die Datei ist beschädigt oder unvollständig. Exportiere sie in Anki noch einmal.'),
    encrypted: _t('Diese Datei ist verschlüsselt oder ungewöhnlich gepackt. Exportiere sie direkt aus Anki noch einmal.'),
    method: _t('Diese Datei ist verschlüsselt oder ungewöhnlich gepackt. Exportiere sie direkt aus Anki noch einmal.'),
    newer: _t('Diese Datei stammt aus einer Anki-Version, deren Format Studymanabu noch nicht kennt. Exportiere in Anki noch einmal und hake „Ältere Anki-Versionen unterstützen“ an.'),
    tooBig: _t('Die Datei ist zu groß. Exportiere in Anki einzelne Stapel.'),
    mediaTooBig: _t('Die Datei ist zu groß. Exportiere in Anki einzelne Stapel.'),
    tooMany: _t('Die Datei enthält zu viele Karten. Exportiere in Anki einzelne Stapel.'),
    empty: _t('In dieser Datei sind keine Karten.'),
    selection: _t('Das sind zu viele Karten auf einmal. Wähle weniger Stapel aus und importiere den Rest danach.'),
    backup: _t('Vor dem Import ließ sich keine Sicherung anlegen. Deshalb wurde nichts importiert.'),
    upload: _t('Ein Bild ließ sich nicht speichern. Es wurde nichts importiert.'),
  })[e?.code] || _T`Die Datei konnte nicht gelesen werden: ${String(e?.message || e)}`;
}

let open = null; // one import window at a time

/** Ask for a file (or take the dropped one) and lead through the import. */
export function openAnkiImport(app, file) {
  if (file) { start(app, file); return; }
  const input = h('input', { type: 'file', accept: '.apkg,.colpkg', class: 'anki-file', hidden: true });
  input.addEventListener('change', () => { const f = input.files[0]; input.remove(); if (f) start(app, f); });
  input.addEventListener('cancel', () => input.remove());
  document.querySelector('.anki-file')?.remove();
  document.body.append(input);
  input.click();
}

function start(app, file) {
  if (open) return;
  const abort = new AbortController(), signal = abort.signal;
  const body = h('div', { class: 'anki' });
  const m = modal(_t('Aus Anki importieren'), body, [], { width: 'min(620px, calc(100vw - 32px))', onClose: () => { abort.abort(); open = null; } });
  m.el.tabIndex = -1;
  const foot = h('div', { class: 'modal-f anki-foot' });
  m.el.append(foot);
  open = m;
  const show = (content, buttons) => {
    body.replaceChildren(...content.filter(Boolean));
    foot.replaceChildren(...buttons.filter(Boolean));
  };
  const button = (label, cls, run) => h('button', { class: 'btn ' + cls, type: 'button', onclick: run }, label);
  const failed = (e) => {
    if (signal.aborted) return;
    show([h('p', { class: 'anki-error', role: 'alert' }, errorText(e)), h('p', { class: 'anki-note' }, file.name)],
      [button(_t('Andere Datei wählen'), '', () => { m.close(); openAnkiImport(app); }), button(_t('Schließen'), 'primary', m.close)]);
    foot.querySelector('.primary').focus();
  };
  const busy = (label) => {
    const text = h('p', { role: 'status' }, label), bar = h('i');
    show([text, h('div', { class: 'bar anki-bar' }, bar)], [button(_t('Abbrechen'), 'ghost', m.close)]);
    foot.querySelector('button').focus();
    return (done, all, what = label) => { bar.style.width = (all ? Math.round(done / all * 100) : 0) + '%'; text.textContent = `${what} ${num(done)} / ${num(all)}`; };
  };

  (async () => {
    const progress = busy(_t('Datei wird gelesen …'));
    await breathe(signal);
    const data = await readAnki(file, { signal });
    const plan = await convert(data, { signal, onProgress: (done, all) => progress(done, all, _t('Karten werden gelesen …')) });
    if (!plan.items.length) fail('empty');
    preview(data, plan);
  })().catch(failed);

  function preview(data, plan) {
    const existing = importedCards(S.nodes.values());
    const chosen = new Set(plan.decks.map((d) => d.name));
    const have = new Set(KB.decks().flatMap((d) => [d.ankiDeck, KB.titleOf(d.id).toLowerCase()]));
    const takeProgress = h('input', { type: 'checkbox', checked: true });
    const list = h('ul', { class: 'anki-decks' }, plan.decks.map((d) => {
      const box = h('input', { type: 'checkbox', checked: true, value: d.name });
      box.addEventListener('change', () => { if (box.checked) chosen.add(d.name); else chosen.delete(d.name); update(); });
      return h('li', {}, h('label', {}, box, h('span', { class: 'anki-name', translate: 'no' }, d.name),
        have.has(d.name) || have.has(d.name.toLowerCase()) ? h('em', {}, _t('wird ergänzt')) : null, h('span', { class: 'anki-count' }, cardsLabel(d.cards))));
    }));
    const all = (on) => { chosen.clear(); for (const box of list.querySelectorAll('input')) { box.checked = on; if (on) chosen.add(box.value); } update(); };
    const samples = h('div', { class: 'anki-samples' }), notes = h('ul', { class: 'anki-notes' }), already = h('p', { class: 'anki-note' });
    const go = button('', 'primary', () => run(data, plan, chosen, takeProgress.checked).catch(failed));
    const withProgress = plan.items.some((it) => it.cards.some((c) => c.type !== 0));

    function update() {
      const pick = choose(plan, chosen, existing);
      samples.replaceChildren(...pick.items.slice(0, 3).map(sample));
      samples.previousElementSibling.hidden = !pick.items.length;
      already.textContent = pick.skipped ? tn('{n} Karte ist schon da und wird übersprungen. Deine Änderungen daran bleiben.', '{n} Karten sind schon da und werden übersprungen. Deine Änderungen daran bleiben.', pick.skipped, { n: num(pick.skipped) }) : '';
      already.hidden = !pick.skipped;
      notes.replaceChildren(...lossLines(plan, pick.items, data).map((line) => h('li', {}, line)));
      notes.previousElementSibling.hidden = !notes.childElementCount;
      go.disabled = !pick.cards;
      go.textContent = pick.cards ? tn('{n} Karte importieren', '{n} Karten importieren', pick.cards, { n: num(pick.cards) }) : _t('Nichts zu importieren');
    }

    show([
      h('p', { class: 'anki-note' }, h('b', { translate: 'no' }, file.name), ' · ', cardsLabel(plan.decks.reduce((a, d) => a + d.cards, 0))),
      h('div', { class: 'anki-head' }, h('h3', {}, _t('Stapel')),
        plan.decks.length > 1 ? h('span', {}, button(_t('Alle'), 'ghost', () => all(true)), button(_t('Keine'), 'ghost', () => all(false))) : null),
      list, already,
      h('h3', {}, _t('Beispiele')), samples,
      withProgress ? h('label', { class: 'anki-option' }, takeProgress, h('span', {}, h('b', {}, _t('Lernstand übernehmen')),
        h('small', {}, _t('Termine, Abstände und ausgesetzte Karten wie in Anki. Ohne Haken beginnt jede Karte neu.')))) : null,
      h('h3', {}, _t('Was sich ändert oder fehlt')), notes,
    ], [button(_t('Abbrechen'), 'ghost', m.close), go]);
    update();
    body.querySelector('input')?.focus();
  }

  /** One card as it will look, pictures as a placeholder (they are only stored when imported). */
  function sample(it) {
    const strip = (s) => (s || '').replace(/\uE100\d+\uE101/g, _t('[Bild]'));
    const node = { text: strip(it.text), back: strip(it.back), extra: strip(it.extra), cardType: it.cardType };
    const card = it.cardType === 'cloze' ? { kind: 'c', key: clozes(node.text)[0]?.key } : { kind: it.cardType === 'f' || it.cards[0].ord === 0 ? 'f' : 'b' };
    const faces = cardFaces(node, card);
    const md = { cards: 'raw' };
    return h('div', { class: 'anki-sample', translate: 'no' }, h('div', { class: 'anki-front', html: faces ? render(faces.front, md) : '' }), h('div', { class: 'anki-back', html: faces ? render(faces.back, md) : '' }));
  }

  async function run(data, plan, chosen, takeProgress) {
    const progress = busy(_t('Sicherung wird angelegt …'));
    if (!(await S.saved())) fail('backup');
    const backup = await api('/api/backup', { method: 'POST' });
    if (!backup.ok) fail('backup');
    await breathe(signal);

    // pictures first: only when all are stored do the notes come in
    const pick = choose(plan, chosen, importedCards(S.nodes.values()));
    const wanted = [...new Set(pick.items.flatMap((it) => it.images))];
    const urls = new Map();
    let unusable = 0, total = 0, stored = 0;
    for (const i of wanted) {
      progress(stored + unusable, wanted.length, _t('Bilder werden gespeichert …'));
      await breathe(signal);
      let bytes = null;
      try { bytes = await data.readMedia(plan.images[i]); } catch (e) { if (e.code !== 'mediaTooBig') throw e; }
      const type = imageType(bytes);
      if (!type || bytes.length > LIMITS.media) { unusable++; continue; }
      if ((total += bytes.length) > LIMITS.mediaTotal) fail('tooBig');
      let res;
      try { res = await api('/api/files', { method: 'POST', headers: { 'Content-Type': type }, body: new Blob([bytes], { type }) }); } catch { fail('upload'); }
      if (!res.ok) fail('upload');
      urls.set(i, (await res.json()).url);
      stored++;
    }

    progress(1, 1, _t('Karten werden gespeichert …'));
    await breathe(signal);
    // read the store again here: another window may have imported meanwhile. Nothing waits from here to the save.
    const now = Date.now();
    const final = choose(plan, chosen, importedCards(S.nodes.values()));
    const used = KB.decks().map((d) => d.color);
    const made = build(final.items, {
      crt: data.crt, now, lastReview: data.lastReview, progress: takeProgress, images: urls, uid: S.uid,
      deckNodes: KB.decks(), posTop: S.posAfter(null, undefined), posIn: (id) => S.posAfter(id, undefined),
      color: (i) => [...DECK_COLORS].sort((a, b) => used.filter((c) => c === a).length - used.filter((c) => c === b).length)[i % DECK_COLORS.length],
    });
    const utf8 = new TextEncoder(); // Japanese takes three bytes a sign
    if (made.nodes.reduce((a, n) => a + utf8.encode(JSON.stringify(n)).length + 40, 0) + made.cards.length * 300 > SAVE_LIMIT) fail('selection');
    S.addMany(made.nodes, made.cards);
    const undo = S.undoLast();
    app.refresh();
    const saved = await S.saved();
    done(plan, final, made, stored, unusable, data, undo, saved);
  }

  function done(plan, pick, made, stored, unusable, data, undo, saved) {
    const lines = lossLines(plan, pick.items, data);
    if (unusable) lines.unshift(tn('{n} Bild hat ein Format, das nicht gespeichert werden kann (zum Beispiel SVG), oder ist zu groß. Auf der Karte steht „[Bild]“.', '{n} Bilder haben ein Format, das nicht gespeichert werden kann (zum Beispiel SVG), oder sind zu groß. Auf der Karte steht „[Bild]“.', unusable));
    const count = made.cards.length, decks = made.decks.length;
    show([
      h('p', { class: 'anki-done', role: 'status' }, count ? tn('{n} Karte in {d} importiert.', '{n} Karten in {d} importiert.', count, { n: num(count), d: tn('{n} Stapel', '{n} Stapeln', decks) }) : _t('Es gab nichts Neues zu importieren.')),
      pick.skipped ? h('p', {}, tn('{n} Karte war schon da und wurde übersprungen.', '{n} Karten waren schon da und wurden übersprungen.', pick.skipped, { n: num(pick.skipped) })) : null,
      stored ? h('p', {}, tn('{n} Bild gespeichert.', '{n} Bilder gespeichert.', stored)) : null,
      lines.length ? h('ul', { class: 'anki-notes' }, lines.map((l) => h('li', {}, l))) : null,
      saved ? null : h('p', { class: 'anki-error', role: 'alert' }, _t('Noch nicht gespeichert. Studymanabu versucht es weiter; lass das Fenster offen.')),
    ], [
      count ? button(_t('Rückgängig'), 'ghost', () => {
        if (undo() === false) toast(_t('Inzwischen wurde etwas anderes geändert. Rückgängig geht hier nicht mehr.'));
        else { toast(_t('Import rückgängig gemacht')); m.close(); app.refresh(); }
      }) : null,
      button(_t('Schließen'), count ? '' : 'primary', m.close),
      count ? button(_t('Stapel öffnen'), 'primary', () => { const id = made.decks[0]; m.close(); showCards({ deck: id }); }) : null,
    ]);
    foot.querySelector('.primary')?.focus();
  }
}

/** What cannot be taken over, or comes over changed, for the chosen notes. */
function lossLines(plan, items, data) {
  const sum = { sound: new Set(), remote: new Set(), missing: new Set(), svg: new Set(), cut: new Set() };
  for (const it of items) for (const k of Object.keys(sum)) for (const name of it.loss[k]) sum[k].add(name);
  const { lost } = plan, out = [];
  const add = (n, one, many) => { if (n) out.push(tn(one, many, n, { n: num(n) })); };
  add(sum.sound.size, '{n} Tondatei: Studymanabu spielt noch keinen Ton ab. Auf der Karte steht „[Ton]“.', '{n} Tondateien: Studymanabu spielt noch keinen Ton ab. Auf den Karten steht „[Ton]“.');
  add(sum.missing.size, '{n} Bild fehlt in der Datei.', '{n} Bilder fehlen in der Datei.');
  add(sum.remote.size, '{n} Bild aus dem Internet wird nicht geladen.', '{n} Bilder aus dem Internet werden nicht geladen.');
  add(sum.svg.size, '{n} SVG-Bild wird aus Sicherheitsgründen nicht übernommen.', '{n} SVG-Bilder werden aus Sicherheitsgründen nicht übernommen.');
  add(sum.cut.size, '{n} sehr langes Feld wird nach 20.000 Zeichen abgeschnitten.', '{n} sehr lange Felder werden nach 20.000 Zeichen abgeschnitten.');
  add(lost.occlusion, '{n} Karte mit verdeckten Bildbereichen (Image Occlusion) kann nicht übernommen werden.', '{n} Karten mit verdeckten Bildbereichen (Image Occlusion) können nicht übernommen werden.');
  add(lost.empty, '{n} leere Karte wird ausgelassen.', '{n} leere Karten werden ausgelassen.');
  add(lost.broken, '{n} Karte ohne Notiz oder Vorlage wird ausgelassen.', '{n} Karten ohne Notiz oder Vorlage werden ausgelassen.');
  if (lost.scripts) out.push(_t('Skripte und Gestaltung eigener Vorlagen werden nicht übernommen.'));
  else out.push(_t('Farben, Schriften und Gestaltung der Vorlagen werden nicht übernommen.'));
  if (data.lastReview.size) out.push(_t('Der Verlauf deiner Wiederholungen bleibt in Anki, damit Serie und Statistik hier ehrlich bleiben.'));
  return out;
}

/** An .apkg or .colpkg dropped anywhere on the window starts the import. */
export function watchAnkiDrop(app) {
  const files = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  // without this the browser would leave the app and download the file
  addEventListener('dragover', (e) => { if (files(e) && !e.defaultPrevented) e.preventDefault(); });
  addEventListener('drop', (e) => {
    if (!files(e)) return;
    const file = [...e.dataTransfer.files].find((f) => EXTENSION.test(f.name));
    if (!file) { if (!e.defaultPrevented) e.preventDefault(); return; }
    e.preventDefault(); e.stopPropagation();
    openAnkiImport(app, file);
  }, true);
}
