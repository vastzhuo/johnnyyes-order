# Johnny Yes page stats

Cookieless page-view counts for https://shop.johnnyyes.com.au. The worker and the shop change in this repo are not live until you deploy the worker and replace `STATS_ENDPOINT_PLACEHOLDER`.

The shop sends `POST /hit`. The worker stores daily page views and a daily visitor hash. It does not store the IP address, the browser string, or the daily salt. A unique visitor is one IP address and browser for that Melbourne day. People who share both count once. The hash cannot be matched to another day.

## 1. Cloudflare account

Create a free Cloudflare account at https://dash.cloudflare.com/sign-up if you do not have one.

## 2. Install Wrangler and log in

From this `stats-worker/` directory:

```bash
npx wrangler login
```

## 3. Create the D1 database

```bash
npx wrangler d1 create johnnyyes-stats
```

Copy the printed `database_id` into `wrangler.toml`, replacing `D1_DATABASE_ID_PLACEHOLDER`.

## 4. Apply the schema

```bash
npx wrangler d1 execute johnnyyes-stats --remote --file=schema.sql
```

This creates `page_daily` and `visitor_daily`. Rows are kept. The schema has no delete step.

## 5. Set the secrets

Wrangler asks for each value. It does not store them in the repo.

```bash
npx wrangler secret put STATS_SALT
npx wrangler secret put HIT_TOKEN
npx wrangler secret put ADMIN_PASSWORD
```

`STATS_SALT` is a long random string. Generate one with:

```bash
openssl rand -base64 32
```

Paste that value when Wrangler prompts for `STATS_SALT`. Generate a second value the same way and paste it for `HIT_TOKEN`. Choose a different long password for `ADMIN_PASSWORD`.

`HIT_TOKEN` is also copied into the shop script. Anyone who can read the shop page can see it, so it stops blind posts rather than a person who copies the page. Each address is also limited to 30 stored hits a minute and 400 a day. The limit is kept as a salted hash in D1, not as an IP address, and rows older than one day are deleted.

Each Melbourne day the worker hashes `STATS_SALT` with that date and uses the result only in memory. The salt is not written to D1. A visitor hash from one day cannot be matched to the next day.

## 6. Deploy the worker

```bash
npx wrangler deploy
```

Note the `https://` origin Wrangler prints, without a trailing slash. That origin is the shop placeholder.

## 7. Point the shop at the worker

Search the shop repo for `STATS_ENDPOINT_PLACEHOLDER` and replace that whole token with the worker origin, with no trailing slash. Search for `HIT_TOKEN_PLACEHOLDER` and replace that whole token with the same value you stored as `HIT_TOKEN`.

Leave the checks in the script as they are. The script sends only when the endpoint starts with `https://` and the token no longer contains `PLACEHOLDER`. Replacing only those two tokens does that. Do not rewrite the checks.

The pages that contain it are `index.html`, `returns.html`, every `products/*.html` page, and `stats-worker/shop-snippet.html`. `scripts/build_static_catalogue.py` copies the snippet into product pages, so update the snippet before the next catalogue build.

`privacy.html` is unchanged and does not send counts.

This pull request does not deploy the shop. Merging it later, after the placeholder is set, is what publishes the script.

## Admin

Open `https://<worker-origin>/admin` and sign in. The username can be `admin`. The password is `ADMIN_PASSWORD`.

The page shows the last 30 Melbourne days for the whole shop, and a per-page table for the dates you choose. CSV links are on that page.

`GET /admin/api?from=YYYY-MM-DD&to=YYYY-MM-DD` returns the same figures as JSON. It uses the same login. Nothing on the shop links here.

## What a hit stores

`POST /hit` accepts JSON `{ "path": "/product/JY-M006", "token": "...", "ref": "https://..." }` as `text/plain`, which is what `navigator.sendBeacon` sends. `token` must match `HIT_TOKEN`. `ref` is accepted and not stored.

A hit is stored only when all of these are true:

- `Origin` is `https://shop.johnnyyes.com.au`
- `Content-Type` is `text/plain`
- the browser string is not empty and is not a known crawler or headless client
- Cloudflare provided the client IP
- `path` is `/`, `/returns.html`, `/privacy.html`, `/product/<sku>`, or `/category/<id>`

The shop script sends `/` for the catalogue, `/product/<sku>` for a product page, and `/category/<id>` when a category hash such as `#cat-wiper` is shown. Cart, checkout, and confirmation hashes are not sent.

For each stored hit the worker adds one page view and, if this visitor has not already been seen for that page today, one unique. It also records the visitor once for the whole shop that day. The hash is SHA-256 of the daily salt, the Melbourne date, the IP, and the browser string. The IP and browser string are not written.

## Free tier

Checked against Cloudflare's docs on 13 December 2026. A shop of this size stays inside these limits. History stays in D1 until the database reaches the free storage cap.

Workers Free, from [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/):

- 100,000 requests per day for the whole account, reset at midnight UTC. Past that, a `workers.dev` worker has nothing to fall back to, so hits and the admin page fail until the next UTC day.
- 10 milliseconds of CPU time per request. Waiting on D1 does not count as CPU time.

D1 on the Workers Free plan, from [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) and [D1 limits](https://developers.cloudflare.com/d1/platform/limits/):

- 5 million rows read per day
- 100,000 rows written per day
- 5 GB storage for the account, and 500 MB in one free database
- 10 databases

Daily read and write limits reset at 00:00 UTC. There is no charge for going past them on the free plan. Queries fail until the reset, or until you delete data after the storage cap.

## Local check

```bash
npx wrangler d1 execute johnnyyes-stats --local --file=schema.sql
npx wrangler dev
```

Put `STATS_SALT` and `ADMIN_PASSWORD` in a gitignored `.dev.vars` file while using `wrangler dev`. Do not commit that file.
