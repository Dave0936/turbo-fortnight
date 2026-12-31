# Doggywood Pet Grooming

The booking app, staff run-sheet and owner admin for **Doggywood Pet Grooming Limited** (SC494226), Unit 4a, Craigshill Mall, Livingston EH54 5ED · 01506 238370.

It is one Cloudflare Worker. A React single-page app is served as static assets, and a Hono API runs at `/api`. All styling comes from the Doggywood design system (`src/web/styles/components.css` is the design system's `bundle.css`; the tokens are in `tokens.css`).

It runs **without any accounts or keys**. In mock mode it uses seeded demo data in memory, with demo sign-in personas, practice-mode Facebook and logged SMS/email. Every external service switches on when its environment variables are set.

```bash
npm install
npm run dev          # http://localhost:5173 (Vite + the Worker in workerd)
npm test             # domain + API tests
npm run typecheck
npm run lint         # typecheck with unused-code checks
npm run build        # dist/ for Cloudflare
npm run deploy       # build + wrangler deploy
```

Demo sign-in: on **Account**, choose *Sarah (client)*, who owns Biscuit, *Kerry (staff)* or *Debbie (owner)*. The owner pages are at `/admin`, and the staff run-sheet is at `/staff`.

## Screens

| Area | Route | What it does |
|---|---|---|
| Welcome / Home | `/`, `/home` | Brand welcome; services; next free weekday slot; "Closed weekends" card with Facebook fallback |
| Book | `/book` → `/book/dog` → `/confirmed/:id` | Package, extras, week picker (weekdays only), time slots, groomer or "Any". Then intake: owner, dog, weight → size tier, coat (matting → surcharge + consultation), temperament, vaccination/vet notes, photo consent, policy. Confirmation with ICS, drop-off card and Facebook links |
| Status | `/status/:id` | Live groom progress (Checked in → Bathing → Drying & styling → Ready for collection), collection time, "I'm on my way" |
| My dogs / Profile | `/dogs`, `/dogs/:id`, `/dogs/new` | Past grooms, standing visits, coat notes, rebooking reminder, photo-consent switch, "Book again". Signed-in clients can add another dog |
| My bookings | `/bookings` | Coming up and past visits. Change time or cancel up to 48 hours before (late cancellations explain the deposit). Yearly-plan visits show the next one only |
| Account | `/account` | Sign in, edit name/mobile/email, links to My bookings and My dogs |
| Staff run-sheet | `/staff` | Day list sorted by drop-off, opens on the signed-in groomer's dogs, temperament and matting badges, salon notes. A button for the next step (texts the owner), **Undo** (steps back without texting) and **No-show** |
| Owner: Calendar | `/admin/calendar` | Week of bookings with Today tag, go-to-date and groomer filter. **+ New booking** for phone bookings (existing or new client and dog, live free times, optional confirmation text). Per booking: Complete (final price and how they paid), Move, record deposit, notes, reassign, no-show, cancel. Cancel offers **Draft Facebook post** for the freed slot |
| Owner: Clients | `/admin/clients`, `/admin/clients/:id` | Search clients by name, mobile or dog. Record: call/text/email, salon-only notes, dogs (add/edit/book), coming up and history. **Remove this client** erases them for good, with a few seconds to undo |
| Owner: Groomers | `/admin/groomers` | Add/edit/deactivate, Mon–Fri hours, holiday/sick leave, lanes view. **Skills**: add, rename or remove them, and see who has each one and what needs it. Reassignment banner: "One by one" or "Reassign N now" |
| Owner: Yearly series | `/admin/series` | Reserve a year at 4/6/8/12 weeks. Live preview skips weekends and flags bank holidays, closures, leave and clashes, with auto-shift and manual **Shift**. Detail view: bulk-edit future visits, move/cancel one, cancel the rest, resend the schedule |
| Owner: Services & prices | `/admin/prices` | Packages, extras, dog sizes and matted coats (price, time, on/off, and the skill a groomer needs), the "prices are a guide" switch, deposit and cancellation wording, opening hours. Visits already booked keep the price, time and terms they were booked on |
| Owner: Analytics | `/admin/analytics` | Week/Month/Quarter/Year. Capacity (series vs one-off), revenue and the 12-month series projection, average ticket by package/size, matting/add-ons, rebooking 4–8 weeks, no-shows, peak heatmap, groomer and coat/temperament mix. CSV export for six tables |
| Owner: Facebook | `/admin/facebook` | Subjects the owner can add, reword and remove, one photo, consent check, preview, Post now / Schedule / Save draft, queue with Draft/Scheduled/Published/Failed and Retry |
| Owner: Settings | `/admin/settings` | Extra closures and bank-holiday open overrides. **Texts and emails**: reword each one, choose when reminders go out, stop the ones that aren't essential, and see how many texts each costs. **Booking rules**, **contact details** and **drop-off notes**. Callback requests, message log, **Download backup** (all data as one JSON file), demo reset |

## How it's put together

```
src/shared/      pure TypeScript used by both the Worker and the browser
  tenant.ts        the brand, and the few rules that don't change
  settings.ts      what the owner edits: starting values, checks and wording
  messages.ts      the texts and emails clients get: standard words, what each can mention, what a text costs
  posts.ts         Facebook subjects: their starting words
  fill.ts          filling in [dog name] and the like, for both
  contact.ts       the address and phone number, each way they're shown
  bank-holidays.ts Scottish bank holidays, worked out for any year
  calendar.ts      Europe/London dates, closures
  scheduling.ts    durations + buffers, prices, slots, capacity, first-available groomer
  series.ts        yearly series preview, clash detection, nearest free weekday, reassignment
  analytics.ts     every dashboard number + CSV
  status.ts        groom status flow
  seo.ts           LocalBusiness/PetStore JSON-LD
src/worker/      Hono API (edge-safe: fetch only, no Node runtime APIs)
  repo/            Repository interface + memory (mock), Cloudflare D1 and Supabase adapters
  routes/          public.ts (/api), staff.ts (/api/staff), admin.ts (/api/admin, owner only)
  services/        bookings, series, notify (Twilio/Resend or mocked), facebook (Graph API), reminders
  auth.ts          role guard: Supabase JWT → profiles.role (or demo persona in mock mode)
  index.ts         app, JSON-LD injection with HTMLRewriter, cron (reminders + scheduled posts)
src/web/         React app (pages/client, pages/staff, pages/admin)
d1/              Cloudflare D1 migrations (SQLite)
supabase/        migrations (schema, RLS, analytics views) + seed.sql
scripts/         generate-seed-sql.ts
tests/           vitest: domain rules + API role gating/flows (run on the mock and on D1)
```

Rules are enforced on the server, not just in the UI:
- **Weekdays only, within the opening hours.** Slots must end by closing time. Bank holidays and closures are blocked, and an "open override" re-opens a day.
- **No double-booking.** Slots are checked against each groomer's bookings, hours and leave. Postgres also has an exclusion constraint.
- **Yearly series are owner/admin only.** This applies in the API and in RLS. Clients book one visit at a time, as far ahead, and with as many upcoming per dog, as the owner's booking rules allow (8 weeks and one to start with).
- **Messages only say what's true.** The owner words them, but the app adds "the full list is in your email" and "we'll remind you" itself, only when there's an email or a reminder. A reminder has to say the day and time, never goes twice for the same one, and isn't sent to somebody who booked after it was due.
- **Photo consent gate.** The API returns 403, and a Postgres trigger refuses, any post with photos of a dog whose owner hasn't opted in.

## Install on a phone

The app installs from the website, so no App Store or Google Play listing is needed. `public/manifest.webmanifest` and the icons in `public/icons/` give it a Doggywood icon and a full-screen window:
- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open the site in Chrome and tap **Install app** (or menu → Add to Home screen).

Clients see an "Add Doggywood to your phone" card on Home and on the booking confirmation (`src/web/components/InstallPrompt.tsx`). On Android it opens the browser's install sheet; on iPhone it shows the Share → Add to Home Screen steps. It stays hidden on desktop, once installed, in admin-only mode, and for 30 days after "Not now". The Welcome page has a small "Add Doggywood to your phone" button too. To link from another website, point a "Get the app" button at `/?install=1`: on a phone it opens the install steps straight away.

## Takings for the accounts

Admin → Analytics → **Takings for your accounts** downloads the money taken in any period (last month, last 3 months, the UK tax year, or any dates):

- **Xero**: a bank statement file (`*Date, *Amount, Payee, Description, Reference`). In Xero, open the bank account and choose Import a statement.
- **QuickBooks**: a 3-column bank upload (`Date, Description, Amount`). In QuickBooks, Banking → Upload transactions.
- **Full sheet**: every line with client, dog, service and reference, plus totals by how it was paid, for an accountant.

Each line is dated the day the money moved: a deposit on the day it was marked paid, the final payment (less the deposit) on the day it was taken, and a deposit refund (negative) on the day a booking was cancelled in time. Card, cash and bank transfers normally sit in separate accounts, so **Paid by** filters the file to one. The card warns about finished grooms with no payment recorded, as their money isn't in the file. Amounts are gross; there's no VAT split, as Doggywood's VAT status isn't confirmed.

## Environment variables

Set plain values in `wrangler.toml` `[vars]` and secrets with `wrangler secret put NAME`. For local dev, copy `.dev.vars.example` to `.dev.vars`.

| Variable | Kind | Purpose |
|---|---|---|
| `DATA_MODE` | var | `mock` (default), `d1` or `supabase` |
| `DEMO_AUTH` | var | `true` shows demo personas. Always off in supabase mode; in d1 mode only when exactly `true` |
| `CLIENT_PORTAL` | var | `on` (default) or `off`. `off` is admin-only mode: client pages show "Book by phone for now" with a staff sign-in, and online booking is refused. The owner and groomers keep everything |
| `PUBLIC_BASE_URL` | var | Canonical site URL for links, SEO and Facebook captions |
| `FB_PAGE_URL` | var | Doggywood's Facebook page URL. Drives "Follow us" / "Message us" and JSON-LD `sameAs` |
| `SUPABASE_URL` | var | `https://<project>.supabase.co` |
| `SUPABASE_ANON_KEY` | var | Public anon key (sent to the browser for sign-in) |
| `SUPABASE_SERVICE_ROLE_KEY` | **secret** | Server-side database access. Never exposed to the browser |
| `FB_PAGE_ID` | var/secret | Facebook Page ID |
| `FB_PAGE_ACCESS_TOKEN` | **secret** | Long-lived Page access token |
| `FB_GRAPH_VERSION` | var | Optional, default `v21.0` |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` | **secret** | Real SMS (status updates, reminders, schedules). Without them, SMS is logged only |
| `RESEND_API_KEY`, `EMAIL_FROM` | **secret** | Real email (year schedule, confirmations) |
| `ACCESS_TEAM_DOMAIN` | var | Cloudflare Access team domain, e.g. `doggywood.cloudflareaccess.com`. With `ACCESS_AUD`, switches staff sign-in to Access and the demo personas off |
| `ACCESS_AUD` | var | The Access application's AUD tag |
| `OWNER_EMAILS` | var | Owner sign-in emails, comma-separated. The first is Debbie |
| `DB` | binding | Cloudflare D1 database for `DATA_MODE = "d1"` |
| `DOGGYWOOD_KV` | binding | Optional KV, so mock data survives Worker restarts |
| `MEDIA` | binding | Optional R2 bucket for Facebook photos (otherwise photos up to 1.5MB are kept inline). Photos are made smaller in the browser first |

## Use Cloudflare D1 (database on the same account as the app)

D1 is included in the Workers Free plan. Each record is stored as JSON with readable, indexed columns generated from it (see `d1/migrations/0001_init.sql`), so the app behaves identically on D1, Supabase and the mock. `npm run test:d1` runs the whole API suite against the D1 schema and checks every request stays under the free plan's 50 queries per request.

1. Create the database (Western Europe) and put its id in `wrangler.toml` under `[[d1_databases]]`:
   ```bash
   npx wrangler d1 create doggywood --location weur
   ```
2. Create the tables:
   ```bash
   npx wrangler d1 migrations apply doggywood --remote
   ```
3. In `[vars]` set `DATA_MODE = "d1"`.
   - **Demo:** also `DEMO_AUTH = "true"`. The empty database fills itself with the sample salon on first use, and **Settings → Reset demo data** starts it again.
   - **Real salon:** leave `DEMO_AUTH` unset and set up staff sign-in (below). Nothing is seeded and reset is refused.
4. Deploy, then open `/api/health` and check it reports `"mode":"d1"`.

**Updating a database that's already in use:** run step 2 again before each deploy. It only applies what's new, and the version already running carries on working meanwhile. (`0002_settings.sql` adds the owner's settings, one photo per Facebook post and the guard against double-booking.)

The live demo runs this way: `DATA_MODE = "d1"` with `DEMO_AUTH = "true"`, so changes made while testing are kept. The sample bookings are dated from the day the database was filled; use **Reset demo data** to bring them back around today.

Backups: D1 Time Travel can restore the database to any minute in the last 7 days (30 on the paid plan) from the dashboard or `npx wrangler d1 time-travel restore doggywood --timestamp=<ISO time>`. The Settings backup download still works too.

When the owner removes a client, their details, dogs, notes, messages and photos are erased, and their past visits stay as "Removed client" so the takings still add up (`src/worker/services/clients.ts`). They can still be got back with Time Travel until those days have passed, and they stay in any backup already downloaded.

## Demo and live

`wrangler.toml` holds two setups for the same code:

| | Demo (default) | Live (`[env.live]`) |
|---|---|---|
| Cloudflare account | the developer's | Debbie's |
| Worker | `doggywood-pet-grooming` | `doggywood` |
| Address | `…workers.dev` | Debbie's domain |
| Data | D1 `doggywood`, sample salon, **Reset demo data** | D1 `doggywood` in her account, real clients |
| Sign-in | demo personas | Cloudflare Access email code |
| Client pages | on | off to start (`CLIENT_PORTAL = "off"`) |
| Build and deploy | `npm run deploy` | `npm run deploy:live` (`CLOUDFLARE_ENV=live`) |

Settings are not shared between the two: anything live needs is written under `[env.live]`. Until its sign-in values are filled in, live lets nobody in (there's a test for that).

### Move to Debbie's account

Debbie: create a free Cloudflare account, register the domain under **Domain Registration** (it's then set up in her account automatically), and invite the developer under **Manage Account → Members** as Administrator.

Then, in her account:

1. Create the database and its tables:
   ```bash
   npx wrangler d1 create doggywood --location weur
   ```
   ```bash
   npx wrangler d1 migrations apply doggywood --remote --env live
   ```
2. In `[env.live]`, fill in `account_id`, `routes` (her domain, as a custom domain), `PUBLIC_BASE_URL`, `OWNER_EMAILS` (Debbie first) and the new `database_id`.
3. Turn on Cloudflare Access for her domain, covering `/admin*`, `/staff*`, `/api/admin*`, `/api/staff*` (or the whole site while client pages are off), with one-time PIN login. Put its team domain and AUD tag in `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`.
4. Set any secrets again for live (they don't copy across), e.g. `npx wrangler secret put TWILIO_AUTH_TOKEN --env live`.
5. Deploy: connect her account's **Workers Builds** to this repo with build command `npm run build:live` and deploy command `npx wrangler deploy`, or run `npm run deploy:live` once.
6. Debbie signs in at her domain (her groomer record is created on first sign-in), then adds her groomers and their sign-in emails.

The demo keeps running on the developer's account, unchanged.

## Staff sign-in with Cloudflare Access (D1 or mock)

Cloudflare Access (free for up to 50 people) puts an emailed one-time code in front of the app. The Worker verifies the token Access adds to every request (`Cf-Access-Jwt-Assertion`, checked against the team's public keys, audience and expiry) and maps the email to a role:

- An email in `OWNER_EMAILS` is the owner. The first is Debbie: on a brand-new database her first sign-in creates her groomer record.
- A groomer's **Sign-in email** (Groomers → Edit) signs them in as staff, to their own run-sheet. Deactivated groomers can't sign in.
- Any other email that gets past Access sees "that email isn't set up yet".

Setup, for admin-only mode (`CLIENT_PORTAL = "off"`):

1. Workers & Pages → doggywood-pet-grooming → Settings → Domains & Routes → `workers.dev` → **Enable Cloudflare Access**. Then **Manage Cloudflare Access** and set the policy to allow Debbie's and the groomers' emails (or "emails ending in" a shared domain), with **One-time PIN** as the login method.
2. From the Access application, copy the **Application Audience (AUD) tag**. The team domain is under Zero Trust → Settings → Custom pages (`<team>.cloudflareaccess.com`).
3. In `[vars]` set `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `OWNER_EMAILS = "debbie@…"`, `CLIENT_PORTAL = "off"`, and remove `DEMO_AUTH`. Deploy.
4. Debbie signs in, adds her groomers and their sign-in emails on the Groomers page.

Access on `workers.dev` covers the whole site, which suits admin-only mode. To open the client pages later, put the app on a custom domain and make the Access application cover only `/admin*`, `/staff*`, `/api/admin*` and `/api/staff*`; the rest stays public. Sign out goes to `/cdn-cgi/access/logout`.

## Connect Supabase (when ready)

1. Create a project at supabase.com (the free plan is fine). Region: London (`eu-west-2`).
2. In **SQL Editor**, run in order: `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_analytics_views.sql`, `0004_owner_tools.sql` (payments, client notes, takings view), and then the rest up to `0009_messages_contact_rules.sql`.
   - Or, with the CLI: `supabase link --project-ref <ref>` then `supabase db push`.
3. Optional demo data: run `npx vite-node --mode test scripts/generate-seed-sql.ts`, then run `supabase/seed.sql`. Skip this for a clean start.
4. **Auth → Providers**: enable Email (magic link). Optionally enable Phone (SMS OTP), which needs Twilio in Supabase. Under **Auth → URL configuration**, set the site URL to your `PUBLIC_BASE_URL`.
5. Make Debbie the owner. After she signs in once, run:
   ```sql
   update profiles set role = 'owner', name = 'Debbie' where id = (select id::text from auth.users where email = 'debbie@…');
   -- groomers who sign in: role 'staff' and link their groomer row
   update profiles set role = 'staff', groomer_id = 'gr_kerry' where id = '<auth user id>';
   -- link a client login to their client record
   update profiles set client_id = '<client id>' where id = '<auth user id>';
   ```
6. Set the variables on the Worker:
   ```bash
   wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   ```
   In `wrangler.toml` `[vars]`, set `DATA_MODE = "supabase"`, `DEMO_AUTH = "false"`, `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
7. `npm run deploy`, then open `/api/health` and check it reports `"mode":"supabase"`.

## Connect the Facebook Page (Meta Graph API)

1. At developers.facebook.com, create an app (type: *Business*) and add the **Facebook Login for Business** product.
2. In Graph API Explorer, pick the app and request the `pages_show_list`, `pages_read_engagement` and `pages_manage_posts` permissions. Generate a user token as a Page admin.
3. Exchange it for a long-lived user token. Then call `GET /me/accounts` and copy Doggywood's `id` (the Page ID) and `access_token` (a long-lived Page token, which doesn't expire while the app stays authorised).
4. Set:
   ```bash
   wrangler secret put FB_PAGE_ACCESS_TOKEN
   ```
   In `[vars]`, set `FB_PAGE_ID` and `FB_PAGE_URL` (for example `https://www.facebook.com/doggywoodpetgrooming`).
5. Optional: bind an R2 bucket as `MEDIA` so photos are stored and served at `/api/media/...`.
6. Deploy. The Facebook page now says **Connected**. Post now publishes, and scheduled posts go out from the 15-minute cron. Failed posts show the Graph error and a **Retry** button.

Until then the composer runs in **practice mode**: drafts and schedules are saved, and "Post now" saves a draft.

## Assumptions for Debbie to confirm

These are starting values. Debbie changes points 1, 2, 3 and 5 herself under **Prices**, along with the opening hours, the skills in point 6 under **Groomers**, and points 4, 7, 10 and the drop-off notes in 12 under **Settings**. The rest lives in `src/shared/tenant.ts` or `src/shared/calendar.ts`.

1. **Prices and durations** are placeholders, shown as a guide until she unticks "These prices are a guide for now".
   - Full groom £45 / 2h; Bath & blow-dry £30 / 1h15; Puppy intro £20 / 45m; De-shed £38 / 1h30; Nail & paw tidy £10 / 20m; Tidy & bandana £15 / 30m.
   - Add-ons: £3–£5.
2. **Size uplift** for full-groom-style packages:
   - Small/medium/large/giant cost +£0 / £5 / £12 / £20 and take +0 / 15 / 30 / 45 min.
   - Weight bands: small under 10kg, medium under 20kg, large under 35kg, giant 35kg and over.
3. **Matting**: a £10 surcharge plus 15 min, and a consultation flag. The final price is confirmed on inspection.
4. **Buffers**: 15 min between dogs, plus 15 min extra for nervous, senior or reactive dogs. Slots start every 30 min.
5. **Deposit and no-show policy**:
   - £10 deposit and 48h notice; both can be changed, and so can the wording. Each booking keeps the terms it was made on.
   - No payment provider is connected yet, so `depositPaid` stays false. Stripe or Square would be next.
6. **Breed and skill rules**:
   - Large and giant dogs need a groomer with *Large breeds*.
   - Reactive dogs need *Reactive dogs*.
   - Puppy intros need *Puppies*.
   - Nervous dogs and first grooms *prefer* matching groomers.
7. **Booking limits for clients**: up to 8 weeks ahead, and one upcoming booking per dog.
8. **Groomers in the demo**: Debbie is set up as the owner and a groomer (Mon–Fri 09:00–17:00, all skills). She is always bookable and can't be deactivated; add leave for her days off. Kerry, Jade and Amy, and their hours and skills, are made up. Replace them in Admin → Groomers.
9. **Scottish bank holidays** are worked out for any year, with the weekdays they move to. The dates were checked against an independent list up to 2050. One-off ones, such as a coronation, have to be added in Settings, which is also where to open or close other days.
10. **Phone and SMS**: calls go to 01506 238370. No salon mobile is set, so the salon's own alerts go to that landline, which can't show texts, and the "Text us" button is hidden. Adding a mobile under Settings fixes both.
11. **Facebook page URL** is unknown. Until `FB_PAGE_URL` is set, links fall back to a Facebook search for "Doggywood Pet Grooming Livingston", and `sameAs` is omitted.
12. **Map position** (`tenant.map`) is approximate for Craigshill Mall, and is left out if the postcode changes. **Drop-off notes** (parking, entrance, toilet break) are drafts.
13. **Push notifications** are a logged placeholder. Status updates go by SMS.
