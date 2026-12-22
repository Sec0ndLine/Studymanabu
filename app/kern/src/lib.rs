//! Studymanabu without a window: the same data folder, database and answers as server.js.
//! The app calls `handle` directly, so there is no open port and no access key.

mod ai;
mod backup;

use rusqlite::{params, Connection};
use serde::Deserialize;
use serde_json::{json, value::RawValue, Value};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use std::{fs, io};

pub struct Fail(pub u16, pub String);
pub type Res<T> = Result<T, Fail>;
impl From<io::Error> for Fail { fn from(e: io::Error) -> Self { Fail(400, e.to_string()) } }
impl From<rusqlite::Error> for Fail { fn from(e: rusqlite::Error) -> Self { Fail(400, e.to_string()) } }
impl From<serde_json::Error> for Fail { fn from(e: serde_json::Error) -> Self { Fail(400, e.to_string()) } }
pub(crate) fn fail<T>(status: u16, text: impl Into<String>) -> Res<T> { Err(Fail(status, text.into())) }

pub struct Reply { pub status: u16, pub kind: String, pub body: Vec<u8> }
impl Reply {
    fn json(v: Value) -> Reply { Reply { status: 200, kind: "application/json".into(), body: v.to_string().into_bytes() } }
}

pub struct Kern {
    pub data: PathBuf,
    pub(crate) files: PathBuf,
    pub(crate) backups: PathBuf,
    pub(crate) db: Mutex<Connection>,
    pub(crate) target: Mutex<backup::Target>,
    pub(crate) copying: Mutex<()>,
    version: String,
}

const TABLES: [(&str, &str); 3] = [("n", "nodes"), ("c", "cards"), ("i", "items")];

#[derive(Deserialize)]
struct Ops<'a> { #[serde(borrow)] ops: Vec<Op<'a>> }
#[derive(Deserialize)]
struct Op<'a> { t: String, id: Option<String>, k: Option<String>, #[serde(borrow)] v: Option<&'a RawValue> }
#[derive(Deserialize)]
struct Named { id: String }

/// Where the data has always been: the same folder the Electron version used.
pub fn default_data_dir() -> Option<PathBuf> {
    let var = |k: &str| std::env::var_os(k).filter(|v| !v.is_empty()).map(PathBuf::from);
    if let Some(d) = var("MERKBAUM_DATA") { return Some(d); }
    if cfg!(windows) { return Some(var("APPDATA").or_else(|| var("USERPROFILE"))?.join("studycraft")); }
    if cfg!(target_os = "macos") { return Some(var("HOME")?.join("Library/Application Support/studycraft")); }
    if cfg!(target_os = "android") { return None; }
    Some(var("XDG_DATA_HOME").or_else(|| Some(var("HOME")?.join(".local/share")))?.join("studycraft"))
}

