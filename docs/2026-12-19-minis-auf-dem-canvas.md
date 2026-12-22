# Minis auf dem Canvas verteilen, Bereiche aufnehmen und ausspucken (1.5.0)

## Wunsch
Minis lassen sich aus der Leiste unten auf das Canvas ziehen. Sie erscheinen passend zu ihrer Art, bleiben in ihrem Bereich, nehmen ihn ganz auf und zeigen ihn auf Wunsch wieder, so weich wie die Fahrt in „Konzepte & Dateien“. Schwerter werden wie in der Schar mit E zum Mauszeiger. Dazu drei Eier beim ersten Start.

## Festlegungen
- **Aufgestellt** (`placed` am Zuhause): Das Mini bleibt auch ohne Karten. „Nach Hause schicken“ geht nur, wenn es nichts aufbewahrt.
- **Bereich:** Beim Absetzen in einem Bereich fragt es einmal, ob es alles aufnehmen soll. Nichts geschieht ohne Ja. Zeichnungen im Bereich kommen jetzt mit (anders als in 1.4.0). Es läuft nur in seinem Bereich herum.
- **Ausspucken** zeigt nur: Die Karten gehören weiter dem Mini, liegen an ihrem alten Platz und lassen sich ändern, lernen und löschen. Beim Einsammeln kommt mit, was im Bereich neu dazukam. Beim Verlassen des Canvas ist wieder alles im Mini. „Alles zurückholen“ ist der endgültige Weg.
- **Bewegung:** Die echten Karten fliegen (`flight.js` verschiebt `rectOf`), nicht Kopien. So bleiben Kamera, Pfeile und Karten immer zusammen. Kamerafahrt aus `shelf.js` (`travel`).
- **Schwert:** Klick oder Hieb auf Karten löscht sie, mit „Rückgängig“. Leisten, Knöpfe und Minis lassen sich normal anklicken. Bereiche und Pfeile schneidet es nicht. Nach 30 Sekunden legt es sich zurück, wie in der Schar.
- **Wegmachen** nach Art (`miniKinds.js`): Waffen und Ritter schneiden, Schleime saugen, Tiere und Monster fressen, Fabelwesen, Wunderlinge und Lerndinge zaubern.
- **Auftritt** nach Körper, sonst nach Welt: Feuer, Wasser, Frost, Blätter, Stahl, Sterne, Seiten, Blüten, sonst ein Plopp.
- **Eier:** Nur bei ganz leerem Datenordner öffnet sich das Fenster von allein, sonst warten sie im Sammelbuch. Normale Chancen. Gespeichert wird vor der Animation. Wer schon ein Album hat, bekommt keine Eier.

## Andere Wege
- *Beim Ausspucken Kopien fliegen lassen:* einfacher, aber Pfeile und Kamera laufen auseinander, und nach der Animation springt das Bild.
- *Ausspucken als eigenes Canvas öffnen:* gibt es schon als Lern-Map, reißt aber aus der Umgebung.
