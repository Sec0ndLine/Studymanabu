// Einstellungen: großes Fenster mit Seitenleiste, Suche über alle Optionen,
// sofortigem Speichern und Live-Vorschauen. Ersetzt den alten Einstellungs-Dialog.

import { api, openOutside } from './net.js';
import { SUPPORT_URL, canSupport } from './support.js';
import * as S from './store.js';
import { getConfig, setConfig } from './ai.js';
import { h, toast, modal, confirmBox } from './ui.js';
import * as ST from './stats.js';
import { t, lang, loc, pick, tn } from './i18n.js';
import * as ACH from './erfolge.js';
import * as F from './farben.js';
import { LERN, PAUSE, wahl } from './pause.js';
import { pauseOn, pauseFest, pauseNeu } from './pauseHelper.js';

// Neuigkeiten je Version (neueste zuerst). Bei jedem Update hier ergänzen.
export const CHANGELOG = [
  { v: '1.11.0', date: '23.12.2026', items: [
    'Studymanabu heißt jetzt LoreCraft, mit dem Untertitel „Lernen mit Minis“. „Lore“ ist überliefertes Wissen (verwandt mit „Lehre“), „Craft“ heißt, etwas daraus zu machen',
    'Deine Notizen, Karten, Minis und Sicherungen bleiben, wie und wo sie sind',
    'Neu: Aus Anki importieren. Stapel, Karten, Bilder und Lernstand kommen aus .apkg- und .colpkg-Dateien mit, als ein Schritt, den du rückgängig machen kannst',
    'Canvas: Das goldene Ausrufezeichen über den Minis ist kleiner und bewegt sich lebendiger',
    'Canvas: Verschieben und Ziehen laufen flüssiger, auch wenn viel darauf liegt',
    'Windows: Installierst du LoreCraft über Studymanabu, entfernt das Installationsprogramm die alte App samt Verknüpfungen. Ist sie noch offen, bittet es dich zuerst, sie zu schließen. Deine Daten fasst es nicht an',
  ] },
  { v: '1.10.0', date: '22.12.2026', items: [
    'Neue Einführung: Richte dir Startseite, Farben und Canvas ein und probiere die wichtigsten Handgriffe gleich aus. Du findest sie auch unter Einstellungen › Über Studymanabu',
    'Farben: Deine Hauptfarbe färbt jetzt die ganze App, nicht nur die Schrift. Dazu wählst du eine Komplementärfarbe, auf Wunsch beide ganz frei',
    'Canvas steht jetzt oben in der Leiste neben Karteikarten und zeigt deine Flächen als kleine Bilder',
    'Rechtsklick auf „Karteikarten“ legt sofort eine Karte oder einen Stapel an',
    'Canvas: Rechtsklick in einen Bereich, und dein Mini saugt ihn auf',
    'Canvas: Schwebt ein goldenes Ausrufezeichen über einem Mini, hat es einen Auftrag für dich',
    'Minis strecken sich, tanzen, singen, grüßen einander und lassen sich streicheln. Wirf ihnen einen Ball zu',
    'Minis schickst du mit einem Klick nach Hause oder ziehst sie einfach zur Tür',
    'Üben: Die Sammelkarte neben den Karteikarten ist weg. EP erscheinen kurz, und bei einem neuen Level feiert dein Mini',
    'Windows: Das Installationsprogramm heißt jetzt auch so und hat ein eigenes Bild',
  ] },
  { v: '1.9.0', date: '22.12.2026', items: [
    'Privates geht auf keinem Weg mehr an eine KI, und die App sagt dir, warum',
    'Ordner, Stapel und Canvas lassen sich als privat markieren',
    'Die App gibt es jetzt vollständig auf Englisch. Neue Installationen starten auf Englisch, wer die App schon benutzt, behält seine Sprache',
    'Üben: Karten drehen sich mit Gewicht. Beim Ablegen siehst du, ob eine Karte bald wiederkommt oder erst viel später',
    'Üben: Am Ende einer Runde liegen deine Karten auf vier Stapeln, von Nochmal bis Leicht',
    'Canvas: Jede Mini-Art merkt sich Karten auf ihre eigene Weise. Tiere knabbern, Ritter falten, Monster zerknüllen',
    'Sammelbuch: Streichle den großen Mini am Kopf oder kitzle ihn am Bauch',
    'Kartentabelle, Statistik und Einstellungen sind übersichtlicher und auch im Dunkelmodus gut lesbar',
    'Canvas: Bereichsnamen verdecken keine Karten mehr, solange du nah dran bist',
    'Mehr Bedienung per Tastatur: Tabelle sortieren, Gruppen aufklappen, Menüs mit Esc schließen',
    'Rückgängig lässt Bewertungen und Änderungen aus anderen Fenstern stehen',
    'Ausschneiden und Einfügen behält den Lernstand',
    'Eine gehaltene Leertaste oder ein Doppelklick bewertet keine Karten mehr',
    '„Neue Prüfung“ öffnet auch mit Tausenden Karten sofort, und Kartenvorschläge des KI-Tutors funktionieren wieder',
  ] },
  { v: '1.8.0', date: '19.12.2026', items: [
    'StudyCraft heißt jetzt Studymanabu. „Manabu“ ist Japanisch und bedeutet „lernen“',
    'Deine Notizen, Karten, Minis und Sicherungen bleiben, wie und wo sie sind',
  ] },
  { v: '1.7.1', date: '19.12.2026', items: [
    'Canvas sind jetzt violett hervorgehoben: in der Seitenleiste, auf der Startseite und unter Konzepte & Dateien',
    'Üben: Der Knopf heißt jetzt „Karte ziehen“',
  ] },
  { v: '1.7.0', date: '19.12.2026', items: [
    'Üben: Dein Mini besteht auf Wunsch auf Pausen. Ist die Lernzeit um, nimmt es dir die nächste Karte weg: Es zerschneidet sie, saugt sie ein, setzt sich darauf, rennt damit weg oder zieht eine Tür zu',
    'Üben: Wartest du zu lange, wird dein Mini wütend. Auf einer Tafel neben ihm steht, was es von dir will und wie viel Geduld es noch hat',
    'Üben: In der Pause ruht es sich in seinem Zimmer aus. Danach bringt es die Karte zurück. Deine Karten und dein Lernstand bleiben dabei unberührt',
    'Neuer Hardcore-Modus: Auch der Knopf zum Zurückholen wird zerschnitten, eingesaugt oder geklaut. Dann geht es nur über die Pause weiter',
    'Lernzeit, Pausenlänge und Hardcore-Modus stellst du unter Einstellungen › Lernen › Pausen ein. Von allein schaltet sich nichts ein',
  ] },
  { v: '1.6.0', date: '19.12.2026', items: [
    'Links ist es ruhiger: Dort stehen nur noch Heute, Karteikarten und Konzepte & Dateien, darunter entweder deine Dokumente oder deine Stapel',
    'Das Plus neben der Suche legt alles an: Notiz, Canvas, Lernjournal, Karteikarte, Stapel und Ordner',
    'Hiragana und Sammelbuch findest du unter „Mehr“, den KI-Tutor oben rechts',
    'Filtern und Sortieren liegen hinter dem Symbol neben „Stapel“. Beim Filtern siehst du nur noch, was passt',
    'Die Startseite sagt dir in einem Satz, was heute ansteht, und zeigt deine Stapel mit ihrem Lernstand',
    'Knöpfe, Menüs, Werkzeugleisten und die Minikarte sind neu gezeichnet. Dokumente, Ordner und Canvas können alles, was sie vorher konnten',
    'Die Seitenleiste lässt sich einklappen, und der Dokumentbaum folgt den Pfeiltasten: F2 benennt um, die Menütaste öffnet das Menü',
  ] },
  { v: '1.5.0', date: '19.12.2026', items: [
    'Canvas: Unten in der Leiste findest du deine Minis. Zieh eins heraus, und es erscheint auf seine Art: aus einer Feuersäule, einer Fontäne, einem Blätterwirbel oder als Schwert vom Himmel',
    'Canvas: Setz ein Mini in einen Bereich, und es nimmt auf Wunsch alles darin auf: Karten, Mindmaps, Verbindungen und Zeichnungen',
    'Canvas: Fahr mit der Maus über ein Mini und du siehst eine kleine Vorschau seines Wissens',
    'Canvas: „Alles ausspucken“ breitet das ganze Wissen eines Minis wieder aus, und die Kamera fährt mit. Danach sammelt es alles wieder ein, auch was du ergänzt hast',
    'Canvas: Nimm ein Schwert-Mini mit E in die Hand und zerschneide Karten mit einem Klick oder einem Hieb',
    'Canvas: Löschst du Karten, hilft das nächste Mini auf seine Art: Es schneidet, saugt, frisst oder zaubert sie weg',
    'Neuer Start: Wer Studymanabu zum ersten Mal öffnet, lässt drei Minis aus dem Ei schlüpfen',
  ] },
  { v: '1.4.0', date: '19.12.2026', items: [
    'Canvas: Heb Minis mit der Maus hoch. Sie baumeln, zappeln und federn nach, Schleime ziehen sich lang',
    'Canvas: Löschst du Karten, springt dein Mini hin und zerteilt sie mit einem Schnitt',
    'Canvas: Rechtsklick auf Karten und „Vom Mini merken lassen“: Ein Mini verschluckt sie, wohnt ab dann dort und bewahrt sie für dich auf. Schleime saugen sie im Strudel ein',
    'Canvas: Danach schlägt es dir Fragen vor. Nur wenn du Ja sagst, wird daraus eine Karteikarte in seinem eigenen Stapel',
    'Canvas: Klick auf das Mini zeigt alles, was es weiß: Karten, Verbindungen, offene Fragen und wie gut es sitzt. Du kannst Karten zurückholen oder alles als eigene Lern-Map speichern',
    'Canvas: Was ein Mini frisst, färbt ab. Bei Biologie wachsen ihm Blätter, bei Mathe schwirren Zahlen um es herum',
    'Minis: Viele Minis, die keine hatten, haben jetzt kleine Arme',
  ] },
  { v: '1.3.2', date: '19.12.2026', items: [
    'Sammelbuch: Der große Mini in der Schar zeigt immer sich selbst und nimmt nicht mehr das Aussehen anderer Minis an',
  ] },
  { v: '1.3.1', date: '19.12.2026', items: [
    'Sammelbuch: Der große Mini bewegt sich jetzt ruhig und fließend, statt zwischen Bildern zu springen',
    'Minis: Beim Umherschauen bleiben die Augen im Gesicht und rutschen nicht mehr über den Rand',
  ] },
  { v: '1.3.0', date: '19.12.2026', items: [
    'Sammelbuch: Fragt dich ein Mini, tippst du die Antwort direkt in seine Sprechblase. Liegst du richtig, jubelt die ganze Gruppe',
    'Sammelbuch: Was du einem Mini beibringst, merkt er sich und weiß es beim nächsten Mal selbst. Ist die Karte fällig, fragt er trotzdem dich',
    'Sammelbuch: Bei japanischen Wörtern zählt die Bedeutung oder die Lesung, auch in lateinischen Buchstaben wie „watashi“',
  ] },
  { v: '1.2.0', date: '19.12.2026', items: [
    'Sammelbuch: Um den großen Mini läuft jetzt ein Ring mit Level und Erfahrungspunkten. Hast du gelernt, füllt er sich vor deinen Augen',
    'Sammelbuch: Die Minis der Schar fragen sich gegenseitig mit deinen gelernten Karten ab. Weiß es einer nicht, schaut er dich an, und du kannst auflösen',
    'Sammelbuch: Wacklige und fällige Karten verraten die Minis nicht von allein. Mit dem Knopf „Gespräche“ stellst du sie still',
  ] },
  { v: '1.1.0', date: '19.12.2026', items: [
    'Sammelbuch: Die Schar lebt! Klickst du einen Mini an, schauen die anderen hin, und wer dasselbe Fach gelernt hat, hüpft mit',
    'Sammelbuch: In der Schar stehen Minis mit demselben Fach zusammen, plaudern miteinander, lesen oder trinken Tee',
    'Sammelbuch: Wer lange nicht mitgelernt hat, macht oft ein Nickerchen. Komm mit der Maus näher, dann wacht er auf',
  ] },
  { v: '1.0.1', date: '19.12.2026', items: [
    'Sammelbuch: In der Schar steht dein ausgewählter Mini jetzt groß links, rechts siehst du alle deine Minis mit Namen',
    'Sammelbuch: Beim Scrollen durch die Schar bleibt der große Mini im Blick, und bei vielen Minis rücken alle enger zusammen',
  ] },
  { v: '1.0.0', date: '18.12.2026', items: [
    'Studymanabu ist jetzt eine eigenständige App: klein, ohne eingebauten Browser und ohne offenen Anschluss auf deinem Rechner. Deine Daten bleiben, wo sie sind',
    'Studymanabu gibt es jetzt auch als Installationsprogramm für Windows',
    'Canvas: Dein Mini spricht in einer Dialogbox wie im Pixelspiel, Buchstabe für Buchstabe. Ein Klick zeigt alles sofort',
    'Canvas: Tippe fehlende Wörter selbst ein, hol dir Buchstaben oder eine Auswahl, bring Sätze in Ordnung und finde das vertauschte Wort',
    'Canvas: Schick dein Mini auf seinen Platz oder zieh es mit der Maus dorthin, dann bleibt es sitzen und ist still',
    'Canvas: Dein Mini schaut der Maus nach, schreibt mit, liest, sucht mit der Lupe und trinkt Tee. Schwertgeister hebst du mit E auf',
    'Canvas: Mit einer KI auf deinem Rechner wächst aus deinen Notizen ein eigener Geist. Je fester dein Stoff sitzt, desto größer und bunter wird er',
    'Sammelbuch: Neue Lerndinge als Geister, vom Buch bis zur Sanduhr, und wieder mehr schneeweiße Geister im Stil der ersten: die White Edition',
  ] },
  { v: '0.25.0', date: '18.12.2026', items: [
    'Canvas: Dein aktives Mini läuft mit, setzt sich neben deine Notizen und fragt dich ab oder plappert deine Sätze nach',
    'Canvas: Mit einer KI auf deinem Rechner denkt sich dein Mini eigene Fragen und Eselsbrücken zu deinen Notizen aus',
    'Sammelbuch: Neue Geister! Waffen, Tiere, Fabelwesen, Ritter, Monster und Sonderlinge, jeder aus Körper, Hut, Flügeln, Schwanz und Muster neu zusammengesetzt',
    'Böse Wolken bringen Regen und Blitze mit, und seltene Geister sind reicher geschmückt',
    'Fusion: Die neue Karte erbt Körper, Farben und Merkmale von den verschmolzenen Minis',
    'Schwertgeister lassen sich in der Schar mit E aus dem Boden ziehen und ersetzen eine halbe Minute lang deinen Mauszeiger',
  ] },
  { v: '0.24.0', date: '18.12.2026', items: [
    'Sammelbuch: Alle Minis sind neu gezeichnet, Bildpunkt für Bildpunkt im Stil der Röhrengeister. Name, Rang, Level und Lernzeit bleiben',
    'Sammelbuch: Wechsle zwischen Karten und Schar. In der Schar siehst du alle Minis auf einmal, dein ausgewählter schaut dir nach und hüpft',
    'Neue Minis schlüpfen in verschiedenen Farben, von Kirsch bis Nacht. Ganz selten schillert einer in allen',
    'Startseite: Das Buch steht jetzt immer im Vordergrund',
  ] },
  { v: '0.23.0', date: '18.12.2026', items: [
    'Bibliothek: Der neue Überblick zeigt alle Ordner und Dateien auf einmal, ein Klick fährt mit der Kamera hinein bis aufs Blatt',
    'Das Mausrad schaut nur kurz in eine Datei hinein. Suche, Filter und die gewohnte Liste gibt es weiterhin',
    'Lernen: Ein Zähler zeigt jeden gewonnenen Erfahrungspunkt, nach der Runde füllt sich ein Ring um deinen Mini',
    'Sammelbuch: Acht Röhrengeister aus einzelnen Bildpunkten sind neu dabei, deine Minis bleiben, wie sie sind',
    'Canvas: Beim Abfragen öffnen sich Abdeckungen als Stern, Geist oder Blüte. Gedrückt halten lässt dich kurz spicken',
  ] },
  { v: '0.22.0', date: '18.12.2026', items: [
    'Das Schwarze Loch frisst deine Karten: Um das Buch kreisen die Wörter, die heute dran sind',
    'Jede richtige Antwort zieht die Frage ins Loch, und seine Scheibe leuchtet heller',
    'Ist alles für heute geschafft, wird das Loch wieder zum Stern und die Sonne geht auf',
  ] },
  { v: '0.21.0', date: '18.12.2026', items: [
    'Startseite: Die Sonne stürzt zusammen, Sterne brechen heraus, und über deinem Buch entsteht ein Schwarzes Loch',
    'Es zieht Schriftzeichen aus den Seiten; „Motiv wechseln“ führt zurück zum fallenden Buch oder zum Sonnenaufgang',
  ] },
  { v: '0.20.0', date: '18.12.2026', items: [
    'Neue Minis: Die Karte schießt aus dem Ei, durchbricht bis zu sieben Schallmauern, zerplatzt in Lichtbänder und entsteht neu',
    'Den Rang verrät erst der letzte Moment. Überspringen geht jederzeit, und wer Animationen abgeschaltet hat, sieht nur die fertige Karte',
  ] },
  { v: '0.19.0', date: '18.12.2026', items: [
    'Startseite: Ein Buch rutscht aus dem Regal, fällt und landet aufgeschlagen auf deinem Stapel',
    'Die Sonne auf der Startseite geht jetzt hinter dem Horizont auf und scheint nicht mehr durch',
    'Ein Klick auf das Bild spielt die Animation noch einmal ab, „Motiv wechseln“ zeigt nur den Sonnenaufgang',
  ] },
  { v: '0.18.0', date: '18.12.2026', items: [
    'Der Zugang zu deinen Notizen ist jetzt gesperrt: Andere Programme können sie nicht mehr einfach über Studymanabu abfragen',
    'Privat heißt privat: Auch Unterpunkte, Titel und Texte auf einem privaten Canvas bleiben vor der KI verborgen',
    'Sicherungen enthalten jetzt auch Bilder, und selbst angelegte werden nie mehr automatisch gelöscht',
    'Neu unter „Daten“: ein zweiter Sicherungsort, etwa auf einem USB-Stick',
    'Dein API-Schlüssel wird nur noch an die Adresse geschickt, für die du ihn eingegeben hast',
  ] },
  { v: '0.17.0', date: '18.12.2026', items: [
    'Schlüpfen: Jeder neue Mini bricht aus einem Ei, das schon sein eigenes Muster trägt',
    'Karten fusionieren: Mehrere Karten vom selben Rang ergeben eine Karte des nächsten Rangs, beginnend mit 3 Gewöhnlichen',
    'Fusionierte Karten zeigen die Gesamtzeit aller verschmolzenen Minis als eigenen Zähler',
    'Die Karte deines Minis lernt mit: Flammen und Sterne reagieren auf richtige Antworten und Pausen',
    'Die Rüstkammer ist entfallen',
  ] },
  { v: '0.16.0', date: '18.12.2026', items: [
    'Dornenstern: Die Sterne öffnen sich endlos ineinander, auch Sonnenfinsternis und Mondklinge ziehen durch den Sternenhimmel',
    'Geisterfeuer: Am Rand lodern jetzt bewegte Flammen',
    'Oberfläche nach Seltenheit: matt, spiegelnd oder Holo, Farbwechsel erst ab Selten',
  ] },
  { v: '0.15.0', date: '18.12.2026', items: [
    'Sammelbuch: Die Rückseiten bewegen sich, ihre Farben wandern, Perlmutt und Splitter glänzen wie ein Prisma',
    'Jeder neue Mini bekommt beim Würfeln ein einzigartiges Muster mit eigener Nummer',
    'Signaturkarte: Ab 1.000 Stunden mit einem Mini erscheint für jedes Fach ein Sternbild',
    '„Blick in die Zukunft“ zeigt vorab, wie eine Karte mit der Lernzeit wächst',
  ] },
  { v: '0.7.0', date: '18.12.2026', items: [
    'Geheime Erfolge in den Einstellungen: zwölf Stück, gefundene leuchten golden in „Über Studymanabu“',
    'Erfolge bleiben auch beim Wiederherstellen einer alten Sicherung erhalten',
  ] },
  { v: '0.6.2', date: '18.12.2026', items: [
    'Alle Texte mit dem deutschen Wörterbuch und dem Thesaurus geprüft, doppelte Wörter ersetzt',
  ] },
  { v: '0.6.1', date: '18.12.2026', items: [
    'Englische Fassung: Sprache unter Darstellung umschalten (gilt vorerst für Einstellungen und Lernstand)',
    'Alle neuen Texte sprachlich überarbeitet und geprüft',
  ] },
  { v: '0.6.0', date: '17.12.2026', items: [
    'Lernstand in der Seitenleiste: Ringe zeigen, wie viel schon gefestigt ist, rote Zahlen markieren die fälligen Karten',
    'Neue Übersicht oben in der Seitenleiste und ein eigener Bereich für Stapel',
    'Filter „Fällig“ und „Schwach“ für die Dokumentliste in der Seitenleiste',
    'Infokarte beim Überfahren mit der Maus: Lernstand und die letzten sieben Tage',
  ] },
  { v: '0.5.1', date: '17.12.2026', items: [
    '„Über Studymanabu“ leuchtet beim Öffnen golden auf – wie ein frisch freigeschalteter Erfolg',
    '„Was ist neu“ erscheint nach dem Wiederherstellen einer alten Sicherung nicht erneut',
  ] },
  { v: '0.5.0', date: '17.12.2026', items: [
    'Lern-Profil: Prüfungsdatum und tägliche Lernzeit eingeben – Studymanabu stellt den Rest passend ein',
    'Akzentfarbe frei wählbar: Weinrot, Waldgrün, Tintenblau, Ocker, Pflaume, Schiefer',
    'Sicherungen lassen sich direkt in den Einstellungen wiederherstellen',
    'Nach jedem Update zeigt Studymanabu einmal, was neu ist',
  ] },
  { v: '0.4.0', date: '17.12.2026', items: [
    'Neue Einstellungen: Suche über alle Optionen, Vorschaubilder und sofortiges Speichern',
    'Der Schieberegler für die Behaltensrate zeigt, wie viel mehr oder weniger du wiederholen musst',
    'Liste aller Sicherungen direkt in der App',
    'Versionsnummer neben dem Namen in der Seitenleiste',
  ] },
  { v: '0.3.0', date: '17.12.2026', items: [
    'Alles aus dem Prototyp ist jetzt in Studymanabu: Heute, Sammelbuch, Hiragana',
    'Prototyp und Studymanabu teilen sich jetzt dieselben Daten',
  ] },
  { v: '0.2.0', date: '12.12.2026', items: ['Stapel für Karteikarten', 'Karten lassen sich löschen'] },
];

