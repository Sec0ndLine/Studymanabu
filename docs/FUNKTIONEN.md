# Alle Funktionen

Die ausführliche Liste. Den Überblick gibt die [Startseite](../README.de.md).

**Canvas**
- Unendliche Fläche, Zoom 0,1 % bis 6400 %. Positionen werden relativ zur Kamera gezeichnet, deshalb bleibt auch bei
  Koordinaten in Milliardenhöhe alles scharf und exakt.
- Nur Sichtbares wird gezeichnet; weit herausgezoomt werden Karten zu einfachen Flächen (schnell auch bei vielen Elementen).
- Notizen auf dem Canvas sind echte Notizen: `Frage >> Antwort` lässt sich per Rechtsklick zur Karteikarte machen, das Canvas erscheint zusätzlich als Gliederung.
- Mindmap-Tempo: beim Schreiben einer Notiz legt **Tab** eine verbundene Unter-Notiz an, **Enter** eine Geschwister-Notiz.
- Haftnotizen, Text, Rechteck, Ellipse, Pfeile (auch zwischen Elementen, beschriftbar), Bereiche (Frames), Bilder (einfügen/ziehen).
- Stift mit Druckstärke und Textmarker; mit Stift verschiebt der Finger nur (Handballen-Erkennung). Radierer, Lasso.
- Minikarte, Bereiche-Liste, gespeicherte Ansichten, „Alles zeigen“ (Umschalt+1), „Auswahl zeigen“ (Umschalt+2).
- Werkzeugleiste am Griff (⋮⋮) an jeden Rand ziehen (unten, oben, links, rechts) oder per Rechtsklick auf die Leiste
  wählen; die Position wird gemerkt. Karten liegen nie über den Leisten. Die Minikarte lässt sich am Griff in jede
  Ecke ziehen (oder per Rechtsklick wählen).
- Verbinden durch Ziehen: Beim Hovern oder Auswählen einer Notiz/Karteikarte/Haftnotiz erscheinen vier Punkte am Rand.
  Von dort auf eine andere Karte ziehen = verbundener Pfeil, ins Leere ziehen = neue verbundene Notiz. Die Enden eines
  ausgewählten Pfeils lassen sich auf Karten ziehen (verbinden) oder ins Leere (lösen). Verbundene Pfeile wandern mit.
  Schneller: **Strg + Ziehen** von einer Karte aus (ohne die Punkte zu treffen), oder zwei Karten auswählen und **C**
  drücken bzw. „Verbinden“ in der Auswahlleiste (Pfeil von der zuerst gewählten zur zweiten).
- Größe ändern: Ausgewählte Elemente (Notizen, Haftnotizen, Text, Formen, Bilder, Bereiche) haben 8 Griffe an Ecken
  und Kanten. Text bricht beim Ziehen neu um, eine Karte wird nie kleiner als ihr Text; Bilder bleiben unverzerrt.
  Mehrere ausgewählte Elemente (auch Zeichnungen) werden gemeinsam skaliert, Abstände wachsen mit.
  Doppelklick auf einen Griff: Höhe wieder an den Text anpassen.
- Text formatieren: Beim Bearbeiten erscheint eine Formatleiste – Fett (Strg+B), Kursiv (Strg+I), Unterstrichen
  (Strg+U), Durchgestrichen, Textfarbe, Überschrift (`# `, `## `), Aufzählung (`- `, Strg+Umschalt+8), nummerierte
  Liste (`1. `, Strg+Umschalt+7), Ausrichtung links/Mitte/rechts und bei Haftnotizen/Formen oben/Mitte/unten.
  In einer Listenzeile setzt Enter den nächsten Punkt, ein leerer Punkt beendet die Liste.
- Stift/Marker: die Strichstärken erscheinen als Punkte in der gewählten Farbe direkt über der aktiven Farbe.
- Bereiche (F): Rahmen dünn gestrichelt / dick gestrichelt / dick durchgezogen, Titel klein / mittel / groß und eine
  Farbe – in der Auswahlleiste oder per Rechtsklick. Umbenennen per Doppelklick, Enter oder Rechtsklick. Weit
  herausgezoomt steht der Name groß in der Mitte des Bereichs (anklicken wählt ihn aus).
- Mittlere Maustaste: nur umschauen (verschieben). Das unter Linux übliche Einfügen der markierten Textstelle ist auf
  dem Canvas abgeschaltet.
- Dokumente aus der Seitenleiste aufs Canvas ziehen = eingebettet (ein Inhalt, mehrere Orte).

