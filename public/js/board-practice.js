import { t as _t, T as _T } from './i18n.js';
import { h, icons, toast } from './ui.js';
import { reveal as maskReveal, order } from './maskReveal.js';


export const levels = {
  due: ['!', 'Fällig', '#c14449'],
  soon: ['◷', 'In 7 Tagen', '#d59616'],
  later: ['✓', 'Später', '#23825b'],
  fresh: ['○', 'Neu / offen', '#85838c'],
};

export function heatLevel(cards, now) {
  const active = cards.filter(card => !card.suspended && card.state !== 'new');
  if (!active.length) return 'fresh';
  const next = Math.min(...active.map(card => card.due));
  if (next <= now) return 'due';
  return next <= now + 7 * 86400000 ? 'soon' : 'later';
}

export function maskRect(a, b) {
  const clamp = value => Math.max(0, Math.min(1, value));
  const x = clamp(Math.min(a.x, b.x)), y = clamp(Math.min(a.y, b.y));
  return { x, y, w: clamp(Math.max(a.x, b.x)) - x, h: clamp(Math.max(a.y, b.y)) - y };
}

export function resizeMask(mask, dx, dy) {
  return { ...mask,
    w: Math.min(1 - mask.x, Math.max(0.01, mask.w + dx)),
    h: Math.min(1 - mask.y, Math.max(0.01, mask.h + dy)),
  };
}

export const whole = { x: 0, y: 0, w: 1, h: 1 };
export const canCover = it => ['image', 'note', 'text', 'sticky', 'shape'].includes(it.type);

// Deliberately independent of the store, scheduler, and regular review queue.
export function freeRound(tasks) {
  const queue = [...tasks];
  const first = new Map(), latest = new Map();
  let index = 0, shown = false;
  return {
    get current() { return queue[index]; },
    get shown() { return shown; },
    get count() { return tasks.length; },
    get position() { return index + 1; },
    get total() { return queue.length; },
    reveal() { if (queue[index]) shown = true; },
    rate(grade) {
      const task = queue[index];
      if (!task || !shown || ![1, 2, 3, 4].includes(grade)) return false;
      if (!first.has(task)) {
        first.set(task, grade);
        if (grade < 3) queue.push(task);
      }
      latest.set(task, grade);
      index++;
      shown = false;
      return true;
    },
    summary() {
      const hits = [...first.values()].filter(g => g >= 3).length;
      return { hits, retry: tasks.filter(task => latest.get(task) < 3) };
    },
  };
}

