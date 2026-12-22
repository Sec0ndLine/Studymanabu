//! One consistent copy of the database per day, in the same folders and with the same names as before.
//! Kept: the newest 14 automatic ones, one per month for a year, the newest 10 made before a restore,
//! and every manual one. Attachments never change, so backups/files simply collects them.

use crate::{fail, now_ms, write_private, Fail, Kern, Res};
use rusqlite::{Connection, OpenFlags};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::{fs, io};

#[derive(Default, Clone)]
pub struct Target { dir: String, error: String, time: f64 }
impl Target {
    pub fn load(data: &Path) -> Target {
        let v: Value = fs::read_to_string(data.join("sicherung.json")).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null);
        Target { dir: v["dir"].as_str().unwrap_or("").into(), ..Default::default() }
    }
}

fn is_db(f: &str) -> bool {
    f.strip_prefix("studycraft-").and_then(|r| r.strip_suffix(".db")).is_some_and(|m| !m.is_empty() && m.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-'))
}
fn is_attachment(f: &str) -> bool {
    f.split_once('.').is_some_and(|(a, b)| a.len() == 24 && a.chars().all(|c| c.is_ascii_digit() || ('a'..='f').contains(&c)) && !b.is_empty() && b.chars().all(|c| c.is_ascii_alphanumeric() || c == '_'))
}
fn names(dir: &Path, want: fn(&str) -> bool) -> Vec<String> {
    let mut v: Vec<String> = fs::read_dir(dir).map(|d| d.flatten().filter_map(|e| e.file_name().into_string().ok()).filter(|f| want(f)).collect()).unwrap_or_default();
    v.sort();
    v
}
pub(crate) fn outdated(all: &[String]) -> Vec<String> {
    let safety: Vec<_> = all.iter().filter(|f| f.contains("-vor-wiederherstellung")).collect();
    let auto: Vec<_> = all.iter().rev().filter(|f| !f.contains("-manual") && !f.contains("-vor-wiederherstellung")).collect();
    let mut keep: HashSet<&String> = auto.iter().take(14).chain(safety.iter().rev().take(10)).copied().collect();
    let mut months = HashSet::new();
    for f in &auto { if let Some(m) = f.get(11..18) { if !months.contains(m) && months.len() < 12 { months.insert(m); keep.insert(f); } } }
    auto.into_iter().chain(safety).filter(|f| !keep.contains(f)).cloned().collect()
}
fn prune(dir: &Path) { for f in outdated(&names(dir, is_db)) { let _ = fs::remove_file(dir.join(f)); } }

/// Copies what is missing in `to`; a half-written copy never gets the final name.
fn copy_missing(from: &Path, to: &Path, list: &[String]) -> io::Result<()> {
    fs::create_dir_all(to)?;
    for f in list {
        if to.join(f).exists() { continue; }
        let tmp = to.join(format!(".{f}.{}.tmp", std::process::id()));
        if let Err(e) = fs::copy(from.join(f), &tmp).and_then(|_| fs::rename(&tmp, to.join(f))) { let _ = fs::remove_file(&tmp); return Err(e); }
    }
    Ok(())
}
#[cfg(unix)]
fn same_disk(a: &Path, b: &Path) -> bool { use std::os::unix::fs::MetadataExt; matches!((fs::metadata(a), fs::metadata(b)), (Ok(x), Ok(y)) if x.dev() == y.dev()) }
#[cfg(not(unix))]
fn same_disk(a: &Path, b: &Path) -> bool { matches!((a.canonicalize(), b.canonicalize()), (Ok(x), Ok(y)) if x.components().next() == y.components().next()) }

/// 2026-12-18T19-20-05, in UTC like the old names.
pub(crate) fn stamp(ms: f64) -> String {
    let s = (ms / 1000.0) as i64;
    let (days, t) = (s.div_euclid(86400), s.rem_euclid(86400));
    let z = days + 719468; let era = z.div_euclid(146097); let doe = z.rem_euclid(146097);
    let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365; let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153; let (d, m) = (doy - (153 * mp + 2) / 5 + 1, if mp < 10 { mp + 3 } else { mp - 9 });
    let y = yoe + era * 400 + i64::from(m <= 2);
    format!("{y:04}-{m:02}-{d:02}T{:02}-{:02}-{:02}", t / 3600, t / 60 % 60, t % 60)
}

impl Kern {
    fn target(&self) -> std::sync::MutexGuard<'_, Target> { self.target.lock().unwrap_or_else(|e| e.into_inner()) }
    /// Attachments into backups/files, then everything to the second place (a USB drive, for example) if one is set.
    fn copy_backups(&self) {
        let _one = self.copying.lock().unwrap_or_else(|e| e.into_inner());
        let kept = self.backups.join("files");
        if let Err(e) = copy_missing(&self.files, &kept, &names(&self.files, is_attachment)) { eprintln!("Attachment backup failed: {e}"); }
        let dir = self.target().dir.clone();
        if dir.is_empty() { return; }
        let done = (|| -> io::Result<()> {
            if !fs::metadata(&dir)?.is_dir() { return Err(io::Error::other("kein Ordner")); }
            let to = Path::new(&dir).join("StudyCraft-Sicherungen");
            copy_missing(&self.backups, &to, &names(&self.backups, is_db))?;
            copy_missing(&kept, &to.join("files"), &names(&kept, is_attachment))?;
            prune(&to);
            Ok(())
        })();
        let mut t = self.target();
        if t.dir != dir { return; }
        match done {
            Ok(()) => { t.error.clear(); t.time = now_ms(); }
            Err(e) if e.kind() == io::ErrorKind::NotFound => t.error = "Ordner nicht gefunden. Ist das Laufwerk angeschlossen?".into(),
            Err(e) => t.error = e.to_string(),
        }
    }
    fn target_info(&self) -> Value {
        let t = self.target().clone();
        json!({ "dir": t.dir, "error": t.error, "time": t.time as i64, "sameDisk": !t.dir.is_empty() && same_disk(Path::new(&t.dir), &self.data) })
    }
    pub(crate) fn set_target(&self, dir: &str) -> Res<Value> {
        let mut dir = dir.trim().to_string();
        if !dir.is_empty() {
            let p = PathBuf::from(&dir);
            if !p.is_absolute() { return fail(400, "Bitte den vollständigen Pfad angeben."); }
            let gone = || Fail(400, "Dieser Ordner existiert nicht oder ist schreibgeschützt.".into());
            let real = p.canonicalize().map_err(|_| gone())?;
            if real.starts_with(self.data.canonicalize()?) { return fail(400, "Bitte einen Ordner außerhalb des Datenordners wählen."); }
            let probe = p.join(format!(".studycraft-{}", std::process::id()));
            if !real.is_dir() || fs::write(&probe, "").is_err() { return Err(gone()); }
            let _ = fs::remove_file(probe);
            while dir.len() > 1 && dir.ends_with(['/', '\\']) && !dir.ends_with(":\\") { dir.pop(); }
        }
        *self.target() = Target { dir: dir.clone(), ..Default::default() };
        write_private(&self.data.join("sicherung.json"), &json!({ "dir": dir }).to_string())?;
        self.copy_backups();
        Ok(self.target_info())
    }
    fn save_copy(&self, label: &str) -> Res<PathBuf> {
        let base = format!("studycraft-{}{label}", stamp(now_ms()));
        let mut file = self.backups.join(format!("{base}.db"));
        for i in 2.. { if !file.exists() { break; } file = self.backups.join(format!("{base}-{i}.db")); }
        self.lock().execute("VACUUM INTO ?", [file.to_string_lossy()])?;
        prune(&self.backups);
        Ok(file)
    }
    pub(crate) fn backup_now(&self, label: &str) -> Res<PathBuf> { let f = self.save_copy(label)?; self.copy_backups(); Ok(f) }
    pub(crate) fn backup_if_stale(&self) {
        let last = names(&self.backups, is_db).iter().filter_map(|f| fs::metadata(self.backups.join(f)).ok()?.modified().ok()).max();
        if last.and_then(|t| t.elapsed().ok()).is_none_or(|age| age.as_secs() > 20 * 3600) && last.is_none_or(|t| t.elapsed().is_ok()) {
            if let Err(e) = self.backup_now("") { eprintln!("Backup failed: {}", e.1); }
        } else { self.copy_backups(); }
    }
    pub(crate) fn backup_list(&self) -> Res<Value> {
        let mut list: Vec<(f64, Value)> = names(&self.backups, is_db).into_iter().filter_map(|f| {
            let m = fs::metadata(self.backups.join(&f)).ok()?;
            let time = m.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?.as_micros() as f64 / 1000.0;
            Some((time, json!({ "name": f, "size": m.len(), "time": time, "manual": f.contains("-manual") })))
        }).collect();
        list.sort_by(|a, b| b.0.total_cmp(&a.0));
        Ok(json!({ "backups": list.into_iter().map(|x| x.1).collect::<Vec<_>>(), "dbSize": fs::metadata(self.data.join("studycraft.db"))?.len(), "target": self.target_info() }))
    }
    /// Replaces all data with a backup. Saves the current state first; all or nothing.
    pub(crate) fn restore(&self, name: &str) -> Res<Value> {
        if !is_db(name) || !self.backups.join(name).exists() { return fail(400, "Unbekannte Sicherung"); }
        let tmp = self.data.join(format!("restore-{}-{}.db", std::process::id(), now_ms() as i64));
        fs::copy(self.backups.join(name), &tmp)?; // copy first: the safety backup below may prune the source
        let done = self.restore_from(&tmp);
        for x in ["", "-wal", "-shm"] { let _ = fs::remove_file(format!("{}{x}", tmp.display())); }
        done
    }
    fn restore_from(&self, tmp: &Path) -> Res<Value> {
        // A cut-off file opens as an empty database: looking for the table catches that.
        let healthy = || -> rusqlite::Result<bool> {
            let t = Connection::open_with_flags(tmp, OpenFlags::SQLITE_OPEN_READ_WRITE)?;
            Ok(t.query_row("PRAGMA quick_check", [], |r| r.get::<_, String>(0))? == "ok" && t.query_row("SELECT count(*) FROM sqlite_master WHERE type = 'table' AND name = 'nodes'", [], |r| r.get::<_, i64>(0))? == 1)
        };
        if !healthy().unwrap_or(false) { return fail(400, "Diese Sicherung ist beschädigt. Es wurde nichts geändert."); }
        let safety = self.backup_now("-vor-wiederherstellung")?;
        {
            let mut db = self.lock();
            db.execute("ATTACH DATABASE ? AS src", [tmp.to_string_lossy()])?;
            let done = (|| -> rusqlite::Result<()> {
                let tx = db.transaction()?;
                for t in ["nodes", "cards", "items", "reviews", "settings"] {
                    tx.execute(&format!("DELETE FROM main.{t}"), [])?;
                    if tx.query_row("SELECT count(*) FROM src.sqlite_master WHERE type = 'table' AND name = ?", [t], |r| r.get::<_, i64>(0))? == 1 { tx.execute(&format!("INSERT INTO main.{t} SELECT * FROM src.{t}"), [])?; }
                }
                tx.commit()
            })();
            db.execute("DETACH DATABASE src", [])?;
            done?;
        }
        let kept = self.backups.join("files");
        copy_missing(&kept, &self.files, &names(&kept, is_attachment))?;
        Ok(json!({ "ok": true, "safety": safety.file_name().map(|n| n.to_string_lossy().into_owned()) }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stamps_are_utc() { assert_eq!(stamp(0.0), "1970-01-01T00-00-00"); assert_eq!(stamp(1797617222000.0), "2026-12-18T18-07-02"); assert_eq!(stamp(1709210096000.0), "2024-02-29T12-34-56"); }
    #[test]
    fn manual_backups_are_never_outdated() {
        let mut all: Vec<String> = (1..=28).map(|d| format!("studycraft-2026-02-{d:02}T10-00-00.db")).collect();
        all.push("studycraft-2025-01-01T10-00-00-manual.db".into());
        let old = outdated(&all);
        assert_eq!(old.len(), 14);
        assert!(!old.iter().any(|f| f.contains("manual")));
    }
    #[test]
    fn only_own_names() { assert!(is_db("studycraft-a-1.db")); for f in ["studycraft-.db", "studycraft-../x.db", "x.db", "studycraft-a b.db"] { assert!(!is_db(f), "{f}"); } assert!(is_attachment("0123456789abcdef01234567.png")); assert!(!is_attachment("0123456789abcdef01234567.p/g")); }
}
