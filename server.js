#!/usr/bin/env node
// Studymanabu server: serves the web UI and stores everything in one local SQLite file.
// No dependencies beyond Node.js itself (needs the built-in node:sqlite module).

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createAI } from './ai.js';

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`Studymanabu needs Node.js 22.13 or newer (found ${process.versions.node}).`);
  process.exit(1);
}
const { DatabaseSync } = await import('node:sqlite');

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, 'public');
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

function parseArgs(argv) {
  const out = { port: Number(process.env.MERKBAUM_PORT) || 4319, open: false, data: process.env.MERKBAUM_DATA || '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--port') out.port = Number(argv[++i]);
    else if (a === '--data') out.data = argv[++i];
    else if (a === '--open') out.open = true;
    else if (a === '--app') { out.open = true; out.app = true; }
    else if (a === '--help' || a === '-h') {
      console.log([
        'Usage: studycraft [--port 4319] [--data <folder>] [--open | --app]',
        '  --open  open in the default browser',
        '  --app   open in its own app window (Edge/Chrome/Chromium), else the default browser',
      ].join('\n'));
      process.exit(0);
    }
  }
  return out;
}

function defaultDataDir() {
  if (process.platform === 'win32') return path.join(process.env.APPDATA || os.homedir(), 'studycraft');
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'studycraft');
  return path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'studycraft');
}

/** The app used to be called Merkbaum: move an old data folder / database over once, without losing anything. */
function migrateOldData(dataDir) {
  const oldDir = path.join(path.dirname(dataDir), 'merkbaum');
  try {
    if (!fs.existsSync(dataDir) && fs.existsSync(oldDir)) {
      fs.renameSync(oldDir, dataDir);
      console.log(`Data folder moved: ${oldDir} -> ${dataDir}`);
    }
    const oldDb = path.join(dataDir, 'merkbaum.db'), newDb = path.join(dataDir, 'studycraft.db');
    if (fs.existsSync(oldDb) && !fs.existsSync(newDb)) {
      for (const suffix of ['', '-wal', '-shm']) if (fs.existsSync(oldDb + suffix)) fs.renameSync(oldDb + suffix, newDb + suffix);
      console.log('Database renamed: merkbaum.db -> studycraft.db');
    }
  } catch (e) {
    console.error(`Could not move the old Merkbaum data (${e.message}). Is an old server still running? Falling back to the old folder.`);
    if (!fs.existsSync(dataDir) && fs.existsSync(oldDir)) return oldDir;
  }
  return dataDir;
}

const args = parseArgs(process.argv.slice(2));
process.title = 'Studymanabu';
const DATA = migrateOldData(path.resolve(args.data || defaultDataDir()));
const FILES = path.join(DATA, 'files');
const BACKUPS = path.join(DATA, 'backups');
for (const d of [DATA, FILES, BACKUPS]) {
  fs.mkdirSync(d, { recursive: true });
  try { fs.chmodSync(d, 0o700); } catch { /* z. B. Laufwerk ohne Rechteverwaltung */ }
}

// ---- access key: only someone who can read this user's data folder may use the API ----
// Without it every program on this machine (other users, sandboxed apps) could read all notes.
const COOKIE = 'studycraft_sitzung';
const TOKEN = (() => {
  const file = path.join(DATA, 'server.token');
  const read = () => { try { const t = fs.readFileSync(file, 'utf8').trim(); return /^[\w-]{43}$/.test(t) ? t : ''; } catch { return ''; } };
  if (!read()) {
    const tmp = `${file}.${process.pid}`;
    fs.writeFileSync(tmp, crypto.randomBytes(32).toString('base64url'), { mode: 0o600 });
    fs.renameSync(tmp, file);
  }
  return read();
})();
if (!TOKEN) { console.error('Could not create the access key in ' + DATA); process.exit(1); }
const proofFor = (nonce) => crypto.createHmac('sha256', TOKEN).update('hello:' + nonce).digest('base64url');
const sameText = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
/** Tell the desktop app (parent process) the key over the private IPC channel. */
const tellParent = () => { if (process.send) process.send({ type: 'ready', token: TOKEN }); };

