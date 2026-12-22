# Minis greifen, schneiden und merken lassen (Entwurf)

## Warum
Das Canvas soll beim Lernen frei werden, und trotzdem soll man spüren, dass das Wissen bei jemandem wohnt. Ein Mini nimmt einen gelernten Bereich auf, bewahrt ihn auf und fragt ihn danach ab (Wahl am 19.12.2026: „Aufbewahren und danach abfragen“).

## Was man sieht
1. **Greifen:** Ein Mini lässt sich mit der Maus hochheben. Er baumelt, zappelt und federt beim Loslassen nach. Schleime ziehen sich dabei lang.
2. **Schneiden:** Wer Karten löscht, sieht den Mini dorthin teleportieren und sie mit einem Schnitt zerteilen. Mehrere Karten: ein großer Schnitt. Danach ist er wieder, wo er war.
3. **Merken:** Rechtsklick auf Karte, Auswahl oder Bereich → „Vom Mini aufsaugen lassen“. Er läuft hin, der Mund wird ein O, die Karte wackelt und verschwindet im Strudel. Schleime saugen so; alle anderen stecken die Karte vorerst mit einem Hüpfer ein, eigene Gesten kommen später.
4. **Wohnen:** Ist noch kein Bewohner in der Nähe (600 Canvas-Einheiten), wählt man einen Mini aus dem Sammelbuch. Er bleibt dort und läuft nur in seinem Bereich herum. Ziehen versetzt sein Zuhause. Auf einem Canvas können mehrere Minis wohnen, jeder einmal.
5. **Abfragen:** Nach dem Fressen schlägt er eine Frage vor: „Soll ich dich das fragen?“ mit **Ja**, **Anpassen**, **Nicht nötig**. Erst bei Ja entsteht eine Karteikarte, in einem Stapel mit seinem Namen. Sie kommt ganz normal beim täglichen Lernen dran.
6. **Wissen öffnen:** Klick auf den Bewohner zeigt seinen Bereich als verkleinerte Karte mit Verbindungen, dazu offene Fragen und Lernstand. Knöpfe: Abfragen, Karte zurückholen, Alles zurückholen, Als Lern-Map speichern. Das Gespräch bleibt beim Rechtsklick.

7. **Arme:** Minis ohne Arme bekommen kleine. Sie hängen, gehen bei Freude hoch und fuchteln beim Tragen. Gezeichnet, nicht gespeichert, also auch bei allen vorhandenen Minis. Wer schon Flügel, Flossen oder ein Werkzeug in beiden Händen hat, bleibt, wie er ist.
8. **Futter:** Was ein Bewohner sich merkt, verändert ihn. Das Fach wird aus Kartentext, Ordner und Name des Canvas gelesen (15 Fächer, `food.js`), ohne KI. 1, 3 und 6 Karten sind die drei Stufen. Holt man alles zurück, sieht er aus wie vorher. Die Karte im Sammelbuch ändert sich nie.

## Regeln
- Bestehende Canvas-Funktionen bleiben, wie sie sind. Neu sind nur ein Menüpunkt und die Bewohner.
- **Nichts geht verloren.** Fressen blendet aus und löscht nicht. Fehlt der Bewohner aus irgendeinem Grund, ist die Karte wieder sichtbar.
- Löschen und Fressen sind sofort gespeichert, die Animation läuft nur als Bild darüber. „Rückgängig“ geht jederzeit, auch mitten in der Animation.
- Karteikarten entstehen nur nach ausdrücklichem Ja. Der Text der Notiz ändert sich nie.
- Private Notizen gehen nie an eine KI. Fragen dazu sind ebenfalls privat.
- „Reduzierte Bewegung“: keine Animation, gleiches Ergebnis.
- Nur Auswahl-Löschen zeigt den Schnitt, der Radierer und Strg+X nicht. Ist der Mini aus, wird nur gelöscht.

## Wege, die wir hatten
- **Ausblenden mit Merkmal an der Karte (gewählt):** nutzt den Weg eingeklappter Bereiche. Rückgängig, Suche und Alles-Zeigen funktionieren dadurch schon fast von allein.
- **Auf ein eigenes Canvas verschieben:** sauber getrennt, aber Verbindungen nach außen gingen verloren und Zurückholen wäre heikel.
- **Inhalt in den Mini kopieren und Karte löschen:** einfach, aber ein Fehler dort kostet Notizen.

Fragen liegen in einem Stapel je Bewohner statt an der Notiz, weil auch Haftnotizen und Texte Fragen bekommen sollen und die Notiz unverändert bleibt.

## Im Einzelnen (meine Festlegungen)
- Merkbar sind Notiz, Haftnotiz, Text, Form und Bild. Ein Bereich wird samt Inhalt gemerkt. Pfeile verschwinden und kommen mit ihren Karten. Zeichnungen bleiben liegen (seit 1.5.0 kommen die in einem Bereich mit).
- Vorschlag für die Frage: Steht in der Notiz schon `Frage >> Antwort`, nimmt er das. Sonst fragt er die lokale KI. Ohne KI öffnet „Anpassen“ ein Formular mit dem Notiztext als Antwort. Hat die Notiz schon Karteikarten, schlägt er nichts vor.
- Bei mehreren Karten auf einmal kommen die Vorschläge nacheinander, höchstens fünf, jederzeit abbrechbar.
- Offene Fragen sind Sätze mit Fragezeichen in den gemerkten Karten.
- Die Lern-Map ist ein neues Canvas mit eigenständigen Kopien. Sie überlebt also, wenn das alte Canvas gelöscht wird. Der Stapel mit den Fragen bleibt derselbe.
- Führt die Suche zu einer gemerkten Karte, öffnet sich das Wissen des Bewohners mit dieser Karte.
- Zurückgeholte Karten behalten ihre Fragen. Ein Bewohner ohne Karten ist nicht zu sehen.
- Wohnt der aktive Mini auf diesem Canvas, läuft er dort nicht zusätzlich als Begleiter herum.

## Nicht dabei
Eigene Fressgesten für weitere Arten, automatische Verbindungen zwischen Bewohnern, Schnitt und Fressen in Dokumenten.

## So gebaut (1.4.0, alles in einer Ausgabe)
- `miniMoves.js` rechnet Bewegung, `miniActs.js` zeigt Schnitt und Strudel mit Kopien der Karten, `homes.js` hält alle Regeln der Bewohner, `residents.js` zeigt sie, `knowledge.js` ist das Wissensfenster.
- Ein gemerktes Element trägt nur `eaten: <Bewohner>`. Die Bewohner stehen in der Einstellung `miniHomes` je Canvas.
- „Abfragen“ lernt mit `#/review/mini:<Canvas>:<Bewohner>`, also sein Stapel und die Karten seiner Notizen.
- Der O-Mund wird an den gemalten Bildpunkten gemessen. Ausgerechnet je Körper lag er bei Spinne, Axt und Wolke daneben.
