// Note text → HTML: links stay whole and nothing typed can become HTML of its own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { render, renderLive } from '../public/js/markup.js';

const plain = (html) => html.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

test('format characters inside an address do not break the link', () => {
  for (const url of ['https://x.de/__init__/a', 'https://x.de/a**b**c', 'https://x.de/~~a~~', 'https://x.de/a==b==', 'https://x.de/a,,b,,c', 'https://x.de/$a$b', 'https://x.de/{{a}}']) {
    assert.equal(render(url), `<a class="ext" href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
    assert.ok(render(`[Text](${url})`).includes(`href="${url}"`), url);
  }
  assert.match(render('#a__b__c'), /data-tag="a__b__c">#a__b__c</);
});

test('code, formulas and links may sit inside each other', () => {
  assert.equal(plain(render('[siehe `f(x)` und $x$](https://x.de)')), 'siehe f(x) und x');
  let asked; const html = render('[[Der `Code` hier]]', { resolve: (t) => { asked = t; return 'n1'; } });
  assert.equal(asked, 'Der `Code` hier'); assert.match(html, /data-ref="n1" data-title="Der `Code` hier"/); assert.equal(plain(html), 'Der Code hier');
});

test('text never becomes HTML, whatever is combined', () => {
  const bits = ['<img src=x onerror=alert(1)>', '"', "'", '`', '$', '[[', ']]', '[a](https://x.de/', ')', 'https://x.de/', '**', '__', '==', '=={red}', '%%{red}', '%%', '{{', '}}', '#t', ' ', '>>', '\u00010\u0001', '\n- ', 'onmouseover=alert(1)'];
  let seed = 7; const pick = () => bits[(seed = (seed * 1103515245 + 12345) % 2147483648) % bits.length];
  for (let i = 0; i < 20000; i++) {
    const text = Array.from({ length: 9 }, pick).join('');
    for (const html of [render(text, { blocks: true, resolve: () => 'n' }), renderLive(text)]) {
      for (const [, name, attrs] of html.matchAll(/<(\w+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*>/g)) {
        assert.match(name, /^(a|b|i|u|s|sup|sub|code|span|mark|br|div|ul|ol|li)$/, text);
        for (const [, a] of attrs.matchAll(/\s([\w-]+)(?==|\s|$)/g)) assert.match(a, /^(class|href|target|rel|title|start|data-[\w-]+)$/, text + '\n' + html);
      }
      assert.equal(html.replace(/<(\/?\w+)((?:\s+[\w-]+="[^"]*")*)\s*>/g, '').includes('<'), false, text + '\n' + html);
    }
  }
});
