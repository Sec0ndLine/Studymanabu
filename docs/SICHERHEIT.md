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

## Vor dem Import fremder Kartensets (noch nicht gebaut)
1. Eigenes Datenformat mit fester Feldliste; unbekannte Felder verwerfen, Längen und Anzahl begrenzen.
2. IDs beim Import neu vergeben, damit ein Set keine vorhandenen Notizen überschreibt.
3. Bilder nur als PNG, JPEG, GIF oder WebP, kein SVG, keine Internetadressen.
4. Animationen als Daten (Bausteine mit Parametern), nie als Code.
5. Fremde Texte gelten für die KI als Daten. Importierte Karten kennzeichnen, Änderungen weiterhin nur mit Bestätigung.
6. Vor jedem Import eine Sicherung anlegen.

## Arbeiten am Code
- Vor dem Bearbeiten `git status`: Fremde, nicht festgehaltene Änderungen bedeuten, dass noch jemand daran arbeitet. Dann nicht bauen und nicht installieren.
- Nach jeder fertigen Änderung committen, gebaut wird nur aus einem sauberen Stand.
- Vor jedem Build: Tests, `npm audit` in `desktop/`, neueste Electron-Version prüfen.
- In der App (`app/`) gibt es keinen Server: Jede Anfrage kommt aus dem eigenen Fenster. Neue Befehle in `app/fenster/src/lib.rs` prüfen ihre Eingaben selbst, öffnen nur `http`, `https` und `mailto` und überschreiben keine Dateien.
- Das Merkmal `pruefung` führt ein fremdes Skript aus und gehört nie in eine Weitergabe.
- Eingetippte Antworten im Canvas-Begleiter bleiben im Fenster und werden nicht gespeichert.
