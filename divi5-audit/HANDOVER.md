# Handover summary

24 December 2026. **Draft:** the staging build is complete apart from the items under "Before launch". Nothing on the live site, its DNS, or the booking and voucher systems was touched.

## What is on staging
| Item | WordPress ID |
|---|---|
| Home, Rooms, Delicious Dining, Menus | 141, 139, 138, 140 |
| The 22 other pages | 383 to 403, and 3 (Privacy Policy). Listed in PHASE-4.md |
| Coul News | 979 |
| News posts | 256, with their original addresses and dates |
| Main menu | 3 |

**Theme Builder**
| Template | ID | Used on |
|---|---|---|
| Default Website Template | 63 (header 56, footer 58) | Every page |
| News article | 1376 (body 1495) | All posts |
| News category | 1494 (body 1497) | All category pages |
| Page not found | 1503 (body 1504) | Addresses that do not exist |

**Design system:** 75 design variables (25 colours, 4 fonts, 46 sizes and spaces) and 58 presets, all with names starting "Coul". Change a colour, font or size there and it changes across the site. The exceptions are the wine rows and four small presets, listed in PHASE-3.md.

## Custom CSS
Native Divi settings are used everywhere except three places, each agreed first:
1. Home slider: the round khaki arrows.
2. News article text: button colours and the cream panel behind quotes.
3. The section around the article: space between paragraphs, photos, lists and buttons.

There are no Code modules or shortcodes.

## Motion
| Prototype | Built with | Match |
|---|---|---|
| Blocks fade up as they appear | Divi entrance animation | Close |
| Hero heading, then the lines after it | Entrance animations with delays | Close |
| Landscape photo moves on scroll | Divi scroll effect | Close |
| Button, card and link hovers | Hover states | Matches |
| Home slider moves on by itself | Slider autoplay | Matches |
| Booking strip slides in on scroll | Strip stays in place at the top | Approximate |
| Slow zoom on the Home slides | Not available in Divi's Slider | Left out |
| Flourishes draw outward | Not available in Divi | Appear without drawing |
| Less motion for visitors who ask for it | Not confirmed in Divi | Not tested |

## After editing the site
Divi can hand out a half-styled copy of a page in the moment after an edit, and SiteGround can store it. After each round of edits:
1. Open the changed page once and let it load.
2. Click "Purge SG Cache" in the top admin bar.

Header, footer, template, preset and variable changes affect every page, and so does a WordPress import. After one of those, open the main pages one at a time, then purge.

## Before launch
**Decisions and details needed**
1. Redirect list approval: 11 drafted and 4 added.
2. Inboxes for the Contact and Hogmanay forms, and a mailing service for the newsletter and Subscribe forms. No email delivery has been tested.
3. Final wording for Privacy, Cookies and Terms. They still say "Wording to come".
4. The Hogmanay programme PDF.
5. An export of Posts and Pages from the current site, to keep its Yoast titles and descriptions on the 256 posts.
6. The remaining points in questions.md.

**Steps in WordPress**
1. Yoast: hide tag and author pages, and add the hotel's name and logo.
2. Theme Builder, News category: set the number of posts to 24 (it shows 10).
3. Check that the wedding video and Coul Videos play. They could not be tested from the build environment.
4. Delete the leftovers, once agreed (questions 22 and 36).

**On launch day**
1. Copy the current site's `wp-content/uploads` folder across. 37 posts link to files in it.
2. Move the site and swap the staging address for the real one. The main menu and one footer link hold the full staging address.
3. Turn on the approved redirects.
4. Turn off "Discourage search engines" under Settings, Reading.
5. Send a test through every form.
6. Open the main pages one at a time, then purge the SiteGround cache.
7. Submit the Yoast sitemap in Google Search Console.
