# Moving from the current site

## Addresses

`/hair`, `/portfolio`, `/book`, `/faq` and `/blog` keep their addresses, so links and search results still work. The rest are permanent (301) redirects in `next.config.ts`:

| Old or likely address | Goes to |
| --- | --- |
| `/home`, `/index.html`, `/index.php` | `/` |
| `/services`, `/colour`, `/prices`, `/price-list`, `/hair-services`, `/our-services` | `/hair` |
| `/gallery`, `/lookbook`, `/our-work` | `/portfolio` |
| `/booking`, `/bookings`, `/book-now`, `/book-online`, `/appointments` | `/book` |
| `/faqs`, `/contact`, `/contact-us`, `/find-us`, `/opening-hours` | `/faq` |
| `/journal`, `/news`, `/blogs` | `/blog` |
| `/privacy`, `/privacy-notice`, `/gdpr` | `/privacy-policy` |
| `/terms`, `/terms-and-conditions`, `/policy`, `/policies`, `/cancellation-policy`, `/salon-policy` | `/privacy-policy#booking-terms` |

**Still to check:** this list is made from the addresses in the brief plus likely ones. The live site couldn't be read when it was written. Before switching over, compare it with the live sitemap, and add any old blog posts one by one.

## Wording to leave behind

| On the current site | Do this instead |
| --- | --- |
| COVID limits on refreshments | Gone. Drinks are offered, with one switch: `hospitality.drinks` in `content/site.ts` |
| Mixed talk of one salon and several | One salon, Bellsquarry. Add to `locations` if that changes |
| Any fixed prices | "From £X", subject to consultation & application, until the salon gives starting prices |
| "Color" | "Colour" |
| Long paragraphs in capitals | Capitals for short titles only |
