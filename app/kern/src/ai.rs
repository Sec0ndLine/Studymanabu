//! AI gateway: turns provider-neutral messages into requests for Claude or any OpenAI-compatible
//! server. The key stays in ai.json, is never shown to the interface, and only goes to the address
//! it was entered for.

use crate::{fail, write_private, Fail, Res};
use serde_json::{json, Map, Value};
use std::net::{IpAddr, UdpSocket};
use std::path::Path;
use std::time::Duration;
use std::{env, fs};

struct Preset { id: &'static str, label: &'static str, claude: bool, url: &'static str, model: &'static str, key: bool, env: &'static str }
const PRESETS: [Preset; 5] = [
    Preset { id: "anthropic", label: "Anthropic (Claude)", claude: true, url: "https://api.anthropic.com", model: "claude-opus-5-5", key: true, env: "ANTHROPIC_API_KEY" },
    Preset { id: "openai", label: "OpenAI", claude: false, url: "https://api.openai.com/v1", model: "", key: true, env: "OPENAI_API_KEY" },
    Preset { id: "google", label: "Google Gemini", claude: false, url: "https://generativelanguage.googleapis.com/v1beta/openai", model: "", key: true, env: "GEMINI_API_KEY" },
    Preset { id: "ollama", label: "Ollama (lokal, offline)", claude: false, url: "http://127.0.0.1:11434/v1", model: "", key: false, env: "" },
    Preset { id: "custom", label: "Eigener OpenAI-kompatibler Server", claude: false, url: "http://127.0.0.1:1234/v1", model: "", key: false, env: "" },
];
fn preset(id: &str) -> Option<&'static Preset> { PRESETS.iter().find(|p| p.id == id) }
fn or<'a>(a: &'a str, b: &'a str) -> &'a str { if a.is_empty() { b } else { a } }
fn s<'a>(v: &'a Value, k: &str) -> &'a str { v[k].as_str().unwrap_or("") }
fn origin(u: &str) -> String { url::Url::parse(u).map(|u| u.origin().ascii_serialization()).unwrap_or_default() }

