# Phase 4: the remaining pages

24 December 2026. Staging only. All 22 pages are built, published on staging and linked from the menu, header and footer. Ready for review.

## Pages
| Page | Address | WordPress ID |
|---|---|---|
| Dogs are welcome | `/dogs-are-welcome/` | 383 |
| Highland Weddings | `/weddings/` | 384 |
| Corporate Events | `/corporate/` | 385 |
| Offers | `/offers/` | 386 |
| Coul Winter Offer | `/book-coul-winter-offer-2026-27/` | 387 |
| April 3 for 2 offer | `/april-3-for-2-offer/` | 388 |
| Special Members Rates | `/members-rates/` | 389 |
| Book Direct & Save | `/offers/book-direct/` | 390 |
| Festive & Hogmanay | `/festive-hogmanay-celebrations/` | 391 |
| Gift Vouchers | `/gift-vouchers/` | 392 |
| Coul Stuff | `/coul-stuff/` | 393 |
| FAQs | `/faqs/` | 394 |
| Garden and Fairy Trail | `/coul-stuff/garden-delights/` | 395 |
| History | `/coul-stuff/history/` | 396 |
| Activities | `/coul-stuff/activities/` | 397 |
| Coul Videos | `/coul-videos/` | 398 |
| Contact Us | `/contact-us/` | 399 |
| Privacy Policy | `/privacy-policy/` | 3 |
| Cookie Policy | `/cookie-policy/` | 400 |
| Terms & Conditions | `/terms-and-conditions/` | 401 |
| Thank you | `/thank-you/` | 402 |
| Subscribe | `/subscribe/` | 403 |

Privacy Policy uses WordPress's own default draft (ID 3). Its sample text was replaced.

## Shared changes, approved and saved
1. Header (layout 56): 17 links in the menu panel.
2. Footer (layout 58): Privacy Policy (two places), Cookie Policy, Terms & Conditions.
3. Main menu: 17 links.

Coul News stays a placeholder until Phase 5.

**For launch:** the Main menu links and the Privacy Policy link beside the newsletter hold the full staging address, because Divi does not accept a page link there. They need the usual address swap when the site moves. The menu panel and the other footer links follow their pages by themselves.

## How it is built
Native Divi 5 modules, with no Code modules and no custom CSS.

| Part | Native Divi 5 |
|---|---|
| Questions and progress reports | Accordion |
| Video pop-ups | Groups opened and closed with Divi Interactions |
| Wedding video | Video module with its own poster |
| Forms (Contact, Hogmanay, Subscribe) | Contact Form |
| Legal pages' side list | Sticky group with links to each heading |
| Even line breaks in headings | Divi's own text wrap setting |

New on staging: 9 Design Variables and 2 presets (FAQ accordion, FAQ item).

## Checks
- **Wording and links:** each line of each spec was compared with the live staging page. The only spec items not there are the wedding video button label and "Watch on Vimeo" link, and the Hogmanay PDF. Both are explained below.
- **Booking and voucher links:** all are identical to the prototype.
- **Layout:** measured against the prototype at 1440, 820 and 390px, and viewed side by side at 1440 and 390px. No sideways scrolling, script errors, missing files or broken photos.
- **Accordions, side list, pop-ups:** opened, closed and clicked. All work.
- **Menu, panel and footer links:** all 43 page links hold the right address, and all 23 pages they lead to open. Seven were clicked through on desktop and phone. The current page is marked in the menu.
- **Forms:** an empty form is held back with a list of what is missing. A filled-in form was stopped before sending, so **no email delivery has been tested**.
- **Not tested:** video playback, because Vimeo is blocked from the build environment.

## Known differences from the prototype
| Page | What differs, and why |
|---|---|
| Dogs | On tablets the gallery is four across, not three. The columns are fixed stacks, because Divi's gallery cannot pack uneven photos. |
| Weddings | The video plays in the page, so the prototype's stand-in panel with "Watch on Vimeo" is not used. The play button is Divi's outlined circle. |
| Corporate | None beyond a few pixels. |
| Offers, Winter, April, Members | "+" icons on questions are one colour, not two. |
| Book Direct | None. |
| Festive | The Hogmanay programme button goes nowhere yet. On tablets the main heading breaks onto two lines instead of one. The mobile number is a plain text field. |
| Gift Vouchers, Dogs | Distance labels are 10.5px, not 11px, to use the shared size. "Experience the extreme beauty…" is text, not a second heading. |
| Coul Stuff, History, FAQs | "+" icons are one colour, not two. Pages with long lists are up to about 70px shorter or taller overall. |
| Garden | None. |
| Activities | On tablets the three wide photos differ by a few pixels. |
| Videos | The thin green bar at the top of the site stays visible above an open pop-up. |
| Contact, Subscribe | Tick boxes use Divi's own look. The comments box is 10px shorter or taller. |
| Privacy, Cookies, Terms | None. They still show "Wording to come". |
| Thank you | The red in the What3Words button is the site's shared red, slightly darker. |

On every page the footer is shorter because the newsletter fields are hidden until a service is chosen (question 7).

## Small fixes to Phase 3 pages
On Rooms, Delicious Dining and Menus, one ornamental line now has the prototype's phone size and spacing. Three headings on Rooms and Dining now break as in the prototype.
