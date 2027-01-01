# Getting started

You need [Node.js](https://nodejs.org) 22.18 or later. Nothing here touches Cloudflare: the database and files stay in `backend/.wrangler` on your computer.

## Install

```sh
git clone https://github.com/Junxiao-Liao/Workers-Music-Player.git
cd Workers-Music-Player
npm ci
cp backend/.dev.vars.example backend/.dev.vars
npx -w backend wrangler d1 migrations apply r-listener --local
```

## Create your account

```sh
node docs/first-admin.mjs yourname > first-admin.sql
npx -w backend wrangler d1 execute r-listener --local --file ../first-admin.sql
rm first-admin.sql
```

The first command prints a password. Keep it: only its hash goes into the database.

## Start

```sh
npm run dev
```

Open <http://localhost:5173> in Chrome or Firefox and sign in. Safari refuses the sign-in cookie on plain `http`, so use it only with a deployed copy.

## First songs

1. Choose **Admin**, then **Libraries**, then **Create library**. You are the owner unless you pick someone else.
2. Go to **Songs** and choose **Add music**.
3. Drop in some files, check the names, and add them.

Next: [share the library](./sharing) or [put it online](./self-hosting).