fn load(data: &Path) -> Value {
    fs::read_to_string(data.join("ai.json")).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok()).filter(Value::is_object)
        .unwrap_or_else(|| json!({ "enabled": true, "provider": "anthropic", "model": PRESETS[0].model, "baseUrl": "", "keys": {} }))
}
fn base(c: &Value) -> String { or(s(c, "baseUrl"), preset(s(c, "provider")).map_or("", |p| p.url)).to_string() }
/// Older files have no keyHosts: give every stored key the address it was used with so far.
fn stamp_old_keys(c: &mut Value) {
    let here = origin(&base(c));
    let provider = s(c, "provider").to_string();
    let ids: Vec<String> = c["keys"].as_object().map(|m| m.keys().cloned().collect()).unwrap_or_default();
    if !c["keyHosts"].is_object() { c["keyHosts"] = json!({}); }
    for id in ids { if s(&c["keyHosts"], &id).is_empty() { c["keyHosts"][&id] = json!(if id == provider { here.clone() } else { origin(preset(&id).map_or("", |p| p.url)) }); } }
}
fn key_for(c: &Value) -> String {
    let (provider, here) = (s(c, "provider"), origin(&base(c)));
    let k = s(&c["keys"], provider);
    if !k.is_empty() { let mut c2 = c.clone(); stamp_old_keys(&mut c2); return if s(&c2["keyHosts"], provider) == here { k.into() } else { String::new() }; }
    match preset(provider) { Some(p) if !p.env.is_empty() && here == origin(p.url) => env::var(p.env).unwrap_or_default(), _ => String::new() }
}
/// Does the model run on this computer? Only an own address can be bound; a list of network cards would miss idle ones.
fn is_local(c: &Value) -> bool {
    let model = s(c, "model").to_ascii_lowercase();
    if model.ends_with("-cloud") || model.ends_with(":cloud") { return false; } // Ollama passes these on to its online service
    match url::Url::parse(&base(c)).ok().as_ref().and_then(|u| u.host()) {
        Some(url::Host::Domain(d)) => d == "localhost",
        Some(url::Host::Ipv4(a)) => UdpSocket::bind((IpAddr::V4(a), 0)).is_ok(),
        Some(url::Host::Ipv6(a)) => UdpSocket::bind((IpAddr::V6(a), 0)).is_ok(),
        None => false,
    }
}
pub fn config(data: &Path) -> Value {
    let c = load(data);
    let p = preset(s(&c, "provider")).unwrap_or(&PRESETS[0]);
    let (key, on) = (key_for(&c), c["enabled"] != json!(false));
    let model = or(s(&c, "model"), p.model);
    let presets: Map<String, Value> = PRESETS.iter().map(|p| (p.id.to_string(), json!({ "label": p.label, "baseUrl": p.url, "model": p.model, "needsKey": p.key }))).collect();
    json!({ "enabled": on, "provider": c["provider"], "model": model, "baseUrl": or(s(&c, "baseUrl"), p.url), "hasKey": !key.is_empty(),
        "keyElsewhere": !s(&c["keys"], p.id).is_empty() && key.is_empty(), "ready": on && !model.is_empty() && (!p.key || !key.is_empty()), "presets": presets, "local": is_local(&c) })
}
pub fn set_config(data: &Path, patch: &Value) -> Res<()> {
    let mut c = load(data);
    stamp_old_keys(&mut c);
    if let Some(on) = patch.get("enabled") { c["enabled"] = json!(on.as_bool().unwrap_or(false)); }
    if let Some(p) = preset(s(patch, "provider")) { if s(&c, "provider") != p.id { c["provider"] = json!(p.id); c["model"] = json!(p.model); c["baseUrl"] = json!(""); } }
    if let Some(m) = patch["model"].as_str() { c["model"] = json!(m.trim()); }
    if let Some(u) = patch["baseUrl"].as_str() {
        let next = u.trim().trim_end_matches('/');
        let low = next.to_ascii_lowercase();
        if !next.is_empty() && !low.starts_with("http://") && !low.starts_with("https://") { return fail(400, "Die Server-Adresse muss mit http:// oder https:// beginnen."); }
        if !next.is_empty() && origin(next).is_empty() { return fail(400, "Die Server-Adresse ist ungültig."); }
        c["baseUrl"] = json!(next);
    }
    let provider = s(&c, "provider").to_string();
    if !c["keys"].is_object() { c["keys"] = json!({}); }
    if let Some(k) = patch["key"].as_str().map(str::trim).filter(|k| !k.is_empty()) { c["keys"][&provider] = json!(k); c["keyHosts"][&provider] = json!(origin(&base(&c))); }
    if patch["clearKey"] == json!(true) { for m in ["keys", "keyHosts"] { if let Some(m) = c[m].as_object_mut() { m.shift_remove(&provider); } } }
    write_private(&data.join("ai.json"), &serde_json::to_string_pretty(&c)?)?;
    Ok(())
}

/// An address of this computer is reached directly. A proxy from the environment would send the notes elsewhere first.
fn direct(url: &str) -> bool { is_local(&json!({ "baseUrl": url })) }
fn post(url: &str, headers: &[(&str, &str)], body: &Value, seconds: u64) -> Res<Value> {
    let mut setup = ureq::Agent::config_builder().timeout_global(Some(Duration::from_secs(seconds))).max_redirects(0).http_status_as_error(false);
    if direct(url) { setup = setup.proxy(None); }
    let agent: ureq::Agent = setup.build().into();
    let mut req = agent.post(url).header("content-type", "application/json");
    for (k, v) in headers { req = req.header(*k, *v); }
    let place = url.split('/').take(3).collect::<Vec<_>>().join("/");
    let lost = |e: ureq::Error| Fail(502, if matches!(e, ureq::Error::Timeout(_)) { "Die KI hat zu lange nicht geantwortet.".into() } else { format!("KI-Server nicht erreichbar ({place}): {e}") });
    let mut res = req.send(body.to_string().as_bytes()).map_err(lost)?;
    let status = res.status().as_u16();
    if (300..400).contains(&status) { return fail(502, format!("KI-Server nicht erreichbar ({place}): Weiterleitung")); }
    let text = res.body_mut().with_config().limit(64 * 1024 * 1024).read_to_string().map_err(lost)?;
    let data: Value = serde_json::from_str(&text).unwrap_or(Value::Null);
    if !(200..300).contains(&status) {
        let msg = data["error"]["message"].as_str().or(data["message"].as_str()).map(String::from).unwrap_or_else(|| text.chars().take(300).collect());
        return fail(if status == 401 || status == 403 { 401 } else { 502 }, format!("KI-Fehler {status}: {msg}"));
    }
    Ok(data)
}

