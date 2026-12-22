// Server-side AI gateway. The browser sends provider-neutral messages; this module
// talks to the configured provider and returns a provider-neutral answer.
//
//   anthropic          Claude Messages API (raw HTTP: Studymanabu has no npm dependencies)
//   openai-compatible  OpenAI, Google Gemini (OpenAI endpoint), Ollama, LM Studio, OpenRouter ...
//
// The API key is stored in <data>/ai.json and never sent to the browser.
//
// Neutral message format:
//   { role: 'user', text }
//   { role: 'assistant', text, toolCalls: [{ id, name, input }], raw?: { provider, content } }
//   { role: 'tool', results: [{ id, content, isError? }] }

import fs from 'node:fs';
import dgram from 'node:dgram';
import net from 'node:net';
import path from 'node:path';

export const PRESETS = {
  anthropic: { label: 'Anthropic (Claude)', kind: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-opus-5-5', needsKey: true },
  openai: { label: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1', model: '', needsKey: true },
  google: { label: 'Google Gemini', kind: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: '', needsKey: true },
  ollama: { label: 'Ollama (lokal, offline)', kind: 'openai', baseUrl: 'http://127.0.0.1:11434/v1', model: '', needsKey: false },
  custom: { label: 'Eigener OpenAI-kompatibler Server', kind: 'openai', baseUrl: 'http://127.0.0.1:1234/v1', model: '', needsKey: false },
};

export function createAI(dataDir) {
  const file = path.join(dataDir, 'ai.json');
  const load = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { enabled: true, provider: 'anthropic', model: PRESETS.anthropic.model, baseUrl: '', keys: {} }; } };
  const save = (cfg) => { fs.writeFileSync(file, JSON.stringify(cfg, null, 2), { mode: 0o600 }); };

  // Ein Schlüssel gehört zu der Adresse, für die er eingegeben wurde. Zeigt die Server-Adresse
  // später woandershin, wird er nicht mitgeschickt.
  const originOf = (url) => { try { return new URL(url).origin; } catch { return ''; } };
  /** Does the configured model run on this computer? Then notes never leave it. */
  async function isLocal(c) {
    if (/[-:]cloud$/i.test(c.model || '')) return false; // Ollama passes these on to its online service
    let host = '';
    try { host = new URL(c.baseUrl || PRESETS[c.provider]?.baseUrl).hostname.replace(/^\[|\]$/g, ''); } catch { return false; }
    return host === 'localhost' || (net.isIP(host) !== 0 && ownAddress(host));
  }
  const currentOrigin = (c) => originOf(c.baseUrl || PRESETS[c.provider]?.baseUrl);
  /** Ältere ai.json ohne keyHosts: gespeicherte Schlüssel einmalig ihrer bisherigen Adresse zuordnen. */
  function stampOldKeys(c) {
    c.keyHosts = c.keyHosts || {};
    for (const p of Object.keys(c.keys || {})) {
      if (!c.keyHosts[p]) c.keyHosts[p] = p === c.provider ? currentOrigin(c) : originOf(PRESETS[p]?.baseUrl);
    }
    return c;
  }

  function publicConfig() {
    const c = load();
    const p = PRESETS[c.provider] || PRESETS.anthropic;
    return {
      enabled: c.enabled !== false,
      provider: c.provider,
      model: c.model || p.model,
      baseUrl: c.baseUrl || p.baseUrl,
      hasKey: !!keyFor(c),
      keyElsewhere: !!(c.keys || {})[c.provider] && !keyFor(c),
      ready: isReady(c),
      presets: Object.fromEntries(Object.entries(PRESETS).map(([k, v]) => [k, { label: v.label, baseUrl: v.baseUrl, model: v.model, needsKey: v.needsKey }])),
    };
  }
  function keyFor(c) {
    const k = (c.keys || {})[c.provider];
    if (k) return stampOldKeys(c).keyHosts[c.provider] === currentOrigin(c) ? k : '';
    if (currentOrigin(c) !== originOf(PRESETS[c.provider]?.baseUrl)) return '';
    if (c.provider === 'anthropic') return process.env.ANTHROPIC_API_KEY || '';
    if (c.provider === 'openai') return process.env.OPENAI_API_KEY || '';
    if (c.provider === 'google') return process.env.GEMINI_API_KEY || '';
    return '';
  }
  function isReady(c) {
    const p = PRESETS[c.provider];
    if (!p || c.enabled === false) return false;
    if (!(c.model || p.model)) return false;
    return !p.needsKey || !!keyFor(c);
  }

  function setConfig(patch) {
    const c = stampOldKeys(load());
    if ('enabled' in patch) c.enabled = !!patch.enabled;
    if (patch.provider && PRESETS[patch.provider]) {
      if (patch.provider !== c.provider) { c.provider = patch.provider; c.model = PRESETS[patch.provider].model; c.baseUrl = ''; }
    }
    if (typeof patch.model === 'string') c.model = patch.model.trim();
    if (typeof patch.baseUrl === 'string') {
      const next = patch.baseUrl.trim().replace(/\/+$/, '');
      if (next && !/^https?:\/\//i.test(next)) throw httpError(400, 'Die Server-Adresse muss mit http:// oder https:// beginnen.');
      if (next && !originOf(next)) throw httpError(400, 'Die Server-Adresse ist ungültig.');
      c.baseUrl = next;
    }
    if (typeof patch.key === 'string' && patch.key.trim()) { c.keys = c.keys || {}; c.keys[c.provider] = patch.key.trim(); c.keyHosts[c.provider] = currentOrigin(c); }
    if (patch.clearKey) { c.keys = c.keys || {}; delete c.keys[c.provider]; delete c.keyHosts[c.provider]; }
    save(c);
    return publicConfig();
  }

  async function chat({ system = '', messages = [], tools = [], maxTokens = 16000, localOnly = false, quick = false, schema = null }) {
    const c = load();
    if (localOnly && !(await isLocal(c))) throw httpError(403, 'Das geht nur mit einer KI auf diesem Rechner.');
    if (c.enabled === false) throw httpError(403, 'KI-Funktionen sind in den Einstellungen ausgeschaltet.');
    const p = PRESETS[c.provider];
    if (!p) throw httpError(400, 'Unbekannter KI-Anbieter.');
    const model = c.model || p.model;
    if (!model) throw httpError(400, 'Bitte in den Einstellungen ein Modell eintragen.');
    const key = keyFor(c);
    if (p.needsKey && !key && (c.keys || {})[c.provider]) throw httpError(400, 'Der gespeicherte Schlüssel gehört zu einer anderen Server-Adresse. Bitte für diese Adresse neu eingeben (Einstellungen → KI).');
    if (p.needsKey && !key) throw httpError(400, `Für ${p.label} fehlt ein API-Schlüssel (Einstellungen → KI).`);
    const baseUrl = c.baseUrl || p.baseUrl;
    return p.kind === 'anthropic'
      ? anthropicChat({ baseUrl, key, model, system, messages, tools, maxTokens })
      : openaiChat({ baseUrl, key, model, system, messages, tools, maxTokens, provider: c.provider, quick, schema });
  }

  /** The public settings, and whether the model runs on this computer. */
  const config = async (pub = publicConfig()) => ({ ...pub, local: await isLocal(load()) });

  return { publicConfig, config, setConfig, chat };
}

/** Only an address of this computer can be bound. The list of network cards would miss idle ones (Docker, for example). */
function ownAddress(host) {
  return new Promise((resolve) => {
    const socket = dgram.createSocket(net.isIPv6(host) ? 'udp6' : 'udp4');
    socket.once('error', () => { socket.close(); resolve(false); });
    socket.bind(0, host, () => socket.close(() => resolve(true)));
  });
}

function httpError(status, message) { return Object.assign(new Error(message), { status }); }

async function postJSON(url, headers, body, timeoutMs = 300000) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
  } catch (e) {
    throw httpError(502, e.name === 'TimeoutError' ? 'Die KI hat zu lange nicht geantwortet.' : `KI-Server nicht erreichbar (${url.split('/').slice(0, 3).join('/')}): ${e.cause?.code || e.message}`);
  }
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  if (!res.ok) {
    const msg = data?.error?.message || data?.message || text.slice(0, 300);
    throw httpError(res.status === 401 || res.status === 403 ? 401 : 502, `KI-Fehler ${res.status}: ${msg}`);
  }
  return data;
}

