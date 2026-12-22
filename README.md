<div align="center">

<img src="public/icon-192.png" width="88" alt="">

# Studymanabu

**Notes, an infinite canvas and flashcards in one app that belongs to you.**

[![Tests](https://github.com/Sec0ndLine/Studymanabu/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Sec0ndLine/Studymanabu/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-842d41)](LICENSE)
![Runs on Linux](https://img.shields.io/badge/runs_on-Linux-55464b)
![No account needed](https://img.shields.io/badge/account-not_needed-55464b)

[Install](#install) · [Features](#features) · [Your data](#your-data) · [Guides](docs/README.md) · **English** · [Deutsch](README.de.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/hero-dark.webp">
  <img src="docs/bilder/hero-light.webp" width="900" alt="A canvas about photosynthesis with connected notes, and in front of it a flashcard with its answer">
</picture>

</div>

You write notes, arrange them on a canvas and turn the important parts into flashcards. Studymanabu then plans when you should see each card again. Everything is stored on your computer. *Manabu* (学ぶ) is Japanese for “to learn”.

## Is it for you?

**Yes, if you** study for exams, learn a language or teach yourself something, think better with arrows and space than in long lists, and want to keep your notes on your own computer.

**Not yet, if you** need sync between devices, a phone app or shared notebooks. Studymanabu cannot do that today.

## What makes it special

- **One note, many places.** A note on the canvas is a real note. It also appears in the outline, in the search and, if you want, as a flashcard.
- **You decide what becomes a card.** Nothing lands in your reviews by accident.
- **It works offline.** No account, no ads, no tracking.
- **It has company.** Minis are small pixel creatures that study with you and remind you to rest.

## Features

### Think on a canvas

Double-click and write. `Tab` adds a connected note to the right, and there `Enter` adds the next one below. There are also sticky notes, arrows, frames, pictures and a pen that feels the pressure.

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/bilder/clip-canvas-dark-still.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/bilder/clip-canvas-light-still.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/clip-canvas-dark.webp">
  <img src="docs/bilder/clip-canvas-light.webp" width="820" alt="Three connected notes are typed on the canvas while a small pixel cat walks along">
</picture>

### Remember with flashcards

Answer with `Space` and `1` to `4`. The FSRS-5 method picks the next day for every card. Set an exam date and the new cards are spread over the days before it.

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/bilder/clip-review-dark-still.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/bilder/clip-review-light-still.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/clip-review-dark.webp">
  <img src="docs/bilder/clip-review-light.webp" width="820" alt="Three Japanese cards are answered and the daily goal is reached">
</picture>

You can write cards right inside your notes and turn them into flashcards with a right-click:

```text
What does a stoma do? >> It lets CO₂ in      question and answer
ATP :: the energy currency of the cell       both directions
Water is split in the {{thylakoids}}         fill in the gap
```

### Take real breaks

If you like, your Mini asks for a break after some time. Keep going, and it simply lies down on the next card. During the break it rests in its room. The break helper is off until you turn it on.

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/bilder/clip-break-dark-still.webp">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/bilder/clip-break-light-still.webp">
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/clip-break-dark.webp">
  <img src="docs/bilder/clip-break-light.webp" width="820" alt="A pixel cat asks for a break, grows larger and lies down on the flashcard">
</picture>

### And more

<table>
<tr>
<td width="50%" valign="top">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/document-dark.webp">
  <img src="docs/bilder/document-light.webp" width="400" alt="A document about cell respiration with headings, indented points and a to-do list">
</picture>

**Documents** with an outline, `[[links]]`, backlinks, tables, formulas, folders and search.

</td>
<td width="50%" valign="top">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/statistics-dark.webp">
  <img src="docs/bilder/statistics-light.webp" width="400" alt="Statistics with study days, streak and answers">
</picture>

**Statistics** show your study days, your answers and what is coming in the next 30 days.

</td>
</tr>
<tr>
<td width="50%" valign="top">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/minis-dark.webp">
  <img src="docs/bilder/minis-light.webp" width="400" alt="Three Minis on collectible cards: a cat, a mushroom and a penguin">
</picture>

**Minis** hatch from eggs, grow with every card and live in your collection.

</td>
<td width="50%" valign="top">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/bilder/home-dark.webp">
  <img src="docs/bilder/home-light.webp" width="400" alt="The start page with due cards, decks and recent documents">
</picture>

**Today** shows what is due and where you stopped last time.

</td>
</tr>
</table>

**AI, only if you want it.** A tutor can explain, quiz you and suggest cards. Use your own key or a model on your own computer. You see every suggestion before it changes anything.

All details are in the [feature guide](docs/features.md).

## Install

Finished files appear under [Releases](https://github.com/Sec0ndLine/Studymanabu/releases). If there is none yet, you can [build the app yourself](#build-it-yourself).

| System | File | How |
|---|---|---|
| Debian, Ubuntu, Mint | `Studymanabu_…_amd64.deb` | `sudo apt install ./Studymanabu_…_amd64.deb` |
| Other Linux systems | `Studymanabu_…_amd64.AppImage` | make it executable and start it |
| Windows 10 and 11 | no finished file | [build it yourself](#build-it-yourself), for testing only |

> [!NOTE]
> The app starts in English and also speaks German. You can switch in the first window or later under **Settings › Appearance › Language**.

> [!WARNING]
> The Windows installer is not signed and has never been tested on a real Windows computer. Windows will warn you about it. Please do not use it for your only copy of important notes.

New here? [Getting started](docs/getting-started.md) takes you to your first card.

## Your data

- **Where:** `~/.local/share/studycraft` on Linux, `%APPDATA%\studycraft` on Windows (the app's former name). A database plus folders for pictures and backups. It stays when you remove the app.
- **Backups:** made automatically every day, pictures included. Backups you make yourself are never deleted by the app.
- **Network:** the app opens no port and goes online only for the AI, and only if you set one up.
- **Not encrypted:** notes and an AI key are stored as normal files. Encrypt your disk if others use your computer.

[Privacy and security](docs/privacy-and-security.md) explains exactly what an AI gets to see.

## Build it yourself

You need Linux with Docker. The first build downloads a lot and takes a while.

```sh
app/bau/bauen.sh linux      # .deb, AppImage and the plain program
app/bau/bauen.sh windows    # Windows installer (unsigned, untested)
```

The results are in `app/fertig/`.

## Contribute

The same interface runs in your browser with Node.js 22.13 or newer. There is nothing to install with npm.

```sh
node server.js --open --data ~/studymanabu-test   # always use a separate folder for testing
node --test test/*.test.js
```

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and the [architecture overview](docs/architecture.md). Bug reports and ideas are welcome in English or German. Please report security problems [privately](.github/SECURITY.md).

## Roadmap

These are plans without dates:

- [ ] Import from Anki and Markdown
- [ ] Reading PDFs with highlights
- [ ] Sync between devices
- [ ] A phone app
- [ ] A tested and signed Windows version

What has changed so far is in the [changelog](CHANGELOG.md) (German).

## License

[MIT](LICENSE). Parts by others are listed in [THIRD-PARTY.md](THIRD-PARTY.md) (German).
