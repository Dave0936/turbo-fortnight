# Questions

For `docs/questions.md` in the kit. The fallback is what I will do if there is no answer in time.

## Before Phase 1

1. **Where the two briefs differ.** The first says staging only and to stop after every phase. The second says "live WordPress site" and to stop only after the audit and before publishing. Fallback: staging only, with reviews after the design system and after the four key pages.
2. **Drafts or published on staging.** The second brief asks for drafts. The menu tool only links to published pages, the home page and news page must be published, and I cannot open drafts in a browser to compare them. Fallback: drafts, with no menu links or visual checks until pages are published on staging.
3. **Footer colour.** Charcoal `#2c2b27` as in the prototype, or deep green `#013d28` as in the design doc? Fallback: the prototype.

## Before Phase 2 (header and footer)

4. **Header strip.** Follow the prototype (no email address) or the design doc? Fallback: the prototype.
5. **Phone booking bar.** Top, as in the prototype, or bottom, as in the build plan? Fallback: the prototype.
6. **"Published by Reddishpink Media" credit.** Does it stay? Fallback: it stays.
7. **Newsletter form.** Which mailing-list service and list should it use? The form stays hidden until this is set.

## Before Phase 3 (Home, Rooms, Dining, Menus)

8. **Black Friday slide.** The offer ended on 30 November 2026. Keep or remove? Without it, "Welcome to Coul House." comes first, which is also the slide the prototype opens on. Fallback: keep it.
9. **Menus.** Editable dishes with working dietary filters, which needs a plugin such as ACF, or plain Heading and Text modules inside Tabs? Fallback: plain modules.
10. **Print button and wine search on Menus.** No simple native version. Leave out, or allow an exception?
11. **Alt text needed.** `assets/hero-whisky.jpg` on Delicious Dining. On the 404 page: `rooms-hero.jpg`, `dining-hero.jpg`, `offers-hero.jpg`, `contact-hero.jpg`.

## Later

12. **News import.** SSH or WP-CLI access to the staging site.
13. **Form emails.** Answered in Phase 6: the Contact and Hogmanay forms go to stay@coulhouse.com from launch day. Until then they go to the build team's inbox, so the hotel gets no test messages.
14. **Legal pages.** Wording for Privacy, Cookies and Terms is still to come from Coul House.
15. **Meta descriptions.** Some pages, including Menus, have none, and they need client wording.
16. **Dietary codes.** The kitchen must confirm GF, GFO, DF, DFO and each dish's tags.
17. **Larger photos.** Hero images for Dogs, Book Direct, FAQs and News.

## Raised in Phase 2

18. **Keyboard outline.** Divi hides it across the whole site, and there is no native setting to bring it back. One line of site-wide CSS would restore the prototype's khaki outline. Allow it? Fallback: left hidden, which is an accessibility problem.
19. **Desktop dropdowns by keyboard.** Divi's Menu module opens them on hover only. Fallback: make sure each main page also links to its own sub-pages.

## Raised in Phase 3

20. **Home slide alt text.** Divi's Slider has no alt text field for slide photos, so the four alt texts in the Home spec are not used there. Fallback: accept it.
21. **Site title.** Answered in Phase 6: set to "Welcome to Coul House." so page titles match the current site.
22. **Leftovers.** Can drafts 32 and 34 and Divi Library items 189 and 194 be deleted? Fallback: they stay.

## Raised in Phase 4

23. **Hogmanay programme PDF.** The Divi connection can only upload photos. Please add `assets/docs/Hogmanay-Program-2025.pdf` to the Media Library. The button says "programme for 2026" but the file is named 2025: is it the right one? Fallback: the button stays without a link.
24. **"Watch on Vimeo" on Weddings.** The spec lists this link, but the prototype only shows it in a stand-in panel after pressing play. The video now plays in the page. Is the link still wanted? Fallback: left out.
25. **Subscribe page form.** As built, it would email the site admin and not add anyone to a mailing list. It needs the service from question 7. Fallback: do not launch it as it is.
26. **"Confirm Email" on Contact and Hogmanay.** Divi does not check that the two addresses match. Keep the second box or remove it? Fallback: keep it, as in the prototype.

## Raised in Phase 5

27. **Old files on the current website.** 37 posts contain 46 links to photos, PDFs and a video in the current site's uploads folder. They are not in the kit, and the links will break when the new site takes over the address. Can the old `wp-content/uploads` folder be copied across at launch? Fallback: those links break.
28. **Yoast titles and descriptions.** To keep them, please export Posts and Pages from the current site (Tools, Export) and send the file. Fallback: Yoast's automatic titles, and no descriptions on the 256 posts.
29. **Virtual walk and tour posts.** At least five posts from 2021, such as "Coul House Hotel Virtual Tour" and "Rosemarkie Beach Virtual Walk", read as if they once held a video, but the kit has none. Is there one to add? Fallback: left as in the kit.
30. **Old posts.** Which of the older posts (past offers and events, the 2020 Covid certificate) should Google keep showing? Fallback: all stay as they are. None should be deleted without a redirect.
31. **Year tag pages.** WordPress makes a page for each year tag. Hide them from Google in Yoast? Fallback: yes, set in Phase 6.
32. **Banner photo alt text.** 18 posts without their own photo use the news banner, which has the same alt text each time. Fallback: accept it.
33. **"Previous" button.** This word is Divi's own and is not in the spec. Keep it? Fallback: keep it.

## Raised at the end of Phase 5

34. **Redirects missing from the draft.** Answered in Phase 6: the 11 drafted redirects and the 4 additions (`/welcome/`, `/location/`, `/garden/`, `/sorry/`) are approved for launch. Still to check with the hotel: are Coul Champagne Sundays still running? If so, leave that redirect out.
35. **Two news posts to trace.** The kit's notes count 258 posts on the current site, and the kit holds 256. The Yoast export in question 28 will show which two. Fallback: checked before launch.
36. **Sample Page.** WordPress's own sample page is still published on staging. Can it be deleted with the leftovers in question 22? Fallback: it stays.

## Raised in Phase 6

37. **One photo without alt text.** The main photo `2026_10_27Y0954` on Coul News has no alt text in the kit. What should it say? Fallback: left empty.
38. **Pages without a description.** Answered in Phase 6: 12 descriptions approved and loaded. Thank you and Subscribe need none, because they are hidden from Google.
39. **Pages stored without their styling.** Two Divi settings were tested and neither stops it. Who will clear the SiteGround cache after each edit, and can the fault be reported to Elegant Themes? The steps are in PHASE-6.md. Fallback: the steps are part of the handover.
40. **Spam protection on the forms.** The prototype shows none, so the Contact and Hogmanay forms have none. Once the site is public they are likely to attract spam. Divi has its own options: a small sum to answer, or a spam-protection service that needs an account and key. Which should be used? Fallback: none, as in the prototype.
41. **Visitors who ask for less motion.** The prototype stops its movement for people who set "reduce motion" on their device. The Divi build does not: on Home the slider still changes by itself and the fades still play. It would need a small custom CSS rule for the fades, and the slider's autoplay may need turning off for everyone. Should either be done? Fallback: left as it is.
