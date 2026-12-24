# Phase 5: news

24 December 2026. Staging only. The posts and the Coul News page are done. The article and category templates are designed and waiting to be imported in the Theme Builder.

## Done
- **256 posts** published through the Divi connection, each with its original address, date, words, links, categories, main photo and photos in the text. No author shown, comments closed. All 256 were read back from the live staging pages and compared with the kit: no differences.
- **437 photos** uploaded once each, with the kit's alt text.
- **Coul News** (`/coulnews/`, page 979): hero, latest post, category buttons, Year filter, card grid (24 a page) and paging. New posts appear by themselves.
- **Year filter:** Divi cannot filter posts by the year of their date, so each post is tagged with its year (2017 to 2026), as agreed. The number of posts shown for each year matches the kit.
- **Links:** "Coul News" in the main menu and in the phone and tablet menu now opens the page.
- **Theme Builder:** two template records, "News article" (1376) and "News category" (1494). Both share the site header and footer. Neither is assigned to anything yet.

## Waiting
Divi's connection cannot create a new template body on this site ("persistence failed", as in Phase 2), so the two designs are loaded by hand from import files. After that:
1. Assign "News article" to all posts and "News category" to the category pages.
2. Compare 10 articles with the prototype on desktop, tablet and phone.
3. Test the category buttons, the Year filter and paging on the category pages.

Until then articles open in Divi's plain default layout, and so do the category pages.

## Custom CSS (agreed)
One small rule on the article template only: button colours inside articles, the space around headings, and the cream panel behind quotes. Divi's article module has no settings for these. Colours, fonts and sizes use the design variables.

## Writing a new post
1. Posts → Add New. Write it with normal WordPress blocks and set a featured image.
2. Tick a category if one fits.
3. Add the year as a tag, for example 2027. Without it the post does not show under Year.

## Known differences from the prototype
- **"Showing 13 of 256 posts":** left out. Divi has no post count.
- **Show more posts:** opens the next page of posts instead of adding them below. Pages after the first also have Divi's own "Previous" button.
- **Year list:** runs from 2017 to 2026. The prototype starts with the newest, and Divi has no setting for the order.
- **Latest post:** also appears as the first card in the grid. Leaving it out of the grid would also drop a post from each filtered year.
- **Category buttons:** open the category's own page, for example `/category/festivals/`, instead of filtering in place.
- **Under each article:** the three newest other posts. The prototype shows the next three older ones.
- **18 posts have no main photo in the kit.** They use the news banner photo, as in the prototype.