impl Kern {
    pub fn open(data: &Path, version: &str) -> Res<Arc<Kern>> {
        let (files, backups) = (data.join("files"), data.join("backups"));
        for d in [data, &files, &backups] { fs::create_dir_all(d)?; private(d, 0o700); }
        let db = Connection::open(data.join("studycraft.db"))?;
        db.busy_timeout(Duration::from_secs(5))?;
        db.execute_batch("PRAGMA journal_mode = WAL;
            CREATE TABLE IF NOT EXISTS nodes (id TEXT PRIMARY KEY, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, data TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS reviews (id INTEGER PRIMARY KEY AUTOINCREMENT, card TEXT NOT NULL, ts INTEGER NOT NULL, rating INTEGER NOT NULL, data TEXT);
            CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);")?;
        let target = backup::Target::load(data);
        Ok(Arc::new(Kern { data: data.into(), files, backups, db: Mutex::new(db), target: Mutex::new(target), copying: Mutex::new(()), version: version.into() }))
    }

    /// A backup at the start and then every hour a look whether the last one is too old.
    pub fn keep_backups(self: &Arc<Self>) {
        let k = self.clone();
        std::thread::spawn(move || loop { k.backup_if_stale(); std::thread::sleep(Duration::from_secs(3600)); });
    }

    pub(crate) fn lock(&self) -> MutexGuard<'_, Connection> { self.db.lock().unwrap_or_else(|e| e.into_inner()) }

    pub fn handle(&self, method: &str, path: &str, kind: &str, body: &[u8]) -> Reply {
        self.route(method, path, kind, body).unwrap_or_else(|Fail(status, text)| Reply { status, ..Reply::json(json!({ "error": text })) })
    }

    fn route(&self, method: &str, path: &str, kind: &str, body: &[u8]) -> Res<Reply> {
        let small = |max: usize| -> Res<Value> {
            if !kind.starts_with("application/json") { return fail(415, "JSON required"); }
            if body.len() > max { return fail(413, "Body too large"); }
            Ok(serde_json::from_slice(if body.is_empty() { b"{}" } else { body })?)
        };
        Ok(match (method, path) {
            ("GET", "/api/all") => Reply { status: 200, kind: "application/json".into(), body: self.read_all()?.into_bytes() },
            ("POST", "/api/ops") => {
                if !kind.starts_with("application/json") { return fail(415, "JSON required"); }
                self.apply(body)?;
                Reply::json(json!({ "ok": true }))
            }
            ("POST", "/api/files") => {
                let ext = match kind.split(';').next().unwrap_or("").trim() {
                    "application/octet-stream" => "bin", "image/png" => "png", "image/jpeg" => "jpg", "image/gif" => "gif", "image/webp" => "webp", "image/svg+xml" => "svg",
                    _ => return fail(415, "Only PNG, JPEG, GIF, WebP or SVG images can be attached"),
                };
                if body.len() > 25 * 1024 * 1024 { return fail(413, "Body too large"); }
                let hash: String = Sha256::digest(body).iter().take(12).map(|b| format!("{b:02x}")).collect();
                let name = format!("{hash}.{ext}");
                fs::write(self.files.join(&name), body)?;
                Reply::json(json!({ "url": format!("/files/{name}") }))
            }
            ("POST", "/api/backup") => Reply::json(json!({ "file": self.backup_now("-manual")?.to_string_lossy() })),
            ("POST", "/api/restore") => Reply::json(self.restore(small(4096)?["name"].as_str().unwrap_or(""))?),
            ("GET", "/api/backups") => Reply::json(self.backup_list()?),
            ("POST", "/api/backup-target") => Reply::json(self.set_target(small(8192)?["dir"].as_str().unwrap_or(""))?),
            ("GET", "/api/ai/config") => Reply::json(ai::config(&self.data)),
            ("POST", "/api/ai/config") => { ai::set_config(&self.data, &small(64 * 1024)?)?; Reply::json(ai::config(&self.data)) }
            ("POST", "/api/ai/chat") => Reply::json(ai::chat(&self.data, &small(16 * 1024 * 1024)?)?),
            ("GET", p) if p.starts_with("/files/") => {
                let name = &p[7..];
                if name.is_empty() || name.starts_with('.') || !name.chars().all(|c| c.is_ascii_alphanumeric() || "._-".contains(c)) { return fail(403, "Forbidden"); }
                match fs::read(self.files.join(name)) { Ok(body) => Reply { status: 200, kind: mime(name).into(), body }, Err(_) => return fail(404, "Not found") }
            }
            _ => return fail(404, "Not found"),
        })
    }

    /// Rows are stored as JSON text and are passed on as they are, without reading them.
    fn read_all(&self) -> Res<String> {
        let db = self.lock();
        let mut out = String::from("{");
        for (_, table) in TABLES {
            out += &format!("\"{table}\":[");
            let mut q = db.prepare(&format!("SELECT data FROM {table}"))?;
            let mut rows = q.query([])?;
            let mut first = true;
            while let Some(r) = rows.next()? { if !first { out.push(','); } first = false; out += r.get_ref(0)?.as_str().unwrap_or("null"); }
            out += "],";
        }
        let mut reviews: Vec<Value> = vec![];
        let mut q = db.prepare("SELECT card, ts, rating, data FROM reviews ORDER BY ts")?;
        let mut rows = q.query([])?;
        while let Some(r) = rows.next()? {
            let extra: Value = r.get::<_, Option<String>>(3)?.and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null);
            let ms = extra.get("ms").filter(|m| m.as_f64().is_some_and(|x| x != 0.0)).cloned().unwrap_or(json!(0));
            reviews.push(json!([r.get::<_, String>(0)?, number(r.get_ref(1)?), number(r.get_ref(2)?), ms]));
        }
        out += &format!("\"reviews\":{},\"settings\":{{", Value::Array(reviews));
        let mut q = db.prepare("SELECT k, v FROM settings")?;
        let mut rows = q.query([])?;
        let mut first = true;
        while let Some(r) = rows.next()? { if !first { out.push(','); } first = false; out += &format!("{}:{}", json!(r.get::<_, String>(0)?), r.get_ref(1)?.as_str().unwrap_or("null")); }
        let platform = if cfg!(windows) { "win32" } else if cfg!(target_os = "macos") { "darwin" } else if cfg!(target_os = "android") { "android" } else { "linux" };
        out += &format!("}},\"meta\":{}}}", json!({ "version": self.version, "dataDir": self.data.to_string_lossy(), "platform": platform }));
        Ok(out)
    }

