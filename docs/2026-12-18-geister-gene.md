# Geister-Gene und Schwerter (0.25.0)

Vier von fünf neuen Karten sind Geister aus dem Baukasten (`gestalt` = `mini113`). Ihr Aussehen steht als `genes` auf der Karte. Verschmolzene Karten sind es immer.

## Aufbau
`public/werkstatt/genes.js` enthält die Logik, `pixel.js` nur das Zeichnen.

- **Körper** (`BODY`): 59 Formen in sechs Klassen (`CLASSES`: Waffe, Tier, Fabelwesen, Ritter, Monster, Wunderling) mit festem Anteil an neuen Karten. Jeder hat eigene Teile (`a|b` wählt eines), Namen und Plätze, die frei bleiben müssen (`no`, Ausnahmen in `keep`).
- **Plätze** (`SLOT`): Ohren, Kopf, Rücken, Schwanz, Hand, Haut, Gesicht, Hals, Füße, Luft. Jedes Teil hat genau einen Platz.
- **Welten** (`WORLD`): elf Themen. Sie bestimmen, welche Körper, Teile, Farben und Untergründe zusammenpassen. Etwa jeder dritte Geist leiht sich eine Art von Teil aus einer zweiten Welt.
- **Regeln** (`tidy`): Große Hüte schließen Ohren aus, Flügel und Stäbe schließen sich aus, Regen gibt es nur an Wolken. Was `tidy` zurückgibt, ist immer gültig.
- **Vererbung** (`breed`): Körper und Grundfarbe kommen von einem Elternteil, die Zweitfarbe von einem anderen, jedes Merkmal von jemandem, der es hat. Zu etwa 10 % entsteht etwas Neues. Auch die 112 älteren Arten können vererben (`genesOf`).

Seltene Karten tragen mehr Schmuck. Er erscheint erst ab Stufe zwei, denn beim Schlüpfen darf das Bild den Rang nicht verraten.

## Etwas Neues hinzufügen
1. Teil: Zeichnung in `pixel.js` unter `part`, hinter dem Körper zusätzlich in `BACK`, hohe Teile in `HIGH`. Dann in `SLOT` und bei mindestens einer Welt eintragen, auf Wunsch ein Wort in `WORD`.
2. Körper: Form in `BODY` von `pixel.js`, Gesichtshöhe in `FACE`, dann `BODY` in `genes.js` und eine Welt.
3. `test/genes.test.js` prüft Regeln, Gesichter und Schwertspitzen für alle Körper.

Teile nie umbenennen oder entfernen: Ihre Namen sind auf den Karten gespeichert.

## Schwerter
`public/werkstatt/sword.js`: E in der Schar hebt das Schwert auf der Bühne auf. Es ersetzt für 30 Sekunden den Mauszeiger, die Spitze ist der Klickpunkt. E oder Esc legt es ab. In Textfeldern erscheint der normale Textzeiger.

## Entwürfe einer lokalen KI
`public/werkstatt/entwurf.js` erzeugt den Prompt (`designPrompt`) und ein JSON-Schema (`designSchema`) direkt aus den Tabellen. `fromDesign` macht aus jeder Antwort einen gültigen Geist: Unbekannte Wörter fallen weg, gesperrte Plätze bleiben leer, zu dunkle Farben werden heller. Der fertige Prompt steht in [geister-prompt.txt](geister-prompt.txt). Nach Änderungen am Baukasten neu erzeugen, der Test sagt den Befehl.

Getestet mit Qwen 3.8 27B. Denkende Modelle brauchen `"reasoning_effort": "none"`, sonst dauert eine Antwort ein Vielfaches.

## Mini-Begleiter auf dem Canvas
- `public/js/companion.js`: läuft mit der Ansicht mit, setzt sich neben die gewählte Notiz, zeigt Sprechblasen. Er ändert nie etwas am Canvas, schreibt keine Wiederholung und vergibt keine Punkte. Beim Abfragen und im Fokus ist er weg, beim Zeichnen nimmt er keine Klicks an.
- `public/js/petSpeech.js`: was er sagt. Karten des Canvas (wacklige zuerst), Lücken, Sätze aus den Notizen, eigene Fragen, Sätze der lokalen KI.
- KI-Anfragen laufen über `aiview.js` (`petView`) und tragen `localOnly`. Der Server lehnt sie ab, wenn die eingestellte Adresse nicht zu diesem Rechner gehört.

## Seit 1.0.0
- **Lerndinge** (Klasse `ding`): Buch, Kerze, Bleistift, Tintenfass, Glühbirne, Globus, Sanduhr.
- **White Edition** (`genes.white`, `whiteRoll`): etwa jede siebte neue Karte ist schneeweiß wie die ersten Röhrengeister, die meisten davon in einer der acht ersten Formen. Sie wird vererbt und hat keine Zweitfarbe.
- **Dialogbox** (`public/js/petBox.js`): Text Buchstabe für Buchstabe, Eingabefeld, Wortsteine. Bei reduzierter Bewegung erscheint der Text sofort.
- **Wortspiele** (`public/js/petQuiz.js`): `judge` verzeiht Tippfehler erst ab sieben Buchstaben und nie bei Zahlen. Private Notizen liefern nie Auswahlwörter.
- **Platz** (Einstellung `miniPetSeats`, je Canvas): Dort bleibt der Begleiter sitzen und redet nur auf Klick.
- **Fachgeist** (`public/js/fachgeist.js`, Einstellung `fachgeister`): Die lokale KI entwirft ihn aus den nicht privaten Notizen eines Canvas. Größe und Schmuck folgen allein dem Lernstand der Karten dort und gehen zurück, wenn nichts wiederholt wird.
- E auf dem Canvas hebt ein Schwert nur auf, wenn die Maus bei ihm ist. Sonst bleibt E der Radierer.

Die gezeichneten Minis (SVG) von vor 0.24.0 sind nicht mehr im Programm, nur noch im Git-Verlauf vor Version 0.24.0. Ihre 112 Arten gibt es weiter, als Pixelfassung.
