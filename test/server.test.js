// Starts the real server on a free port with a temporary data folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import http from 'node:http';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

async function start() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-srv-'));
  const proc = spawn(process.execPath, [path.join(ROOT, 'server.js'), '--port', '0', '--data', data], { stdio: ['ignore', 'pipe', 'pipe'] });
  const url = await new Promise((resolve, reject) => {
    let out = '';
    proc.stdout.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) resolve(m[1]); });
    proc.stderr.on('data', (d) => { out += d; });
    proc.on('exit', (c) => reject(new Error('server exited ' + c + ': ' + out)));
    setTimeout(() => reject(new Error('timeout: ' + out)), 8000);
  });
  const token = fs.readFileSync(path.join(data, 'server.token'), 'utf8');
  /** fetch as the app does it: with the access key */
  const get = (p, o = {}) => fetch(url + p, { ...o, headers: { Authorization: `Bearer ${token}`, ...o.headers } });
  const post = (p, body) => get(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { url, data, token, get, post, stop: () => proc.kill() };
}

test('server stores ops and returns them, keeps the AI key private, rejects foreign origins', async () => {
  const s = await start();
  try {
    let r = await s.get('/api/ops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops: [
      { t: 'n', id: 'a', v: { id: 'a', parent: null, pos: 1, text: 'Hallo >> Welt' } },
      { t: 'i', id: 'i1', v: { id: 'i1', board: 'a', type: 'note', node: 'a', x: 1e9, y: -1e9, w: 240 } },
      { t: 's', k: 'grid', v: 'lines' },
    ] }) });
    assert.equal(r.status, 200);
    const all = await (await s.get('/api/all')).json();
    assert.equal(all.nodes[0].text, 'Hallo >> Welt');
    assert.equal(all.items[0].x, 1e9);
    assert.equal(all.settings.grid, 'lines');

    r = await s.get('/api/ai/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'anthropic', key: 'sk-very-secret' }) });
    const cfg = await r.json();
    assert.equal(cfg.hasKey, true);
    assert.ok(!JSON.stringify(cfg).includes('sk-very-secret'));
    assert.ok(!JSON.stringify(await (await s.get('/api/all')).json()).includes('sk-very-secret'));

    r = await s.get('/api/ops', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://evil.example' }, body: '{"ops":[]}' });
    assert.equal(r.status, 403);

    r = await s.get('/');
    assert.equal(r.status, 200);
    assert.match(await r.text(), /Studymanabu/);

    // a second start on the same port detects the running instance and exits cleanly
    const port = new URL(s.url).port;
    const second = spawnSync(process.execPath, [path.join(ROOT, 'server.js'), '--port', port, '--data', s.data], { encoding: 'utf8', timeout: 8000 });
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /already running/);
  } finally { s.stop(); }
});

test('--help prints usage without starting a server', () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'server.js'), '--help'], { encoding: 'utf8', timeout: 8000 });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /--app/);
});

