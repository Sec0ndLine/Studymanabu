# Sicherheit in Studymanabu

Regeln für alle, die am Code arbeiten (Menschen und KI-Sitzungen). Jede Regel hat Tests.

## Zugang
- Alles unter `/api/` und `/files/` braucht den Zugangsschlüssel aus `<Datenordner>/server.token` (nur für den eigenen Benutzer lesbar). Ohne Schlüssel erreichbar sind nur Programmdateien, `/login` und `/api/hello`.
- Die Desktop-App bekommt den Schlüssel über IPC und setzt ihn als HttpOnly-Cookie. Im Browser: `node server.js --open` (Einmal-Code).
- Skripte und Tests: Header `Authorization: Bearer <Inhalt von server.token>`.
- Grenze: Programme, die unter demselben Benutzer ohne Sandbox laufen, können den Datenordner direkt lesen.

## KI
- Was die KI sieht, kommt ausschließlich aus `public/js/aiview.js`. Neue KI-Funktionen lesen Notizen nie direkt über `store.js` oder `kb.js`. `tutor.ask()` bekommt deshalb eine Funktion, die ihren Text dort holt; bei `null` erklärt die App, warum nichts gesendet wird.
- Der Tutor merkt sich über `record()`, was er gezeigt hat. Wird davon etwas privat, beginnt das Gespräch neu.
- Was ohne Klick an eine KI geht (Mini-Begleiter), trägt `localOnly`: Der Server schickt es nur an eine Adresse dieses Rechners.
- Ein API-Schlüssel geht nur an die Adresse, für die er eingegeben wurde. Weiterleitungen werden nicht verfolgt.

## Fenster und Inhalte
- Adressen mit `desktop/links.js` prüfen, nie mit `startsWith`.
- Die CSP lädt nur eigene Inhalte, auch keine Bilder aus dem Internet (sie könnten verraten, wann du lernst).
- Nutzertexte nur über `render()`/`esc()` aus `markup.js` in HTML einsetzen.

## Import aus Anki

Die Datei gilt als fremd (`zip.js`, `sqlite.js`, `zstd.js`, `ankiRead.js`, `ankiHtml.js`, `ankiImport.js`):

1. Gelesen wird in der Seite selbst. Nichts wird hochgeladen, kein Name aus dem Archiv wird als Dateipfad benutzt.
2. Grenzen für Dateigröße, entpackte Größe, Anzahl der Einträge, Notizen und Karten, Tiefe und Seitenschleifen. Fehlerhafte Dateien enden in einer Meldung, ohne halben Import.
3. Feste Feldliste, neue IDs, vorhandene Notizen werden nie überschrieben. Importierte Karten tragen das Feld `anki`.
4. HTML wird zu reinem Text mit den eigenen Auszeichnungen; Skripte und Stile fallen weg. Angezeigt wird weiter nur über `render()`.
5. Bilder nur als PNG, JPEG, GIF oder WebP (am Inhalt geprüft), kein SVG, keine Internetadressen. `render()` zeigt nur Bilder aus `/files/`.
6. Vor jedem Import wird eine Sicherung angelegt; schlägt sie fehl, wird nichts importiert.

## Arbeiten am Code
- Vor dem Bearbeiten `git status`: Fremde, nicht festgehaltene Änderungen bedeuten, dass noch jemand daran arbeitet. Dann nicht bauen und nicht installieren.
- Nach jeder fertigen Änderung committen, gebaut wird nur aus einem sauberen Stand.
- Vor jedem Build: Tests, `npm audit` in `desktop/`, neueste Electron-Version prüfen.
- In der App (`app/`) gibt es keinen Server: Jede Anfrage kommt aus dem eigenen Fenster. Neue Befehle in `app/fenster/src/lib.rs` prüfen ihre Eingaben selbst, öffnen nur `http`, `https` und `mailto` und überschreiben keine Dateien.
- Das Merkmal `pruefung` führt ein fremdes Skript aus und gehört nie in eine Weitergabe.
- Eingetippte Antworten im Canvas-Begleiter bleiben im Fenster und werden nicht gespeichert.
