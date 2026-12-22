#!/usr/bin/env node
// Looks for private things before they become public: node werkzeuge/privat-pruefen.mjs [--dateien]
// Checks tracked and new files, picture metadata and the whole git history (contents, file names, authors, messages).
//   --dateien        only the files as they are now, without the history
//   PRIVAT_WOERTER   optional: your own words, separated by commas. Never write them into this file.
// A finding names the place and the kind, never the text itself, because this output may be public too.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..'), HISTORY = !process.argv.includes('--dateien');
/** Commits of people who chose to show their own address. Full hashes only, never the address. */
const ACCEPTED = new Set([]);
/** Licence texts name their authors, that has to stay. */
const CREDITS = /(^|\/)(LIZENZEN-RUST\.txt|[^/]*LICENSE[^/]*|Cargo\.lock|package-lock\.json)$/;

const harmless = (mail) => /^(git|noreply|no-reply)@|@(users\.noreply\.github\.com|([\w-]+\.)*example(\.\w+)?|.*\.(invalid|test|example|localhost))$/i.test(mail);
const KINDS = [
  ['email address', /[\w.+-]+@(?:[a-z\d-]+\.)+[a-z]{2,}(?![\w-])/gi, (m, file) => !harmless(m) && !CREDITS.test(file) && !/@\dx\.\w+$/.test(m)],
  ['home folder', /(?:\/home\/|\/Users\/|[A-Z]:\\+Users\\+)[A-Za-z\d][\w.-]*/g, (m) => !/[/\\](user|name|you|runner|Public|Default)$/.test(m)],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY/g],
  ['token', /\b(?:gh[pousr]_[A-Za-z\d]{30,}|github_pat_\w{30,}|glpat-[\w-]{20,}|sk-(?:ant-|proj-)?[\w-]{32,}|AIza[\w-]{35}|AKIA[A-Z\d]{16}|xox[abprs]-[\w-]{20,})/g],
  ['address in a local network', /\b(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}\b/g, (m, file) => !CREDITS.test(file)],
];
const words = (process.env.PRIVAT_WOERTER || '').split(',').map((w) => w.trim()).filter(Boolean);
if (words.length) KINDS.push(['private word', new RegExp(`(?<![\\p{L}\\d])(?:${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\d])`, 'giu')]);
const BAD_FILE = /(^|\/)(server\.token|ai\.json|sicherung\.json|\.env[^/]*|id_(rsa|ed25519|ecdsa)[^/]*|[^/]+\.(db|db-wal|db-shm|sqlite3?|pem|key|p12|pfx|kdbx))$/i;

/** All findings in one text: [[kind, line]]. */
function inText(text, file) {
  const out = [];
  for (const [kind, re, real] of KINDS) for (const m of text.matchAll(re)) if (!real || real(m[0], file)) out.push([kind, text.slice(0, m.index).split('\n').length]);
  return out;
}
/** Names of the parts of a picture that hold metadata. Colour profiles and sizes tell nothing. */
function inPicture(b) {
  const out = [];
  if (b.length > 8 && b.readUInt32BE(0) === 0x89504e47) for (let i = 8; i + 8 <= b.length; i += 12 + b.readUInt32BE(i)) { const t = b.toString('latin1', i + 4, i + 8); if (['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(t)) out.push(t); }
  else if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') for (let i = 12; i + 8 <= b.length;) { const t = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4); if (['EXIF', 'XMP '].includes(t)) out.push(t.trim()); i += 8 + n + (n & 1); }
  else if (b.length > 4 && b.readUInt16BE(0) === 0xffd8) for (let i = 2; i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda; i += 2 + b.readUInt16BE(i + 2)) { if ([0xe1, 0xed, 0xfe].includes(b[i + 1])) out.push('segment ' + b[i + 1].toString(16)); }
  else if (/^GIF8/.test(b.toString('latin1', 0, 4)) && b.includes(Buffer.from([0x21, 0xfe]))) out.push('comment');
  return out;
}
function inFile(b, file) {
  const out = inPicture(b).map((t) => ['picture metadata ' + t, 0]);
  // latin1 keeps every byte, so paths inside binary files are found as well; for binaries an address needs a second look by eye.
  const binary = b.subarray(0, 8000).includes(0);
  return out.concat(inText(b.toString(binary ? 'latin1' : 'utf8'), file).filter(([k]) => !binary || !['email address', 'address in a local network', 'private word'].includes(k)));
}

// The check checks itself first: a pattern that finds nothing would look like good news.
const samples = { 'email address': 'jane' + '@' + 'mail.org', 'home folder': '/ho' + 'me/jane/x', 'private key': '-----BEGIN ' + 'PRIVATE KEY', token: 'ghp' + '_' + 'a'.repeat(36), 'address in a local network': '192.' + '168.0.7', 'private word': words[0] };
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 1]), Buffer.from('tEXtx0000')]);
for (const [kind] of KINDS) if (!inText('a\n' + samples[kind], 'x').some(([k, line]) => k === kind && line === 2)) { console.error('Self-test failed: ' + kind); process.exit(2); }
if (inText('noreply' + '@' + 'x.org a' + '@' + 'example.com', 'x').length || inPicture(png)[0] !== 'tEXt') { console.error('Self-test failed'); process.exit(2); }

