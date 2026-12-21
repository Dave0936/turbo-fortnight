# Stark Heating & Gas – Customer and Owner Apps

The Stark customer app and owner app, exported from Claude Design and set up to
host on Cloudflare Workers. It runs today with data kept in the browser, and has a
Supabase database ready to switch on later without changing any code.

## What's in here

```
public/                  Everything the browser loads
  index.html             The page: both phones, the screens and all the app logic
  stark-store.js         Where data lives: the browser, or Supabase once switched on
  support.js             Runtime that renders the page's components (from Claude Design)
  vendor/                React, React DOM, Babel and the Supabase client, hosted locally
  _ds/stark-heating-gas-design-system-…/
                         Stark design system: colours, type, spacing, Montserrat fonts, components
  assets/                Logo and service photos
src/worker.js            Cloudflare Worker: serves public/ and /config.js (the Supabase settings)
supabase/migrations/     The database: tables and access rules
wrangler.jsonc           Cloudflare config (Worker name: stark-app)
.dev.vars.example        Template for Supabase settings when running locally
```

## Run it locally

```bash
npm install
```

```bash
npm run dev
```

Then open the address it prints (usually http://localhost:8787).

## Deploy to Cloudflare

First time only, sign in to Cloudflare (it opens the browser):

```bash
npx wrangler login
```

Then deploy:

```bash
npm run deploy
```

It goes live at `https://stark-app.<your-subdomain>.workers.dev`. To use your own domain, add it in the
Cloudflare dashboard: Workers & Pages → stark-app → Settings → Domains & Routes.

**Deploying from GitHub instead:** in the Cloudflare dashboard, go to Workers & Pages → Create →
Import a repository, choose this repository and the `stark` branch, set the **root directory** to
`stark-app`, leave the build command empty, and set the deploy command to `npm run deploy`. That runs
`wrangler deploy --keep-vars`, so the Supabase settings you add in the dashboard later survive each deploy.

## How data is stored

| Supabase settings | Where data lives | Who sees it |
| --- | --- | --- |
| Not set (now) | Each visitor's browser (localStorage) | Only that browser. "Reset Demo Data" starts over. |
| Set | Your Supabase database | Staff, after signing in. Everyone sees the same records. |

The app works the same in both cases. `public/stark-store.js` is the only part that changes behaviour.

## Switching on Supabase later

You'll need a Supabase project (the free plan is fine once you have a slot free).

**1. Create the tables.** In Supabase, open the **SQL Editor**, paste in the whole of
`supabase/migrations/20261221000000_init.sql` and click **Run**. If you use the Supabase CLI, you can run
these two commands from this folder instead:

```bash
npx supabase link
```

```bash
npx supabase db push
```

**2. Create a staff login.** In Supabase, go to **Authentication → Users → Add user**, enter the email and
password you'll sign in with, and tick **Auto Confirm User**. Then in the **SQL Editor** run this, with
your email:

```sql
insert into public.staff (user_id, name, role)
select id, 'Owner', 'owner' from auth.users where email = 'you@example.com';
```

Repeat this for each person who should use the owner app. `role` can be `owner`, `engineer` or `office`.

**3. Tell Cloudflare where the database is.** In Supabase, go to **Project Settings → API Keys** (and
**Data API** for the URL) and copy:

- the **Project URL**, such as `https://abcdefghijkl.supabase.co`
- the **publishable key**, which starts `sb_publishable_` (older projects call it the `anon` `public` key)

In Cloudflare, go to **Workers & Pages → stark-app → Settings → Variables and Secrets** and add two
plain-text variables:

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | the Project URL |
| `SUPABASE_PUBLISHABLE_KEY` | the publishable key |

Save. Nothing else changes, and no redeploy is needed.

**4. Open the site and sign in** with the staff login. The first time, the database is empty, so the app
uploads the demo records into it. A label in the bottom-left corner shows who's signed in and whether
changes have saved.

To try it on your own computer first, copy `.dev.vars.example` to `.dev.vars`, fill in the two values and
run `npm run dev`.

> **Only ever use the publishable (anon) key here, never the secret or `service_role` key.** The
> publishable key is meant to be public. The database is protected by the access rules in the migration.

### What the database protects

- **Signed-out visitors** can't read or change anything.
- **Staff** (anyone in the `staff` table) can read and change everything.
- **Customers** (a `customers` row with `user_id` set to their login) can only see their own properties,
  appliances, bookings, quotations, invoices, documents and notifications. They can add properties, make
  booking requests (status `New request` only), update their own bookings and decide on their quotes.
  They can't see other customers, the activity feed, reminders or the staff list.

### Tables

`customers`, `properties`, `appliances`, `jobs`, `quotes`, `invoices`, `documents`, `notifications`,
`activity_feed`, `reminders`, `app_settings` (counters and settings, one row) and `staff`. Each one matches
a list in the app. Nested details (job history and notes, quote and invoice lines, payments) are stored as
JSON. Any field the app adds later that has no column yet is kept in the row's `extra` column, so nothing is
lost. `public/stark-store.js` has the full column mapping.

## Good to know

- **Customer logins are ready in the database but not in the page yet.** The page is a prototype that shows
  both phones at once, with the customer phone fixed to the sample customer Fiona Reid. So in Supabase mode
  it's a staff tool. Giving customers their own logins needs the customer app split out as its own page that
  uses the signed-in customer. The database access rules for that are already in place.
- **Saving is whole-record.** Each change writes the records that changed. If two people edit the same
  record at the same moment, the last save wins. Booking and quotation numbers come from counters in
  `app_settings`. Both are fine for a small team. A busy multi-user system should move these into the
  database (for example, a sequence or a database function).
- **The demo date is fixed** at 14 October 2026 (`static T` in `index.html`). Change that to today's date
  before real use.
- **Reset Demo Data** clears the browser's copy in local mode. With Supabase on, it never wipes the
  database. It reloads the records from the database instead.
- **One external photo.** The radiator replacement card loads its picture from Unsplash
  (`images.unsplash.com`). To host it yourself, save it into `public/assets/` and update the URL in
  `index.html`.
- **Google Fonts.** Montserrat SemiBold (600) and Inter load from Google Fonts. All other Montserrat weights
  are local files.
- **Editing.** The page uses Claude Design's component markup (`<sc-if>`, `<sc-for>`, `<x-import>`,
  `{{ … }}` bindings) and is rendered by `support.js`. A camelCase attribute on an `<x-import>` must be
  written as `sc-camel-on-click` and so on: the browser lowercases `onClick`, and the component then
  ignores it.
