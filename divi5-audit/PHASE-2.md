# Phase 2: header, footer and menus

24 December 2026. Staging only. Built, but not yet loaded into the Theme Builder.

## Saved on staging
- "Main menu": 20 items in the prototype's order, with dropdowns under Coul Stuff, Rooms and Offers. The links are placeholders until the pages exist.
- Two draft pages holding the finished header (57 modules) and footer (26 modules).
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
Divi's MCP could not create the first Theme Builder record on this site ("persistence failed", twice, nothing saved). The Divi Library also refused both layouts. They are loaded by hand from two import files instead.

## Checks
- Every setting passes Divi's own field rules. Both saved drafts are identical to what was sent.
- Header and footer wording and outside links match the prototype, apart from the newsletter fields.
- Not checked: how either looks or behaves in a browser. That needs them in the Theme Builder.

## Known differences from the prototype
- **Newsletter form:** Divi shows the fields and the Subscribe button only after a mailing service is chosen. The consent tick box is added then. Divi puts the names before the email address.
- **Sticky bar:** the top strip stays in place on scroll. The prototype slides in a second copy. Pet Friendly and the social links stay visible, because hiding them would leave invisible links for keyboard users.
- **Book Now in the strip:** two buttons side by side, "Book Now" and "Best Rate Guaranteed", with the same link. One Divi button cannot hold two text sizes.
- **Current page in the menu:** marked by colour only, without the khaki underline.
- **Menu button:** appears below 1280px on every page. The prototype uses 1240px on inner pages.
- **Social links:** hidden at 980px and below. The prototype hides them at 1100px.
- **Space under the logo on tablets:** 22px, as on the prototype's Home page. On its inner pages the logo touches the edge.

## Still to do
- The Home page header, which sits over the hero photo. It is built with the Home page in Phase 3.
- Real page links in the menu, the menu panel and the footer.
