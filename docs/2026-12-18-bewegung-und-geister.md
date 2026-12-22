# Zähler, Überblick, Röhrengeister und Masken (0.23.0)

## Erfahrungspunkte
`public/werkstatt/counter.js` zeichnet den Zähler. `split()` teilt einen Gewinn an jeder vollen Hundert, damit der Balken voll wird, aufleuchtet und neu beginnt. Beim Lernen steht er klein neben der Karte, nach der Runde als Ring. Gezählt wird weiterhin nur in `progress.js`.

## Überblick in der Bibliothek
`public/js/shelf.js` liest Ordner und Dokumente und öffnet sie mit `app.open()`. Es ändert nichts daran. Die einzige neue Einstellung heißt `libraryView` (`shelf` oder `list`). Suche und Filter zeigen immer die Liste.

## Röhrengeister
`public/werkstatt/pixel.js` (bis 0.23.0 `ghost.js`) zeichnet 16 Bilder je Geist auf 48 mal 48 Punkten. Das Umschalten übernimmt CSS, ohne CSS ist nur das erste Bild sichtbar.

Neue Arten kommen immer ans Ende von `miniLines`, weil jede Karte die Nummer ihrer Art speichert. Durch die acht neuen Arten ergibt derselbe Startwert bei neuen Würfen eine andere Art als vorher. Gespeicherte Karten sind davon nicht betroffen.

## Masken beim Abfragen
`public/js/maskReveal.js` schneidet eine Form in die Abdeckung. Aufgaben, Bewertung und Reihenfolge in `board-practice.js` sind unverändert. Spicken ändert keine Bewertung.

## Die Schar (1.1.0)
`public/werkstatt/flock.js` enthält nur Regeln und speichert nichts: `gather()` stellt Minis nach dem Fach mit der meisten Lernzeit zusammen, `behave()` sagt für einen Zeitpunkt, wohin ein Mini schaut und ob er schläft, redet, liest oder hüpft. Derselbe Zeitpunkt ergibt immer dasselbe Bild, deshalb lassen sich die Regeln ohne Fenster testen. Gezeichnet wird in `crowd.js`, und nur, was gerade zu sehen ist. Bei reduzierter Bewegung stehen alle still und schauen zum ausgewählten Mini.

## Gespräche und EP-Ring in der Schar (1.2.0)
Der Ring ist der Zähler aus `counter.js`, der jetzt auch ein Element statt fertigem Markup aufnimmt. Beim aktiven Mini läuft er vom zuletzt gesehenen Stand weiter, bei allen anderen füllt er sich nur (`quiet`).

`public/js/petTalk.js` sammelt die Fragen, `public/werkstatt/talk.js` regelt Ablauf und Paare. Gefragt wird nur aus gelernten Karten, nie aus privaten oder pausierten. **Wacklige und fällige Karten gelten als nicht gewusst und werden nur auf Klick aufgelöst**, damit niemand eine Antwort kurz vor der Wiederholung sieht. Bewertungen ändern sich dadurch nicht. Ein Mini ohne Fachfreund fragt einen der drei nächsten Nachbarn. Der Schalter steht als `crowdTalk` im Sammelbuch.

## Selbst antworten (1.3.0)
`checkAnswer()` in `petTalk.js` prüft getippte Antworten mit `judge()` aus `petQuiz.js`. Bei japanischen Karten zählen Bedeutung (auch eine einzelne aus einer Liste) und Lesung, in Kana oder lateinisch (`romaji()`); das abgefragte Wort selbst zählt nicht. Fragen zwei Karten dasselbe Wort ab, gelten beide Antworten.

Was ein Mini dadurch lernt, steht als `crowdBook` im Sammelbuch (`{seed: [Karten]}`, höchstens 300 je Mini). Beim nächsten Mal antwortet er selbst, **außer die Karte ist fällig**: Dann fragt er zurück, ohne die Lösung zu nennen. Antworten in der Schar sind Spiel. Sie ändern weder Bewertungen noch Erfahrungspunkte.

## Großer Mini ruhiger (1.3.1)
Der große Mini lief mit denselben 16 Bildern je Schleife wie die kleinen; in der Größe sah das nach Springen aus. Er nutzt jetzt 128 Bilder und eine längere Schleife (`painter(…, fine)`), die Augen wandern Punkt für Punkt (`easeGaze`). `draw()` begrenzt den Blick auf den Schirm oder den Körper in Augenhöhe, vorher rutschten die Augen bei 194 von 336 Formen über den Rand. Geprüft in `test/pixelface.test.js`.

## Großer Mini zeigte andere Minis (1.3.2)
Die eigentliche Ursache des „Umspringens“, 1.3.1 hatte sie nicht getroffen: `tube()` legte die drei Farbschichten für alle Minis auf dieselben drei Zwischenbilder. WebKit kopiert bei einem großen Ziel (dem großen Mini, 480 Punkte) erst später von dort, dann stand darin schon der zuletzt gemalte kleine Mini. Jetzt hat jedes Ziel eigene Schichten. **Nie Zwischenbilder zwischen verschiedenen Zielen teilen.** Nachweis in `test/tube.test.js`. Den Fehler zeigt nur WebKit mit Grafikkarte; zum Nachstellen reicht python3-gi mit WebKit2 4.1.