**Ordner**: Rechtsklick in der Seitenleiste legt Notizen, Canvas und (Unter-)Ordner an. Einträge per Drag & Drop
oder „Verschieben nach …“ einsortieren, direkt umbenennen, ganze Ordner lernen. „Auflösen“ behält den Inhalt;
Löschen lässt sich rückgängig machen.

**Notizen**: Gliederungs-Editor mit Tastatursteuerung, `[[Verweise]]` mit Vorschlägen und Rückverweisen, `/`-Befehle,
Mehrzeilen-Einfügen, Drag & Drop, privat-Markierung.

**Karteikarten** entstehen nur, wenn du es willst: mit „+ Neue Karte“ in einem Stapel, per Rechtsklick auf eine Notiz
(„Karteikarte erstellen …“), über die Karteikarten-Knöpfe und `/`-Befehle im Editor oder durch bestätigte KI-Vorschläge.
Das bloße Tippen von `>>` in einer Notiz legt keine Karte an. Schreibweise in Notizen:
`>>` `<<` `<>` `::` `;;`, Listen-Antworten (`Frage >>` + Unterpunkte), Lückentext `{{…}}`.
Löschen: Rechtsklick auf die Karte (Tabelle oder beim Üben), mit „Rückgängig“; die Notiz dahinter bleibt.
Planung mit FSRS-5, Tageslimit für neue Karten, Ziel-Behaltensrate einstellbar, Lernen pro Dokument/Canvas/Ordner.

Der Bereich **Karteikarten** (Seitenleiste) hat fünf Reiter, angelehnt an RemNotes Flashcard Home:
- **Start**: Heutiges Ziel (verteilt über die Woche, alles Fällige oder feste Menge) mit Fortschritt, Üben-Button und
  Zeitschätzung; Serie mit Freezes (alle 6 Serientage einer, max. 2); „Neue Karten lernen“; Wochendiagramm;
  Dokumente nach Priorität (Prüfung · Aktiv lernen · Pflegen · Ohne Priorität · Pausiert) mit Fällig-/Neu-Zählern.
- **Stapel**: eigene Stapel wie Japanisch, Mathe oder Rhetorik mit Farbe; anlegen, umbenennen, einzeln üben, pausieren,
  löschen. Karten aus Notizen lassen sich einsortieren und bleiben dabei in ihrer Notiz.
- **Karten**: Tabelle aller Karten (Stapel, Vorder-/Rückseite, Typ, Status, Fällig, Intervall, Schwierigkeit,
  Wiederholungen, Fehler, zuletzt), Suche, Filter, Sortierung, Auswahl zum Verschieben/Pausieren/Fortsetzen/Zurücksetzen/Löschen.
- **Statistik**: Heatmap (26 Wochen), Verlauf (Lerntage, längste Serie), Wochenübersicht mit Antwortverteilung,
  Karten im Zeitverlauf, 30-Tage-Prognose, Lernstand (neu/Lernphase/jung/gefestigt).
- **Prüfungen**: Prüfung mit Datum, Dokumenten und Lerntagen anlegen; der Plan verteilt die neuen Karten bis zum
  Termin und sagt, wie viele heute dran sind.

**KI** (optional, mit eigenem Schlüssel oder lokal):
- Anbieter: Anthropic (Claude, Standard `claude-opus-5-5`), OpenAI, Google Gemini, **Ollama (offline)**, beliebige OpenAI-kompatible Server.
- KI-Karteikarten mit Detailgrad, Kartentypen, eigenen Anweisungen und Vorschau zum Abhaken.
- KI-Tutor als Agent mit Werkzeugen: liest/durchsucht Notizen und Canvas, fragt ab, schlägt Karten, Notizen und
  Mindmaps vor. Änderungen erscheinen immer erst als Vorschau zum Bestätigen.
- Die API verlangt einen Zugangsschlüssel (`server.token`). Im Browser deshalb mit `node server.js --open` starten. Mehr in [docs/SICHERHEIT.md](SICHERHEIT.md).
- Als privat markierte Notizen bekommt keine KI zu sehen, auch nicht über „KI: Erklären“ oder „KI: Umschreiben“. Wird etwas erst später privat, vergisst der Tutor das Gespräch darüber. Der API-Schlüssel bleibt auf dem Server (ai.json).

**Pausen-Helfer** (aus ab Werk, Einstellungen › Lernen › Pausen): Nach der eingestellten Lernzeit bittet dein Mini um eine Pause und nimmt dir sonst die nächste Karte weg. Im Hardcore-Modus hilft nur noch die Pause. Karten und Lernstand bleiben dabei unberührt. Der Helfer gilt beim normalen Üben.
