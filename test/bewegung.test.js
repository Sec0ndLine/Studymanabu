// Gemeinsame Bewegung: Regeln ohne Fenster und das Aufräumen mit einem Ersatz für die Browser-Bewegung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MS, changed, direction, fadeAway, troupe } from '../public/js/motion.js';
import { roundPiles, wayOf } from '../public/js/cardMotion.js';

const MIN = 60000, DAY = 86400000;
class El {
  constructor() { this.anims = []; this.kids = []; this.style = {}; this.isConnected = true; this.attrs = {}; }
  append(k) { this.kids.push(k); k.parent = this; }
  remove() { if (this.parent) this.parent.kids = this.parent.kids.filter((k) => k !== this); this.isConnected = false; }
  setAttribute(k, v) { this.attrs[k] = v; }
  animate(frames, opts) { const a = { frames, opts, playbackRate: 1, cancel() { a.cancelled = true; a.oncancel?.(); } }; this.anims.push(a); return a; }
}

test('Wohin eine Karte geht, sagt, wann sie wiederkommt', () => {
  for (const [g, min] of [[1, 1], [2, 5], [3, 10]]) assert.ok(wayOf(min * MIN, g).under, 'kommt in dieser Sitzung wieder: zurück unter den Stapel');
  assert.ok(wayOf(5 * MIN, 1).x < wayOf(10 * MIN, 3).x);
  let last = 0;
  for (const d of [1, 3, 8, 30, 120, 4000]) { const w = wayOf(d * DAY, 3); assert.ok(!w.under && w.x >= last && w.x < 1.5); last = w.x; }
  assert.ok(wayOf(3 * DAY, 3).x < wayOf(40 * DAY, 3).x);
  for (const g of [1, 2, 3, 4]) for (const d of [.001, 1, 400]) assert.ok(wayOf(d * DAY, g).ms <= MS.slow, 'nie länger als ein Drittel einer Sekunde');
});
test('Der Abschluss zählt jede Karte und stapelt nie zu hoch', () => {
  const p = roundPiles([3, 3, 1, 4, 3]);
  assert.deepEqual(p.map((x) => [x.grade, x.n, x.layers]), [[1, 1, 1], [2, 0, 0], [3, 3, 3], [4, 1, 1]]);
  const big = roundPiles([...Array(400).fill(3), 1]);
  assert.equal(big[2].n, 400); assert.equal(big[2].layers, 14); assert.equal(big[0].layers, 1, 'eine einzelne Karte bleibt sichtbar');
});
test('Fortschritt bewegt sich nur bei einer Änderung', () => {
  assert.equal(changed('a', 10), undefined); assert.equal(changed('a', 10), undefined);
  assert.equal(changed('a', 20), 10); assert.equal(changed('a', 20), undefined); assert.equal(changed('b', 0), undefined); assert.equal(changed('b', 5), 0);
});
test('Ansichten kommen aus der Richtung, in der sie liegen', () => {
  assert.equal(direction(null, { kind: 'home' }), 0);
  assert.equal(direction({ kind: 'cards' }, { kind: 'review' }), 1); assert.equal(direction({ kind: 'review' }, { kind: 'cards' }), -1);
  assert.equal(direction({ kind: 'cards' }, { kind: 'library' }), 1); assert.equal(direction({ kind: 'doc' }, { kind: 'board' }), 0);
  assert.equal(direction({ kind: 'cards', tab: 'stats' }, { kind: 'cards', tab: 'decks' }), -1);
});
test('Abbrechen räumt alles auf, ein Ende auch', async () => {
  const t = troupe(), box = new El(), a = new El(), b = new El(), ghost = new El();
  t.lend(ghost, box); const one = t.run(a, [{}, {}]), two = t.run(b, [{}, {}]);
  assert.equal(t.busy, 3); t.hurry(); assert.equal(a.anims[0].playbackRate, 3);
  b.anims[0].onfinish(); assert.equal(await two, true); assert.equal(t.busy, 2);
  t.stop(); t.stop(); assert.equal(await one, false); assert.ok(a.anims[0].cancelled); assert.equal(box.kids.length, 0); assert.equal(t.busy, 0);
});
test('Ein gehendes Element zählt sofort nicht mehr und verschwindet auch in einem versteckten Fenster', async () => {
  const box = new El(), el = new El(); box.append(el); fadeAway(el, undefined, 5);
  assert.equal(el.inert, true); assert.equal(el.attrs['aria-hidden'], 'true'); assert.equal(box.kids.length, 1);
  await new Promise((r) => setTimeout(r, 25)); assert.equal(box.kids.length, 0);
});