const loginCodes = new Map();   // one-time code -> expiry; the long-lived key never appears in a URL
function newLoginCode() {
  const now = Date.now();
  for (const [c, end] of loginCodes) if (end < now) loginCodes.delete(c);
  const code = crypto.randomBytes(24).toString('base64url');
  loginCodes.set(code, now + 5 * 60 * 1000);
  return code;
}
function useLoginCode(code) {
  const end = loginCodes.get(code);
  loginCodes.delete(code);
  return !!end && end >= Date.now();
}
function authed(req) {
  const bearer = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (bearer) return sameText(bearer[1], TOKEN);
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE && sameText(part.slice(i + 1).trim(), TOKEN)) return true;
  }
  return false;
}

const db = new DatabaseSync(path.join(DATA, fs.existsSync(path.join(DATA, 'studycraft.db')) || !fs.existsSync(path.join(DATA, 'merkbaum.db')) ? 'studycraft.db' : 'merkbaum.db'));
const ai = createAI(DATA);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS nodes (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, card TEXT NOT NULL, ts INTEGER NOT NULL, rating INTEGER NOT NULL, data TEXT);
  CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
`);

const TABLES = { n: 'nodes', c: 'cards', i: 'items' };
const stmt = {};
for (const [t, table] of Object.entries(TABLES)) {
  stmt[t] = {
    all: db.prepare(`SELECT data FROM ${table}`),
    put: db.prepare(`INSERT INTO ${table} (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data`),
    del: db.prepare(`DELETE FROM ${table} WHERE id = ?`),
  };
}
const addReview = db.prepare('INSERT INTO reviews (card, ts, rating, data) VALUES (?, ?, ?, ?)');
const allReviews = db.prepare('SELECT card, ts, rating, data FROM reviews ORDER BY ts');
const putSetting = db.prepare('INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v');
const allSettings = db.prepare('SELECT k, v FROM settings');

function readAll() {
  const settings = {};
  for (const r of allSettings.all()) settings[r.k] = JSON.parse(r.v);
  return {
    nodes: stmt.n.all.all().map((r) => JSON.parse(r.data)),
    cards: stmt.c.all.all().map((r) => JSON.parse(r.data)),
    items: stmt.i.all.all().map((r) => JSON.parse(r.data)),
    reviews: allReviews.all().map((r) => { let ms = 0; try { ms = JSON.parse(r.data || '{}').ms || 0; } catch { /* old row */ } return [r.card, r.ts, r.rating, ms]; }),
    settings,
    meta: { version: VERSION, dataDir: DATA, platform: process.platform },
  };
}

function applyOps(ops) {
  if (!Array.isArray(ops)) throw new Error('ops must be an array');
  db.exec('BEGIN');
  try {
    for (const op of ops) {
      if (op.t in TABLES) {
        if (typeof op.id !== 'string' || !op.id || op.id.length > 300) throw new Error('op.id missing');
        if (op.v != null && (typeof op.v !== 'object' || Array.isArray(op.v) || op.v.id !== op.id)) throw new Error('op.v does not belong to op.id');
        if (op.v == null) stmt[op.t].del.run(op.id);
        else stmt[op.t].put.run(op.id, JSON.stringify(op.v));
      } else if (op.t === 'r') {
        addReview.run(String(op.v.card), Number(op.v.ts), Number(op.v.rating), JSON.stringify(op.v.data ?? null));
      } else if (op.t === 's') {
        putSetting.run(String(op.k), JSON.stringify(op.v));
      } else {
        throw new Error(`unknown op type: ${op.t}`);
      }
    }
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

// ---- backups: one consistent copy of the database per day ----
// Kept: the newest 14 automatic ones, one per month for a year, the newest 10 made before a
// restore, and every manual one. Attachments never change (named by content), so backups/files
// simply collects them.
const BACKUP_FILES = path.join(BACKUPS, 'files');
const TARGET_FILE = path.join(DATA, 'sicherung.json');
const listDbs = (dir) => fs.readdirSync(dir).filter((f) => /^studycraft-[\w-]+\.db$/.test(f)).sort();

function outdated(names) {
  const safety = names.filter((f) => f.includes('-vor-wiederherstellung'));
  const auto = names.filter((f) => !f.includes('-manual') && !f.includes('-vor-wiederherstellung')).reverse();
  const keep = new Set([...auto.slice(0, 14), ...safety.slice(-10)]);
  const months = new Set();
  for (const f of auto) {
    const month = f.slice('studycraft-'.length, 'studycraft-'.length + 7);
    if (!months.has(month) && months.size < 12) { months.add(month); keep.add(f); }
  }
  return [...auto, ...safety].filter((f) => !keep.has(f));
}
function prune(dir) { for (const f of outdated(listDbs(dir))) fs.rmSync(path.join(dir, f), { force: true }); }

/** Copy what is missing in `to`; a half-written copy never gets the final name. */
async function copyMissing(from, to, names) {
  await fs.promises.mkdir(to, { recursive: true });
  const have = new Set(await fs.promises.readdir(to));
  for (const f of names) {
    if (have.has(f)) continue;
    const tmp = path.join(to, `.${f}.${process.pid}.tmp`);
    try { await fs.promises.copyFile(path.join(from, f), tmp); await fs.promises.rename(tmp, path.join(to, f)); }
    catch (e) { await fs.promises.rm(tmp, { force: true }).catch(() => {}); throw e; }
  }
}
const attachments = (dir) => { try { return fs.readdirSync(dir).filter((f) => /^[0-9a-f]{24}\.\w+$/.test(f)); } catch { return []; } };

const target = { dir: '', error: '', time: 0 };
try { target.dir = String(JSON.parse(fs.readFileSync(TARGET_FILE, 'utf8')).dir || ''); } catch { /* none set */ }
let copying = Promise.resolve();
/** Attachments into backups/files, then everything to the second place (e.g. a USB drive) if one is set. */
function copyBackups() {
  copying = copying.then(async () => {
    try { await copyMissing(FILES, BACKUP_FILES, attachments(FILES)); }
    catch (e) { console.error('Attachment backup failed:', e.message); }
    if (!target.dir) return;
    try {
      if (!fs.statSync(target.dir).isDirectory()) throw new Error('kein Ordner');
      const to = path.join(target.dir, 'StudyCraft-Sicherungen');
      const names = listDbs(BACKUPS);
      await copyMissing(BACKUPS, to, names);
      await copyMissing(BACKUP_FILES, path.join(to, 'files'), attachments(BACKUP_FILES));
      prune(to);
      target.error = ''; target.time = Date.now();
    } catch (e) { target.error = e.code === 'ENOENT' ? 'Ordner nicht gefunden. Ist das Laufwerk angeschlossen?' : e.message; }
  });
  return copying;
}
function targetInfo() {
  let sameDisk = false;
  try { sameDisk = !!target.dir && fs.statSync(target.dir).dev === fs.statSync(DATA).dev; } catch { /* not there right now */ }
  return { ...target, sameDisk };
}
async function setTarget(dir) {
  dir = String(dir ?? '').trim();
  const bad = (m) => Object.assign(new Error(m), { status: 400 });
  if (dir) {
    if (!path.isAbsolute(dir)) throw bad('Bitte den vollständigen Pfad angeben.');
    dir = path.resolve(dir);
    if (dir === DATA || dir.startsWith(DATA + path.sep)) throw bad('Bitte einen Ordner außerhalb des Datenordners wählen.');
    try { if (!fs.statSync(dir).isDirectory()) throw 0; fs.accessSync(dir, fs.constants.W_OK); }
    catch { throw bad('Dieser Ordner existiert nicht oder ist schreibgeschützt.'); }
  }
  Object.assign(target, { dir, error: '', time: 0 });
  fs.writeFileSync(TARGET_FILE, JSON.stringify({ dir }), { mode: 0o600 });
  await copyBackups();
  return targetInfo();
}

function backupNow(label = '') {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  let file = path.join(BACKUPS, `studycraft-${stamp}${label}.db`);
  for (let i = 2; fs.existsSync(file); i++) file = path.join(BACKUPS, `studycraft-${stamp}${label}-${i}.db`);
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  prune(BACKUPS);
  copyBackups();
  return file;
}
/** Replace all data with a backup. Saves the current state first; all-or-nothing. */
async function restoreBackup(name) {
  const tmp = path.join(DATA, `restore-${process.pid}-${Date.now()}.db`);
  fs.copyFileSync(path.join(BACKUPS, name), tmp); // copy first: the safety backup below may prune the source
  try {
    let healthy = false;
    try { const t = new DatabaseSync(tmp); try { healthy = t.prepare('PRAGMA quick_check').get()?.quick_check === 'ok' && !!t.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'nodes'").get(); } finally { t.close(); } } catch { /* not a database */ } // a cut-off file opens as an empty database: the table check catches that
    if (!healthy) throw new Error('Diese Sicherung ist beschädigt. Es wurde nichts geändert.');
    const safety = backupNow('-vor-wiederherstellung');
    db.exec(`ATTACH DATABASE '${tmp.replace(/'/g, "''")}' AS src`);
    try {
      db.exec('BEGIN');
      try {
        for (const t of ['nodes', 'cards', 'items', 'reviews', 'settings']) {
          db.exec(`DELETE FROM main.${t}`);
          const has = db.prepare(`SELECT 1 FROM src.sqlite_master WHERE type = 'table' AND name = ?`).get(t);
          if (has) db.exec(`INSERT INTO main.${t} SELECT * FROM src.${t}`);
        }
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    } finally { db.exec('DETACH DATABASE src'); }
    await copyMissing(BACKUP_FILES, FILES, attachments(BACKUP_FILES));
    return { ok: true, safety: path.basename(safety) };
  } finally { for (const x of ['', '-wal', '-shm']) fs.rmSync(tmp + x, { force: true }); }
}
function backupIfStale() {
  const last = Math.max(0, ...listDbs(BACKUPS).map((f) => fs.statSync(path.join(BACKUPS, f)).mtimeMs));
  if (Date.now() - last > 20 * 3600 * 1000) {
    try { backupNow(); } catch (e) { console.error('Backup failed:', e.message); }
  } else copyBackups();
}
backupIfStale();
setInterval(backupIfStale, 3600 * 1000).unref();

