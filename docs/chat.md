# Website chat, answered from Messenger

[← Wiki home](README.md)

A chat box in the corner of every page. Customers type there. Each team member gets the message in
**their own Messenger app**, as a message from the Iskaparate Facebook Page, and answers by replying to
it. The answer appears in the customer's chat box. Customers never see Messenger.

The chat box stays hidden until everything below is set up, so it is safe to deploy first.

## How it works

1. `assets/js/chat.js` shows the box and calls `/api/chat` (loaded by `site.js` only when `GET /api/chat` says `enabled`).
2. `api/chat.mjs` saves the message in Supabase and sends a Messenger alert to each person in `chat_staff`:
   `Customer #12: …`. It remembers which alert belongs to which chat (`chat_relays`).
3. The team member replies to the alert in Messenger. Meta calls `api/messenger.mjs`, which saves the
   answer. The customer's box checks for answers every 6 seconds.

If a reply isn't to an alert, the team member can start it with the number: `#12 Yes, we have it.`

## Setting it up

These steps follow Meta's developer site from memory. Its screens change, so check them against
https://developers.facebook.com/docs/messenger-platform/ as you go.

1. **Database.** In Supabase's SQL Editor, run `supabase/migrations/20261216000000_site_chat.sql`.
2. **Meta app.** At https://developers.facebook.com create an app (type *Business*), add the
   *Messenger* product and connect the Iskaparate Page. Generate the Page access token. Copy the App secret
   from *App settings → Basic*.
3. **Vercel settings** (Settings → Environment Variables, type *Secret*), then redeploy:

   | Name | Value |
   |---|---|
   | `META_PAGE_TOKEN` | the Page access token |
   | `META_APP_SECRET` | the App secret |
   | `MESSENGER_VERIFY_TOKEN` | any long random text you make up |
   | `STAFF_JOIN_CODE` | any secret word you make up |
   | `SUPABASE_SECRET_KEY` | already set for the other features |

4. **Webhook.** In the app's Messenger settings, set the callback URL to
   `https://iskaparate-website.vercel.app/api/messenger`, the verify token to your `MESSENGER_VERIFY_TOKEN`,
   and subscribe to **messages**. Subscribe the Page to the app.
5. **Add a team member.** Add them to the Meta app (*App roles*: tester or admin) and have them accept. Then
   they send the Page this message in Messenger: `join <STAFF_JOIN_CODE>`. The Page confirms they're added.
   Repeat for each person. To remove someone, delete their row from `chat_staff`.

## Limits to know

- While the Meta app is in development mode, only people with a role on the app can message it. That is
  why every team member is added in step 5.
- Meta only lets the Page message someone within 24 hours of that person's last message to it. If nobody on
  the team has messaged the Page for a day, new alerts can fail. Everything is still saved in
  `chat_messages`, and the failure is written to Vercel's logs. A team member can wake it up by sending the Page any message.
- A visitor can send 8 messages a minute, and 60 new chats start per hour in total.
- Never put the tokens in the repository.

## Reading the chats directly

```sql
select s.number, m.sender, m.body, m.created_at
  from public.chat_messages m join public.chat_sessions s on s.id = m.session_id
 order by m.created_at desc limit 50;
```
