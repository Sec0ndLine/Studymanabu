// Die Einführung: erst richtest du dir die App ein, dann zeigt ein Rundgang die wichtigsten Handgriffe an der echten Oberfläche.
// Jede Wahl gilt sofort und steht danach auch in den Einstellungen. Ein zweiter Durchgang überschreibt nichts.
import * as S from './store.js';
import * as KB from './kb.js';
import { h } from './ui.js';
import { t, T } from './i18n.js';
import { symbol } from './symbole.js';
import { still } from './motion.js';
import { applyAccent, colourPicker, gridCards, segmented, themeCards, toggle } from './settings.js';
import { boards } from './boardsPage.js';
import { activeMini } from './miniTime.js';
import { painter } from '../werkstatt/crowd.js';

export const DOCKS = [['bottom', 'Unten'], ['top', 'Oben'], ['left', 'Links'], ['right', 'Rechts']];
export const STARTS = [['home', 'Heute'], ['boards', 'Canvas'], ['cards', 'Karteikarten']];

// ---------- Vorlagen für das erste Canvas ----------
export const TEMPLATES = {
  leer: { name: 'Leer', text: 'Eine freie Fläche', title: 'Mein Canvas', items: [] },
  mindmap: { name: 'Mindmap', text: 'Ein Thema in der Mitte, Äste nach außen', title: 'Meine Mindmap', items: [
    ['note', 0, 0, 'Mein Thema'], ['note', 360, -170, 'Was ist das?'], ['note', 360, 0, 'Warum ist es wichtig?'], ['note', 360, 170, 'Beispiele'], ['note', -400, -90, 'Was weiß ich schon?'], ['note', -400, 90, 'Offene Fragen']], links: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5]] },
  bereiche: { name: 'Themenbereiche', text: 'Drei Bereiche nebeneinander, dein Mini merkt sie sich auf Wunsch', title: 'Meine Themen', items: [
    ['frame', 0, 0, 'Thema 1'], ['frame', 460, 0, 'Thema 2'], ['frame', 920, 0, 'Thema 3'], ['note', 50, 60, 'Das Wichtigste zuerst'], ['note', 50, 160, 'Ein Beispiel dazu'], ['note', 510, 60, 'Schreib hier deinen zweiten Punkt']] },
  plan: { name: 'Lernplan', text: 'Von „Als Nächstes“ bis „Sitzt“', title: 'Mein Lernplan', items: [
    ['frame', 0, 0, 'Als Nächstes'], ['frame', 460, 0, 'Lerne ich gerade'], ['frame', 920, 0, 'Sitzt'], ['sticky', 60, 60, 'Zieh diesen Zettel weiter, sobald du damit anfängst.'], ['note', 510, 60, 'Woran arbeite ich heute?']] },
};
export const templateTexts = () => Object.values(TEMPLATES).flatMap((x) => [x.name, x.text, x.title, ...x.items.map((i) => i[3])]);
/** Legt ein Canvas nach einer Vorlage an. Gibt seine Kennung zurück. */
export function boardFrom(key) {
  const tpl = TEMPLATES[key] || TEMPLATES.leer, board = S.uid(), ids = [];
  S.tx(() => {
    S.putNode(board, { parent: null, pos: S.posAfter(null, undefined), text: t(tpl.title), kind: 'board' });
    tpl.items.forEach(([type, x, y, text], i) => {
      const id = S.uid(), base = { board, type, x, y, z: type === 'frame' ? 0 : i + 1 }; ids.push(id);
      if (type === 'note') { const node = S.uid(); S.putNode(node, { parent: board, pos: i + 1, text: t(text) }); S.putItem(id, { ...base, node, w: 280, h: 64 }); }
      else if (type === 'frame') S.putItem(id, { ...base, w: 400, h: 420, title: t(text) });
      else S.putItem(id, { ...base, w: 220, h: 150, color: '#fff3a3', text: t(text) });
    });
    for (const [a, b] of tpl.links || []) S.putItem(S.uid(), { board, type: 'arrow', from: ids[a], to: ids[b], color: 'ink', size: 2, z: 20 });
  });
  return board;
}

