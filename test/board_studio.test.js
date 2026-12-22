import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, branchIndex, expandGroups, hiddenItems, mapPositions, membersOf, routePoints, snap } from '../public/js/board-layout.js';
import { freeRound, heatLevel, maskRect, resizeMask } from '../public/js/board-practice.js';
import { intersects } from '../public/js/camera.js';

const note = (id, x, y, extra = {}) => ({ id, type: 'note', x, y, w: 100, h: 60, ...extra });
const rect = it => it;

test('Mindmap keeps root and sibling order, even with a deep, tall subtree', () => {
  const root = note('a', 30, -85);
  const items = [root, note('b', 0, 0, { branchOf: 'a', order: 2 }),
    note('c', 0, 0, { branchOf: 'a', order: 1 }), note('d', 0, 0, { branchOf: 'c', h: 260 }),
    note('e', 0, 0, { branchOf: 'b' })];
  const positions = mapPositions(root, branchIndex(items), rect);
  assert.deepEqual(positions.get('a'), { x: 30, y: -85 });
  assert.ok(positions.get('c').y < positions.get('b').y);
  const placed = items.map(it => ({ ...it, ...positions.get(it.id) }));
  for (const a of placed) for (const b of placed) if (a !== b) assert.equal(intersects(a, b), false);
});

test('Collapsed branches and frames hide descendants and incident arrows, not other notes', () => {
  const items = [note('a', 0, 0, { folded: true }), note('b', 120, 0, { branchOf: 'a' }),
    note('c', 300, 0, { branchOf: 'b' }), { type: 'arrow', id: 'arrow', from: 'a', to: 'b' },
    note('d', 600, 0), { type: 'frame', id: 'f', folded: true, members: ['d'] }];
  assert.deepEqual(hiddenItems(items, branchIndex(items)), new Set(['b', 'c', 'arrow', 'd']));
  const area = { id: 'area', x: -1, y: -10, w: 250, h: 90 };
  assert.deepEqual(membersOf(area, items.slice(0, 3), rect), ['a', 'b']);
});

test('Group selection and alignment respect variable sizes', () => {
  const boxes = [note('1', 0, 0, { group: 'A' }), note('2', 120, 90, { group: 'A', w: 40 }), note('3', 380, 40)];
  assert.deepEqual(expandGroups(['2'], boxes), new Set(['1', '2']));
  assert.equal(arrange(boxes, 'x-space').get('2').x, 220);
  assert.equal(arrange(boxes, 'y-end').get('1').y, 90);
  assert.equal(arrange(boxes, 'grid').get('3').y, 92);
});

test('Snapping honors tolerance, matching centers and equal margins', () => {
  const targets = [note('a', 0, 0), note('c', 300, 0)];
  const result = snap(note('b', 148, 3), targets, 5);
  assert.equal(result.x, 2);
  assert.equal(result.y, -3);
  assert.deepEqual(result.guides[0].lines, [100, 150, 250, 300]);
  assert.equal(snap(note('b', 132, 9), targets, 5).guides.length, 0);
});

test('All connector routes preserve their endpoints and use finite coordinates', () => {
  for (const route of [undefined, 'curve', 'elbow']) {
    const points = routePoints([0, 0], [100, 50], route);
    assert.deepEqual(points[0], [0, 0]);
    assert.deepEqual(points.at(-1), [100, 50]);
    assert.ok(points.flat().every(Number.isFinite));
  }
});

test('Mask coordinates stay relative to the object, including reverse drags and tiny resizes', () => {
  const mask = maskRect({ x: 0.75, y: 1.1 }, { x: -1, y: 0.5 });
  assert.deepEqual(mask, { x: 0, y: 0.5, w: 0.75, h: 0.5 });
  assert.deepEqual(resizeMask(mask, -0.5, -0.25), { x: 0, y: 0.5, w: 0.25, h: 0.25 });
  assert.deepEqual(resizeMask(mask, 2, 2), { ...mask, w: 1 });
});

test('Free practice counts first attempts and never writes to the original tasks', () => {
  const tasks = [1, 2, 3].map(id => Object.freeze({ id, item: Object.freeze({ id, masks: [] }) }));
  const before = structuredClone(tasks);
  const round = freeRound(tasks);
  assert.equal(round.rate(3), false);
  for (const grade of [1, 4, 2, 3, 2]) {
    round.reveal();
    assert.equal(round.rate(grade), true);
    assert.equal(round.rate(grade), false);
  }
  assert.equal(round.current, undefined);
  assert.deepEqual(round.summary(), { hits: 1, retry: [tasks[2]] });
  assert.deepEqual(tasks, before);
});

test('Heatmap ignores paused and new cards and respects the seven-day boundary', () => {
  const now = 100000;
  const nextWeek = now + 7 * 86400000;
  assert.equal(heatLevel([], now), 'fresh');
  assert.equal(heatLevel([{ state: 'new', due: 0 }, { suspended: true, due: 0 }], now), 'fresh');
  assert.equal(heatLevel([{ due: nextWeek + 1 }], now), 'later');
  assert.equal(heatLevel([{ due: nextWeek }, { due: now - 1, suspended: true }], now), 'soon');
  assert.equal(heatLevel([{ due: nextWeek + 1 }, { due: now }], now), 'due');
});
