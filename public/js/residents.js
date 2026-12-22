// The Minis that live on a board: they come for cards, keep them, suggest a question and stay in their area.
// All rules are in homes.js. This file only shows them and passes on what you decide.

import * as S from './store.js';
import * as H from './homes.js';
import * as KB from './kb.js';
import { h, menu, modal, toast } from './ui.js';
import { t, tn } from './i18n.js';
import { toScreen, toWorld } from './camera.js';
import { branchIndex, membersOf } from './board-layout.js';
import { chat, getConfig } from './ai.js';
import { clean, nextLine, short, GAP } from './petSpeech.js';
import { dialogue } from './petBox.js';
import { barsOf, carry, puff, strike, union } from './miniActs.js';
import { undoToast } from './cardui.js';
import { keep } from './miniKeep.js';
import { gapeAt, hopOf, isSoft, pace, standBeside } from './miniMoves.js';
import { awayOf, entryOf, keepOf } from './miniKinds.js';
import { appear, TIMES } from './miniSpawn.js';
import { peek } from './miniPeek.js';
import { held, isSword, take } from '../werkstatt/sword.js';
import { painter, feeling } from '../werkstatt/crowd.js';
import { form } from '../werkstatt/progress.js';

const SIZE = 96, FOOT = 78, AREA = 220, MOST = 5;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * board: { boardId, app, view(), rect(id), world(item), calm(), typing(), away(), active(), spot(seed), shown(id), changed(),
 *   shots(ids), open(homeId), spread(homeId, mouth), collect(homeId, mouth), absorb(ids, mouth) } — the last three return how long the cards fly
 * onopen(homeId, itemId): shows what one of them knows.
 */