// ---- http ----
const MIME = { '.woff2':'font/woff2', '.ttf':'font/ttf',
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.json': 'application/json', '.ico': 'image/x-icon', '.pdf': 'application/pdf',
};
const UPLOAD_EXT = { 'application/octet-stream': '.bin', 'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp', 'image/svg+xml': '.svg' };

function send(res, status, body, headers = {}) {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  const buf = isObj ? Buffer.from(JSON.stringify(body)) : Buffer.from(body);
  res.writeHead(status, {
    'Content-Type': isObj ? 'application/json' : 'text/plain; charset=utf-8',
    'Content-Length': buf.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  });
  res.end(buf);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('Body too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJSON(req, limit) {
  if (!(req.headers['content-type'] || '').startsWith('application/json')) throw Object.assign(new Error('JSON required'), { status: 415 });
  return JSON.parse((await readBody(req, limit)).toString('utf8') || '{}');
}

function serveFile(res, baseDir, relPath, extraHeaders = {}) {
  const file = path.normalize(path.join(baseDir, relPath));
  if (!file.startsWith(baseDir + path.sep)) return send(res, 403, 'Forbidden');
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Not found');
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    });
    res.end(buf);
  });
}

// Only this machine may talk to the server: reject foreign Host headers (DNS rebinding)
// and cross-site requests (a web page elsewhere trying to POST to localhost).
function allowed(req) {
  const host = (req.headers.host || '').toLowerCase();
  const okHosts = [`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`];
  if (!okHosts.includes(host)) return false;
  const origin = req.headers.origin;
  if (origin && origin.toLowerCase() !== `http://${host}`) return false;
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return false;
  return true;
}

