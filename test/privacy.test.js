// Nothing marked private may reach the AI, no matter which way it is asked for.
import test from 'node:test';
import assert from 'node:assert/strict';
delete globalThis.BroadcastChannel; // an open channel would keep the test process alive
globalThis.fetch = async () => ({ ok: true, headers: new Map(), json: async () => ({}) }); // nothing is saved here
const S = await import('../public/js/store.js');
const KB = await import('../public/js/kb.js');
const AV = await import('../public/js/aiview.js');

const node = (id, v) => S.putNode(id, { parent: null, pos: 1, kind: 'text', text: id, ...v });
const item = (id, v) => S.putItem(id, { x: 0, y: 0, ...v });
node('offen', { text: 'Offenes Dokument' });
node('kind', { parent: 'offen', text: 'sichtbarer Punkt' });
node('kindP', { parent: 'offen', text: 'GEHEIM Unterpunkt', private: true });
node('enkelP', { parent: 'kindP', text: 'GEHEIM Enkel' });
node('docP', { text: 'GEHEIM Titel', private: true });
node('docPk', { parent: 'docP', text: 'GEHEIM Inhalt' });
node('ordnerP', { kind: 'folder', text: 'GEHEIM Ordner', private: true });
node('imOrdner', { folder: 'ordnerP', text: 'GEHEIM im Ordner' });
node('stapelP', { kind: 'deck', text: 'GEHEIM Stapel', private: true });
node('karte', { parent: 'offen', deck: 'stapelP', text: 'GEHEIM Karte' });
node('boardP', { kind: 'board', text: 'GEHEIM Canvas', private: true });
node('board', { kind: 'board', text: 'Offenes Canvas' });
item('i1', { board: 'boardP', type: 'sticky', text: 'GEHEIM Zettel' });
item('i2', { board: 'boardP', type: 'frame', title: 'GEHEIM Rahmen' });
item('i3', { board: 'board', type: 'note', node: 'docP' });
item('i4', { board: 'board', type: 'note', node: 'offen' });
item('i5', { board: 'board', type: 'text', text: 'sichtbarer Text' });

const ids = [...S.nodes.keys()], all = [...S.items.keys()];
const clean = (v) => assert.ok(!/GEHEIM/.test(JSON.stringify(v)), JSON.stringify(v).slice(0, 400));

test('no AI path reveals private text or titles', () => {
  clean(AV.search('geheim'));
  clean(AV.listDocuments());
  clean(AV.describeItems(all));
  clean(AV.boardText([...S.items.values()]));
  for (const id of ids) {
    clean(AV.title(id)); clean(AV.readNote(id)); clean(AV.readBoard(id));
    clean(KB.outlineText(id, 9999, { skipPrivate: true }));
    const kind = S.nodes.get(id).kind === 'board' ? 'board' : 'doc';
    clean(AV.context({ kind, id, title: KB.titleOf(id), board: { selected: all, visible: all } }));
  }
});

test('public notes stay visible', () => {
  assert.equal(AV.search('sichtbarer').length, 2);
  assert.match(AV.readNote('offen').outline, /sichtbarer Punkt/);
  assert.match(AV.boardText(S.itemsOf('board')), /sichtbarer Punkt[\s\S]*sichtbarer Text/);
  assert.deepEqual(AV.listDocuments().map((d) => d.id).sort(), ['board', 'offen']);
  assert.match(AV.describeItems(['i4'])[0].children.join(), /sichtbarer Punkt/);
});

