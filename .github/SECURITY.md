# Security

## Report a problem

Please report security problems **privately**, not as a public issue:

1. Open [Security › Report a vulnerability](https://github.com/Sec0ndLine/Studymanabu/security/advisories/new).
2. Describe what is possible and how it can be repeated. English or German, both are fine.
3. Do not send real study data or API keys.

This is a small project without fixed response times. You will get an answer in that private report.

## Supported versions

Only the latest release receives fixes. The app does not look for updates, so please check the [releases](https://github.com/Sec0ndLine/Studymanabu/releases) from time to time.

## What counts

Especially interesting are ways to

- run scripts inside the app through notes, pictures or answers of an AI,
- read or change data from a website, or send notes marked as private to an AI,
- make the app send an API key to a different address,
- read or overwrite files outside the data folder.

Known limits: the data folder is **not encrypted**. Programs that run under your own user account can read it. [Privacy and security](../docs/privacy-and-security.md) explains this in detail.
