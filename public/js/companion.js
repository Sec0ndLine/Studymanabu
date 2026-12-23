// The active Mini as a pet on the board: it walks along with the view, sits next to what you work on
// and asks or repeats something from the notes in sight. It can be sent to a place of its own, and a
// board can have its own spirit. Display only: it never changes the board, writes no review and earns nothing.

import { t as _t, T as _T } from './i18n.js';
import * as S from './store.js';
import { h, menu, confirmBox, toast } from './ui.js';
import { homeDoor } from './miniHome.js';
import { boardQuest, markAsked, questMark, questsOn, questWords } from './miniQuest.js';
import { emote, OWN, ownLife } from './miniIdle.js';
import { chase, throwBall, toyOn } from './miniBall.js';
import { t } from './i18n.js';
import { toScreen, toWorld } from './camera.js';
import { activeMini } from './miniTime.js';
import { chat, getConfig } from './ai.js';
import { nextLine, petRequest, petAnswer, sentences, GAP } from './petSpeech.js';
import { judge, isShort, keepLetters, showLetters, choices } from './petQuiz.js';
import { dialogue } from './petBox.js';
import * as F from './fachgeist.js';
import { painter, feeling } from '../werkstatt/crowd.js';
import { form } from '../werkstatt/progress.js';
import { classOf } from '../werkstatt/genes.js';
import { isSword, take, held } from '../werkstatt/sword.js';
import { carry, puff, strike } from './miniActs.js';
import { gapeAt, hopOf, isSoft, pace } from './miniMoves.js';
import { awayOf } from './miniKinds.js';

