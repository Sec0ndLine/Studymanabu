// The colours of the app: every choice stays readable, and the surfaces really follow it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { contrast, HARMONY, isHex, palette, partner, partnerVars, readable, STRENGTH, toHex, toLch } from '../public/js/farben.js';

const MAINS = ['#842d41', '#2f6b4f', '#2c4f8a', '#93560f', '#6b3a7a', '#3e4c59', '#ffff00', '#00ff88', '#ff0000', '#0000ff', '#ffffff', '#000000', '#808080', '#ffb6c1'];
test('Colours survive the way to OKLCH and back', () => { for (const c of MAINS) assert.equal(toHex(toLch(c)), c); });
test('Text, lines and buttons are readable for every colour, light and dark', () => {
  for (const main of MAINS) for (const dark of [false, true]) for (const strength of Object.keys(STRENGTH)) for (const choice of [...Object.keys(HARMONY), '#ffff00', '#000000']) {
    const v = palette({ main, comp: partner(main, choice), dark, strength }), say = [main, dark, strength, choice].join(' ');
    for (const ground of ['--bg', '--panel', '--card', '--side', '--board']) for (const ink of ['--ink', '--ink-2', '--ink-3', '--accent', '--comp']) assert.ok(contrast(v[ink], v[ground]) >= 4.5, `${say}: ${ink} on ${ground} ${contrast(v[ink], v[ground]).toFixed(2)}`);
    assert.ok(contrast(v['--paper-ink'], v['--paper']) >= 7, say);
    assert.ok(contrast(v['--accent-ink'], v['--accent']) >= 4.5 && contrast(v['--action-ink'], v['--action-hover']) >= 4.5, say + ' button');
    assert.ok(contrast(v['--comp-ink'], v['--comp']) >= 4.5, say + ' partner');
  }
});
test('The surfaces take the hue of the main colour, not only the text', () => {
  const far = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  for (const main of ['#2f6b4f', '#2c4f8a', '#6b3a7a']) for (const dark of [false, true]) {
    const v = palette({ main, dark });
    for (const n of ['--side', '--board', '--line', '--paper', '--accent-2']) assert.ok(far(toLch(v[n]).h, toLch(main).h) < 14, `${main} ${n} ${v[n]}`);
  }
  assert.notEqual(palette({ main: '#2f6b4f' })['--side'], palette({ main: '#2c4f8a' })['--side']);
  assert.ok(toLch(palette({ main: '#2f6b4f', strength: 'kraeftig' })['--side']).c > toLch(palette({ main: '#2f6b4f', strength: 'zart' })['--side']).c * 2);
});
test('The partner lies opposite, a colour of your own is kept, greys get one too', () => {
  const h = (c) => toLch(c).h, turn = (a, b) => (b - a + 360) % 360;
  assert.ok(Math.abs(turn(h('#2c4f8a'), h(partner('#2c4f8a'))) - 180) < 8);
  assert.equal(partner('#2c4f8a', '#12AB34'), '#12ab34');
  assert.ok(toLch(partner('#808080')).c > .08);
  assert.ok(isHex('#12ab34') && !isHex('red') && !isHex('#123') && !isHex(null) && !isHex('#12ab34;color:red'));
  assert.equal(palette({ main: '#2c4f8a', comp: null })['--comp'], undefined);
  assert.ok(contrast(partnerVars('#2a7f70', '#f0ede6', false)['--comp'], '#f0ede6') >= 4.5);
  assert.ok(contrast(readable('#ffff00', '#ffffff'), '#ffffff') >= 4.5);
});