const git = (args, input) => {
  const r = spawnSync('git', ['-C', ROOT, ...args], { input, maxBuffer: 2 ** 31 - 1 });
  if (r.status !== 0) { console.error(`git ${args[0]}: ${r.stderr}`); process.exit(2); }
  return r.stdout;
};
const found = new Set(), say = (where, list) => { for (const [kind, line] of list) found.add(`${where}${line ? ':' + line : ''}  ${kind}`); };

const files = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']).toString().split('\0').filter((f) => f && fs.existsSync(path.join(ROOT, f)));
for (const f of files) { if (BAD_FILE.test(f)) say(f, [['file that must stay private', 0]]); say(f, inFile(fs.readFileSync(path.join(ROOT, f)), f)); }

let blobs = 0, commits = 0;
if (HISTORY) {
  if (git(['rev-parse', '--is-shallow-repository']).toString().trim() === 'true') { console.error('The history is incomplete here. Use a full clone or --dateien.'); process.exit(2); }
  const names = new Map();
  for (const l of git(['rev-list', '--objects', '--all']).toString().split('\n')) { const i = l.indexOf(' '); if (i > 0 && l.length > i + 1) names.set(l.slice(0, i), l.slice(i + 1)); }
  const raw = git(['cat-file', '--batch'], [...names.keys()].join('\n') + '\n');
  for (let i = 0; i < raw.length;) {
    const end = raw.indexOf(10, i), [id, type, size] = raw.toString('utf8', i, end).split(' '), body = raw.subarray(end + 1, end + 1 + Number(size)); i = end + 2 + Number(size);
    if (type !== 'blob') continue;
    blobs++; const name = names.get(id), where = `history ${id.slice(0, 10)} ${name}`;
    if (BAD_FILE.test(name)) say(where, [['file that must stay private', 0]]);
    say(where, inFile(body, name));
  }
  for (const c of git(['log', '--all', '--format=%H%x00%an%x00%ae%x00%cn%x00%ce%x00%B%x01']).toString().split('\x01')) {
    const [id, an, ae, cn, ce, text] = c.trim().split('\0'); if (!id) continue; commits++;
    if (!ACCEPTED.has(id)) { for (const m of new Set([ae, ce])) if (!harmless(m)) say(`commit ${id.slice(0, 10)}`, [['author with a real email address', 0]]); say(`commit ${id.slice(0, 10)} author`, inText(`${an}\n${cn}`, '')); say(`commit ${id.slice(0, 10)} message`, inText(text || '', '')); }
  }
  say('tag text', inText(git(['for-each-ref', 'refs/tags', '--format=%(taggername) %(taggeremail) %(contents)']).toString(), ''));
}
console.log(`Checked: ${files.length} files` + (HISTORY ? `, ${blobs} older contents, ${commits} commits` : ', without the history') + (words.length ? `, ${words.length} private words` : ''));
if (found.size) { console.error(`${found.size} finding(s):`); for (const f of [...found].sort()) console.error('  ✗ ' + f); process.exit(1); }
console.log('Nothing private found.');