function position(el, box) {
  Object.assign(el.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' });
}

function region(box, mask) {
  return { x: box.x + mask.x * box.w, y: box.y + mask.y * box.h, w: mask.w * box.w, h: mask.h * box.h };
}

export function maskEditor(root, { save, screen, choose, uid }) {
  const surface = h('div', { class: 'mask-layer' });
  const commands = h('div', { class: 'mask-actions', hidden: true });
  const help = h('div', { class: 'mask-help' }, _t('Abdeckung ziehen oder Objekt antippen'),
    h('button', { class: 'btn', onclick: () => choose('select') }, _t('Fertig')));
  surface.append(help, commands);
  root.append(surface);
  let current = null, drag = null;
  const boxes = new Map();
  function update(item, masks) {
    save(item.id, masks);
    current = null;
  }
  function selectMask(item, mask) {
    if (current?.item === item && current.mask === mask && commands.childElementCount) return;
    current = { item, mask };
    commands.replaceChildren(
      h('button', { class: 'btn ghost', onclick: () => {
        const w = Math.min(mask.w, 0.8), h = Math.min(mask.h, 0.8);
        const copy = { id: uid(), w, h, x: Math.min(1 - w, mask.x + 0.08), y: Math.min(1 - h, mask.y + 0.08) };
        update(item, [...item.masks, copy]);
      } }, _t('Duplizieren')),
      h('button', { class: 'btn ghost', onclick: () => update(item, item.masks.filter(m => m.id !== mask.id)) }, _t('Entfernen'))
    );
  }
  function draw(items, editingMasks) {
    help.hidden = !editingMasks;
    commands.hidden = true;
    const keep = new Set();
    for (const item of items) {
      const box = screen(item);
      for (const mask of item.masks || []) {
        const key = item.id + ':' + mask.id;
        keep.add(key);
        if (!boxes.has(key)) {
          const el = h('div', { class: 'mask-outline', dataset: { item: item.id, mask: mask.id } },
            h('i', { class: 'mask-handle' }));
          surface.append(el);
          boxes.set(key, el);
        }
        const el = boxes.get(key);
        const selected = editingMasks && current?.mask.id === mask.id && current.item.id === item.id;
        const bounds = region(box, mask);
        el.classList.toggle('chosen', selected);
        if (el !== drag?.el) position(el, bounds);
        if (selected && !drag) {
          selectMask(item, mask);
          commands.hidden = false;
          commands.style.left = Math.max(6, Math.min(root.clientWidth - commands.offsetWidth - 6, bounds.x)) + 'px';
          commands.style.top = Math.max(6, Math.min(root.clientHeight - 52, bounds.y < 55 ? bounds.y + bounds.h + 8 : bounds.y - 50)) + 'px';
        }
      }
    }
    for (const [key, el] of boxes) if (!keep.has(key)) { el.remove(); boxes.delete(key); }
  }
  function begin(e, item) {
    if (!item || !canCover(item)) { toast(_t('Wähle ein Bild, eine Notiz oder ein Textfeld.')); return; }
    const box = screen(item);
    const target = e.target.closest('.mask-outline');
    const original = item.masks?.find(m => m.id === target?.dataset.mask);
    const el = target || h('div', { class: 'mask-outline chosen' });
    if (!target) surface.append(el);
    const offset = root.getBoundingClientRect();
    const relative = event => ({
      x: (event.clientX - offset.left - box.x) / box.w,
      y: (event.clientY - offset.top - box.y) / box.h,
    });
    const origin = relative(e);
    const resize = e.target.classList.contains('mask-handle');
    drag = { el };
    commands.hidden = true;
    root.setPointerCapture(e.pointerId);
    let next = original;
    function move(event) {
      if (event.pointerId !== e.pointerId) return;
      const p = relative(event), dx = p.x - origin.x, dy = p.y - origin.y;
      if (!original) next = maskRect(origin, p);
      else if (resize) {
        next = resizeMask(original, dx, dy);
      } else next = { ...original,
        x: Math.max(0, Math.min(1 - original.w, original.x + dx)),
        y: Math.max(0, Math.min(1 - original.h, original.y + dy)),
      };
      position(el, region(box, next));
    }
    function finish(event) {
      if (event.pointerId !== e.pointerId) return;
      root.removeEventListener('pointermove', move);
      root.removeEventListener('pointerup', finish);
      root.removeEventListener('pointercancel', finish);
      drag = null;
      if (!target) el.remove();
      if (event.type === 'pointercancel') { if (original) position(el, region(box, original)); return; }
      if (!original && (!next || next.w * box.w < 5 || next.h * box.h < 5)) next = whole;
      const mask = { ...next, id: original?.id || uid() };
      const masks = original ? item.masks.map(m => m === original ? mask : m) : [...item.masks || [], mask];
      commands.replaceChildren();
      current = { item, mask };
      save(item.id, masks);
    }
    root.addEventListener('pointermove', move);
    root.addEventListener('pointerup', finish);
    root.addEventListener('pointercancel', finish);
  }
  return { draw, begin, clear() { current = null; }, get busy() { return !!drag; } };
}

export function practiceView(root, { screen, focus, exit, title }) {
  const panel = h('div', { class: 'practice-panel', 'aria-live': 'polite' });
  const covers = h('div', { class: 'practice-covers' });
  const done = h('button', { class: 'btn', onclick: exit }, _t('Beenden'));
  const overlay = h('div', { class: 'practice', hidden: true }, covers,
    h('div', { class: 'practice-top' }, h('strong', {}, _t('Freies Üben')), done), panel);
  root.append(overlay);
  let round, elements, mask, peeked = false, hold = 0;
  function start(tasks) {
    mask ||= maskReveal(covers);
    mask.stop();
    round = freeRound(tasks);
    overlay.hidden = false;
    elements = new Map(tasks.map(task => [task, h('div', { class: 'practice-mask' }, '?')]));
    covers.replaceChildren(...elements.values());
    next();
  }
  function draw() {
    if (!round?.current) return;
    for (const [task, el] of elements) {
      const active = task === round.current;
      el.classList.toggle('active', active);
      el.classList.toggle('revealed', active && round.shown);
      el.style.zIndex = active ? '1' : '0';
      position(el, region(screen(task.item), task.mask));
    }
  }
  function next() {
    peeked = false;
    if (!round.current) {
      const { hits, retry } = round.summary();
      covers.replaceChildren();
      panel.replaceChildren(h('strong', {}, Math.round(hits * 100 / round.count) + _t(' % beim ersten Versuch')),
        h('span', {}, _T`${hits} von ${round.count} sicher`),
        retry.length ? h('div', { class: 'retry-list' }, _t('Noch üben: ') + retry.map(title).join(' · ')) : h('span', {}, _t('Alle Aufgaben geschafft')),
        ...(retry.length ? [h('button', { class: 'btn primary', onclick: () => start(retry) }, _t('Schwierige wiederholen'))] : []),
        h('button', { class: 'btn', onclick: exit }, _t('Zum Canvas')));
    } else {
      focus(round.current.item);
      draw();
      panel.replaceChildren(h('span', {}, (round.position > round.count ? _t('Wiederholung · ') : '') + round.position + ' / ' + round.total),
        h('button', { class: 'btn primary', onclick: () => reveal() }, _t('Aufdecken'), h('kbd', {}, _t('Leertaste'))),
        h('span', { class: 'peek-hint' }, _t('Gedrückt halten: kurz spicken')));
    }
    root.focus({ preventScroll: true });
  }
  // The cover opens as a mask, from the spot that was clicked or from its centre.
  function reveal(point) {
    if (!round?.current || round.shown) return;
    const el = elements.get(round.current);
    round.reveal();
    draw();
    mask.open(el, point, order[[...elements.keys()].indexOf(round.current) % order.length]);
    panel.replaceChildren(...[_t('Nochmal'), _t('Schwer'), _t('Gut'), _t('Leicht')].map((label, index) =>
      h('button', { class: 'btn rate r' + (index + 1), onclick: () => rate(index + 1) }, label, h('kbd', {}, index + 1))));
    root.focus({ preventScroll: true });
  }
  function rate(grade) {
    const el = elements?.get(round?.current);
    if (round?.rate(grade)) { mask.reset(el); next(); }
  }
  const spot = e => {
    const el = round?.current && !round.shown && elements.get(round.current);
    if (!el) return null;
    const r = el.getBoundingClientRect(), x = e.clientX - r.x, y = e.clientY - r.y;
    return { el, at: [Math.max(0, Math.min(r.width, x)), Math.max(0, Math.min(r.height, y))], inside: x >= 0 && y >= 0 && x <= r.width && y <= r.height };
  };
  // Holding the pointer on a cover opens a small window that follows it. Letting go closes it again.
  covers.addEventListener('pointerdown', e => {
    clearTimeout(hold);
    peeked = false;
    const s = e.button === 0 && spot(e);
    if (s && s.inside) hold = setTimeout(() => { peeked = true; mask.peek(s.el, s.at); }, 240);
  });
  covers.addEventListener('pointermove', e => { const s = mask?.peeking && spot(e); if (s) mask.peek(s.el, s.at); });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) covers.addEventListener(type, () => { clearTimeout(hold); mask?.close(); });
  covers.addEventListener('click', e => { if (peeked) { peeked = false; return; } reveal(spot(e)?.at); });
  return {
    start, draw,
    key(e) {
      if (e.key === 'Escape') exit();
      else if (e.target.closest?.('button') && [' ', 'Enter'].includes(e.key)) return;
      else if (e.key === ' ' || e.key === 'Enter') reveal();
      else if (/^[1-4]$/.test(e.key)) rate(Number(e.key));
      else return;
      e.preventDefault();
    },
    end() { clearTimeout(hold); mask?.stop(); round = null; elements = null; overlay.hidden = true; covers.replaceChildren(); panel.replaceChildren(); },
  };
}
