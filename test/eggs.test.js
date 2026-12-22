import test from 'node:test';
import assert from 'node:assert/strict';
const C = await import('../public/werkstatt/colony.js'), { ranks } = await import('../public/werkstatt/life.js');
test('Somebody new gets three eggs and no Mini, each egg opens once', () => {
  const s = { ...C.firstAlbum(), individualLevels: true }; assert.equal(s.eggs, 3); assert.equal(s.forge.roster.length, 0); assert.equal(s.forge.active, undefined); assert.deepEqual(s.forge.kits, {});
  const a = C.openEgg(s); assert.equal(s.forge.active, a.seed);
  const saved = JSON.parse(JSON.stringify(s)); assert.equal(saved.eggs, 2); assert.equal(saved.forge.roster[0].seed, a.seed); // closing the app now gives no second try
  C.openEgg(s); C.openEgg(s); assert.equal(C.openEgg(s), null); assert.equal(s.forge.roster.length, 3); assert.equal(new Set(s.forge.roster.map((k) => k.seed)).size, 3); assert.equal(s.forge.active, a.seed); assert.equal(s.rolled, 0);
});
test('Who already has Minis keeps them and gets no eggs', () => {
  const old = C.migrate(); assert.equal(old.eggs, undefined); assert.equal(old.forge.roster.length, 3); assert.equal(C.openEgg(old), null);
});
test('Eggs have the same luck as any draw', () => {
  let common = 0, rare = 0; const n = 6000; let x = 5; const random = () => (x = (Math.imul(x, 1103515245) + 12345) >>> 0);
  for (let i = 0; i < n; i++) { const s = { ...C.firstAlbum(), individualLevels: true }, r = ranks.indexOf(C.openEgg(s, random).seltenheit); if (!r) common++; if (r >= 2) rare++; }
  assert.ok(Math.abs(common / n - .55) < .03, String(common / n)); assert.ok(Math.abs(rare / n - .18) < .025, String(rare / n));
});