// ---------- Anthropic Messages API ----------
async function anthropicChat({ baseUrl, key, model, system, messages, tools, maxTokens }) {
  const out = [];
  for (const m of messages) {
    if (m.role === 'user') out.push({ role: 'user', content: m.text || ' ' });
    else if (m.role === 'assistant') {
      // replay Claude's own content blocks unchanged (thinking blocks included)
      if (m.raw?.provider === 'anthropic' && Array.isArray(m.raw.content)) out.push({ role: 'assistant', content: m.raw.content });
      else {
        const content = [];
        if (m.text) content.push({ type: 'text', text: m.text });
        for (const t of m.toolCalls || []) content.push({ type: 'tool_use', id: t.id, name: t.name, input: t.input || {} });
        out.push({ role: 'assistant', content: content.length ? content : [{ type: 'text', text: ' ' }] });
      }
    } else if (m.role === 'tool') {
      out.push({ role: 'user', content: m.results.map((r) => ({ type: 'tool_result', tool_use_id: r.id, content: String(r.content ?? ''), ...(r.isError ? { is_error: true } : {}) })) });
    }
  }
  const body = { model, max_tokens: maxTokens, messages: out, fallbacks: 'default' };
  if (system) body.system = system;
  if (tools.length) body.tools = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }));
  const data = await postJSON(`${baseUrl}/v1/messages`, {
    'x-api-key': key,
    'anthropic-version': '2026-10-21',
    'anthropic-beta': 'server-side-fallback-2026-07-01',
  }, body);
  if (data.stop_reason === 'refusal') {
    return { text: 'Die KI hat diese Anfrage abgelehnt.' + (data.stop_details?.explanation ? ` (${data.stop_details.explanation})` : ''), toolCalls: [], stop: 'refusal', raw: null };
  }
  const blocks = data.content || [];
  return {
    text: blocks.filter((b) => b.type === 'text').map((b) => b.text).join(''),
    toolCalls: blocks.filter((b) => b.type === 'tool_use').map((b) => ({ id: b.id, name: b.name, input: b.input || {} })),
    stop: data.stop_reason === 'tool_use' ? 'tool' : data.stop_reason === 'max_tokens' ? 'length' : 'end',
    raw: { provider: 'anthropic', content: blocks },
    usage: data.usage ? { input: data.usage.input_tokens, output: data.usage.output_tokens } : null,
  };
}

