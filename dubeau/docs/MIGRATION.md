# Moving from the current site

The current site was read page by page in December 2026.

## Addresses

`/hair`, `/faq` and `/blog` keep their addresses. The rest are permanent (301) redirects in `next.config.ts`.

**Every other page on the current site**

| Current address | Goes to |
| --- | --- |
| `/look-book` | `/portfolio` |
| `/online-booking`, `/book-online` | `/book` |
| `/privacypolicy` | `/privacy-policy` |
| `/post/certified-colour-masters-elevating-hair-services-at-du-beau-salon` | `/hair#colour-masters` |
| `/post/unique-salon-experience-licensed-premises-alcohol-at-du-beau` | `/faq#drinks` |
| Any other `/post/…`, and `/blog-feed.xml` | `/blog` |
| `/service-page/perimenopause-workshop` | `/`, as a temporary (302) redirect until the salon decides about workshops |

`/portfolio` and `/book` were in the brief as existing addresses, but neither exists on the current site.

**Addresses people may guess**

| Address | Goes to |
| --- | --- |
| `/home`, `/index.html`, `/index.php` | `/` |
| `/services`, `/colour`, `/prices`, `/price-list`, `/hair-services`, `/our-services` | `/hair` |
| `/gallery`, `/lookbook`, `/our-work` | `/portfolio` |
| `/booking`, `/bookings`, `/book-now`, `/appointments` | `/book` |
| `/faqs`, `/contact`, `/contact-us`, `/find-us`, `/opening-hours` | `/faq` |
| `/journal`, `/news`, `/blogs` | `/blog` |
| `/privacy`, `/privacy-notice`, `/gdpr` | `/privacy-policy` |
| `/terms`, `/terms-and-conditions`, `/policy`, `/policies`, `/cancellation-policy`, `/salon-policy` | `/privacy-policy#booking-terms` |

## Bookings today

The salon already takes bookings through SalonIQ. To launch the website before the app is ready, set this and rebuild. Every "Book" link then opens the portal clients already use:

```bash
NEXT_PUBLIC_BOOKING_URL="https://s-iq.co/BookingPortal/dist/?salonid=3e2eb6c8-44a9-4cde-a732-9296c89e5ca2&tab=book"
```

The portal applies its own rules, not this site's patch-test step. Moving to the app later also means moving client records, future bookings and saved cards out of SalonIQ, so ask them early what they can export.

## Wording to leave behind

| Where | It says | Here instead |
| --- | --- | --- |
| FAQ | No refreshments "due to COVID-19 guidance", and a coffee shop next door | Drinks are offered, with one switch: `hospitality.drinks` in `content/site.ts` |
| FAQ | "any one of our salons", twice | One salon, Bellsquarry. Add to `locations` if that changes |
| FAQ | "Unnecessary time booked online will be charged for" | Left out: it adds a charge the cancellation policy doesn't explain |
| Home | "color", "certified color master stylists" | "Colour", and which houses the credentials are with |
| Home | An email link to `info@mysite.com`, left over from a template | `info@dubeau.co.uk` |
| Home | A Facebook page named after Murieston | Not linked. Ask which page is current |
| Privacy | Shortcuts and MessageMedia as the software used, "changes coming soon" | Names still to fill in, now that bookings run on SalonIQ |
| Privacy | Clients agree to texts, reviews and loyalty emails by booking | Left out. Marketing needs its own clear yes, so check this with whoever reviews the notice |

## Facts to settle with the salon

- **Racoon hair extensions.** The current homepage says Du Beau is a Racoon Extension Master Academy. Extensions aren't in the brief, so they aren't on this site.
- **Workshops.** A perimenopause and self-care workshop is listed at £20, in a page last changed in April 2026.
- **Homecare brands.** The hair page says Redken. The FAQ says KMS and Goldwell. This site follows the brief: Goldwell colour, Redken styling and homecare, KMS retail.
- **Client records.** The current policy says details are deleted five years after the last visit. The new draft says the same.

The opening hours, patch-test window, cancellation charges and phone-only cancelling here all match the current site.
