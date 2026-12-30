# Du Beau Hair & Beauty

The homepage and booking page for Du Beau, 46 Calder Road, Bellsquarry.
Next.js (App Router), React, Tailwind CSS 4, GSAP and Lenis.

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run build && npm start
```

Art direction, the copy map and the image map are in
[docs/ART-DIRECTION.md](docs/ART-DIRECTION.md).

## Before launch

| Needed | Where | Until then |
| --- | --- | --- |
| Guide prices | `priceFrom` in `content/services.ts` | Shows "From £X — subject to consultation & application" |
| Real client quotes, with permission | `clientNotes` in `content/site.ts` | The section is left out of production. Development shows marked placeholders |
| Closed days | `closedDays` in `content/site.ts` | Only opening days are listed. Nothing is described as closed |
| Cancelling between 24 and 48 hours | `cancellationTiers` in `content/site.ts`, and the terms line in `components/BookingForm.tsx` | The terms as supplied do not cover it |
| Where booking requests go | `BOOKING_WEBHOOK_URL` or `NEXT_PUBLIC_BOOKING_URL` | The form writes the request as an email for the client to send |
| Four photographs named in the brief but not supplied | `public/images/dubeau/` | Stand-ins, see below |
| The salon's own lookbook photographs | `public/images/dubeau/` | Several supplied images look computer-generated. Clients will read a lookbook as real work |
| Original vector logos and brand colour values | `public/brand/`, `@theme` in `app/globals.css` | Logos traced from the supplied AVIFs. Colours sampled from the photographs |

### Missing photographs

Drop a file in with its original name and it takes over at the next build.

| File | Stand-in |
| --- | --- |
| `watermarked_img_3492924147583527410.jpg` (salon floor) | `salon-lounge-wide.jpg` |
| `watermarked_img_5302061118750951969.jpg` (basin) | `salon-basin-detail.jpg` |
| `watermarked_img_16838680770663019515.jpg`, `watermarked_img_4528843827517541955.jpg` (landscape heroes) | Not needed: used only if the portrait `e76af4ff.jpeg` is removed |

## Booking

Every "Book" link carries its service to `/book?service=<id>`.

- `NEXT_PUBLIC_BOOKING_URL`: send every booking link to a provider instead, with
  `?service=<id>` added. Read at build time.
- `BOOKING_WEBHOOK_URL`: the `/book` form POSTs JSON here. Read at run time.
  A client is told their request arrived only if this answers with a 2xx.
  If it fails, they are offered a pre-written email and the phone number.

Client details are never logged. The site takes no card details: the salon does
that by phone.

## Movement

`components/Motion.tsx` drives the homepage from `data-` attributes, listed at
the top of that file. The markup is always the finished page, so with reduced
motion or without JavaScript nothing moves and nothing is hidden.

`components/LookLedger.tsx` is the services list. Its one photograph follows the
row under the cursor or in focus. On a touch screen it stays pinned and follows
the row passing beneath it.

## Licences

Cormorant Garamond, WindSong and DM Sans are under the SIL Open Font
License (`app/fonts/`). GSAP is under its own no-charge standard licence.