// ---------- OpenAI-compatible chat completions ----------
async function openaiChat({ baseUrl, key, model, system, messages, tools, maxTokens, quick = false, schema = null }) {
  const out = [];
  if (system) out.push({ role: 'system', content: system });
  for (const m of messages) {
    if (m.role === 'user') out.push({ role: 'user', content: m.text || ' ' });
    else if (m.role === 'assistant') {
      const msg = { role: 'assistant', content: m.text || '' };
      if (m.toolCalls?.length) msg.tool_calls = m.toolCalls.map((t) => ({ id: t.id, type: 'function', function: { name: t.name, arguments: JSON.stringify(t.input || {}) } }));
      out.push(msg);
    } else if (m.role === 'tool') {
      for (const r of m.results) out.push({ role: 'tool', tool_call_id: r.id, content: String(r.content ?? '') });
    }
  }
  const body = { model, messages: out, max_tokens: maxTokens };
  if (tools.length) body.tools = tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }));
  // Extras for short answers. Servers that do not know them get the same question without them.
  const extra = { ...(quick ? { reasoning_effort: 'none' } : {}), ...(schema ? { response_format: { type: 'json_schema', json_schema: { name: 'antwort', strict: true, schema } } } : {}) };
  const headers = key ? { authorization: `Bearer ${key}` } : {};
  let data;
  if (quick || schema) {
    try { data = await postJSON(`${baseUrl}/chat/completions`, headers, { ...body, ...extra }, 90000); }
    catch (e) { if (!/KI-Fehler 4\d\d/.test(e.message)) throw e; }
  }
  try { data ||= await postJSON(`${baseUrl}/chat/completions`, headers, body); }
  catch (e) {
    // some servers (newer OpenAI models) want max_completion_tokens instead of max_tokens
    if (/max_tokens/.test(e.message)) { delete body.max_tokens; body.max_completion_tokens = maxTokens; data = await postJSON(`${baseUrl}/chat/completions`, headers, body); }
    else throw e;
  }
  const msg = data.choices?.[0]?.message || {};
  const calls = (msg.tool_calls || []).map((t, i) => {
    let input = {};
    try { input = typeof t.function?.arguments === 'string' ? JSON.parse(t.function.arguments || '{}') : t.function?.arguments || {}; } catch { input = { _raw: t.function?.arguments }; }
    return { id: t.id || `call_${i}_${Date.now()}`, name: t.function?.name, input };
  });
  const reason = data.choices?.[0]?.finish_reason;
  return {
    text: typeof msg.content === 'string' ? msg.content : Array.isArray(msg.content) ? msg.content.map((c) => c.text || '').join('') : '',
    toolCalls: calls,
    stop: calls.length ? 'tool' : reason === 'length' ? 'length' : 'end',
    raw: null,
    usage: data.usage ? { input: data.usage.prompt_tokens, output: data.usage.completion_tokens } : null,
  };
}
