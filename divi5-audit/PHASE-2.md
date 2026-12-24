# Phase 2: header, footer and menus

24 December 2026. Staging only. Built, loaded into the Theme Builder and checked in a browser. Ready for review.

## Saved on staging
- "Main menu": 20 items in the prototype's order, with dropdowns under Coul Stuff, Rooms and Offers. The links are placeholders until the pages exist.
- Global header (layout 56) and global footer (layout 58) in the Default Website Template. These two are the current versions.
- Two draft pages (32 and 34) with the first version of each, used only for the import. They are out of date and can be deleted.
- Logo and signature in the Media Library, with the prototype's alt text.
- 5 more size variables: header and footer gutter, footer top space, menu panel text, footer heading, footer small print.
- Divi's "Tablet Wide" breakpoint, turned on at 1279px. It is a site-wide setting, and only the header uses it so far.

## How it is built
| Part | Native Divi 5 |
|---|---|
| Top strip | Section with sticky position; Link and Button modules in Groups |
| Logo and Check Availability | Image and Button in a Grid group |
| Main menu, 1280px and wider | Menu module with dropdowns |
| "Menu" button, below 1280px | Group with a Dropdown module that opens on click, as wide as the screen |
| Footer | Grid group, Image, Text, Heading, Email Optin and Link modules |

No Code modules and no custom CSS. The three lines on the "Menu" button are an SVG module.

## Theme Builder
Divi's MCP could not create the first Theme Builder record on this site ("persistence failed", twice, nothing saved). The Divi Library also refused both layouts. They were loaded by hand from two import files instead, which also created the missing record. Later fixes were made directly on the live staging layouts.

## Checks
- Compared with the prototype in a browser at 1440, 1280, 1100, 820 and 390px. The header is within 1px of the prototype's height at 1440, 1280 and 390px.
- No sideways scrolling and no wrapped menu at 16 widths from 360 to 1920px.
- "Menu" button: opens and closes with a mouse click, Enter and Space, and closes on a click outside. The Escape key does not close it.
- The top strip stays in place on scroll, desktop dropdowns open on hover, and Scroll to top works.
- Header and footer wording and outside links match the prototype, apart from the newsletter fields.
- No Code modules and no custom CSS in either layout.

## Fixed after the first browser check
- Menu row height, and the size and position of the Check Availability and "Menu" buttons.
- Small Montserrat text raised to weight 500, which is what the prototype shows.
- Rounded corners and a 1px gap on the open menu panel.
- The "Menu" button could not be reached by keyboard. Its label is now a real button.

## Known differences from the prototype
- **Newsletter form:** Divi shows the fields and the Subscribe button only after a mailing service is chosen. The consent tick box is added then. Divi puts the names before the email address.
- **Keyboard outline:** Divi hides the outline that shows keyboard users where they are, across the whole site. See question 18.
- **Desktop dropdowns:** open on hover only, so keyboard users cannot reach the links inside them. See question 19.
- **Desktop dropdown spacing:** links sit 18px further in, and rows are 40px instead of 37px. Divi has no setting for either.
- **Sticky bar:** the top strip stays in place on scroll. The prototype slides in a second copy. Pet Friendly and the social links stay visible, because hiding them would leave invisible links for keyboard users.
- **Book Now in the strip:** two buttons side by side, "Book Now" and "Best Rate Guaranteed", with the same link. One Divi button cannot hold two text sizes.
- **Current page in the menu:** marked by colour only, without the khaki underline.
- **Menu button:** appears below 1280px on every page. The prototype uses 1240px on inner pages.
- **Social links:** hidden at 980px and below. The prototype hides them at 1100px.
- **Space under the logo on tablets:** 22px, as on the prototype's Home page. On its inner pages the logo touches the edge.

## Still to do
- The Home page header, which sits over the hero photo. It is built with the Home page in Phase 3.
- Real page links in the menu, the menu panel and the footer.
