#!/usr/bin/env node
// Makes every picture of the project page again: node werkzeuge/bilder/erzeugen.mjs
// Needs Node.js 22.13+, playwright-core, Chrome or Chromium, and ffmpeg. See README.md next to this file.

import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

process.env.TZ = 'UTC'; // nothing in the pictures tells where they were made
const { fill, NOW } = await import('./daten.mjs');
const { STILLS, CLIPS } = await import('./ansichten.mjs');

const HERE = import.meta.dirname, ROOT = path.resolve(HERE, '../..'), OUT = path.resolve(process.env.BILDER_ZIEL || path.join(ROOT, 'docs/bilder'));
const only = process.argv.slice(2), wanted = (name) => !only.length || only.includes(name);
const SIZE = { width: 1360, height: 850 }, CLIP = { width: 1120, height: 760 }, FPS = 20, MB = 1024 * 1024;
const problems = [], notes = [], wait = (ms) => new Promise((r) => setTimeout(r, ms));

function program(env, names) {
  if (process.env[env]) return process.env[env];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) for (const n of names) { const p = path.join(dir, n); if (fs.existsSync(p)) return p; }
  console.error(`Not found: ${names[0]}. Set ${env} to its full path.`); process.exit(2);
}
async function playwright() {
  const at = process.env.BILDER_PLAYWRIGHT;
  for (const name of at ? [path.resolve(at)] : ['playwright-core', 'playwright']) {
    try { const m = await import(at ? pathToFileURL(createRequire(import.meta.url).resolve(name)).href : name); return m.chromium || m.default.chromium; } catch (e) { if (at) console.error(e.message); }
  }
  console.error('playwright-core not found. Set BILDER_PLAYWRIGHT to its folder.'); process.exit(2);
}
const CHROME = program('BILDER_CHROME', ['google-chrome', 'chromium', 'chromium-browser', 'google-chrome-stable']), FFMPEG = program('BILDER_FFMPEG', ['ffmpeg']);
const chromium = await playwright();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'studymanabu-bilder-'));

/** ffmpeg without any metadata in the result. */
function ffmpeg(args, out) {
  const r = spawnSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args, '-map_metadata', '-1', '-fflags', '+bitexact', out], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('ffmpeg: ' + r.stderr.trim());
}
/** The finished file replaces the old one only when it is complete and small enough. */
function deliver(file, name, limit) {
  const size = fs.statSync(file).size;
  if (!size) throw new Error('empty file');
  if (size > limit) throw new Error(`${(size / MB).toFixed(1)} MB is too large`);
  fs.mkdirSync(OUT, { recursive: true }); fs.copyFileSync(file, path.join(OUT, name));
  console.log(`  ${name}  ${Math.round(size / 1024)} KB`);
}

const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
let server = null, sample = '';
/** A server of its own with a fresh copy of the example data. It never touches the data of an installed app. */
async function start(label) {
  const data = path.join(tmp, 'daten-' + label), port = Number(process.env.BILDER_PORT) || await freePort();
  if (sample) fs.cpSync(sample, data, { recursive: true }); else fs.mkdirSync(data);
  server = spawn(process.execPath, [path.join(ROOT, 'server.js'), '--port', String(port), '--data', data], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, bad) => { server.stdout.on('data', (d) => /running at/.test(d) && ok()); server.once('exit', (c) => bad(new Error('The server ended with code ' + c))); });
  const token = fs.readFileSync(path.join(data, 'server.token'), 'utf8').trim(), base = `http://localhost:${port}`, headers = { Authorization: 'Bearer ' + token };
  return { base, headers, cookie: { name: 'studycraft_sitzung', value: token, url: base }, set: async (o) => {
    const r = await fetch(base + '/api/ops', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ ops: Object.entries(o).map(([k, v]) => ({ t: 's', k, v })) }) });
    if (!r.ok) throw new Error('settings: ' + r.status);
  } };
}
const stop = () => new Promise((ok) => { const s = server; server = null; if (!s || s.exitCode !== null) return ok(); s.once('exit', ok); s.kill(); });

const GERMAN = /[äöüÄÖÜß„]|\b(nichts|richtig|und|oder|nicht|der|die|das|ein|eine|dein|deine|mit|für|noch|Karten|Stapel|Heute|Lernen|Pause machen)\b/;
/** Opens a view in a fresh page and makes sure that it shows what it should. */
async function open(browser, web, view, theme, size, scale, reducedMotion) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: scale, colorScheme: theme, reducedMotion, locale: 'en-GB', timezoneId: 'UTC' });
  await context.addCookies([web.cookie]);
  await context.addInitScript((now) => { const D = Date, off = now - D.now(); globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + off])); } static now() { return D.now() + off; } }; }, NOW);
  // Messages come and go, they do not belong in a picture.
  await context.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.toasts,.toast,[class*="ach-toast"],.ach-pop{display:none!important}'; document.head.append(s); }));
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`${view.name} (${theme}): error in the app: ${e.message}`));
  await web.set({ theme, pauseOn: false, pauseState: null, ...view.settings?.() });
  await page.goto(web.base + '/' + view.open, { waitUntil: 'load' });
  if (new URL(page.url()).hash !== view.open) throw new Error('the address was changed to ' + page.url());
  await view.before?.(page);
  for (const what of view.expect) {
    const el = typeof what === 'string' ? page.locator(what) : page.locator('main').getByText(what.text);
    await el.first().waitFor({ state: 'visible', timeout: 8000 }).catch(() => { throw new Error('missing in the view: ' + (what.text || what)); });
  }
  if (await page.locator('dialog[open], .modal-back').count()) throw new Error('a window covers the view');
  await page.evaluate(() => document.fonts.ready); await wait(500);
  await (view.act || view.ready)?.(page);
  await wait(300);
  const left = (await page.locator('body').innerText()).split('\n').map((s) => s.trim()).filter((s) => GERMAN.test(s));
  if (theme === 'light' && left.length) notes.push(`${view.name}: still German: ${[...new Set(left)].slice(0, 8).join(' | ')}`);
  return page;
}