test('a card, a passage or a note on its own is held back too', () => {
  node('fragen', { text: 'Fragen' });
  node('fp', { parent: 'fragen', text: 'GEHEIM Frage >> GEHEIM Antwort', card: true, private: true });
  node('liste', { parent: 'fragen', text: 'Liste >>', card: true });
  node('l1', { parent: 'liste', text: 'offen' }); node('l2', { parent: 'liste', pos: 2, text: 'GEHEIM Teil', private: true });
  node('link', { parent: 'fragen', text: 'Mehr in [[GEHEIM Titel]] >> siehe [[Offenes Dokument]]', card: true });
  assert.equal(AV.cardText('fp:f'), null);
  assert.deepEqual(AV.cardText('liste:f'), { front: 'Liste', back: 'offen; [privat]', partial: true });
  assert.deepEqual(AV.cardText('link:f'), { front: 'Mehr in [privat]', back: 'siehe Offenes Dokument', partial: false });
  assert.equal(AV.noteText('docPk'), null); assert.equal(AV.passage('docPk', 'GEHEIM'), null); assert.equal(AV.unlessPrivate('docP', 'x'), null);
  assert.equal(AV.itemLines(S.items.get('i3')), null); assert.equal(AV.itemLines(S.items.get('i1')), null);
  clean([AV.noteText('fragen'), AV.search('mehr'), AV.readNote('fragen'), AV.itemLines({ board: 'board', type: 'text', text: 'siehe [[GEHEIM Titel]]' })]);
});

test('what a conversation has shown is noticed as soon as it becomes private', () => {
  const read = { doc: () => AV.context({ kind: 'doc', id: 'chat' }), search: () => AV.search('plauderei'), list: () => AV.listDocuments(), title: () => AV.title('chat'), board: () => AV.readBoard('chatb') };
  for (const [how, fn] of Object.entries(read)) {
    node('ordner2', { kind: 'folder', text: 'Ordner' }); node('chat', { text: 'Plauderei' }); node('chatk', { parent: 'chat', text: 'plauderei Inhalt' });
    node('chatb', { kind: 'board', text: 'Brett' }); item('chati', { board: 'chatb', type: 'note', node: 'chatk' });
    const given = AV.record(); given.run(fn);
    assert.equal(given.stale(), false, how);
    S.putNode('offen', { text: 'Offenes Dokument' });
    assert.equal(given.stale(), false, how);
    if (how === 'title') S.putNode('chat', { private: true }); else S.putNode(how === 'board' ? 'chatb' : 'chat', { folder: 'ordner2' });
    S.putNode('ordner2', { private: true });
    S.deleteNode('chat'); S.deleteNode('chatb');
    assert.equal(given.stale(), true, how);
    given.reset(); assert.equal(given.stale(), false);
    S.deleteNode('ordner2');
  }
});

test('copying, splitting or losing a folder never makes a private note public', async () => {
  const D = await import('../public/js/decks.js');
  node('q', { text: 'Quelle', private: true }); node('q1', { parent: 'q', text: 'GEHEIM a' }); node('q2', { parent: 'q1', text: 'GEHEIM b' }); node('ziel', { text: 'Ziel' });
  const copy = D.plantTree(D.noteTree('q1'), 'ziel');
  assert.notEqual(copy, 'q1'); assert.ok(KB.isPrivate(copy)); assert.equal(S.childrenOf(copy).length, 1);
  S.putNode('ziel', { deck: 'stapelP' }); D.deleteDeck('stapelP'); assert.ok(KB.isPrivate('ziel'));
});

test('nothing builds text for the AI past the filter', async () => {
  const fs = await import('node:fs'), dir = new URL('../public/js/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'aiview.js')) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.ok(f === 'kb.js' || !/skipPrivate/.test(src), f + ': use aiview.js');
    for (const [, arg] of src.matchAll(/tutor\.ask\((.{0,40})/g)) assert.match(arg, /^\(\) =>/, f + ': ask() needs a function that reads through aiview.js');
    for (const [call] of src.matchAll(/tutor\.ask\([^\n]*\n?[^\n]*/g)) { assert.match(call, /AV\./, f); assert.doesNotMatch(call, /KB\.outlineText|S\.nodes|faces\./, f); }
  }
});

test('the tutor only reads notes through the filter', async () => {
  const src = await (await import('node:fs')).promises.readFile(new URL('../public/js/tutor.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /KB\.(search|outlineText|topLevel)\(/);
});