/** Ein kleines Bild der App. Es zeigt, was du gerade einstellst. */
function mock() {
  const pet = activeMini(), art = pet && painter(pet, 48, true); art?.paint(0);
  const el = h('div', { class: 'introMock', 'aria-hidden': 'true' },
    h('div', { class: 'mSide' }, h('b'), ...['home', 'cards', 'board'].map((k) => h('i', { dataset: { k } })), h('u'), h('u'), h('u')),
    h('div', { class: 'mBoard' }, h('span', { class: 'mFrame' }), h('span', { class: 'mNote' }), h('span', { class: 'mNote b' }), h('span', { class: 'mNote c' }), h('span', { class: 'mSticky' }),
      h('span', { class: 'mMap' }, h('i'), h('i')), h('span', { class: 'mBar' }, h('i'), h('i'), h('i'), h('i')), h('span', { class: 'mPet' }, art?.canvas)));
  return { el, draw() {
    const s = S.settings, d = el.dataset;
    d.dock = DOCKS.some(([k]) => k === s.toolbarDock) ? s.toolbarDock : 'bottom'; d.grid = s.grid || 'dots'; d.map = s.minimap === false ? '' : '1'; d.pet = s.miniPet === false ? '' : '1'; d.start = s.startPage || 'home'; d.side = s.sideOff ? '' : '1';
  } };
}

/**
 * app: wie in app.js, redraw(): Leiste und Seite neu zeichnen. Beginnt mit dem Einrichten und bietet dann den Rundgang an.
 */
export function introduction(app, redraw) {
  document.querySelector('.intro')?.close(); endTour();
  let step = 0, template = boards().length ? 'behalten' : 'bereiche';
  const put = (k, v) => { S.setSetting(k, v); pic.draw(); }, pic = mock();
  const dialog = document.createElement('dialog'); dialog.className = 'intro'; dialog.setAttribute('aria-label', t('Einführung'));
  const cards = (list, value, run, label) => { const box = h('div', { class: 'introPick', role: 'radiogroup', 'aria-label': label });
    const draw = () => box.replaceChildren(...list.map(([v, icon, name, text]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(v === value), onclick: () => { value = v; run(v); draw(); box.querySelector('[aria-checked=true]')?.focus(); } }, icon ? h('i', { html: symbol(icon, 22, 1.6) }) : null, h('span', {}, h('b', {}, name), h('small', {}, text)))));
    draw(); return box; };
  const row = (label, hint, ctl) => h('div', { class: 'introRow' }, h('div', {}, h('b', {}, label), hint ? h('small', {}, hint) : null), ctl);
  const steps = [
    { title: t('Womit möchtest du anfangen?'), text: t('Damit beginnt die App bei jedem Start. Alles andere bleibt einen Klick entfernt.'), body: () => [
      cards([['boards', 'board', t('Canvas'), t('Ich denke in Bildern, Pfeilen und Flächen.')], ['cards', 'cards', t('Karteikarten'), t('Ich will Vokabeln und Fakten behalten.')], ['home', 'home', t('Von allem etwas'), t('Zeig mir, was heute ansteht.')]], S.settings.startPage || 'home', (v) => { put('startPage', v); if (v === 'cards') put('sideTab', 'decks'); else if (S.settings.sideTab === 'decks') put('sideTab', 'docs'); redraw(); }, t('Womit möchtest du anfangen?')),
      row(t('Seitenleiste'), t('Eingeklappt bleibt mehr Platz. Der Knopf oben links holt sie zurück.'), segmented([['', t('Offen')], ['1', t('Eingeklappt')]], S.settings.sideOff ? '1' : '', (v) => { put('sideOff', !!v); redraw(); }, t('Seitenleiste')))] },
    { title: t('Wie soll es aussehen?'), text: t('Die Farben gelten sofort überall. Schau ruhig hinter das Fenster.'), body: () => [themeCards((v) => { put('theme', v); if (v === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.dataset.theme = v; applyAccent(); }), colourPicker(put)] },
    { title: t('Richte dein Canvas ein'), text: t('Rechts siehst du, wie es wird. In den Einstellungen kannst du alles später ändern.'), body: () => [
      row(t('Werkzeugleiste'), '', segmented(DOCKS.map(([k, l]) => [k, t(l)]), S.settings.toolbarDock || 'bottom', (v) => put('toolbarDock', v), t('Werkzeugleiste'))),
      row(t('Mausrad'), '', segmented([['auto', t('Automatisch')], ['zoom', t('Zoomt')], ['pan', t('Verschiebt')]], S.settings.wheel || 'auto', (v) => put('wheel', v), t('Mausrad'))),
      row(t('Übersichtskarte'), t('Zeigt klein, wo du gerade bist.'), toggle(S.settings.minimap !== false, (on) => put('minimap', on), t('Übersichtskarte'))),
      row(t('Mini läuft mit'), t('Es stellt dir Fragen zu deinen Notizen.'), toggle(S.settings.miniPet !== false, (on) => put('miniPet', on), t('Mini läuft mit'))),
      row(t('Aufträge zeigen'), t('Ein goldenes Ausrufezeichen, wenn etwas ansteht.'), toggle(S.settings.miniQuest !== false, (on) => put('miniQuest', on), t('Aufträge zeigen'))),
      gridCards((v) => put('grid', v))] },
    { title: t('Womit beginnt dein Canvas?'), text: t('Such dir eine Vorlage aus. Du kannst sie umbauen, wie du magst.'), body: () => [
      cards([...(boards().length ? [['behalten', 'check', t('Mein letztes Canvas'), KB.titleOf(boards()[0].id)]] : []), ...Object.entries(TEMPLATES).map(([k, x]) => [k, { leer: 'plus', mindmap: 'spark', bereiche: 'library', plan: 'journal' }[k], t(x.name), t(x.text)])], template, (v) => { template = v; }, t('Womit beginnt dein Canvas?'))] },
  ];
  const main = h('div', { class: 'introMain' }), foot = h('div', { class: 'introFoot' });
  let made = null;
  const finish = (walk) => {
    if (!made) made = template === 'behalten' ? boards()[0]?.id : boardFrom(template);
    S.setSetting('introDone', true); dialog.close(); redraw();
    if (walk) tour(app, made); else if ((S.settings.startPage || 'home') === 'boards') app.open(made); else location.hash = '#/' + (S.settings.startPage || 'home');
  };
  function draw() {
    const s = steps[step], last = step === steps.length - 1;
    main.replaceChildren(h('small', { class: 'introStep' }, T`Schritt ${step + 1} von ${steps.length}`), h('h2', { tabindex: '-1' }, s.title), h('p', {}, s.text), ...s.body());
    foot.replaceChildren(...[h('button', { type: 'button', class: 'btn ghost', onclick: () => { S.setSetting('introDone', true); dialog.close(); redraw(); } }, t('Später einrichten')), h('span', { class: 'grow' }),
      step ? h('button', { type: 'button', class: 'btn', onclick: () => { step--; draw(); } }, t('Zurück')) : null].filter(Boolean),
      ...(last ? [h('button', { type: 'button', class: 'btn', onclick: () => finish(false) }, t('Ohne Rundgang')), h('button', { type: 'button', class: 'btn primary', onclick: () => finish(true) }, t('Rundgang starten'))]
        : [h('button', { type: 'button', class: 'btn primary', onclick: () => { step++; draw(); } }, t('Weiter'))]));
    main.scrollTop = 0; pic.draw(); main.querySelector('h2').focus({ preventScroll: true });
  }
  dialog.append(h('div', { class: 'introBox' }, main, h('div', { class: 'introPic' }, pic.el), foot));
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('cancel', () => S.setSetting('introDone', true));
  dialog.addEventListener('keydown', (e) => e.stopPropagation()); // Tasten gelten hier, nicht dem Canvas darunter
  document.body.append(dialog); draw(); dialog.showModal(); main.querySelector('h2').focus({ preventScroll: true });
}

