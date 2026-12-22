# Pictures of the project page

One command makes all pictures and clips again, in light and dark:

```sh
node werkzeuge/bilder/erzeugen.mjs                 # all, about three minutes
node werkzeuge/bilder/erzeugen.mjs home clip-break # only these
```

The results are in `docs/bilder/`. Please look at them before you commit. Commit them rarely, because every version stays in the Git history.

## What you need

Node.js 22.13+, `playwright-core`, Chrome or Chromium, and `ffmpeg` with WebP. If something is not found, name it:

| Variable | Meaning |
|---|---|
| `BILDER_PLAYWRIGHT` | folder of `playwright-core` |
| `BILDER_CHROME` | Chrome or Chromium |
| `BILDER_FFMPEG` | ffmpeg |
| `BILDER_PORT` | fixed port (otherwise a free one) |
| `BILDER_ZIEL` | other folder for the results |

## Good to know

- **Nothing private.** The script starts its own server with invented data in a temporary folder and never touches the data of an installed app. Date and time zone are fixed, and metadata is removed.
- **Views are checked.** If a view is missing or the app reports an error, the old picture stays, the script names the problem and ends with code 1.
- **German leftovers** in the English interface appear as a note.

| File | Contents |
|---|---|
| `ansichten.mjs` | which views and clips are shown. Adapt this file when the interface changes. |
| `daten.mjs` | the invented notes, cards and answers |
| `titel.html`, `vorschau.html` | layout of the title picture and the social preview |
| `erzeugen.mjs` | the script itself |
