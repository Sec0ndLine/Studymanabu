// The app's Rust core must answer exactly like server.js. Both get the same requests, also towards an AI server.
// Needs `cargo build --example pruefserver` in app/; without that program the test is skipped.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const BIN = path.join(ROOT, 'app/target/debug/examples/pruefserver' + (process.platform === 'win32' ? '.exe' : ''));
const skip = !fs.existsSync(BIN) && 'pruefserver is not built';
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
const running = [];
test.after(() => running.forEach((p) => p.kill()));

const firstLine = (p) => new Promise((ok, bad) => { p.stdout.once('data', (d) => ok(String(d))); p.once('exit', () => bad(new Error('exited'))); });
async function start(kind, prepare = () => {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sc-kern-'));
  prepare(dir);
  const env = { ...process.env, ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '', GEMINI_API_KEY: '' };
  const p = kind === 'rust' ? spawn(BIN, [dir, VERSION], { env }) : spawn(process.execPath, [path.join(ROOT, 'server.js'), '--port', '0', '--data', dir], { env });
  running.push(p);
  const line = await firstLine(p), port = kind === 'rust' ? line.trim() : /localhost:(\d+)/.exec(line)[1];
  const key = kind === 'rust' ? '' : fs.readFileSync(path.join(dir, 'server.token'), 'utf8').trim();
  const call = async (method, url, body, type = 'application/json') => {
    const r = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers: { ...(body != null && { 'Content-Type': type }), Authorization: `Bearer ${key}` }, body: body == null ? undefined : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body) });
    const buf = Buffer.from(await r.arrayBuffer());
    const isJson = (r.headers.get('content-type') || '').startsWith('application/json');
    return { status: r.status, type: r.headers.get('content-type'), body: isJson ? JSON.parse(buf) : buf.toString('base64') };
  };
  return { dir, call };
}
const both = (prepare) => Promise.all([start('node', prepare), start('rust', prepare)]);
async function same(pair, ...request) {
  const [a, b] = [await pair[0].call(...request), await pair[1].call(...request)];
  const tidy = (x, dir) => JSON.parse(JSON.stringify(x).replaceAll(JSON.stringify(dir).slice(1, -1), 'DATA').replace(/\d{4}-\d\d-\d\dT[\d-]{8}(-\d+)?/g, 'TIME'));
  assert.deepEqual(tidy(b, pair[1].dir), tidy(a, pair[0].dir), request.slice(0, 2).join(' '));
  return [a, b];
}
const note = (id, text) => ({ t: 'n', id, v: { id, text, pos: 1.5, kind: 'text', nested: { z: 1, a: [null, true, 'ü "x" \\ 😀'] } } });