const SIZE = 96, FOOT = 78;               // picture on screen and where its feet are
const SOUND = { waffe: 'Kling!', tier: 'Fiep!', fabel: 'Huiii!', ritter: 'Hört, hört!', monster: 'Grrr …', ding: 'Raschel!', wunder: 'Plopp!' };
const LEAD = { frage: 'Weißt du noch?', luecke: 'Welches Wort fehlt?', puzzle: 'Huch, alles durcheinander! Klick die Wörter der Reihe nach an:', falsch: 'Ein Wort habe ich heimlich vertauscht. Klick es an:', eigene: 'Das wolltest du mal wissen:', merksatz: 'Merk dir das so:', hinweis: 'Mir fällt auf:' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function companion(root, board) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const on = () => S.settings.miniPet !== false, talks = () => S.settings.miniPetTalk !== false, thinks = () => S.settings.miniPetAI !== false;
  const el = h('button', { type: 'button', class: 'miniPet', tabindex: '-1', hidden: true });
  const box = dialogue({ still: () => reduced.matches, quiet: () => { hush(); root.focus(); }, seat: () => sendToSeat() }), say = box.el;
  root.append(el, say);
  let pet = null, art = null, look = '', raf = 0, dead = false, then = performance.now();
  let pos = null, goal = null, step = 0, speed = 0, jump = -1e9, gaze = [0, 0], moving = false, lastFocus = null, wrote = false;
  let restUntil = 0, talkAt = performance.now() + 12000, hideAt = 0, typedAt = 0, checked = 0, placed = '';
  let fresh = [], retry = [], said = [], loading = false, thinking = false, blockedUntil = 0, seen = '';
  const mark = questMark(el, () => quest()), life = ownLife(el, () => reduced.matches), kicks = {};
  let questAt = 0, task = null, playing = false;
  el.addEventListener('pointermove', (e) => { if (!drag) life.stroke(e); }); el.addEventListener('pointerleave', () => life.leave());
  const offQuest = S.onChange((info) => { if (info.source !== 'save') questAt = Math.min(questAt, performance.now() + 1200); });
  let growing = false, mouse = null, mouseAt = -1e9, activeAt = performance.now(), drag = null, dragged = false, sway = null, visit = null, act = null, prop = '', propUntil = 0, joyUntil = 0;

  const keep = (e) => { if (!e.target.closest('input')) e.preventDefault(); };  // a click on the pet must not end writing in a note
  el.addEventListener('mousedown', keep); say.addEventListener('mousedown', keep);
  const typed = () => { typedAt = activeAt = performance.now(); };
  root.addEventListener('keydown', typed, true);
  const follow = (e) => { const b = root.getBoundingClientRect(); mouse = [e.clientX - b.left, e.clientY - b.top]; mouseAt = activeAt = performance.now(); };
  root.addEventListener('pointermove', follow, true);

  // ---------- a place of its own, remembered for each board ----------
  const seatOf = () => (S.settings.miniPetSeats || {})[board.boardId] || null, sits = () => !!seatOf()?.sit;
  const setSeat = (patch) => S.setSetting('miniPetSeats', { ...S.settings.miniPetSeats, [board.boardId]: { ...seatOf(), ...patch } });
  function sendToSeat() {
    const v = board.view();
    if (!seatOf()) { const [x, y] = toWorld(v.cam, ...freeSpot(v)); setSeat({ x, y }); }
    setSeat({ sit: true }); goal = null; hush();
  }
  /** A corner of the view without notes and controls. */
  function freeSpot(v) {
    const taken = board.items().map((it) => board.rect(it.id)).filter(Boolean);
    const spots = [[.08, .86], [.92, .86], [.08, .5], [.92, .5], [.5, .9], [.3, .9], [.7, .9]].map(([x, y]) => inside([v.W * x, v.H * y], v));
    return spots.find((p) => free(p) && !taken.some((q) => p[0] + 50 > q.x && p[0] - 50 < q.x + q.w && p[1] > q.y && p[1] - SIZE < q.y + q.h)) || spots[0];
  }
  const door = homeDoor(root);
  el.addEventListener('pointerdown', (e) => { if (e.button === 0 && pos) drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
  const dragMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; drag.on = true; hush(); el.classList.add('carried'); }
    const b = root.getBoundingClientRect(), [x, y] = toWorld(board.view().cam, e.clientX - b.left, e.clientY - b.top + 58); // it hangs from its head
    pos = { x, y }; goal = null; door.at(e.clientX, e.clientY);
  };
  const dragEnd = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const home = door.close();
    if (drag.on) { dragged = true; setTimeout(() => { dragged = false; }); if (e.type === 'pointerup' && home) goHome(); else if (e.type === 'pointerup') setSeat({ ...pos, sit: true }); jump = performance.now(); el.classList.remove('carried'); }
    drag = null;
  };
  addEventListener('pointermove', dragMove, true); addEventListener('pointerup', dragEnd, true); addEventListener('pointercancel', dragEnd, true);

  // ---------- a sword spirit can be picked up with E ----------
  const near = () => { if (!mouse || !pos || performance.now() - mouseAt > 60000) return false; const [x, y] = toScreen(board.view().cam, pos.x, pos.y); return Math.hypot(mouse[0] - x, mouse[1] - y + 40) < 110; };
  const canGrab = () => pet && !el.hidden && isSword(pet) && held() === null && board.calm() && !board.typing() && near();
  const grab = (e) => {
    if (e.key.toLowerCase() !== 'e' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('dialog[open],.modal-back') || !canGrab()) return;
    e.preventDefault(); e.stopImmediatePropagation(); hush(); take(pet, art.canvas);
  };
  addEventListener('keydown', grab, true); // before the board, where E is the eraser

  function dress() {
    let k = null, grown = 0;
    if (on()) {
      const own = F.spiritOf(board.boardId);
      if (own) { const { p } = F.firmness(board.boardId); k = F.figureOf(own, Math.round(p * 20) / 20); grown = F.stageAt(p); } else k = activeMini();
      if (k && board.lives?.(k.seed)) k = null; // it lives here, so it does not walk along as well
    }
    const key = k ? [k.seed, form(k), k.farbe, k.akzent, k.subject ? JSON.stringify(k.genes) : ''].join() : '';
    if (grown && grown !== F.entryOf(board.boardId).stage) {
      const up = grown > F.entryOf(board.boardId).stage;
      F.keep(board.boardId, { stage: grown });
      if (up) { jump = performance.now(); box.say({ name: k.name, lead: t('Schau mal, ich bin gewachsen!'), text: t('Dein Stoff sitzt immer fester.'), foot: [] }); hideAt = performance.now() + 9000; }
    }
    if (key === look) { pet = k; return; }
    look = key; pet = k; art = k ? painter(k, SIZE, reduced.matches) : null; sway = k ? carry(art.canvas, isSoft(k)) : null;
    el.replaceChildren(...(art ? [art.canvas, mark.el] : [])); if (k) life.dress(k, art);
    if (k) { el.title = k.name + (k.subject ? ' · ' + t('Geist dieses Canvas') : ''); el.setAttribute('aria-label', t('{x}: etwas fragen lassen', { x: k.name })); }
    if (!k) hush();
  }

  // ---------- where to go (screen points; feet) ----------
  const findBars = () => [...root.querySelectorAll('.minimap, .zoombar, .navpanel')].filter((b) => !b.hidden).map((b) => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }));
  let seenBars = [], barsAt = -1e9; // asked in every picture and for every note: looking them up each time forces a layout
  const bars = () => { const now = performance.now(); if (now - barsAt > 200) { barsAt = now; seenBars = findBars(); } return seenBars; };
  const inside = ([x, y], { W, H }) => [clamp(x, 52, Math.max(52, W - 52)), clamp(y, 96, Math.max(96, H - 92))];
  const free = ([x, y]) => !bars().some((b) => x + 40 > b.x && x - 40 < b.x + b.w && y > b.y && y - SIZE < b.y + b.h);
  function target(v) {
    if (!goal) return null;
    if (!goal.item) return toScreen(v.cam, goal.x, goal.y);
    const r = board.rect(goal.item);
    if (!r) { goal = null; return null; }
    // next to the note you work on, on top of any other
    const p = goal.beside ? [r.x + r.w + 58 < v.W ? r.x + r.w + 46 : r.x - 46, r.y + r.h] : [r.x + r.w * goal.at, r.y + 3];
    return inside(p, v);
  }
  function wander(v) {
    const spots = board.items().map((it) => ({ item: it.id, at: .2 + Math.random() * .6 })).filter((g) => { const r = board.rect(g.item); return r && r.w > 60 && r.y > 100 && r.y < v.H - 90 && free([r.x + r.w * g.at, r.y]); });
    if (spots.length && Math.random() < .75) { goal = spots[Math.floor(Math.random() * spots.length)]; return; }
    for (let i = 0; i < 8; i++) {
      const p = inside([Math.random() * v.W, v.H * (.35 + Math.random() * .6)], v);
      if (free(p)) { const [x, y] = toWorld(v.cam, ...p); goal = { x, y }; return; }
    }
  }
  function put(x, y, bounce = 0) {
    const at = `translate(${Math.round(x - SIZE / 2)}px,${Math.round(y - FOOT - bounce)}px)`;
    if (at !== placed) { el.style.transform = placed = at; }
  }
  function walk(now, dt, v) {
    if (!pos) { const [x, y] = toWorld(v.cam, ...inside([v.W * .3, v.H * .8], v)); pos = { x, y }; }
    const id = board.focus();
    const writes = board.typing(), seat = sits() ? seatOf() : null;
    if (visit) { moving = false; gaze = [visit.side * 3, 0]; put(...visit.at); return; } // beside the cards it cuts
    let [x, y] = toScreen(v.cam, pos.x, pos.y);
    // Left behind by the view: come running in from the edge.
    const gone = x < -50 || x > v.W + 50 || y < -10 || y > v.H + SIZE;
    const toy = reduced.matches || drag?.on || writes || !say.hidden || held() === pet?.seed ? null : chase(toyOn(root), pos, v.cam.z, now, kicks);
    if (toy) { playing = true; goal = toy.goal; restUntil = now + 5000; if (toy.kick) { toyOn(root).kick(); jump = now; joyUntil = now + 1200; if (toyOn(root).kicks % 3 === 1) emote(el, 'star'); } }
    else if (playing) { playing = false; goal = null; }
    if (seat && !drag?.on && !toy) { // on its place it stays there, wherever the view goes
      goal = { x: seat.x, y: seat.y };
      const [sx, sy] = toScreen(v.cam, seat.x, seat.y);
      if (gone || sx < -60 || sx > v.W + 60 || sy < -20 || sy > v.H + SIZE) { x = sx; y = sy; }
    } else if (gone && !drag && !toy) {
      x = clamp(x, -46, v.W + 46); y = clamp(y, 40, v.H + 60);
      if (!goal?.beside) wander(v);
    }
    if (writes && !wrote && !thinking) hush(); // room for your own words
    wrote = writes;
    if (seat) lastFocus = id;
    else if (id !== lastFocus) { lastFocus = id; if (id && board.rect(id)) { goal = { item: id, beside: true }; restUntil = 0; } else if (goal?.beside) restUntil = now + 6000; }
    const talking = !say.hidden;
    if (!seat && !drag && !talking && !goal?.beside && !toy) {
      if (S.settings.miniPetFollow && mouse && !writes && now - mouseAt > 900 && now - mouseAt < 20000) { if (Math.hypot(mouse[0] - x, mouse[1] - y) > 130) { const [gx, gy] = toWorld(v.cam, ...inside([mouse[0] + (x < mouse[0] ? -62 : 62), mouse[1] + 30], v)); goal = { x: gx, y: gy }; } }
      else if (!moving && (now > restUntil || !free([x, y]))) { wander(v); restUntil = now + 14000 + Math.random() * 16000; } // never behind the small map
    }
    const to = drag?.on ? null : target(v);
    moving = false;
    if (to) {
      const dx = to[0] - x, dy = to[1] - y, d = Math.hypot(dx, dy);
      if (reduced.matches || d < 2) { [x, y] = to; }
      else {
        const go = Math.min(d, (speed = pace(speed, toy ? 340 : d > 320 ? 300 : 110, d, dt)) * dt);
        x += dx / d * go; y += dy / d * go; step += go; moving = d > 4;
        gaze = [clamp(Math.round(dx / 30), -3, 3), clamp(Math.round(dy / 60), -2, 2)];
      }
    }
    if (!moving) { look2(now, x, y); speed = 0; }
    const [wx, wy] = toWorld(v.cam, x, y); pos = { x: wx, y: wy };
    const bounce = moving ? hopOf(step, speed) : 0;
    put(x, y, bounce);
    if (sway && !reduced.matches) sway(dt, x, y, !!drag?.on);
    if (talking) {
      const w = say.offsetWidth, hh = say.offsetHeight, up = y - FOOT - hh - 4 > 6 && !goal?.beside; // the format bar floats above a selected note
      say.style.transform = `translate(${Math.round(clamp(x - w / 2, 8, Math.max(8, v.W - w - 8)))}px,${Math.round(up ? y - FOOT - hh - 4 : Math.min(y + 12, v.H - hh - 8))}px)`;
      say.classList.toggle('below', !up);
    }
  }

  /** It looks after the mouse. Busy with something, it only looks up for a moment. */
  function look2(now, x, y) {
    const still = now - mouseAt;
    if (mouse && still < (busy(now) && say.hidden ? 1200 : 25000)) gaze = [clamp(Math.round((mouse[0] - x) / 70), -3, 3), clamp(Math.round((mouse[1] - y + 44) / 80), -2, 2)];
    else gaze = busy(now) === 'read' || busy(now) === 'write' ? [0, 1] : [0, 0];
  }
  /** What it does right now. It writes when you write, has an idea when you were right, and reads, searches or drinks tea in between. */
  function busy(now) {
    if (moving || drag?.on || pet?.gestalt === 'mini112') return '';
    if (now < joyUntil) return 'idea';
    if (thinking) return 'lens';
    if (board.typing() && now - typedAt < 5000) return 'write';
    if (!say.hidden) return '';
    if (now > propUntil) { prop = ['read', 'read', 'read', 'tea', 'lens', '', ''][Math.floor(Math.random() * 7)]; propUntil = now + 16000 + Math.random() * 14000; }
    return prop;
  }

  // ---------- quests ----------
  function seeQuest(now) {
    if (now < questAt) return;
    questAt = now + 20000;
    task = questsOn() && pet ? boardQuest(board.boardId) : null;
    mark.set(task);
  }
  function quest() {
    questAt = 0; seeQuest(performance.now());
    if (!task) return;
    const q = task, w = questWords(q), now = performance.now();
    jump = now;
    bubble({ lead: w.lead, text: w.text, foot: [btn(w.yes, () => {
      hush();
      if (q.kind === 'due') { board.app.review(board.boardId); return; }
      markAsked(board.boardId); questAt = 0; talk(true);
    }, 'main'), btn('Später', hush)] }, now + 45000);
  }

  // ---------- talking ----------
  function hush() { box.clear(); hideAt = 0; thinking = false; }
  const btn = (label, run, cls = '') => h('button', { type: 'button', class: cls, onclick: run }, t(label));
  const more = () => btn(_t('Noch eins'), () => talk(true));
  const again = (line) => { if (!retry.some((x) => x.text === line.text)) retry.push({ ...line, after: performance.now() + 150000 }); };
  const known = (line) => { retry = retry.filter((x) => x.text !== line.text); jump = performance.now(); joyUntil = performance.now() + 5000; };
  const PRAISE = [_t('Richtig!'), _t('Genau!'), _t('Sitzt!'), _t('Stark!')];
  function speak(line, asked) {
    const now = performance.now();
    if (!line) { if (asked) bubble({ text: t('Schreib etwas auf das Canvas, dann kann ich dich dazu fragen.') }, now + 8000); return; }
    const lead = line.kind === 'echo' ? _t(SOUND[pet?.genes ? classOf(pet.genes) : '']) || _t('Huhu!') : _t(LEAD[line.kind]);
    const o = { lead: t(lead), note: line.ai ? t('von deiner lokalen KI') : '', own: true };
    if (line.kind === 'puzzle') order(line, o);
    else if (line.kind === 'falsch') spot(line, o);
    else if (line.answer) ask(line, o, asked);
    else bubble({ ...o, text: line.kind === 'echo' || line.kind === 'eigene' ? `„${line.text}“` : line.text, foot: [more()] }, now);
    hideAt = now + (asked || line.words ? 60000 : line.answer ? 30000 : 18000);
    talkAt = hideAt + 80000 + Math.random() * 50000;
    if (line.item && !sits() && !board.typing() && board.rect(line.item)) goal = { item: line.item, at: .5 };
    jump = now;
  }
  /** The end of a game: `good` true, false or null when only you can tell. */
  function finish(line, good, words = '') {
    hideAt = performance.now() + 45000;
    if (good === null) {
      box.result(words, '');
      box.foot([btn(_t('Wusste ich'), () => { known(line); box.foot([more()]); }, 'main'), btn(_t('Noch nicht'), () => { again(line); box.foot([more()]); })]);
      return;
    }
    if (good) known(line); else again(line);
    box.result(good ? t(PRAISE[Math.floor(Math.random() * PRAISE.length)]) + (words ? ' ' + words : '') : words, good ? 'good' : 'bad');
    box.foot([more()]);
  }
  /** A question or a gap: type it, take hints, choose between words, or reveal it. */
  function ask(line, o, asked) {
    const gap = line.kind === 'luecke', quick = gap || isShort(line.answer);
    const input = h('input', { type: 'text', class: gap ? 'petGap' : 'petType', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': t('Deine Antwort'), placeholder: gap ? '' : t('Tipp deine Antwort …') });
    if (quick) input.style.setProperty('--n', Math.max(5, line.answer.length));
    let open = new Set([...line.answer].map((c, i) => (/[\p{L}\p{N}]/u.test(c) ? -1 : i)).filter((i) => i >= 0)), helped = false, over = false;
    const letters = () => { box.hint(showLetters(line.answer, open)); hideAt = performance.now() + 60000; };
    const end = (good, words) => { over = true; box.hint(''); if (gap) input.replaceWith(h('mark', { class: good ? 'good' : '' }, line.answer)); else input.remove(); finish(line, good, words); };
    const reveal = () => end(gap ? false : null, gap ? t('Ich frage dich gleich noch einmal.') : line.answer);
    const check = () => {
      if (over || !input.value.trim()) return;
      const v = judge(line.answer, input.value);
      if (v === 'ja' || v === 'fast') { end(quick && helped ? null : true, gap && v === 'ja' ? '' : line.answer); return; }
      if (!quick) { end(null, line.answer); return; } // a long answer is yours to judge
      open = keepLetters(line.answer, input.value, open); helped = true;
      box.shake(); input.select();
      if ([...line.answer].every((_, i) => open.has(i))) reveal(); else letters();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); check(); } });
    input.addEventListener('input', () => { hideAt = performance.now() + 60000; });
    const pick = quick && !line.answer.includes(' ') ? choices(line.answer, sentences(S.itemsOf(board.boardId).filter((it) => board.sees(it))).map((x) => x.text)) : null;
    const [before, after = ''] = gap ? line.text.split(GAP) : [line.text];
    bubble({ ...o, parts: gap ? [before, input, after] : [line.text], below: gap ? null : input, foot: [
      btn(_t('Prüfen'), check, 'main'),
      quick ? btn(_t('Buchstabe'), () => { const i = [...line.answer].findIndex((_, j) => !open.has(j)); helped = true; if (i >= 0) open.add(i); if (open.size >= line.answer.length) reveal(); else letters(); input.focus(); }) : null,
      pick ? btn(_t('Auswahl'), (e) => { helped = true; e.currentTarget.remove(); box.tiles(pick.map((w) => h('button', { type: 'button', translate: 'no', onclick: (ev) => { if (over) return; if (w === line.answer) end(true, ''); else { ev.currentTarget.disabled = true; again(line); box.shake(); } } }, w))); }) : null,
      btn(_t('Auflösen'), reveal)] }, 0);
    if (asked) box.ready(() => { if (!over && !board.typing()) input.focus({ preventScroll: true }); });
  }
  /** Put the words back in order by clicking them. */
  function order(line, o) {
    const right = line.answer.split(' '), slots = h('p', { class: 'petOrder', translate: 'no' }); let n = 0, slips = 0;
    bubble({ ...o, text: '', below: slots, foot: [btn(_t('Auflösen'), () => { slots.textContent = line.answer; box.tiles([]); finish(line, false, t('Ich frage dich gleich noch einmal.')); })] }, 0);
    box.tiles(line.words.map((w) => h('button', { type: 'button', translate: 'no', onclick: (e) => {
      hideAt = performance.now() + 60000;
      if (w !== right[n]) { slips++; box.shake(); return; }
      slots.append(h('span', {}, w), ' '); e.currentTarget.disabled = true; n++;
      if (n === right.length) { box.tiles([]); if (slips > 2) finish(line, false, t('Geschafft! Den Satz bringe ich noch einmal mit.')); else finish(line, true); }
    } }, w)));
  }
  /** Find the word that does not belong there. The right sentence is always shown at the end. */
  function spot(line, o) {
    const list = line.words.map((w, i) => h('button', { type: 'button', class: 'petWord', onclick: () => end(i === line.wrong) }, w));
    const end = (good) => {
      list.forEach((b) => { b.disabled = true; });
      list[line.wrong].replaceWith(h('s', {}, line.words[line.wrong]), ' ', h('mark', { class: 'good' }, line.word));
      finish(line, good, good ? '' : t('Richtig ist: {w}', { w: line.word }));
    };
    bubble({ ...o, parts: list.flatMap((b) => [b, ' ']), foot: [btn(_t('Auflösen'), () => end(false))] }, 0);
  }
  function bubble(o, until) { box.say({ name: pet?.name || '', ...o }); hideAt = until; talkAt = until + 80000 + Math.random() * 50000; }
  function talk(asked) {
    const items = board.items(), now = performance.now(), due = retry.findIndex((x) => x.after < now);
    const mark = items.map((i) => i.id + (S.nodes.get(i.node)?.text || i.text || '')).join('|');
    if (mark !== seen) { seen = mark; fresh = []; }
    const line = due >= 0 ? retry.splice(due, 1)[0] : nextLine({ boardId: board.boardId, items, others: S.itemsOf(board.boardId).filter((it) => ['note', 'sticky', 'text'].includes(it.type) && !items.some((x) => x.id === it.id)), said, fresh, only: !!pet?.subject });
    fresh = fresh.filter((x) => x !== line);
    speak(line, asked);
    if (!fresh.length) think();
  }
  /** Asks the model on this computer for four new sentences. The server refuses any other address. */
  async function think(asked = false) {
    if (asked && fresh.length) { const line = fresh.shift(); said.push(line.text); speak(line, true); return; }
    if (!thinks() || !asked && performance.now() < blockedUntil) return;
    const wait = () => { thinking = true; bubble({ think: true }, performance.now() + 95000); };
    if (loading) { if (asked) wait(); return; } // the answer on its way is spoken as soon as it is here
    loading = true;
    let problem = null;
    try {
      const c = await getConfig(asked);
      if (!c.enabled || !c.ready || !c.local) { problem = needsAI(); return; }
      const request = petRequest(board.boardId, board.items().map((i) => i.id), { name: pet.name, wild: pet.temperament === 'wild' });
      if (!request) { problem = { text: t('Schreib etwas auf das Canvas, dann kann ich dich dazu fragen.') }; return; }
      if (asked) wait();
      const from = seen, lines = petAnswer((await chat(request)).text);
      if (from === seen || thinking) fresh = lines;
      blockedUntil = performance.now() + 60000;
    } catch (e) {
      blockedUntil = performance.now() + 600000;
      problem = { text: t('Meine KI antwortet gerade nicht.'), note: e.message };
    } finally {
      loading = false;
      const spoken = !growing && (asked || thinking); if (!growing) thinking = false;
      if (spoken && !dead && pet) {
        if (problem) bubble(problem, performance.now() + 12000);
        else if (fresh.length) think(true);
        else talk(true);
      }
    }
  }

  const needsAI = () => ({ text: t('Dafür brauche ich eine KI auf diesem Rechner. Trag sie in den Einstellungen unter KI ein.'), foot: [btn(_t('Einstellungen'), () => { hush(); board.app.settings('ai'); }, 'main')] });

  /** Lets the model on this computer design the spirit of this board. */
  async function grow() {
    if (growing) return;
    if (F.entryOf(board.boardId) && !(await confirmBox(t('Neu wachsen lassen'), t('Der jetzige Geist dieses Canvas verschwindet dann.'), t('Neu wachsen lassen')))) return;
    growing = true;
    try {
      const c = await getConfig(true);
      if (!c.enabled || !c.ready || !c.local) { bubble(needsAI(), performance.now() + 12000); return; }
      const request = F.designRequest(board.boardId);
      if (!request) { bubble({ text: t('Hier steht noch zu wenig. Aus ein paar Notizen mehr kann ein Geist wachsen.') }, performance.now() + 9000); return; }
      thinking = true; bubble({ think: true, lead: t('Ich lese deine Notizen …') }, performance.now() + 95000);
      const e = F.settle(board.boardId, (await chat(request)).text);
      thinking = false;
      if (dead) return;
      if (!e) { bubble({ text: t('Das hat nicht geklappt. Versuch es gleich noch einmal.') }, performance.now() + 9000); return; }
      look = '?'; dress(); jump = performance.now(); joyUntil = jump + 5000;
      const { total } = F.firmness(board.boardId);
      bubble({ name: e.name, lead: t('Hallo, ich bin {x}!', { x: e.name }), text: t(total ? _t('Ich bin aus deinen Notizen gewachsen. Je fester deine Karten hier sitzen, desto größer und bunter werde ich.') : _t('Ich bin aus deinen Notizen gewachsen. Mach Karteikarten daraus, dann wachse ich weiter.')), foot: [more()] }, performance.now() + 25000);
    } catch (e) { thinking = false; if (!dead) bubble({ text: t('Meine KI antwortet gerade nicht.'), note: e.message }, performance.now() + 12000); }
    finally { growing = false; }
  }

  el.addEventListener('click', () => { if (thinking || dragged) return; if (held() === pet?.seed) return; talk(true); });
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault(); e.stopPropagation();
    const own = F.entryOf(board.boardId);
    menu(e.clientX, e.clientY, [
      { label: t('Frag mich etwas'), run: () => talk(true) },
      { label: t('Lokale KI fragen'), run: () => { S.setSetting('miniPetAI', true); think(true); } },
      isSword(pet) ? { label: t('Aufheben (E)'), run: () => { hush(); take(pet, art.canvas); } } : null,
      ...(reduced.matches ? [] : [{ label: t('Ball spielen'), run: () => { hush(); throwBall(root, board.view, toScreen(board.view().cam, pos.x, pos.y)); } },
        { label: t('Kunststück zeigen'), run: () => { hush(); life.play(OWN[Math.floor(Math.random() * OWN.length)]); } }]),
      '-',
      { label: t('Nach Hause schicken'), run: goHome },
      sits() ? { label: t('Wieder mitlaufen'), run: () => { setSeat({ sit: false }); goal = null; restUntil = 0; } } : { label: t('Auf seinen Platz schicken'), run: sendToSeat },
      { label: t('Der Maus nachlaufen'), on: !!S.settings.miniPetFollow, run: () => { S.setSetting('miniPetFollow', !S.settings.miniPetFollow); if (S.settings.miniPetFollow && sits()) setSeat({ sit: false }); } },
      '-',
      own ? { label: t('Geist dieses Canvas'), on: !own.off, run: () => { F.keep(board.boardId, { off: !own.off }); look = '?'; hush(); checked = 0; } } : null,
      { label: t(own ? _t('Neu wachsen lassen') : _t('Aus diesem Canvas einen Geist wachsen lassen')), run: grow },
      '-',
      { label: t('Von selbst reden'), on: talks(), run: () => { S.setSetting('miniPetTalk', !talks()); hush(); } },
      { label: t('Lokale KI nutzen'), on: thinks(), run: () => { S.setSetting('miniPetAI', !thinks()); fresh = []; } },
      { label: t('Anderes Mini wählen'), run: () => { location.hash = '#/inseln'; } },
    ].filter(Boolean));
  });
  function toggle() { S.setSetting('miniPet', !on()); look = '?'; checked = 0; }
  function goHome() {
    const name = pet?.name || 'Mini';
    if (!reduced.matches && pos && pet) puff(root, toScreen(board.view().cam, pos.x, pos.y), pet.akzent || '#f7d8a1');
    if (on()) toggle();
    toast(t('{x} ist zu Hause', { x: name }), { ms: 6000, action: { label: t('Zurückholen'), run: () => { if (!on()) toggle(); } } });
  }
  /** Cuts cards that were just deleted. False when it is not here. shots: miniActs.snapshot() */
  function cut(shots) {
    if (!pet || !pos || el.hidden || drag?.on || held() === pet.seed) return false;
    act?.stop(); hush();
    const v = board.view();
    act = strike(root, shots, { at: toScreen(v.cam, pos.x, pos.y), colour: pet.akzent || '#f7d8a1', visit: (at, side, open) => { visit = at && { at, side, open }; if (at) jump = performance.now(); } }, v, awayOf(pet));
    return true;
  }

  function tick(now) {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(.05, (now - then) / 1000); then = now;
    if (now - checked > 1500) { checked = now; dress(); }
    const v = board.view(), away = !pet || board.away() || v.W < 320 || v.H < 260;
    if (el.hidden !== away) { el.hidden = away; if (away) hush(); }
    if (away) return;
    walk(now, dt, v);
    const ready = board.calm(), away2 = held() === pet.seed, seated = sits() && !moving && !drag?.on;
    el.classList.toggle('busy', !ready); el.classList.toggle('taken', away2); el.classList.toggle('grab', say.hidden && canGrab());
    const asleep = now - activeAt > 240000 && say.hidden;
    box.tick(now); seeQuest(now); el.classList.toggle('speaking', !say.hidden);
    const quietly = !moving && !drag?.on && !visit && !away2 && !asleep && say.hidden && !board.typing();
    if (quietly) life.idle(now); else { if (life.busy(now) && (moving || drag?.on || visit)) life.stop(); life.later(2500); }
    const face = away2 ? null : life.face(now);
    art.paint(now, { gape: gapeAt(visit?.open, now), gaze, jump, mood: thinking ? 4 : asleep ? 2 : now < joyUntil ? 1 : feeling(pet.record), only: away2 ? 'ground' : seated ? '' : 'free', talk: box.talking(), prop: away2 || asleep || visit || face ? '' : busy(now), arms: drag?.on ? 'flail' : visit ? 'up' : '', ...face });
    mark.place(now);
    if (!say.hidden && now > hideAt) { if (say.matches(':hover, :focus-within')) hideAt = now + 4000; else hush(); }
    if (say.hidden && !sits() && !asleep && !away2 && talks() && now > talkAt && ready && !board.typing() && now - typedAt > 6000 && document.hasFocus() && !document.querySelector('.modal-back, dialog[open], .menu')) {
      talkAt = now + 60000; if (board.items().length) talk(false);
    }
  }
  raf = requestAnimationFrame(tick);
  return { on, toggle, cut, stop: () => act?.stop(), recheck: () => { checked = 0; }, spot: (seed) => (pet?.seed === seed && pos && !el.hidden ? { ...pos } : null), destroy() { dead = true; door.close(); offQuest(); toyOn(root)?.end(); act?.stop(); cancelAnimationFrame(raf); root.removeEventListener('keydown', typed, true); root.removeEventListener('pointermove', follow, true); removeEventListener('keydown', grab, true); removeEventListener('pointermove', dragMove, true); removeEventListener('pointerup', dragEnd, true); removeEventListener('pointercancel', dragEnd, true); el.remove(); say.remove(); } };
}
