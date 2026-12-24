# Phase 6: search set-up and launch prep

24 December 2026. Staging only. **In progress.** No redirects are switched on.

## Done
- **"Page not found" page:** in use (template 1503, body 1504). It matches the reference on desktop and phone, and the address returns a proper 404 status.
- **Search titles:** the 22 pages that keep their address match the current site's titles word for word. The other 5 (Menus, Subscribe, Privacy, Cookies, Terms) are not on the current site's list and follow the same pattern.
- **Search descriptions:** 13 carried over word for word, and 12 new ones approved by the client. Thank you and Subscribe have none, because they are set to stay out of Google.
- **Site title:** "Welcome to Coul House." With Yoast's "Page name - Site title" pattern, the other pages match the current site's titles.
- **Subscribe page:** the space under the form button was 19px short. Fixed on all sizes.
- **Divi's "Critical CSS" is off.** FAQs dropped from about 415 KB to about 200 KB of page code.

## Pages losing their styling: what happens and what to do
Ten pages lost their header styling during testing.

- **Cause:** after an edit, Divi rebuilds its style files the next time each page is opened. If several people open pages in that same moment, some get an incomplete copy, and SiteGround's page cache can store that copy and keep serving it.
- **Tested:** 5 of 18 simultaneous first visits were incomplete. Once the style files existed, 18 of 18 were complete.
- **Settings that did not help:** Divi's "Static CSS File Generation" (tested off, now back on) and "Critical CSS".
- **What works:** after editing, open the changed page once, wait for it to load, then click "Purge SG Cache" in the top admin bar. A change to the header, footer, a template, a preset or a design variable affects every page, and so does a WordPress import. After one of those, open the main pages one at a time before purging.
- **For launch:** do this as the last step. The fault looks like Divi's, so it is worth reporting to Elegant Themes with the test above. WordPress, Divi and the plugins were all up to date when checked.

## Page speed
- **The page jump while loading** comes from the same first copies. Copies made after the style files exist do not jump on phones (Home, Rooms and Dogs measured 0.00).
- **Coul News** still jumps, because Divi builds its styles differently for that page. No native setting found yet.
- **Desktop, first visit only:** the menu takes two lines until its font loads, then drops to one. It moves the page by 44px.
- **Fonts:** about 440 KB a page before the change to Critical CSS. To be measured again.
- **Heaviest pages on first load:** Coul News 4.5 MB, Home 3.1 MB and Dogs are Welcome 3.0 MB on desktop. Most of it is photos.

## Final pass
All 27 pages at 1440, 820 and 390px, compared with the reference:
- no script errors, missing files or sideways scrolling, and one main heading on every page
- one photo without alt text (question 37)
- **Footer:** about 180px shorter on desktop, because the newsletter form needs a mailing service (question 7)
- **Rooms:** longer on phones, because the reference pictures used stand-in fonts
- **Dogs:** shorter on tablets, because the gallery is four across (noted in Phase 4)
- **Coul News:** longer, because it shows 24 posts at a time

## Prepared, waiting for approval
- **Redirects:** all 15 approved on 24 December 2026 and tested on a throwaway copy. They stay off until launch. Steps are in HANDOVER.md.

## Still to do
- Yoast settings: hide tag and author pages, add the hotel's name and logo
- Forms: Contact and Hogmanay send to the build team's inbox until launch, then stay@coulhouse.com. They open the Thank you page afterwards. Messages from both forms arrived in a test on 24 December 2026. Both now have Divi's small sum as spam protection, in the site's body font. It fits on one line down to 360px phones; at 320px it sits above its box. Still needed: a mailing service for the newsletter and Subscribe (questions 7 and 25)
- Photos on the heaviest pages:
  - Done: the Coul News cards now use the 768px copies (Thumbnail Size "Medium large"). The page's photos went from 4.2 MB to 3.4 MB.
  - WebP: switched on in Speed Optimizer on 24 December 2026, but nearly an hour later none of the 34 photos sampled (of 590) had been converted, and the heaviest pages still load JPEGs. The conversion is a background job on the hosting, and SiteGround support may need to restart it. A trial on 13 of the heaviest photos saved between 8% and 26%, depending on quality.
  - Dogs and Home: Divi chooses photos by screen width, not by the space they fill, so small photos load larger copies than they need. WordPress's own right-sizing is off on this site. In a simulation it cut the Dogs photos from 2.7 MB to 1.1 MB on a standard computer screen, with no change on phones. Not confirmed: whether Divi's "Enable Responsive Images" option brings it back when switched off.
- Finish the handover summary (HANDOVER.md, draft)
