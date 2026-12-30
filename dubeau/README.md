# Du Beau Hair & Beauty

The website for Du Beau, 46 Calder Road, Bellsquarry: homepage, six further pages, four journal articles and a four-step booking page. Next.js (App Router), React, Tailwind CSS 4, GSAP and Lenis.

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build && npm start
```

| Guide | What's in it |
| --- | --- |
| [docs/ART-DIRECTION.md](docs/ART-DIRECTION.md) | Colour, type, logo, space and movement |
| [docs/PAGES.md](docs/PAGES.md) | Every page: its copy, components, images and content types |
| [docs/MIGRATION.md](docs/MIGRATION.md) | Old addresses, and wording on the current site to leave behind |
| [../dubeau-app/README.md](../dubeau-app/README.md) | The booking app that shares this design |

## Before launch

| Needed from the salon | Where it goes | Until then |
| --- | --- | --- |
| Starting prices | `priceFrom` in `content/services.ts` | Shows "From £X", subject to consultation & application |
| Closed days | `closedDays` in `content/site.ts` | Lists opening days only, and never says a day is closed |
| Holiday closures | `closures` in `content/site.ts` | Every Wednesday to Saturday is offered, including New Year |
| Whether extensions and workshops are still offered | `content/services.ts` | Neither is on the site. The current one mentions both: see [docs/MIGRATION.md](docs/MIGRATION.md) |
| Agreement on 24 to 48 hours' notice | `lib/salon/cancellation.ts` | Anything under 48 hours, up to the day itself, counts as 50% or the deposit |
| Privacy notice checked | `content/privacy.ts`, then `status` in `content/policies.ts` | Marked as a draft and left out of the sitemap |
| Journal articles approved | `status` in each file in `content/journal/` | Marked as drafts and left out of the sitemap |
| App Store and Google Play links | `site.app` in `content/site.ts` | The homepage says "Coming soon" |
| Real client reviews, with permission | `clientNotes` in `content/site.ts` | The section is left out |
| The salon's own lookbook photographs | `public/images/dubeau/` | Several supplied images look computer-generated, and clients read a lookbook as real work |
| One agreed picture of the shopfront | `frontage` and `exterior` in `content/images.ts` | The two supplied show different buildings |
| Original logo and crest files | `public/brand/` | Both were redrawn from small images |

## Booking

`/book` is one page with four steps: service, patch test, day and time, details. What happens at the end depends on what is connected.

| Set | What clients get |
| --- | --- |
| `BOOKING_API_URL` (and `BOOKING_API_KEY`) | Real times from the booking app, a ten-minute hold, and a booking |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` as well | A card can be saved, or a deposit paid, on the page |
| `BOOKING_WEBHOOK_URL` only | The request is sent to that address. The client is told it arrived only if it did |
| None of these | The page writes the request as an email for the client to send |
| `NEXT_PUBLIC_BOOKING_URL` | Every "Book" link goes to another provider with `?service=<id>` |

The `NEXT_PUBLIC_` values are read when the site is built, the others while it runs. See `.env.example`.

The booking app's server doesn't exist yet. To try the live version, run the stand-in, which keeps everything in memory:

```bash
npm run mock-api
```

```bash
BOOKING_API_URL=http://localhost:8787 npm run dev
```

Rules that never bend: colour can't be booked without a patch test, a booked test or a request for the salon to check; apprentice appointments need the mentor note ticked; cancelling is by phone only. The rules live in `lib/salon/`, which the app shares, so change both copies together.

## Licences

Bodoni Moda and DM Sans are under the SIL Open Font License (`app/fonts/`). GSAP is under its own no-charge standard licence.