const shots = {};
async function still(browser, web, view, theme) {
  const page = await open(browser, web, view, theme, SIZE, 2, 'reduce');
  const png = path.join(tmp, `${view.name}-${theme}.png`);
  await page.screenshot({ path: png }); await page.context().close();
  shots[`${view.name}-${theme}`] = png;
  const webp = png.replace(/png$/, 'webp'); ffmpeg(['-i', png, '-c:v', 'libwebp', '-quality', '86', '-compression_level', '6'], webp);
  deliver(webp, path.basename(webp), MB);
}
async function clip(browser, web, view, theme) {
  const page = await open(browser, web, view, theme, CLIP, 1, 'no-preference');
  const dir = path.join(tmp, `${view.name}-${theme}`), cdp = await page.context().newCDPSession(page), frames = []; fs.mkdirSync(dir);
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const f = path.join(dir, String(frames.length).padStart(5, '0') + '.png'); fs.writeFileSync(f, Buffer.from(data, 'base64')); frames.push([f, metadata.timestamp]);
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await view.play(page);
  await cdp.send('Page.stopScreencast'); await page.context().close();
  if (frames.length < 10) throw new Error(`only ${frames.length} frames were recorded`);
  // Frames come whenever something moved, so each one is shown for as long as it really lasted.
  const list = frames.map(([f, t], i) => `file '${f}'\nduration ${Math.max(.001, (frames[i + 1]?.[1] ?? t + 1.2) - t).toFixed(4)}`).join('\n') + `\nfile '${frames.at(-1)[0]}'\n`;
  fs.writeFileSync(path.join(dir, 'list.txt'), list);
  const base = path.join(tmp, `${view.name}-${theme}`);
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', `fps=${FPS}`, '-c:v', 'libwebp_anim', '-quality', '84', '-compression_level', '6', '-loop', '0'], base + '.webp');
  ffmpeg(['-i', frames[0][0], '-frames:v', '1', '-c:v', 'libwebp', '-quality', '86'], base + '-still.webp');
  deliver(base + '.webp', path.basename(base) + '.webp', 5 * MB); deliver(base + '-still.webp', path.basename(base) + '-still.webp', MB);
}

/** Title picture and social preview are put together from real screenshots. */
async function compose(browser, file, name, theme, parts, size, scale, limit) {
  const uri = (f, type) => `data:${type};base64,` + fs.readFileSync(f).toString('base64');
  let html = fs.readFileSync(path.join(HERE, file), 'utf8').replaceAll('{{theme}}', theme).replaceAll('{{icon}}', uri(path.join(ROOT, 'public/icon-512.png'), 'image/png'));
  for (const p of parts) {
    if (!shots[`${p}-${theme}`]) throw new Error(`needs the picture ${p}-${theme}, run it without a selection`);
    html = html.replaceAll(`{{${p}}}`, uri(shots[`${p}-${theme}`], 'image/png'));
  }
  const page = await browser.newPage({ viewport: size, deviceScaleFactor: scale }); await page.setContent(html, { waitUntil: 'load' }); await page.evaluate(() => document.fonts.ready);
  const png = path.join(tmp, 'c-' + name + '.png'), out = path.join(tmp, name); await page.screenshot({ path: png, omitBackground: true }); await page.close();
  if (name.endsWith('.webp')) ffmpeg(['-i', png, '-c:v', 'libwebp', '-quality', '88', '-pix_fmt', 'yuva420p'], out); else ffmpeg(['-i', png], out);
  deliver(out, name, limit);
}

const attempt = async (name, run) => { if (!wanted(name.split(' ')[0])) return; try { await run(); } catch (e) { problems.push(`${name}: ${e.message.split('\n')[0]}`); } };
const browser = await chromium.launch({ executablePath: CHROME, headless: true });
try {
  await fill(await start('muster')); await stop(); sample = path.join(tmp, 'daten-muster');
  for (const theme of ['light', 'dark']) {
    console.log(theme);
    let web = await start(theme);
    const needed = wanted('hero') || wanted('social-preview') ? ['canvas', 'review'] : [];
    for (const v of STILLS) if (wanted(v.name) || needed.includes(v.name)) await still(browser, web, v, theme).catch((e) => problems.push(`${v.name} (${theme}): ${e.message.split('\n')[0]}`));
    await stop();
    for (const v of CLIPS) await attempt(`${v.name} (${theme})`, async () => { try { web = await start(`${v.name}-${theme}`); await clip(browser, web, v, theme); } finally { await stop(); } });
    await attempt(`hero (${theme})`, () => compose(browser, 'titel.html', `hero-${theme}.webp`, theme, ['canvas', 'review'], { width: 1280, height: 760 }, 2, MB));
  }
  await attempt('social-preview', () => compose(browser, 'vorschau.html', 'social-preview.png', 'light', ['canvas', 'review'], { width: 1280, height: 640 }, 1, MB));
} finally { await browser.close(); await stop(); fs.rmSync(tmp, { recursive: true, force: true }); }

for (const n of notes) console.log('Note  ' + n);
if (problems.length) {
  console.error(`\n${problems.length} problem(s). The old pictures of these views were kept:`); for (const p of [...new Set(problems)]) console.error('  ✗ ' + p);
  process.exit(1);
}
console.log('All pictures are done: ' + path.relative(process.cwd(), OUT));
process.exit(0);
