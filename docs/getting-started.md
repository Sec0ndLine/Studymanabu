# Getting started

About ten minutes, from installing the app to your first review.

## 1. Install

Look under [Releases](https://github.com/Sec0ndLine/Studymanabu/releases) for the newest version.

**Windows 10 and 11:** download `Studymanabu-…-Windows-Installer.exe`, double-click it and follow the steps. If Windows shows a blue warning, choose **More info**, then **Run anyway**. It appears because the installer is not signed.

**Debian, Ubuntu, Mint:** download the `.deb` file and run this in the download folder:

```sh
sudo apt install ./Studymanabu_*_amd64.deb
```

**Other Linux systems:** download the `.AppImage`, make it executable and start it:

```sh
chmod +x Studymanabu_*_amd64.AppImage
./Studymanabu_*_amd64.AppImage
```

**Check the download (optional):** put `SHA256SUMS` into the same folder and run `sha256sum -c --ignore-missing SHA256SUMS`. It should say `OK`.

**No finished file?** You can [build the app yourself](../README.md#build-it-yourself).

## 2. Hatch your first Minis

Three eggs wait for you at the first start. (Prefer German? Choose **Deutsch** at the top of the same window.) Click them, and a small pixel creature hatches from each one. Luck alone decides which ones you get. Then choose who comes with you first.

After that, a short introduction helps you set up your start page, colours and canvas, and a tour shows you the most important moves. You can start it again under **Settings › About Studymanabu**.

## 3. Write a note

1. Click **+** in the sidebar and create a note.
2. Write a line and press `Enter` for the next one.
3. `Tab` moves a line to the right, below the one above it. `Shift` + `Tab` moves it back.
4. Type `/` at the start of a line for headings, tables, pictures and more.
5. Type `[[` to link to another note.

You never have to save. A small tick at the bottom of the sidebar shows that everything is stored.

## 4. Make a flashcard

The simple way: open **Flashcards › Decks**, create a deck and add a card with a front and a back.

From a note: write the question and the answer in one line, with `>>` between them.

```text
What does a stoma do? >> It lets CO₂ in
```

Then right-click the line, choose **Create flashcard…** and pick a deck. Typing `>>` alone does not create a card. You always decide.

## 5. Review

Click **Study now** on the start page. Think of the answer first, then press `Space`. Now be honest:

| Key | Meaning |
|---|---|
| `1` Again | I did not know it |
| `2` Hard | I knew it, but it was difficult |
| `3` Good | I knew it |
| `4` Easy | I knew it at once |

Below each button you see when the card comes back. Ten cards a day are better than a hundred once a week.

## 6. Try the canvas

Click **+** and create a canvas. Double-click an empty spot and write. `Tab` adds a connected note to the right, and there `Enter` adds the next one below. Turn the mouse wheel to zoom, and hold `Space` to move around.

## What next?

- [Features](features.md): everything the app can do
- [Privacy and security](privacy-and-security.md): read this before you set up an AI
- [Questions and answers](faq.md)
