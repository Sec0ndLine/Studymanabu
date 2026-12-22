import test from 'node:test';
import assert from 'node:assert/strict';
import * as RS from '../public/js/resize.js';
import { toggleLines, continueList } from '../public/js/doctools.js';
import { render } from '../public/js/markup.js';

const R = { x: 100, y: 50, w: 200, h: 100 };

test('hitHandle: corners win, edges along their whole length, nothing inside', () => {
  assert.equal(RS.hitHandle(R, [100, 50], 6), 'nw');
  assert.equal(RS.hitHandle(R, [303, 152], 6), 'se');
  assert.equal(RS.hitHandle(R, [180, 52], 6), 'n');
  assert.equal(RS.hitHandle(R, [298, 70], 6), 'e');
  assert.equal(RS.hitHandle(R, [100, 130], 6), 'w');
  assert.equal(RS.hitHandle(R, [200, 100], 6), null);
  assert.equal(RS.hitHandle(R, [180, 52], 6, { only: ['nw', 'ne', 'se', 'sw'] }), null);
});

test('resizeRect keeps the opposite side in place and stops at the minimum size', () => {
  assert.deepEqual(RS.resizeRect(R, 'se', 40, 20), { x: 100, y: 50, w: 240, h: 120 });
  assert.deepEqual(RS.resizeRect(R, 'nw', 40, 20), { x: 140, y: 70, w: 160, h: 80 });
  assert.deepEqual(RS.resizeRect(R, 'e', 30, 999), { x: 100, y: 50, w: 230, h: 100 });
  assert.deepEqual(RS.resizeRect(R, 'n', 999, -30), { x: 100, y: 20, w: 200, h: 130 });
  // dragging past the other side never flips the rectangle
  assert.deepEqual(RS.resizeRect(R, 'w', 500, 0, { minW: 40 }), { x: 260, y: 50, w: 40, h: 100 });
  assert.deepEqual(RS.resizeRect(R, 's', 0, -500, { minH: 30 }), { x: 100, y: 50, w: 200, h: 30 });
});

test('resizeRect with keepAspect scales both sides alike', () => {
  const r = RS.resizeRect(R, 'se', 100, 0, { keepAspect: true });
  assert.equal(r.w, 300); assert.equal(r.h, 150);
  const l = RS.resizeRect(R, 'nw', -100, 0, { keepAspect: true });
  assert.deepEqual(l, { x: 0, y: 0, w: 300, h: 150 });
  const m = RS.resizeRect(R, 'se', -1000, -1000, { keepAspect: true, minW: 20, minH: 20 });
  assert.equal(m.h, 20); assert.equal(m.w, 40);
});

test('scaleItem scales positions and sizes with the selection; notes keep auto height, images keep their shape', () => {
  const from = { x: 0, y: 0, w: 100, h: 100 }, to = { x: 0, y: 0, w: 200, h: 300 };
  assert.deepEqual(RS.scaleItem({ type: 'sticky', x: 50, y: 50, w: 50, h: 50 }, from, to), { x: 100, y: 150, w: 100, h: 150 });
  assert.deepEqual(RS.scaleItem({ type: 'note', x: 10, y: 10, w: 40, h: 30 }, from, to), { x: 20, y: 30, w: 80 });
  assert.deepEqual(RS.scaleItem({ type: 'note', x: 0, y: 0, w: 40, h: 30, minH: 50 }, from, to), { x: 0, y: 0, w: 80, minH: 150 });
  assert.deepEqual(RS.scaleItem({ type: 'image', x: 0, y: 0, w: 40, h: 20 }, from, to), { x: 0, y: 0, w: 80, h: 40 });
  // bound arrow ends follow their cards; free ends are scaled
  assert.deepEqual(RS.scaleItem({ type: 'arrow', from: 'a', x1: 0, y1: 0, x2: 10, y2: 10 }, from, to), { x2: 20, y2: 30 });
  const ink = RS.scaleItem({ type: 'ink', x: 8, y: 8, w: 24, h: 24, ox: 10, oy: 10, size: 2, pts: [0, 0, 0.5, 20, 20, 0.5] }, from, to);
  assert.deepEqual(ink.pts, [0, 0, 0.5, 40, 60, 0.5]);
  assert.equal(ink.ox, 20); assert.equal(ink.oy, 30);
  assert.equal(ink.w, 44); assert.equal(ink.h, 64);
});

test('toggleLines makes lines headings or lists, and toggles them off again', () => {
  let r = toggleLines('Titel\nText', 2, 2, 'h1');
  assert.equal(r.text, '# Titel\nText'); assert.equal(r.s, 4);
  r = toggleLines(r.text, r.s, r.e, 'h1');
  assert.equal(r.text, 'Titel\nText'); assert.equal(r.s, 2);
  r = toggleLines('# Titel', 3, 3, 'h2');
  assert.equal(r.text, '## Titel');
  r = toggleLines('a\nb\nc', 0, 5, 'ol');
  assert.equal(r.text, '1. a\n2. b\n3. c'); assert.equal(r.s, 3); assert.equal(r.e, 14);
  r = toggleLines('1. a\n2. b', 0, 9, 'ul');
  assert.equal(r.text, '- a\n- b');
  r = toggleLines('- a\n- b', 0, 7, 'ul');
  assert.equal(r.text, 'a\nb');
  // only the lines the selection touches
  assert.equal(toggleLines('x\ny\nz', 2, 3, 'ul').text, 'x\n- y\nz');
});

test('continueList adds the next point and ends the list on an empty point', () => {
  assert.deepEqual(continueList('- a', 3), { text: '- a\n- ', caret: 6 });
  assert.deepEqual(continueList('1. a', 4), { text: '1. a\n2. ', caret: 8 });
  assert.deepEqual(continueList('- a\n- ', 6), { text: '- a\n', caret: 4 });
  assert.equal(continueList('plain', 5), null);
});

test('render with blocks: headings and lists for board items, plain lines unchanged', () => {
  assert.equal(render('# Titel\nText **fett**', { blocks: true }), '<div class="mh mh1">Titel</div>Text <b>fett</b>');
  assert.equal(render('- a\n- b\nc', { blocks: true }), '<ul class="ml"><li>a</li><li>b</li></ul>c');
  assert.equal(render('3. x\n4. y', { blocks: true }), '<ol class="ml" start="3"><li>x</li><li>y</li></ol>');
  assert.equal(render('a\n\nb', { blocks: true }), 'a<br><br>b');
  // without blocks, nothing changes for the document editor and the flashcards
  assert.equal(render('# Titel\n- a'), '# Titel<br>- a');
  // a tag is still a tag
  assert.match(render('#tag', { blocks: true }), /class="tag"/);
});
