import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, palette, G } from '../public/werkstatt/pixel.js';
import { figure, COMMON } from '../public/werkstatt/life.js';
import { roll, about, bodies, SLOT } from '../public/werkstatt/genes.js';
import { taste, feed, MENU, levelOf } from '../public/werkstatt/food.js';

const old = Array.from({ length: COMMON }, (_, i) => ({ seed: 1000 + i * 7919, gestalt: 'mini' + i, farbe: '#7090e0', akzent: '#f7d8a1', record: {} }));
const bred = Array.from({ length: 900 }, (_, i) => { const seed = i * 2654435761 >>> 0, genes = roll(seed); return { seed, genes, gestalt: 'mini113', farbe: genes.colour, akzent: genes.accent, temperament: 'sanft', record: {} }; });
const all = [...old, ...bred].filter((k) => !figure(k).secret);
const slotOf = Object.fromEntries(Object.entries(SLOT).flatMap(([s, list]) => list.map((p) => [p, s])));

test('The subject is read from the notes, whole words count and the folder helps', () => {
  assert.equal(taste(['Die Photosynthese findet in den Chloroplasten der Zelle statt.']), 'bio');
  assert.equal(taste(['Ableitung von x² ist 2x', 'Das Integral einer Funktion']), 'mathe');
  assert.equal(taste(['水 みず Wasser']), 'japanisch');
  assert.equal(taste(['Ein Array ist eine Liste', 'Der Compiler übersetzt']), 'informatik');
  assert.equal(taste(['Seite 12 lesen'], 'Geschichte'), 'geschichte');
  assert.equal(taste(['Im Vertrag steht etwas zu den Erfolgen']), 'allgemein', 'no match inside other words');
  for (const x of [[], [''], [null, undefined], ['<b>?</b>']]) assert.equal(taste(x), 'allgemein');
});
test('More cards show more, and giving them back undoes it', () => {
  assert.deepEqual([0, 1, 2, 3, 5, 6, 200].map(levelOf), [0, 1, 1, 2, 2, 3, 3]);
  const k = bred.find((x) => x.genes.body === 'slime'), plain = figure(k);
  assert.equal(feed(plain, null), plain); assert.equal(feed(plain, { theme: 'bio', level: 0 }), plain);
  const before = JSON.stringify(plain); feed(plain, { theme: 'bio', level: 3 }); assert.equal(JSON.stringify(plain), before);
});
test('Every Mini changes visibly with every food, keeps its body, and wears nothing twice', () => {
  for (const [i, k] of all.entries()) for (const [j, theme] of Object.keys(MENU).entries()) {
    if (i > 250 && (i + j) % 7) continue;
    const sp = figure(k), full = feed(sp, { theme, level: 3 });
    assert.equal(full.body, sp.body);
    const P = palette(k, full), Q = palette(k, sp), changed = [.1, .6].some((u) => { const a = draw(k, 2, sp, { u }), b = draw(k, 2, full, { u }); return a.some((v, n) => v !== b[n] || v && Q[v] !== P[v]); });
    assert.ok(changed, `${sp.kind || sp.body} ${theme}`);
    const names = [...full.parts, ...full.extra, ...(full.final || [])], own = new Set([...sp.parts, ...sp.extra, ...(sp.final || [])]);
    for (const [slot] of Object.entries(SLOT)) if (slot !== 'air') { const mine = names.filter((n) => slotOf[n] === slot && !own.has(n)); assert.ok(mine.length <= 1, names.join()); if (mine.length) assert.ok(!names.some((n) => own.has(n) && slotOf[n] === slot), `${slot} twice: ${names}`); }
    for (const c of new Set(draw(k, 3, full, { u: .3 }))) assert.ok(!c || /^#[0-9a-f]{6}$/.test(P[c]));
    if (k.genes) for (const n of names) if (!own.has(n) && slotOf[n] && slotOf[n] !== 'air') assert.ok(about(k.genes.body).fits[slotOf[n]]?.includes(n), `${k.genes.body} cannot wear ${n}`);
  }
  assert.ok(bodies.length);
});
test('The mouth opens to an O on every Mini and stays inside it', () => {
  for (const k of all.slice(0, 600)) for (const stage of [1, 2, 3]) {
    const sp = figure(k), shut = draw(k, stage, sp, { u: .1 }), none = draw(k, stage, sp, { u: .1, gape: 0 }), open = draw(k, stage, sp, { u: .1, gape: 1 });
    assert.deepEqual([...none], [...shut]);
    const at = []; open.forEach((v, n) => { if (v !== shut[n]) at.push(n); });
    assert.ok(at.length >= 4, (sp.kind || sp.body) + ' ' + stage + ' ' + at.length);
    assert.ok(at.filter((n) => !shut[n]).length <= at.length * .25, (sp.kind || sp.body) + ' mouth hangs in the air');
    const rows = at.map((n) => Math.floor(n / G)), eyes = []; shut.forEach((v, n) => { if (v === 6) eyes.push(Math.floor(n / G)); });
    if (eyes.length) assert.ok(Math.max(...rows) <= Math.max(...eyes) + 14, (sp.kind || sp.body) + ' ' + stage + ' mouth is in the ground');
    assert.ok(open.filter((v) => v === 6).length >= Math.min(2, shut.filter((v) => v === 6).length), 'eyes stay');
  }
});
