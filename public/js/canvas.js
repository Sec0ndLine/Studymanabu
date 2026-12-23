// The board: a near-infinite canvas with notes (that are real notes/flashcards),
// sticky notes, text, shapes, arrows, frames, images and pressure-sensitive ink.
//
// Rendering: every visible item is positioned relative to the camera each frame
// (screen = (world - cam) * zoom), so precision is exact anywhere on the plane.
// Only items inside the viewport are drawn; tiny items are drawn as simple blocks
// on a canvas instead of DOM, which keeps zoomed-out views of huge boards fast.

import { t as _t, T as _T } from './i18n.js';
import { api } from './net.js';
import * as S from './store.js';
import * as KB from './kb.js';
import * as AV from './aiview.js';
import { noteTree, plantTree } from './decks.js';
import * as C from './camera.js';
import { packStroke, outline, hitStroke, pointInPoly } from './ink.js';
import { render as renderMarkup, esc } from './markup.js';
import { h, icons, menu, toast, debounce, promptBox } from './ui.js';
import { getCaret, setCaret } from './editor.js';
import { makeDock, button, glyph, keys } from './board-tools.js';
import * as Layout from './board-layout.js';
import { maskEditor, practiceView, heatLevel, levels, whole, canCover } from './board-practice.js';
import { closeMenu } from './ui.js';
import { companion } from './companion.js';
import { cut as cutCards, snapshot } from './miniActs.js';
import { residents } from './residents.js';
import { t, tn } from './i18n.js';
import { openKnowledge } from './knowledge.js';
import { areaAt, cardsIn, eat as keepCards, living, newcomers, rescue, scopeOf } from './homes.js';
import { flight } from './flight.js';
import { travel } from './shelf.js';
import { miniTray } from './miniTray.js';
import { crosses } from './miniMoves.js';
import { held } from '../werkstatt/sword.js';
import { activeMini } from './miniTime.js';
import { cardDialog, noteCardItems, undoToast } from './cardui.js';
import * as RS from './resize.js';
import { ti, alignIcons, COLORS, getRange, setRange, wordAt, toggleWrap, setColor, toggleLines, continueList, LINE_PREFIX } from './doctools.js';