test('without the access key nothing private is readable or changeable', async () => {
  const s = await start();
  try {
    for (const [p, method] of [['/api/all', 'GET'], ['/api/ops', 'POST'], ['/api/ai/config', 'GET'], ['/api/ai/config', 'POST'], ['/api/ai/chat', 'POST'], ['/api/backups', 'GET'], ['/api/restore', 'POST'], ['/api/backup-target', 'POST'], ['/api/login-code', 'POST'], ['/files/x.png', 'GET'], ['/', 'GET'], ['/%61pi/all', 'GET']]) {
      const r = await fetch(s.url + p, { method, headers: { 'Content-Type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
      assert.equal(r.status, 401, p);
    }
    assert.equal((await fetch(s.url + '/api/all', { headers: { Authorization: 'Bearer falsch' } })).status, 401);
    assert.equal((await fetch(s.url + '/api/all', { headers: { Cookie: `studycraft_sitzung=${s.token}` } })).status, 200);
    if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(s.data, 'server.token')).mode & 0o777, 0o600);
  } finally { s.stop(); }
});

test('browser login: a code works once and sets a protected cookie', async () => {
  const s = await start();
  try {
    const { code } = await (await s.post('/api/login-code', {})).json();
    const r = await fetch(`${s.url}/login?code=${code}`, { redirect: 'manual' });
    assert.equal(r.status, 302);
    assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
    assert.equal((await fetch(`${s.url}/login?code=${code}`, { redirect: 'manual' })).status, 401);
  } finally { s.stop(); }
});

test('a foreign program on the port is not mistaken for Studymanabu and never gets the key', async () => {
  const seen = [];
  const fake = http.createServer((q, r) => { seen.push(JSON.stringify(q.headers)); r.setHeader('content-type', 'application/json'); r.end('{"app":"studycraft","proof":"gelogen","ready":true}'); });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-srv-'));
  const proc = spawn(process.execPath, [path.join(ROOT, 'server.js'), '--port', String(fake.address().port), '--data', data], { stdio: 'ignore' });
  const code = await new Promise((r) => proc.on('exit', r));
  fake.close();
  assert.equal(code, 2);
  assert.ok(seen.length);
  assert.ok(!seen.join().includes(fs.readFileSync(path.join(data, 'server.token'), 'utf8')));
});

test('backups: manual ones stay, attachments are included and come back', async () => {
  const s = await start();
  try {
    const dir = path.join(s.data, 'backups');
    fs.writeFileSync(path.join(dir, 'studycraft-2025-01-01T00-00-00-manual.db'), 'x');
    for (let d = 1; d <= 28; d++) for (const m of ['09', '10']) fs.writeFileSync(path.join(dir, `studycraft-2026-${m}-${String(d).padStart(2, '0')}T00-00-00.db`), 'x');
    const up = await (await s.get('/api/files', { method: 'POST', headers: { 'Content-Type': 'image/png' }, body: 'bild' })).json();
    const second = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-ziel-'));
    const names = [];
    for (let i = 0; i < 16; i++) names.push(path.basename((await (await s.post('/api/backup', {})).json()).file));
    const t = await (await s.post('/api/backup-target', { dir: second })).json();
    assert.equal(t.error, '');
    const left = fs.readdirSync(dir).filter((f) => f.endsWith('.db'));
    for (const n of [...names, 'studycraft-2025-01-01T00-00-00-manual.db']) assert.ok(left.includes(n), n);
    assert.ok(left.includes('studycraft-2026-09-28T00-00-00.db'), 'newest of an old month');
    assert.ok(!left.includes('studycraft-2026-09-27T00-00-00.db'));
    const img = path.basename(up.url);
    const copy = path.join(second, 'StudyCraft-Sicherungen');
    assert.ok(fs.existsSync(path.join(copy, names[0])) && fs.existsSync(path.join(copy, 'files', img)));

    fs.rmSync(path.join(s.data, 'files', img));
    assert.equal((await s.post('/api/restore', { name: names[0] })).status, 200);
    assert.equal(await (await s.get(up.url)).text(), 'bild');

    await s.post('/api/ops', { ops: [{ t: 'n', id: 'a', v: { id: 'a', text: 'bleibt' } }] });
    assert.equal((await s.post('/api/restore', { name: 'studycraft-2025-01-01T00-00-00-manual.db' })).status, 400, 'damaged backup');
    assert.equal((await (await s.get('/api/all')).json()).nodes[0].text, 'bleibt');
    assert.equal((await s.post('/api/backup-target', { dir: path.join(second, 'fehlt') })).status, 400);
    assert.equal((await s.post('/api/backup-target', { dir: s.data })).status, 400);
  } finally { s.stop(); }
});

test('records must match their id', async () => {
  const s = await start();
  try {
    for (const v of ['text', [], { id: 'b' }]) assert.equal((await s.post('/api/ops', { ops: [{ t: 'n', id: 'a', v }] })).status, 400);
  } finally { s.stop(); }
});
