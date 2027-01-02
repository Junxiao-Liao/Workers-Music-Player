# Workers Music Player

A private music library for you and the people you choose. Upload songs once, then play them from any browser, on your own Cloudflare account.

![The Home screen: a half-finished song, recently added songs and libraries, with the player bar along the bottom](docs/public/home.webp)

- **Libraries act as your playlists.** See every song you can access together, open any library to play it like a playlist, and decide who can listen or edit.
- **Follow the lyrics.** Large lines move with the song; choose one to jump there.
- **Fit more music.** Your browser shrinks songs before upload: about 2,300 fit in 9 GB.
- **Light or dark, English or 中文.**

## Quick start

With [Node.js](https://nodejs.org) 22.18 or later:

```sh
git clone https://github.com/Junxiao-Liao/Workers-Music-Player.git
cd Workers-Music-Player
npm ci
cp backend/.dev.vars.example backend/.dev.vars
npx -w backend wrangler d1 migrations apply r-listener --local
node docs/first-admin.mjs yourname > first-admin.sql
npx -w backend wrangler d1 execute r-listener --local --file ../first-admin.sql
rm first-admin.sql
npm run dev
```

Open <http://localhost:5173> and sign in with the password it printed.

## Guides

[Getting started](docs/getting-started.md) · [Sharing](docs/sharing.md) · [Adding music](docs/adding-music.md) · [Storage](docs/storage.md) · [Self-hosting](docs/self-hosting.md) · [Architecture](docs/architecture.md)
