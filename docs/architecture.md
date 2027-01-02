# Architecture

```text
Browser ── site, API ──> Worker ──> D1  accounts, libraries, songs
   │                        └─────> R2  audio and covers
   └─ converts songs before upload
```

A free Worker is too small to convert audio, so the browser does it. The Worker checks access, stores files and streams them back.

## Code

| Folder | What it holds |
| --- | --- |
| `backend/src` | Hono API, one folder per domain |
| `backend/drizzle` | Database migrations |
| `frontend/src/features` | Screens |
| `frontend/src/ui` | Shared controls and design tokens |
| `frontend/src/stores/player` | Queue, audio engine, lock-screen details |
| `frontend/src/audio-conversion` | Song conversion, in a web worker |
| `e2e/src` | End-to-end tests |

In the code, a library is a `tenant`, a song is a `track`, and Can edit is the `member` role. Songs, Home, Search, artists, and the queue span all libraries a person can access; admins see every library.

The frontend's API client takes its types straight from the backend's routes, so a mismatch fails the type check.

## Playing a song

The app asks for a stream ticket: a signed link to one song that expires. The audio element uses that link and requests the file in pieces, which is how seeking works. The next song's link is fetched ahead, so playback can continue with the screen locked.

## Storing a song

1. The browser hashes the original file and asks if it is already stored in a library this person can edit.
2. If not, it converts the file and sends it with its checksum. The Worker streams it to R2, which refuses it if the checksum does not match.
3. The Worker reserves the space in D1 before writing to R2, so two uploads cannot both take the last of it.
4. The browser confirms the song, and it appears in the library.

## Checks

```sh
npm run check
npx playwright install chromium
npm run e2e
```

`check` covers types, lint, translations and source rules. `e2e` builds the app and runs it against a temporary local database; it also needs `ffmpeg`. To run one file, use `npm run e2e -- lyrics.e2e.ts`.

These pages are separate from the main install:

```sh
npm ci --prefix docs
npm run dev --prefix docs
```
