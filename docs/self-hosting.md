# Self-hosting on Cloudflare

One Worker serves both the site and the API. D1 holds the data and R2 holds the songs and covers. It is designed for Cloudflare's free plan, but check the current [Workers](https://developers.cloudflare.com/workers/platform/limits/), [D1](https://developers.cloudflare.com/d1/platform/pricing/) and [R2](https://developers.cloudflare.com/r2/pricing/) limits for your use.

You need a Cloudflare account with R2 turned on, and a [local copy](./getting-started#install) of the project.

## Create the database and bucket

```sh
npx -w backend wrangler login
npm run setup:d1 -w backend
npm run setup:r2 -w backend
```

The second command prints a `database_id`. Put it in `backend/wrangler.toml` in place of the one there. If Wrangler offers to edit the file for you, decline, because the entries already exist.

## Deploy

```sh
npm run db:migrate -w backend
npm run build
npm run deploy -w backend
openssl rand -hex 32 | npx -w backend wrangler secret put SESSION_SECRET
```

The secret signs links to audio. Set it before anyone signs in.

## Create your account

```sh
node docs/first-admin.mjs yourname > first-admin.sql
npx -w backend wrangler d1 execute r-listener --remote --file ../first-admin.sql
rm first-admin.sql
```

Sign in at the address printed by the deploy, using the password from the first command. Then [create a library and add people](./sharing).

To use your own domain, add it to the Worker in the Cloudflare dashboard. The site must use HTTPS.

## Settings

Optional values under `[vars]` in `backend/wrangler.toml`:

| Name | Default | Meaning |
| --- | --- | --- |
| `STORAGE_LIMIT_BYTES` | `9000000000` | Space for all songs and covers |
| `API_RATE_LIMIT_MAX` | `60` | Requests per minute for each person, except admins. Adding songs and loading covers each have their own allowance, ten times this |
| `AUTH_RATE_LIMIT_MAX` | `10` | Sign-in and account requests per minute from one address |

An account named `demo` lets anyone in through **Try Demo**, without a password. Create it only if you want that, and give it nothing above Can listen.

## Update

Note the current state first, so you can go back:

```sh
npx -w backend wrangler d1 time-travel info r-listener
npx -w backend wrangler deployments list
```

Then:

```sh
git pull
npm ci
npm run build
npm run db:migrate -w backend
npm run deploy -w backend
```

If something breaks, `npx -w backend wrangler rollback` returns to the previous Worker. It does not undo database changes.
