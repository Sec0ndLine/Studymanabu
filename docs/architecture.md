# Architecture

For everyone who wants to understand or change the code. The main idea: **one interface, two ways to run it.**

```mermaid
flowchart TD
    UI["Interface<br/>public/ · plain JavaScript"]
    NET["net.js<br/>the only way out"]
    WIN["App window<br/>app/fenster · Tauri 2"]
    CORE["Core<br/>app/kern · Rust"]
    DEV["Development server<br/>server.js · Node.js"]
    DATA[("Data folder<br/>SQLite, pictures, backups")]
    AI["AI provider<br/>optional"]

    UI --> NET
    NET -->|"in the app: direct call"| WIN
    WIN --> CORE
    NET -->|"in the browser: fetch"| DEV
    CORE --> DATA
    DEV --> DATA
    CORE -.-> AI
    DEV -.-> AI
```

## The parts

| Folder | Task |
|---|---|
| `public/` | The whole interface. No framework and no build step: the browser runs the files as they are. |
| `public/werkstatt/` | The Minis: how they look, move and hatch |
| `app/kern/` | The core in Rust: database, pictures, backups, AI connection. It knows nothing about windows. |
| `app/fenster/` | The window: shows the interface, opens links outside, saves before closing |
| `app/bau/` | Builds everything in a container |
| `server.js`, `ai.js` | The same answers as the core, for development in a browser |
| `test/` | All tests, run with Node.js alone |

`desktop/`, `linux/` and `windows/` belong to older ways of installing the app.

## Why two back ends?

The browser version starts in a second and needs no Rust, which is handy for work on the interface. The price: whoever changes an address under `/api/` changes both. `test/kern.test.js` asks both the same questions and compares the answers.

## How data moves

1. All notes, cards and items are loaded once and kept in memory (`public/js/store.js`).
2. A change is visible immediately and can be undone.
3. Shortly after, all changes are sent together to `/api/ops` and stored in the database.
4. If saving fails, the app says so and tries again.

| Address | Task |
|---|---|
| `GET /api/all` | everything at the start |
| `POST /api/ops` | save changes |
| `POST /api/files` | store a picture |
| `GET /api/backups`, `POST /api/backup`, `/api/restore`, `/api/backup-target` | backups |
| `GET` and `POST /api/ai/config` | AI settings, never with the key in the answer |
| `POST /api/ai/chat` | one request to the AI |

## Good places to start reading

| If you are interested in | Read |
|---|---|
| when a card comes back | `public/js/fsrs.js` |
| how text becomes a card | `public/js/cards.js` |
| the canvas | `public/js/canvas.js`, `public/js/camera.js` |
| what an AI may see | `public/js/aiview.js` |
| translations | `public/js/i18n.js`, where the German text is the key |

## Security in the code

- Text from notes only become HTML through `render()` and `esc()` in `markup.js`.
- A strict content security policy allows only the app's own files.
- The app has no open port. The development server listens on your own computer only and asks for an access key.
- What an AI sees only comes from `aiview.js`. It leaves out everything private, and a test looks for ways around it.

The binding rules are in [SICHERHEIT.md](SICHERHEIT.md) (German).

## Build and release

`app/bau/bauen.sh linux` builds the `.deb` and the AppImage with Docker. A tag such as `v1.8.0` starts [the release workflow](../.github/workflows/release.yml): it runs the tests, builds the same files on GitHub's own machines, adds checksums and prepares a **draft**. A person tests the files and publishes them.
