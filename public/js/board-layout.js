import { contains, unionRect } from './camera.js';

// All board relationships use item IDs. Outline parents belong to the document,
// so an embedded note can participate in a map without changing its source.
export function branchIndex(items) {
  const children = new Map();
  for (const item of items) {
    if (!item.branchOf) continue;
    if (!children.has(item.branchOf)) children.set(item.branchOf, []);
    children.get(item.branchOf).push(item);
  }
  for (const list of children.values()) list.sort((a, b) => a.order - b.order);
  return children;
}

export function descendants(id, children) {
  const seen = new Set([id]);
  for (const parent of seen) {
    for (const child of children.get(parent) || []) seen.add(child.id);
  }
  seen.delete(id);
  return seen;
}

/** `homes`: ids of the Minis that live on this board. What one of them keeps is hidden; without its Mini a card is always visible. */
export function hiddenItems(items, children, homes = new Set()) {
  const hidden = new Set();
  for (const item of items) if (item.eaten && homes.has(item.eaten)) hidden.add(item.id);
  for (const item of items) {
    if (!item.folded) continue;
    const ids = item.type === 'frame' ? item.members || [] : descendants(item.id, children);
    // A container that a Mini keeps is not on the board: cards taken out of it are. Only drawings go with it.
    const away = item.eaten && homes.has(item.eaten), ink = away && new Set(items.filter((it) => it.type === 'ink').map((it) => it.id));
    for (const id of ids) if (!away || ink.has(id)) hidden.add(id);
  }
  for (const item of items) {
    if (item.type === 'arrow' && (hidden.has(item.from) || hidden.has(item.to))) hidden.add(item.id);
  }
  return hidden;
}

export function membersOf(frame, items, rect) {
  if (frame.folded) return frame.members || [];
  const bounds = rect(frame);
  return items.filter(it => it.id !== frame.id && contains(bounds, rect(it))).map(it => it.id);
}

export function expandGroups(ids, items) {
  const result = new Set(ids);
  const groups = new Set(items.filter(it => it.group && result.has(it.id)).map(it => it.group));
  if (groups.size) for (const it of items) if (groups.has(it.group)) result.add(it.id);
  return result;
}

export function mapPositions(root, children, rect) {
  const positions = new Map();
  const visited = new Set();
  const gap = 32;
  // Measure each subtree once, then center the parent on the combined child span.
  function measure(item) {
    visited.add(item.id);
    const box = rect(item);
    const branches = [];
    for (const child of children.get(item.id) || []) {
      if (!visited.has(child.id)) branches.push(measure(child));
    }
    const span = branches.reduce((sum, branch) => sum + branch.height + gap, -gap);
    return { item, box, branches, span, height: Math.max(span, box.h) };
  }
  function place(tree, x, middle) {
    positions.set(tree.item.id, { x, y: middle - tree.box.h / 2 });
    let y = middle - tree.span / 2;
    for (const branch of tree.branches) {
      place(branch, x + tree.box.w + 88, y + branch.height / 2);
      y += branch.height + gap;
    }
  }
  const tree = measure(root);
  place(tree, tree.box.x, tree.box.y + tree.box.h / 2);
  return positions;
}

export function arrange(boxes, command) {
  const positions = new Map();
  if (boxes.length < 2) return positions;
  const bounds = unionRect(boxes);
  if (command === 'grid') {
    const cols = Math.ceil(Math.sqrt(boxes.length));
    const cellW = Math.max(...boxes.map(it => it.w)) + 32;
    const cellH = Math.max(...boxes.map(it => it.h)) + 32;
    boxes.forEach((box, i) => positions.set(box.id, {
      x: bounds.x + i % cols * cellW, y: bounds.y + Math.floor(i / cols) * cellH,
    }));
    return positions;
  }
  const [axis, action] = command.split('-');
  const size = axis === 'x' ? 'w' : 'h';
  const sorted = [...boxes].sort((a, b) => a[axis] - b[axis]);
  const gap = (bounds[size] - boxes.reduce((sum, box) => sum + box[size], 0)) / (boxes.length - 1);
  let edge = bounds[axis];
  for (const box of sorted) {
    let value = edge;
    if (action === 'space') edge += box[size] + (gap < 0 ? 24 : gap);
    else value += (bounds[size] - box[size]) * ({ start: 0, middle: 0.5, end: 1 })[action];
    positions.set(box.id, { x: box.x, y: box.y, [axis]: value });
  }
  return positions;
}

export function snap(box, others, tolerance) {
  const result = { x: 0, y: 0, guides: [] };
  for (const axis of ['x', 'y']) {
    const size = axis === 'x' ? 'w' : 'h';
    const cross = axis === 'x' ? 'y' : 'x';
    const depth = axis === 'x' ? 'h' : 'w';
    let best = tolerance;
    let guide;
    const consider = (delta, lines) => {
      if (Math.abs(delta) >= best) return;
      best = Math.abs(delta);
      result[axis] = delta;
      guide = { axis, lines };
    };
    let before = -Infinity, after = Infinity;
    for (const other of others) {
      for (const fraction of [0, 0.5, 1]) {
        const line = other[axis] + other[size] * fraction;
        consider(line - box[axis] - box[size] * fraction, [line]);
      }
      if (other[cross] + other[depth] < box[cross] || other[cross] > box[cross] + box[depth]) continue;
      const end = other[axis] + other[size];
      if (end <= box[axis]) before = Math.max(before, end);
      if (other[axis] >= box[axis] + box[size]) after = Math.min(after, other[axis]);
    }
    if (Number.isFinite(before + after)) {
      const start = (before + after - box[size]) / 2;
      consider(start - box[axis], [before, start, start + box[size], after]);
    }
    if (guide) result.guides.push(guide);
  }
  return result;
}

// The same route is used for painting, picking and erasing.
export function routePoints([x, y], [u, v], route) {
  const mid = (x + u) / 2;
  if (route === 'elbow' && x !== u && y !== v) return [[x, y], [mid, y], [mid, v], [u, v]];
  if (route !== 'curve') return [[x, y], [u, v]];
  return Array.from({ length: 33 }, (_, i) => {
    const t = i / 32, s = 1 - t;
    return [s ** 3 * x + 3 * s * t * mid + t ** 3 * u, y + (v - y) * t * t * (3 - 2 * t)];
  });
}