    /// All or nothing.
    fn apply(&self, body: &[u8]) -> Res<()> {
        let ops: Ops = serde_json::from_slice(body)?;
        let mut db = self.lock();
        let tx = db.transaction()?;
        for op in &ops.ops {
            if let Some((_, table)) = TABLES.iter().find(|(t, _)| *t == op.t) {
                let id = op.id.as_deref().filter(|i| !i.is_empty() && i.encode_utf16().count() <= 300).ok_or(Fail(400, "op.id missing".into()))?;
                match op.v {
                    None => { tx.execute(&format!("DELETE FROM {table} WHERE id = ?"), [id])?; }
                    Some(v) => {
                        if !v.get().starts_with('{') || serde_json::from_str::<Named>(v.get()).map_or(true, |n| n.id != id) { return fail(400, "op.v does not belong to op.id"); }
                        tx.prepare_cached(&format!("INSERT INTO {table} (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data"))?.execute([id, v.get()])?;
                    }
                }
            } else if op.t == "r" {
                let v: Value = serde_json::from_str(op.v.map_or("null", |v| v.get()))?;
                let int = |k: &str| v[k].as_f64().map(|x| x as i64).ok_or(Fail(400, format!("review without {k}")));
                let card = v["card"].as_str().ok_or(Fail(400, "review without card".into()))?;
                tx.execute("INSERT INTO reviews (card, ts, rating, data) VALUES (?, ?, ?, ?)", params![card, int("ts")?, int("rating")?, v["data"].to_string()])?;
            } else if op.t == "s" {
                let k = op.k.as_deref().ok_or(Fail(400, "op.k missing".into()))?;
                tx.execute("INSERT INTO settings (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v", [k, op.v.map_or("null", |v| v.get())])?;
            } else { return fail(400, format!("unknown op type: {}", op.t)); }
        }
        tx.commit()?;
        Ok(())
    }
}

fn number(v: rusqlite::types::ValueRef) -> Value {
    use rusqlite::types::ValueRef::*;
    match v { Integer(i) => json!(i), Real(f) => json!(f), _ => Value::Null }
}

pub fn mime(name: &str) -> &'static str {
    match name.rsplit('.').next().unwrap_or("").to_ascii_lowercase().as_str() {
        "html" => "text/html; charset=utf-8", "js" => "text/javascript; charset=utf-8", "css" => "text/css; charset=utf-8",
        "svg" => "image/svg+xml", "png" => "image/png", "jpg" | "jpeg" => "image/jpeg", "gif" => "image/gif", "webp" => "image/webp",
        "json" => "application/json", "ico" => "image/x-icon", "pdf" => "application/pdf", "woff2" => "font/woff2", "ttf" => "font/ttf",
        _ => "application/octet-stream",
    }
}
pub(crate) fn now_ms() -> f64 { SystemTime::now().duration_since(UNIX_EPOCH).map_or(0.0, |d| d.as_millis() as f64) }
#[cfg(unix)]
pub(crate) fn private(p: &Path, mode: u32) { use std::os::unix::fs::PermissionsExt; let _ = fs::set_permissions(p, fs::Permissions::from_mode(mode)); }
#[cfg(not(unix))]
pub(crate) fn private(_: &Path, _: u32) {}
/// Writes next to the file first, so a crash never leaves half a file behind.
pub(crate) fn write_private(file: &Path, text: &str) -> io::Result<()> {
    let tmp = file.with_extension(format!("{}.tmp", std::process::id()));
    fs::write(&tmp, "")?;
    private(&tmp, 0o600);
    fs::write(&tmp, text)?;
    fs::rename(&tmp, file)
}