pub fn chat(data: &Path, q: &Value) -> Res<Value> {
    let c = load(data);
    if q["localOnly"] == json!(true) && !is_local(&c) { return fail(403, "Das geht nur mit einer KI auf diesem Rechner."); }
    if c["enabled"] == json!(false) { return fail(403, "KI-Funktionen sind in den Einstellungen ausgeschaltet."); }
    let p = preset(s(&c, "provider")).ok_or(Fail(400, "Unbekannter KI-Anbieter.".into()))?;
    let model = or(s(&c, "model"), p.model);
    if model.is_empty() { return fail(400, "Bitte in den Einstellungen ein Modell eintragen."); }
    let key = key_for(&c);
    if p.key && key.is_empty() {
        if !s(&c["keys"], p.id).is_empty() { return fail(400, "Der gespeicherte Schlüssel gehört zu einer anderen Server-Adresse. Bitte für diese Adresse neu eingeben (Einstellungen → KI)."); }
        return fail(400, format!("Für {} fehlt ein API-Schlüssel (Einstellungen → KI).", p.label));
    }
    if p.claude { claude(&base(&c), &key, model, q) } else { openai(&base(&c), &key, model, q) }
}
fn list(v: &Value) -> &[Value] { v.as_array().map_or(&[], |a| a) }
fn text_of(v: &Value) -> String { match v { Value::Null => String::new(), Value::String(t) => t.clone(), o => o.to_string() } }
fn object(v: &Value) -> Value { if v.is_null() { json!({}) } else { v.clone() } }
fn max_tokens(q: &Value) -> Value { if q["maxTokens"].is_number() { q["maxTokens"].clone() } else { json!(16000) } }

fn claude(base: &str, key: &str, model: &str, q: &Value) -> Res<Value> {
    let mut out = vec![];
    for m in list(&q["messages"]) {
        match s(m, "role") {
            "user" => out.push(json!({ "role": "user", "content": or(s(m, "text"), " ") })),
            "assistant" if s(&m["raw"], "provider") == "anthropic" && m["raw"]["content"].is_array() => out.push(json!({ "role": "assistant", "content": m["raw"]["content"] })),
            "assistant" => {
                let mut content = vec![];
                if !s(m, "text").is_empty() { content.push(json!({ "type": "text", "text": m["text"] })); }
                for t in list(&m["toolCalls"]) { content.push(json!({ "type": "tool_use", "id": t["id"], "name": t["name"], "input": object(&t["input"]) })); }
                if content.is_empty() { content.push(json!({ "type": "text", "text": " " })); }
                out.push(json!({ "role": "assistant", "content": content }));
            }
            "tool" => out.push(json!({ "role": "user", "content": list(&m["results"]).iter().map(|r| {
                let mut b = json!({ "type": "tool_result", "tool_use_id": r["id"], "content": text_of(&r["content"]) });
                if r["isError"] == json!(true) { b["is_error"] = json!(true); }
                b
            }).collect::<Vec<_>>() })),
            _ => {}
        }
    }
    let mut body = json!({ "model": model, "max_tokens": max_tokens(q), "messages": out, "fallbacks": "default" });
    if !s(q, "system").is_empty() { body["system"] = q["system"].clone(); }
    if !list(&q["tools"]).is_empty() { body["tools"] = list(&q["tools"]).iter().map(|t| json!({ "name": t["name"], "description": t["description"], "input_schema": t["parameters"] })).collect(); }
    let d = post(&format!("{base}/v1/messages"), &[("x-api-key", key), ("anthropic-version", "2026-10-21"), ("anthropic-beta", "server-side-fallback-2026-07-01")], &body, 300)?;
    if d["stop_reason"] == json!("refusal") {
        let why = s(&d["stop_details"], "explanation");
        return Ok(json!({ "text": format!("Die KI hat diese Anfrage abgelehnt.{}", if why.is_empty() { String::new() } else { format!(" ({why})") }), "toolCalls": [], "stop": "refusal", "raw": null }));
    }
    let blocks = list(&d["content"]);
    let of = |kind: &'static str| blocks.iter().filter(move |b| s(b, "type") == kind);
    Ok(json!({
        "text": of("text").map(|b| s(b, "text")).collect::<String>(),
        "toolCalls": of("tool_use").map(|b| json!({ "id": b["id"], "name": b["name"], "input": object(&b["input"]) })).collect::<Vec<_>>(),
        "stop": match s(&d, "stop_reason") { "tool_use" => "tool", "max_tokens" => "length", _ => "end" },
        "raw": { "provider": "anthropic", "content": blocks },
        "usage": if d["usage"].is_object() { json!({ "input": d["usage"]["input_tokens"], "output": d["usage"]["output_tokens"] }) } else { Value::Null },
    }))
}

