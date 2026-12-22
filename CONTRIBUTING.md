# Contributing

Thank you for helping! Bug reports, ideas and code are welcome, in English or German. Please open an issue before larger changes, so nobody works for nothing.

## Ways to help

- **Found a bug?** [Open an issue](https://github.com/Sec0ndLine/Studymanabu/issues/new/choose) and say what you did and what happened.
- **Found a German text in the English version?** Add it to `public/js/i18n.js`, or tell us.
- **You have Windows?** Build the installer and tell us how it went. Nobody has tested it on a real Windows computer yet.
- **Found a security problem?** Please [report it privately](.github/SECURITY.md).

## Set up

You need Node.js 22.13 or newer and nothing from npm.

```sh
git clone https://github.com/Sec0ndLine/Studymanabu.git
cd Studymanabu
node server.js --open --data ~/studymanabu-test   # never test with your own study data
```

Change a file in `public/`, reload the browser, done.

| Folder | Contents |
|---|---|
| `public/` | the interface, plain JavaScript without a build step |
| `public/werkstatt/` | the Minis and their drawings |
| `app/kern/` | database, backups and AI connection in Rust |
| `app/fenster/` | the app window (Tauri 2) |
| `server.js` | development server for the browser |
| `test/` | all tests |

[Architecture](docs/architecture.md) explains how the parts work together.

## Test

```sh
node --test test/*.test.js                       # everything except the Rust core
(cd app && cargo build -p kern --example pruefserver) && node --test test/kern.test.js   # needs Rust
node werkzeuge/privat-pruefen.mjs --dateien      # no private data in your files?
```

GitHub runs the same checks for every pull request.

## Rules

- `server.js` and `app/kern/` must give the same answers. `test/kern.test.js` checks this. It is skipped if the Rust program is not built.
- The [security rules](docs/SICHERHEIT.md) (German) apply to every change.
- The source texts are German. Every new text also needs an English version in `public/js/i18n.js`, and a test tells you if one is missing. The [list of terms](docs/english-terms.md) keeps the wording the same. If you do not speak German, write English and say so in the pull request.
- No new dependencies without asking first.
- Nothing private: no real study data, names, addresses, keys or folders of your computer, in text or pictures.
- Your commits show the name and email address from your Git settings to everyone. GitHub can [hide your address](https://docs.github.com/en/account-and-profile/setting-up-and-managing-your-personal-account-on-github/managing-email-preferences/setting-your-commit-email-address).

## Pictures

The pictures of the project page are made by a script with invented data. [How it works](werkzeuge/bilder/README.md).

Please be kind to each other. The [code of conduct](.github/CODE_OF_CONDUCT.md) is short.
