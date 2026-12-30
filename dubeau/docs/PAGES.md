# Pages, copy and content types

All copy lives in `content/` or in the page file named here. Facts such as hours, phones and policy come from one place and are never typed into a page.

## Page by page

| Address | Section by section | Built from | Content |
| --- | --- | --- | --- |
| `/` | BESPOKE COLOUR *& quiet luxury in West Lothian.* · Salon floor · "Some salons you drop into. This one you set the afternoon aside for." · What to expect · Your colour appointment · Services & prices · While you're here · The Du Beau app · Good to know | `Plate`, `Chapter`, `HomeLedger`, `Cancellation` | `site`, `services` |
| `/hair` | HAIR *& colour* · The Colour Masters · six categories with an index that follows you · FROM £X, *and what that means* · NOT SURE *what to ask for?* | `Title`, `SectionIndex`, `Plate`, `BookLink` | `services` |
| `/portfolio` | THE LOOKBOOK · filters · pairs of looks, each with "Book this look" · BRING US *a photo of your own* | `Gallery`, `Plate` | `looks` |
| `/book` | Service and stylist · patch test · day, time, drink and dog · details, card or deposit, policy | `BookingFlow`, `CardField` | `services`, `policies`, booking app |
| `/faq` | GOOD *to know* · jump links · nine questions, with hours, patch-test and cancellation tables · STILL WONDERING? *Just ring* | `Hours`, `PatchTestWindow`, `Cancellation` | `faqs` |
| `/blog` | THE JOURNAL · lead article · three more | `Plate` | `journal/` |
| `/blog/[slug]` | Title, photograph, body, "Book this look", read next | `Plate`, `BookLink` | `journal/` |
| `/privacy-policy` | PRIVACY *& booking terms* · index · ten sections | `SectionIndex`, `Cancellation` | `privacy`, `policies` |

`Masthead` and `Colophon` wrap every page. Choosing a service anywhere carries it to `/book?service=<id>`.

## Content types

Each file exports typed data, so a CMS can replace a file without touching a page.

| Type | File | Holds |
| --- | --- | --- |
| `Location`, `OpeningDay`, `site`, `closures` | `content/site.ts` | Address, phones, hours, closed days, app links. `locations` is a list, with Bellsquarry first |
| `Category`, `Service` | `content/services.ts` | Name, note, `priceFrom` (null shows "£X"), `requiresPatchTest`, stylist tiers, photograph |
| `Look`, `lookFilters` | `content/looks.ts` | Photograph, filter, finish, tone, service to book |
| `Faq` | `content/faqs.ts` | Question, answer, table to show beside it, and a switch that hides drinks or dogs |
| `Post`, `Block` | `content/journal/` | Title, standfirst, photograph, body blocks, `draft` or `published` |
| `Policy`, `PolicySection` | `content/policies.ts`, `content/privacy.ts` | Version, date in use, status, text |
| `Picture`, `Source`, `Slot` | `content/images.ts` | Files in order of preference, size, `3:4` or `16:9`, focal point, description |
| Booking requests and replies | `lib/salon/contract.ts` | Everything the site and the app's server say to each other |

A photograph's `files` are tried in order. The first one present in `public/images/dubeau/` is used, so a missing original takes over from its stand-in at the next build.

## Booking gates

| Gate | Where | What it does |
| --- | --- | --- |
| Patch test | Step 2, `lib/salon/patch-test.ts` | Colour needs a test between 48 hours and 3 weeks before. Book or walk in for one, or ask the salon to check. There is no way round it |
| Mentor note | Step 1 | Apprentice appointments can't go on until it is ticked |
| Hours and double bookings | Step 3, booking app | Only free times inside opening hours. If someone takes yours, you are told and shown what's left |
| Policy | Step 4 | The version agreed to is stored with the booking |
