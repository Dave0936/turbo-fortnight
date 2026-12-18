# Clarion Care

Home care coordination for UK care providers and councils. It has four parts:

- **Living-room tablet** (`/tablet`): Good Day and Tough Day screens, Call, and I Need Help.
- **Carer QR handover** (`/v/[slug]`): write-only, no login needed.
- **Family Care Circle** (`/family`): Timeline, Care Plan, Messages and the Tough Day toggle.
- **Provider / council admin portal** (`/admin`).

Built with Next.js (App Router) and TypeScript, styled with Tailwind using the Clarion Care design-system tokens. It runs on Cloudflare Workers via OpenNext, with Supabase (London, `eu-west-2`) for auth, data and realtime.

## 1. Run it in demo mode (no accounts needed)

```bash
cd clarion-care
npm install
npm run dev
```

Open http://localhost:3000. With no Supabase keys set, the app runs on a demo database stored in the browser. Tabs stay in sync, so you can open the tablet in one window and the family or carer screens in another and watch updates arrive live. The demo hub has one-click logins and a **Reset Demo Data** button, which puts the clock back to Margaret's 1:35 PM story.

## 2. Connect Supabase

1. Create a Supabase project in **London (eu-west-2)**.
2. In the SQL editor, run `supabase/migrations/0001_init.sql`, then `supabase/migrations/0002_avatars_storage.sql`. The second one creates the private `avatars` bucket for visitor photos.
3. Run `supabase/seed.sql`. Before you run it, change the example emails (`fiona@forthvalleycare.example`, `david@example.com`, …) to real addresses you can sign in with.
4. Under Authentication → URL configuration, add `https://<your-domain>/auth/callback` (and `http://localhost:3000/auth/callback`) as redirect URLs.
5. Copy `.env.local.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`: used only by the server routes `/api/invite` and `/api/tablet-photo`, never sent to the browser.

How the data is protected:

- Every table has row-level security, and the anonymous role can't read any table.
- Carers use `submit_qr_visit` and `get_qr_context`. These return first names only.
- Tablets use `get_tablet_display` and `raise_help_alert`. These need the household's secret tablet token, which is separate from the QR slug, so a photo of the cupboard card can't be used to read the tablet.
- Admins only ever see their own organisation's households.

**Visitor photos:** the PoA holder (in Care Circle Setup) or the provider (in the admin portal) adds a photo of each family member and carer. Photos are cropped and shrunk on the phone, then stored in a private bucket. The tablet shows the face of whoever visited and whoever is coming next. It fetches photos through `/api/tablet-photo`, which checks the tablet token before sending anything. The carer QR page never shows photos. Get consent from carers and family before uploading their photo.

**Pairing a tablet:** in the admin portal, open the household and scan the *tablet pairing* QR with the tablet. The tablet remembers the link from then on.

## 3. Deploy to Cloudflare

Cloudflare's own Next.js guide now uses OpenNext on Workers; `next-on-pages` is deprecated.

```bash
npx wrangler login
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npm run cf:deploy
```

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` before building, either in `.env.local` or in CI. They are compiled into the client bundle. `npm run cf:preview` runs the Worker locally.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` / `npm run typecheck` | Production build / TypeScript check |
| `npm run cf:build` | OpenNext build into `.open-next/` |
| `npm run cf:preview` / `npm run cf:deploy` | Run the Worker locally / deploy it |
| `node scripts/build-tokens.mjs` | Rebuild `src/styles/tokens.css` from `design-tokens.json` |
