# Phase 6: search set-up and launch prep

24 December 2026. Staging only. **In progress.** No redirects are switched on.

## Broken pages: cause found, not fixed yet
Ten pages lost their header styling on staging: History, Coul Stuff, Thank you, Terms & Conditions, Book Direct, Festive & Hogmanay, Winter Offer, Subscribe, Contact Us and Weddings.

- **Cause:** after an edit, Divi rebuilds its style files. The first copy of a page made during that time can be incomplete, and SiteGround's page cache stores that copy and keeps serving it. Divi's own style files are complete, and freshly made copies of the same pages are fine.
- **Trigger this time:** very likely the automated page checks, which opened many pages at once just after the "Page not found" template was created. Real visitors could do the same after any edit.
- **Now:** clear the SiteGround cache.
- **Lasting fix to test:** turn off Divi's "Static CSS File Generation", so each page carries its own styles. Needs approval. Not tested yet.

## Prepared
- **"Page not found" page:** template 1503 exists but is empty and not in use. Its design is ready as an import file.
- **Search titles and descriptions:** an import file adds the current site's titles and descriptions, word for word, to 15 pages, and hides Thank you and Subscribe from Google. Tried on a throwaway WordPress holding the same 284 pages and posts: 17 pages changed as intended, nothing else changed and nothing was added. Import it once only, because a second import would add the fields again.
- **Pages without a custom title:** Yoast makes "Page name - Site title". With the site title set to "Welcome to Coul House." these match the current site. The first approval request for the site title timed out, so it is still "My WordPress".
- **Redirects:** 11 from the draft plus 4 additions (question 34), ready for approval.

## Checked
All 27 pages, one category page and one article, at 1440, 820 and 390px:
- no script errors and no missing files
- one main heading on every page
- one photo without alt text (question 37)
- sideways scrolling on Cookie Policy and Activities at 390px. It was gone when they were loaded again, so it was probably the same style fault.

This check did not notice the missing header styles. A separate check for them has been added, and the full pass has to be run again after the fix.

## Page speed
- **The page jumps while loading.** The header appears unstyled for about a second, then snaps into place, because Divi puts the header styles at the end of the page. To be measured again after the style change.
- **Fonts:** about 440 KB a page.
- **Heaviest pages on first load:** Coul News 4.7 MB, Home 3.2 MB and Dogs are Welcome 3.1 MB on desktop.

## Still to do
- Load the two import files, approve the site title and test the style change
- Yoast settings: hide tag and author pages, add the hotel's name and logo
- Forms: inboxes and mailing service (questions 7, 13, 25 and 26), then a delivery test
- Smaller photos on the heaviest pages
- Final pass against the screenshots, then the handover summary
