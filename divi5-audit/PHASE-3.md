# Phase 3: Home, Rooms, Delicious Dining, Menus

24 December 2026. Staging only. The four pages are built and published on staging. Ready for review.

## Pages
| Page | WordPress ID | State |
|---|---|---|
| Home | 141 | Published on staging, set as the front page |
| Rooms | 139 | Published on staging |
| Delicious Dining | 138 | Published on staging |
| Menus | 140 | Published on staging |

## Shared changes, approved and saved
1. Footer (layout 58): khaki Location band added.
2. Footer (layout 58): "Menus" opens the Menus page.
3. Header (layout 56): "Rooms" and "Delicious Dining" in the menu panel open their pages.
4. Main menu: "Rooms" and "Delicious Dining" open their pages.
5. Reading settings: Home is the front page. `/home/` redirects to it.

The other header, menu and footer links stay as placeholders until their pages exist.

## How it is built
Native Divi 5 modules, with no Code modules and no custom CSS.

| Part | Native Divi 5 |
|---|---|
| Home hero | Slider, 4 slides, plays by itself |
| Photo heroes | Image behind a Group, with scroll motion |
| Room galleries | Group Carousel, one per room |
| Menus | Tabs. One row per dish or wine, in Heading and Text modules |
| Wine "About" notes | Native open and close toggles |

## Checks
- **Wording:** each page was compared with its spec. On Menus, 749 pieces of text match the source data, including all 147 wines. The only wording not used is the alt text for the Home slides, explained below.
- **Layout:** compared with the prototype at 1440, 820 and 390px. No sideways scrolling.
- **Menu links:** the three cards on Dining and the "See our menu" button on Home point to the right tab. The Wine List card was opened by keyboard and landed on the right tab.
- **Wine list:** the Red Wines and Dessert Wines jump links stop just below the fixed bar, with the heading visible. An "About" note opens.
- **Home slider:** arrows work and it moves on by itself.
- **Location band:** shows once on all four pages, at the same height as the prototype to within 3px at 1440, 820 and 390px.
- **New links:** clicked in the main menu, the phone menu panel and the footer. Each opens the right page, and the current page is marked in the main menu.
- **Search engines** are still told not to index staging.
- **Booking and voucher links** are as written in the specs.

## Known differences from the prototype
**Home**
- The slider starts on "Welcome", the slide the prototype opens on. The order is Welcome, Gift Voucher, Cuisine, Black Friday.
- Round dots instead of lines. Arrows appear on hover, without the outlined squares.
- Slide photos do not zoom, and Divi has no alt text field for them. The four alt texts in the spec are not used there.
- "Experience the extreme beauty…" is its own line of text, not part of the heading.

**Rooms**
- Photos are slightly narrower and do not stay in place on scroll. Dots are round.
- "Room Facilities:" sits on its own line.
- "Read more" opens below its label, and the label does not change to "Show less".

**Menus**
- The print buttons, dietary filter, wine search and "All wines" chip are left out. See question 10.
- The two festive menus share one tab, with links to jump to each.
- Tabs stack in a list on phones, and the section links do not stay in place on scroll.
- Tab addresses look like `/menus/#our-menus|3`, not `/menus/a-la-carte`.

## Worth knowing
- **Menus is a very large page.** It has about 1,600 modules, because each wine and dish is several modules. It loaded in under 4 seconds in testing, but editing it in the Visual Builder is likely to be slow. An editable list of dishes and wines would be easier to look after. See question 9.
- **Wine rows** take colours and fonts from Design Variables but are not linked to presets, because Divi would not save a page that size in one go. A preset change will not reach them.
- **Four presets hold fixed values** instead of variables: Menu dish row, Menu dish size, Full line and Dotted leader line. Divi's MCP would not create presets that contain variables.
- **Browser tab titles** end in "My WordPress", and the SEO titles and meta descriptions are not set yet.

## Left over on staging
Nothing uses these. They have not been deleted.
- Drafts 32 and 34, the first header and footer. They also hold test content.
- Divi Library items 189 and 194, two test copies of the festive menu.

## Changed after review: Home slider arrows
Requested by the client: a round khaki circle with a white arrow. Divi's Slider only has settings for arrow colour and on or off, so the circle is a small custom CSS rule on this one slider, agreed first. The gold is the khaki design variable, set in the module's own arrow colour. The arrows now stay visible, as in the prototype. On phones they sit at the bottom, level with the dots.

Checked at 1440, 820 and 390px on all four slides: the arrows work, do not touch any text and cause no sideways scrolling.