fn openai(base: &str, key: &str, model: &str, q: &Value) -> Res<Value> {
    let mut out = vec![];
    if !s(q, "system").is_empty() { out.push(json!({ "role": "system", "content": q["system"] })); }
    for m in list(&q["messages"]) {
        match s(m, "role") {
            "user" => out.push(json!({ "role": "user", "content": or(s(m, "text"), " ") })),
            "assistant" => {
                let mut msg = json!({ "role": "assistant", "content": s(m, "text") });
                if !list(&m["toolCalls"]).is_empty() { msg["tool_calls"] = list(&m["toolCalls"]).iter().map(|t| json!({ "id": t["id"], "type": "function", "function": { "name": t["name"], "arguments": object(&t["input"]).to_string() } })).collect(); }
                out.push(msg);
            }
            "tool" => for r in list(&m["results"]) { out.push(json!({ "role": "tool", "tool_call_id": r["id"], "content": text_of(&r["content"]) })); },
            _ => {}
        }
    }
    let mut body = json!({ "model": model, "messages": out, "max_tokens": max_tokens(q) });
    if !list(&q["tools"]).is_empty() { body["tools"] = list(&q["tools"]).iter().map(|t| json!({ "type": "function", "function": { "name": t["name"], "description": t["description"], "parameters": t["parameters"] } })).collect(); }
    let bearer = format!("Bearer {key}");
    let headers: &[(&str, &str)] = if key.is_empty() { &[] } else { &[("authorization", &bearer)] };
    let url = format!("{base}/chat/completions");
    // Extras for short answers. Servers that do not know them get the same question without them.
    let mut first = None;
    if q["quick"] == json!(true) || q["schema"].is_object() {
        let mut more = body.clone();
        if q["quick"] == json!(true) { more["reasoning_effort"] = json!("none"); }
        if q["schema"].is_object() { more["response_format"] = json!({ "type": "json_schema", "json_schema": { "name": "antwort", "strict": true, "schema": q["schema"] } }); }
        match post(&url, headers, &more, 90) { Ok(d) => first = Some(d), Err(e) if e.1.starts_with("KI-Fehler 4") => {} Err(e) => return Err(e) }
    }
    let d = match first {
        Some(d) => d,
        None => match post(&url, headers, &body, 300) {
            // Some servers want max_completion_tokens instead of max_tokens.
            Err(e) if e.1.contains("max_tokens") => { if let Some(b) = body.as_object_mut() { b.shift_remove("max_tokens"); } body["max_completion_tokens"] = max_tokens(q); post(&url, headers, &body, 300)? }
            r => r?,
        },
    };
    let choice = &d["choices"][0];
    let msg = &choice["message"];
    let calls: Vec<Value> = list(&msg["tool_calls"]).iter().enumerate().map(|(i, t)| {
        let a = &t["function"]["arguments"];
        let input = match a { Value::String(x) => serde_json::from_str(or(x, "{}")).unwrap_or(json!({ "_raw": x })), v => object(v) };
        json!({ "id": if s(t, "id").is_empty() { json!(format!("call_{i}_{}", crate::now_ms() as i64)) } else { t["id"].clone() }, "name": t["function"]["name"], "input": input })
    }).collect();
    let text = match &msg["content"] { Value::String(t) => t.clone(), Value::Array(a) => a.iter().map(|c| s(c, "text")).collect(), _ => String::new() };
    Ok(json!({
        "text": text, "stop": if !calls.is_empty() { "tool" } else if s(choice, "finish_reason") == "length" { "length" } else { "end" }, "toolCalls": calls, "raw": null,
        "usage": if d["usage"].is_object() { json!({ "input": d["usage"]["prompt_tokens"], "output": d["usage"]["completion_tokens"] }) } else { Value::Null },
    }))
}
