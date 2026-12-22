# English terms

The interface is written in German first and translated in `public/js/i18n.js` (Minis: `public/werkstatt/namen.js`).
This list keeps the English words the same everywhere. Style: British English, sentence case, short and friendly,
contractions welcome (“you’re”, “can’t”), curly quotes, “…” without a space before it.

| German | English | Notes |
| --- | --- | --- |
| Karteikarte, Karte | flashcard, card | |
| Stapel | deck | |
| Mini, Minis | Mini, Minis | Always “it”, never “he” or “she”. |
| Sammelbuch | collection | Never “album”. |
| Schar | crowd | All Minis standing together. |
| würfeln, Wurf | draw | For getting a new Mini. |
| Rang, Seltenheit | rank, rarity | The names are in `public/werkstatt/namen.js`. |
| EP, Stufe | XP, level | |
| Canvas | canvas, canvases | |
| Bereich (Canvas) | area | |
| Abdeckung | cover | Hides an answer until you reveal it. |
| Punkt (Gliederung) | item, sub-item | Not “bullet” or “point”. |
| üben, lernen | study | Cards on their schedule. |
| freies Üben | practise (verb), practice (noun) | Without a schedule: canvas and hiragana. |
| Wiederholung | review | |
| Nochmal, Schwer, Gut, Leicht | Again, Hard, Good, Easy | |
| fällig, neu | due, new | |
| gefestigt (Ringe) | mastered | “Good” or “Easy” twice in a row. |
| gefestigt (Statistik, Minis) | mature | Next review is three weeks away or more. |
| gemerkt (Zeichen, Wörter) | memorised | Correct twice in a row. |
| Behaltensrate | retention rate | |
| Serie, Freeze | streak, freeze | |
| Eselsbrücke, Merkbild | memory aid | |
| Lückentext, Lücke | fill in the blank, gap | Not “cloze”. |
| Lernjournal | study journal | |
| Lern-Profil | study profile | |
| Lern-Map | knowledge map | |
| Pause | break | For cards on hold: “paused”. |
| Sicherung | backup | |
| Ordner auflösen | remove folder | The contents stay. |
| Darstellung | appearance | |

## Adding a text

1. Write the German text in the code, wrapped in `t('…')`, or `tn('{n} Karte', '{n} Karten', n)` when there is a number.
   Never build a sentence from translated pieces: the word order differs.
2. Add the English text to `EN` in `public/js/i18n.js`, with the same placeholders.
3. Requests to an AI stand next to each other in both languages: `pick('…', '…')`.
4. `test/uebersetzung.test.js` fails when an English text, a placeholder or a `t()` is missing.
