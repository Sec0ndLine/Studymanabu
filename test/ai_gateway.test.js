// The AI gateway against fake providers: request shape, tool calls and replay.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAI } from '../ai.js';

function fakeServer(handler) {
  return new Promise((resolve) => {
    const seen = [];
    const srv = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const json = JSON.parse(body || '{}');
        seen.push({ url: req.url, headers: req.headers, body: json });
        const out = handler(json, req);
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify(out));
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, seen, url: `http://127.0.0.1:${srv.address().port}` }));
  });
}

const tools = [{ name: 'search_notes', description: 'search', parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } }];

test('anthropic: headers, fallback, tool_use round trip with raw content replay', async () => {
  const { srv, seen, url } = await fakeServer((body) => {
    if (body.messages.length === 1) {
      return { stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text: 'Ich suche.' }, { type: 'tool_use', id: 'toolu_1', name: 'search_notes', input: { query: 'Zelle' } }], usage: { input_tokens: 10, output_tokens: 5 } };
    }
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Gefunden.' }] };
  });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-'));
  const ai = createAI(dir);
  ai.setConfig({ provider: 'anthropic', key: 'sk-test', baseUrl: url });
  const r1 = await ai.chat({ system: 'sys', messages: [{ role: 'user', text: 'Was weiß ich über Zellen?' }], tools });
  assert.equal(r1.stop, 'tool');
  assert.deepEqual(r1.toolCalls, [{ id: 'toolu_1', name: 'search_notes', input: { query: 'Zelle' } }]);
  const req = seen[0];
  assert.equal(req.url, '/v1/messages');
  assert.equal(req.headers['x-api-key'], 'sk-test');
  assert.equal(req.headers['anthropic-version'], '2026-10-21');
  assert.equal(req.headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
  assert.equal(req.body.model, 'claude-opus-5-5');
  assert.equal(req.body.fallbacks, 'default');
  assert.equal(req.body.tools[0].input_schema.type, 'object');

  const r2 = await ai.chat({ system: 'sys', tools, messages: [
    { role: 'user', text: 'Was weiß ich über Zellen?' },
    { role: 'assistant', text: r1.text, toolCalls: r1.toolCalls, raw: r1.raw },
    { role: 'tool', results: [{ id: 'toolu_1', content: '[]' }] },
  ] });
  assert.equal(r2.text, 'Gefunden.');
  const replay = seen[1].body.messages;
  assert.equal(replay[1].content[0].type, 'thinking', 'thinking block replayed unchanged');
  assert.deepEqual(replay[2].content[0], { type: 'tool_result', tool_use_id: 'toolu_1', content: '[]' });
  srv.close();
});

test('anthropic: refusal is reported as text, not as tool calls', async () => {
  const { srv, url } = await fakeServer(() => ({ stop_reason: 'refusal', stop_details: { type: 'refusal', category: 'cyber', explanation: 'x' }, content: [] }));
  const ai = createAI(fs.mkdtempSync(path.join(os.tmpdir(), 'mb-')));
  ai.setConfig({ provider: 'anthropic', key: 'k', baseUrl: url });
  const r = await ai.chat({ messages: [{ role: 'user', text: 'hi' }] });
  assert.equal(r.stop, 'refusal');
  assert.match(r.text, /abgelehnt/);
  srv.close();
});

test('openai-compatible (e.g. Ollama): tool calls, tool messages, no key needed', async () => {
  const { srv, seen, url } = await fakeServer((body) => {
    if (!body.messages.some((m) => m.role === 'tool')) {
      return { choices: [{ finish_reason: 'tool_calls', message: { content: '', tool_calls: [{ id: 'c1', type: 'function', function: { name: 'search_notes', arguments: '{"query":"Mitose"}' } }] } }] };
    }
    return { choices: [{ finish_reason: 'stop', message: { content: 'Fertig.' } }] };
  });
  const ai = createAI(fs.mkdtempSync(path.join(os.tmpdir(), 'mb-')));
  ai.setConfig({ provider: 'ollama' });
  ai.setConfig({ model: 'qwen3', baseUrl: url });
  assert.equal(ai.publicConfig().ready, true);
  const r1 = await ai.chat({ system: 'sys', messages: [{ role: 'user', text: 'Mitose?' }], tools });
  assert.deepEqual(r1.toolCalls, [{ id: 'c1', name: 'search_notes', input: { query: 'Mitose' } }]);
  assert.equal(seen[0].url, '/chat/completions');
  assert.equal(seen[0].body.messages[0].role, 'system');
  assert.equal(seen[0].headers.authorization, undefined);
  const r2 = await ai.chat({ messages: [{ role: 'user', text: 'Mitose?' }, { role: 'assistant', text: '', toolCalls: r1.toolCalls }, { role: 'tool', results: [{ id: 'c1', content: 'ok' }] }], tools });
  assert.equal(r2.text, 'Fertig.');
  const msgs = seen[1].body.messages;
  assert.equal(msgs[1].tool_calls[0].function.arguments, '{"query":"Mitose"}');
  assert.deepEqual(msgs[2], { role: 'tool', tool_call_id: 'c1', content: 'ok' });
  srv.close();
});