test('all parts carry the same version', () => {
  for (const f of ['app/fenster/Cargo.toml', 'app/kern/Cargo.toml']) assert.equal(/^version = "(.+)"/m.exec(fs.readFileSync(path.join(ROOT, f), 'utf8'))[1], VERSION, f);
  assert.equal(JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/package.json'), 'utf8')).version, VERSION);
});
test('data: the same operations give the same content, and a bad one changes nothing', { skip }, async () => {
  const pair = await both();
  await same(pair, 'POST', '/api/ops', { ops: [note('b', 'Zwei'), note('a', 'Eins'), { t: 'c', id: 'a:f', v: { id: 'a:f', node: 'a', due: 1797617222000.5 } }, { t: 'i', id: 'i1', v: { id: 'i1', board: 'b' } },
    { t: 'r', v: { card: 'a:f', ts: 1797617222000, rating: 3, data: { ms: 1234 } } }, { t: 'r', v: { card: 'a:f', ts: 1797617221000, rating: 1 } }, { t: 's', k: 'theme', v: 'dark' }, { t: 's', k: 'leer', v: null }] });
  await same(pair, 'POST', '/api/ops', { ops: [note('a', 'Geändert'), { t: 'i', id: 'i1', v: null }] });
  for (const ops of [[note('c', 'x'), { t: 'n', id: 'd', v: { id: 'anders' } }], [note('c', 'x'), { t: 'q' }], [{ t: 'n', id: '', v: null }], [{ t: 'n', id: 'x'.repeat(301), v: null }], [{ t: 'n', id: 'd', v: [1] }]]) {
    const [a] = await same(pair, 'POST', '/api/ops', { ops });
    assert.equal(a.status, 400);
  }
  const [all] = await same(pair, 'GET', '/api/all');
  assert.deepEqual(all.body.nodes.map((n) => n.text), ['Zwei', 'Geändert']);
  assert.deepEqual(all.body.reviews, [['a:f', 1797617221000, 1, 0], ['a:f', 1797617222000, 3, 1234]]);
});

test('attachments: same names, same content, only allowed kinds and no way out of the folder', { skip }, async () => {
  const pair = await both(), png = Buffer.from('89504e470d0a1a0a00', 'hex');
  const [up] = await same(pair, 'POST', '/api/files', png, 'image/png');
  await same(pair, 'GET', up.body.url);
  assert.equal((await pair[1].call('POST', '/api/files', 'x', 'text/html')).status, 415);
  for (const url of ['/files/..%2Fstudycraft.db', '/files/.x', '/files/nix.png']) assert.ok((await pair[1].call('GET', url)).status >= 403, url);
});

test('backups: make, list, restore, refuse a damaged one, second place', { skip }, async () => {
  const pair = await both(), usb = pair.map(() => fs.mkdtempSync(path.join(os.tmpdir(), 'sc-usb-')));
  const shape = (r) => ({ status: r.status, n: r.body.backups?.filter((b) => b.manual).length, keys: Object.keys(r.body.backups?.[0] || {}).sort(), target: { ...r.body.target, dir: '', time: 0 } });
  for (const [i, s] of pair.entries()) {
    const ok = async (...q) => { const r = await s.call(...q); assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
    await ok('POST', '/api/ops', { ops: [note('a', 'Vorher')] });
    const { url } = await ok('POST', '/api/files', Buffer.from([1, 2, 3]), 'image/png');
    const { file } = await ok('POST', '/api/backup', {});
    await ok('POST', '/api/ops', { ops: [note('a', 'Nachher'), note('neu', 'Neu')] });
    for (let t = 0; t < 40 && !fs.existsSync(path.join(s.dir, 'backups', url)); t++) await new Promise((r) => setTimeout(r, 50));
    fs.rmSync(path.join(s.dir, url));
    const back = await ok('POST', '/api/restore', { name: path.basename(file) });
    assert.match(back.safety, /-vor-wiederherstellung\.db$/);
    assert.deepEqual((await ok('GET', '/api/all')).nodes.map((n) => n.text), ['Vorher']);
    assert.ok(fs.existsSync(path.join(s.dir, url)), 'the attachment is back');
    fs.writeFileSync(path.join(s.dir, 'backups', 'studycraft-kaputt.db'), 'nix');
    assert.match((await s.call('POST', '/api/restore', { name: 'studycraft-kaputt.db' })).body.error, /beschädigt/);
    assert.equal((await s.call('POST', '/api/restore', { name: '../studycraft.db' })).status, 400);
    for (const dir of ['relativ', s.dir, path.join(s.dir, 'files'), '/gibt/es/nicht']) assert.equal((await s.call('POST', '/api/backup-target', { dir })).status, 400, dir);
    assert.equal((await ok('POST', '/api/backup-target', { dir: usb[i] })).error, '');
    assert.ok(fs.existsSync(path.join(usb[i], 'StudyCraft-Sicherungen', path.basename(file))));
    assert.ok(!fs.readdirSync(s.dir).some((f) => f.startsWith('restore-')));
  }
  assert.deepEqual(shape(await pair[1].call('GET', '/api/backups')), shape(await pair[0].call('GET', '/api/backups')));
});

test('AI: same requests to the provider, same answers, same errors', { skip }, async () => {
  let seen = [], answer = () => ({});
  const up = http.createServer((q, r) => { let b = ''; q.on('data', (d) => (b += d)); q.on('end', () => { const body = JSON.parse(b || '{}'); seen.push({ url: q.url, key: q.headers['x-api-key'], auth: q.headers.authorization, v: q.headers['anthropic-version'], beta: q.headers['anthropic-beta'], body }); const [code, o, h = {}] = [answer(body)].flat(); r.writeHead(typeof code === 'number' ? code : 200, { 'Content-Type': 'application/json', ...h }); r.end(JSON.stringify(typeof code === 'number' ? o : code)); }); });
  await new Promise((ok) => up.listen(0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${up.address().port}`, pair = await both();
  const ask = async (q) => { seen = []; const [a] = await same(pair, 'POST', '/api/ai/chat', q); assert.equal(seen.length % 2, 0); assert.deepEqual(seen.slice(seen.length / 2), seen.slice(0, seen.length / 2)); return { ...a, sent: seen.slice(0, seen.length / 2) }; };
  try {
    await same(pair, 'GET', '/api/ai/config');
    assert.equal((await ask({ messages: [] })).status, 400); // no key yet
    await same(pair, 'POST', '/api/ai/config', { key: 'geheim', baseUrl: 'ftp://x' });
    await same(pair, 'POST', '/api/ai/config', { provider: 'anthropic', baseUrl: url + '/', key: ' geheim ' });
    const talk = { system: 'S', maxTokens: 50, tools: [{ name: 'f', description: 'd', parameters: { type: 'object' } }], messages: [{ role: 'user', text: 'Hallo' }, { role: 'assistant', text: 'Moment', toolCalls: [{ id: '1', name: 'f', input: { b: 1, a: 2 } }] }, { role: 'tool', results: [{ id: '1', content: 'ok' }, { id: '2', content: 'nein', isError: true }] }, { role: 'assistant', raw: { provider: 'anthropic', content: [{ type: 'thinking', signature: 'x' }] } }, { role: 'assistant' }] };
    answer = () => ({ stop_reason: 'tool_use', content: [{ type: 'text', text: 'Ja' }, { type: 'tool_use', id: '9', name: 'f', input: { q: 1 } }], usage: { input_tokens: 3, output_tokens: 4 } });
    const c = await ask(talk);
    assert.equal(c.sent[0].key, 'geheim'); assert.equal(c.body.toolCalls[0].id, '9');
    answer = () => ({ stop_reason: 'refusal', stop_details: { explanation: 'nein' }, content: [] }); await ask(talk);
    answer = () => [401, { error: { message: 'falscher Schlüssel' } }]; assert.equal((await ask(talk)).status, 401);
    // The key stays with its address, and a redirect is not followed.
    await same(pair, 'POST', '/api/ai/config', { baseUrl: 'http://127.0.0.1:9' });
    assert.equal((await ask(talk)).sent.length, 0);
    await same(pair, 'POST', '/api/ai/config', { provider: 'custom', baseUrl: url + '/v1', model: 'm' });
    answer = () => [302, {}, { Location: url + '/anders' }];
    for (const s of pair) { seen = []; assert.equal((await s.call('POST', '/api/ai/chat', { messages: [{ role: 'user', text: 'x' }] })).status, 502); assert.equal(seen.length, 1); }
    answer = () => ({ choices: [{ finish_reason: 'tool_calls', message: { content: null, tool_calls: [{ id: 'c', function: { name: 'f', arguments: '{"a":1}' } }] } }], usage: { prompt_tokens: 1, completion_tokens: 2 } });
    assert.deepEqual((await ask(talk)).body.toolCalls, [{ id: 'c', name: 'f', input: { a: 1 } }]);
    answer = (b) => (b.reasoning_effort || b.response_format ? [400, { error: { message: 'unknown field' } }] : { choices: [{ finish_reason: 'length', message: { content: 'kurz' } }] });
    assert.equal((await ask({ ...talk, quick: true, schema: { type: 'object' }, localOnly: true })).sent.length, 2);
    answer = (b) => (b.max_tokens ? [400, { error: { message: 'use max_completion_tokens, not max_tokens' } }] : { choices: [{ message: { content: 'gut' } }] });
    await ask({ messages: [{ role: 'user', text: 'x' }] });
    await same(pair, 'POST', '/api/ai/config', { enabled: false }); assert.equal((await ask(talk)).status, 403);
    await same(pair, 'POST', '/api/ai/config', { enabled: true, baseUrl: 'http://192.0.2.1:1/v1' });
    assert.match((await ask({ ...talk, localOnly: true })).body.error, /auf diesem Rechner/);
    // Ollama runs here, but passes its cloud models on to the internet.
    for (const [model, local] of [['gross:120b-cloud', false], ['gross:cloud', false], ['cloudy:7b', true]]) assert.equal((await same(pair, 'POST', '/api/ai/config', { baseUrl: url + '/v1', model }))[0].body.local, local, model);
    for (const s of pair) assert.ok(!JSON.stringify((await s.call('GET', '/api/ai/config')).body).includes('geheim'));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(pair[1].dir, 'ai.json'))), JSON.parse(fs.readFileSync(path.join(pair[0].dir, 'ai.json'))));
  } finally { up.close(); up.closeAllConnections(); }
});
