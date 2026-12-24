# Phase 3: Home, Rooms, Delicious Dining, Menus

24 December 2026. Staging only. The four pages are built and published on staging. Five shared changes are waiting for approval in Divi, listed below.

## Pages
| Page | WordPress ID | State |
|---|---|---|
| Home | 141 | Published on staging. Not yet the front page. |
| Rooms | 139 | Published on staging |
| Delicious Dining | 138 | Published on staging |
| Menus | 140 | Published on staging |

## Waiting for approval in Divi
The first request timed out with no answer. The footer was checked afterwards and had not changed.

1. Footer (layout 58): add the khaki Location band.
2. Footer (layout 58): point "Menus" at the Menus page.
3. Header (layout 56): point "Rooms" and "Delicious Dining" in the menu panel at their pages.
4. Main menu: point "Rooms" and "Delicious Dining" at their pages.
5. Reading settings: make Home the front page.

Until then, those links go nowhere and the Location band is missing from every page.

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
- **Wording:** each page was compared with its spec. On Menus, 749 pieces of text match the source data, including all 147 wines. The only wording still missing is the Location band.
- **Layout:** compared with the prototype at 1440, 820 and 390px. No sideways scrolling.
- **Menu links:** the three cards on Dining and the "See our menu" button on Home point to the right tab. The Wine List card was opened by keyboard and landed on the right tab.
- **Wine list:** the Red Wines and Dessert Wines jump links stop just below the fixed bar, with the heading visible. An "About" note opens.
- **Home slider:** arrows work and it moves on by itself.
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
