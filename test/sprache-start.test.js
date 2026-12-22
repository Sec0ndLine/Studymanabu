// Mit welcher Sprache die App beginnt: Neue auf Englisch, wer schon da ist und nie gewählt hat, bleibt bei Deutsch.
// Läuft gegen den echten Server mit einem leeren Datenordner, auch das Zurückholen einer alten Sicherung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
delete globalThis.BroadcastChannel;
const web = globalThis.fetch;
const S = await import('../public/js/store.js');
const { begin, chooseLanguage } = await import('../public/js/start.js');
const { lang, t, EN } = await import('../public/js/i18n.js');
const { migrate } = await import('../public/js/decks.js');

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
async function server() {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'mb-lang-'));
  const proc = spawn(process.execPath, [path.join(ROOT, 'server.js'), '--port', '0', '--data', data], { stdio: ['ignore', 'pipe', 'inherit'] });
  const url = await new Promise((done, lost) => { let out = ''; proc.stdout.on('data', (d) => { out += d; const m = /running at (http:\/\/\S+)/.exec(out); if (m) done(m[1]); }); proc.on('exit', () => lost(new Error(out))); });
  const token = fs.readFileSync(path.join(data, 'server.token'), 'utf8');
  globalThis.fetch = (p, o = {}) => web(url + p, { ...o, headers: { Authorization: `Bearer ${token}`, ...o.headers } });
  const post = async (p, body) => (await fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();
  return { post, stop: () => { proc.removeAllListeners('exit'); proc.kill(); } };
}
/** Die App neu öffnen: alles vergessen, vom Server laden, Startregel anwenden. */
async function open() {
  await S.flush();
  for (const m of [S.nodes, S.cards, S.items]) m.clear();
  S.reviews.length = 0; for (const k of Object.keys(S.settings)) delete S.settings[k];
  await S.load();
  const fresh = begin(); migrate(); await S.flush();
  return fresh;
}
const all = () => [...S.nodes.values()].map((n) => n.text);
const wipe = (post) => post('/api/ops', { ops: [...[...S.nodes.keys()].map((id) => ({ t: 'n', id, v: null })), ...[...S.items.keys()].map((id) => ({ t: 'i', id, v: null }))] });

test('Startsprache: leer, schon benutzt, selbst gewählt, alte Sicherung', async () => {
  const s = await server();
  try {
    assert.equal(await open(), true); assert.equal(lang(), 'en');
    assert.ok(all().includes('Welcome to Studymanabu') && all().includes('My study canvas'));
    assert.ok([...S.nodes.values()].some((n) => n.text.includes('[[My study canvas]]')), 'der Verweis im Beispiel trifft den Titel');
    assert.equal(await open(), false, 'beim zweiten Mal ist nichts mehr neu'); assert.equal(lang(), 'en');

    // Wer die App schon benutzt und nie eine Sprache gewählt hat
    await wipe(s.post);
    await s.post('/api/ops', { ops: [{ t: 's', k: 'lang', v: null }, { t: 'n', id: 'alt', v: { id: 'alt', parent: null, pos: 1, text: 'Lernjournal · 1.2.2026' } }] });
    assert.equal(await open(), false); assert.equal(lang(), 'de'); assert.deepEqual(all(), ['Lernjournal · 1.2.2026']);
    const { file } = await s.post('/api/backup', {});

    // … auch wenn gerade alle Notizen gelöscht sind
    await wipe(s.post);
    assert.equal(await open(), false); assert.equal(lang(), 'de'); assert.deepEqual(all(), []);

    // Selbst gewählt gilt immer
    await s.post('/api/ops', { ops: [{ t: 's', k: 'lang', v: 'en' }] });
    await open(); assert.equal(lang(), 'en');

    // Alte Sicherung ohne Sprache auf einem englischen Stand: wieder Deutsch, Texte unverändert
    assert.equal((await s.post('/api/restore', { name: path.basename(file) })).ok, true);
    assert.equal(await open(), false); assert.equal(lang(), 'de'); assert.deepEqual(all(), ['Lernjournal · 1.2.2026']);

    // Jemand hat schon gewählt, bevor es Notizen gab
    await wipe(s.post);
    await s.post('/api/ops', { ops: [{ t: 's', k: 'seeded', v: null }, { t: 's', k: 'lang', v: 'de' }] });
    assert.equal(await open(), true); assert.equal(lang(), 'de'); assert.ok(all().includes('Willkommen bei Studymanabu'));
  } finally { await S.flush(); s.stop(); }
});

test('Beim ersten Start wechseln: unberührte Beispiele ziehen mit um, eigene Texte nie', async () => {
  const s = await server();
  try {
    await open();
    const mine = [...S.nodes.values()].find((n) => n.text === t('Photosynthese')), before = S.nodes.size;
    S.putNode(mine.id, { text: 'My own title' });
    chooseLanguage('de');
    assert.equal(lang(), 'de'); assert.equal(S.nodes.size, before);
    const left = new Set(Object.values(EN));
    assert.deepEqual(all().filter((x) => left.has(x) && !Object.hasOwn(EN, x)), [], 'kein Beispiel bleibt englisch');
    assert.ok(all().includes('My own title') && all().includes('Mein Lern-Canvas'));
    assert.ok([...S.items.values()].some((it) => it.title === 'Biologie'));
    chooseLanguage('en');
    assert.ok(all().includes('Welcome to Studymanabu') && all().includes('My own title'));
  } finally { await S.flush(); s.stop(); }
});
