<!-- English or German, both are fine. For larger changes, please open an issue first. -->

## What changes, and why?


## How did you test it?


## Checklist

- [ ] `node --test test/*.test.js` passes
- [ ] New texts are in German **and** in English (`public/js/i18n.js`)
- [ ] `server.js` and `app/kern/` still give the same answers (only if you changed one of them)
- [ ] The [security rules](https://github.com/Sec0ndLine/Studymanabu/blob/main/docs/SICHERHEIT.md) are respected and there are no new dependencies
- [ ] Nothing private is included, neither in text nor in pictures (`node werkzeuge/privat-pruefen.mjs --dateien`)