test('key never appears in the public config and missing key is a clear error', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-'));
  const ai = createAI(dir);
  const saved = process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_API_KEY;
  try {
    ai.setConfig({ provider: 'anthropic' });
    await assert.rejects(() => ai.chat({ messages: [{ role: 'user', text: 'x' }] }), /API-Schlüssel/);
    ai.setConfig({ key: 'sk-secret' });
    assert.ok(!JSON.stringify(ai.publicConfig()).includes('sk-secret'));
    assert.equal(ai.publicConfig().hasKey, true);
  } finally { if (saved) process.env.ANTHROPIC_API_KEY = saved; }
});

test('a stored key is only sent to the address it was entered for', async () => {
  const { srv, seen, url } = await fakeServer(() => ({ content: [] }));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-'));
  const file = path.join(dir, 'ai.json');
  const env = process.env.ANTHROPIC_API_KEY; process.env.ANTHROPIC_API_KEY = 'sk-env';
  try {
    for (const old of [null, { enabled: true, provider: 'anthropic', model: 'm', baseUrl: '', keys: { anthropic: 'sk-old' } }]) {
      fs.rmSync(file, { force: true });
      const ai = createAI(dir);
      if (old) fs.writeFileSync(file, JSON.stringify(old)); else ai.setConfig({ provider: 'anthropic', key: 'sk-mine' });
      assert.equal(ai.publicConfig().hasKey, true);
      const c = ai.setConfig({ baseUrl: url });
      assert.equal(c.hasKey, false); assert.equal(c.keyElsewhere, true);
      await assert.rejects(() => ai.chat({ messages: [{ role: 'user', text: 'x' }] }), /anderen Server-Adresse/);
      assert.equal(ai.setConfig({ baseUrl: '' }).hasKey, true, 'the old address works again');
    }
    fs.rmSync(file);
    const ai = createAI(dir);
    ai.setConfig({ baseUrl: url });
    await assert.rejects(() => ai.chat({ messages: [{ role: 'user', text: 'x' }] }), /API-Schlüssel/);
    assert.equal(seen.length, 0);
    assert.throws(() => ai.setConfig({ baseUrl: 'file:///etc' }), /http/);
  } finally { if (env === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = env; srv.close(); }
});

test('a cloud model behind a local address does not count as local', async () => {
  const { srv, seen, url } = await fakeServer(() => ({ choices: [{ message: { content: 'ok' } }] }));
  const ai = createAI(fs.mkdtempSync(path.join(os.tmpdir(), 'mb-')));
  const ask = (model) => { ai.setConfig({ provider: 'custom', baseUrl: url, model }); return ai.chat({ localOnly: true, messages: [{ role: 'user', text: 'x' }] }); };
  for (const model of ['gross:120b-cloud', 'gross:cloud', 'GROSS:Cloud']) await assert.rejects(() => ask(model), /auf diesem Rechner/);
  assert.equal(seen.length, 0);
  assert.equal((await ask('cloudy:7b')).text, 'ok');
  srv.close();
});

test('redirects are not followed, so the key cannot be passed on', async () => {
  const { srv, seen, url } = await fakeServer(() => ({ content: [] }));
  const hop = http.createServer((q, r) => { r.writeHead(307, { location: url + '/v1/messages' }); r.end(); });
  await new Promise((r) => hop.listen(0, '127.0.0.1', r));
  const ai = createAI(fs.mkdtempSync(path.join(os.tmpdir(), 'mb-')));
  ai.setConfig({ provider: 'anthropic', baseUrl: `http://127.0.0.1:${hop.address().port}`, key: 'sk-x' });
  await assert.rejects(() => ai.chat({ messages: [{ role: 'user', text: 'x' }] }));
  assert.equal(seen.length, 0);
  srv.close(); hop.close();
});
