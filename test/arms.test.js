import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, hasArms, G } from '../public/werkstatt/pixel.js';
import { figure, COMMON } from '../public/werkstatt/life.js';
import { roll, build, bodies } from '../public/werkstatt/genes.js';

const old = Array.from({ length: COMMON }, (_, i) => ({ seed: 1000 + i * 7919, gestalt: 'mini' + i, record: {} }));
const bred = Array.from({ length: 1500 }, (_, i) => { const seed = i * 2654435761 >>> 0, genes = roll(seed); return { seed, genes, temperament: genes.mad ? 'wild' : 'sanft' }; });
const all = [...old.map((k) => [k, figure(k)]), ...bred.map((k) => [k, build(k.genes)])].filter(([, sp]) => !sp.secret);
const OWN = ['claws', 'fists', 'rockarms', 'ogrearms', 'furarms', 'cactusarms', 'flippers', 'wingnubs', 'eightlegs'];

test('Most Minis have two small arms, but nobody gets a second pair', () => {
  const armed = all.filter(([, sp]) => hasArms(sp));
  assert.ok(armed.length > all.length * .5, String(armed.length / all.length));
  for (const [, sp] of armed) assert.ok(!sp.parts.some((p) => OWN.includes(p)), sp.kind);
  for (const body of ['whale', 'snake', 'snail', 'jelly', 'cloud', 'moon', 'star', 'spider', 'blade', 'axe', 'hammer', 'mace', 'scepter']) assert.ok(!hasArms({ body, parts: [], extra: [] }), body);
  assert.ok(bodies.filter((b) => hasArms({ body: b, parts: [], extra: [] })).length > 20);
});
test('Arms are visible on both sides, move, and never cover the eyes or leave the picture', () => {
  const eyes = (B) => B.reduce((n, v) => n + (v === 6 || v === 7), 0);
  for (const [k, sp] of all) if (hasArms(sp)) for (const stage of [1, 2, 3]) {
    const bare = draw(k, stage, sp, { u: .1, arms: 'none' }), B = draw(k, stage, sp, { u: .1 }), up = draw(k, stage, sp, { u: .1, arms: 'up' });
    let left = 0, right = 0; B.forEach((v, i) => { if (v !== bare[i]) i % G < G / 2 ? left++ : right++; });
    assert.ok(left + right >= 6, `${sp.kind} ${stage}: ${left}/${right}`);
    assert.equal(eyes(B), eyes(bare), sp.kind + ' ' + stage); assert.equal(eyes(up), eyes(bare), sp.kind + ' up');
    const full = [...sp.parts, ...(stage > 1 ? sp.extra : [])]; // both hands hold something
    if (!(full.some((p) => ['lamp', 'shield'].includes(p)) && full.some((p) => ['sword', 'staff', 'axe', 'spear'].includes(p)))) assert.notDeepEqual([...up], [...B], sp.kind + ' does not move');
    for (let y = 0; y < G; y++) for (const x of [0, G - 1]) assert.ok(up[y * G + x] === bare[y * G + x], sp.kind + ' touches the edge');
  }
});