let PORT = args.port;

const LOCKED_PAGE = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Studymanabu</title>
<body style="font:16px sans-serif;max-width:34em;margin:15vh auto;padding:0 1em"><h1>Studymanabu is protected</h1>
<p>Open Studymanabu with its app icon. For the browser: <code>node server.js --open</code></p></body></html>`;

const handler = async (req, res) => {
  try {
    if (!allowed(req)) return send(res, 403, 'Forbidden');
    const url = new URL(req.url, `http://${req.headers.host}`);
    const p = decodeURIComponent(url.pathname);

    // Proves to the desktop app that this really is its Studymanabu, without revealing the key.
    if (req.method === 'GET' && p === '/api/hello') {
      const nonce = url.searchParams.get('nonce') || '';
      if (!/^[\w-]{16,100}$/.test(nonce)) return send(res, 400, { error: 'nonce missing' });
      return send(res, 200, { app: 'studycraft', proof: proofFor(nonce) });
    }
    if (req.method === 'GET' && p === '/login') {
      if (!useLoginCode(url.searchParams.get('code') || '')) return send(res, 401, LOCKED_PAGE, { 'Content-Type': 'text/html; charset=utf-8' });
      return send(res, 302, '', { Location: '/', 'Set-Cookie': `${COOKIE}=${TOKEN}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000`, 'Referrer-Policy': 'no-referrer' });
    }
    // Program files (js, css, icons) hold nothing private; everything else needs the key.
    if ((p === '/' || p === '/index.html') && !authed(req)) return send(res, 401, LOCKED_PAGE, { 'Content-Type': 'text/html; charset=utf-8' });
    if ((p.startsWith('/api/') || p.startsWith('/files/')) && !authed(req)) return send(res, 401, { error: 'Nicht angemeldet. Bitte Studymanabu neu öffnen.' });
    if (req.method === 'POST' && p === '/api/login-code') return send(res, 200, { code: newLoginCode() });

    if (req.method === 'GET' && p === '/api/all') return send(res, 200, readAll());

    if (req.method === 'POST' && p === '/api/ops') {
      if (!(req.headers['content-type'] || '').startsWith('application/json')) return send(res, 415, 'JSON required');
      const body = JSON.parse((await readBody(req, 64 * 1024 * 1024)).toString('utf8'));
      applyOps(body.ops);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && p === '/api/files') {
      const type = (req.headers['content-type'] || '').split(';')[0].trim();
      const ext = UPLOAD_EXT[type];
      if (!ext) return send(res, 415, 'Only PNG, JPEG, GIF, WebP or SVG images can be attached');
      const buf = await readBody(req, 25 * 1024 * 1024);
      const name = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 24) + ext;
      fs.writeFileSync(path.join(FILES, name), buf);
      return send(res, 200, { url: `/files/${name}` });
    }

    if (req.method === 'POST' && p === '/api/backup') return send(res, 200, { file: backupNow('-manual') });
    if (req.method === 'POST' && p === '/api/restore') {
      const { name } = await readJSON(req, 4096);
      if (typeof name !== 'string' || !/^studycraft-[\w-]+\.db$/.test(name) || !fs.existsSync(path.join(BACKUPS, name))) return send(res, 400, { error: 'Unbekannte Sicherung' });
      return send(res, 200, await restoreBackup(name));
    }
    if (req.method === 'GET' && p === '/api/backups') {
      const list = listDbs(BACKUPS).map((f) => {
        const st = fs.statSync(path.join(BACKUPS, f));
        return { name: f, size: st.size, time: st.mtimeMs, manual: f.includes('-manual') };
      }).sort((a, b) => b.time - a.time);
      const dbSize = fs.statSync(path.join(DATA, 'studycraft.db')).size;
      return send(res, 200, { backups: list, dbSize, target: targetInfo() });
    }
    if (req.method === 'POST' && p === '/api/backup-target') return send(res, 200, await setTarget((await readJSON(req, 8192)).dir));

    if (p === '/api/ai/config') {
      if (req.method === 'GET') return send(res, 200, await ai.config());
      if (req.method === 'POST') return send(res, 200, await ai.config(ai.setConfig(await readJSON(req, 64 * 1024))));
    }
    if (req.method === 'POST' && p === '/api/ai/chat') {
      return send(res, 200, await ai.chat(await readJSON(req, 16 * 1024 * 1024)));
    }

    if (req.method === 'GET' && p.startsWith('/files/')) {
      // Attachments are user content: never let them run scripts in the app's origin.
      return serveFile(res, FILES, p.slice('/files/'.length), { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
    }

    if (req.method === 'GET') {
      const rel = p === '/' ? 'index.html' : p.slice(1);
      return serveFile(res, PUBLIC, rel, {
        'Content-Security-Policy': rel === 'arena/index.html' ? "default-src 'self'; script-src 'self' 'sha256-qwOiA77862oGbWRbIx2DeXMtybZ621IPm8cs9d9JSJk=' 'sha256-AusUBV+eKvnu0igjJKMvMLm1acCODmQegFAXGtoDuUM='; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'self'; object-src 'none'; base-uri 'none'" : "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      });
    }
    send(res, 405, 'Method not allowed');
  } catch (e) {
    send(res, e.status || 400, { error: e.message });
  }
};
const server = http.createServer(handler);
const server6 = http.createServer(handler);

/** Is the program on our port this user's Studymanabu? Only then may it be given the key. */
async function isOurs(url) {
  const nonce = crypto.randomBytes(24).toString('base64url');
  try {
    const r = await fetch(`${url}/api/hello?nonce=${nonce}`, { redirect: 'error', signal: AbortSignal.timeout(4000) });
    return r.ok && sameText((await r.json()).proof, proofFor(nonce));
  } catch { return false; }
}
function portTaken() {
  console.error(`Port ${PORT} is used by another program. Start with --port <other>.`);
  process.exit(2);
}

server.on('error', async (e) => {
  if (e.code !== 'EADDRINUSE') throw e;
  // started again from the app menu while already running: just show the running instance
  const url = `http://localhost:${PORT}`;
  if (!(await isOurs(url))) return portTaken();
  console.log(`Studymanabu is already running at ${url}`);
  tellParent();
  if (args.open) {
    const r = await fetch(url + '/api/login-code', { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` } });
    openBrowser(`${url}/login?code=${(await r.json()).code}`, args.app);
  }
  setTimeout(() => process.exit(0), 300);
});

server.listen(PORT, '127.0.0.1', () => {
  PORT = server.address().port;
  const ready = () => {
    const url = `http://localhost:${PORT}`;
    console.log(`Studymanabu ${VERSION} is running at ${url}`);
    console.log(`Data folder: ${DATA}`);
    tellParent();
    if (args.open) openBrowser(`${url}/login?code=${newLoginCode()}`, args.app);
  };
  // "localhost" may also mean ::1. Hold that address too, so nobody else can pose as Studymanabu there.
  server6.once('error', (e) => { if (e.code === 'EADDRINUSE') portTaken(); else ready(); });
  server6.listen(PORT, '::1', ready);
});

/** A Chromium-based browser that supports --app windows, or null. */
function appBrowser() {
  const exists = (p) => { try { return p && fs.statSync(p).isFile(); } catch { return false; } };
  if (process.platform === 'win32') {
    const roots = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean);
    const rels = [['Microsoft', 'Edge', 'Application', 'msedge.exe'], ['Google', 'Chrome', 'Application', 'chrome.exe'], ['Chromium', 'Application', 'chrome.exe'], ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe']];
    for (const rel of rels) {
      for (const r of roots) { const p = path.join(r, ...rel); if (exists(p)) return p; }
    }
    return null;
  }
  if (process.platform === 'darwin') {
    for (const p of ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium']) if (exists(p)) return p;
    return null;
  }
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    for (const name of ['chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable', 'microsoft-edge', 'microsoft-edge-stable', 'brave-browser']) {
      if (exists(path.join(dir, name))) return path.join(dir, name);
    }
  }
  return null;
}

function openBrowser(url, appWindow = false) {
  // windowsHide only for the cmd helper: on a GUI browser it could start the window hidden
  const run = (cmd, argv) => { try { spawn(cmd, argv, { stdio: 'ignore', detached: true, windowsHide: cmd === 'cmd' }).on('error', () => {}).unref(); return true; } catch { return false; } };
  if (appWindow) {
    const b = appBrowser();
    if (b && run(b, [`--app=${url}`, '--new-window'])) return;
  }
  if (process.platform === 'win32') run('cmd', ['/c', 'start', '', url]);
  else if (process.platform === 'darwin') run('open', [url]);
  else run('xdg-open', [url]);
}

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { server.close(); server6.close(); try { db.close(); } catch { /* already closed */ } process.exit(0); });
}
