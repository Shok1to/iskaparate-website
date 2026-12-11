# Getting started

[← Wiki home](README.md)

## What you need

- Git
- Node.js, to run the site with its server code

There is no `package.json`, no dependencies and no build step.

## Get the code

```bash
git clone https://github.com/Shok1to/iskaparate-website.git
```

## Run it locally

From the project folder:

```bash
npx vercel dev
```

This behaves like the live site: short URLs (`/cart`, not `/cart.html`) and the functions in `api/`.
It may ask you to sign in to Vercel the first time.

A plain static server such as `python3 -m http.server` shows the home page, but internal links
break because they have no `.html` ending.

## Local development uses the live database

`assets/js/supabase-config.js` points at the real Supabase project, so **submitting a form locally
creates a real row**. To avoid that, temporarily set `url` and `anonKey` to empty strings. The forms
then save only in your browser. Don't commit that change.

## Deploy

Vercel watches the GitHub repository. Push to `main` and the site updates in about a minute.

```bash
git push origin main
```

To undo a bad release, revert the commit and push again:

```bash
git revert HEAD
```

`vercel.json` turns on short URLs:

```json
{ "cleanUrls": true, "trailingSlash": false }
```

## Environment variables

Set in Vercel → project → **Settings → Environment Variables**. Redeploy after changing them.

| Name | Needed for | Secret |
|---|---|---|
| `SUPABASE_SECRET_KEY` | SMS ordering | yes |
| `SMSGATE_USER` | SMS ordering | yes |
| `SMSGATE_PASSWORD` | SMS ordering | yes |
| `SMSGATE_SIGNING_KEY` | SMS ordering | yes |
| `SUPABASE_URL` | optional; defaults to the project URL in `api/_sms.mjs` | no |

SMS ordering stays off until all four secrets are set.