const ICON = {
  plan: 'M4 19h16M6 16l4-5 3 3 5-7M18 7h-3M18 7v3',
  ai: 'M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4ZM19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9ZM5 15l.7 1.6 1.6.7-1.6.7L5 19.6l-.7-1.6-1.6-.7 1.6-.7Z',
  learn: 'M4 6l8-3 8 3-8 3ZM7 8v5c0 2 2.5 3 5 3s5-1 5-3V8M20 6v6',
  board: 'M4 4h16v16H4ZM8 9h4M8 13h8M8 17h6',
  look: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-1.2-1-1.4-1-2.4s.8-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.7-4-8.5-9-8.5ZM7.5 11.5h.01M10 7.5h.01M15 7.5h.01',
  data: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3ZM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  about: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7',
  copy: 'M9 9h11v11H9ZM5 15H4V4h11v1',
};
const svg = (d, size = 18) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('width', size); el.setAttribute('height', size);
  el.setAttribute('fill', 'none'); el.setAttribute('stroke', 'currentColor'); el.setAttribute('stroke-width', '1.7');
  el.setAttribute('stroke-linecap', 'round'); el.setAttribute('stroke-linejoin', 'round');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); el.append(p);
  return el;
};

/** 19.12.2026, auf Englisch 19/12/2026 */
const day = (d) => (lang() === 'en' ? d.replaceAll('.', '/') : d);
const SECTIONS = [
  { id: 'plan', label: 'Lern-Profil', sub: 'Prüfungsdatum und Lernzeit festlegen' },
  { id: 'learn', label: 'Lernen', sub: 'Tagesziel, Serie, Warteschlange' },
  { id: 'ai', label: 'KI', sub: 'Anbieter, Modell, Schlüssel' },
  { id: 'board', label: 'Canvas', sub: 'Mausrad, Raster, Stift' },
  { id: 'look', label: 'Darstellung', sub: 'Hell oder dunkel, eigene Farben' },
  { id: 'data', label: 'Daten', sub: 'Speicherort, Sicherungen, Export' },
  { id: 'about', label: 'Über LoreCraft', sub: 'Version und Neuigkeiten' },
];
const ALIAS = { plan: 'plan', ai: 'ai', learn: 'learn', board: 'board', look: 'look', data: 'data', about: 'about' };

