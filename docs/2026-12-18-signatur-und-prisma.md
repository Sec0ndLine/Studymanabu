# Signatur, Prisma und einzigartige Muster (0.15.0)

- **Ziel:** Karten aus Lebende-Edition.html in der App erleben; Rückseiten glänzen und verändern ihre Farben; jeder neue Mini ist ein Einzelstück wie ein CS:GO-Skin.
- **Signatur:** Lernzeit je Stapel, sonst Ordner oder Dokument (`werkstatt/signature.js`, `js/miniTime.js`). Sternbilder ab 1.000 Stunden.
- **Muster:** `werkstatt/pattern.js`. `press()` legt das Muster fest, bevor der Mini ins Sammelbuch kommt: Überdruck, Farbverlauf, Drehung, Ausschnitt, Nummer. Es wird mit der Sammlung abgeglichen. Ausgabe 1 (`print.v === 1`) bleibt unverändert. Tabellen und Reihenfolge der Zufallswerte nicht ändern, sonst ändern sich gezogene Karten.
- **Bewegung:** `werkstatt/prism.js`, ein gemeinsamer WebGL-Kontext für alle Karten, etwa 30 Bilder pro Sekunde, nur sichtbare umgedrehte Karten. Ohne WebGL das gedruckte Motiv, bei reduzierter Bewegung ein Standbild.
- **Vorschau:** `werkstatt/preview.js`, arbeitet auf Kopien und speichert nichts.
- **Ansätze:** CSS-Filter (zu flach), vorgerenderte Videos (nicht einzigartig), Shader (gewählt).

## Nachtrag 0.16.0
- **Oberfläche nach Seltenheit** (`surface()` in `pattern.js`): Gewöhnlich/Ungewöhnlich matt, Selten spiegelnd, ab Episch Holo. Perlmutt und Splitter spiegeln immer, Holo ab Selten. Farbwechsel nur ab Selten.
- **Motivbewegung** gilt für jede Seltenheit: Dornenstern endloser Tunnel, Sonnenfinsternis und Mondklinge Sternenflug, Geisterfeuer echte Flammen.

## Nachtrag 0.17.0
- **Fusion** (`fusion.js`, `fusionTable.js`): 3, 4, 5, 6, 7, 8 Karten eines Rangs ergeben eine des nächsten. Eigene Lernzeit beginnt bei 0, `fusion.ms` trägt die geerbte Zeit, Gesamtzeit = beides. Verbrauchte Karten liegen in `forge.archive`.
- **Schlüpfen** (`hatch.js`): Die Karte ist vor der Animation gespeichert. Das Ei trägt ihr Muster.
- **Stimmung** (`mood()` in `progress.js`): 0 glimmt, 0,45 ruhig, 1 nach zehn richtigen Antworten in Folge. Nach 30 Minuten Pause lässt sie nach, nach einem Tag glimmt sie.
- **Rüstkammer** entfernt (`forge.js`, `base.js`). Gespeicherte Ausrüstung bleibt in den Daten, wird aber nicht mehr gezeigt.

## Nachtrag 0.20.0
- **Durchbruch** (`breakthrough.js`): Nur neue Karten. Ei platzt, Karte fliegt, eine Mauer je Rang, zerfällt in Lichtbänder, wird im echten Rang wiedergeboren. Bis dahin verrät weder Farbe noch Dauer des Eis den Rang. Verschmolzene Karten schlüpfen wie bisher, ihr Rang steht fest.
- `draw(t)` hängt nur von der Zeit ab, `stop()` räumt alles auf. Die Seite dahinter wird über `translate`/`rotate` angestoßen, damit vorhandene `transform` bleiben.
- Mauern liegen mindestens 334 ms auseinander (höchstens drei Blitze pro Sekunde, siehe Test).
