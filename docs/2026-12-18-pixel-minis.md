# Pixel-Minis und Schar (0.24.0)

## Zeichnung
`public/werkstatt/pixel.js` zeichnet jeden Mini auf 48 mal 48 Punkten. Eine Art besteht aus drei Angaben: Körper (`BODY`), feste Merkmale (`KIND`) und Zusätze ab Stufe zwei (`EXTRA`).

Gespeicherte Karten behalten Art, Farbe, Rang, Level und Lernzeit. Geändert hat sich nur das Bild.

## Farben
`coatRoll()` würfelt aus dem Startwert der Karte: 40 % tragen die Farben ihrer Art, 58 % eine von neun Farben, 2 % wechseln durch alle. Die Farbe verrät nichts über den Rang. Karten von früher haben kein `coat` und sehen farblich aus wie bisher.

## Neue Arten
Vor neuen Arten beachten: Jede Karte speichert die Nummer ihrer Art. `tracks` und `ghostLines` dürfen deshalb nicht mehr länger werden, sonst verschieben sich alle Nummern dahinter. Alles Neue gehört deshalb in den Baukasten, siehe [Geister-Gene](2026-12-18-geister-gene.md).

## Schar
`public/werkstatt/crowd.js` zeigt alle Minis auf einmal. Gezeichnet wird nur, was zu sehen ist. Die gewählte Ansicht steht als `albumView` (`karten` oder `schar`) bei den Minis.
