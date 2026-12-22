import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { isOwn, isSafeExternal } = createRequire(import.meta.url)('../desktop/links.js');
const O = 'http://localhost:4319';

test('only real Studymanabu addresses open inside the app', () => {
  for (const u of [O, O + '/', O + '/#/doc/a', O + '/files/x.png']) assert.ok(isOwn(u, O), u);
  for (const u of ['http://localhost:4319@evil.example/', 'http://localhost:43190/', 'http://x:y@localhost:4319/', 'https://localhost:4319/', 'http://localhost:4319.evil.example/', 'javascript:1', 'data:text/html,x', '', 'kaputt']) assert.ok(!isOwn(u, O), u);
});
test('only web and mail links are handed to the system', () => {
  for (const u of ['https://a.example/', 'http://a.example/', 'mailto:a@b.example']) assert.ok(isSafeExternal(u), u);
  for (const u of ['file:///etc/passwd', 'smb://x/y', 'javascript:1', 'vscode://x', '']) assert.ok(!isSafeExternal(u), u);
});
