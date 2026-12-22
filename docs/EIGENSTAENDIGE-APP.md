# Die eigenständige App

Seit 1.0.0 braucht Studymanabu weder Electron noch Node.js.

| Teil | Ort | Aufgabe |
|---|---|---|
| Oberfläche | `public/` | unverändert, reines JavaScript |
| Leitung | `public/js/net.js` | In der App ein direkter Aufruf des Kerns, im Browser `fetch` zum Entwicklungsserver |
| Kern | `app/kern/` | Rust ohne Fenster: Datenbank, Anhänge, Sicherungen, KI-Anbindung |
| Fenster | `app/fenster/` | Tauri 2: Fenster, Links nach draußen, Speichern in „Downloads“, Schließen erst nach dem Sichern |
| Bau | `app/bau/` | Container für Linux und Windows |

## Regeln

- **Kern und `server.js` antworten gleich.** Wer eine Adresse unter `/api/` ändert, ändert beide. `test/kern.test.js` stellt beiden dieselben Fragen und vergleicht auch, was an eine KI geschickt wird.
- **Kein Port, kein Schlüssel.** Die App öffnet keinen Anschluss. Der Zugangsschlüssel aus `server.js` betrifft nur noch die Entwicklung im Browser.
- **Eigener Inhalt, strenge CSP.** Die Oberfläche kommt über `studycraft://` aus dem Programm. Anhänge aus `/files/` dürfen keine Skripte ausführen. Fremde Adressen öffnet immer der normale Browser.
- **Derselbe Datenordner** wie früher. Ist die ältere Version noch offen, startet die App nicht, damit sich beide nicht überschreiben.
- Version an vier Stellen: `package.json`, `desktop/`, `app/kern/Cargo.toml`, `app/fenster/Cargo.toml`. Ein Test vergleicht sie.

## Android, der nächste Schritt

Kern und Oberfläche sind dafür vorbereitet: Das Fenster ist eine Bibliothek mit Einstiegspunkt für Mobilgeräte, der Datenordner kommt dort vom System, und Anfragen laufen über Aufrufe statt über Adressen (Android gibt bei eigenen Adressen keine Inhalte weiter). Es fehlen:

1. Container mit Android-SDK, NDK und Java, dann `cargo tauri android init`.
2. Bedienung für kleine Bildschirme: Leiste, Canvas-Werkzeuge, Begleiter.
3. Abgleich zwischen Rechner und Telefon. Ohne ihn hat jedes Gerät eigene Daten.

## Veröffentlichen

1. `SUPPORT_URL` in `public/js/support.js` eintragen, sonst erscheint kein Spendenknopf.
2. Beide Pakete bauen, Prüfsummen (`sha256sum`) und `app/LIZENZEN-RUST.txt` dazulegen. Das Windows-Programm vorher auf einem echten Windows-Rechner starten, hier wurde es nur gebaut.
3. Windows-Programme ohne Signatur lösen eine Warnung aus. Eine Signatur kostet Geld oder läuft über ein Programm für quelloffene Software.

## Geschwindigkeit

Gemessen auf einem Linux-Rechner mit NVIDIA-Karte, Zeit je Bild in der Mitte / bei den langsamsten 5 %: Canvas verschieben 17 bis 33 / 34 ms, mit Electron 17 / 17 ms. Der eigene Code braucht davon 2 ms, der Rest ist das Zeichnen von WebKitGTK. Fünf Umgebungsvariablen brachten nichts. Windows und Android zeichnen mit Chromium.
