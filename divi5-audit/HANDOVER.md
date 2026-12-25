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
1. A mailing service for the newsletter and Subscribe forms. Do not launch Subscribe before that: it would email the site administrator and add nobody to a list.
2. Final wording for Privacy, Cookies and Terms. They still say "Wording to come".
3. The Hogmanay programme PDF.
4. An export of Posts and Pages from the current site, to keep its Yoast titles and descriptions on the 256 posts.
5. The remaining points in questions.md.

**Steps in WordPress**
1. Yoast: hide tag and author pages, and add the hotel's name and logo.
2. Theme Builder, News category: set the number of posts to 24 (it shows 10). While there, set the card photo's Thumbnail Size to "Medium large", as on Coul News.
3. Check that the wedding video and Coul Videos play. They could not be tested from the build environment.
4. Delete the leftovers, once agreed (questions 22 and 36).

**On launch day**
1. Copy the current site's `wp-content/uploads` folder across. 37 posts link to files in it.
2. Move the site and swap the staging address for the real one. The main menu and one footer link hold the full staging address.
3. Turn on the redirects (steps below).
4. Turn off "Discourage search engines" under Settings, Reading.
5. Switch the inbox on the Contact and Hogmanay forms to stay@coulhouse.com, then send a test through every form. Agree a time with the hotel first.
6. Open the main pages one at a time, then purge the SiteGround cache.
7. Submit the Yoast sitemap in Google Search Console.

## Forms
**On staging, both forms send to the build team's inbox for now, not the hotel's.** They must be switched to stay@coulhouse.com on launch day. After sending, the guest goes to the Thank you page.
- To change the inbox: open the page in Divi, open the form's settings, then Email.
- **Keep the address field's ID as `email`.** It makes "Reply" go to the guest (confirmed with a test email).
- If a field is added, also add it to the message text in the same Email settings. Otherwise it is left out of the email.
- "Confirm Email" is not compared with the first box (question 26). 
- **Spam protection:** both forms have Divi's small sum to answer (form settings, Spam Protection, Use Basic Captcha). A blank or wrong answer is refused, and a wrong one brings up a new sum. Divi calls the box "Captcha" in its message for a blank answer. If spam still gets through, a spam-protection service can be added in the same place.

**Tested on staging:** empty required fields are refused, every answer is included, the guest lands on the Thank you page, and messages from both forms arrived in the build team's inbox. Two more were sent after the sum was added, and the site accepted both. "Reply" is addressed to the guest. **Still to confirm:** whether answers with a space, such as "Highland Weddings", read correctly in the email.

WordPress sends these with the server's basic mail function, which strict email services can filter. For launch, consider an email-sending plugin (SMTP) linked to one of the hotel's mailboxes.

## Redirects: approved, switch on at launch only
The 15 redirects were approved on 24 December 2026. **None is switched on.** Importing the file switches them all on at once, so keep it for launch day.

1. Install and activate the free "Redirection" plugin, and finish its short set-up.
2. Go to Tools, Redirection, Options. Under "Default URL settings", choose "Ignore and pass all query parameters", then save. Without this, old links with tracking codes on the end (newsletters, Facebook, adverts) are missed.
3. Go to Import/Export and import `5-redirects-for-launch-day.csv`. It should report 15 created.
4. Open a few of the old addresses to check.

If Coul Champagne Sundays are still running, delete that row before importing.

**Tested on a throwaway WordPress copy with Redirection 5.10.1:** all 15 were created. 14 went to the right page, and `/test/` was marked as removed. The same was true with tracking codes added. The real pages checked still opened normally.
