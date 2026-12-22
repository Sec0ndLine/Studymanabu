// Studymanabu als eigenständige Desktop-App (Electron).
// Startet den unveränderten Studymanabu-Server unsichtbar im Hintergrund (mit der in Electron
// eingebauten Node-Laufzeit) und zeigt die Oberfläche in einem eigenen Fenster.
// Daten bleiben, wo sie immer waren: ~/.local/share/studycraft (bzw. --data / MERKBAUM_DATA).

const { app, BrowserWindow, shell, session, Menu } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { isOwn, isSafeExternal } = require('./links.js');

const PORT = Number(process.env.MERKBAUM_PORT) || 4319;
const URL = `http://localhost:${PORT}`;
const ORIGIN = new globalThis.URL(URL).origin;
const COOKIE = 'studycraft_sitzung';
const own = (url) => isOwn(url, ORIGIN);
const openOutside = (url) => { if (isSafeExternal(url)) shell.openExternal(url); };

let win = null;
let server = null;

// Server-Dateien: im fertigen AppImage unter resources/server, beim Entwickeln eine Ebene höher.
function serverDir() {
  const packed = path.join(process.resourcesPath || '', 'server');
  return fs.existsSync(path.join(packed, 'server.js')) ? packed : path.join(__dirname, '..');
}

/** Startet den Server und wartet, bis er den Zugangsschlüssel über die private Leitung (IPC) schickt. */
function startServer(timeoutMs = 20000) {
  const dir = serverDir();
  const extra = process.argv.slice(app.isPackaged ? 1 : 2).filter((a) => a !== '--no-sandbox');
  server = spawn(process.execPath, [path.join(dir, 'server.js'), '--port', String(PORT), ...extra], {
    cwd: dir,
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  // Läuft Studymanabu schon (z. B. alte Browser-Version), prüft der Server, ob es wirklich Studymanabu
  // ist, meldet den Schlüssel und beendet sich. Die App nutzt dann die laufende Instanz.
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), timeoutMs);
    const done = (token) => { clearTimeout(timer); resolve(token); };
    server.on('message', (m) => { if (m?.type === 'ready' && typeof m.token === 'string') done(m.token); });
    server.on('error', () => { server = null; done(null); });
    server.on('exit', () => { server = null; done(null); });
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 520,
    title: 'Studymanabu',
    backgroundColor: '#1a1418',
    icon: path.join(serverDir(), 'public', 'icon-512.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: true },
  });
  win.once('ready-to-show', () => win.show());

  win.on('closed', () => { win = null; });
  return win;
}

function errorPage(text) {
  const html = `<body style="background:#1a1418;color:#eee;font:15px sans-serif;padding:40px">
    <h2>Studymanabu konnte nicht starten</h2><p>${text}</p></body>`;
  win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  win.show();
}

// Gilt für jedes Fenster, auch für später geöffnete: Links nach außen gehen in den normalen Browser.
app.on('web-contents-created', (_, wc) => {
  wc.setWindowOpenHandler(({ url }) => {
    if (own(url)) return { action: 'allow' };
    openOutside(url);
    return { action: 'deny' };
  });
  const guard = (e, url) => { if (!own(url)) { e.preventDefault(); openOutside(url); } };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', guard);
  wc.on('will-attach-webview', (e) => e.preventDefault());
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    // Kamera/Mikrofon, Zwischenablage, Vollbild nur für Studymanabu selbst erlauben
    const allowed = new Set(['media', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen', 'notifications']);
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => {
      cb(allowed.has(perm) && own(details.requestingUrl || ''));
    });
    session.defaultSession.setPermissionCheckHandler((wc, perm, origin) => allowed.has(perm) && own(origin));

    createWindow();
    const token = await startServer();
    if (!win) return;
    if (token) {
      await session.defaultSession.cookies.set({ url: URL, name: COOKIE, value: token, httpOnly: true, sameSite: 'strict' });
      win.loadURL(URL);
    } else {
      errorPage(`Der interne Server hat auf Port ${PORT} nicht geantwortet. ` +
        'Belegt ein anderes Programm diesen Port?');
    }
  });

  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => { if (server) server.kill('SIGTERM'); });
}
