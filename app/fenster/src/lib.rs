//! The window around the interface. Everything it shows comes out of this program: there is no open port.

use kern::Kern;
use std::path::PathBuf;
use std::sync::{atomic::{AtomicBool, Ordering}, Arc};
use std::time::Duration;
use tauri::http::{header, Response};
use tauri::ipc::{InvokeBody, Request, Response as Answer};
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder};
use tauri_plugin_opener::OpenerExt;

const CSP: &str = "default-src 'self'; connect-src 'self' ipc: http://ipc.localhost; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
/// Attachments are the user's own content: they never run scripts inside the app.
const FILE_CSP: &str = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

struct Closing { asked: AtomicBool, answered: AtomicBool }

fn part<'a>(r: &'a Request<'_>, name: &str) -> &'a str { r.headers().get(name).and_then(|v| v.to_str().ok()).unwrap_or("") }
fn bytes(r: &Request<'_>) -> Vec<u8> { match r.body() { InvokeBody::Raw(b) => b.clone(), InvokeBody::Json(v) => serde_json::to_vec(v).unwrap_or_default() } }

/// One request of the interface. The first two bytes of the answer are its status.
#[tauri::command]
async fn kern(request: Request<'_>, k: State<'_, Arc<Kern>>) -> Result<Answer, String> {
    let (method, path, kind, body, k) = (part(&request, "x-method").to_string(), part(&request, "x-path").to_string(), part(&request, "x-type").to_string(), bytes(&request), k.inner().clone());
    if !path.starts_with("/api/") { return Err("unknown path".into()); }
    let r = tauri::async_runtime::spawn_blocking(move || k.handle(&method, &path, &kind, &body)).await.map_err(|e| e.to_string())?;
    let mut out = r.status.to_be_bytes().to_vec();
    out.extend(r.body);
    Ok(Answer::new(out))
}
fn outside(app: &AppHandle, url: &str) {
    if ["http://", "https://", "mailto:"].iter().any(|p| url.to_ascii_lowercase().starts_with(p)) { let _ = app.opener().open_url(url, None::<&str>); }
}
#[tauri::command]
fn draussen(app: AppHandle, url: String) { outside(&app, &url) }
/// Saves a file in the downloads folder and never replaces one that is already there.
#[tauri::command]
async fn ablegen(app: AppHandle, request: Request<'_>) -> Result<String, String> {
    let wish = percent(part(&request, "x-name"));
    let name: String = wish.chars().map(|c| if c.is_control() || "/\\:*?\"<>|".contains(c) { '_' } else { c }).collect();
    let name = name.trim_matches(|c: char| c == '.' || c == ' ');
    let name = if name.is_empty() { "studycraft" } else { name };
    let dir = app.path().download_dir().or_else(|_| app.path().home_dir()).map_err(|e| e.to_string())?;
    let (stem, ext) = name.rsplit_once('.').map_or((name, String::new()), |(a, b)| (a, format!(".{b}")));
    for i in 1..1000 {
        let file = dir.join(if i == 1 { format!("{stem}{ext}") } else { format!("{stem} ({i}){ext}") });
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&file) {
            Ok(mut f) => { std::io::Write::write_all(&mut f, &bytes(&request)).map_err(|e| e.to_string())?; return Ok(file.to_string_lossy().into_owned()); }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {}
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("zu viele Dateien mit diesem Namen".into())
}
fn percent(s: &str) -> String {
    let b = s.as_bytes();
    let (mut out, mut i) = (vec![], 0);
    while i < b.len() {
        match (b[i], s.get(i + 1..i + 3).and_then(|h| u8::from_str_radix(h, 16).ok())) { (b'%', Some(x)) => { out.push(x); i += 3 } _ => { out.push(b[i]); i += 1 } }
    }
    String::from_utf8_lossy(&out).into_owned()
}
#[tauri::command]
fn fertig(app: AppHandle) { app.exit(0) }
/// Something could not be saved: the window stays open, a second try closes it.
#[tauri::command]
fn warten(closing: State<'_, Closing>) { closing.answered.store(true, Ordering::SeqCst) }

fn page(app: &AppHandle, k: &Kern, path: &str) -> Response<Vec<u8>> {
    let path = percent(path);
    let (status, kind, body, csp) = if path.starts_with("/files/") {
        let r = k.handle("GET", &path, "", &[]);
        (r.status, r.kind, r.body, FILE_CSP)
    } else {
        let rel = if path == "/" { "/index.html".into() } else { path };
        match app.asset_resolver().get(rel.clone()) { Some(a) => (200, kern::mime(&rel).to_string(), a.bytes, CSP), None => (404, "text/plain".into(), b"Not found".to_vec(), CSP) }
    };
    Response::builder().status(status).header(header::CONTENT_TYPE, kind).header(header::CONTENT_SECURITY_POLICY, csp)
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff").header(header::CACHE_CONTROL, "no-cache").body(body).unwrap_or_default()
}

/// The Electron version used this port. Both at once on the same data would overwrite each other's settings.
fn old_version_is_open() -> bool {
    use std::io::{Read, Write};
    let Ok(mut s) = std::net::TcpStream::connect_timeout(&([127, 0, 0, 1], 4319).into(), Duration::from_millis(300)) else { return false };
    let _ = s.set_read_timeout(Some(Duration::from_millis(800)));
    let _ = s.write_all(b"GET /api/hello?nonce=0123456789abcdef0123 HTTP/1.1\r\nHost: localhost:4319\r\nConnection: close\r\n\r\n");
    let mut t = String::new();
    let _ = s.read_to_string(&mut t);
    t.contains("\"app\":\"studycraft\"")
}

fn message(app: &AppHandle, text: &str) -> tauri::Result<()> {
    let safe = text.replace('&', "&amp;").replace('<', "&lt;");
    let html = format!("data:text/html;charset=utf-8,<body style='background:%231a1418;color:%23eee;font:16px sans-serif;padding:40px'><h2>Studymanabu could not start</h2><p>{safe}</p>");
    WebviewWindowBuilder::new(app, "main", WebviewUrl::External(html.parse().expect("a valid address"))).title("Studymanabu").inner_size(720., 320.).build()?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default();
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(w) = app.get_webview_window("main") { let _ = w.unminimize(); let _ = w.set_focus(); }
        }));
    }
    builder
        .plugin(tauri_plugin_opener::init())
        .manage(Closing { asked: AtomicBool::new(false), answered: AtomicBool::new(false) })
        .invoke_handler(tauri::generate_handler![kern, draussen, ablegen, fertig, warten])
        .register_asynchronous_uri_scheme_protocol("studycraft", |ctx, request, responder| {
            let (app, path) = (ctx.app_handle().clone(), request.uri().path().to_string());
            tauri::async_runtime::spawn_blocking(move || {
                let r = match app.try_state::<Arc<Kern>>() { Some(k) => page(&app, &k, &path), None => Response::default() };
                responder.respond(r)
            });
        })
        .setup(|app| {
            let h = app.handle().clone();
            let args: Vec<String> = std::env::args().collect();
            let own = args.iter().position(|a| a == "--data").and_then(|i| args.get(i + 1)).map(PathBuf::from);
            let data = match own.clone().or_else(kern::default_data_dir) { Some(d) => d, None => app.path().app_data_dir()? };
            if own.is_none() && old_version_is_open() { return Ok(message(&h, "The older version of Studymanabu is still open. Please close it and start again. (Die ältere Version ist noch offen. Bitte schließe sie zuerst.)")?); }
            let k = match Kern::open(&data, &app.package_info().version.to_string()) {
                Ok(k) => k,
                Err(e) => return Ok(message(&h, &format!("The data folder cannot be opened: {} ({})", data.display(), e.1))?),
            };
            k.keep_backups();
            app.manage(k);
            let guard = h.clone();
            #[allow(unused_mut)]
            let mut w = WebviewWindowBuilder::new(app, "main", WebviewUrl::CustomProtocol("studycraft://localhost/".parse()?))
                .on_navigation(move |u| {
                    let home = u.scheme() == "studycraft" || u.host_str() == Some("studycraft.localhost") || u.as_str() == "about:blank";
                    if !home { outside(&guard, u.as_str()); }
                    home
                });
            #[cfg(desktop)]
            { w = w.title("Studymanabu").inner_size(1400., 900.).min_inner_size(800., 520.).disable_drag_drop_handler().background_color(tauri::window::Color(26, 20, 24, 255)); }
            #[cfg(feature = "pruefung")]
            { w = w.on_document_title_changed(|_, t| println!("{t}")); }
            let _w = w.build()?;
            #[cfg(feature = "pruefung")]
            if let Some(js) = std::env::var_os("STUDYCRAFT_PRUEFUNG").and_then(|f| std::fs::read_to_string(f).ok()) {
                let v = _w.clone();
                std::thread::spawn(move || { std::thread::sleep(Duration::from_secs(3)); let _ = v.eval(&js); });
            }
            #[cfg(target_os = "linux")]
            _w.with_webview(|v| {
                use webkit2gtk::{WebContextExt, WebViewExt};
                if let Some(c) = v.inner().context() { c.set_spell_checking_enabled(true); c.set_spell_checking_languages(&["en_US", "de_DE"]); }
            })?;
            Ok(())
        })
        .on_window_event(|w, e| {
            let tauri::WindowEvent::CloseRequested { api, .. } = e else { return };
            let (app, closing) = (w.app_handle().clone(), w.state::<Closing>());
            let Some(view) = app.get_webview_window("main").filter(|_| app.try_state::<Arc<Kern>>().is_some()) else { return };
            if closing.asked.swap(true, Ordering::SeqCst) { return; }
            closing.answered.store(false, Ordering::SeqCst);
            api.prevent_close();
            let _ = view.eval("globalThis.studycraftClose ? studycraftClose() : __TAURI_INTERNALS__.invoke('fertig')");
            // An interface that hangs must not keep the window open forever.
            std::thread::spawn(move || { std::thread::sleep(Duration::from_secs(4)); if !app.state::<Closing>().answered.load(Ordering::SeqCst) { app.exit(0) } });
        })
        .run(tauri::generate_context!())
        .expect("Studymanabu could not start");
}