// ---------- Rundgang ----------
let running = null;
export function endTour() { running?.end(); }
const see = (sel) => [...document.querySelectorAll(sel)].find((el) => !el.hidden && el.getClientRects().length) || null;

/** Schritte an der echten Oberfläche. target(): worum es geht. done(): du hast es ausprobiert. skip(): passt gerade nicht. */
function tourSteps(app, boardId) {
  // Öffnest du ein anderes Canvas, geht der Rundgang dort weiter.
  const here = () => { const id = location.hash.match(/^#\/board\/([\w-]+)/)?.[1]; if (id) boardId = id; return !!id; }, count = () => S.itemsOf(boardId).length;
  let before = 0, asked = false; // asked: es redet schon, dann zählt deine Antwort
  const goBoard = () => { if (!here()) app.open(boardId); };
  return [
    { title: 'Hier wohnen deine Canvas', text: 'Klick links auf „Canvas“. Dort liegen alle deine Flächen als kleine Bilder.', target: () => see('#navBoards'), enter() { location.hash = '#/home'; if (S.settings.sideOff) document.querySelector('#menuBtn')?.click(); }, done: () => location.hash === '#/boards' || here() },
    { title: 'Öffne dein Canvas', text: 'Klick auf das Bild. Ein Rechtsklick darauf zeigt, was du damit machen kannst.', target: () => see(`.boardTile[data-id="${boardId}"]`), enter() { if (!here()) location.hash = '#/boards'; }, done: here },
    { title: 'Schreib deine erste Notiz', text: 'Doppelklick auf eine freie Stelle und tipp los. Tab legt daneben gleich eine verbundene Notiz an.', target: () => null, enter() { goBoard(); before = count(); }, done: () => count() > before && !document.querySelector('.board .editing') },
    { title: 'Dein Mini saugt Bereiche auf', text: 'Klick mit rechts in einen Bereich und wähle „Bereich vom Mini aufsaugen lassen“. Es merkt sich alles darin und fragt dich später ab. Zurück bekommst du es jederzeit.', target: () => null, enter: goBoard, skip: () => !activeMini() || !S.itemsOf(boardId).some((it) => it.type === 'frame'), done: () => S.itemsOf(boardId).some((it) => it.eaten) },
    { title: 'Dein Mini hat Aufträge', text: 'Schwebt ein goldenes Ausrufezeichen über ihm, klick es an. Sonst klick auf das Mini, dann fragt es dich etwas. Ein Rechtsklick zeigt mehr, auch ein Ballspiel und den Weg nach Hause.', target: () => see('.petSay') || see('.miniPet .questMark') || see('.miniPet'), enter() { goBoard(); asked = !!see('.petSay'); }, skip: () => !activeMini() || S.settings.miniPet === false && !S.itemsOf(boardId).some((it) => it.eaten), done: () => !!see('.petSay') !== asked },
    { title: 'Karteikarten in einem Klick', text: 'Klick mit rechts auf „Karteikarten“, dann auf „Neue Karteikarte“.', target: () => see('#navReview'), done: () => !!see('.card-form') || !!see('.modal .daypick') },
    { title: 'Und hier stellst du alles ein', text: 'Farben, Canvas, Lernziele. Diese Einführung findest du dort unter „Über Studymanabu“ wieder.', target: () => see('#settingsBtn'), last: true },
  ];
}
export function tour(app, boardId) {
  endTour();
  const steps = tourSteps(app, boardId), ring = h('div', { class: 'tourRing', hidden: true }), tip = h('div', { class: 'tourTip', role: 'group', 'aria-label': t('Rundgang') });
  let n = -1, timer = 0, moved = '', ready = 0, won = 0;
  document.body.append(ring, tip);
  const next = () => {
    do { n++; } while (steps[n]?.skip?.());
    if (!steps[n]) return end();
    const s = steps[n]; won = 0; ready = performance.now() + 500; s.enter?.(); moved = '';
    tip.classList.remove('won');
    tip.replaceChildren(h('b', {}, t(s.title)), h('p', { 'aria-live': 'polite' }, t(s.text)), h('div', { class: 'tourFoot' }, h('span', { class: 'tourDots', 'aria-label': T`Schritt ${n + 1} von ${steps.length}` }, ...steps.map((_, i) => h('i', { class: i < n ? 'was' : i === n ? 'on' : '' }))),
      s.last ? null : h('button', { type: 'button', class: 'btn ghost sm', onclick: end }, t('Beenden')), h('button', { type: 'button', class: 'btn sm ' + (s.last ? 'primary' : ''), onclick: next }, s.last ? t('Fertig') : t('Weiter'))));
  };
  function end() { clearInterval(timer); ring.remove(); tip.remove(); running = null; }
  function tick() {
    const s = steps[n], now = performance.now();
    if (!won && s.done && now > ready && s.done()) { won = now; tip.classList.add('won'); }
    if (won && now - won > 900 && !document.querySelector('.modal-back')) { next(); return; }
    const el = s.target(), r = el?.getBoundingClientRect(), key = [r?.left, r?.top, r?.width, r?.height, innerWidth, innerHeight, tip.offsetHeight].map(Math.round).join();
    if (key === moved) return;
    moved = key; ring.hidden = !r;
    if (r) Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    const w = tip.offsetWidth, hh = tip.offsetHeight, lim = (v, max) => Math.max(12, Math.min(v, max - 12));
    let x = innerWidth - w - 24, y = 76; // ohne Ziel: oben rechts, dort ist Platz
    if (r) { if (r.right + w + 30 < innerWidth) { x = r.right + 18; y = r.top + r.height / 2 - hh / 2; } else { x = r.left + r.width / 2 - w / 2; y = r.bottom + 18 + hh < innerHeight ? r.bottom + 18 : r.top - hh - 18; } }
    tip.style.transform = `translate(${Math.round(lim(x, innerWidth - w))}px,${Math.round(lim(y, innerHeight - hh))}px)`;
  }
  tip.addEventListener('mousedown', (e) => e.preventDefault()); // nimmt dem Canvas nicht den Schreibfokus
  running = { end }; next(); if (!running) return;
  tick(); timer = setInterval(tick, still() ? 160 : 60);
}