export function residents(root, board, { onopen }) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), id = board.boardId;
  const roster = () => S.settings['inseln:v1']?.forge?.roster || [];
  let list = [], raf = 0, dead = false, stale = true, checked = 0, then = performance.now(), act = null, drag = null, dragged = false;
  let speaker = null, round = 0; // who the speech box belongs to; a new round ends the questions of the one before
  const box = dialogue({ still: () => reduced.matches, quiet: () => { hush(); root.focus(); } }), say = box.el;
  root.append(say);
  say.addEventListener('mousedown', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
  const btn = (label, run, cls = '') => h('button', { type: 'button', class: cls, onclick: run }, t(label));
  function hush() { round++; speaker = null; box.clear(); }
  const look = peek(root, id, (r) => {
    const area = H.areaAt(id, [r.pos.x, r.pos.y]), free = area && !area.eaten && inArea(area).length > 1;
    return { open: board.open(r.home.id), spread: () => spread(r.home.id), collect: () => collect(r.home.id), know: () => onopen(r.home.id), ask: () => talk(r), area: free ? area : null, take: (a) => eat([a.id], board.shots, r.home.id), sword: isSword(r.k) };
  });
  const inArea = (area) => { const items = S.itemsOf(id); return H.eatable(items, [area.id], (f) => membersOf(f, items, board.world), branchIndex(items)); };

  // ---------- who lives here ----------
  function sync() {
    stale = false;
    const homes = H.living(id), all = roster();
    for (const r of list) if (!homes.some((o) => o.id === r.home.id)) { r.el.remove(); if (speaker === r) hush(); if (drag?.r === r) drag = null; }
    list = homes.map((home) => {
      const r = list.find((x) => x.home.id === home.id) || arrive(home), k = { ...H.lookOf(home, all), food: H.foodOf(id, home.id) };
      r.home = home;
      const key = [k.seed, form(k), k.farbe, k.akzent, k.coat, k.food.theme, k.food.level].join();
      if (key !== r.look) {
        if (r.look && r.k.food.level !== k.food.level) r.jump = performance.now();
        r.look = key; r.art = painter(k, SIZE, reduced.matches); r.sway = carry(r.art.canvas, isSoft(k)); r.el.replaceChildren(r.art.canvas);
      }
      r.k = k; r.el.setAttribute('aria-label', t('{x}: zeigen, was es sich gemerkt hat', { x: k.name }));
      return r;
    });
  }
  function arrive(home) {
    const el = h('button', { type: 'button', class: 'miniPet miniHome' }), r = { home, el, look: '', pos: { x: home.x, y: home.y }, goal: null, rest: performance.now() + 4000 + Math.random() * 9000, jump: -1e9, gaze: [0, 0], visit: null, open: null, step: 0, placed: '', joy: 0 };
    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => { look.hide(); if (e.button === 0 && !r.visit && !r.open && held() === null) drag = { r, id: e.pointerId, x: e.clientX, y: e.clientY }; });
    el.addEventListener('click', () => { if (dragged || r.open || held() === r.k.seed) return; if (H.cardsIn(id, r.home.id).length) onopen(r.home.id); else look.pin(r); });
    el.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch' && !drag && !speaker && held() === null && board.calm()) look.near(r); });
    el.addEventListener('pointerleave', look.away);
    el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); look.hide(); menu(e.clientX, e.clientY, options(r)); });
    root.append(el);
    return r;
  }
  const options = (r) => !H.cardsIn(id, r.home.id).length ? [
    H.areaAt(id, [r.pos.x, r.pos.y]) ? { label: t('Bereich aufnehmen'), run: () => eat([H.areaAt(id, [r.pos.x, r.pos.y]).id], board.shots, r.home.id) } : null,
    isSword(r.k) ? { label: t('Aufheben (E)'), run: () => lift(r) } : null,
    { label: t('Nach Hause schicken'), run: () => goHome(r) },
  ].filter(Boolean) : [
    board.open(r.home.id) ? { label: t('Wieder einsammeln'), run: () => collect(r.home.id) } : { label: t('Alles ausspucken'), run: () => spread(r.home.id) },
    { label: t('Was weißt du?'), run: () => onopen(r.home.id) },
    { label: t('Frag mich etwas'), run: () => talk(r) },
    isSword(r.k) ? { label: t('Aufheben (E)'), run: () => lift(r) } : null,
    H.cardsIn(id, r.home.id).some(H.needsQuestion) ? { label: t('Fragen vorschlagen'), run: () => suggest(r.home.id) } : null,
    '-',
    { label: t('Alles zurückholen'), run: () => giveBack(H.cardsIn(id, r.home.id).map((it) => it.id)) },
  ].filter(Boolean);

  // ---------- put here by hand ----------
  /** x, y: where it is let go, in the board view. It comes in its own way. */
  function place(k, [x, y]) {
    const at = toWorld(board.view().cam, x, y), home = H.place(id, k, at);
    board.changed(); sync();
    const r = list.find((o) => o.home.id === home.id);
    if (!r) return;
    r.pos = { x: at[0], y: at[1] }; r.goal = null; r.rest = performance.now() + 9000;
    let ms = 0;
    if (!reduced.matches) {
      const kind = entryOf(r.k), act = appear(root, () => r.screen || [x, y], kind, board.view().cam.z < .35 ? .5 : 1);
      ms = act.ms; r.due = performance.now() + TIMES[kind][1]; r.entry = kind; r.coming = act;
    }
    setTimeout(() => offerArea(r), ms + 200);
  }
  /** In an area it asks whether it should take in everything there. Once for each area. */
  function offerArea(r) {
    if (dead || !r.el.isConnected || speaker || r.asked && H.areaAt(id, [r.pos.x, r.pos.y])?.id === r.asked) return;
    const area = H.areaAt(id, [r.pos.x, r.pos.y]), n = area && !area.eaten ? inArea(area).length - 1 : 0;
    if (n < 1) return;
    r.asked = area.id; hush(); speaker = r;
    box.say({ name: r.k.name, lead: t('Soll ich mir diesen Bereich merken?'), text: (area.title ? `„${short(clean(area.title), 60)}“: ` : '') + tn('{n} Element', '{n} Elemente', n), foot: [btn('Alles aufnehmen', () => { hush(); if (S.items.get(area.id)) eat([area.id], board.shots, r.home.id); }, 'main'), btn('Nein', hush)] });
  }
  function goHome(r) { look.hide(); hush(); if (!reduced.matches && r.screen) puff(root, r.screen, r.k.akzent || '#f7d8a1'); H.leave(id, r.home.id); board.changed(); sync(); }

  // ---------- showing everything it keeps ----------
  function spread(homeId) { const r = list.find((x) => x.home.id === homeId); if (r && !board.open(homeId)) speak2(r, board.spread(homeId, mouthOf(r))); }
  function collect(homeId) { const r = list.find((x) => x.home.id === homeId); if (r && board.open(homeId)) speak2(r, board.collect(homeId, mouthOf(r))); }
  const mouthOf = (r) => [r.pos.x, r.pos.y - 34 / Math.max(.35, board.view().cam.z)];
  /** Its mouth stays open while cards fly, and it stands still. */
  function speak2(r, ms) {
    look.hide(); hush(); r.goal = null;
    const now = performance.now(); r.rest = now + ms + 7000;
    if (ms) { r.open = { from: now - 60, to: now + ms + 80, own: true }; r.joy = now + ms + 2500; }
  }

  // ---------- a sword becomes the mouse ----------
  let mouse = null;
  const track = (e) => { const b = root.getBoundingClientRect(); mouse = [e.clientX - b.left, e.clientY - b.top]; };
  const swordNear = () => (!mouse || held() !== null || !board.calm() || board.typing() ? null : list.filter((r) => isSword(r.k) && !r.el.hidden && !r.visit && !r.open && r.screen && Math.hypot(r.screen[0] - mouse[0], r.screen[1] - 40 - mouse[1]) < 110).sort((a, b) => Math.hypot(a.screen[0] - mouse[0], a.screen[1] - mouse[1]) - Math.hypot(b.screen[0] - mouse[0], b.screen[1] - mouse[1]))[0] || null);
  function lift(r) { look.hide(); hush(); drag = null; take(r.k, r.art.canvas); if (!told) { told = true; toast(t('Klick auf Karten oder zieh über sie, um sie zu zerschneiden. E legt das Schwert zurück.'), { ms: 6000 }); } }
  let told = false;
  const grab = (e) => {
    if (e.key.toLowerCase() !== 'e' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open], .modal-back, .palette') || board.away()) return;
    const r = swordNear();
    if (r) { e.preventDefault(); e.stopImmediatePropagation(); lift(r); }
  };
  root.addEventListener('pointermove', track, true); addEventListener('keydown', grab, true); // before the board, where E is the eraser

  const dragMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; drag.on = true; hush(); drag.r.el.classList.add('carried'); }
    const b = root.getBoundingClientRect(), [x, y] = toWorld(board.view().cam, e.clientX - b.left, e.clientY - b.top + 58);
    drag.r.pos = { x, y }; drag.r.goal = null;
  };
  const dragEnd = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { r, on } = drag; drag = null;
    if (!on) return;
    dragged = true; setTimeout(() => { dragged = false; }); r.el.classList.remove('carried'); r.jump = performance.now(); r.rest = r.jump + 9000;
    if (e.type === 'pointerup') { H.moveHome(id, r.home.id, [r.pos.x, r.pos.y]); setTimeout(() => offerArea(r), 450); } else r.goal = { x: r.home.x, y: r.home.y };
  };
  addEventListener('pointermove', dragMove, true); addEventListener('pointerup', dragEnd, true); addEventListener('pointercancel', dragEnd, true);

  // ---------- keeping cards ----------
  /** Cards go to the nearest Mini, or to one you pick. shots(ids): their pictures, taken before they are hidden. */
  async function eat(ids, shots, homeId = null) {
    const items = S.itemsOf(id), all = H.eatable(items, ids, (f) => membersOf(f, items, board.world), branchIndex(items));
    if (!all.length) { toast(t('Das kann sich kein Mini merken.')); return; }
    const c = middle(all);
    let moves = false, home = homeId ? H.homeOf(id, homeId) : H.homeNear(id, [c.x, c.y], H.REACH, H.living(id));
    if (!home) {
      moves = true;
      const pick = await choose();
      if (!pick || dead) return;
      home = H.settle(id, pick, [c.x, c.y + 30]); // in the middle of what it keeps
    }
    const left = all.filter((x) => S.items.get(x) && !S.items.get(x).eaten); // the picking may have taken a while
    if (!left.length) return;
    act?.stop(); hush(); look.hide();
    const area = left.some((x) => S.items.get(x).type === 'frame' && !S.items.get(x).folded), pictures = area ? [] : shots(left), from = board.spot(home.seed), shown = list.find((x) => x.home.id === home.id);
    H.eat(id, home.id, left);
    const ms = area ? board.absorb(left, shown ? mouthOf(shown) : [home.x, home.y - 34]) : 0; // before anything is drawn without them
    sync(); if (!area) board.changed();
    const r = list.find((x) => x.home.id === home.id);
    if (!r) return;
    if (from) r.pos = from; // it was walking along here: the same one comes
    else if (moves) r.pos = { x: r.home.x + 260, y: r.home.y + 120 };
    toast(tn('{x} merkt sich {n} Element', '{x} merkt sich {n} Elemente', left.length, { x: r.k.name }), { action: { label: t('Rückgängig'), run: () => takeBack(left) } });
    if (area) {
      if (!shown) r.pos = { x: r.home.x, y: r.home.y };
      speak2(r, ms); const mine = round; await new Promise((done) => { setTimeout(done, ms + 500); });
      if (dead || mine !== round || !H.cardsIn(id, home.id).length) return;
    } else if (pictures.length && !reduced.matches) {
      const mine = round; await gulp(r, pictures);
      if (dead || mine !== round || !H.cardsIn(id, home.id).length) return;
    }
    suggest(home.id, left);
  }
  function middle(ids) {
    const b = ids.map((x) => board.world(S.items.get(x))), x = Math.min(...b.map((r) => r.x)), y = Math.min(...b.map((r) => r.y)), w = Math.max(...b.map((r) => r.x + r.w)) - x, hh = Math.max(...b.map((r) => r.y + r.h)) - y;
    return { x: x + w / 2, y: y + hh / 2, w, h: hh };
  }
  /** It runs to the cards, opens its mouth and they are gone. */
  async function gulp(r, shots) {
    const v = board.view(), me = toScreen(v.cam, r.pos.x, r.pos.y), { at, side } = standBeside(union(shots), v, barsOf(root)), wait = clamp(Math.hypot(at[0] - me[0], at[1] - me[1]) * 1.6, 160, 800);
    const now = performance.now();
    r.visit = { from: me, at, start: now, ms: wait, side };
    const taking = keep(root, shots, [at[0], at[1] - 32], { how: keepOf(r.k), wait, colour: r.k.akzent, body: (frames, opts) => r.art.canvas.animate(frames, opts) });
    act = taking;
    // Animals chew in time with their bites, others open wide or not at all.
    r.open = taking.mouth ? { from: now + wait + (taking.mouth === 'chew' ? 220 : -wait * .2), to: now + taking.ms, chew: taking.mouth === 'chew' ? 220 : 0 } : null;
    const mine = act, visit = r.visit;
    await act.done;
    if (act === mine) act = null;
    if (r.visit !== visit) return; // it is already busy with the next cards
    const [x, y] = toWorld(board.view().cam, ...at);
    r.visit = r.open = null; r.pos = { x, y }; r.jump = performance.now(); r.joy = r.jump + 4000; r.goal = { x: r.home.x, y: r.home.y };
  }
  function takeBack(ids) { act?.stop(); hush(); H.giveBack(ids.filter((x) => S.items.get(x)?.eaten)); board.changed(); stale = true; }
  function giveBack(ids) {
    if (!ids.length) return;
    takeBack(ids);
    undoToast(tn('{n} Karte ist wieder da', '{n} Karten sind wieder da', ids.length), null, 4000);
  }

  /** Which Mini should live here? The active one comes first. */
  function choose() {
    const here = new Set(H.living(id).map((o) => o.seed)), active = board.active(), all = roster().filter((k) => !here.has(k.seed)).sort((a, b) => (b.seed === active?.seed) - (a.seed === active?.seed));
    if (!all.length) { toast(t(here.size ? 'Alle deine Minis wohnen schon hier. Zieh eins näher heran.' : 'Dafür brauchst du ein Mini. Im Sammelbuch kannst du eins bekommen.')); return Promise.resolve(null); }
    return new Promise((resolve) => {
      let pick = null;
      const grid = h('div', { class: 'miniPick' }), find = h('input', { type: 'search', placeholder: t('Mini suchen …'), 'aria-label': t('Mini suchen …') });
      const tiles = all.map((k) => { const b = h('button', { type: 'button', onclick: () => { pick = k; m.close(); } }, h('span', { class: 'miniPickArt' }), h('b', { translate: 'no' }, k.name)); return { k, b }; });
      grid.append(...tiles.map((x) => x.b));
      const eye = new IntersectionObserver((seen) => { for (const e of seen) if (e.isIntersecting) { eye.unobserve(e.target); const { k } = tiles.find((x) => x.b === e.target), art = painter(k, SIZE, true); art.paint(0); e.target.firstChild.append(art.canvas); } }, { rootMargin: '150px' });
      for (const x of tiles) eye.observe(x.b);
      find.addEventListener('input', () => { const q = find.value.trim().toLowerCase(); for (const x of tiles) x.b.hidden = !!q && !x.k.name.toLowerCase().includes(q); });
      const m = modal(t('Wer soll hier wohnen?'), h('div', {}, h('p', { class: 'miniPickText' }, t('Das Mini merkt sich die Karten und bleibt in diesem Bereich. Auf dem Canvas sind sie dann nicht mehr zu sehen, du bekommst sie jederzeit zurück.')), all.length > 12 ? h('div', { class: 'field' }, find) : null, grid), [], { width: 'min(620px, calc(100vw - 24px))', onClose: () => { eye.disconnect(); resolve(pick); } });
      tiles[0].b.focus();
    });
  }

  // ---------- questions ----------
  /** Suggests a question for each new card, one after the other. Nothing is saved without a yes. */
  async function suggest(homeId, ids = null) {
    const r = list.find((x) => x.home.id === homeId);
    if (!r) return;
    const items = (ids ? ids.map((x) => S.items.get(x)) : H.cardsIn(id, homeId)).filter((it) => it && H.needsQuestion(it)).slice(0, MOST);
    hush(); speaker = r;
    const mine = round;
    let made = 0, asked = 0;
    for (const it of items) {
      asked++;
      const answer = await offer(r, it, asked, items.length, () => mine !== round || dead);
      if (mine !== round || dead) return;
      const now = S.items.get(it.id);
      if (answer && now) { H.agree(id, homeId, now, answer); made++; r.jump = performance.now(); r.joy = r.jump + 3000; }
    }
    if (made) { speaker = r; box.say({ name: r.k.name, lead: t('Abgemacht!'), text: tn('Ich frage dich das beim Lernen. {n} Karte liegt in meinem Stapel.', 'Ich frage dich das beim Lernen. {n} Karten liegen in meinem Stapel.', made) }); setTimeout(() => { if (mine === round && !dead) hush(); }, 7000); }
    else hush();
  }
  /** One suggestion. Resolves to { front, back }, or null when it is not needed. */
  function offer(r, it, n, of, over) {
    return new Promise((resolve) => {
      const count = of > 1 ? t('{n} von {m}', { n, m: of }) : '', text = H.textOf(it), about = `„${short(clean(text), 90)}“`;
      let settled = false, settled2 = false; // settled2: you write it yourself, the answer of the model is no longer needed
      const end = (v) => { if (!settled) { settled = true; resolve(v); } };
      const no = btn('Nicht nötig', () => end(null)), write = (f = { front: '', back: clean(text).slice(0, 400) }) => form2(f, (v) => end(v));
      const own = (why = '') => box.say({ name: r.k.name, lead: t('Was soll ich dich dazu fragen?'), text: about, note: [why, count].filter(Boolean).join(' · '), foot: [btn('Frage schreiben', () => write(), 'main'), no] });
      const show = (f, ai) => box.say({ name: r.k.name, lead: t('Soll ich dich das fragen?'), text: f.front, below: h('p', { class: 'petAnswer', translate: 'no' }, f.back), note: [ai ? t('von deiner lokalen KI') : '', count].filter(Boolean).join(' · '), foot: [btn('Ja', () => end(f), 'main'), btn('Anpassen', () => write(f)), no] });
      const ready = H.propose(it);
      if (ready) { show(ready); return; }
      const request = H.questionRequest(it);
      if (!request || S.settings.miniPetAI === false) { own(); return; }
      (async () => {
        box.say({ name: r.k.name, lead: t('Ich denke mir eine Frage aus …'), think: true, note: count, foot: [btn('Selbst schreiben', () => { own(); settled2 = true; }), no] });
        let f = null, why = '';
        try {
          const c = await getConfig(true);
          const now = H.questionRequest(it); // it may have become private in the meantime
          if (now && c.enabled && c.ready && c.local) { f = H.questionAnswer((await chat(now)).text); if (!f) why = t('Mir ist keine gute Frage eingefallen.'); }
        } catch { why = t('Meine KI antwortet gerade nicht.'); }
        if (settled || settled2 || over()) return;
        if (f) show(f, true); else own(why);
      })();
    });
  }
  function form2({ front, back }, save) {
    const q = h('textarea', { rows: 2 }), a = h('textarea', { rows: 3 }); q.value = front; a.value = back;
    const ok = () => { const v = { front: q.value.trim(), back: a.value.trim() }; if (!v.front || !v.back) { toast(t('Bitte Frage und Antwort ausfüllen'), { error: true }); (v.front ? a : q).focus(); return; } m.close(); save(v); };
    const m = modal(t('Was soll ich dich fragen?'), h('div', { class: 'card-form' }, h('label', { class: 'field' }, h('span', {}, t('Frage')), q), h('label', { class: 'field' }, h('span', {}, t('Antwort')), a)), [
      { label: t('Abbrechen'), class: 'ghost', run: (c) => c() }, { label: t('Speichern'), class: 'primary', run: ok }], { width: 'min(520px, calc(100vw - 24px))' });
    m.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ok(); } });
    setTimeout(() => q.focus());
  }
  /** A question or a gap from its own cards. */
  const said = [];
  function talk(r) {
    hush(); speaker = r;
    const items = H.cardsIn(id, r.home.id), more = btn('Noch eins', () => talk(r));
    let line = null;
    for (let i = 0; i < 30 && !line; i++) { const x = nextLine({ boardId: H.scopeOf(id, r.home.id), items, said, only: true }); if (!x) break; if (['frage', 'luecke', 'eigene', 'echo'].includes(x.kind)) line = x; }
    if (!line) { box.say({ name: r.k.name, text: t('Dazu fällt mir noch nichts ein.') }); return; }
    const o = { name: r.k.name, lead: t({ frage: 'Weißt du noch?', luecke: 'Welches Wort fehlt?', eigene: 'Das wolltest du mal wissen:', echo: 'Das habe ich mir gemerkt:' }[line.kind]), text: line.text.replace(GAP, '＿＿＿') };
    if (!line.answer) { box.say({ ...o, foot: [more] }); return; }
    box.say({ ...o, foot: [btn('Auflösen', () => { box.result(line.answer, ''); box.foot([more]); }, 'main')] });
  }

  // ---------- pictures ----------
  let grabbable = null;
  function tick(now) {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - then) / 1000); then = now;
    if (stale && board.calm() || now - checked > 4000) { checked = now; sync(); }
    const v = board.view(), away = board.away() || v.W < 320 || v.H < 260;
    grabbable = away ? null : swordNear();
    for (const r of list) show(r, now, dt, v, away);
    look.tick(v);
    if (speaker && away) hush();
    if (speaker && !say.hidden) {
      const [x, y] = speaker.screen || [0, 0], w = say.offsetWidth, hh = say.offsetHeight, up = y - FOOT - hh - 4 > 6;
      say.style.transform = `translate(${Math.round(clamp(x - w / 2, 8, Math.max(8, v.W - w - 8)))}px,${Math.round(up ? Math.min(y - FOOT - hh - 4, v.H - hh - 8) : clamp(y + 12, 8, Math.max(8, v.H - hh - 8)))}px)`;
      say.classList.toggle('below', !up); box.tick(now);
    }
  }
  function show(r, now, dt, v, away) {
    const lifted = drag?.r === r && drag.on, inHand = held() === r.k.seed, small = v.cam.z < .35;
    let [x, y] = toScreen(v.cam, r.pos.x, r.pos.y), moving = false;
    if (r.visit) {
      const q = Math.min(1, (now - r.visit.start) / r.visit.ms), e = q * (2 - q);
      x = r.visit.from[0] + (r.visit.at[0] - r.visit.from[0]) * e; y = r.visit.from[1] + (r.visit.at[1] - r.visit.from[1]) * e; moving = q < 1 && !r.visit.cut; r.gaze = [r.visit.side * 3, 0]; r.step += dt * 260;
    } else if (!lifted) {
      if (r.open?.own && now > r.open.to) r.open = null;
      if (!r.open && !inHand && look.who !== r && !r.goal && now > r.rest && speaker !== r) { r.goal = stroll(r); r.rest = now + 9000 + Math.random() * 15000; }
      if (r.goal && speaker !== r && !inHand && look.who !== r) {
        const dx = r.goal.x - r.pos.x, dy = r.goal.y - r.pos.y, d = Math.hypot(dx, dy), go = Math.min(d, (r.v = pace(r.v || 0, d > AREA * 1.5 ? 420 : 90, d, dt)) * dt);
        if (reduced.matches || d < 2) { r.pos = { x: r.goal.x, y: r.goal.y }; r.goal = null; }
        else { r.pos = { x: r.pos.x + dx / d * go, y: r.pos.y + dy / d * go }; r.step += go * Math.max(.6, v.cam.z); moving = true; r.gaze = [clamp(Math.round(dx / 25), -3, 3), clamp(Math.round(dy / 50), -2, 2)]; }
        [x, y] = toScreen(v.cam, r.pos.x, r.pos.y);
      } else { r.gaze = [0, 0]; r.v = 0; }
    }
    r.screen = [x, y];
    const out = away || x < -70 || x > v.W + 70 || y < -20 || y > v.H + SIZE;
    if (r.el.hidden !== out) r.el.hidden = out;
    if (out) return;
    const at = `translate(${Math.round(x - SIZE / 2)}px,${Math.round(y - FOOT - (moving ? hopOf(r.step, r.visit ? 200 : r.v) : 0))}px)${small ? ' scale(.5)' : ''}`;
    if (at !== r.placed) { r.el.style.transform = r.placed = at; r.el.style.transformOrigin = `50% ${FOOT}px`; }
    r.el.classList.toggle('busy', !board.calm() && !lifted); r.el.classList.toggle('taken', inHand); r.el.classList.toggle('grab', grabbable === r);
    if (!reduced.matches) r.sway(dt, x, y, lifted);
    const coming = r.due && now < r.due;
    if (r.due && !coming) { r.due = 0; r.jump = now; r.joy = now + 3000; r.art.canvas.animate(r.entry === 'steel' ? [{ translate: '0 -140px', scale: '.8 1.3' }, { translate: '0 0', scale: '1.15 .8', offset: .5 }, { translate: '0 0', scale: '1 1' }] : [{ scale: '.1 .1', translate: '0 30px' }, { scale: '1.15 .9', translate: '0 0', offset: .6 }, { scale: '1 1', translate: '0 0' }], { duration: r.entry === 'steel' ? 260 : 320, easing: 'ease-out' }); }
    r.el.classList.toggle('coming', !!coming);
    const gape = gapeAt(r.open, now);
    r.art.paint(now, { gaze: r.gaze, jump: r.jump, mood: now < r.joy ? 1 : feeling(r.k.record), talk: speaker === r && box.talking(), arms: lifted ? 'flail' : r.visit ? 'up' : '', gape, only: inHand ? 'ground' : '' });
  }
  /** Somewhere in its area, if possible not on top of a card. */
  function stroll(r) {
    const area = H.areaAt(id, [r.home.x, r.home.y], r.home.id), cards = S.itemsOf(id).filter((it) => board.shown(it.id) && it.type !== 'arrow' && it.type !== 'ink' && it.type !== 'frame').map(board.world);
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * AREA; let x = r.home.x + Math.cos(a) * d, y = r.home.y + Math.sin(a) * d * .6;
      if (area) { x = clamp(x, area.x + Math.min(50, area.w / 2), area.x + Math.max(area.w / 2, area.w - 50)); y = clamp(y, area.y + Math.min(80, area.h / 2), area.y + Math.max(area.h / 2, area.h - 14)); } // it never leaves its area
      if (!cards.some((c) => x + 35 > c.x && x - 35 < c.x + c.w && y > c.y && y - 60 < c.y + c.h)) return { x, y };
    }
    return { x: r.home.x, y: r.home.y };
  }

  const off = S.onChange((info) => {
    if (info.source === 'save') return;
    stale = true;
    if (info.source === 'undo' || info.source === 'redo') { act?.stop(); hush(); for (const r of list) if (r.open?.own) r.open = null; }
  });
  sync(); raf = requestAnimationFrame(tick);
  return {
    eat, giveBack, suggest, place, spread, collect,
    show: (seed) => { const r = list.find((x) => x.home.seed === seed); if (r) r.jump = performance.now(); return r ? r.pos : null; },
    nameOf: (homeId) => list.find((x) => x.home.id === homeId)?.k.name || '', options: (homeId) => { const r = list.find((x) => x.home.id === homeId); return r ? options(r) : []; },
    lives: (seed) => H.living(id).some((o) => o.seed === seed),
    /** Deleted cards: the nearest Mini makes them disappear in its own way. False when nobody is within `reach` points. */
    cut(shots, reach = Infinity) {
      const b = shots[0].rect, r = list.filter((x) => !x.el.hidden && !x.visit && !x.open && !x.due && x.screen && held() !== x.k.seed && drag?.r !== x && Math.hypot(x.screen[0] - b.x - b.w / 2, x.screen[1] - b.y - b.h / 2) <= reach).sort((p, q) => Math.hypot(p.screen[0] - b.x, p.screen[1] - b.y) - Math.hypot(q.screen[0] - b.x, q.screen[1] - b.y))[0];
      if (!r) return false;
      act?.stop(); hush();
      act = strike(root, shots, { at: r.screen, colour: r.k.akzent || '#f7d8a1', visit: (at, side, open) => { r.visit = at && { from: at, at, side, start: 0, ms: 1, cut: true }; r.open = at ? open : null; if (at) r.jump = performance.now(); } }, board.view(), awayOf(r.k));
      return true;
    },
    destroy() { dead = true; round++; act?.stop(); look.destroy(); for (const r of list) r.coming?.stop(); root.removeEventListener('pointermove', track, true); removeEventListener('keydown', grab, true); cancelAnimationFrame(raf); off(); removeEventListener('pointermove', dragMove, true); removeEventListener('pointerup', dragEnd, true); removeEventListener('pointercancel', dragEnd, true); for (const r of list) r.el.remove(); say.remove(); },
  };
}
