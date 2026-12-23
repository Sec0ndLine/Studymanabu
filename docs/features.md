# Features

[Canvas](#canvas) · [Notes](#notes) · [Flashcards](#flashcards) · [Minis](#minis) · [Breaks](#breaks) · [Japanese](#japanese) · [AI](#ai) · [Keyboard](#keyboard)

## Canvas

An endless surface for your thoughts.

- **Real notes.** Every note on the canvas is also part of an outline. You find it with the search and can turn it into a flashcard.
- **Fast mind maps.** While you write, `Tab` adds a connected note to the right. There, `Enter` adds the next one below.
- **Everything you need.** Sticky notes, text, rectangles, ellipses, arrows with labels, pictures, and frames that group things.
- **A real pen.** It feels the pressure. When you use a pen, your finger only moves the view, so your hand can rest on the screen. There is also a marker, an eraser and a lasso.
- **Connect by dragging.** Pull from one of the dots at the edge of a card to another card. Or select two cards and press `C`.
- **Stay oriented.** Small map, list of frames, saved views, and zoom from 0.1% to 6400%.
- **One text, several places.** Drag a document from the sidebar onto the canvas to embed it.

## Notes

An outline editor: every line can have lines below it.

- Headings, lists, to-dos, quotes, code, tables, pictures and simple formulas such as `$E = mc^2$`
- `[[Links]]` to other notes. Each note also shows who links to it.
- Type `/` at the start of a line to choose what it should be
- Folders in the sidebar. You can study a whole folder at once.
- Mark a note, document or folder as **private**. The AI tools leave it out. [What that means exactly](privacy-and-security.md#private-notes)

## Flashcards

A card only exists when you want one: from a deck, with a right-click on a note, or from a suggestion you accept.

**Ways to write a card in a note**

| You write | You get |
|---|---|
| `Question >> Answer` | a card from left to right |
| `Answer << Question` | a card from right to left |
| `Word <> Meaning` | cards in both directions |
| `Term :: Definition` | cards in both directions |
| `Term ;; Definition` | a card from left to right |
| `Question >>` with lines below | the lines below are the answer |
| `Water is split in the {{thylakoids}}` | a gap to fill in |

Put a space before the sign. The line becomes a card when you right-click it and choose **Create flashcard…**.

**When does a card come back?** The FSRS-5 method decides. It plans each card so that you still remember it with a certain probability, 90% unless you change it. If you often forget a card, it comes back sooner.

**The five tabs**

| Tab | What is there |
|---|---|
| Start | today's goal, your streak and the coming week |
| Decks | create, rename, study and pause decks |
| Cards | all cards in one table with search and filters |
| Statistics | study days, answers, forecast for 30 days |
| Exams | choose a date and decks or documents, and the new cards are spread over the days before |

**Streak and freezes.** A day counts when you answered enough cards. For every six days in a row you get a freeze, at most two. It saves your streak if you miss a day.

### Import from Anki

Choose **Import from Anki…** on the flashcards page, in the right-click menu on **Flashcards** or under **Settings › Data**, or drop an `.apkg` or `.colpkg` file on the window. You first see what is in the file and choose the decks. Nothing is saved before you confirm, a backup is made first, and the whole import can be undone. The file is read on your computer; nothing is sent anywhere. Old and new Anki export formats both work.

**What comes along**

- Decks. A subdeck becomes its own deck, named like `Japanese / Words`.
- Basic, reversed and fill-in-the-blank notes. Other note types are turned into cards through their templates.
- Bold, italic, lists, line breaks, code, simple formulas, tags and PNG, JPEG, GIF and WebP pictures.
- Learning progress, if you leave **Keep learning progress** ticked: state, due date, interval, lapses and suspended cards. With FSRS in Anki, stability and difficulty are taken as they are; without it they are worked out from interval and ease.

**What does not**

- Sound (the card says “[Sound]”), SVG pictures, pictures from the internet and image occlusion cards.
- Colours, fonts, styling and scripts of templates.
- Your review history, so that your streak and statistics stay honest. Anki’s FSRS settings are not taken over either.
- Fill-in-the-blank notes with hints or repeated numbers become question cards, one for each number.
- Fields longer than 20,000 characters are cut.

Importing the same file again adds only what is new. Cards you already have are left as you changed them.

## Minis

Minis are small pixel creatures. They hatch from eggs, and each one looks different.

- One Mini studies with you and gains experience with your answers.
- Put it on a canvas and it lives there, walks around and quizzes you about the notes it sees.
- All your Minis are in the **Collection**, under **More** in the sidebar.

Minis cannot be bought, and you lose nothing if you ignore them.

## Breaks

Turn it on under **Settings › Study › Breaks**. It is off at first.

After the study time you chose, your Mini asks for a break. If you continue, it lies down on the next card. During the break you see it resting in its room, with the time that is left. Your cards and your progress are not changed.

You can say **Exam tomorrow** once a day to continue without a break. In hardcore mode only the break helps.

## Japanese

Under **More** you find a page with the 46 basic hiragana. You can practise them and make a deck from them.

## AI

Completely optional. The app does everything else without it.

- **Tutor:** explains, quizzes you, and finds things in your notes.
- **Suggestions:** flashcards, notes and mind maps. You see a preview and choose what to keep.
- **Memory aids:** a picture or a phrase that helps you remember a card.

| Provider | What you need |
|---|---|
| Anthropic (Claude), OpenAI, Google Gemini | your own API key, the provider charges you |
| Ollama | a model on your own computer, no key and no internet |
| Any server that speaks the OpenAI format | its address |

Set it up under **Settings › AI**. Please read [what an AI gets to see](privacy-and-security.md#what-an-ai-gets-to-see) first.

## Keyboard

| Keys | What happens |
|---|---|
| `Ctrl` + `K` | search everything |
| `Ctrl` + `J` | open or close the AI tutor |
| `Ctrl` + `S` | save at once (it also happens by itself) |

**In a review**

| Keys | What happens |
|---|---|
| `Space` | show the answer |
| `1` `2` `3` `4` | Again, Hard, Good, Easy |

**On the canvas**

| Keys | What happens |
|---|---|
| Double-click | new note |
| `Tab` while writing | connected note to the right |
| `Enter` in a connected note | next one below |
| `Space` + drag, or middle mouse button | move the view |
| `Shift` + `1` / `Shift` + `2` | show everything / show the selection |
| `C` with two cards selected | connect them |
| `Ctrl` + `D` | duplicate |
| `Ctrl` + `Z` / `Ctrl` + `Shift` + `Z` | undo / redo |
| `Ctrl` + `0` | zoom to 100% |
