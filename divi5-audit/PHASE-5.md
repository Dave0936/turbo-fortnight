# Phase 5: news

24 December 2026. Staging only. The posts, the Coul News page, the article template and the category template are all in use. Ready for review.

## Done
- **256 posts** published through the Divi connection, each with its original address, date, words, links, categories, main photo and photos in the text. No author shown, comments closed. All 256 were read back from the live staging pages and compared with the kit: no differences.
- **437 photos** uploaded once each, with the kit's alt text.
- **Coul News** (`/coulnews/`, page 979): hero, latest post, category buttons, Year filter, card grid (24 a page) and paging. New posts appear by themselves.
- **Year filter:** Divi cannot filter posts by the year of their date, so each post is tagged with its year (2017 to 2026), as agreed. The number of posts shown for each year matches the kit.
- **Links:** "Coul News" in the main menu and in the phone and tablet menu now opens the page.
- **Theme Builder:** "News article" (1376) is used for all posts and "News category" (1494) for all category pages. Both share the site header and footer. The designs were loaded by hand from two import files, because Divi's connection cannot create a new template body on this site.

## Checks
- **10 articles compared with the prototype** at 1440, 820 and 390px (posts 1, 3, 6, 30, 44, 91, 98, 137, 214 and 256). The space between every block matches, apart from 6px around small photos.
- **All 256 articles at 390px:** no touching text, no sideways scrolling, one main heading each, no author shown.
- **Category pages:** the posts add up to the kit's numbers (23, 20 and 4). The Year filter and paging work.
- **Menu:** "Coul News" opens the page from the desktop, tablet and phone menus.

## Fixed after the templates went on
- Spacing in the articles. Divi removes the space under the last paragraph and uses tighter lines, so a button could touch the text above it.
- Photos made some articles wider than the screen.
- Long web addresses in six articles ran off the edge on phones.

## To solve before launch
**Articles that lose their styling.** If two people open a page in the same moment while Divi is building its style file, Divi can keep a broken copy, and the page stays unstyled until the style cache is cleared. It happened to 3 of the 256 articles during testing. The cache was cleared and all 256 were opened again and checked. Divi rebuilds these files after most edits, so this needs a lasting fix with the hosting and caching set-up in Phase 6. One option to test is turning off Divi's "Static CSS File Generation".

## Custom CSS (agreed)
Article template only, in two places: button colours and the cream panel behind quotes on the article module, and the space between paragraphs, headings, photos, quotes, lists and buttons on the section around it. Divi's article module has no settings for these. Colours and fonts use the design variables.

## Writing a new post
1. Posts → Add New. Write it with normal WordPress blocks and set a featured image.
2. Tick a category if one fits.
3. Add the year as a tag, for example 2027. Without it the post does not show under Year.

## Known differences from the prototype
- **"Showing 13 of 256 posts":** left out. Divi has no post count.
- **Show more posts:** opens the next page of posts instead of adding them below. Pages after the first also have Divi's own "Previous" button.
- **Year list:** runs from 2017 to 2026. The prototype starts with the newest, and Divi has no setting for the order.
- **Latest post:** also appears as the first card in the grid. Leaving it out of the grid would also drop a post from each filtered year.
- **Category pages:** show 10 posts at a time, and Coul News shows 24. The connection cannot change this in a Theme Builder design. By hand: Theme Builder, News category, edit the body, select the card, Loop, set the number of posts to 24.
- **Small ornaments:** the prototype has a green flourish between some paragraphs. The kit's post content does not include them, so they are not in the posts.
- **List bullets and photo captions:** use the text colour instead of khaki and grey.
- **Category buttons:** open the category's own page, for example `/category/festivals/`, instead of filtering in place.
- **Under each article:** the three newest other posts. The prototype shows the next three older ones.
- **18 posts have no main photo in the kit.** They use the news banner photo, as in the prototype.