// ---------- Bausteine ----------
export function toggle(on, set, label) {
  const b = h('button', { class: 'set-switch', role: 'switch', 'aria-checked': String(!!on), 'aria-label': label });
  b.onclick = () => { on = !on; b.setAttribute('aria-checked', String(on)); set(on); };
  return b;
}
export function segmented(options, value, set, label) {
  const wrap = h('div', { class: 'set-seg', role: 'radiogroup', 'aria-label': label });
  const paint = () => wrap.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === value)));
  for (const [v, l] of options) wrap.append(h('button', { role: 'radio', dataset: { v }, onclick: () => { value = v; paint(); set(v); } }, l));
  paint();
  return wrap;
}
function stepper(value, { min, max, step = 1, suffix = '' }, set, label) {
  const inp = h('input', { type: 'number', min, max, step, value, 'aria-label': label });
  const clamp = (n) => Math.min(max, Math.max(min, Math.round(n / step) * step));
  const commit = () => { const n = clamp(Number(inp.value) || min); inp.value = n; set(n); };
  inp.addEventListener('change', commit);
  return h('div', { class: 'set-step' },
    h('button', { 'aria-label': t('weniger'), onclick: () => { inp.value = clamp(Number(inp.value) - step); commit(); } }, '−'),
    inp, suffix ? h('span', {}, suffix) : null,
    h('button', { 'aria-label': t('mehr'), onclick: () => { inp.value = clamp(Number(inp.value) + step); commit(); } }, '+'));
}
function textField(value, attrs, set) {
  const inp = h('input', { class: 'set-input', value: value || '', ...attrs });
  let t = 0;
  inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => set(inp.value), 600); });
  inp.addEventListener('change', () => { clearTimeout(t); set(inp.value); });
  return inp;
}

