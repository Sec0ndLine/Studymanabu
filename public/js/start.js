// Der allererste Start: in welcher Sprache die App beginnt und die Beispiele, die dann schon da sind.
import * as S from './store.js';
import { EN, t as _t } from './i18n.js';

/** Noch ganz leer: Hier hat noch nie jemand etwas angelegt oder eingestellt. */
export const isNew = ({ settings, nodes, cards }) => !settings.seeded && !nodes.size && !cards.size;
/** Neue beginnen auf Englisch. Wer die App schon benutzt und nie eine Sprache gewählt hat, behält Deutsch (siehe lang() in i18n.js). */
export function begin() {
  const fresh = isNew(S);
  if (fresh) { if (!S.settings.lang) S.setSetting('lang', 'en'); seed(); }
  return fresh;
}

/** Sprache beim allerersten Start wechseln. Beispiele, an denen noch nichts geändert wurde, ziehen mit um. */
export function chooseLanguage(to) {
  const from = S.settings.lang;
  if (from === to) return;
  S.setSetting('lang', to);
  const say = (de, l) => (l === 'en' ? EN[de] ?? de : de), move = new Map(SAMPLES.map((de) => [say(de, from), say(de, to)]));
  S.tx(() => {
    for (const n of [...S.nodes.values()]) if (move.has(n.text)) S.putNode(n.id, { text: move.get(n.text) });
    for (const it of [...S.items.values()]) for (const key of ['text', 'title']) if (move.has(it[key])) S.putItem(it.id, { [key]: move.get(it[key]) });
  }, { undo: false });
}
const SAMPLES = [
  'Willkommen bei LoreCraft',
  'Lernen mit Minis',
  'LoreCraft verbindet Notizen, ein unendliches Canvas und Karteikarten.',
  'Karteikarten legst du selbst an: unter „Karteikarten › Stapel“ oder per Rechtsklick auf einen Punkt. Zum Ausprobieren:',
  'Was bedeutet FSRS >> Free Spaced Repetition Scheduler, ein moderner Wiederhol-Algorithmus',
  'Spaced Repetition :: Wiederholen in wachsenden Abständen, kurz bevor man vergisst',
  'Die Hauptstadt von Australien ist {{Canberra}}.',
  'Verweise: tippe zwei eckige Klammern, z. B. [[Mein Lern-Canvas]]',
  'Tab rückt ein, Umschalt+Tab rückt aus, / am Zeilenanfang öffnet Befehle',
  'Strg+K sucht überall, Strg+J öffnet den KI-Tutor',
  'Mein Lern-Canvas',
  'Photosynthese',
  'Lichtreaktion :: findet in den Thylakoiden statt',
  'Calvin-Zyklus :: fixiert CO₂ im Stroma',
  'Produkt der Photosynthese >> Glucose und Sauerstoff',
  'Doppelklick: neue Notiz.\nTab beim Schreiben: verbundene Unter-Notiz.\nP: Stift, F: Bereich anlegen.',
  'Biologie',
  'Das Canvas ist unendlich. Hier ist schon weit draußen. Umschalt+1 zeigt alles.',
];

function seed() {
  const doc = S.uid(), board = S.uid();
  S.tx(() => {
    S.putNode(doc, { parent: null, pos: 1, text: _t('Willkommen bei LoreCraft') });
    const lines = [
      [_t('Lernen mit Minis'), []],
      [_t('LoreCraft verbindet Notizen, ein unendliches Canvas und Karteikarten.'), []],
      [_t('Karteikarten legst du selbst an: unter „Karteikarten › Stapel“ oder per Rechtsklick auf einen Punkt. Zum Ausprobieren:'), [
        _t('Was bedeutet FSRS >> Free Spaced Repetition Scheduler, ein moderner Wiederhol-Algorithmus'),
        _t('Spaced Repetition :: Wiederholen in wachsenden Abständen, kurz bevor man vergisst'),
        _t('Die Hauptstadt von Australien ist {{Canberra}}.'),
      ]],
      [_t('Verweise: tippe zwei eckige Klammern, z. B. [[Mein Lern-Canvas]]'), []],
      [_t('Tab rückt ein, Umschalt+Tab rückt aus, / am Zeilenanfang öffnet Befehle'), []],
      [_t('Strg+K sucht überall, Strg+J öffnet den KI-Tutor'), []],
    ];
    let after;
    for (const [t, kids] of lines) {
      const id = S.uid(); S.putNode(id, { parent: doc, pos: S.posAfter(doc, after), text: t }); after = id;
      let ka; for (const k of kids) { const kid = S.uid(); S.putNode(kid, { parent: id, pos: S.posAfter(id, ka), text: k }); ka = kid; }
    }
    S.putNode(board, { parent: null, pos: 2, text: _t('Mein Lern-Canvas'), kind: 'board' });
    const notes = [
      [_t('Photosynthese'), 0, 0], [_t('Lichtreaktion :: findet in den Thylakoiden statt'), 380, -120], [_t('Calvin-Zyklus :: fixiert CO₂ im Stroma'), 380, 60],
      [_t('Produkt der Photosynthese >> Glucose und Sauerstoff'), 380, 240],
    ];
    const ids = [];
    notes.forEach(([t, x, y], i) => {
      const nid = S.uid(); S.putNode(nid, { parent: board, pos: i + 1, text: t });
      const iid = S.uid(); ids.push(iid);
      S.putItem(iid, { board, type: 'note', node: nid, x, y, w: i ? 300 : 220, h: 64, z: i + 1 });
    });
    for (const k of [1, 2, 3]) S.putItem(S.uid(), { board, type: 'arrow', from: ids[0], to: ids[k], color: 'ink', size: 2, z: 10 + k });
    S.putItem(S.uid(), { board, type: 'sticky', x: -40, y: 220, w: 220, h: 170, color: '#fff3a3', text: _t('Doppelklick: neue Notiz.\nTab beim Schreiben: verbundene Unter-Notiz.\nP: Stift, F: Bereich anlegen.'), z: 20 });
    S.putItem(S.uid(), { board, type: 'frame', x: -80, y: -200, w: 860, h: 640, title: _t('Biologie'), z: 0 });
    S.putItem(S.uid(), { board, type: 'text', x: 3000, y: 2000, w: 320, h: 40, text: _t('Das Canvas ist unendlich. Hier ist schon weit draußen. Umschalt+1 zeigt alles.'), z: 21 });
  }, { undo: false });
  S.setSetting('cam:' + board, { x: -160, y: -260, z: 1 });
  S.setSetting('seeded', true);
  return doc;
}
