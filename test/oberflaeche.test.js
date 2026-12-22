// Regeln der Oberfläche „Klar“: Startseite, Filter der Seitenleiste und Symbole.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
delete globalThis.BroadcastChannel;
globalThis.fetch = () => new Promise(() => {});
const { heroText, recentDocs, homeDecks } = await import('../public/js/heute.js');
const { symbol, folderSymbol } = await import('../public/js/symbole.js');
const LS = await import('../public/js/lernstand.js');
const S = await import('../public/js/store.js');
const { EN } = await import('../public/js/i18n.js');
const { CHANGELOG } = await import('../public/js/settings.js');

test('Startkarte nennt genau das Wichtigste', () => {
  assert.equal(heroText({}, 0).action, 'deck');
  assert.equal(heroText({}, 0, 3).action, 'card', 'Stapel gibt es schon, nur keine Karten');
  const due = heroText({ due: 1, freshAvail: 3 }, 9);
  assert.equal(due.title, '1 Karte ist fällig');
  assert.equal(due.text, 'Dazu warten 3 neue. Heute hast du noch keine Karte geübt.');
  assert.equal(heroText({ due: 5, studied: 1 }, 9).text, 'Heute hast du schon 1 Karte geübt.');
  assert.equal(heroText({ freshAvail: 2 }, 9).title, '2 neue Karten warten');
  assert.equal(heroText({ studied: 4 }, 9).action, 'plan');
});

test('Weiterarbeiten: zuletzt Geöffnetes vorn, ein Canvas ist immer dabei', () => {
  const docs = [1, 2, 3, 4, 5, 6].map((n) => ({ id: 'd' + n, updated: n, board: n === 1 }));
  const ids = recentDocs(docs, 'd3', (n) => n.board).map((n) => n.id);
  assert.deepEqual(ids, ['d3', 'd6', 'd5', 'd1']);
  assert.deepEqual(recentDocs([], 'weg', () => true), []);
  assert.deepEqual(recentDocs(docs.slice(0, 2), null, (n) => n.board).map((n) => n.id), ['d2', 'd1']);
});

test('Stapel der Startseite: Reihenfolge bleibt, erst bei vielen rücken fällige vor', () => {
  const rows = [{ i: 0 }, { i: 1, due: 2 }, { i: 2, fresh: 1 }, { i: 3, due: 9, paused: true }];
  assert.deepEqual(homeDecks(rows, 4).map((r) => r.i), [0, 1, 2, 3]);
  assert.deepEqual(homeDecks(rows, 2).map((r) => r.i), [1, 2]);
});

test('Filter der Seitenleiste', () => {
  const s = (o) => ({ total: 0, firm: 0, due: 0, fresh: 0, ...o });
  assert.ok(LS.fits(s(), 'alle'));
  assert.ok(LS.fits(s({ total: 2, due: 1 }), 'faellig'));
  assert.ok(!LS.fits(s({ total: 2, fresh: 2 }), 'faellig'));
  assert.ok(LS.fits(s({ total: 2, firm: 1 }), 'schwach'));
  assert.ok(!LS.fits(s({ total: 4, firm: 3 }), 'schwach'));
  assert.ok(!LS.fits(s(), 'schwach'), 'ohne Karten ist nichts schwach');
  LS.setFilter('unsinn');
  assert.equal(LS.getFilter(), 'alle');
});

test('Ein Ordner bleibt sichtbar, wenn tief darin etwas fällig ist', () => {
  const put = (id, o) => S.putNode(id, { text: id, parent: null, pos: 1, ...o });
  S.tx(() => {
    put('aussen', { kind: 'folder' }); put('innen', { kind: 'folder', folder: 'aussen' }); put('leer', { kind: 'folder' });
    put('dok', { folder: 'innen' });
  });
  S.cards.set('k', { id: 'k', node: 'dok', state: 'review', due: 1 });
  LS.invalidate(); LS.setFilter('faellig');
  assert.ok(LS.folderFits('aussen')); assert.ok(LS.folderFits('innen')); assert.ok(!LS.folderFits('leer'));
  LS.setFilter('alle');
  assert.ok(LS.folderFits('leer'));
});

test('Symbole: alle im Rahmen benutzten gibt es', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const [, name] of html.matchAll(/data-i="(\w+)"/g)) assert.match(symbol(name), /<svg[^]*<(path|circle|rect|g)/, name);
  assert.match(folderSymbol(0.5, 18), /<svg/);
  assert.ok(!/NaN|undefined/.test(folderSymbol(0) + folderSymbol(1) + symbol('home')));
});

test('Texte des Rahmens und des Änderungsverlaufs haben eine englische Fassung', () => {
  const html = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  for (const [, text] of html.matchAll(/data-tt?="([^"]*)"/g)) assert.ok(text.replace('&amp;', '&') in EN, text);
  for (const text of CHANGELOG[0].items) assert.ok(text in EN, text);
});
