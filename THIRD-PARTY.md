# Fremde Bestandteile

Der Quellcode von Studymanabu steht unter der MIT-Lizenz (siehe [LICENSE](LICENSE)). Für diese Teile gilt etwas anderes:

| Teil | Herkunft | Lizenz |
|---|---|---|
| `public/werkstatt/black-hole.png`, `public/werkstatt/star-fall.png`, Figuren und Effekte in `tide.js` | PixelFX, © 2026 Patch, © 2026 Hugo Duprez | MIT, Text in `public/werkstatt/PixelFX-LICENSE.txt` |
| Formeln und Standardgewichte in `public/js/fsrs.js` | FSRS-5, Open Spaced Repetition | Nennung im Dateikopf |

In der fertigen App stecken außerdem Tauri und weitere Rust-Pakete sowie SQLite (gemeinfrei). Alle Namen und Lizenztexte stehen in [app/LIZENZEN-RUST.txt](app/LIZENZEN-RUST.txt) und gehören zu jeder Weitergabe. Neu erzeugen: `werkzeuge/rust-lizenzen.py`. Keine dieser Lizenzen verlangt, dass Studymanabu seine eigene ändert.

Nicht im Repository, aber beim Bauen oder Prüfen verwendet: Electron (MIT, enthält Chromium mit eigenen Lizenzen), electron-builder (MIT), nspell (MIT).
