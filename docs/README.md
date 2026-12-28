# Iskaparate.ph developer wiki

Iskaparate.ph is a marketplace for Filipino micro-sellers. A buyer sends a request, the vendor
confirms it (by text message), and only then does the buyer pay.

- Live site: https://iskaparate-website.vercel.app
- Repository: https://github.com/Shok1to/iskaparate-website

New to the project? Start with the [plain-language overview](overview.md).

## Pages in this wiki

| Page | Read it when you want to… |
|---|---|
| [Getting started](getting-started.md) | run the site locally and deploy it |
| [Architecture](architecture.md) | understand how the pieces fit together |
| [Website pages](pages.md) | find the file behind a screen |
| [Front-end code](front-end.md) | work with the catalogue, cart, browser storage or styles |
| [Translations](translations.md) | add or fix English and Filipino text |
| [Database](database.md) | change tables, functions or security rules |
| [Ordering by text message](sms-ordering.md) | work on the SMS flow and its API |
| [Automatic search](find-search.md) | set up the search behind "Can't find it?" |
| [Website chat](chat.md) | set up the chat box answered from Messenger |
| [Admin page](admin.md) | set up staff sign-in and use `/admin` |
| [Customer demo](demo.md) | show the ordering process without sending texts |
| [Status and known gaps](status.md) | see what is real, simulated or unfinished |

## Rules for this project

1. **No secrets in the repository.** The Supabase secret key and the SMS gateway passwords live
   only in Vercel environment variables. The publishable key in `assets/js/supabase-config.js` is
   safe to publish.
2. **Every new piece of English text needs a Filipino entry.** See [Translations](translations.md).
3. **Don't reword existing headlines** unless the owner asks. Some are deliberately Taglish.
4. **Pushing to `main` publishes the site.** There is no staging environment.
5. **Prices come from the database** for real orders, never from the browser.