const PLAIN = (() => { const d = document.createElement('div'); d.contentEditable = 'plaintext-only'; return d.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true'; })();

export const STICKY_COLORS = ['#fff3a3', '#ffd6a5', '#ffc9de', '#d4c4ff', '#c4e3ff', '#c8f0c8'];
export const INK_COLORS = ['ink', '#d1453b', '#2f6fd6', '#2f8f5b', '#e08a1e', '#8a4fd0'];
const SIZES = { pen: [1.5, 3, 6, 12], marker: [10, 18, 30] };
const DEFAULT_H = { note: 64, sticky: 200, text: 40, shape: 120, image: 200, frame: 600 };
const RESIZABLE = new Set(['note', 'sticky', 'text', 'shape', 'image', 'frame']);
const TEXTUAL = new Set(['note', 'sticky', 'text', 'shape']);         // items with formattable text
const MIN_SIZE = { note: [80, 30], text: [30, 20], sticky: [60, 40], shape: [24, 24], image: [16, 16], frame: [120, 80] };
const VALIGN = { top: 'start', middle: 'center', bottom: 'end' };
// Bereiche (frames): Rahmen und Titelgröße
const FRAME_BORDERS = { thin: ['1.5px', 'dashed', 'Dünn gestrichelt'], bold: ['3px', 'dashed', 'Dick gestrichelt'], solid: ['3px', 'solid', 'Dick durchgezogen'] };
const FRAME_TITLE = { s: [13, 'Titel klein'], m: [22, 'Titel mittel'], l: [36, 'Titel groß'] };
const frameBorder = (it) => (FRAME_BORDERS[it.border] ? it.border : 'thin');
const frameTitle = (it) => (FRAME_TITLE[it.titleSize] ? it.titleSize : 's');
const ALIGNS = ['left', 'center', 'right'], VALIGNS = ['top', 'middle', 'bottom'];
const alignOf = (it) => it.align || (it.type === 'shape' ? 'center' : 'left');
const valignOf = (it) => it.valign || (it.type === 'shape' ? 'middle' : 'top');
const DOM_TYPES = new Set(['note', 'sticky', 'text', 'shape', 'image', 'frame']);
const LOD_PX = 34;           // below this on-screen width, an item is drawn as a block
let clipboard = null;        // internal copy/paste between boards

const routes = ['arrow', 'curve', 'elbow'];
const shapes = ['rect', 'ellipse', 'frame', 'triangle', 'diamond'];
const menuTargets = '.miniPet, .miniPeek, .miniTray, .spreadBar, .petSay, .board-hint, .toolbar, .zoombar, .minimap, .navpanel, .selbar, .board-pop, .board-wheel, .mask-actions, .mask-help, .focus-exit, .heat-key';

export function mountBoard(view, boardId, app) {
  view.classList.add('board-view');
  const root = h('div', { class: 'board', tabindex: '-1' });
  const bg = h('canvas', { class: 'bg' });
  const layer = h('div', { class: 'layer' });
  const fg = h('canvas', { class: 'fg' });
  root.append(bg, layer, fg);
  view.append(root);
  const bgx = bg.getContext('2d'), fgx = fg.getContext('2d');

  // ---------- state ----------
  let W = 0, H = 0, DPR = 1;
  let cam = S.settings['cam:' + boardId] || null;
  let tool = 'select';
  const style = { color: S.settings.boardColor || 'ink', size: { pen: 1, marker: 1 }, sticky: STICKY_COLORS[0] };
  let selection = new Set();
  let editing = null;                 // item id whose text is being edited
  let gesture = null;                 // current pointer interaction
  let spaceDown = false;
  let penSeen = !!S.settings.penSeen;
  const touches = new Map();          // pointerId -> [x, y] for pinch
  let pinch = null;
  const dom = new Map();              // item id -> { el, sig }
  const pathCache = new Map();        // ink item id -> { ref, path }
  let dirty = true, raf = 0, destroyed = false;
  let colors = readColors();
  let showMinimap = S.settings.minimap !== false;
  let showNav = false;
  let anim = null;
  // connecting: dots around the hovered/selected card, and grab handles on a selected arrow's ends
  const CONNECTABLE = new Set(['note', 'sticky', 'text', 'shape', 'image']);
  let hoverId = null, dots = [], arrowHandles = null, overDot = false, overHandle = false;
  // resizing: handles around the selection (screen coordinates, set while drawing)
  let rsBox = null;
  let frameLabels = [];               // zoomed out: frame names in the middle of their frame (screen rects)
  let lastMiddle = 0;                 // time of the last middle-button press (Linux pastes the primary selection on it)

  const saveCam = debounce(() => S.setSetting('cam:' + boardId, cam), 500);

  // ---------- UI chrome ----------
  const toolbar = h('div', { class: 'toolbar' });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let branches = new Map(), hidden = new Set(), kept = new Set(), homes = new Set(), focused = [];
  let training = null, heat = false, hold = null, lastRadial = 0;
  let snapEnabled = S.settings.boardSnap !== false;
  const born = new Map();
  const spreadOut = new Map(); // Minis that show what they keep: home id → { before, goal } (cameras)
  let flying = null, flyNow = 0, whenLanded = null, leaving = null; // leaving: cards on their way into a Mini, still drawn
  const arrowStyle = { tips: 'end', size: 2 };
  const shapeStyle = { size: 2 };
  const selected = () => [...selection].map(id => S.items.get(id)).filter(Boolean);
  const scopeItems = () => boardItems().filter(it => !hidden.has(it.id));
  const refresh = () => { dirty = true; selbar.dataset.key = ''; };
  // grip: drag the toolbar to any edge (top, bottom, left, right); the choice is remembered
  const grip = h('div', { class: 'grip', title: _t('Leiste an einen Rand ziehen'), html: '<svg viewBox="0 0 8 18"><g fill="currentColor"><circle cx="2" cy="3" r="1.4"/><circle cx="6" cy="3" r="1.4"/><circle cx="2" cy="9" r="1.4"/><circle cx="6" cy="9" r="1.4"/><circle cx="2" cy="15" r="1.4"/><circle cx="6" cy="15" r="1.4"/></g></svg>' });
  toolbar.append(grip);
  const DOCKS = ['bottom', 'top', 'left', 'right'];
  root.dataset.dock = DOCKS.includes(S.settings.toolbarDock) ? S.settings.toolbarDock : 'bottom';
  grip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    grip.setPointerCapture(e.pointerId);
    const hintEl = h('div', { class: 'dock-hint' }); hintEl.hidden = true;
    root.append(hintEl);
    toolbar.classList.add('dragging');
    let target = root.dataset.dock;
    const edgeAt = (ev) => {
      const r = root.getBoundingClientRect();
      const x = ev.clientX - r.left, y = ev.clientY - r.top;
      const d = { left: x, right: r.width - x, top: y, bottom: r.height - y };
      return DOCKS.reduce((a, b) => (d[a] <= d[b] ? a : b));
    };
    const showHint = (edge) => {
      const r = root.getBoundingClientRect();
      const long = edge === 'top' || edge === 'bottom';
      const tw = Math.min(long ? toolbar.offsetWidth || 560 : 56, r.width - 32), th = long ? 56 : Math.min(toolbar.offsetHeight || 560, r.height - 32);
      Object.assign(hintEl.style, {
        width: (long ? tw : 56) + 'px', height: (long ? 56 : th) + 'px',
        left: edge === 'left' ? '8px' : edge === 'right' ? 'auto' : (r.width - tw) / 2 + 'px',
        right: edge === 'right' ? '8px' : 'auto',
        top: edge === 'top' ? '8px' : edge === 'bottom' ? 'auto' : (r.height - th) / 2 + 'px',
        bottom: edge === 'bottom' ? '8px' : 'auto',
      });
      hintEl.hidden = false;
    };
    const move = (ev) => { target = edgeAt(ev); showHint(target); };
    const up = () => {
      grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
      toolbar.classList.remove('dragging'); hintEl.remove();
      if (target !== root.dataset.dock) { root.dataset.dock = target; S.setSetting('toolbarDock', target); dirty = true; }
    };
    grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
  });
  const dock = makeDock(root, toolbar, {
    choose: setTool, action: dockAction, styles: toolStyles, saved: S.settings.boardVariants,
    remember: variants => S.setSetting('boardVariants', variants),
  });

  const zoomLabel = h('button', { class: 'zl', title: _t('Auf 100 % (Strg+0)'), onclick: () => animateTo(C.zoomAt(cam, W / 2, H / 2, 1 / cam.z)) });
  const miniBtn = h('button', { class: 'icon-btn' + (showMinimap ? ' on' : ''), title: _t('Minikarte'), dataset: { map: '' }, html: icons.map, onclick: () => { showMinimap = !showMinimap; S.setSetting('minimap', showMinimap); minimap.hidden = !showMinimap; miniBtn.classList.toggle('on', showMinimap); dirty = true; } });
  const navBtn = h('button', { class: 'icon-btn', title: _t('Bereiche & Ansichten'), html: icons.list, onclick: () => { showNav = !showNav; navBtn.classList.toggle('on', showNav); drawNav(); } });
  const zoombar = h('div', { class: 'zoombar' },
    navBtn, miniBtn,
    h('button', { class: 'icon-btn', title: _t('Herauszoomen (Strg −)'), html: icons.minus, onclick: () => animateTo(C.zoomAt(cam, W / 2, H / 2, 1 / 1.6), 200) }),
    zoomLabel,
    h('button', { class: 'icon-btn', title: _t('Hineinzoomen (Strg +)'), html: icons.plus, onclick: () => animateTo(C.zoomAt(cam, W / 2, H / 2, 1.6), 200) }),
    h('button', { class: 'icon-btn', title: _t('Alles zeigen (Umschalt+1)'), html: icons.fit, onclick: () => fitAll() }));
  const minimap = h('div', { class: 'minimap', title: _t('Klicken oder ziehen zum Navigieren') });
  const mm = h('canvas'); minimap.append(mm);
  minimap.hidden = !showMinimap;
  const nav = h('div', { class: 'navpanel' }); nav.hidden = true;
  const hint = h('div', { class: 'board-hint' },
    h('span', { html: glyph('mind') }),
    h('strong', {}, _t('Womit möchtest du anfangen?')),
    h('div', {}, button('note', _t('Notiz erstellen'), () => insertCenter('note'), _t('Notiz')),
      button('mind', _t('Mindmap erstellen'), () => insertCenter('mind'), _t('Mindmap')),
      button('image', _t('Bild einfügen'), () => dockAction('image'), _t('Bild'))),
    h('small', {}, _t('Doppelklick für eine Notiz · Tab für einen neuen Ast')));
  const selbar = h('div', { class: 'selbar' }); selbar.hidden = true;
  // format bar while the text of a board item is being edited (shares the look of the selection bar)
  const editbar = h('div', { class: 'selbar editbar' }); editbar.hidden = true;
  let editColors = false;
  root.append(toolbar, zoombar, minimap, nav, hint, selbar, editbar);

  const focusShade = h('div', { class: 'focus-shade', hidden: true });
  const focusExit = button('close', _t('Fokus beenden'), () => setFocus([]), _t('Fokus beenden'));
  focusExit.classList.add('focus-exit');
  focusExit.hidden = true;
  const heatKey = h('div', { class: 'heat-key', hidden: true },
    ...Object.values(levels).map(([symbol, name, color]) => h('span', {}, h('b', { style: { background: color } }, symbol), _t(name))),
    button('close', _t('Lernstand ausblenden'), () => toggleHeat()));
  const spreadBar = h('div', { class: 'spreadBar', hidden: true });
  root.append(focusShade, focusExit, heatKey, spreadBar);
  const screen = it => {
    const r = rectOf(it), [x, y] = toS(r.x, r.y);
    return { x, y, w: r.w * cam.z, h: r.h * cam.z };
  };
  const masks = maskEditor(root, { screen, choose: setTool, uid: S.uid,
    save(id, values) { if (S.items.has(id)) S.putItem(id, { masks: values }); refresh(); },
  });
  const practice = practiceView(root, {
    screen, exit: endPractice,
    title: ({ item, index }) => (S.nodes.get(item.node)?.text || item.text || item.alt || _t('Bild')).slice(0, 60) + ' · ' + (index + 1),
    focus(item) {
      const room = Math.max(100, H - 164);
      const parent = S.items.get(item.branchOf);
      const bounds = parent ? C.unionRect([rectOf(parent), rectOf(item)]) : rectOf(item);
      const pad = Math.min(64, W / 6, room / 6);
      const target = C.fitRect(bounds, W, room, pad, 2);
      if (parent && item.w * target.z < Math.min(155, W / 3)) Object.assign(target, C.fitRect(rectOf(item), W, room, pad, 2));
      target.y -= 58 / target.z;
      animateTo(target, 240);
    },
  });

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    return { ink: cs.getPropertyValue('--ink').trim() || '#222', grid: cs.getPropertyValue('--grid').trim() || 'rgba(0,0,0,.2)', card: cs.getPropertyValue('--card').trim() || '#fff', line: cs.getPropertyValue('--line-2').trim() || '#ccc', sel: cs.getPropertyValue('--sel').trim() || '#2b7cff', accent: cs.getPropertyValue('--accent').trim() || '#2f6f4f', panel: cs.getPropertyValue('--panel').trim() || '#fff' };
  }
  const colorOf = (c) => (c === 'ink' || !c ? colors.ink : c);
  const mq = matchMedia('(prefers-color-scheme: dark)');
  const onTheme = () => { colors = readColors(); pathCache.clear(); dirty = true; };
  mq.addEventListener('change', onTheme);

  function setTool(t) {
    if (editing) stopEditing();
    tool = t;
    root.dataset.tool = t;
    dock.close();
    dock.sync(t);
    if (t !== 'cover') masks.clear();
    if (t !== 'select' && t !== 'lasso') select([]);
    if (t !== 'select') { hoverId = null; delete root.dataset.rs; }
    dirty = true;
  }

  function dockAction(id, point = [W / 2, H / 2]) {
    const [x, y] = toW(...point);
    const notes = selected().filter(it => it.type === 'note');
    if (id === 'image') pickImage(x, y);
    if (id === 'doc') app.pickNode(node => {
      if (node !== boardId) select([placeNodeAt(node, x, y)]);
    });
    if (id === 'deck') cardDialog();
    if (id === 'ai') app.tutor.open();
    if (id === 'cards') app.aiCards(notes.length ? { boardId, itemIds: notes.map(n => n.id) } : { boardId });
    if (id === 'explain') {
      const note = notes[0];
      if (!note) return toast(_t('Wähle zuerst eine Notiz aus.'));
      app.tutor.ask(() => { const text = AV.itemHidden(note) ? null : AV.noteText(note.node); return text && _t('Erkläre mir diese Notiz verständlich, mit Beispiel:\n') + text; });
    }
  }

  function colorRow(palette, active, apply) {
    return h('div', { class: 'board-colors' }, palette.map((c, i) => h('button', {
      class: 'swatch' + (active === c ? ' on' : ''), style: { background: colorOf(c) },
      title: (palette === STICKY_COLORS ? [_t('Gelb'), _t('Apricot'), _t('Rosa'), _t('Flieder'), _t('Hellblau'), _t('Hellgrün')] :
        [_t('Tinte'), _t('Rot'), _t('Blau'), _t('Grün'), _t('Orange'), _t('Violett')])[i],
      onclick: () => apply(c),
    })));
  }

  function toolStyles(t, activate) {
    const pen = t === 'pen' || t === 'marker';
    if (!pen && !shapes.includes(t) && !routes.includes(t) && !['sticky', 'text', 'heading', 'bullet'].includes(t)) return;
    const sticky = t === 'sticky';
    const box = h('div', { class: 'board-style' }, colorRow(sticky ? STICKY_COLORS : INK_COLORS,
      sticky ? style.sticky : style.color, c => {
        if (sticky) style.sticky = c;
        else { style.color = c; S.setSetting('boardColor', c); }
        activate(t);
      }));
    if (pen || routes.includes(t) || shapes.includes(t) && t !== 'frame') {
      const target = routes.includes(t) ? arrowStyle : shapeStyle;
      const sizes = pen ? SIZES[t] : [1, 2, 4, 6];
      box.append(h('div', { class: 'board-sizes' }, sizes.map((size, index) => h('button', {
        class: 'size-btn' + ((pen ? style.size[t] === index : target.size === size) ? ' on' : ''),
        title: _t('Stärke ') + size, style: { '--d': Math.min(19, size + 3) + 'px', '--c': colorOf(style.color) },
        onclick: () => { if (pen) style.size[t] = index; else target.size = size; activate(t); },
      }))));
    }
    return box;
  }

  function insertCenter(type) {
    const [x, y] = toW(W / 2, H / 2);
    createText(type, x - 120, y - 32);
  }

  function createText(type, x, y) {
    let id;
    if (type === 'mind' || type === 'note') id = addNoteAt(x, y, { mind: type === 'mind' });
    else if (type === 'sticky') id = addItem(type, x, y);
    else id = addItem('text', x, y, { text: ({ heading: '# ', bullet: '- ' })[type] || '' });
    setTool('select');
    startEditing(id);
  }

  // ---------- geometry ----------
  /** Where an item is right now. While cards fly out of a Mini or back into it, that is on their way. */
  function rectOf(it) { const r = placeOf(it); return flying && it.type !== 'arrow' ? flying.rect(it.id, r, flyNow) : r; }
  function placeOf(it) {
    if (it.type === 'frame' && it.folded && !training) return { x: it.x, y: it.y, w: Math.min(260, it.w), h: 48 };
    if (it.type === 'arrow') {
      const [a, b] = arrowEnds(it);
      const pad = (it.size || 2) * 4;
      return { x: Math.min(a[0], b[0]) - pad, y: Math.min(a[1], b[1]) - pad, w: Math.abs(a[0] - b[0]) + 2 * pad, h: Math.abs(a[1] - b[1]) + 2 * pad };
    }
    return { x: it.x, y: it.y, w: it.w || 1, h: it.h || DEFAULT_H[it.type] || 50 };
  }
  const centerOf = (r) => [r.x + r.w / 2, r.y + r.h / 2];
  function clipToRect(r, from, toward, gap) {
    const [cx, cy] = centerOf(r);
    const dx = toward[0] - cx, dy = toward[1] - cy;
    if (!dx && !dy) return [cx, cy];
    const sx = dx ? (r.w / 2 + gap) / Math.abs(dx) : Infinity, sy = dy ? (r.h / 2 + gap) / Math.abs(dy) : Infinity;
    const s = Math.min(sx, sy, 1);
    return [cx + dx * s, cy + dy * s];
  }
  function arrowEnds(it) {
    const A = it.from && S.items.get(it.from), B = it.to && S.items.get(it.to);
    let p1 = A ? centerOf(rectOf(A)) : [it.x1, it.y1];
    let p2 = B ? centerOf(rectOf(B)) : [it.x2, it.y2];
    const gap = 6;
    if (A) p1 = clipToRect(rectOf(A), p1, p2, gap);
    if (B) p2 = clipToRect(rectOf(B), p2, p1, gap + 2);
    return [p1, p2];
  }
  const boardItems = () => S.itemsOf(boardId);
  function visibleItems(margin = 200) {
    const v = C.viewRect(cam, W, H, margin);
    const out = [];
    for (const it of boardItems()) if ((training ? !kept.has(it.id) && !(it.type === 'arrow' && (kept.has(it.from) || kept.has(it.to))) : !hidden.has(it.id)) && C.intersects(rectOf(it), v)) out.push(it);
    out.sort((a, b) => (a.type === 'frame' ? 0 : 1) - (b.type === 'frame' ? 0 : 1) || (a.z || 0) - (b.z || 0));
    return out;
  }
  const maxZ = () => boardItems().reduce((m, it) => Math.max(m, it.z || 0), 0);
  const toW = (sx, sy) => C.toWorld(cam, sx, sy);
  const toS = (wx, wy) => C.toScreen(cam, wx, wy);
  function localPoint(e) { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  // ---------- camera ----------
  function setCam(c, save = true) {
    cam = { x: c.x, y: c.y, z: C.clampZoom(c.z) };
    dirty = true;
    if (save && !training) saveCam();
  }
  /** The drive of the library: the zoom grows evenly and the target stays on a straight line. */
  function driveTo(target, ms) {
    if (reduced.matches) { anim = null; setCam(target); return; }
    const mid = (c) => ({ x: c.x + W / 2 / c.z, y: c.y + H / 2 / c.z, z: c.z }), from = mid(cam), to = mid(target), t0 = performance.now();
    anim = { step: (now) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms)), c = travel(from, to, t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
      setCam({ x: c.x - W / 2 / c.z, y: c.y - H / 2 / c.z, z: c.z }, t === 1);
      if (t === 1) anim = null;
    } };
    dirty = true;
  }
  function animateTo(target, ms = 420) {
    if (reduced.matches) { anim = null; setCam(target); return; }
    const from = { ...cam }, t0 = performance.now();
    anim = { step: (now) => {
      const t = Math.min(1, (now - t0) / ms);
      setCam(C.lerpCam(from, target, t, W, H), t === 1);
      if (t === 1) anim = null;
    } };
    dirty = true;
  }
  function contentRect() { return C.unionRect(scopeItems().map(rectOf)); }
  function fitAll() { animateTo(C.fitRect(contentRect(), W, H, 80, 1.2)); }
  function fitSelection() { const r = C.unionRect([...selection].map((id) => S.items.get(id)).filter(Boolean).map(rectOf)); if (r) animateTo(C.fitRect(r, W, H, 100, 2)); }

  // ---------- render loop ----------
  function resize() {
    const r = root.getBoundingClientRect();
    bgKey = '';                       // a new size empties the canvas
    W = Math.max(1, r.width); H = Math.max(1, r.height); DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    for (const c of [bg, fg]) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); }
    const mr = minimap.getBoundingClientRect();
    mm.width = Math.round((mr.width || 200) * DPR); mm.height = Math.round((mr.height || 140) * DPR);
    if (!cam) cam = boardItems().length ? C.fitRect(contentRect(), W, H, 80, 1) : { x: -W / 2, y: -H / 3, z: 1 };
    dirty = true;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(root);
  bg.addEventListener('contextrestored', () => { bgKey = ''; dirty = true; }); // after a reset of the graphics driver it is empty

  function loop(now) {
    if (destroyed) return;
    raf = requestAnimationFrame(loop);
    if (anim) anim.step(now);
    if (flying) { flyNow = now; dirty = true; if (flying.over(now)) landed(); }
    if (!dirty) return;
    dirty = false;
    for (const [id, start] of born) {
      if (now - start > 240) born.delete(id);
      else dirty = true;
    }
    frame();
  }

  let boardNodes = new Set();
  function frame() {
    boardNodes = new Set(boardItems().filter((it) => it.type === 'note').map((it) => it.node));
    const vis = visibleItems();
    drawBackground(vis);
    syncDom(vis);
    drawForeground(vis);
    const zoom = C.zoomLabel(cam.z);
    if (zoomLabel.textContent !== zoom) zoomLabel.textContent = zoom; // writing the same text again costs a layout of the page
    hint.hidden = boardItems().length > 0 || tool !== 'select' || !!training;
    masks.draw(training ? [] : vis, tool === 'cover');
    if (training) practice.draw();
    if (focused.length) drawFocus();
    if (heat && !training) drawHeat(vis);
    updateSelbar();
    if (showMinimap) drawMinimapSoon();
  }

  let bgKey = '';                     // view and colours the grid was drawn for; '' when small items lie on it as well
  function drawBackground(vis) {
    const mode = S.settings.grid || 'dots', small = vis.some((it) => DOM_TYPES.has(it.type) && it.type !== 'frame' && rectOf(it).w * cam.z < LOD_PX);
    const key = small ? '' : [cam.x, cam.y, cam.z, bg.width, bg.height, W, H, mode, colors.grid].join();
    if (key && key === bgKey) return; // something moved, but not the view
    bgKey = key;
    bgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    bgx.clearRect(0, 0, W, H);
    if (mode !== 'none') {
      const g = C.gridLevels(cam.z, mode === 'dots' ? 22 : 18);
      drawGrid(g.step * 10, 1, 1.6, mode);
      drawGrid(g.step, 0.75, 1.1, mode);
      if (g.fade > 0.02) drawGrid(g.fine, 0.5 * g.fade, 1, mode);
    }
    // level-of-detail blocks for items too small to show as DOM
    for (const it of vis) {
      if (!DOM_TYPES.has(it.type) || it.type === 'frame') continue;
      const r = rectOf(it);
      if (r.w * cam.z >= LOD_PX) continue;
      const [sx, sy] = toS(r.x, r.y);
      const w = Math.max(1, r.w * cam.z), hh = Math.max(1, r.h * cam.z);
      bgx.fillStyle = it.type === 'sticky' ? (it.color || STICKY_COLORS[0]) : it.type === 'image' ? '#9aa39a' : it.type === 'shape' ? 'transparent' : colors.card;
      if (it.type === 'text') { bgx.fillStyle = colors.ink; bgx.globalAlpha = 0.35; bgx.fillRect(sx, sy + hh * 0.3, w, Math.max(1, hh * 0.3)); bgx.globalAlpha = 1; continue; }
      if (it.type === 'shape') { bgx.strokeStyle = colorOf(it.color); bgx.lineWidth = 1; bgx.strokeRect(sx, sy, w, hh); continue; }
      bgx.fillRect(sx, sy, w, hh);
      if (it.type === 'note') { bgx.strokeStyle = colors.line; bgx.lineWidth = 1; bgx.strokeRect(sx + 0.5, sy + 0.5, w, hh); }
    }
    // frames at LOD: outline only (their DOM shows at any size, but draw title-less box when tiny)
  }

  function drawGrid(step, alpha, dot, mode) {
    const px = step * cam.z;
    if (px < 6 || alpha <= 0) return;
    const x0 = Math.floor(cam.x / step) * step, y0 = Math.floor(cam.y / step) * step;
    const cols = Math.ceil(W / px) + 2, rows = Math.ceil(H / px) + 2;
    if (cols * rows > 40000) return;
    bgx.globalAlpha = alpha;
    bgx.fillStyle = colors.grid;
    bgx.strokeStyle = colors.grid;
    if (mode === 'lines') {
      bgx.lineWidth = 1;
      bgx.beginPath();
      for (let i = 0; i < cols; i++) { const sx = Math.round((x0 + i * step - cam.x) * cam.z) + 0.5; bgx.moveTo(sx, 0); bgx.lineTo(sx, H); }
      for (let j = 0; j < rows; j++) { const sy = Math.round((y0 + j * step - cam.y) * cam.z) + 0.5; bgx.moveTo(0, sy); bgx.lineTo(W, sy); }
      bgx.stroke();
    } else {
      for (let i = 0; i < cols; i++) {
        const sx = (x0 + i * step - cam.x) * cam.z;
        for (let j = 0; j < rows; j++) bgx.fillRect(sx - dot / 2, (y0 + j * step - cam.y) * cam.z - dot / 2, dot, dot);
      }
    }
    bgx.globalAlpha = 1;
  }

  // ---------- DOM items ----------
  function syncDom(vis) {
    const keep = new Set();
    for (const it of vis) {
      if (!DOM_TYPES.has(it.type)) continue;
      const r = rectOf(it), own = flying ? placeOf(it) : r;
      if (it.type !== 'frame' && r.w * cam.z < LOD_PX && editing !== it.id) continue;
      if (it.type === 'frame' && r.w * cam.z < 8) continue;
      keep.add(it.id);
      let entry = dom.get(it.id);
      if (!entry) { entry = { el: h('div', { class: 'it', dataset: { id: it.id } }), sig: '' }; dom.set(it.id, entry); }
      const sig = signature(it);
      if (sig !== entry.sig && (editing !== it.id || !entry.el.firstChild)) { buildItem(entry.el, it); entry.sig = sig; entry.measure = true; }
      else if (editing === it.id) entry.sig = '';
      const [sx, sy] = toS(r.x, r.y);
      entry.el.style.transform = `translate(${sx}px, ${sy}px) scale(${own === r ? cam.z : cam.z * r.w / own.w})`;
      if (born.has(it.id) && !entry.entered) {
        entry.entered = true;
        entry.el.animate([{ opacity: 0, scale: '0.92' }, { opacity: 1, scale: '1' }], { duration: 180, easing: 'ease-out' });
      }
      entry.el.style.width = (own.w || 240) + 'px';
      if (it.type !== 'note' && it.type !== 'text') entry.el.style.height = own.h + 'px';
      else entry.el.style.minHeight = it.minH ? it.minH + 'px' : '';
      if (TEXTUAL.has(it.type)) applyAlign(entry.el, it);
      entry.el.style.zIndex = it.type === 'frame' ? 0 : 1 + Math.round((it.z || 0) % 100000);
      entry.el.classList.toggle('sel', selection.has(it.id));
      entry.el.classList.toggle('map-root', !!it.mind && !it.branchOf);
      entry.el.classList.toggle('folded', !!it.folded && !training);
      if (entry.el.parentNode !== layer) layer.append(entry.el);
    }
    for (const [id, entry] of dom) if (!keep.has(id)) { entry.el.remove(); dom.delete(id); }
    // measure auto-height items (notes, text) and store their height for culling/arrows
    for (const id of keep) {
      const it = S.items.get(id);
      const entry = dom.get(id);
      if (!it || (it.type !== 'note' && it.type !== 'text') || !entry.measure) continue;
      entry.measure = false;
      const hgt = entry.el.offsetHeight;
      if (!training && hgt && Math.abs((it.h || 0) - hgt) > 1.5) { S.putItem(id, { h: hgt }, { undo: false }); }
    }
  }

  function signature(it) {
    // Where it lies does not change its content: a dragged item is moved, not built again.
    let s = JSON.stringify({ ...it, x: 0, y: 0, ...(it.type === 'note' || it.type === 'text' ? { h: 0 } : {}) });
    if (it.type === 'note') {
      const n = S.nodes.get(it.node);
      s += '|' + (n ? n.text + '|' + (n.private ? 1 : 0) + '|' + childPreview(it).map((c) => c.text).join('\u0001') + '|' + cardFlag(it.node) : 'missing');
    }
    return s;
  }
  function onThisBoard(nodeId) { return boardNodes.has(nodeId); }
  function childPreview(it) {
    return S.childrenOf(it.node).map((id) => S.nodes.get(id)).filter((n) => n && !onThisBoard(n.id));
  }
  function cardFlag(nodeId) {
    const cs = S.cardsOf(nodeId);
    if (!cs.length) return '';
    const now = Date.now();
    const due = cs.filter((c) => c.state !== 'new' && c.due <= now).length;
    return due ? _T`${due} fällig` : tn('{n} Karte', '{n} Karten', cs.length);
  }

  function buildItem(el, it) {
    el.className = 'it it-' + it.type;
    el.innerHTML = '';
    el.style.background = ''; el.style.border = ''; el.style.borderRadius = '';
    if (it.type === 'note') {
      const n = S.nodes.get(it.node);
      if (!n) { el.classList.add('missing'); el.append(h('div', { class: 'nt' }, _t('Gelöschte Notiz'))); return; }
      const local = n.parent === boardId || KB.isUnder(n.id, boardId);
      if (!n.parent) el.classList.add('doc');
      if (!local) el.classList.add('portal');
      if (it.color) el.style.borderTop = `4px solid ${colorOf(it.color)}`;
      el.append(h('button', { class: 'open', title: _t('Als Dokument öffnen'), html: icons.open, onpointerdown: (e) => e.stopPropagation(), onclick: (e) => { e.stopPropagation(); app.open(n.id, { asDoc: !!n.parent }); } }));
      el.append(h('div', { class: 'nt', html: renderMarkup(n.text || '', { resolve: KB.resolveTitle, blocks: true }) }));
      const kids = childPreview(it);
      if (kids.length) {
        const ul = h('ul');
        for (const k of kids.slice(0, 6)) ul.append(h('li', { html: renderMarkup(k.text || '', { resolve: KB.resolveTitle }) }));
        el.append(ul);
        if (kids.length > 6) el.append(h('div', { class: 'more' }, _T`+ ${kids.length - 6} weitere`));
      }
      const flags = [];
      const cf = cardFlag(n.id);
      if (cf) flags.push(h('span', { class: 'flag' + (S.cardsOf(n.id).some((c) => c.state !== 'new' && c.due <= Date.now()) ? ' due' : '') }, cf));
      if (n.private) flags.push(h('span', { class: 'flag lock' }, _t('privat')));
      if (!local) flags.push(h('span', { class: 'flag', title: _t('Eingebettet aus einem anderen Dokument') }, '↗ ' + KB.titleOf(S.docOf(n.id)?.id).slice(0, 30)));
      if (flags.length) el.append(h('div', { class: 'nf' }, flags));
    } else if (it.type === 'sticky') {
      el.style.background = it.color || STICKY_COLORS[0];
      el.append(h('div', { class: 'nt', html: renderMarkup(it.text || '', { cards: false, blocks: true }) }));
    } else if (it.type === 'text') {
      el.style.color = it.color && it.color !== 'ink' ? it.color : '';
      if (it.fontSize) el.style.fontSize = it.fontSize + 'px';
      el.append(h('div', { class: 'nt', html: renderMarkup(it.text || '', { cards: false, blocks: true }) }));
    } else if (it.type === 'shape') {
      const polygon = { rect: 'M6 1H94Q99 1 99 6V94Q99 99 94 99H6Q1 99 1 94V6Q1 1 6 1Z',
        ellipse: 'M99 50a49 49 0 1 1-98 0 49 49 0 1 1 98 0', triangle: 'M50 1L99 99H1Z', diamond: 'M50 1L99 50 50 99 1 50Z' };
      const graphic = h('div', { class: 'shape-art', html: '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke" d="' + (polygon[it.shape] || polygon.rect) + '"/></svg>' });
      const path = graphic.querySelector('path');
      path.style.stroke = colorOf(it.color);
      path.style.strokeWidth = it.size || 2;
      path.style.fill = it.fill ? 'color-mix(in srgb, ' + colorOf(it.fillColor || it.color) + ' 22%, transparent)' : 'none';
      el.append(graphic);
      el.append(h('div', { class: 'nt', html: renderMarkup(it.text || '', { cards: false, blocks: true }) }));
    } else if (it.type === 'image') {
      el.append(h('img', { src: it.src, alt: it.alt || '', draggable: 'false', loading: 'lazy' }));
    } else if (it.type === 'frame') {
      const [bw, bs] = FRAME_BORDERS[frameBorder(it)];
      const c = it.color ? colorOf(it.color) : null;
      el.style.border = `${bw} ${bs} ${c || colors.line}`;
      el.style.borderRadius = '14px';
      el.style.background = c ? `color-mix(in srgb, ${c} 7%, transparent)` : 'rgba(127,127,110,.045)';
      const ft = h('div', { class: 'ft' }, it.title || _t('Bereich'));
      ft.style.fontSize = FRAME_TITLE[frameTitle(it)][0] + 'px';
      if (c) ft.style.color = `color-mix(in srgb, ${c} 62%, var(--ink))`;
      el.append(ft);
      if (it.folded) el.append(h('span', { class: 'fold-caption' }, '▸ ' + tn('{n} Element', '{n} Elemente', it.members?.length || 0)));
    }
  }
  /** Horizontal (all text items) and vertical (sticky, shape) text alignment. */
  function applyAlign(el, it) {
    const st = el.style;
    st.textAlign = it.align || '';
    st.justifyItems = it.type === 'shape' && alignOf(it) !== 'center' ? 'stretch' : '';
    st.alignItems = it.type === 'shape' && it.valign ? VALIGN[it.valign] : '';
    st.justifyContent = it.type === 'sticky' && it.valign ? VALIGN[it.valign] : '';
  }
  /** Height the content of a text item needs at width w (0 if it is not on screen). */
  function contentHeight(id, w) {
    const el = dom.get(id)?.el;
    if (!el || !el.isConnected) return 0;
    const st = el.style, keep = [st.width, st.height, st.minHeight];
    st.width = w + 'px'; st.height = 'auto'; st.minHeight = '0';
    const hh = el.offsetHeight;
    [st.width, st.height, st.minHeight] = keep;
    return hh;
  }

  // ---------- foreground: ink, arrows, overlays ----------
  function inkPath(it) {
    const c = pathCache.get(it.id);
    if (c && c.ref === it) return c.path;
    const poly = outline(it.pts, it.size, it.pressure);
    const p = new Path2D();
    for (let i = 0; i < poly.length; i += 2) i ? p.lineTo(poly[i], poly[i + 1]) : p.moveTo(poly[i], poly[i + 1]);
    p.closePath();
    pathCache.set(it.id, { ref: it, path: p });
    return p;
  }

  function drawInk(ctx, it, alphaMul = 1) {
    ctx.setTransform(DPR * cam.z, 0, 0, DPR * cam.z, DPR * (it.ox - cam.x) * cam.z, DPR * (it.oy - cam.y) * cam.z);
    ctx.globalAlpha = (it.hl ? 0.38 : 1) * alphaMul;
    ctx.fillStyle = colorOf(it.color);
    ctx.fill(inkPath(it));
    ctx.globalAlpha = 1;
  }

  function drawArrow(ctx, it, alphaMul = 1) {
    const [a, b] = arrowEnds(it);
    const [x1, y1] = toS(a[0], a[1]), [x2, y2] = toS(b[0], b[1]);
    const lw = Math.max(1, (it.size || 2) * cam.z);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = alphaMul;
    ctx.strokeStyle = ctx.fillStyle = colorOf(it.color);
    ctx.lineWidth = lw; ctx.lineCap = 'round';
    const points = Layout.routePoints([x1, y1], [x2, y2], it.route);
    const head = Math.max(7, lw * 4);
    const progress = born.has(it.id) ? Math.min(1, (performance.now() - born.get(it.id)) / 210) : 1;
    const length = points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    if (progress < 1) ctx.setLineDash([length * progress, length + 1]);
    ctx.stroke();
    ctx.setLineDash([]);
    function tip([x, y], prev) {
      const angle = Math.atan2(y - prev[1], x - prev[0]);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (const offset of [-0.42, 0.42]) ctx.lineTo(x - head * Math.cos(angle + offset), y - head * Math.sin(angle + offset));
      ctx.closePath();
      ctx.fill();
    }
    if (length > head * 0.6 && progress >= 1) {
      if (it.tips === 'start' || it.tips === 'both') tip(points[0], points[1]);
      if (!it.tips || it.tips === 'end' || it.tips === 'both') tip(points.at(-1), points.at(-2));
    }
    if (it.label) {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      ctx.font = `${Math.max(10, 13 * Math.min(cam.z, 2))}px system-ui, sans-serif`;
      const tw = ctx.measureText(it.label).width;
      ctx.fillStyle = colors.panel; ctx.fillRect(mx - tw / 2 - 4, my - 9, tw + 8, 18);
      ctx.fillStyle = colorOf(it.color); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.label, mx, my);
    }
    ctx.globalAlpha = 1;
  }

  function drawForeground(vis) {
    fgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    fgx.clearRect(0, 0, W, H);
    const erasing = gesture?.type === 'erase' ? gesture.hit : null;
    const moving = gesture?.type === 'move' ? gesture : null;
    const endDrag = gesture?.type === 'arrowEnd' ? gesture : null;
    for (const it of vis) {
      let alpha = erasing?.has(it.id) ? 0.2 : 1;
      if (flying) alpha *= it.type === 'arrow' ? Math.min(flying.share(it.from, flyNow), flying.share(it.to, flyNow)) ** 3 : flying.share(it.id, flyNow) ** 2;
      if (it.type === 'arrow') drawArrow(fgx, endDrag?.id === it.id ? arrowWithEnd(it, endDrag) : it, alpha);
      else if (it.type === 'ink') drawInk(fgx, it, alpha);
    }
    fgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // stroke in progress
    if (gesture?.type === 'draw' && gesture.samples.length) {
      const s = gesture.samples, ox = s[0][0], oy = s[0][1];
      const flat = [];
      for (const [x, y, p] of s) flat.push(x - ox, y - oy, p);
      drawInk(fgx, { ox, oy, pts: flat, size: gesture.size, pressure: gesture.pressure, color: gesture.color, hl: gesture.hl, id: '__live' + gesture.n++ });
      pathCache.delete('__live' + (gesture.n - 1));
      fgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    // selection outlines for canvas-drawn items + group bounds
    fgx.strokeStyle = colors.sel; fgx.lineWidth = 1.5;
    const selItems = [...selection].map((id) => S.items.get(id)).filter(Boolean);
    for (const it of selItems) {
      if (DOM_TYPES.has(it.type) && rectOf(it).w * cam.z >= LOD_PX) continue;
      const r = rectOf(it); const [sx, sy] = toS(r.x, r.y);
      fgx.setLineDash([4, 3]); fgx.strokeRect(sx - 3, sy - 3, r.w * cam.z + 6, r.h * cam.z + 6); fgx.setLineDash([]);
    }
    if (selItems.length > 1 && !moving) {
      const r = C.unionRect(selItems.map(rectOf)); const [sx, sy] = toS(r.x, r.y);
      fgx.globalAlpha = 0.6; fgx.strokeRect(sx - 8, sy - 8, r.w * cam.z + 16, r.h * cam.z + 16); fgx.globalAlpha = 1;
    }
    if (gesture?.type === 'box') {
      const { a, b } = gesture;
      fgx.fillStyle = 'rgba(43,124,255,.08)'; fgx.strokeStyle = colors.sel; fgx.lineWidth = 1;
      fgx.fillRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
      fgx.strokeRect(Math.min(a[0], b[0]) + 0.5, Math.min(a[1], b[1]) + 0.5, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
    }
    if (gesture?.type === 'lasso' && gesture.pts.length > 1) {
      fgx.strokeStyle = colors.sel; fgx.lineWidth = 1.5; fgx.setLineDash([5, 4]);
      fgx.beginPath(); gesture.pts.forEach(([x, y], i) => { const [sx, sy] = toS(x, y); i ? fgx.lineTo(sx, sy) : fgx.moveTo(sx, sy); });
      fgx.closePath(); fgx.stroke(); fgx.setLineDash([]);
      fgx.fillStyle = 'rgba(43,124,255,.06)'; fgx.fill();
    }
    if (gesture?.type === 'shape') {
      const { a, b, kind } = gesture;
      const [ax, ay] = toS(...a), [bx, by] = toS(...b);
      fgx.strokeStyle = kind === 'frame' ? colors.line : colorOf(style.color); fgx.lineWidth = 2;
      if (kind === 'frame') fgx.setLineDash([6, 4]);
      fgx.beginPath();
      if (kind === 'triangle' || kind === 'diamond') {
        const top = Math.min(ay, by), bottom = Math.max(ay, by), mid = (ax + bx) / 2;
        const side = kind === 'triangle' ? bottom : (ay + by) / 2;
        fgx.moveTo(mid, top);
        fgx.lineTo(bx, side);
        if (kind === 'diamond') fgx.lineTo(mid, bottom);
        fgx.lineTo(ax, side);
        fgx.closePath();
      } else if (kind === 'ellipse') fgx.ellipse((ax + bx) / 2, (ay + by) / 2, Math.abs(bx - ax) / 2, Math.abs(by - ay) / 2, 0, 0, Math.PI * 2);
      else fgx.roundRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay), kind === 'frame' ? 14 : 10 * cam.z);
      fgx.stroke(); fgx.setLineDash([]);
    }
    if (gesture?.type === 'arrow') {
      drawArrow(fgx, { from: gesture.from, to: gesture.over, x1: gesture.a[0], y1: gesture.a[1], x2: gesture.b[0], y2: gesture.b[1], color: gesture.viaDot ? 'ink' : style.color, route: tool, ...arrowStyle });
    }
    // the card an arrow end would snap to
    const target = (gesture?.type === 'arrow' || gesture?.type === 'arrowEnd') && gesture.over && S.items.get(gesture.over);
    if (target) {
      const r = rectOf(target); const [sx, sy] = toS(r.x, r.y);
      fgx.strokeStyle = colors.sel; fgx.lineWidth = 2; fgx.globalAlpha = 0.9;
      fgx.beginPath(); fgx.roundRect(sx - 5, sy - 5, r.w * cam.z + 10, r.h * cam.z + 10, 12); fgx.stroke(); fgx.globalAlpha = 1;
    }
    if (moving?.guides?.length) {
      fgx.save();
      fgx.strokeStyle = colors.accent;
      fgx.setLineDash([5, 4]);
      fgx.lineWidth = 1;
      for (const { axis, lines } of moving.guides) {
        for (const line of lines) {
          const [sx, sy] = toS(line, line);
          fgx.beginPath();
          if (axis === 'x') { fgx.moveTo(sx, 0); fgx.lineTo(sx, H); }
          else { fgx.moveTo(0, sy); fgx.lineTo(W, sy); }
          fgx.stroke();
        }
      }
      fgx.restore();
    }
    drawFrameLabels(vis);
    drawConnectors();
    drawResizeHandles();
    if (gesture?.type === 'erase' && gesture.last) {
      fgx.strokeStyle = colors.ink; fgx.globalAlpha = 0.4; fgx.lineWidth = 1;
      fgx.beginPath(); fgx.arc(gesture.lastS[0], gesture.lastS[1], 10, 0, Math.PI * 2); fgx.stroke(); fgx.globalAlpha = 1;
    }
  }

  /**
   * Zoomed out, a frame's own title gets too small to read: its name is then written large in the middle of the frame
   * (fading in as the title shrinks), so the board reads like a map of its topics.
   */
  function drawFrameLabels(vis) {
    frameLabels = [];
    for (const it of vis) {
      if (it.type !== 'frame' || editing === it.id) continue;
      const titlePx = FRAME_TITLE[frameTitle(it)][0] * cam.z;
      const fade = Math.min(1, Math.max(0, (7 - titlePx) / 2));
      if (fade <= 0) continue;
      const r = rectOf(it); const [sx, sy] = toS(r.x, r.y);
      const w = r.w * cam.z, hh = r.h * cam.z;
      const text = (it.title || _t('Bereich')).trim() || _t('Bereich');
      let size = Math.min(hh * 0.3, 64);
      fgx.font = `700 ${size}px system-ui, sans-serif`;
      const tw = fgx.measureText(text).width;
      if (tw > w * 0.86) size *= (w * 0.86) / tw;
      if (size < 8) continue;
      fgx.font = `700 ${size}px system-ui, sans-serif`;
      const cx = sx + w / 2, cy = sy + hh / 2;
      fgx.globalAlpha = 0.9 * fade;
      fgx.textAlign = 'center'; fgx.textBaseline = 'middle';
      fgx.lineJoin = 'round'; fgx.lineWidth = Math.max(2, size / 7); fgx.strokeStyle = colors.panel;
      fgx.strokeText(text, cx, cy);
      fgx.fillStyle = it.color ? colorOf(it.color) : colors.ink;
      fgx.fillText(text, cx, cy);
      fgx.globalAlpha = 1; fgx.textAlign = 'start'; fgx.textBaseline = 'alphabetic';
      const lw = Math.min(fgx.measureText(text).width, w);
      if (fade > 0.3) frameLabels.push({ id: it.id, x: cx - lw / 2, y: cy - size * 0.6, w: lw, h: size * 1.2 });
    }
  }

  /** An arrow as it looks while one of its ends is being dragged. */
  function arrowWithEnd(it, g) {
    return g.end === 'from' ? { ...it, from: g.over || undefined, x1: g.b[0], y1: g.b[1] } : { ...it, to: g.over || undefined, x2: g.b[0], y2: g.b[1] };
  }

  /** Connection dots around the hovered / selected card and handles on a selected arrow (screen coordinates). */
  function drawConnectors() {
    dots = []; arrowHandles = null;
    if (tool !== 'select' || editing || gesture || training || held() !== null) return; // nothing to pull at with a sword in the hand
    const ids = new Set();
    if (selection.size === 1) ids.add([...selection][0]);
    if (hoverId) ids.add(hoverId);
    for (const id of ids) {
      const it = S.items.get(id);
      if (!it || !CONNECTABLE.has(it.type)) continue;
      const r = rectOf(it);
      const w = r.w * cam.z, hh = r.h * cam.z;
      if (w < LOD_PX) continue;
      const [sx, sy] = toS(r.x, r.y);
      const o = 18;
      for (const [x, y] of [[sx + w / 2, sy - o], [sx + w + o, sy + hh / 2], [sx + w / 2, sy + hh + o], [sx - o, sy + hh / 2]]) dots.push({ x, y, id });
    }
    const one = selection.size === 1 ? S.items.get([...selection][0]) : null;
    if (one?.type === 'arrow') {
      const [a, b] = arrowEnds(one);
      arrowHandles = { id: one.id, from: toS(a[0], a[1]), to: toS(b[0], b[1]) };
    }
    fgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const d of dots) {
      fgx.beginPath(); fgx.arc(d.x, d.y, 5.5, 0, Math.PI * 2);
      fgx.fillStyle = colors.panel; fgx.fill();
      fgx.lineWidth = 1.8; fgx.strokeStyle = colors.sel; fgx.stroke();
    }
    if (arrowHandles) {
      for (const [x, y] of [arrowHandles.from, arrowHandles.to]) {
        fgx.beginPath(); fgx.arc(x, y, 6.5, 0, Math.PI * 2);
        fgx.fillStyle = colors.sel; fgx.fill();
        fgx.lineWidth = 2; fgx.strokeStyle = colors.panel; fgx.stroke();
      }
    }
  }
  const nearDot = (p) => dots.find((d) => Math.hypot(d.x - p[0], d.y - p[1]) <= 11) || null;

  /** Where the resize handles are: around one item, or around the whole selection (it is then scaled as a group). */
  function computeRsBox() {
    if (training || tool !== 'select' || (gesture && gesture.type !== 'resize') || !selection.size) return null;
    const sel = [...selection].map((id) => S.items.get(id)).filter(Boolean);
    const body = sel.filter((it) => it.type !== 'arrow');
    if (!body.length || body.some(it => it.folded)) return null;
    const single = sel.length === 1 && RESIZABLE.has(sel[0].type) ? sel[0].id : null;
    const wrect = C.unionRect(body.map(rectOf));
    const pad = single ? 0 : 8;
    const [sx, sy] = toS(wrect.x, wrect.y);
    const rect = { x: sx - pad, y: sy - pad, w: wrect.w * cam.z + 2 * pad, h: wrect.h * cam.z + 2 * pad };
    if (rect.w < 8 && rect.h < 8) return null;
    const only = rect.w < 30 || rect.h < 30 ? ['nw', 'ne', 'se', 'sw'] : null;   // small: corners only
    return { rect, wrect, single, only };
  }
  function drawResizeHandles() {
    rsBox = computeRsBox();
    if (!rsBox) return;
    fgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const pts = RS.handlePoints(rsBox.rect);
    for (const k of rsBox.only || RS.HANDLES) {
      const [x, y] = pts[k];
      fgx.beginPath();
      if (k.length === 2) fgx.roundRect(x - 5, y - 5, 10, 10, 2.5);
      else if (k === 'n' || k === 's') fgx.roundRect(x - 9, y - 3, 18, 6, 3);
      else fgx.roundRect(x - 3, y - 9, 6, 18, 3);
      fgx.fillStyle = colors.panel; fgx.fill();
      fgx.lineWidth = 1.5; fgx.strokeStyle = colors.sel; fgx.stroke();
    }
  }
  const nearResize = (p, coarse = false) => (rsBox ? RS.hitHandle(rsBox.rect, p, coarse ? 13 : 6, { only: rsBox.only }) : null);
  function nearHandle(p) {
    if (!arrowHandles) return null;
    if (Math.hypot(arrowHandles.to[0] - p[0], arrowHandles.to[1] - p[1]) <= 11) return 'to';
    if (Math.hypot(arrowHandles.from[0] - p[0], arrowHandles.from[1] - p[1]) <= 11) return 'from';
    return null;
  }
  /** Track which card the mouse is over (with some margin, so the dots outside it stay reachable). */
  function updateHover(e) {
    const p = localPoint(e);
    let next = hoverId;
    const cur = next && S.items.get(next);
    if (cur) {
      const r = rectOf(cur); const [sx, sy] = toS(r.x, r.y); const pad = 26;
      if (!(p[0] >= sx - pad && p[0] <= sx + r.w * cam.z + pad && p[1] >= sy - pad && p[1] <= sy + r.h * cam.z + pad)) next = null;
    } else next = null;
    const under = e.target.closest?.(menuTargets) ? null : itemAtEvent(e);
    if (under && CONNECTABLE.has(S.items.get(under)?.type)) next = under;
    if (next !== hoverId) { hoverId = next; dirty = true; }
    const rs = nearResize(p);
    const rsCur = rs ? RS.CURSOR[rs] : '';
    if ((root.dataset.rs || '') !== rsCur) root.dataset.rs = rsCur;
    const d = !rs && (!!nearDot(p) || ((e.ctrlKey || e.metaKey) && !!under && CONNECTABLE.has(S.items.get(under)?.type))), hd = !rs && !!nearHandle(p);
    if (d !== overDot || hd !== overHandle) { overDot = d; overHandle = hd; root.classList.toggle('on-dot', d); root.classList.toggle('on-handle', hd); }
  }

  // ---------- minimap ----------
  let mmTimer = 0;
  function drawMinimapSoon() { if (!mmTimer) mmTimer = setTimeout(() => { mmTimer = 0; drawMinimap(); }, 60); }
  let mmMap = null;
  function drawMinimap() {
    if (destroyed || minimap.hidden) return;
    const ctx = mm.getContext('2d');
    const mw = mm.width / DPR, mh = mm.height / DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, mw, mh);
    const view = C.viewRect(cam, W, H);
    const content = contentRect();
    const all = C.unionRect([content, view]);
    const pad = 8;
    const s = Math.min((mw - 2 * pad) / all.w, (mh - 2 * pad) / all.h);
    const ox = pad + ((mw - 2 * pad) - all.w * s) / 2 - all.x * s, oy = pad + ((mh - 2 * pad) - all.h * s) / 2 - all.y * s;
    mmMap = { s, ox, oy };
    for (const it of scopeItems()) {
      const r = rectOf(it);
      ctx.fillStyle = it.type === 'sticky' ? (it.color || STICKY_COLORS[0]) : it.type === 'frame' ? 'rgba(127,127,110,.15)' : it.type === 'ink' || it.type === 'arrow' ? colorOf(it.color) : colors.line;
      ctx.globalAlpha = it.type === 'ink' || it.type === 'arrow' ? 0.5 : 1;
      ctx.fillRect(ox + r.x * s, oy + r.y * s, Math.max(1.5, r.w * s), Math.max(1.5, r.h * s));
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = colors.sel; ctx.lineWidth = 1.5;
    ctx.fillStyle = 'rgba(43,124,255,.08)';
    const vx = ox + view.x * s, vy = oy + view.y * s, vw = Math.max(4, view.w * s), vh = Math.max(4, view.h * s);
    ctx.fillRect(vx, vy, vw, vh); ctx.strokeRect(vx, vy, vw, vh);
  }
  function minimapGo(e) {
    if (!mmMap) return;
    const r = minimap.getBoundingClientRect();
    const wx = (e.clientX - r.left - mmMap.ox) / mmMap.s, wy = (e.clientY - r.top - mmMap.oy) / mmMap.s;
    setCam({ x: wx - W / 2 / cam.z, y: wy - H / 2 / cam.z, z: cam.z });
  }
  // the minimap can be dragged (by its grip) into any corner of the canvas; the corner is remembered
  const CORNERS = ['top-right', 'top-left', 'bottom-right', 'bottom-left'];
  root.dataset.mm = CORNERS.includes(S.settings.minimapCorner) ? S.settings.minimapCorner : 'top-right';
  const mmGrip = h('div', { class: 'mm-grip', title: _t('Minikarte in eine Ecke ziehen'), html: '<svg viewBox="0 0 18 8"><g fill="currentColor"><circle cx="3" cy="2" r="1.3"/><circle cx="9" cy="2" r="1.3"/><circle cx="15" cy="2" r="1.3"/><circle cx="3" cy="6" r="1.3"/><circle cx="9" cy="6" r="1.3"/><circle cx="15" cy="6" r="1.3"/></g></svg>' });
  minimap.append(mmGrip);
  mmGrip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    mmGrip.setPointerCapture(e.pointerId);
    const hintEl = h('div', { class: 'dock-hint' }); hintEl.hidden = true;
    root.append(hintEl);
    minimap.classList.add('dragging');
    let target = root.dataset.mm;
    const move = (ev) => {
      const r = root.getBoundingClientRect();
      const x = ev.clientX - r.left, y = ev.clientY - r.top;
      target = (y < r.height / 2 ? 'top' : 'bottom') + '-' + (x < r.width / 2 ? 'left' : 'right');
      const mr = minimap.getBoundingClientRect();
      Object.assign(hintEl.style, { width: mr.width + 'px', height: mr.height + 'px',
        left: target.endsWith('left') ? '16px' : 'auto', right: target.endsWith('right') ? '16px' : 'auto',
        top: target.startsWith('top') ? '16px' : 'auto', bottom: target.startsWith('bottom') ? '16px' : 'auto' });
      hintEl.hidden = false;
    };
    const up = () => {
      mmGrip.removeEventListener('pointermove', move); mmGrip.removeEventListener('pointerup', up); mmGrip.removeEventListener('pointercancel', up);
      minimap.classList.remove('dragging'); hintEl.remove();
      if (target !== root.dataset.mm) { root.dataset.mm = target; S.setSetting('minimapCorner', target); }
    };
    mmGrip.addEventListener('pointermove', move); mmGrip.addEventListener('pointerup', up); mmGrip.addEventListener('pointercancel', up);
  });
  minimap.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation();
    const names = { 'top-right': _t('Oben rechts'), 'top-left': _t('Oben links'), 'bottom-right': _t('Unten rechts'), 'bottom-left': _t('Unten links') };
    menu(e.clientX, e.clientY, CORNERS.map((c) => ({ label: (root.dataset.mm === c ? '✓ ' : '') + names[c], run: () => { root.dataset.mm = c; S.setSetting('minimapCorner', c); } })));
  });
  minimap.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.mm-grip')) return;
    e.stopPropagation(); minimap.setPointerCapture(e.pointerId); minimapGo(e);
    const mv = (ev) => minimapGo(ev);
    const up = () => { minimap.removeEventListener('pointermove', mv); minimap.removeEventListener('pointerup', up); drawMinimap(); };
    minimap.addEventListener('pointermove', mv); minimap.addEventListener('pointerup', up);
  });

  // ---------- navigation panel: frames + saved views ----------
  function drawNav() {
    nav.hidden = !showNav;
    if (!showNav) return;
    nav.innerHTML = '';
    nav.append(h('div', { class: 'row', onclick: fitAll, html: icons.fit + _t('<span>Alles zeigen</span>') }));
    const frames = boardItems().filter((it) => it.type === 'frame' && !kept.has(it.id)).sort((a, b) => a.y - b.y || a.x - b.x);
    nav.append(h('h4', {}, _t('Bereiche')));
    if (!frames.length) nav.append(h('div', { class: 'empty' }, _t('Mit dem Bereich-Werkzeug (F) Zonen anlegen.')));
    for (const f of frames) nav.append(h('div', { class: 'row', onclick: () => animateTo(C.fitRect(rectOf(f), W, H, 50, 4)), html: icons.frame + `<span>${esc(f.title || _t('Bereich'))}</span>` }));
    const views = S.settings['views:' + boardId] || [];
    nav.append(h('h4', {}, _t('Gespeicherte Ansichten')));
    for (const [i, v] of views.entries()) {
      const row = h('div', { class: 'row', onclick: () => animateTo(v.cam), html: `${icons.map}<span>${esc(v.name)}</span>` });
      row.append(h('button', { class: 'icon-btn', title: _t('Entfernen'), style: { width: '22px', height: '22px' }, onclick: (e) => { e.stopPropagation(); views.splice(i, 1); S.setSetting('views:' + boardId, views); drawNav(); } }, '✕'));
      nav.append(row);
    }
    nav.append(h('div', { class: 'row', onclick: saveView, html: icons.plus + _t('<span>Aktuelle Ansicht merken</span>') }));
  }
  function saveView() {
    const views = S.settings['views:' + boardId] || [];
    views.push({ name: _T`Ansicht ${views.length + 1} (${C.zoomLabel(cam.z)})`, cam: { ...cam } });
    S.setSetting('views:' + boardId, views);
    showNav = true; navBtn.classList.add('on'); drawNav();
  }

  // ---------- selection bar ----------
  function revealItem(id) {
    if (!hidden.has(id)) return;
    if (kept.has(id)) { know(S.items.get(id).eaten, id); return true; } // a Mini keeps it: show it there
    const parents = boardItems().filter(it => it.folded && (it.type === 'frame'
      ? it.members?.includes(id) : Layout.descendants(it.id, branches).has(id)));
    patchItems(parents, { folded: false, members: undefined });
  }

  function updateRelationships() {
    branches = Layout.branchIndex(boardItems());
    const empty = [...spreadOut.keys()].filter((o) => !cardsIn(boardId, o).length);
    if (empty.length) { for (const o of empty) spreadOut.delete(o); drawSpread(); } // everything was given back
    homes = new Set(living(boardId).map((o) => o.id).filter((o) => !spreadOut.has(o)));
    hidden = Layout.hiddenItems(boardItems(), branches, homes);
    kept = new Set(boardItems().filter((it) => it.eaten && homes.has(it.eaten)).map((it) => it.id));
    if (leaving) for (const id of leaving) { hidden.delete(id); kept.delete(id); }
    for (const id of selection) if (hidden.has(id) || !S.items.has(id)) selection.delete(id);
    if (focused.some(id => hidden.has(id) || !S.items.has(id))) setFocus([]);
  }

  // ---------- a Mini shows everything it keeps ----------
  // Cards that are spread out still belong to it. They are only drawn, so you can look at them, change them and learn.
  function landed() {
    const end = whenLanded;
    flying = whenLanded = null; end?.(); dirty = true; selbar.dataset.key = '';
  }
  function fly(items, mouth, out, end) {
    if (flying) landed();
    if (reduced.matches || !items.length) { end?.(); dirty = true; return 0; }
    const start = performance.now();
    flying = flight(items.map((it) => ({ id: it.id, rect: placeOf(it), first: it.type === 'frame' })), mouth, out, start); flyNow = start; whenLanded = end; dirty = true;
    return flying.ms;
  }
  function spread(homeId, mouth) {
    if (flying) landed();
    if (editing) stopEditing();
    const before = { ...cam };
    spreadOut.set(homeId, { before, goal: null, known: new Set(boardItems().map((it) => it.id)) }); updateRelationships(); drawSpread(); if (showNav) drawNav();
    const items = cardsIn(boardId, homeId).filter((it) => !hidden.has(it.id)), box = C.unionRect([...items.map(placeOf), { x: mouth[0] - 50, y: mouth[1] - 50, w: 100, h: 100 }]);
    const ms = fly(items, mouth, true), goal = C.fitRect(box, W, Math.max(200, H - 60), 84, 1.1); // room for the bar below
    spreadOut.get(homeId).goal = goal; driveTo(goal, Math.max(900, ms * .75));
    return ms;
  }
  /** The other way round. What you added to its areas in the meantime goes along. */
  function collect(homeId, mouth) {
    const state = spreadOut.get(homeId);
    if (!state) return 0;
    if (flying) landed();
    if (editing) stopEditing();
    const more = newcomers(boardId, homeId, (f) => Layout.membersOf(f, boardItems(), placeOf), state.known);
    if (more.length) { keepCards(boardId, homeId, more); undoToast(tn('{x} merkt sich {n} neues Element', '{x} merkt sich {n} neue Elemente', more.length, { x: minis.nameOf(homeId) }), null, 4000); }
    selection.clear();
    const stays = state.goal && Math.abs(cam.x - state.goal.x) < 2 / cam.z && Math.abs(cam.y - state.goal.y) < 2 / cam.z && Math.abs(cam.z / state.goal.z - 1) < .01;
    const ms = fly(cardsIn(boardId, homeId).filter((it) => !hidden.has(it.id)), mouth, false, () => { spreadOut.delete(homeId); updateRelationships(); drawSpread(); if (showNav) drawNav(); });
    if (stays) driveTo(state.before, Math.max(900, ms)); // only when you have not looked around in the meantime
    return ms;
  }
  /** A whole area goes into a Mini: every card, the drawings and the area itself. They are already kept when this starts. */
  function absorb(ids, mouth) {
    if (flying) landed();
    if (editing) stopEditing();
    selection.clear();
    const seen = ids.filter((id) => !hidden.has(id) && S.items.has(id)), branch = new Set(ids);
    leaving = new Set([...seen, ...boardItems().filter((a) => a.type === 'arrow' && branch.has(a.from) && branch.has(a.to) && !hidden.has(a.id)).map((a) => a.id)]);
    updateRelationships(); if (showNav) drawNav();
    return fly(seen.map((id) => S.items.get(id)), mouth, false, () => { leaving = null; updateRelationships(); });
  }
  function drawSpread() {
    const id = [...spreadOut.keys()].at(-1);
    spreadBar.hidden = !id;
    if (!id) return;
    spreadBar.replaceChildren(h('span', {}, t('Das weiß {x}', { x: minis.nameOf(id) })), h('button', { type: 'button', class: 'btn', onclick: () => app.review(scopeOf(boardId, id)) }, t('Abfragen')), h('button', { type: 'button', class: 'btn primary', onclick: () => minis.collect(id) }, t('Wieder einsammeln')));
  }

  // ---------- the sword as the mouse: a click or a stroke cuts cards ----------
  const CUTS = new Set(['note', 'sticky', 'text', 'shape', 'image']);
  let stroke = null;
  function slash(a, b) {
    for (const it of visibleItems(0)) if (CUTS.has(it.type) && !stroke.hit.has(it.id) && crosses(screen(it), a, b)) { stroke.hit.add(it.id); dom.get(it.id)?.el.classList.add('slashed'); }
  }
  root.addEventListener('pointerdown', (e) => {
    if (held() === null || training || tool !== 'select' || e.button !== 0 || flying || e.target.closest(menuTargets) || e.target.closest('.editing, .open')) return;
    e.preventDefault(); e.stopPropagation();
    if (editing) stopEditing();
    closeMenu(); select([]);
    const p = localPoint(e), top = itemAtEvent(e);
    stroke = { id: e.pointerId, last: p, hit: new Set() };
    try { root.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    if (top && CUTS.has(S.items.get(top)?.type)) { stroke.hit.add(top); dom.get(top)?.el.classList.add('slashed'); } // of a pile, a click only cuts the top one
  }, true);
  const strokeMove = (e) => { if (!stroke || e.pointerId !== stroke.id) return; const p = localPoint(e); if (Math.hypot(p[0] - stroke.last[0], p[1] - stroke.last[1]) < 5) return; slash(stroke.last, p); stroke.last = p; e.stopPropagation(); };
  const strokeEnd = (e) => {
    if (!stroke || e.pointerId !== stroke.id) return;
    const ids = [...stroke.hit].filter((id) => S.items.has(id) && !hidden.has(id)); stroke = null; e.stopPropagation();
    for (const { el } of dom.values()) el.classList.remove('slashed');
    if (!ids.length || e.type !== 'pointerup') return;
    const shots = shotsOf(ids); deleteItems(ids); if (shots.length) cutCards(root, shots, '#fff6cf');
    undoToast(tn('{n} Karte zerschnitten', '{n} Karten zerschnitten', ids.length), null, 4000);
  };
  root.addEventListener('pointermove', strokeMove, true); root.addEventListener('pointerup', strokeEnd, true); root.addEventListener('pointercancel', strokeEnd, true);

  function showMenu(event, options) {
    const rect = event.currentTarget.getBoundingClientRect();
    const el = menu(rect.left, rect.bottom + 5, options);
    el.classList.add('canvas-menu');
    const height = el.offsetHeight;
    if (rect.bottom + height > innerHeight && rect.top > height) el.style.top = rect.top - height - 5 + 'px';
    else el.style.top = Math.max(6, Math.min(rect.bottom + 5, innerHeight - height - 6)) + 'px';
  }

  function patchItems(items, values) {
    S.tx(() => { for (const it of items) if (S.items.has(it.id)) S.putItem(it.id, values); });
    refresh();
  }

  function setFocus(ids) {
    focused = ids;
    focusShade.hidden = focusExit.hidden = !ids.length;
    if (ids.length) fitSelection();
    dirty = true;
  }
  function drawFocus() {
    const r = C.unionRect(focused.map(id => S.items.get(id)).filter(Boolean).map(screen));
    if (!r) return setFocus([]);
    Object.assign(focusShade.style, { left: r.x - 12 + 'px', top: r.y - 30 + 'px',
      width: r.w + 24 + 'px', height: r.h + 42 + 'px' });
  }

  const heatButton = button('heat', _t('Lernstand anzeigen'), toggleHeat, _t('Lernstand'));
  const heatTimer = setInterval(() => { if (heat) dirty = true; }, 30000);
  function toggleHeat() {
    heat = !heat;
    heatKey.hidden = !heat;
    heatButton.classList.toggle('on', heat);
    heatButton.setAttribute('aria-pressed', String(heat));
    dirty = true;
  }
  function drawHeat(vis) {
    const now = Date.now();
    fgx.save();
    fgx.setTransform(DPR, 0, 0, DPR, 0, 0);
    for (const it of vis) {
      if (it.type !== 'note') continue;
      const cards = KB.isPausedDoc(it.node) ? [] : S.cardsOf(it.node);
      const [symbol, , color] = levels[heatLevel(cards, now)];
      const { x, y, w, h } = screen(it);
      fgx.fillStyle = fgx.strokeStyle = color;
      fgx.lineWidth = 3;
      fgx.beginPath();
      fgx.roundRect(x - 3, y - 3, w + 6, h + 6, 12 * cam.z);
      if (w < LOD_PX) fgx.fill();
      else {
        fgx.stroke();
        fgx.beginPath();
        fgx.arc(x + w, y, 11, 0, Math.PI * 2);
        fgx.fill();
        fgx.fillStyle = '#fff';
        fgx.font = 'bold 15px system-ui';
        fgx.textAlign = 'center';
        fgx.textBaseline = 'middle';
        fgx.fillText(symbol, x + w, y);
      }
    }
    fgx.restore();
  }

  function tasksFor(items) {
    const ids = new Set(items.map(it => it.id));
    for (const it of items) {
      if (it.type === 'frame') for (const id of Layout.membersOf(it, boardItems(), rectOf)) ids.add(id);
    }
    return boardItems().filter(it => ids.has(it.id) && !kept.has(it.id) && canCover(it))
      .flatMap(item => (item.masks || []).map((mask, index) => ({ item, mask, index })));
  }

  function startPractice(items) {
    if (training) return;
    if (editing) stopEditing();
    const tasks = tasksFor(items);
    if (!tasks.length) {
      setTool('cover');
      toast(_t('Ziehe eine Abdeckung über die Antwort oder tippe eine ganze Notiz an.'));
      return;
    }
    setFocus([]);
    closeMenu();
    dock.close();
    saveCam.flush?.();
    training = { cam: { ...cam }, ids: [...selection], tool };
    select([]);
    hoverId = null;
    root.classList.add('training');
    root.querySelector('.layer').inert = true;
    practice.start(tasks);
    dirty = true;
  }
  function endPractice() {
    if (!training) return;
    practice.end();
    root.classList.remove('training');
    layer.inert = false;
    const previous = training;
    training = null;
    anim = null;
    setCam(previous.cam, false);
    setTool(previous.tool);
    select(previous.ids.filter(id => S.items.has(id) && !hidden.has(id)));
    root.focus({ preventScroll: true });
  }
  function choosePractice(e) {
    const options = [];
    if (selection.size) options.push({ label: _t('Auswahl üben'), run: () => startPractice(selected()) });
    options.push({ label: _t('Gesamtes Canvas'), run: () => startPractice(boardItems().filter((it) => !kept.has(it.id))) });
    for (const it of boardItems()) {
      if (it.type === 'frame' && !kept.has(it.id) && tasksFor([it]).length) options.push({ label: it.title || _t('Bereich'), icon: icons.frame, run: () => startPractice([it]) });
    }
    if (options.length === 1) options[0].run();
    else showMenu(e, [{ section: _t('Frei üben') }, ...options]);
  }

  function toggleFold(it) {
    const values = { folded: !it.folded };
    if (it.type === 'frame') values.members = it.folded ? undefined : Layout.membersOf(it, boardItems(), rectOf);
    patchItems([it], values);
  }
  function groupItems(items, remove) {
    patchItems(items, { group: remove ? undefined : S.uid() });
  }
  function translate(it, dx, dy) {
    if (it.type === 'arrow') {
      const patch = {};
      if (!it.from) { patch.x1 = it.x1 + dx; patch.y1 = it.y1 + dy; }
      if (!it.to) { patch.x2 = it.x2 + dx; patch.y2 = it.y2 + dy; }
      return patch;
    }
    const patch = { x: it.x + dx, y: it.y + dy };
    if (it.type === 'ink') { patch.ox = it.ox + dx; patch.oy = it.oy + dy; }
    return patch;
  }
  function moveToPositions(positions) {
    S.tx(() => {
      for (const [id, point] of positions) {
        const it = S.items.get(id);
        if (!it || it.type === 'arrow') continue;
        const dx = point.x - it.x, dy = point.y - it.y;
        if (!dx && !dy) continue;
        const el = dom.get(id)?.el;
        if (el && !reduced.matches) el.animate([{ translate: (-dx * cam.z) + 'px ' + (-dy * cam.z) + 'px' }, { translate: '0px 0px' }], { duration: 210, easing: 'ease-out' });
        S.putItem(id, translate(it, dx, dy));
      }
    });
  }
  function arrangeSelection(command) {
    const items = selected().filter(it => it.type !== 'arrow');
    const boxes = items.map(it => ({ ...rectOf(it), id: it.id }));
    const positions = Layout.arrange(boxes, command);
    for (const it of items) {
      if (it.type !== 'frame' || !positions.has(it.id)) continue;
      const p = positions.get(it.id);
      for (const id of Layout.membersOf(it, boardItems(), rectOf)) {
        const child = S.items.get(id);
        if (child && !positions.has(id)) positions.set(id, { x: child.x + p.x - it.x, y: child.y + p.y - it.y });
      }
    }
    moveToPositions(positions);
  }
  function arrangeMenu(e) {
    showMenu(e, [['grid', _t('Aufräumen')], ['x-start', _t('Linksbündig')], ['x-middle', _t('Horizontal zentrieren')],
      ['x-end', _t('Rechtsbündig')], ['y-start', _t('Oben ausrichten')], ['y-middle', _t('Vertikal zentrieren')],
      ['y-end', _t('Unten ausrichten')], ['x-space', _t('Horizontal verteilen')], ['y-space', _t('Vertikal verteilen')]]
      .map(([command, label]) => ({ label, run: () => arrangeSelection(command) })));
  }
  function tidyMap(it) {
    const seen = new Set();
    while (it.branchOf && S.items.has(it.branchOf) && !seen.has(it.id)) {
      seen.add(it.id);
      it = S.items.get(it.branchOf);
    }
    moveToPositions(Layout.mapPositions(it, Layout.branchIndex(boardItems()), rectOf));
  }
  function addBranch(it, sibling) {
    const parent = sibling && it.branchOf ? S.items.get(it.branchOf) : it;
    if (!parent || !S.nodes.has(parent.node)) return;
    let id;
    S.tx(() => {
      const [x, y] = freeSpot(rectOf(parent), 'right');
      const parentNode = KB.isUnder(parent.node, boardId) ? parent.node : boardId;
      S.putItem(parent.id, { folded: false, mind: true });
      id = addNoteAt(x, y, { parent: parentNode, after: sibling ? it.node : undefined, linkFrom: parent.id, mind: true });
      tidyMap(parent);
    });
    startEditing(id);
    ensureVisible(id);
  }

  function placement(bar, r) {
    const [sx, sy] = toS(r.x + r.w / 2, r.y);
    const bottom = sy + r.h * cam.z;
    if (bottom < 0 || sy > H || sx + r.w * cam.z / 2 < 0 || sx - r.w * cam.z / 2 > W) { bar.hidden = true; return; }
    bar.hidden = false;
    const w = bar.offsetWidth, ht = bar.offsetHeight;
    const above = sy - 26;
    const x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, sx));
    const taken = (edge) => {
      const area = { x: x - w / 2, y: edge - ht, w, h: ht };
      return [...dom].some(([id]) => !selection.has(id) && S.items.has(id) &&
        S.items.get(id).type !== 'frame' && C.intersects(area, screen(S.items.get(id))));
    };
    const below = bottom + 26 + ht;
    let y = above;
    if (above - ht < 8 || (below < H - 8 && taken(above) && !taken(below))) y = below;
    bar.style.left = x + 'px';
    bar.style.top = Math.max(ht + 6, Math.min(H - 6, y)) + 'px';
  }

  function updateSelbar() {
    updateEditbar();
    const sel = selected();
    if (!sel.length || gesture || editing || training || tool !== 'select') { selbar.hidden = true; return; }
    const first = sel[0], one = sel.length === 1;
    const key = sel.map(it => [it.id, it.color, it.fill, it.fillColor, it.size, it.folded, it.group,
      it.align, it.valign, it.route, it.tips, it.titleSize, it.border, it.masks?.length, branches.has(it.id)].join('/')).join(',');
    if (selbar.dataset.key !== key) {
      selbar.dataset.key = key;
      selbar.replaceChildren();
      const add = (...args) => selbar.append(button(...args));
      const all = type => sel.every(it => it.type === type);
      const ids = sel.map(it => it.id);
      const notes = sel.filter(it => it.type === 'note');
      if (!all('image')) add('paint', _t('Farbe und Stil'), e => {
        const rows = [{ section: all('shape') ? _t('Rahmenfarbe') : _t('Farbe') },
          { el: colorRow(all('sticky') ? STICKY_COLORS : INK_COLORS, first.color, c => { applyColorToSelection(c, true); closeMenu(); }) }];
        if (all('shape')) rows.push({ section: _t('Füllfarbe') },
          { el: colorRow(INK_COLORS, first.fillColor, c => { patchItems(sel, { fill: true, fillColor: c }); closeMenu(); }) },
          { label: _t('Ohne Füllung'), run: () => patchItems(sel, { fill: false }) });
        if (all('shape') || all('arrow')) {
          rows.push({ section: _t('Strichstärke') }, ...[1, 2, 4, 6].map(size =>
            ({ label: size + ' px', on: first.size === size, run: () => patchItems(sel, { size }) })));
        }
        showMenu(e, rows);
      });
      if (one && first.type === 'note') {
        add('mind', _t('Unterpunkt hinzufügen (Tab)'), () => addBranch(first, false));
        if (branches.has(first.id)) add(first.folded ? 'unfold' : 'fold', first.folded ? _t('Äste ausklappen') : _t('Äste einklappen'), () => toggleFold(first));
        add('deck', _t('Karteikarte'), e => {
          const options = noteCardItems(first.node, refresh);
          if (options.length === 1) options[0].run(); else showMenu(e, options);
        }, _t('Karte'));
      }
      if (one && first.type === 'frame') {
        add(first.folded ? 'unfold' : 'fold', first.folded ? _t('Bereich ausklappen') : _t('Bereich einklappen'), () => toggleFold(first));
        add('text', _t('Umbenennen'), () => renameFrame(first.id));
      }
      if (all('arrow')) {
        add('curve', _t('Verlauf und Pfeilspitzen'), e => showMenu(e, [
          ...[_t('Gerade'), _t('Kurve'), _t('Rechtwinklig')].map((label, i) => ({ label, on: (first.route || 'arrow') === routes[i], run: () => patchItems(sel, { route: routes[i] }) })),
          { section: _t('Pfeilspitzen') }, ...Object.entries({ end: _t('Ende'), start: _t('Anfang'), both: _t('Beidseitig'), none: _t('Keine') })
            .map(([tips, label]) => ({ label, on: (first.tips || 'end') === tips, run: () => patchItems(sel, { tips }) })),
        ]));
        if (one) add('text', _t('Beschriften'), () => labelArrow(first.id));
      }
      if (sel.length === 2 && sel.every(it => CONNECTABLE.has(it.type))) add('arrow', _t('Verbinden (C)'), connectSelection);
      if (!one) {
        const grouped = first.group && sel.every(it => it.group === first.group);
        add('group', grouped ? _t('Gruppe auflösen') : _t('Gruppieren'), () => groupItems(sel, grouped), grouped ? _t('Auflösen') : _t('Gruppieren'));
        if (sel.filter(it => it.type !== 'arrow').length > 1) add('align', _t('Anordnen'), arrangeMenu);
      }
      if (sel.every(canCover)) add('cover', _t('Abdecken'), e => showMenu(e, [
        { label: _t('Ganze Auswahl abdecken'), run: () => S.tx(() => {
          for (const it of sel) S.putItem(it.id, { masks: [{ ...whole, id: S.uid() }] });
        }) },
        { label: _t('Abdeckungen zeichnen oder bearbeiten'), run: () => setTool('cover') },
        sel.some(it => it.masks?.length) && { label: _t('Abdeckungen entfernen'), run: () => patchItems(sel, { masks: [] }) },
      ]));
      if (tasksFor(sel).length) add('play', _t('Auswahl üben'), () => startPractice(sel), _t('Üben'));
      if (notes.length) add('ai', _t('KI-Aktionen'), e => showMenu(e, [
        notes.length === 1 && { label: _t('Erklären'), run: () => dockAction('explain') },
        { label: _t('KI-Karten aus Auswahl'), run: () => dockAction('cards') },
      ]));
      add('more', _t('Weitere Aktionen'), e => showMenu(e, [
        one && notes.length && { label: _t('Als Dokument öffnen'), run: () => app.open(first.node, { asDoc: true }) },
        one && (first.mind || branches.has(first.id)) && { label: _t('Mindmap anordnen'), run: () => tidyMap(first) },
        sel.every(it => TEXTUAL.has(it.type)) && { label: _t('Text ausrichten'), run: () => cycleAlign(ids, 'align') },
        sel.every(it => ['shape', 'sticky'].includes(it.type)) && { label: _t('Senkrecht ausrichten'), run: () => cycleAlign(ids, 'valign') },
        all('frame') && { label: _t('Rahmen wechseln'), run: () => cycleFrame(ids, 'border') },
        all('frame') && { label: _t('Titelgröße wechseln'), run: () => cycleFrame(ids, 'titleSize') },
        { label: _t('Fokussieren'), run: () => setFocus(ids) },
        { label: _t('Nach vorne'), run: bringToFront },
        { label: _t('Duplizieren'), kbd: _t('Strg D'), run: duplicate },
        { label: _t('Löschen'), kbd: _t('Entf'), danger: true, run: deleteSelection },
      ]));
    }
    placement(selbar, C.unionRect(sel.map(rectOf)));
  }

  /** Next alignment for all ids (align: left → center → right, valign: top → middle → bottom). */
  function cycleAlign(ids, prop) {
    const first = S.items.get(ids[0]);
    if (!first) return;
    const list = prop === 'align' ? ALIGNS : VALIGNS;
    const cur = prop === 'align' ? alignOf(first) : valignOf(first);
    const next = list[(list.indexOf(cur) + 1) % list.length];
    S.tx(() => { for (const id of ids) if (S.items.get(id)) S.putItem(id, { [prop]: next }); });
    selbar.dataset.key = ''; editbar.dataset.key = '';
    dirty = true;
  }
  const nextKey = (obj, cur) => { const ks = Object.keys(obj); return ks[(ks.indexOf(cur) + 1) % ks.length]; };
  const frameBorderIcon = (b) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="${b === 'thin' ? 1.4 : 3}" ${b === 'solid' ? '' : 'stroke-dasharray="3.2 2.6"'}><rect x="3.5" y="5" width="17" height="14" rx="3"/></svg>`;
  /** Frame look: border thin → bold → solid, title small → medium → large. */
  function cycleFrame(ids, prop) {
    const first = S.items.get(ids[0]);
    if (!first) return;
    const next = prop === 'border' ? nextKey(FRAME_BORDERS, frameBorder(first)) : nextKey(FRAME_TITLE, frameTitle(first));
    S.tx(() => { for (const id of ids) if (S.items.get(id)?.type === 'frame') S.putItem(id, { [prop]: next }); });
    selbar.dataset.key = '';
    dirty = true;
  }
  /** Two selected cards: an arrow from the first selected to the second. */
  function connectSelection() {
    const ids = [...selection].filter((id) => CONNECTABLE.has(S.items.get(id)?.type));
    if (ids.length !== 2 || selection.size !== 2) return false;
    const [a, b] = ids;
    if (boardItems().some((x) => x.type === 'arrow' && ((x.from === a && x.to === b) || (x.from === b && x.to === a)))) { toast(_t('Schon verbunden')); return true; }
    const [x1, y1] = centerOf(rectOf(S.items.get(a))), [x2, y2] = centerOf(rectOf(S.items.get(b)));
    S.putItem(S.uid(), { board: boardId, type: 'arrow', from: a, to: b, x1, y1, x2, y2, color: 'ink', size: 2, z: maxZ() + 1 });
    toast(_t('Verbunden'));
    return true;
  }

  // ---------- format bar while editing ----------
  function editTarget() {
    const it = editing && S.items.get(editing);
    const t = it && dom.get(editing)?.el.querySelector('.nt');
    return it && t && TEXTUAL.has(it.type) ? { it, t } : null;
  }
  /** Apply a pure text change fn(text, s, e) → { text, s, e } to the text being edited, keeping the selection. */
  function fmtEdit(fn, wordIfEmpty = false) {
    const tg = editTarget();
    if (!tg) return;
    const { t } = tg;
    const text = t.textContent;
    const r = getRange(t) || { start: text.length, end: text.length };
    let s = r.start, e = r.end;
    if (wordIfEmpty && s === e) { const [ws, we] = wordAt(text, s); if (ws < we) { s = ws; e = we; } }
    if (wordIfEmpty && s < e) {
      // inline formats leave a line's list / heading mark ("- ", "1. ", "# ") outside
      const ls = text.lastIndexOf('\n', s - 1) + 1, m = LINE_PREFIX.exec(text.slice(ls));
      if (m && s < ls + m[1].length) s = Math.min(e, ls + m[1].length);
    }
    const res = fn(text, s, e);
    if (!res || res.text === text) { setRange(t, s, e); return; }
    t.textContent = res.text;
    setRange(t, res.s, res.e);
    t.dispatchEvent(new Event('input'));
  }
  const wrapFmt = (mark) => fmtEdit((x, s, e) => toggleWrap(x, s, e, mark), true);
  const lineFmt = (kind) => fmtEdit((x, s, e) => toggleLines(x, s, e, kind));
  const colorFmt = (key) => fmtEdit((x, s, e) => setColor(x, s, e, 'text', key), true);
  function updateEditbar() {
    const tg = editTarget();
    if (!tg || gesture) { editbar.hidden = true; return; }
    const { it } = tg;
    const key = it.id + '|' + alignOf(it) + '|' + valignOf(it) + '|' + editColors;
    if (editbar.dataset.key !== key) {
      editbar.dataset.key = key;
      editbar.innerHTML = '';
      // mousedown default would take the focus (and the selection) away from the text
      const b = (html, title, run, cls = '') => h('button', { class: 'icon-btn ' + cls, title, html, onmousedown: (e) => e.preventDefault(), onclick: (e) => { e.preventDefault(); run(); } });
      const sep = () => h('span', { class: 'eb-sep' });
      editbar.append(
        b(ti.bold, _t('Fett (Strg+B)'), () => wrapFmt('**')),
        b(ti.italic, _t('Kursiv (Strg+I)'), () => wrapFmt('*')),
        b(ti.underline, _t('Unterstrichen (Strg+U)'), () => wrapFmt('__')),
        b(ti.strike, _t('Durchgestrichen'), () => wrapFmt('~~')),
        b(ti.color, _t('Textfarbe'), () => { editColors = !editColors; editbar.dataset.key = ''; dirty = true; }, editColors ? 'on' : ''),
      );
      const colorRow = editColors && h('div', { class: 'eb-colors' });
      if (colorRow) {
        for (const [k, label] of COLORS) colorRow.append(h('button', { class: 'swatch', title: _t(label), style: { background: `var(--tc-${k})` }, onmousedown: (e) => e.preventDefault(), onclick: (e) => { e.preventDefault(); colorFmt(k); } }));
        colorRow.append(b(ti.clear, _t('Farbe entfernen'), () => colorFmt(null)));
      }
      editbar.append(sep(),
        b(ti.h1, _t('Große Überschrift (# )'), () => lineFmt('h1')),
        b(ti.h2, _t('Überschrift (## )'), () => lineFmt('h2')),
        b(ti.bulletList, _t('Aufzählung (- ) · Strg+⇧+8'), () => lineFmt('ul')),
        b(ti.numList, _t('Nummerierte Liste (1. ) · Strg+⇧+7'), () => lineFmt('ol')),
        sep(),
        b(alignIcons[alignOf(it)], _t('Text ausrichten'), () => cycleAlign([it.id], 'align')),
      );
      if (it.type === 'sticky' || it.type === 'shape') editbar.append(b(alignIcons[valignOf(it)], _t('Senkrecht ausrichten'), () => cycleAlign([it.id], 'valign')));
      if (colorRow) editbar.append(colorRow);
    }
    placement(editbar, rectOf(it));
  }

  function applyColorToSelection(c, fromBar = false) {
    const sel = [...selection].map((id) => S.items.get(id)).filter(Boolean);
    if (!sel.length) return;
    if (!fromBar && editing) return;
    S.tx(() => { for (const it of sel) if (it.type !== 'image') S.putItem(it.id, { color: c === 'ink' && it.type === 'frame' ? undefined : c }); });
    if (fromBar) selbar.dataset.key = '';
  }

  // ---------- item creation ----------
  function addNoteAt(wx, wy, opts = {}) {
    const nodeId = S.uid(), itemId = S.uid();
    S.tx(() => {
      const parent = opts.parent || boardId;
      S.putNode(nodeId, { parent, pos: S.posAfter(parent, opts.after), text: opts.text || '' });
      const branchOf = opts.mind ? opts.linkFrom : undefined;
      S.putItem(itemId, { mind: opts.mind, branchOf, order: S.nodes.get(nodeId).pos, board: boardId, type: 'note', node: nodeId, x: wx, y: wy, w: opts.w || 240, h: DEFAULT_H.note, z: maxZ() + 1 });
      if (opts.linkFrom) S.putItem(S.uid(), { route: branchOf ? 'curve' : 'arrow', board: boardId, type: 'arrow', from: opts.linkFrom, to: itemId, color: 'ink', size: 2, z: maxZ() + 1 });
    });
    return itemId;
  }
  function addItem(type, wx, wy, extra = {}) {
    const id = S.uid();
    const base = { board: boardId, type, x: wx, y: wy, z: maxZ() + 1 };
    if (type === 'sticky') Object.assign(base, { w: 200, h: 200, color: style.sticky, text: '' });
    if (type === 'text') Object.assign(base, { w: 260, h: DEFAULT_H.text, text: '', color: style.color });
    S.putItem(id, { ...base, ...extra });
    return id;
  }
  function placeNodeAt(nodeId, wx, wy) {
    const existing = boardItems().find((it) => it.type === 'note' && it.node === nodeId);
    if (existing) { if (revealItem(existing.id)) return existing.id; select([existing.id]); animateTo(C.fitRect(rectOf(existing), W, H, 200, 1.5)); toast(_t('Liegt schon auf diesem Canvas')); return existing.id; }
    const id = S.uid();
    S.putItem(id, { board: boardId, type: 'note', node: nodeId, x: wx, y: wy, w: S.nodes.get(nodeId)?.parent ? 260 : 300, h: DEFAULT_H.note, z: maxZ() + 1 });
    return id;
  }
  /** Free spot to the right of / below `r` that does not overlap other items. */
  function freeSpot(r, dir) {
    const others = boardItems().filter((it) => it.type !== 'arrow' && it.type !== 'ink' && it.type !== 'frame').map(rectOf);
    let x = dir === 'right' ? r.x + r.w + 90 : r.x;
    let y = dir === 'right' ? r.y : r.y + r.h + 28;
    const w = 240, hgt = 64;
    for (let k = 0; k < 200; k++) {
      const cand = { x, y, w, h: hgt };
      const hit = others.find((o) => C.intersects({ x: cand.x - 12, y: cand.y - 12, w: cand.w + 24, h: cand.h + 24 }, o));
      if (!hit) return [x, y];
      y = hit.y + hit.h + 24;
    }
    return [x, y];
  }

  // ---------- selection helpers ----------
  function select(ids, add = false) {
    selection = Layout.expandGroups(add ? [...selection, ...ids] : ids, scopeItems());
    for (const id of selection) if (kept.has(id)) selection.delete(id); // what a Mini keeps cannot be deleted or moved by accident
    dirty = true;
  }
  /** Pictures of cards on screen for the Minis. Taken before the board changes. */
  function shotsOf(ids) {
    if (reduced.matches || training) return [];
    return snapshot(ids.map((id) => ({ el: dom.get(id)?.el, it: S.items.get(id) })).filter(({ el, it }) => el?.isConnected && it && (it.type !== 'frame' || it.folded)).map(({ el, it }) => ({ el, rect: screen(it), zoom: cam.z }))
      .filter(({ rect: r }) => r.x < W && r.y < H && r.x + r.w > 0 && r.y + r.h > 0));
  }
  function deleteSelection() {
    const ids = [...selection];
    if (!ids.length) return;
    const shots = shotsOf(ids);
    deleteItems(ids);
    selection.clear();
    if (shots.length && !minis.cut(shots, 420) && !pet.cut(shots)) minis.cut(shots);
    undoToast(tn('{n} Element gelöscht', '{n} Elemente gelöscht', ids.length), null, 4000);
  }
  function deleteItems(ids) {
    const set = new Set(ids);
    S.tx(() => {
      for (const it of boardItems()) if (it.type === 'arrow' && (set.has(it.from) || set.has(it.to))) set.add(it.id);
      for (const id of set) {
        const it = S.items.get(id);
        if (!it) continue;
        // a note that belongs to this board is deleted with its card; embedded notes are only removed from the board
        if (it.type === 'note') {
          const n = S.nodes.get(it.node);
          const usedElsewhere = [...S.items.values()].some((o) => o.id !== id && o.type === 'note' && o.node === it.node);
          if (n && n.parent === boardId && !usedElsewhere) { rescue(n.id, boardId); S.deleteNode(n.id); continue; }
        }
        if (S.items.has(id)) S.deleteItem(id);
      }
    });
  }
  function bringToFront() { let z = maxZ(); S.tx(() => { for (const id of selection) S.putItem(id, { z: ++z }); }); }
  function duplicate() {
    const ids = [...selection];
    if (!ids.length) return;
    const copy = copyItems(ids);
    const newIds = pasteItems(copy, 30 / cam.z, 30 / cam.z);
    select(newIds);
  }
  function copyItems(ids) {
    const set = new Set(ids);
    const list = ids.map((id) => S.items.get(id)).filter(Boolean)
      .concat(boardItems().filter((it) => it.type === 'arrow' && !set.has(it.id) && set.has(it.from) && set.has(it.to)));
    return list.map((it) => {
      const c = { ...it, eaten: undefined }; // a copy belongs to nobody
      if (it.type === 'note') { const n = S.nodes.get(it.node); c._local = n && n.parent === boardId; c._text = n?.text || ''; c._tree = n && noteTree(n.id); }
      return c;
    });
  }
  /** Copies the selection. Its words also go to the clipboard of the system: otherwise pasting would bring back what was copied there before. */
  function remember() {
    const list = clipboard = copyItems([...selection]);
    const text = list.map((c) => (c.type === 'note' ? c._text : c.text) || '').filter(Boolean).join('\n');
    navigator.clipboard?.writeText(text).then(() => { list._text = text; }, () => {});
  }
  function pasteItems(list, dx, dy) {
    const idMap = new Map(list.map(it => [it.id, S.uid()]));
    const groupMap = new Map();
    const out = [];
    function remap(item) {
      if (item.group) {
        if (!groupMap.has(item.group)) groupMap.set(item.group, S.uid());
        item.group = groupMap.get(item.group);
      }
      if (item.branchOf) item.branchOf = idMap.get(item.branchOf);
      if (item.members) item.members = item.members.map(id => idMap.get(id)).filter(Boolean);
      return item;
    }
    let z = maxZ();
    S.tx(() => {
      for (const c of list) {
        if (c.type === 'arrow') continue;
        const id = idMap.get(c.id);
        const { _local, _text, _tree, id: _old, eaten, ...rest } = c;
        const it = { ...rest, id, board: boardId, z: ++z };
        if (it.type === 'ink') { it.ox += dx; it.oy += dy; }
        it.x += dx; it.y += dy;
        if (c.type === 'note' && (_local || !S.nodes.get(c.node))) {
          if (!_tree) continue;
          it.node = plantTree(_tree, boardId);
        }
        S.putItem(id, remap(it));
        out.push(id);
      }
      for (const c of list) {
        if (c.type !== 'arrow') continue;
        const id = idMap.get(c.id);
        const { id: _old, ...rest } = c;
        const it = { ...rest, id, board: boardId, z: ++z, from: c.from ? idMap.get(c.from) : undefined, to: c.to ? idMap.get(c.to) : undefined };
        if (!it.from) { it.x1 += dx; it.y1 += dy; }
        if (!it.to) { it.x2 += dx; it.y2 += dy; }
        if ((c.from && !it.from) || (c.to && !it.to)) continue;
        S.putItem(id, remap(it));
        out.push(id);
      }
    });
    return out;
  }

  // ---------- text editing on the board ----------
  function startEditing(id, caretAt = 'end') {
    const it = S.items.get(id);
    if (!it || !['note', 'sticky', 'text', 'shape', 'frame'].includes(it.type)) return;
    if (it.type === 'note' && !S.nodes.get(it.node)) return;
    if (editing && editing !== id) stopEditing();
    editing = id;
    select([id]);
    dirty = true;
    frame();
    const entry = dom.get(id);
    if (!entry) return;
    const el = entry.el;
    el.classList.add('editing');
    const t = el.querySelector(it.type === 'frame' ? '.ft' : '.nt');
    const raw = it.type === 'note' ? S.nodes.get(it.node).text || '' : it.type === 'frame' ? it.title || '' : it.text || '';
    t.textContent = raw;
    t.contentEditable = PLAIN;
    t.spellcheck = true;
    setCaret(t, caretAt === 'end' ? raw.length : 0);
    // safety net: if something else grabbed the focus in the same tick (menu closing, click default), take it back
    requestAnimationFrame(() => { if (editing === id && document.activeElement !== t && t.isConnected) setCaret(t, caretAt === 'end' ? t.textContent.length : 0); });
    t.addEventListener('input', () => {
      const v = t.textContent;
      if (it.type === 'note') S.putNode(it.node, { text: v }, { coalesce: 'btype:' + id });
      else if (it.type === 'frame') S.putItem(id, { title: v }, { coalesce: 'btype:' + id });
      else S.putItem(id, { text: v }, { coalesce: 'btype:' + id });
      if (it.type === 'sticky' || it.type === 'shape') { const cur = S.items.get(id); const need = cur ? contentHeight(id, cur.w || 1) : 0; if (cur && need > (cur.h || 0) + 1) S.putItem(id, { h: need }, { undo: false }); }
      if (it.type === 'note' || it.type === 'text') { const hh = el.offsetHeight; const cur = S.items.get(id); if (cur && Math.abs((cur.h || 0) - hh) > 1.5) S.putItem(id, { h: hh }, { undo: false }); }
    });
    t.addEventListener('keydown', (e) => onEditKey(e, id, t));
    t.addEventListener('blur', () => {
      // ignore a blur that is immediately undone by the safety net above
      setTimeout(() => { if (editing === id && document.activeElement !== t) stopEditing(); }, 0);
    });
  }
  function stopEditing() {
    const id = editing;
    if (!id) return;
    editing = null;
    const entry = dom.get(id);
    if (entry) { entry.el.classList.remove('editing'); entry.sig = ''; const t = entry.el.querySelector('[contenteditable]'); if (t) t.contentEditable = 'false'; }
    // an untouched new note is removed again instead of leaving empty cards around
    const it = S.items.get(id);
    if (it?.type === 'note') {
      const n = S.nodes.get(it.node);
      if (n && !(n.text || '').trim() && !S.childrenOf(n.id).length && n.parent === boardId) { deleteItems([id]); selection.delete(id); }
    } else if (it && (it.type === 'text') && !(it.text || '').trim()) { deleteItems([id]); selection.delete(id); }
    dirty = true;
  }
  function onEditKey(e, id, t) {
    const it = S.items.get(id);
    if (e.key === 'Escape') { e.preventDefault(); t.blur(); select([id]); root.focus(); return; }
    const cmd = e.ctrlKey || e.metaKey;
    if (cmd && !e.altKey) {
      const wrap = !e.shiftKey && { b: '**', i: '*', u: '__' }[e.key.toLowerCase()];
      if (wrap) { e.preventDefault(); wrapFmt(wrap); return; }
      if (e.shiftKey && (e.code === 'Digit8' || e.code === 'Digit7')) { e.preventDefault(); lineFmt(e.code === 'Digit8' ? 'ul' : 'ol'); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey && !cmd && !e.isComposing) {
      // in a list line, Enter adds the next point (an empty point ends the list)
      const res = continueList(t.textContent, getCaret(t));
      if (res) { e.preventDefault(); t.textContent = res.text; setCaret(t, res.caret); t.dispatchEvent(new Event('input')); return; }
    }
    if (it?.type !== 'note') {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); t.blur(); root.focus(); }
      return;
    }
    const n = S.nodes.get(it.node);
    if ((it.mind || it.branchOf) && !e.shiftKey && !cmd && !e.isComposing && (e.key === 'Tab' || e.key === 'Enter')) {
      e.preventDefault();
      if (t.textContent.trim()) addBranch(it, e.key === 'Enter' && !!it.branchOf);
      return;
    }
    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      if (t.textContent.trim()) addBranch(it, false);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !(e.ctrlKey || e.metaKey)) {
      // sibling below, connected to the same parent card if there is one
      e.preventDefault();
      const r = rectOf(it);
      const incoming = boardItems().find((a) => a.type === 'arrow' && a.to === id && a.from);
      const [x, y] = freeSpot(r, 'down');
      const nid = addNoteAt(x, y, { parent: n.parent, after: n.id, linkFrom: incoming?.from });
      stopEditing();
      startEditing(nid);
      ensureVisible(nid);
      return;
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); t.blur(); root.focus(); return; }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
      e.preventDefault();
      const caret = getCaret(t);
      (e.key.toLowerCase() === 'z' && !e.shiftKey) ? S.undo() : S.redo();
      const nn = S.nodes.get(it.node);
      if (nn) { t.textContent = nn.text || ''; setCaret(t, Math.min(caret, t.textContent.length)); }
    }
  }
  function ensureVisible(id) {
    const it = S.items.get(id); if (!it) return;
    const r = rectOf(it); const v = C.viewRect(cam, W, H, -60);
    if (!C.contains(v, r)) animateTo({ x: r.x + r.w / 2 - W / 2 / cam.z, y: r.y + r.h / 2 - H / 2 / cam.z, z: cam.z }, 300);
  }

  // ---------- hit testing ----------
  function itemAtEvent(e) {
    const el = e.target.closest?.('.it');
    if (el && layer.contains(el)) return el.dataset.id;
    // click / dblclick after a drag gesture: the board held the pointer capture, so the event
    // targets the board itself. Look at what is really under the pointer instead.
    if (e.clientX != null) {
      const under = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.classList?.contains('it') && layer.contains(x) && !x.classList.contains('it-frame'));
      if (under) return under.dataset.id;
    }
    return canvasItemAt(...localPoint(e));
  }
  function canvasItemAt(sx, sy) {
    for (let i = frameLabels.length - 1; i >= 0; i--) { const l = frameLabels[i]; if (sx >= l.x && sx <= l.x + l.w && sy >= l.y && sy <= l.y + l.h && S.items.get(l.id)) return l.id; }
    const [wx, wy] = toW(sx, sy);
    const tol = 6 / cam.z;
    const vis = visibleItems(0);
    for (let i = vis.length - 1; i >= 0; i--) {
      const it = vis[i];
      if (it.type === 'ink' && hitStroke(it, wx, wy, tol)) return it.id;
      if (it.type === 'arrow' && hitArrow(it, wx, wy, tol + (it.size || 2))) return it.id;
      if (DOM_TYPES.has(it.type) && it.type !== 'frame' && rectOf(it).w * cam.z < LOD_PX) { const r = rectOf(it); if (wx >= r.x && wx <= r.x + r.w && wy >= r.y && wy <= r.y + r.h) return it.id; }
    }
    return null;
  }
  function hitArrow(it, x, y, tolerance) {
    const [a, b] = arrowEnds(it);
    const points = Layout.routePoints(a, b, it.route);
    return points.some((p, i) => i > 0 && distSeg(x, y, points[i - 1], p) <= tolerance);
  }
  function distSeg(px, py, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
    let t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(a[0] + t * dx - px, a[1] + t * dy - py);
  }
  function noteItemAt(sx, sy, exclude) {
    const el = document.elementsFromPoint(sx + root.getBoundingClientRect().left, sy + root.getBoundingClientRect().top).find((x) => x.classList?.contains('it') && layer.contains(x));
    const id = el?.dataset.id;
    if (id && id !== exclude && S.items.get(id)?.type !== 'frame') return id;
    const c = canvasItemAt(sx, sy);
    return c && c !== exclude && S.items.get(c)?.type !== 'arrow' && S.items.get(c)?.type !== 'ink' ? c : null;
  }

  // ---------- pointer input ----------
  root.addEventListener('pointerdown', onDown);
  for (const t of ['mousedown', 'mouseup', 'auxclick']) root.addEventListener(t, (e) => { if (e.button === 1) { lastMiddle = Date.now(); e.preventDefault(); } });
  root.addEventListener('pointerleave', () => { if (!gesture && hoverId) { hoverId = null; dirty = true; } });
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('lostpointercapture', (e) => { if (gesture && gesture.pid === e.pointerId) onUp(e); });

  function cancelHold() {
    if (hold) clearTimeout(hold.timer);
    hold = null;
  }
  function waitForRadial(e, point) {
    cancelHold();
    const timer = setTimeout(() => {
      if (!hold || touches.size > 1) return;
      hold = null;
      lastRadial = Date.now();
      gesture = null;
      root.classList.remove('panning');
      dock.radial(point);
      dirty = true;
    }, 470);
    hold = { timer, point, id: e.pointerId };
  }
  function onDown(e) {
    if (training || e.target.closest(menuTargets) || masks.busy) return;
    if (e.button === 0 && tool === 'select') anim = null;
    if (hold) cancelHold();
    if (e.button === 0 && tool === 'cover' && !spaceDown) {
      e.preventDefault();
      const id = e.target.closest('.mask-outline')?.dataset.item || itemAtEvent(e);
      masks.begin(e, S.items.get(id));
      return;
    }
    const rsHit = tool === 'select' && e.button === 0 && !spaceDown ? nearResize(localPoint(e), e.pointerType !== 'mouse') : null;
    if (e.target.closest('.editing') && !rsHit) return;  // typing inside an item
    if (editing) stopEditing();
    root.focus({ preventScroll: true });
    const p = localPoint(e);
    if (e.pointerType === 'pen' && !penSeen) { penSeen = true; S.setSetting('penSeen', true); }
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, p);
      if (touches.size === 2) { gesture = null; startPinch(); return; }
      if (touches.size > 2) return;
    }
    // with a pen in use, a finger never draws: it moves the view (palm rejection)
    if (e.button === 1) { lastMiddle = Date.now(); e.preventDefault(); }
    const panTool = e.button === 1 || spaceDown || tool === 'hand' || (e.pointerType === 'touch' && penSeen && tool !== 'select');
    if ((e.button === 2 || (e.pointerType === 'touch' && tool === 'select')) && !itemAtEvent(e) && !rsHit && !nearDot(p)) waitForRadial(e, p);
    if (e.button === 2) return;
    const [wx, wy] = toW(...p);
    // creating tools: prevent the browser's mousedown default (it would move focus to the board
    // right after we focused the new item's text, which ended the editing before it began)
    if (!panTool && ['note', 'sticky', 'text', 'mind', 'heading', 'bullet'].includes(tool)) {
      e.preventDefault();
      const offset = tool === 'sticky' ? [100, 100] : ['note', 'mind'].includes(tool) ? [20, 20] : [0, 14];
      createText(tool, wx - offset[0], wy - offset[1]);
      return;
    }
    root.setPointerCapture(e.pointerId);
    if (panTool) { gesture = { type: 'pan', pid: e.pointerId, last: p }; root.classList.add('panning'); return; }

    if (tool === 'select') {
      // drag a handle: resize the item, or scale the whole selection
      if (rsHit && rsBox) { startResize(e, rsHit, wx, wy); return; }
      // drag from a connection dot: new arrow from this card to wherever it is dropped
      const dot = nearDot(p);
      if (dot && S.items.get(dot.id)) {
        const [cx, cy] = centerOf(rectOf(S.items.get(dot.id)));
        gesture = { type: 'arrow', pid: e.pointerId, from: dot.id, a: [cx, cy], b: [wx, wy], over: null, viaDot: true };
        dirty = true;
        return;
      }
      // drag an end of the selected arrow onto a card (or into empty space to detach it)
      const end = nearHandle(p);
      if (end) {
        gesture = { type: 'arrowEnd', pid: e.pointerId, id: arrowHandles.id, end, b: [wx, wy], over: null, moved: false };
        dirty = true;
        return;
      }
      const hit = itemAtEvent(e);
      // Ctrl + drag from a card: connect it (drop on a card) or grow a new connected note (drop on empty space)
      if (hit && (e.ctrlKey || e.metaKey) && !e.shiftKey && CONNECTABLE.has(S.items.get(hit)?.type)) {
        const [cx, cy] = centerOf(rectOf(S.items.get(hit)));
        gesture = { type: 'arrow', pid: e.pointerId, from: hit, a: [cx, cy], b: [wx, wy], over: null, viaDot: true };
        dirty = true;
        return;
      }
      if (hit) {
        if (e.shiftKey) {
          if (selection.has(hit)) for (const id of Layout.expandGroups([hit], scopeItems())) selection.delete(id);
          else select([hit], true);
          dirty = true;
        }
        else if (!selection.has(hit)) select([hit]);
        startMove(e, wx, wy);
      } else {
        if (!e.shiftKey) select([]);
        gesture = { type: 'box', pid: e.pointerId, a: p, b: p, add: e.shiftKey, base: new Set(selection) };
      }
      return;
    }
    if (tool === 'pen' || tool === 'marker') {
      const hl = tool === 'marker';
      const usePressure = e.pointerType === 'pen';
      gesture = { type: 'draw', pid: e.pointerId, samples: [[wx, wy, usePressure ? e.pressure || 0.5 : 0.5]], size: SIZES[tool][style.size[tool]] / (S.settings.inkScaleWithZoom === false ? 1 : cam.z), pressure: usePressure, color: style.color, hl, n: 0 };
      dirty = true;
      return;
    }
    if (tool === 'eraser') { gesture = { type: 'erase', pid: e.pointerId, hit: new Set(), last: [wx, wy], lastS: p }; eraseAt(wx, wy); return; }
    if (tool === 'lasso') { gesture = { type: 'lasso', pid: e.pointerId, pts: [[wx, wy]], add: e.shiftKey }; return; }
    if (shapes.includes(tool)) { gesture = { type: 'shape', pid: e.pointerId, kind: tool, a: [wx, wy], b: [wx, wy] }; return; }
    if (routes.includes(tool)) {
      const from = noteItemAt(...p);
      gesture = { type: 'arrow', pid: e.pointerId, from, a: [wx, wy], b: [wx, wy], over: null };
      return;
    }
  }

  function startResize(e, handle, wx, wy) {
    const orig = new Map([...selection].map((id) => S.items.get(id)).filter(Boolean).map((it) => [it.id, { ...it }]));
    if (!orig.size) return;
    gesture = { type: 'resize', pid: e.pointerId, handle, start: [wx, wy], from: { ...rsBox.wrect }, orig, single: rsBox.single, step: 'resize:' + S.uid() };
    dirty = true;
  }
  function resizeTo(g, dx, dy) {
    if (g.single) {
      const o = g.orig.get(g.single);
      const from = rectOf(o);
      const [minW, minH] = MIN_SIZE[o.type] || [20, 20];
      const opts = { minW, minH, keepAspect: o.type === 'image' };
      let r = RS.resizeRect(from, g.handle, dx, dy, opts);
      // text is never cut off: the item stops at the height its text needs at the new width
      const need = TEXTUAL.has(o.type) ? contentHeight(o.id, r.w) : 0;
      if (need > r.h) r = RS.resizeRect(from, g.handle, dx, dy, { ...opts, minH: need });
      const patch = { x: r.x, y: r.y, w: r.w, h: r.h };
      if (o.type === 'note' || o.type === 'text') {
        // auto height, unless it was pulled taller than the text (then that height is kept as a minimum)
        if (/[ns]/.test(g.handle) || o.minH) patch.minH = r.h > need + 1 ? r.h : undefined;
        if (patch.minH === undefined && !/[ns]/.test(g.handle)) { patch.y = o.y; delete patch.h; }
      }
      S.putItem(o.id, patch, { coalesce: g.step });
      return;
    }
    const to = RS.resizeRect(g.from, g.handle, dx, dy, { minW: 20, minH: 20 });
    S.tx(() => {
      for (const [id, o] of g.orig) {
        const patch = RS.scaleItem(o, g.from, to);
        if ((o.type === 'sticky' || o.type === 'shape') && patch.w) { const need = contentHeight(id, patch.w); if (need > patch.h) patch.h = need; }
        if (patch.minH && patch.minH <= contentHeight(id, patch.w) + 1) patch.minH = undefined;
        if (Object.keys(patch).length) S.putItem(id, patch);
      }
    }, { coalesce: g.step });
  }
  /** Double-click on a handle: height back to what the text needs. */
  function fitSelectionToContent() {
    S.tx(() => {
      for (const id of selection) {
        const it = S.items.get(id);
        if (!it) continue;
        if ((it.type === 'note' || it.type === 'text') && it.minH) S.putItem(id, { minH: undefined });
        else if (it.type === 'sticky' || it.type === 'shape') { const need = contentHeight(id, it.w || 1); if (need) S.putItem(id, { h: Math.max(need, MIN_SIZE[it.type][1]) }); }
      }
    });
  }

  function startMove(e, wx, wy) {
    const moving = new Set(selection);
    for (const id of moving) {
      const item = S.items.get(id);
      if (item?.type === 'frame') for (const child of Layout.membersOf(item, boardItems(), rectOf)) moving.add(child);
      if (item?.folded && item.type === 'note') for (const child of Layout.descendants(id, branches)) moving.add(child);
    }
    const orig = new Map([...moving].filter(id => S.items.has(id)).map(id => [id, S.items.get(id)]));
    const bounds = C.unionRect(selected().filter(it => it.type !== 'arrow').map(rectOf));
    const targets = visibleItems().filter(it => !moving.has(it.id) && !['arrow', 'ink'].includes(it.type)).map(rectOf);
    gesture = { type: 'move', pid: e.pointerId, start: [wx, wy], orig, bounds, targets, moved: false, step: 'move:' + S.uid() };
  }

  function onMove(e) {
    if (training || masks.busy) return;
    if (hold && Math.hypot(...localPoint(e).map((v, i) => v - hold.point[i])) > 7) cancelHold();
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) {
      touches.set(e.pointerId, localPoint(e));
      if (pinch) { updatePinch(); return; }
    }
    if (!gesture && tool === 'select' && e.pointerType !== 'touch') { updateHover(e); return; }
    if (!gesture || gesture.pid !== e.pointerId) return;
    const p = localPoint(e);
    const [wx, wy] = toW(...p);
    switch (gesture.type) {
      case 'arrowEnd': {
        gesture.b = [wx, wy]; gesture.moved = true;
        const it = S.items.get(gesture.id);
        const other = it && (gesture.end === 'from' ? it.to : it.from);
        const over = noteItemAt(...p, other);
        gesture.over = over && over !== gesture.id && CONNECTABLE.has(S.items.get(over)?.type) ? over : null;
        dirty = true;
        break;
      }
      case 'pan': setCam(C.panBy(cam, p[0] - gesture.last[0], p[1] - gesture.last[1])); gesture.last = p; break;
      case 'box': gesture.b = p; boxSelect(); dirty = true; break;
      case 'move': {
        let dx = wx - gesture.start[0], dy = wy - gesture.start[1];
        if (!gesture.moved && Math.hypot(dx * cam.z, dy * cam.z) < 3) return;
        gesture.moved = true;
        gesture.guides = [];
        const box = gesture.bounds;
        if (snapEnabled && !e.altKey && box) {
          const snap = Layout.snap({ ...box, x: box.x + dx, y: box.y + dy }, gesture.targets, 5 / cam.z);
          dx += snap.x;
          dy += snap.y;
          gesture.guides = snap.guides;
        }
        S.tx(() => {
          for (const [id, o] of gesture.orig) S.putItem(id, translate(o, dx, dy));
        }, { coalesce: gesture.step });
        break;
      }
      case 'resize': resizeTo(gesture, wx - gesture.start[0], wy - gesture.start[1]); dirty = true; break;
      case 'draw': {
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        for (const ev of evs) {
          const q = localPoint(ev); const [x, y] = toW(...q);
          const last = gesture.samples[gesture.samples.length - 1];
          if (Math.hypot((x - last[0]) * cam.z, (y - last[1]) * cam.z) < 0.8) continue;
          gesture.samples.push([x, y, gesture.pressure ? ev.pressure || 0.5 : 0.5]);
        }
        dirty = true;
        break;
      }
      case 'erase': {
        const steps = Math.ceil(Math.hypot(p[0] - gesture.lastS[0], p[1] - gesture.lastS[1]) / 4);
        for (let k = 1; k <= steps; k++) { const t = k / steps; eraseAt(gesture.last[0] + (wx - gesture.last[0]) * t, gesture.last[1] + (wy - gesture.last[1]) * t); }
        gesture.last = [wx, wy]; gesture.lastS = p; dirty = true;
        break;
      }
      case 'lasso': gesture.pts.push([wx, wy]); dirty = true; break;
      case 'shape': gesture.b = [wx, wy]; dirty = true; break;
      case 'arrow': {
        gesture.b = [wx, wy];
        const over = noteItemAt(...p, gesture.from);
        gesture.over = over && CONNECTABLE.has(S.items.get(over)?.type) ? over : null;
        dirty = true;
        break;
      }
    }
  }

  function onUp(e) {
    if (hold?.id === e.pointerId) {
      const delayed = hold.context;
      cancelHold();
      if (delayed && e.type === 'pointerup') openContext(delayed);
    }
    if (e.pointerType === 'touch') { touches.delete(e.pointerId); if (pinch && touches.size < 2) { pinch = null; saveCam(); } }
    if (!gesture || gesture.pid !== e.pointerId) return;
    const g = gesture;
    gesture = null;
    root.classList.remove('panning');
    try { root.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    switch (g.type) {
      case 'draw': {
        if (g.samples.length) {
          const st = packStroke(g.samples, g.size, g.color, { pressure: g.pressure, tolerance: g.size * 0.06 });
          S.putItem(S.uid(), { board: boardId, type: 'ink', ...st, hl: g.hl, z: maxZ() + 1 });
        }
        break;
      }
      case 'erase': if (g.hit.size) deleteItems([...g.hit]); break;
      case 'lasso': {
        const poly = g.pts;
        if (poly.length > 2) {
          const ids = scopeItems().filter((it) => {
            if (it.type === 'ink') { for (let i = 0; i < it.pts.length; i += 9) if (!pointInPoly(it.ox + it.pts[i], it.oy + it.pts[i + 1], poly)) return false; return true; }
            const [cx, cy] = centerOf(rectOf(it));
            return pointInPoly(cx, cy, poly);
          }).map((it) => it.id);
          select(ids, g.add);
          setTool('select');
        }
        break;
      }
      case 'shape': {
        let x = Math.min(g.a[0], g.b[0]), y = Math.min(g.a[1], g.b[1]), w = Math.abs(g.b[0] - g.a[0]), hh = Math.abs(g.b[1] - g.a[1]);
        if (w * cam.z < 6 && hh * cam.z < 6) { w = (g.kind === 'frame' ? 800 : 180) / cam.z; hh = (g.kind === 'frame' ? 500 : 110) / cam.z; x -= w / 2; y -= hh / 2; }
        let id;
        if (g.kind === 'frame') {
          const n = boardItems().filter((it) => it.type === 'frame').length + 1;
          id = S.uid(); S.putItem(id, { board: boardId, type: 'frame', x, y, w, h: hh, title: _T`Bereich ${n}`, z: 0 });
        } else id = addItem('shape', x, y, { shape: g.kind, w: Math.max(w, 24), h: Math.max(hh, 24), color: style.color, size: shapeStyle.size, text: '' });
        select([id]); setTool('select');
        if (showNav) drawNav();
        break;
      }
      case 'arrow': {
        const len = Math.hypot((g.b[0] - g.a[0]) * cam.z, (g.b[1] - g.a[1]) * cam.z);
        if (g.from && g.from === g.over) break;
        if (g.viaDot && !g.over) {
          // dragged from a connection dot into empty space: a new connected note there (mind-map style)
          const fr = rectOf(S.items.get(g.from));
          if (Math.hypot((g.b[0] - (fr.x + fr.w / 2)) * cam.z, (g.b[1] - (fr.y + fr.h / 2)) * cam.z) < Math.max(fr.w, fr.h) * cam.z / 2 + 30) break;
          const nid = addNoteAt(g.b[0] - 120, g.b[1] - 32, { linkFrom: g.from });
          startEditing(nid);
          break;
        }
        if (len < 8 && !g.over) break;
        // an arrow between two cards that are already connected this way is not added twice
        if (g.from && g.over && boardItems().some((a) => a.type === 'arrow' && a.from === g.from && a.to === g.over)) { toast(_t('Schon verbunden')); break; }
        const id = S.uid();
        S.putItem(id, { board: boardId, type: 'arrow', from: g.from || undefined, to: g.over || undefined, x1: g.a[0], y1: g.a[1], x2: g.b[0], y2: g.b[1], color: g.viaDot ? 'ink' : style.color, route: g.viaDot ? 'arrow' : tool, ...arrowStyle, z: maxZ() + 1 });
        select([id]);
        break;
      }
      case 'arrowEnd': {
        const it = S.items.get(g.id);
        if (!it || !g.moved) break;
        S.putItem(g.id, arrowWithEnd(it, g));
        if (g.over) toast(_t('Verbunden'));
        break;
      }
    }
    dirty = true;
  }

  function boxSelect() {
    const g = gesture;
    const [ax, ay] = toW(...g.a), [bx, by] = toW(...g.b);
    const r = { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(ax - bx), h: Math.abs(ay - by) };
    const ids = scopeItems().filter(it => C.contains(r, rectOf(it))).map(it => it.id);
    select(g.add ? [...g.base, ...ids] : ids);
  }
  function eraseAt(wx, wy) {
    const tol = 8 / cam.z;
    for (const it of visibleItems(0)) {
      if (gesture.hit.has(it.id)) continue;
      if (it.type === 'ink' && hitStroke(it, wx, wy, tol)) gesture.hit.add(it.id);
      else if (it.type === 'arrow' && hitArrow(it, wx, wy, tol)) gesture.hit.add(it.id);
    }
  }
  function startPinch() {
    const [a, b] = [...touches.values()];
    pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  }
  function updatePinch() {
    const [a, b] = [...touches.values()];
    if (!a || !b) return;
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let c = C.zoomAt(cam, m[0], m[1], d / (pinch.d || d));
    c = C.panBy(c, m[0] - pinch.m[0], m[1] - pinch.m[1]);
    setCam(c, false);
    pinch = { d, m };
  }

  // ---------- wheel / trackpad ----------
  root.addEventListener('wheel', (e) => {
    if (training || e.target.closest('.board-pop, .toolbar, .practice, .navpanel') || (e.target.closest('.editing') && !e.ctrlKey)) return;
    e.preventDefault();
    const p = localPoint(e);
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? H : 1;
    const dx = e.deltaX * unit, dy = e.deltaY * unit;
    const mode = S.settings.wheel || 'auto';
    const looksLikeMouse = e.deltaMode === 1 || (dx === 0 && Math.abs(dy) >= 40 && Number.isInteger(dy));
    const zoom = e.ctrlKey || e.metaKey || mode === 'zoom' || (mode === 'auto' && looksLikeMouse && !e.shiftKey);
    if (zoom) setCam(C.zoomAt(cam, p[0], p[1], Math.exp(-dy * (e.ctrlKey && !looksLikeMouse ? 0.01 : 0.0018))));
    else setCam(C.panBy(cam, e.shiftKey && !dx ? -dy : -dx, e.shiftKey && !dx ? 0 : -dy));
  }, { passive: false });

  // ---------- double click / context menu ----------
  root.addEventListener('dblclick', (e) => {
    if (training || held() !== null || tool === 'cover' || e.target.closest(menuTargets + ', .editing, .board-hint')) return;
    const p = localPoint(e);
    if (tool === 'select' && nearResize(p)) { fitSelectionToContent(); return; }
    const hit = itemAtEvent(e);
    if (hit) {
      const it = S.items.get(hit);
      if (it.type === 'image') return;
      if (it.type === 'arrow') { labelArrow(hit); return; }
      if (it.type === 'frame') { renameFrame(hit); return; }
      startEditing(hit);
      return;
    }
    if (e.target.closest('.it-frame .ft')) { renameFrame(e.target.closest('.it').dataset.id); return; }
    const [wx, wy] = toW(...p);
    const id = addNoteAt(wx - 20, wy - 20);
    startEditing(id);
  });
  root.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.editing')) return;
    e.preventDefault();
    if (hold) { hold.context = e; return; }
    openContext(e);
  });
  function openContext(e) {
    if (training || tool === 'cover' || Date.now() - lastRadial < 700) return;
    if (!e.target.closest('.toolbar') && e.target.closest(menuTargets)) return;
    if (e.target.closest('.zoombar, .minimap, .navpanel, .selbar')) return;
    if (e.target.closest('.toolbar')) {
      const names = { bottom: _t('Leiste unten'), top: _t('Leiste oben'), left: _t('Leiste links'), right: _t('Leiste rechts') };
      menu(e.clientX, e.clientY, DOCKS.map((d) => ({ label: (root.dataset.dock === d ? '✓ ' : '') + names[d], run: () => { root.dataset.dock = d; S.setSetting('toolbarDock', d); dirty = true; } })));
      return;
    }
    const p = localPoint(e);
    const [wx, wy] = toW(...p);
    const hit = itemAtEvent(e);
    if (hit) {
      if (!selection.has(hit)) select([hit]);
      const it = S.items.get(hit);
      const n = it.type === 'note' ? S.nodes.get(it.node) : null;
      const context = menu(e.clientX, e.clientY, [
        n ? { label: _t('Als Dokument öffnen'), run: () => app.open(n.id, { asDoc: !!n.parent }) } : null,
        TEXTUAL.has(it.type) ? { label: _t('Text bearbeiten'), kbd: '↵', run: () => startEditing(hit) } : null,
        it.type === 'frame' ? { label: _t('Umbenennen …'), kbd: '↵', run: () => renameFrame(hit) } : null,
        it.type === 'frame' ? { label: _t('Rahmen: ') + _t(FRAME_BORDERS[nextKey(FRAME_BORDERS, frameBorder(it))][2]), run: () => cycleFrame([hit], 'border') } : null,
        it.type === 'frame' ? { label: _t(FRAME_TITLE[nextKey(FRAME_TITLE, frameTitle(it))][1]), run: () => cycleFrame([hit], 'titleSize') } : null,
        ...(n ? noteCardItems(n.id, () => { dirty = true; }) : []),
        n ? { label: _t('KI: Karteikarten'), run: () => app.aiCards({ boardId, itemIds: [...selection].filter((id) => S.items.get(id)?.type === 'note') }) } : null,
        n ? { label: _t('KI: Erklären'), run: () => dockAction('explain') } : null,
        canCover(it) ? { label: _t('Als Abfrage markieren'), run: () => patchItems([it], { masks: [{ ...whole, id: S.uid() }] }) } : null,
        it.type === 'frame' || branches.has(it.id) ? { label: it.folded ? _t('Ausklappen') : _t('Einklappen'), run: () => toggleFold(it) } : null,
        n ? { label: n.private ? _t('Privat aufheben') : _t('Privat (nie an KI senden)'), run: () => S.putNode(n.id, { private: !n.private }) } : null,
        it.type === 'arrow' || it.type === 'ink' ? null : it.eaten && spreadOut.has(it.eaten) ? { label: t('Wieder aufs Canvas legen'), run: () => minis.giveBack([...selection].filter((id) => S.items.get(id)?.eaten)) }
          : { label: t(it.type === 'frame' ? 'Bereich vom Mini aufsaugen lassen' : 'Vom Mini aufsaugen lassen'), run: () => minis.eat([...selection], shotsOf) },
        it.type === 'shape' ? { label: it.fill ? _t('Füllung entfernen') : _t('Füllen'), run: () => S.putItem(hit, { fill: !it.fill }) } : null,
        it.type === 'arrow' ? { label: _t('Beschriften …'), run: () => labelArrow(hit) } : null,
        '-',
        { label: _t('Nach vorne'), run: bringToFront },
        { label: _t('Nach hinten'), run: () => { let z = boardItems().reduce((m, x) => Math.min(m, x.z || 0), 0); S.tx(() => { for (const id of selection) S.putItem(id, { z: --z }); }); } },
        { label: _t('Duplizieren'), kbd: _t('Strg D'), run: duplicate },
        { label: _t('Hierhin zoomen'), kbd: '⇧2', run: fitSelection },
        '-',
        { label: _t('Löschen'), kbd: _t('Entf'), danger: true, run: deleteSelection },
      ]);
      context.classList.add('canvas-menu');
      context.style.top = Math.max(6, Math.min(e.clientY, innerHeight - context.offsetHeight - 6)) + 'px';
    } else {
      // Free space inside an area belongs to the area: what you can do with it comes first.
      const area = areaAt(boardId, [wx, wy]), own = area && !area.eaten && !hidden.has(area.id) ? area : null;
      menu(e.clientX, e.clientY, [
        ...(own ? [{ section: own.title ? t('Bereich „{x}“', { x: own.title.slice(0, 40) }) : t('Bereich') },
          { label: t('Bereich vom Mini aufsaugen lassen'), run: () => minis.eat([own.id], shotsOf) },
          { label: _t('Umbenennen …'), run: () => { select([own.id]); renameFrame(own.id); } },
          { label: t('Bereich auswählen'), run: () => select([own.id]) }, '-'] : []),
        { label: _t('Notiz hier'), kbd: 'N', run: () => startEditing(addNoteAt(wx, wy)) },
        { label: _t('Haftnotiz hier'), kbd: 'S', run: () => startEditing(addItem('sticky', wx, wy)) },
        { label: _t('Text hier'), kbd: 'T', run: () => startEditing(addItem('text', wx, wy)) },
        { label: _t('Dokument hierher holen …'), run: () => app.pickNode((id) => { const iid = placeNodeAt(id, wx, wy); select([iid]); }) },
        { label: _t('Bild einfügen …'), run: () => pickImage(wx, wy) },
        '-',
        clipboard ? { label: _t('Einfügen'), kbd: _t('Strg V'), run: () => pasteClipboard(wx, wy) } : null,
        { label: _t('Ansicht merken'), run: saveView },
        { label: _t('Alles zeigen'), kbd: '⇧1', run: fitAll },
        { label: _t('Alles auswählen'), kbd: _t('Strg A'), run: () => select(scopeItems().map((i) => i.id)) },
      ]);
    }
  }

  let renaming = false;
  async function renameFrame(id) {
    const it = S.items.get(id); if (!it || it.type !== 'frame' || renaming) return;
    renaming = true;
    let t;
    try { t = await promptBox(_t('Name des Bereichs'), it.title || '', _t('z. B. „Zellbiologie“')); } finally { renaming = false; }
    if (t != null && t.trim()) { S.putItem(id, { title: t.trim() }); if (showNav) drawNav(); }
  }
  async function labelArrow(id) {
    const it = S.items.get(id); if (!it) return;
    const l = await promptBox(_t('Beschriftung des Pfeils'), it.label || '', _t('z. B. „führt zu"'));
    if (l != null) S.putItem(id, { label: l.trim() || undefined });
  }

  // ---------- keyboard ----------
  function onKey(e) {
    if (destroyed || !root.isConnected) return;
    if (training) { practice.key(e); return; }
    if (e.key === 'Escape' && document.querySelector('.menu')) { closeMenu(); root.focus(); return; }
    if (e.key === 'Escape' && dock.open) { dock.close(); root.focus(); return; }
    if (e.key === 'Escape' && focused.length) { setFocus([]); return; }
    if (e.key === 'Escape' && spreadOut.size && !selection.size && tool === 'select') { minis.collect([...spreadOut.keys()].at(-1)); return; }
    if (e.target.closest?.('button') && [' ', 'Enter'].includes(e.key)) return;
    const tag = document.activeElement;
    const typing = tag && (tag.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tag.tagName));
    if (typing) return;
    // a key that was typed into a dialog that just closed (Enter in „Umbenennen“) is not a board shortcut
    const src = e.target;
    if (src && src !== document.body && (src.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(src.tagName))) return;
    if (document.querySelector('.modal-back, .palette')) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (k === ' ' && !spaceDown) { spaceDown = true; root.classList.add('panning'); e.preventDefault(); return; }
    if (mod && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? S.redo() : S.undo(); return; }
    if (mod && k.toLowerCase() === 'y') { e.preventDefault(); S.redo(); return; }
    if (mod && k.toLowerCase() === 'a') { e.preventDefault(); select(scopeItems().map((i) => i.id)); return; }
    if (mod && k.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
    if (mod && k.toLowerCase() === 'c') { if (selection.size) { e.preventDefault(); remember(); toast(tn('{n} Element kopiert', '{n} Elemente kopiert', selection.size)); } return; }
    if (mod && k.toLowerCase() === 'x') { if (selection.size) { e.preventDefault(); remember(); deleteItems([...selection]); selection.clear(); } return; }
    if (mod && (k === '0')) { e.preventDefault(); animateTo(C.zoomAt(cam, W / 2, H / 2, 1 / cam.z)); return; }
    if (mod && (k === '+' || k === '=')) { e.preventDefault(); animateTo(C.zoomAt(cam, W / 2, H / 2, 1.6), 200); return; }
    if (mod && k === '-') { e.preventDefault(); animateTo(C.zoomAt(cam, W / 2, H / 2, 1 / 1.6), 200); return; }
    if (mod) return;
    if (e.shiftKey && (k === '!' || e.code === 'Digit1')) { e.preventDefault(); fitAll(); return; }
    if (e.shiftKey && (k === '"' || k === '@' || e.code === 'Digit2')) { e.preventDefault(); fitSelection(); return; }
    if (k === 'Delete' || k === 'Backspace') { if (selection.size) { e.preventDefault(); deleteSelection(); } return; }
    if (k === 'Escape') { if (selection.size) select([]); else setTool('select'); return; }
    if (k === 'Enter' && selection.size === 1) { e.preventDefault(); const id = [...selection][0]; S.items.get(id)?.type === 'frame' ? renameFrame(id) : startEditing(id); return; }
    if (k.startsWith('Arrow') && selection.size) {
      e.preventDefault();
      const step = (e.shiftKey ? 40 : 4) / cam.z;
      const dx = k === 'ArrowLeft' ? -step : k === 'ArrowRight' ? step : 0, dy = k === 'ArrowUp' ? -step : k === 'ArrowDown' ? step : 0;
      S.tx(() => { for (const id of selection) { const it = S.items.get(id); if (!it || it.type === 'arrow') continue; const p = { x: it.x + dx, y: it.y + dy }; if (it.type === 'ink') { p.ox = it.ox + dx; p.oy = it.oy + dy; } S.putItem(id, p); } }, { coalesce: 'nudge' });
      return;
    }
    if (k.toLowerCase() === 'c' && !e.altKey && connectSelection()) { e.preventDefault(); return; }
    if (k === 'Tab' && !e.shiftKey && selection.size === 1 && selected()[0].type === 'note' && tag === root) {
      e.preventDefault(); addBranch(selected()[0], false); return;
    }
    const map = keys;
    if (map[k.toLowerCase()] && !e.altKey) { setTool(map[k.toLowerCase()]); e.preventDefault(); }
  }
  function onKeyUp(e) { if (e.key === ' ') { spaceDown = false; if (gesture?.type !== 'pan') root.classList.remove('panning'); } }
  document.addEventListener('keydown', onKey);
  document.addEventListener('keyup', onKeyUp);

  // ---------- clipboard, drop, images ----------
  function pasteClipboard(wx, wy) {
    if (!clipboard?.length) return;
    const r = C.unionRect(clipboard.filter((c) => c.type !== 'arrow').map((c) => ({ x: c.x, y: c.y, w: c.w || 1, h: c.h || 1 })));
    const [cx, cy] = wx != null ? [wx, wy] : toW(W / 2, H / 2);
    select(pasteItems(clipboard, cx - (r ? r.x + r.w / 2 : 0), cy - (r ? r.y + r.h / 2 : 0)));
  }
  async function onPaste(e) {
    if (destroyed || !root.isConnected || training) return;
    // Linux pastes the primary selection on a middle click; on the board the middle button only moves the view
    if (Date.now() - lastMiddle < 1500) { e.preventDefault(); return; }
    const tag = document.activeElement;
    if (tag && (tag.isContentEditable || /^(INPUT|TEXTAREA)$/.test(tag.tagName))) return;
    const files = [...(e.clipboardData?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (files.length) { e.preventDefault(); const [cx, cy] = toW(W / 2, H / 2); for (const f of files) await addImage(f, cx, cy); return; }
    const text = e.clipboardData?.getData('text/plain');
    if (clipboard && (!text || text === clipboard._text)) { e.preventDefault(); pasteClipboard(); return; }
    if (text?.trim()) {
      e.preventDefault();
      const [cx, cy] = toW(W / 2 - 120, H / 2 - 30);
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 50);
      const ids = [];
      S.tx(() => { lines.forEach((l, i) => ids.push(addNoteAt(cx + (i % 4) * 270, cy + Math.floor(i / 4) * 110, { text: l.replace(/^[-*•]\s+/, '') }))); });
      select(ids);
    }
  }
  document.addEventListener('paste', onPaste);

  async function addImage(file, wx, wy) {
    try {
      const res = await api('/api/files', { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      if (!res.ok) throw new Error(await res.text());
      const { url } = await res.json();
      const img = new Image();
      img.src = url;
      await img.decode().catch(() => {});
      const w = Math.min(520, img.naturalWidth || 400) / Math.max(cam.z, 0.05) * Math.min(1, cam.z);
      const ww = Math.max(80, w), hh = ww * ((img.naturalHeight || 300) / (img.naturalWidth || 400));
      const id = S.uid();
      S.putItem(id, { board: boardId, type: 'image', src: url, x: wx - ww / 2, y: wy - hh / 2, w: ww, h: hh, z: maxZ() + 1, alt: file.name || '' });
      select([id]);
    } catch (err) { toast(_t('Bild konnte nicht gespeichert werden: ') + err.message, { error: true }); }
  }
  function pickImage(wx, wy) {
    const inp = h('input', { type: 'file', accept: 'image/*', multiple: true });
    inp.onchange = async () => { for (const f of inp.files) await addImage(f, wx, wy); };
    inp.click();
  }
  root.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].some((t) => t === 'Files' || t === 'application/x-studycraft-node' || t === 'text/plain')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  root.addEventListener('drop', async (e) => {
    e.preventDefault();
    if (training) return;
    const [wx, wy] = toW(...localPoint(e));
    const nodeId = e.dataTransfer.getData('application/x-studycraft-node');
    if (nodeId && S.nodes.get(nodeId)) {
      if (nodeId === boardId) { toast(_t('Ein Canvas kann nicht auf sich selbst liegen')); return; }
      select([placeNodeAt(nodeId, wx - 120, wy - 30)]);
      return;
    }
    const files = [...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'));
    for (const [i, f] of files.entries()) await addImage(f, wx + i * 40 / cam.z, wy + i * 40 / cam.z);
    if (!files.length) { const t = e.dataTransfer.getData('text/plain'); if (t?.trim()) { const id = addNoteAt(wx - 120, wy - 30, { text: t.trim().slice(0, 2000) }); select([id]); } }
  });

  // ---------- store changes ----------
  const off = S.onChange((info) => {
    if (destroyed) return;
    if (info.source === 'save') return;
    if (info.source !== 'local' && living(boardId).map((o) => o.id).join() !== [...homes].join()) { updateRelationships(); dirty = true; } // a Mini moved in or out, perhaps in another window
    if (info.source === 'settings') return;
    dirty = true;
    if (info.source === 'undo') { pet.stop(); if (flying) landed(); }
    if (info.changes.some(c => c.t === 'i' && (c.before?.board === boardId || c.after?.board === boardId))) updateRelationships();
    if (info.source === 'local' && !reduced.matches) {
      for (const change of info.changes) if (change.t === 'i' && !change.before && change.after?.board === boardId) born.set(change.id, performance.now());
    }
    if (training && info.changes.some(c => c.t === 'i' && c.before?.board === boardId)) endPractice();
    // drop selection of removed items
    for (const id of [...selection]) if (!S.items.get(id)) selection.delete(id);
    if (showNav && info.changes.some((c) => c.t === 'i' && ((c.after || c.before)?.type === 'frame'))) drawNav();
  });

  updateRelationships();
  setTool('select');
  resize();
  raf = requestAnimationFrame(loop);
  // Minis that live here and keep cards.
  const minis = residents(root, {
    boardId, app,
    view: () => ({ cam, W, H }),
    world: rectOf,
    calm: () => tool === 'select' && !gesture && !pinch,
    away: () => !!training || focused.length > 0,
    active: activeMini,
    typing: () => !!editing,
    spot: (seed) => pet.spot(seed),
    shown: (id) => !hidden.has(id),
    shots: shotsOf,
    open: (homeId) => spreadOut.has(homeId),
    spread, collect, absorb,
    changed() { updateRelationships(); pet.recheck(); dirty = true; },
  }, { onopen: (homeId, item) => know(homeId, item) });
  const tray = miniTray(root, toolbar, {
    lives: (seed) => minis.lives(seed),
    over: (x, y) => { const el = document.elementFromPoint(x, y); return !!el && root.contains(el) && !el.closest('.toolbar, .zoombar, .minimap, .navpanel'); },
    place(k, x, y) { const [px, py] = localPoint({ clientX: x, clientY: y }); minis.place(k, [px, py + 58]); },
    centre(k) { const n = living(boardId).length; minis.place(k, [W / 2 + (n % 5 - 2) * 70, H / 2 + (n % 3) * 34]); },
    home: (seed) => minis.home(seed),
    show(seed) { const p = minis.show(seed); if (p) animateTo(C.fitRect({ x: p.x - 240, y: p.y - 200, w: 480, h: 320 }, W, H, 40, Math.max(.6, Math.min(1.2, cam.z)))); },
    close() { dock.close(); closeMenu(); },
  });
  function know(homeId, item) {
    openKnowledge(app, boardId, homeId, { item, giveBack: minis.giveBack, suggest: minis.suggest, spread: spreadOut.has(homeId) ? null : () => minis.spread(homeId) });
  }
  // The active Mini walks along. It only looks at the board and never changes anything on it.
  const pet = companion(root, {
    boardId, app,
    view: () => ({ cam, W, H }),
    items: () => visibleItems(0).filter((it) => it.type === 'note' || it.type === 'sticky' || it.type === 'text'),
    sees: (it) => !KB.isPrivate(it.node || it.board),
    rect: (id) => { const it = S.items.get(id); return it && it.board === boardId && it.type !== 'arrow' && !hidden.has(id) ? screen(it) : null; },
    focus: () => editing || (selection.size === 1 ? [...selection][0] : null),
    typing: () => !!editing,
    calm: () => tool === 'select' && !gesture && !pinch,
    away: () => !!training || focused.length > 0,
    lives: (seed) => minis.lives(seed),
  });

  return {
    actions() {
      const undo = button('undo', _t('Rückgängig (Strg+Z)'), () => S.undo());
      const redo = button('redo', _t('Wiederholen (Strg+Y)'), () => S.redo());
      const study = button('play', _t('Mich abfragen'), choosePractice, _t('Mich abfragen'));
      study.classList.add('primary');
      const more = button('more', _t('Canvas-Menü'), e => showMenu(e, [
        { label: _t('Karteikarten lernen'), icon: icons.deck, run: () => app.review(boardId) },
        { label: _t('Gliederung'), icon: icons.list, run: () => app.open(boardId, { asDoc: true }) },
        { label: _t('KI-Karten'), icon: icons.spark, run: () => app.aiCards({ boardId }) },
        { label: _t('Lernstand'), on: heat, run: toggleHeat },
        { label: _t('Mini läuft mit'), on: pet.on(), run: () => pet.toggle() },
        { label: _t('Abdeckungen bearbeiten'), run: () => setTool('cover') },
        '-',
        { label: _t('Magnetisch ausrichten'), on: snapEnabled, run: () => {
          snapEnabled = !snapEnabled;
          S.setSetting('boardSnap', snapEnabled);
        } },
        { label: _t('Ansicht merken'), run: saveView },
        { label: _t('Canvas-Einstellungen'), run: () => app.settings('board') },
      ]));
      return [h('div', { class: 'board-actions' }, undo, redo, heatButton, study, more)];
    },
    focusItem(id) {
      const it = S.items.get(id); if (!it) return;
      if (revealItem(id)) return;
      const go = () => { select([id]); animateTo(C.fitRect(rectOf(it), W, H, 200, 1.4)); };
      if (W > 1) go(); else requestAnimationFrame(go);
    },
    focusNode(nodeId) {
      const it = boardItems().find((x) => x.type === 'note' && x.node === nodeId);
      if (it) this.focusItem(it.id);
    },
    placeNode(nodeId) { const [cx, cy] = toW(W / 2 - 130, H / 2 - 30); const id = placeNodeAt(nodeId, cx, cy); select([id]); },
    context() {
      // what the tutor sees: visible notes first
      const vis = visibleItems(0).filter((it) => it.type === 'note' || it.type === 'sticky' || it.type === 'text');
      return { boardId, visible: vis.map((it) => it.id), selected: [...selection] };
    },
    destroy() {
      destroyed = true;
      tray.destroy();
      pet.destroy();
      minis.destroy();
      cancelAnimationFrame(raf);
      cancelHold();
      dock.destroy();
      clearInterval(heatTimer);
      clearTimeout(mmTimer);
      closeMenu();
      ro.disconnect();
      off();
      mq.removeEventListener('change', onTheme);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('paste', onPaste);
      if (training) cam = training.cam;
      saveCam.flush?.();
      root.remove();
      view.classList.remove('board-view');
    },
  };
}