// FSRS: Intervall bei Ziel-Behaltensrate R ist proportional zu R^(1/DECAY) - 1 (DECAY = -0,5).
const interval = (r) => Math.pow(r, -2) - 1;
function retentionControl(set) {
  let r = S.settings.retention ?? 0.9;
  const out = h('output', { class: 'set-big' });
  const note = h('p', { class: 'set-note' });
  const range = h('input', { type: 'range', min: 0.8, max: 0.97, step: 0.01, value: r, class: 'set-range', 'aria-label': t('Ziel-Behaltensrate') });
  const bars = h('div', { class: 'set-bars', 'aria-hidden': 'true' });
  for (let i = 0; i < 18; i++) bars.append(h('i'));
  const paint = () => {
    const pct = Math.round(r * 100);
    out.textContent = t('{p} %', { p: pct });
    const load = interval(0.9) / interval(r);
    const fmt = (x) => x.toLocaleString(loc(), { maximumFractionDigits: 1 });
    note.textContent = Math.abs(load - 1) < 0.05
      ? t('Ausgewogen – der empfohlene Wert.')
      : load > 1 ? t('Etwa {x}-mal so viele Wiederholungen wie bei 90 %. Du vergisst seltener, lernst aber länger.', { x: fmt(load) })
        : t('Etwa {p} % weniger Wiederholungen als bei 90 %. Du bist schneller fertig, vergisst aber öfter.', { p: Math.round((1 - load) * 100) });
    const lit = Math.round(Math.min(18, Math.max(1, load * 6)));
    bars.querySelectorAll('i').forEach((b, i) => b.classList.toggle('on', i < lit));
    range.style.setProperty('--fill', ((r - 0.8) / 0.17 * 100) + '%');
  };
  range.addEventListener('input', () => { r = Number(range.value); paint(); });
  range.addEventListener('change', () => set(r));
  paint();
  return h('div', { class: 'set-retention' }, h('div', { class: 'set-retention-top' }, out, bars), range,
    h('div', { class: 'set-scale' }, h('span', {}, t('80 % · weniger Arbeit')), h('span', {}, t('97 % · mehr Sicherheit'))), note);
}
function hourControl(set) {
  let v = S.settings.dayStart ?? 4;
  const out = h('output', { class: 'set-big' });
  const range = h('input', { type: 'range', min: 0, max: 8, step: 1, value: v, class: 'set-range', 'aria-label': t('Neuer Tag beginnt um') });
  const paint = () => { out.textContent = t('{h}:00 Uhr', { h: String(v).padStart(2, '0') }); range.style.setProperty('--fill', (v / 8 * 100) + '%'); };
  range.addEventListener('input', () => { v = Number(range.value); paint(); });
  range.addEventListener('change', () => set(v));
  paint();
  return h('div', { class: 'set-hour' }, out, range);
}
/** Minuten mit Regler und Zahlenfeld, beide zeigen immer dasselbe. */
function minutesControl(value, { min, max }, set, label) {
  const range = h('input', { type: 'range', class: 'set-range', min, max, step: 1, value, 'aria-label': label });
  const paint = () => range.style.setProperty('--fill', ((range.value - min) / (max - min) * 100) + '%');
  const step = stepper(value, { min, max, suffix: 'min' }, (n) => { range.value = n; paint(); set(n); }, label), inp = step.querySelector('input');
  range.addEventListener('input', () => { inp.value = range.value; paint(); });
  range.addEventListener('change', () => set(Number(range.value)));
  paint();
  return h('div', { class: 'set-hour' }, range, step);
}
export function themeCards(set) {
  const cur = S.settings.theme || 'system';
  const wrap = h('div', { class: 'set-tiles', role: 'radiogroup', 'aria-label': t('Farbschema') });
  const mini = (dark) => h('div', { class: 'set-mini', dataset: { dark: dark ? '1' : '' } }, h('div', { class: 'm-side' }, h('i'), h('i'), h('i')), h('div', { class: 'm-main' }, h('b'), h('i'), h('i'), h('span')));
  const half = () => { const el = mini(true); el.classList.add('dark-half'); return el; };
  // Die Bilder zeigen die Farben, die du gewählt hast.
  const paint = () => { for (const el of wrap.querySelectorAll('.set-mini')) { el.removeAttribute('style'); for (const [k, x] of Object.entries(coloursFor(!!el.dataset.dark))) el.style.setProperty(k, x); } };
  const again = () => { if (wrap.isConnected) paint(); else document.removeEventListener('colours', again); };
  document.addEventListener('colours', again);
  for (const [v, l] of [['system', t('Wie das System')], ['light', t('Hell')], ['dark', t('Dunkel')]]) {
    const tile = h('button', { class: 'set-tile theme-' + v, role: 'radio', 'aria-checked': String(v === cur) },
      h('div', { class: 'set-tile-pic' }, mini(v === 'dark'), v === 'system' ? half() : null),
      h('span', { class: 'set-tile-label' }, l));
    tile.onclick = () => { wrap.querySelectorAll('.set-tile').forEach((t) => t.setAttribute('aria-checked', String(t === tile))); set(v); };
    wrap.append(tile);
  }
  paint();
  return wrap;
}
export function gridCards(set) {
  const cur = S.settings.grid || 'dots';
  const wrap = h('div', { class: 'set-tiles', role: 'radiogroup', 'aria-label': t('Canvas-Hintergrund') });
  for (const [v, l] of [['dots', t('Punkte')], ['lines', t('Linien')], ['none', t('Ohne')]]) {
    const tile = h('button', { class: 'set-tile', role: 'radio', 'aria-checked': String(v === cur) },
      h('div', { class: 'set-tile-pic grid-' + v }, h('div', { class: 'g-note' }), h('div', { class: 'g-note b' })), h('span', { class: 'set-tile-label' }, l));
    tile.onclick = () => { wrap.querySelectorAll('.set-tile').forEach((t) => t.setAttribute('aria-checked', String(t === tile))); set(v); };
    wrap.append(tile);
  }
  return wrap;
}
const fmtSize = (b) => b > 1e6 ? (b / 1e6).toLocaleString(loc(), { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
function ago(ms) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return t('gerade eben');
  if (m < 60) return t('vor {n} Min.', { n: m });
  const hrs = Math.round(m / 60);
  if (hrs < 24) return t('vor {n} Std.', { n: hrs });
  const d = Math.round(hrs / 24);
  return d === 1 ? t('gestern') : t('vor {n} Tagen', { n: d });
}

// ---------- Fenster ----------
export async function openSettings(tab, deps) {
  document.querySelector('.set-back')?.remove();
  const ctx = { deps, dirty: new Set(), reopen: null };
  let section = ALIAS[tab] || 'plan';
  const saved = h('span', { class: 'set-saved', 'aria-live': 'polite' });
  let savedT = 0;
  const flash = (msg = t('Gespeichert')) => {
    saved.replaceChildren(svg(ICON.check, 14), msg); saved.classList.add('show');
    clearTimeout(savedT); savedT = setTimeout(() => saved.classList.remove('show'), 1600);
  };
  const put = (key, val, after) => { S.setSetting(key, val); flash(); if (after) ctx.dirty.add(after); };

  const search = h('input', { class: 'set-search', type: 'search', placeholder: t('Einstellung suchen …'), 'aria-label': t('Einstellungen durchsuchen') });
  const nav = h('nav', { class: 'set-nav' });
  const title = h('h2', { class: 'set-title' });
  const subtitle = h('p', { class: 'set-sub' });
  const content = h('div', { class: 'set-content' });
  const close = () => {
    back.classList.add('closing');
    setTimeout(() => back.remove(), 160);
    document.removeEventListener('keydown', onKey, true);
    if (ctx.dirty.has('nav') || ctx.dirty.has('side')) deps.updateNav();
    if (ctx.dirty.has('route')) deps.route();
  };
  const onKey = (e) => {
    if (document.querySelector('#overlay .modal-back')) return; // ein Dialog darüber hat Vorrang
    if (e.target !== search) ACH.key(e);
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); if (search.value) { search.value = ''; render(); } else close(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); e.stopPropagation(); search.focus(); }
  };
  document.addEventListener('keydown', onKey, true);
  // Sprache gewechselt: Fenster schließen und in der neuen Sprache neu öffnen
  ctx.close = close;
  ctx.reopen = (tab) => { close(); setTimeout(() => openSettings(tab, deps), 170); };

  const sheet = h('div', { class: 'set-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('Einstellungen') },
    h('aside', { class: 'set-side' },
      h('div', { class: 'set-head' }, h('img', { src: '/icon.svg', alt: '', width: 28, height: 28 }), h('div', {}, h('strong', {}, t('Einstellungen')), h('small', {}, 'LoreCraft ' + (S.meta.version || '')))),
      h('label', { class: 'set-search-wrap' }, svg(ICON.search, 16), search, h('kbd', {}, t('Strg F'))),
      nav),
    h('section', { class: 'set-main' },
      h('header', { class: 'set-bar' }, h('div', {}, title, subtitle), saved, h('button', { class: 'set-x', title: t('Schließen (Esc)'), 'aria-label': t('Schließen'), onclick: close }, svg(ICON.close))),
      content));
  const back = h('div', { class: 'set-back' }, sheet);
  back.addEventListener('pointerdown', (e) => { if (e.target === back) close(); });
  document.getElementById('overlay').append(back);

  for (const s of SECTIONS) {
    nav.append(h('button', { class: 'set-nav-item', dataset: { s: s.id }, onclick: () => { section = s.id; search.value = ''; render(); } },
      svg(ICON[s.id]), h('span', {}, h('b', {}, t(s.label)), h('small', {}, t(s.sub)))));
  }
  search.addEventListener('input', () => { render(); ACH.searched(search.value); });
  ACH.opened();

  // Jede Zeile: Bereich, Titel, Erklärung, Suchwörter, Steuerelement (lazy)
  const rows = await buildRows(ctx, put, flash, () => render());

  function rowEl(r) {
    const el = h('div', { class: 'set-row' + (r.wide ? ' wide' : '') },
      h('div', { class: 'set-row-text' }, h('div', { class: 'set-row-title' }, t(r.title)), r.hint ? h('p', {}, t(r.hint)) : null),
      h('div', { class: 'set-row-ctl' }, r.ctl()));
    return el;
  }
  function render() {
    const q = search.value.trim().toLowerCase();
    nav.querySelectorAll('.set-nav-item').forEach((b) => b.classList.toggle('active', !q && b.dataset.s === section));
    nav.querySelector('.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    if (!q) ACH.sawSection(section, SECTIONS.length);
    content.replaceChildren();
    content.scrollTop = 0;
    if (q) {
      const words = q.split(/\s+/);
      const hits = rows.filter((r) => !r.block).filter((r) => { const hay = (t(r.title) + ' ' + t(r.hint || '') + ' ' + (r.keys || '') + ' ' + t(SECTIONS.find((s) => s.id === r.sec).label)).toLowerCase(); return words.every((w) => hay.includes(w)); });
      title.textContent = t('Suche: „{q}“', { q: search.value.trim() });
      subtitle.textContent = hits.length === 1 ? t('1 Treffer') : t('{n} Treffer', { n: hits.length });
      if (!hits.length) { content.append(h('div', { class: 'set-empty' }, h('b', {}, t('Nichts gefunden.')), h('p', {}, t('Versuche es mit „Serie“, „dunkel“, „Sicherung“ oder „Modell“.')))); return; }
      for (const s of SECTIONS) {
        const list = hits.filter((r) => r.sec === s.id);
        if (!list.length) continue;
        content.append(h('div', { class: 'set-group' }, h('h3', {}, t(s.label)), h('div', { class: 'set-card' }, list.map(rowEl))));
      }
      return;
    }
    const s = SECTIONS.find((x) => x.id === section);
    title.textContent = t(s.label); subtitle.textContent = t(s.sub);
    let group = null, card = null;
    for (const r of rows.filter((x) => x.sec === section && !x.hidden)) {
      if (r.block) { content.append(r.block()); group = null; continue; }
      if (r.group !== group || !card) {
        group = r.group;
        card = h('div', { class: 'set-card' });
        content.append(h('div', { class: 'set-group' }, group ? h('h3', {}, t(group)) : null, card));
      }
      card.append(rowEl(r));
    }
  }
  render();
  requestAnimationFrame(() => back.classList.add('open'));
  return { close };
}

async function buildRows(ctx, put, flash, rerender) {
  const st = S.settings;
  const { deps } = ctx, startIntro = () => { ctx.close(); setTimeout(deps.intro, 170); };
  const rows = [];
  const add = (r) => rows.push(r);

  // ---- Lern-Profil ----
  add({ sec: 'plan', block: () => planBlock(put, flash, rerender) });
  add({ sec: 'plan', title: 'Lern-Profil', keys: 'prüfung plan zeit minuten automatisch profil exam plan time minutes automatic profile learning', hint: 'Prüfungsdatum und tägliche Lernzeit eingeben, LoreCraft stellt den Rest ein.', ctl: () => h('button', { class: 'set-btn', onclick: () => document.querySelector('.set-nav-item[data-s="plan"]')?.click() }, t('Öffnen')), hidden: true });

  // ---- Lernen ----
  add({ sec: 'learn', group: 'Ziele & Serie', title: 'Tagesziel', keys: 'ziel menge fällig rückstand goal daily amount due backlog',
    hint: '„Verteilen“ nimmt die heute fälligen Karten und dazu einen Teil der kommenden sieben Tage. So baust du einen Rückstand innerhalb einer Woche ab.', wide: true,
    ctl: () => {
      const lim = h('div', { class: 'set-inline', hidden: (st.goalMode || 'spread') !== 'limit' }, h('span', {}, t('Karten pro Tag')),
        stepper(st.goalLimit ?? 30, { min: 1, max: 9999, step: 5 }, (n) => put('goalLimit', n, 'nav'), t('Feste Tagesmenge')));
      return h('div', { class: 'set-stack' },
        segmented([['spread', t('Verteilen')], ['all', t('Alles Fällige')], ['limit', t('Feste Menge')]], st.goalMode || 'spread', (v) => { put('goalMode', v, 'nav'); lim.hidden = v !== 'limit'; }, t('Tagesziel')),
        lim);
    } });
  add({ sec: 'learn', group: 'Ziele & Serie', title: 'Serie zählt ab', keys: 'streak serie freeze run days',
    hint: 'Nach je sechs Lerntagen in Folge bekommst du einen Freeze (höchstens zwei). An einem Tag ohne Lernen rettet er deine Serie automatisch.',
    ctl: () => segmented([['fixed', t('10 Karten')], ['goal', t('Ganzes Tagesziel')]], st.streakGoal || 'fixed', (v) => put('streakGoal', v, 'nav'), t('Serie zählt ab')) });
  const pw = wahl(st), putPause = (k, v) => { put(k, v, 'route'); pauseNeu(); };
  // Im Hardcore-Modus hilft Umstellen nicht: Erst die Pause.
  const frei = (ctl) => () => (pauseFest() ? h('span', { class: 'set-pill' }, t('Erst Pause machen')) : ctl());
  add({ sec: 'learn', group: 'Pausen', title: 'Dein Mini besteht auf Pausen', keys: 'pause pausenhelfer erinnerung timer mini sperre break reminder lock',
    hint: 'Nach der Lernzeit nimmt es dir beim Üben die nächste Karte weg, bis du Pause gemacht hast. Karten und Lernstand bleiben unberührt, Dokumente und Canvas bleiben offen.',
    ctl: frei(() => toggle(pauseOn(), (on) => { putPause('pauseOn', on); rerender(); }, t('Dein Mini besteht auf Pausen'))) });
  if (pauseOn()) {
    add({ sec: 'learn', group: 'Pausen', title: 'Lernzeit bis zur Pause', keys: 'pause lernzeit minuten timer zeitfenster study time minutes break', wide: true,
      hint: 'Gezählt wird nur, solange du wirklich übst.',
      ctl: frei(() => minutesControl(pw.lern, LERN, (n) => putPause('pauseLearn', n), t('Lernzeit bis zur Pause'))) });
    add({ sec: 'learn', group: 'Pausen', title: 'Länge der Pause', keys: 'pause länge dauer minuten break length minutes', wide: true,
      ctl: frei(() => minutesControl(pw.pause, PAUSE, (n) => putPause('pauseBreak', n), t('Länge der Pause'))) });
    add({ sec: 'learn', group: 'Pausen', title: 'Hardcore-Modus', keys: 'hardcore pause zwang streng hard strict forced break',
      hint: 'Auch der Knopf zum Zurückholen verschwindet, es gibt keinen Aufschub und keine kürzere Pause. Solange die Pause aussteht, lässt sich hier nichts umstellen.',
      ctl: frei(() => toggle(pw.hart, (on) => putPause('pauseHard', on), t('Hardcore-Modus'))) });
  }
  add({ sec: 'learn', group: 'Warteschlange', title: 'Neue Karten pro Tag', keys: 'neu karten limit ki-karten new cards per day ai cards',
    hint: 'So viele neue Karten kommen höchstens pro Tag dazu, KI-Karten eingeschlossen.',
    ctl: () => stepper(st.newPerDay ?? 20, { min: 0, max: 9999, step: 5 }, (n) => put('newPerDay', n, 'nav'), t('Neue Karten pro Tag')) });
  add({ sec: 'learn', group: 'Warteschlange', title: 'Reihenfolge neuer Karten', keys: 'reihenfolge mischen anfang ende order mix shuffle first last',
    ctl: () => segmented([['mix', t('Gemischt')], ['first', t('Zuerst')], ['last', t('Zuletzt')]], st.newCardPos || 'mix', (v) => put('newCardPos', v, 'route'), t('Neue Karten in der Warteschlange')) });
  add({ sec: 'learn', group: 'Gedächtnis', title: 'Ziel-Behaltensrate', keys: 'fsrs retention behalten wiederholung algorithmus retention rate memory review algorithm',
    hint: 'Mit welcher Wahrscheinlichkeit du eine Karte noch weißt, wenn sie wieder drankommt.', wide: true,
    ctl: () => retentionControl((r) => { put('retention', Math.round(r * 100) / 100, 'nav'); if (Math.round(r * 100) >= 97) ACH.unlock('perfektionist'); }) });
  add({ sec: 'learn', group: 'Gedächtnis', title: 'Neuer Tag beginnt um', keys: 'mitternacht uhrzeit nacht tageswechsel midnight time night day start',
    hint: 'Was du nach Mitternacht lernst, zählt bis zu dieser Uhrzeit noch zum Vortag.', wide: true,
    ctl: () => hourControl((v) => put('dayStart', v, 'nav')) });

  // ---- KI ----
  const c = await getConfig(true).catch(() => null);
  if (c) {
    const status = () => h('span', { class: 'set-pill ' + (c.enabled && c.ready ? 'ok' : 'warn') }, c.enabled ? (c.ready ? t('Bereit') : t('Noch nicht eingerichtet')) : t('Ausgeschaltet'));
    add({ sec: 'ai', block: () => h('div', { class: 'set-hero ai' },
      h('div', {}, h('b', {}, t('KI-Tutor, KI-Karten und Erklärungen')), h('p', {}, t('Als privat markierte Notizen werden nie an die KI gesendet.'))),
      status(),
      toggle(c.enabled, async (on) => { Object.assign(c, await setConfig({ enabled: on })); flash(on ? t('KI an') : t('KI aus')); rerender(); }, t('KI-Funktionen verwenden'))) });
    add({ sec: 'ai', group: 'Anbieter', title: 'Anbieter', keys: 'ollama anthropic claude openai google gemini lokal provider local', wide: true,
      hint: 'Ollama läuft komplett lokal und offline: Installiere Ollama von ollama.com und lade dann ein Modell, z. B. mit „ollama pull qwen3“.',
      ctl: () => {
        const wrap = h('div', { class: 'set-providers', role: 'radiogroup', 'aria-label': t('Anbieter') });
        for (const [k, p] of Object.entries(c.presets)) {
          wrap.append(h('button', { class: 'set-provider', role: 'radio', 'aria-checked': String(k === c.provider),
            onclick: async () => { Object.assign(c, await setConfig({ provider: k })); flash(); rerender(); } },
          h('b', {}, t(p.label)), h('small', {}, k === 'ollama' ? t('lokal · kein Schlüssel') : p.needsKey ? t('Cloud · mit Schlüssel') : t('ohne Schlüssel'))));
        }
        return wrap;
      } });
    const ph = c.provider === 'ollama' ? t('z. B. {x}', { x: 'qwen3, llama3.1, gemma3' }) : c.provider === 'google' ? t('z. B. {x}', { x: 'gemini-3.6-flash' }) : c.provider === 'openai' ? t('z. B. {x}', { x: 'gpt-5.5' }) : 'claude-opus-5-5';
    add({ sec: 'ai', group: 'Verbindung', title: 'Modell', keys: 'model name modell',
      ctl: () => textField(c.model, { placeholder: ph, 'aria-label': t('Modell') }, async (v) => { Object.assign(c, await setConfig({ model: v })); flash(); }) });
    add({ sec: 'ai', group: 'Verbindung', title: 'Server-Adresse', keys: 'url proxy base server address',
      hint: 'Nur ändern, wenn du einen eigenen Server oder Proxy nutzt.',
      ctl: () => textField(c.baseUrl, { placeholder: c.presets[c.provider]?.baseUrl || '', 'aria-label': t('Server-Adresse') }, async (v) => { Object.assign(c, await setConfig({ baseUrl: v })); flash(); if (c.keyElsewhere) toast(t('Der gespeicherte Schlüssel gilt nur für die bisherige Adresse. Gib ihn für die neue Adresse noch einmal ein.')); }) });
    if (c.presets[c.provider]?.needsKey) {
      add({ sec: 'ai', group: 'Verbindung', title: 'API-Schlüssel', keys: 'key schlüssel passwort token api key password',
        hint: 'Wird nur lokal in deinem Datenordner (ai.json) gespeichert und nie angezeigt.',
        ctl: () => {
          const inp = h('input', { class: 'set-input', type: 'password', autocomplete: 'off', placeholder: c.hasKey ? t('•••••••• gespeichert') : t('Schlüssel einfügen'), 'aria-label': t('API-Schlüssel') });
          inp.addEventListener('change', async () => { if (!inp.value) return; Object.assign(c, await setConfig({ key: inp.value })); inp.value = ''; flash(t('Schlüssel gespeichert')); rerender(); });
          return h('div', { class: 'set-stack' }, inp,
            c.hasKey ? h('button', { class: 'set-link danger', onclick: async () => { Object.assign(c, await setConfig({ clearKey: true })); flash(t('Schlüssel gelöscht')); rerender(); } }, t('Gespeicherten Schlüssel löschen')) : null);
        } });
    }
    add({ sec: 'ai', group: 'Verbindung', title: 'Verbindung testen', keys: 'test prüfen check connection',
      hint: 'Schickt eine kurze Testanfrage an das Modell.',
      ctl: () => {
        const res = h('span', { class: 'set-test' });
        const btn = h('button', { class: 'set-btn', onclick: async () => {
          btn.disabled = true; res.className = 'set-test busy'; res.textContent = t('Teste …');
          try {
            const r = await api('/api/ai/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: [{ role: 'user', text: pick('Antworte nur mit: OK', 'Reply with only: OK') }], maxTokens: 400 }) });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error);
            res.className = 'set-test ok'; res.textContent = t('Verbindung steht: „{x}“', { x: (d.text || '').slice(0, 30) });
          } catch (e) { res.className = 'set-test bad'; res.textContent = e.message; }
          btn.disabled = false;
        } }, t('Jetzt testen'));
        return h('div', { class: 'set-inline' }, btn, res);
      } });
    add({ sec: 'ai', group: 'Verbindung', title: 'Ersatzmodell bei Ablehnung', keys: 'fallback anthropic refusal backup model',
      hint: 'Nur bei Anthropic: Lehnt das Modell eine Anfrage ab, springt automatisch ein anderes Claude-Modell ein.',
      ctl: () => h('span', { class: 'set-pill' + (c.provider === 'anthropic' ? ' ok' : '') }, c.provider === 'anthropic' ? t('Aktiv') : t('Nur bei Anthropic')) });
  } else {
    add({ sec: 'ai', title: 'KI-Einstellungen nicht erreichbar', hint: 'Der lokale Server hat nicht geantwortet.', ctl: () => '' });
  }

  // ---- Canvas ----
  add({ sec: 'board', group: 'Bedienung', title: 'Mausrad', keys: 'scroll zoom trackpad verschieben mouse wheel pan',
    hint: 'Bei „Automatisch“ zoomt das Mausrad, und das Trackpad verschiebt die Ansicht. Bei „Verschiebt“ zoomst du mit Strg und Mausrad.',
    ctl: () => segmented([['auto', t('Automatisch')], ['zoom', t('Zoomt')], ['pan', t('Verschiebt')]], st.wheel || 'auto', (v) => put('wheel', v, 'route'), t('Mausrad')) });
  add({ sec: 'board', group: 'Bedienung', title: 'Werkzeugleiste', keys: 'leiste unten oben links rechts toolbar dock bottom top left right',
    hint: 'Du kannst sie auf dem Canvas auch an ihrem Griff verschieben.',
    ctl: () => segmented([['bottom', t('Unten')], ['top', t('Oben')], ['left', t('Links')], ['right', t('Rechts')]], st.toolbarDock || 'bottom', (v) => put('toolbarDock', v, 'route'), t('Werkzeugleiste')) });
  add({ sec: 'board', group: 'Bedienung', title: 'Übersichtskarte', keys: 'minimap karte übersicht overview map',
    hint: 'Zeigt klein, wo du gerade bist.',
    ctl: () => toggle(st.minimap !== false, (on) => put('minimap', on, 'route'), t('Übersichtskarte')) });
  add({ sec: 'board', group: 'Bedienung', title: 'Stiftmodus', keys: 'stift finger touch zeichnen tablet pen stylus draw',
    hint: 'Mit dem Finger verschiebst du nur die Ansicht, gezeichnet wird mit dem Stift. Der Modus schaltet sich von selbst ein, sobald du einen Stift benutzt.',
    ctl: () => toggle(!!st.penSeen, (on) => put('penSeen', on, 'route'), t('Stiftmodus')) });
  add({ sec: 'board', group: 'Bedienung', title: 'Strichstärke folgt dem Zoom', keys: 'tinte linie dicke zoom ink stroke width thickness',
    hint: 'Beim Hineinzoomen werden die Striche feiner, so gelingen auch Details.',
    ctl: () => toggle(st.inkScaleWithZoom !== false, (on) => put('inkScaleWithZoom', on, 'route'), t('Strichstärke folgt dem Zoom')) });
  add({ sec: 'board', group: 'Mini-Begleiter', title: 'Mini läuft mit', keys: 'mini geist pet begleiter haustier companion',
    hint: 'Dein aktives Mini wandert über das Canvas. Ein Klick stellt dir eine Frage zu deinen Notizen, ein Rechtsklick zeigt alles andere. Am Canvas ändert es nichts.',
    ctl: () => toggle(st.miniPet !== false, (on) => put('miniPet', on, 'route'), t('Mini läuft mit')) });
  add({ sec: 'board', group: 'Mini-Begleiter', title: 'Von selbst reden', keys: 'mini geist sprechblase ruhe stumm talk quiet',
    hint: 'Meldet sich etwa alle zwei Minuten, aber nie beim Schreiben und nie von seinem Platz aus.',
    ctl: () => toggle(st.miniPetTalk !== false, (on) => put('miniPetTalk', on, 'route'), t('Von selbst reden')) });
  add({ sec: 'board', group: 'Mini-Begleiter', title: 'Aufträge zeigen', keys: 'mini auftrag quest ausrufezeichen fällig exclamation mark due',
    hint: 'Ein goldenes Ausrufezeichen schwebt über einem Mini, wenn Karten fällig sind oder es dich etwas fragen möchte.',
    ctl: () => toggle(st.miniQuest !== false, (on) => put('miniQuest', on, 'route'), t('Aufträge zeigen')) });
  add({ sec: 'board', group: 'Mini-Begleiter', title: 'Lokale KI nutzen', keys: 'mini geist ki ollama lm studio lokal ai',
    hint: 'Nur eine KI auf diesem Rechner, nie ein Dienst im Internet. Private Notizen bleiben außen vor.',
    ctl: () => toggle(st.miniPetAI !== false, (on) => put('miniPetAI', on, 'route'), t('Lokale KI nutzen')) });
  add({ sec: 'board', group: 'Mini-Begleiter', title: 'Der Maus nachlaufen', keys: 'mini geist maus zeiger folgen follow mouse',
    hint: 'Kommt zu dir, sobald die Maus kurz stillsteht.',
    ctl: () => toggle(!!st.miniPetFollow, (on) => put('miniPetFollow', on, 'route'), t('Der Maus nachlaufen')) });
  add({ sec: 'board', group: 'Darstellung', title: 'Raster', keys: 'raster punkte linien grid background dots lines', wide: true,
    ctl: () => gridCards((v) => put('grid', v, 'route')) });

  // ---- Darstellung ----
  add({ sec: 'look', group: 'Farbschema', title: 'Farbschema', keys: 'dunkel hell dark light theme nacht colour color scheme night', wide: true,
    hint: 'Wird sofort übernommen.',
    ctl: () => themeCards((v) => { put('theme', v, 'route'); deps.applyTheme(); }) });
  add({ sec: 'look', group: 'Farben', title: 'Farben der App', keys: 'farbe akzent komplementär theme eigene grün blau rot lila ocker accent complementary colour color green blue red purple ochre own custom', wide: true,
    hint: 'Die Hauptfarbe färbt die ganze App: Flächen, Linien, Schrift und Knöpfe. Lesbar bleibt es in Hell und Dunkel.',
    ctl: () => colourPicker((k, v) => put(k, v, 'route')) });
  add({ sec: 'look', group: 'Aufbau', title: 'Die App beginnt mit', keys: 'startseite start heute canvas karteikarten home page',
    hint: 'Diese Seite siehst du nach dem Öffnen.',
    ctl: () => segmented([['home', t('Heute')], ['boards', t('Canvas')], ['cards', t('Karteikarten')]], st.startPage || 'home', (v) => put('startPage', v, 'side'), t('Die App beginnt mit')) });
  add({ sec: 'look', group: 'Sprache', title: 'Sprache', keys: 'sprache deutsch englisch language english german',
    hint: 'Gilt für die ganze App. Deine Notizen und Karten bleiben, wie du sie geschrieben hast.',
    ctl: () => segmented([['de', 'Deutsch'], ['en', 'English']], lang(), (v) => {
      if (v === lang()) return;
      put('lang', v, 'nav'); ACH.unlock('weltenbummler'); ctx.dirty.add('route'); ctx.reopen?.('look');
    }, t('Sprache')) });

  // ---- Daten ----
  add({ sec: 'data', block: () => {
    const box = h('div', { class: 'set-data' });
    const folder = S.meta.dataDir || '?';
    const stats = h('div', { class: 'set-stats' }, h('div', {}, h('b', {}, '…'), h('small', {}, t('Datenbank'))), h('div', {}, h('b', {}, '…'), h('small', {}, t('Sicherungen'))), h('div', {}, h('b', {}, '…'), h('small', {}, t('Letzte Sicherung'))));
    const list = h('ol', { class: 'set-backups' });
    const second = h('input', { class: 'set-input', placeholder: t('z. B. {x}', { x: '/media/usb-stick' }), 'aria-label': t('Zweiter Sicherungsort') });
    const secondInfo = h('p', { class: 'set-note', role: 'status' });
    const showTarget = (x) => {
      second.value = x.dir;
      secondInfo.textContent = !x.dir ? t('Noch liegen alle Sicherungen auf derselben Festplatte wie deine Notizen.')
        : x.error ? t('Letzte Kopie fehlgeschlagen: {e}', { e: t(x.error) })
          : x.sameDisk ? t('Kopiert, aber der Ordner liegt auf derselben Festplatte. Bei einem Defekt wäre beides weg.')
            : x.time ? t('Kopien sind aktuell.') : t('Die nächste Sicherung wird hierhin kopiert.');
    };
    const saveTarget = async (e) => {
      const btn = e.currentTarget; btn.disabled = true;
      try {
        const r = await api('/api/backup-target', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dir: second.value }) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || r.status);
        showTarget(d); if (!d.error) flash();
      } catch (err) { toast(err.message, { error: true }); }
      btn.disabled = false;
    };
    const load = async () => {
      try {
        const d = await (await api('/api/backups')).json();
        showTarget(d.target);
        const [a, b, cc] = stats.querySelectorAll('b');
        a.textContent = fmtSize(d.dbSize); b.textContent = String(d.backups.length); cc.textContent = d.backups[0] ? ago(d.backups[0].time) : t('noch keine');
        list.replaceChildren(...d.backups.map((x) => h('li', {}, h('span', { class: 'dot' + (x.manual ? ' manual' : '') }),
          h('span', {}, new Date(x.time).toLocaleString(loc(), { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })),
          h('small', {}, x.name.includes('-vor-wiederherstellung') ? t('vor Wiederherstellung') : x.manual ? t('manuell') : t('automatisch')), h('small', {}, fmtSize(x.size)),
          h('button', { class: 'set-link', onclick: () => restore(x) }, t('Wiederherstellen')))));
      } catch { list.replaceChildren(h('li', {}, t('Liste nicht verfügbar'))); }
    };
    const restore = async (x) => {
      const when = new Date(x.time).toLocaleString(loc(), { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' });
      if (!await confirmBox(t('Sicherung wiederherstellen?'), t('Alles wird auf den Stand vom {when} zurückgesetzt. Deine aktuellen Daten werden vorher automatisch gesichert und erscheinen oben in der Liste – du kannst also jederzeit zurückwechseln.', { when }), t('Wiederherstellen'), true)) return;
      try {
        if (!await S.saved()) throw new Error(S.saveState.error);
        const r = await api('/api/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: x.name }) });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || r.status);
        S.halt();
        toast(t('Wiederhergestellt. LoreCraft wird neu geladen …'));
        ACH.unlock('zeitreise', { later: true });
        setTimeout(() => location.reload(), 700);
      } catch (e) { toast(t('Wiederherstellen fehlgeschlagen: {e}', { e: e.message })); }
    };
    load();
    const copyBtn = h('button', { class: 'set-icon-btn', title: t('Pfad kopieren'), 'aria-label': t('Pfad kopieren'), onclick: async () => { try { await navigator.clipboard.writeText(folder); flash(t('Pfad kopiert')); } catch { toast(folder); } } }, svg(ICON.copy, 16));
    box.append(
      h('div', { class: 'set-path' }, h('div', {}, h('small', {}, t('Datenordner')), h('code', {}, folder)), copyBtn),
      stats,
      h('div', { class: 'set-actions' },
        h('button', { class: 'set-btn primary', onclick: async (e) => { e.currentTarget.disabled = true; const r = await api('/api/backup', { method: 'POST' }); ACH.unlock('sicher'); const d = await r.json(); flash(t('Gesichert')); toast(t('Sicherung: {f}', { f: d.file.split(/[\\/]/).pop() })); await load(); e.target.disabled = false; } }, t('Jetzt sichern')),
        h('button', { class: 'set-btn', onclick: () => { deps.exportMarkdown(); flash(t('Export gestartet')); } }, t('Alles als Markdown exportieren')),
        h('button', { class: 'set-btn', onclick: () => { ctx.close(); deps.importAnki(); } }, t('Aus Anki importieren …'))),
      h('div', { class: 'set-group' }, h('h3', {}, t('Zweiter Sicherungsort')),
        h('p', { class: 'set-note' }, t('Ordner auf einem anderen Laufwerk. Jede Sicherung wird zusätzlich dorthin kopiert. Leer lassen zum Ausschalten.')),
        h('div', { class: 'set-inline' }, second, h('button', { class: 'set-btn', onclick: saveTarget }, t('Übernehmen'))), secondInfo),
      h('div', { class: 'set-group' }, h('h3', {}, t('Sicherungen')), h('p', { class: 'set-note' }, t('Einmal am Tag entsteht automatisch eine Sicherung. Die letzten 14 bleiben erhalten, dazu eine pro Monat für ein Jahr. Was du selbst sicherst, wird nie automatisch gelöscht. Angehängte Bilder sind enthalten.')), list));
    return box;
  } });
  add({ sec: 'data', title: 'Datenordner', keys: 'speicherort ordner pfad sqlite datenbank data folder location path database', hint: S.meta.dataDir || '', ctl: () => '', hidden: true });
  add({ sec: 'data', title: 'Aus Anki importieren', keys: 'anki apkg colpkg import importieren stapel karten übernehmen decks cards', hint: 'Stapel, Karten, Bilder und Lernstand aus einer .apkg- oder .colpkg-Datei.', ctl: () => h('button', { class: 'set-btn', onclick: () => { ctx.close(); deps.importAnki(); } }, t('Öffnen')), hidden: true });
  add({ sec: 'data', title: 'Sicherung', keys: 'backup sichern wiederherstellen export markdown backups restore', hint: 'Im Bereich „Daten“: jetzt sichern, Sicherungen wiederherstellen, als Markdown exportieren.', ctl: () => h('button', { class: 'set-btn', onclick: () => { document.querySelector('.set-nav-item[data-s="data"]')?.click(); } }, t('Öffnen')), hidden: true });

  // ---- Über ----
  add({ sec: 'about', block: () => h('div', { class: 'set-about' },
    h('div', { class: 'set-about-hero achieved' },
      h('span', { class: 'set-sparks', 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, i) => h('i', { style: { '--i': i } }))),
      h('img', { src: '/icon.svg', alt: '', width: 72, height: 72, class: 'set-about-icon', onclick: (e) => { ACH.iconClick(); e.currentTarget.animate([{ transform: 'scale(.9) rotate(-6deg)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.6,.4,1)' }); } }),
      h('div', {}, h('h3', {}, 'LoreCraft'), h('p', { class: 'set-motto' }, t('Lernen mit Minis')), h('p', {}, t('Notizen, Canvas und Karteikarten. Alles lokal auf deinem Rechner.'))),
      h('span', { class: 'set-version' }, t('Version {v}', { v: S.meta.version || '?' }))),
    h('div', { class: 'set-support' },
      h('div', {}, h('b', {}, t('Einführung')), h('p', {}, t('Die App einrichten und die wichtigsten Handgriffe ausprobieren. Deine Daten bleiben, wie sie sind.'))),
      h('button', { class: 'set-btn', onclick: startIntro }, t('Einführung starten'))),
    canSupport() ? h('div', { class: 'set-support' },
      h('div', {}, h('b', {}, t('LoreCraft unterstützen')), h('p', {}, t('LoreCraft ist kostenlos, und das bleibt so. Wenn es dir beim Lernen hilft, freue ich mich über eine kleine Spende.'))),
      h('button', { class: 'set-btn primary', onclick: () => openOutside(SUPPORT_URL) }, t('Spende an den Entwickler'))) : null,
    ACH.collection(),
    h('div', { class: 'set-timeline' }, CHANGELOG.map((e, i) => h('div', { class: 'set-release' + (e.v === S.meta.version ? ' current' : '') + (i === 0 ? ' first' : '') },
      h('div', { class: 'set-release-head' }, h('b', {}, e.v), h('small', {}, day(e.date)), e.v === S.meta.version ? h('span', { class: 'set-pill ok' }, t('Installiert')) : null),
      h('ul', {}, e.items.map((x) => h('li', {}, t(x)))))))) });
  if (canSupport()) add({ sec: 'about', title: 'LoreCraft unterstützen', keys: 'spende spenden unterstützen kaffee entwickler donate donation support', hint: 'In „Über LoreCraft“.', ctl: () => h('button', { class: 'set-btn', onclick: () => openOutside(SUPPORT_URL) }, t('Öffnen')), hidden: true });
  add({ sec: 'about', title: 'Geheime Erfolge', keys: 'erfolge erfolg geheim trophäe abzeichen achievements secret trophy badge', hint: 'In „Über LoreCraft“.', ctl: () => h('button', { class: 'set-btn', onclick: () => document.querySelector('.set-nav-item[data-s="about"]')?.click() }, t('Öffnen')), hidden: true });
  add({ sec: 'about', title: 'Einführung', keys: 'tutorial hilfe rundgang einrichten anleitung introduction tour help setup', hint: 'In „Über LoreCraft“.', ctl: () => h('button', { class: 'set-btn', onclick: startIntro }, t('Öffnen')), hidden: true });
  add({ sec: 'about', title: 'Version', keys: 'version update neu changelog neuigkeiten whats new news release', hint: 'LoreCraft ' + (S.meta.version || '?'), ctl: () => '', hidden: true });

  // Zeilen mit hidden: true tauchen nur in Suchergebnissen auf
  return rows;
}

// ---------- Akzentfarbe ----------
// [Name, hell: Akzent, hell: Fläche, dunkel: Akzent, dunkel: Fläche]; 'wein' = Standard aus craft.css
export const ACCENTS = {
  wein: ['Weinrot', '#842D41', '#F1DCE0', '#F0BBCA', '#4A202A'],
  wald: ['Waldgrün', '#2F6B4F', '#DCEDE3', '#8FD1AE', '#1E3A2C'],
  tinte: ['Tintenblau', '#2C4F8A', '#DDE6F5', '#A9C3F0', '#1D2B47'],
  ocker: ['Ocker', '#93560F', '#F5E6CF', '#F0C27F', '#3E2A12'],
  pflaume: ['Pflaume', '#6B3A7A', '#EBDDF0', '#D7B2E6', '#33213B'],
  schiefer: ['Schiefer', '#3E4C59', '#E1E6EA', '#B9C7D3', '#232B33'],
};
/** Die gewählte Hauptfarbe und ihr Partner. x überschreibt einzelne Einstellungen, etwa solange man im Farbfeld zieht. */
export function chosenColours(x = {}) {
  const s = { accent: S.settings.accent, main: S.settings.accentMain, comp: S.settings.accentComp, strength: S.settings.accentStrength, ...x };
  const own = s.accent === 'eigen' && F.isHex(s.main), key = own ? 'eigen' : ACCENTS[s.accent] ? s.accent : 'wein', main = own ? s.main : ACCENTS[key][1];
  const choice = s.comp === 'none' || F.isHex(s.comp) || F.HARMONY[s.comp] ? s.comp : 'auto', strength = F.STRENGTH[s.strength] ? s.strength : 'mittel';
  return { key, main, choice, strength, comp: choice === 'none' ? null : F.partner(main, choice) };
}
/** Alle Farbwerte für hell oder dunkel. Weinrot in mittlerer Stärke ist das Grundkleid aus craft.css und klar.css. */
export function coloursFor(dark, x) {
  const c = chosenColours(x);
  if (c.key !== 'wein' || c.strength !== 'mittel') return F.palette({ ...c, dark });
  return c.comp ? F.partnerVars(c.comp, dark ? '#302329' : '#f0ede6', dark) : {};
}
const isDark = () => { const t = S.settings.theme || 'system'; return t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches); };
let painted = [];
export function applyAccent(x) {
  const root = document.documentElement, vars = coloursFor(isDark(), x);
  for (const v of painted) if (!(v in vars)) root.style.removeProperty(v);
  painted = Object.keys(vars);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
}

/** Ein eigenes Farbfeld als runder Knopf. live: beim Ziehen, done: wenn die Farbe feststeht. */
function colourField(value, on, label, live, done) {
  const input = h('input', { type: 'color', value, 'aria-label': label }), el = h('label', { class: 'set-swatch own' + (on ? ' on' : ''), title: label, style: { '--c1': value, '--c2': value } }, h('span', { class: 'chip' }, input), h('small', {}, label));
  input.addEventListener('input', () => { el.style.setProperty('--c1', input.value); el.style.setProperty('--c2', input.value); live(input.value); });
  input.addEventListener('change', () => done(input.value));
  return el;
}
/** Hauptfarbe, Partnerfarbe und Stärke. Jede Wahl gilt sofort in der ganzen App. */
export function colourPicker(put) {
  const box = h('div', { class: 'set-colours' });
  const set = (key, val) => { put(key, val); applyAccent(); draw(); document.dispatchEvent(new Event('colours')); };
  const swatch = (on, label, c1, c2, run) => h('button', { type: 'button', class: 'set-swatch', role: 'radio', 'aria-checked': String(on), title: label, style: { '--c1': c1, '--c2': c2 }, onclick: run }, h('span', { class: 'chip' }), h('small', {}, label));
  const group = (label, ...kids) => h('div', { class: 'set-swatches', role: 'radiogroup', 'aria-label': label }, ...kids);
  function draw() {
    const c = chosenColours(), had = document.activeElement?.closest?.('.set-colours') === box ? [...box.querySelectorAll('button, input')].indexOf(document.activeElement) : -1;
    const partners = { auto: t('Gegenüber'), links: t('Daneben links'), rechts: t('Daneben rechts'), drei: t('Dreiklang 1'), vier: t('Dreiklang 2') };
    box.replaceChildren(
      h('h4', {}, t('Hauptfarbe')),
      group(t('Hauptfarbe'), ...Object.entries(ACCENTS).map(([k, [name, l1, , d1]]) => swatch(c.key === k, t(name), l1, d1, () => { set('accent', k); ACH.sawAccent(k); })),
        colourField(c.main, c.key === 'eigen', t('Eigene'), (v) => applyAccent({ accent: 'eigen', main: v }), (v) => { put('accentMain', v); set('accent', 'eigen'); })),
      h('h4', {}, t('Komplementärfarbe')),
      h('p', {}, t('Sie hebt hervor, was neben der Hauptfarbe auffallen soll: Fälliges, Fortschritt, Schalter und die Auswahl auf dem Canvas.')),
      group(t('Komplementärfarbe'), ...Object.entries(partners).map(([k, name]) => { const p = F.partner(c.main, k); return swatch(c.choice === k, name, c.main, p, () => set('accentComp', k)); }),
        colourField(c.comp || F.partner(c.main), F.isHex(c.choice), t('Eigene'), (v) => applyAccent({ comp: v }), (v) => set('accentComp', v)),
        swatch(c.choice === 'none', t('Keine'), 'var(--fill-2)', 'var(--fill-2)', () => set('accentComp', 'none'))),
      h('h4', {}, t('Wie stark die Farbe die Flächen färbt')),
      segmented([['zart', t('Zart')], ['mittel', t('Mittel')], ['kraeftig', t('Kräftig')]], c.strength, (v) => set('accentStrength', v), t('Wie stark die Farbe die Flächen färbt')));
    if (had >= 0) box.querySelectorAll('button, input')[had]?.focus({ preventScroll: true });
  }
  draw();
  return box;
}

// ---------- Lern-Profil ----------
const DAY = 86400000;
const intervalAt = (r) => Math.pow(r, -2) - 1;
/** Sekunden pro Karte aus den letzten Wiederholungen (Median), sonst 12 s. */
function secondsPerCard() {
  const ms = S.reviews.slice(-400).map((r) => r[3]).filter((x) => x > 800 && x < 120000).sort((a, b) => a - b);
  return ms.length >= 20 ? Math.round(ms[ms.length >> 1] / 1000) : 12;
}
/** Plan für ein Datum und Minuten pro Tag. Eine Schätzung, kein Versprechen. */
export function computePlan(dateStr, minutes, now = Date.now()) {
  const dayStart = Number(S.settings.dayStart ?? 4);
  const cards = [...S.cards.values()].filter((c) => !c.suspended);
  const fresh = cards.filter((c) => c.state === 'new').length;
  const sec = secondsPerCard();
  const cap = Math.max(1, Math.floor(minutes * 60 / sec));
  const end = new Date(dateStr + 'T00:00:00').getTime();
  const days = Math.max(1, Math.floor((end - now) / DAY));
  const buffer = days > 10 ? 3 : days > 4 ? 1 : 0;           // die letzten Tage nur noch wiederholen
  const introDays = Math.max(1, days - buffer);
  const perDay = fresh ? Math.ceil(fresh / introDays) : 0;
  const fc = ST.forecast(cards, 14, now, dayStart);
  const base = fc.reduce((a, d) => a + d.review + d.learning, 0) / fc.length;
  // Last pro Tag: neue Karten kommen am ersten Tag etwa 2,5-mal dran (unabhängig von der Rate);
  // spätere Wiederholungen (alte Karten + etwa 2 je neuer Karte) werden mit der Rate seltener oder häufiger.
  const load = (r) => perDay * 2.5 + (base + perDay * 2) * (intervalAt(0.9) / intervalAt(r));
  let retention = null;
  for (let r = 0.95; r >= 0.799; r -= 0.01) { if (load(r) <= cap) { retention = Math.round(r * 100) / 100; break; } }
  const need = Math.ceil(load(0.85) * sec / 60);
  const doneDay = perDay ? Math.ceil(fresh / perDay) : 0;
  return { fresh, total: cards.length, sec, cap, days, buffer, perDay, base: Math.round(base), retention, fits: retention != null, need, doneDay, minutes, date: dateStr,
    loadAt: (r) => Math.round(load(r)) };
}
function planChart(p) {
  const W = 560, H = 170, L = 34, B = 24, T = 12, R = 10;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'set-chart', role: 'img', 'aria-label': t('Verlauf bis zur Prüfung') });
  const x = (d) => L + (W - L - R) * d / p.days, y = (v) => T + (H - T - B) * (1 - v / Math.max(1, p.fresh));
  for (const f of [0, .5, 1]) {
    svg.append(el('line', { x1: L, x2: W - R, y1: y(p.fresh * f), y2: y(p.fresh * f), class: 'grid' }));
    const t = el('text', { x: L - 6, y: y(p.fresh * f) + 4, 'text-anchor': 'end', class: 'lab' }); t.textContent = Math.round(p.fresh * f); svg.append(t);
  }
  if (p.buffer) svg.append(el('rect', { x: x(p.days - p.buffer), y: T, width: x(p.days) - x(p.days - p.buffer), height: H - T - B, class: 'buffer' }));
  const pts = []; for (let d = 0; d <= p.days; d++) pts.push([x(d), y(Math.min(p.fresh, p.perDay * d))]);
  svg.append(el('path', { d: `M${pts[0][0]},${y(0)} ` + pts.map((q) => `L${q[0]},${q[1]}`).join(' ') + ` L${x(p.days)},${y(0)} Z`, class: 'area' }));
  svg.append(el('path', { d: 'M' + pts.map((q) => q.join(',')).join(' L'), class: 'line' }));
  svg.append(el('line', { x1: x(p.days), x2: x(p.days), y1: T - 4, y2: H - B, class: 'exam' }));
  const lab = (tx, xx, anchor) => { const t = el('text', { x: xx, y: H - 6, 'text-anchor': anchor, class: 'lab' }); t.textContent = tx; svg.append(t); };
  lab(t('heute'), L, 'start'); lab(t('Prüfung'), x(p.days), 'end');
  if (p.doneDay && p.doneDay < p.days) { const cx = x(p.doneDay), cy = y(p.fresh); svg.append(el('circle', { cx, cy, r: 4.5, class: 'dot' })); }
  return svg;
}
function planBlock(put, flash, rerender) {
  const prof = S.settings.profile || {};
  const nextExam = (S.settings.exams || []).filter((e) => e && e.date >= new Date().toISOString().slice(0, 10)).sort((a, b) => a.date.localeCompare(b.date))[0];
  let date = prof.date || nextExam?.date || new Date(Date.now() + 30 * DAY).toISOString().slice(0, 10);
  let minutes = prof.minutes || 20;
  const result = h('div', { class: 'set-plan-result' });
  const dateIn = h('input', { type: 'date', class: 'set-input', value: date, min: new Date(Date.now() + DAY).toISOString().slice(0, 10), 'aria-label': t('Prüfungsdatum') });
  dateIn.addEventListener('change', () => { if (dateIn.value) { date = dateIn.value; paint(); } });
  const mins = segmented([['10', t('{n} Min.', { n: 10 })], ['20', t('{n} Min.', { n: 20 })], ['30', t('{n} Min.', { n: 30 })], ['45', t('{n} Min.', { n: 45 })], ['60', t('1 Std.')]], String(minutes), (v) => { minutes = Number(v); paint(); }, t('Minuten pro Tag'));
  const exChips = (S.settings.exams || []).filter((e) => e && e.date > new Date().toISOString().slice(0, 10)).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4)
    .map((e) => h('button', { class: 'set-chip', onclick: () => { date = e.date; dateIn.value = e.date; paint(); } }, e.name || t('Prüfung'), ' · ', new Date(e.date).toLocaleDateString(loc(), { day: '2-digit', month: '2-digit' })));
  const fmtD = (ds) => new Date(ds + 'T00:00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'long' });
  function paint() {
    const p = computePlan(date, minutes);
    const active = prof.date === date && prof.minutes === minutes && S.settings.goalMode === 'limit';
    const verdict = !p.fresh
      ? h('div', { class: 'set-verdict ok' }, h('b', {}, t('Es sind keine neuen Karten mehr offen.')), h('p', {}, tn('Du wiederholst nur noch, etwa {n} Karte am Tag.', 'Du wiederholst nur noch, etwa {n} Karten am Tag.', p.base)))
      : p.fits
        ? h('div', { class: 'set-verdict ok' }, h('b', {}, p.doneDay < p.days ? tn('Das klappt. Du bist am {date} mit der einen neuen Karte durch.', 'Das klappt. Du bist am {date} mit allen {n} neuen Karten durch.', p.fresh, { date: fmtD(new Date(Date.now() + p.doneDay * DAY).toISOString().slice(0, 10)) }) : tn('Das klappt. Du bist rechtzeitig mit der einen neuen Karte durch.', 'Das klappt. Du bist rechtzeitig mit allen {n} neuen Karten durch.', p.fresh)),
          h('p', {}, p.buffer ? tn('Der letzte Tag vor der Prüfung ist nur zum Wiederholen.', 'Die letzten {n} Tage vor der Prüfung sind nur zum Wiederholen.', p.buffer) : t('Es bleibt kein Puffer – die Zeit ist knapp.')))
        : h('div', { class: 'set-verdict warn' }, h('b', {}, t('Zu knapp für {n} Minuten am Tag.', { n: minutes })),
          h('p', {}, t('Du bräuchtest etwa {n} Minuten am Tag oder ein späteres Datum.', { n: p.need })),
          h('button', { class: 'set-link', onclick: () => { minutes = Math.min(180, p.need); mins.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', 'false')); paint(); } }, t('Mit {n} Minuten rechnen', { n: Math.min(180, p.need) })));
    const r = p.retention ?? 0.8;
    const tiles = h('div', { class: 'set-stats' },
      h('div', {}, h('b', {}, String(p.perDay)), h('small', {}, t('neue Karten pro Tag'))),
      h('div', {}, h('b', {}, String(p.cap)), h('small', {}, t('Karten pro Tag ({n} s pro Karte)', { n: p.sec }))),
      h('div', {}, h('b', {}, t('{p} %', { p: Math.round(r * 100) })), h('small', {}, t('Behaltensrate'))));
    const apply = h('button', { class: 'set-btn primary', disabled: !p.fits && !!p.fresh, onclick: () => {
      put('newPerDay', Math.max(p.perDay, 1), 'nav'); put('retention', r, 'nav'); put('goalMode', 'limit', 'nav'); put('goalLimit', p.cap, 'nav');
      put('profile', { date, minutes, at: Date.now() }); ACH.unlock('stratege'); Object.assign(prof, { date, minutes });
      flash(t('Lern-Profil übernommen')); paint();
    } }, active ? t('✓ Aktiv') : t('Übernehmen'));
    result.replaceChildren(verdict, planChart(p), tiles,
      h('div', { class: 'set-actions' }, apply, active ? h('span', { class: 'set-pill ok' }, t('Dieses Lern-Profil ist eingestellt')) : h('small', { class: 'set-fine' }, t('Setzt Tagesziel, neue Karten und Behaltensrate unter „Lernen“. Du kannst sie dort jederzeit von Hand ändern.'))),
      h('p', { class: 'set-fine' }, tn('Schätzung aus {n} Karte, deinem Tempo und den fälligen Wiederholungen der nächsten 14 Tage. Wenn sich viel ändert, übernimm das Profil einfach neu.', 'Schätzung aus {n} Karten, deinem Tempo und den fälligen Wiederholungen der nächsten 14 Tage. Wenn sich viel ändert, übernimm das Profil einfach neu.', p.total)));
  }
  paint();
  return h('div', { class: 'set-plan' },
    h('div', { class: 'set-card set-plan-in' },
      h('div', { class: 'set-row' }, h('div', { class: 'set-row-text' }, h('div', { class: 'set-row-title' }, t('Bis wann?')), h('p', {}, t('Prüfung, Test oder eigenes Ziel.'))),
        h('div', { class: 'set-row-ctl' }, h('div', { class: 'set-stack' }, dateIn, exChips.length ? h('div', { class: 'set-inline' }, exChips) : null))),
      h('div', { class: 'set-row wide' }, h('div', { class: 'set-row-text' }, h('div', { class: 'set-row-title' }, t('Wie viel Zeit am Tag?'))), h('div', { class: 'set-row-ctl' }, mins))),
    result);
}

// ---------- Neu in dieser Version ----------
const cmpV = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); return 0; };
export function maybeShowWhatsNew(openSettingsFn) {
  const cur = S.meta.version;
  let local = null; try { local = localStorage.getItem('studycraft:lastSeenVersion'); } catch { /* kein Speicher */ }
  // auch eine zurückgeholte alte Sicherung soll das Fenster nicht erneut zeigen
  const seen = [S.settings.lastSeenVersion, local].filter(Boolean).sort(cmpV).pop();
  const remember = () => { S.setSetting('lastSeenVersion', cur); try { localStorage.setItem('studycraft:lastSeenVersion', cur); } catch { /* egal */ } };
  if (!cur || (seen && cmpV(seen, cur) >= 0)) { if (S.settings.lastSeenVersion !== cur && seen === cur) remember(); return; }
  remember();
  if (!seen && !S.reviews.length) return;          // ganz neue Installation: nichts zeigen
  const news = seen ? CHANGELOG.filter((e) => cmpV(e.v, cur) <= 0 && cmpV(e.v, seen) > 0) : CHANGELOG.filter((e) => e.v === cur);
  if (!news.length) return;
  const body = h('div', { class: 'set-whatsnew' },
    h('div', { class: 'set-whatsnew-hero' }, h('img', { src: '/icon.svg', alt: '', width: 56, height: 56 }), h('div', {}, h('small', {}, t('Update installiert')), h('h3', {}, 'LoreCraft ' + cur))),
    news.map((e) => h('div', { class: 'set-release' }, news.length > 1 ? h('div', { class: 'set-release-head' }, h('b', {}, e.v), h('small', {}, day(e.date))) : null, h('ul', {}, e.items.map((x) => h('li', {}, t(x)))))));
  modal(t('Was ist neu'), body, [
    { label: t('Alle Versionen'), class: 'ghost', run: (c) => { c(); openSettingsFn('about'); } },
    { label: t('Los geht’s'), class: 'primary', run: (c) => c() },
  ], { width: '480px' });
}
