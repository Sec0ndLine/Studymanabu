// The way from the interface to the data. In the app it is a direct call into its Rust core, in a browser
// (and with Electron) it is the local server. Both answer alike, so nobody else needs to know the difference.
import { t as _t, lang } from './i18n.js';
const core = globalThis.__TAURI_INTERNALS__;
export const inApp = !!core;

/** The core explains problems in German. This says them in the chosen language; unknown texts stay as they are. */
export function coreText(text) {
  const s = String(text ?? '');
  if (lang() !== 'en') return s;
  for (const [is, en] of CORE) { const m = s.match(is); if (m) return en(m); }
  return _t(s);
}
const CORE = [
  [/^Für (.+) fehlt ein API-Schlüssel/, (m) => `No API key for ${m[1]} (Settings → AI).`],
  [/^KI-Server nicht erreichbar \((.*?)\): (.*)$/s, (m) => `Can’t reach the AI server (${m[1]}): ${m[2] === 'Weiterleitung' ? 'it redirects elsewhere' : m[2]}`],
  [/^KI-Fehler (\d+): (.*)$/s, (m) => `AI error ${m[1]}: ${m[2]}`],
  [/^Die KI hat diese Anfrage abgelehnt\.(.*)$/s, (m) => 'The AI declined this request.' + m[1]],
];
/** Every answer with an error passes here, so its text is translated in one place. */
async function inMyLanguage(r) {
  if (r.ok || lang() !== 'en' || !(r.headers.get('content-type') || '').includes('json')) return r;
  const data = await r.json().catch(() => ({}));
  data.error = coreText(data.error);
  return new Response(JSON.stringify(data), { status: r.status, headers: { 'Content-Type': 'application/json' } });
}

/** Like fetch, for addresses under /api/. */
export async function api(path, { method = 'GET', headers = {}, body } = {}) {
  if (!core) return inMyLanguage(await fetch(path, { method, headers, body }));
  const type = headers['Content-Type'] || '';
  const raw = body == null ? new Uint8Array() : typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(await new Response(body).arrayBuffer());
  const answer = new Uint8Array(await core.invoke('kern', raw, { headers: { 'x-path': path, 'x-method': method, 'x-type': type } }));
  return inMyLanguage(new Response(answer.subarray(2), { status: answer[0] * 256 + answer[1], headers: { 'Content-Type': 'application/json' } }));
}

/** Opens a web or mail address in the normal browser. */
export function openOutside(url) {
  if (core) core.invoke('draussen', { url }).catch(() => {});
  else window.open(url, '_blank', 'noopener');
}

/** Saves a file for the user. In the app it goes to the downloads folder; returns the place, or '' in a browser. */
export async function saveFile(name, blob) {
  if (core) return core.invoke('ablegen', new Uint8Array(await blob.arrayBuffer()), { headers: { 'x-name': encodeURIComponent(name) } });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return '';
}

/** The app asks before it closes, so the last words are saved. `save` returns true when nothing is left to do. */
export function onClose(save) {
  if (!core) return;
  globalThis.studycraftClose = async () => {
    window.dispatchEvent(new Event('pagehide'));
    if (await save()) core.invoke('fertig');
    else core.invoke('warten');
  };
  // Links leave the app, whoever wrote them.
  addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]');
    if (a && /^(https?:|mailto:)/i.test(a.getAttribute('href'))) { e.preventDefault(); openOutside(a.href); }
  }, true);
}
