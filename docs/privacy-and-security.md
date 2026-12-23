# Privacy and security

The short version: your notes stay on your computer. The only thing that can send them anywhere is an AI that **you** set up.

- [Where your data is](#where-your-data-is)
- [Backups](#backups)
- [What an AI gets to see](#what-an-ai-gets-to-see)
- [Private notes](#private-notes)
- [Network](#network)
- [What the app does not protect you from](#what-the-app-does-not-protect-you-from)

## Where your data is

| System | Folder |
|---|---|
| Linux | `~/.local/share/studycraft` |
| Windows | `%APPDATA%\studycraft` |

If `XDG_DATA_HOME` is set on Linux, the folder is there instead. The name comes from the app's former name, StudyCraft.

| Inside | What it is |
|---|---|
| `studycraft.db` | your notes, cards, answers and settings (an SQLite database) |
| `files/` | your pictures |
| `backups/` | the backups |
| `ai.json` | the AI you chose and its key, only if you set one up |
| `sicherung.json` | the second place for backups, only if you chose one |
| `server.token` | an access key, only if you also use the app in the browser |

The folder stays when you remove the app. To delete everything, remove the app and then this folder.

You can take your texts with you: **Settings › Data › Export everything as Markdown**.

## Backups

The app makes one by itself about once a day, pictures included. It keeps the 14 newest, one for each of the last 12 months, and the 10 newest that were made before a restore. It never deletes backups you made yourself.

They are in the same folder as your notes, so they do not help if the disk breaks. Choose a **second backup location** under **Settings › Data**, for example a USB stick.

## What an AI gets to see

Without an AI, nothing is sent. If you set one up, this goes to the provider you chose:

| You do this | This is sent |
|---|---|
| Ask the tutor | your messages, the conversation so far and the title of what is open. If it needs more, the tutor can read your open page and search your other notes. |
| Create cards with AI | the text of that note, document or canvas |
| Click **Explain** or **Rewrite** | the text of that card, note or selected passage |
| Ask for a memory aid | the question and the answer of that card |

Pictures and drawings are not sent. What the provider does with the text is up to its own rules.

**The small things a Mini says on its own**, without a click, only ever go to an AI on your own computer, never to an online service.

**Your API key** is stored in `ai.json` as normal text. On Linux only your user account can read that file. The interface never gets to see the key again, and it is only sent to the address you entered it for.

If nothing should leave your computer, use a local model with [Ollama](https://ollama.com). Its cloud models (names ending in `cloud`) run on the internet, so the app treats them as an online service.

## Private notes

You can mark a note, document, folder, deck or canvas as private. Everything inside it is private too.

- No AI gets private text, not even one on your own computer and not even if you click **Explain** yourself. The app then tells you why nothing happens.
- The AI does not see the titles of private notes either, also not in links from other notes.
- If you mark something as private after the tutor has read it, the tutor forgets the conversation. What was sent before cannot be taken back.
- A copy of a private note stays private. If you move a note out of a private document yourself, it is no longer private.

This covers what the app sends by itself. What you type or paste into the chat is sent.

“Private” only concerns the AI. The note is not encrypted, and everyone who uses your account can read it.

## Network

- The installed app opens no port, so other computers and websites cannot reach it.
- It does not load fonts, pictures or scripts from the internet, and it does not send statistics.
- It does not look for updates. Please check the releases yourself from time to time.
- Links open in your normal browser.
- When it starts, it checks on your own computer (port 4319) whether an old version is still open. Both at once could damage your data.

The browser version for developers (`node server.js`) does open a port, but only for your own computer and only with an access key.

## What the app does not protect you from

- **The data is not encrypted.** If somebody else can use your account or take your disk, they can read your notes. Encrypting the whole disk helps.
- **Other programs** that run under your account can read the data folder.
- **The Windows installer is not signed.** Windows cannot tell you who made it and shows a warning.
- Nobody outside the project has checked the code. You can: it is all here.

Found a problem? Please [report it privately](../.github/SECURITY.md). The rules for the code are in [SICHERHEIT.md](SICHERHEIT.md) (German).
