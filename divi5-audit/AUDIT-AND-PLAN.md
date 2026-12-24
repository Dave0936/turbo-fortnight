# Coul House on Divi 5: audit and build plan

24 December 2026. Read-only audit. Nothing has been written to WordPress.

"Measured" means taken from the prototype running in a browser with its real fonts, at 1440, 820 and 390px. "Design doc" means `design/design-system.md` in the kit.

## 1. The staging site

| Item | Found |
|---|---|
| Address | The staging install, in a subfolder (not the live Coul House site). Address left out because this repository is public |
| Theme | Divi |
| Permalinks | Post name, as the kit asks |
| Pages | Sample Page (published), Privacy Policy (draft, id 3, can be reused) |
| Posts, media, menus, presets, Theme Builder templates | None |
| Variables | Divi's 5 default colours and 2 default fonts only |
| Breakpoints | Phone 767px, Tablet 980px, Desktop. Four more exist but are off |
| Search engines | **Not discouraged**, so Google can index the staging site |

## 2. Design tokens

### Colours
The 13 colours in the design doc are all used. These are also used by the prototype but are missing from the doc:

| Colour | Where |
|---|---|
| `#2c2b27` | **Footer background.** The design doc says deep green `#013d28` |
| `#16211b` | Behind hero photos, before the overlay |
| `#e4e0c9`, `#e9e6d6`, `#d9d5c3`, `#d8d3b0` | Light text and links on green and on the footer |
| `#9d998a`, `#b4b09d` | Small print and form labels in the footer |
| `#013326` | Link hover |

### Type (measured, desktop to phone)

| Style | Font | Desktop | 820px | 390px |
|---|---|---|---|---|
| Hero H1, inner pages | Fanwood Text 400 | 84px (80 on offers, 76 on Dogs) | 49px | 44px |
| Hero heading, Home | Fanwood Text 400 | 70px | | 38px |
| H2, inner pages | Fanwood Text 400 | 50px (46 on Rooms) | 32px (30 on Rooms) | 32px |
| H2, Home | Fanwood Text 400 | 52px centred, 46px beside photos | | 34px, 32px |
| Script eyebrow | Pinyon Script | 38px (34 on Home) | 28px | 28px (34 on Home) |
| Body | Noto Serif 400 | 17px, line height **1.75** (doc says 1.7) | 17px | 17px |
| Buttons, labels | Montserrat 600 | 11.5px, .18em, uppercase | same | same |

### Space and shape

| Token | Value |
|---|---|
| Content width | **1320px** for wide sections and 1080 to 1120px for text sections (doc says 1200px) |
| Section padding | 112px desktop, 72px phone on Home (124px on two Home sections) |
| Corners | Square. Only small dots and round icons are circular |
| Shadows | Sticky booking bar and menu dropdowns; a few cards |
| Gradients | Hero photo overlays |

### Presets to add to the kit's list
- Sections: **khaki band** `#b6af80` (Home, Dining, Offers) and **primary green band** `#024d32` (most pages). The kit lists only deep green.
- Buttons: **khaki solid** (Book Now, Subscribe) and **khaki outline** (Check Availability).

## 3. Responsive map

| Part | Desktop | Tablet | Phone | Divi method |
|---|---|---|---|---|
| Main menu | Full menu from 1280px on Home, 1240px on other pages | Menu button | Menu button | See issue 5 below |
| Top strip | Phone, "We're Pet Friendly", socials, Book Now | Socials hidden below 1100px | Phone and Book Now only | Disable-on per breakpoint |
| Logo | Centred, 170 to 214px wide | Centred | Left, 128px wide | Alignment and width per breakpoint |
| Photo beside text | 2 columns | Stacks when space runs out | Stacked | Flex direction per breakpoint |
| Card grids | 3 to 4 columns | 2 to 3 | 1 | Grid row; columns fit the space available |
| Home photo strips | 4 across, 3 across | Wrap | 1 across | Grid row |
| Home slider | 756px high, arrows | 756px | About 560px, no arrows | Height per breakpoint. Hiding arrows on phones is to be tested |
| Side contents list (Privacy, Cookies, Terms) | Sticky beside the text | Moves above the text below 900px | Above | Sticky position, off on tablet |
| Type | Fluid | Fluid | Fluid | `clamp()` in number variables, which the MCP accepts |

## 4. Motion map

| Prototype | Native Divi | Match |
|---|---|---|
| Blocks fade up 20px on inner pages, 32px on Home | Entrance animation: Slide up with fade, 0.9s to 1.3s | Close |
| Cards appear one after another | Same, with a delay of about 0.1s per card | Close |
| Hero heading rises, then the lines follow | Entrance animation with delays | Close |
| Landscape photo parallax on Home | Section background parallax | Close |
| Sticky booking bar slides down on scroll | Sticky position on its own section | Close. The slide-in is to be tested |
| Button, card and link hovers | Hover state with transition | Exact |
| Home slider changes every 6.5s | Slider autoplay at 6.5s | Exact |
| Hero photo settles from a slow zoom (inner pages) | Zoom animation on the photo | Approximate |
| Slow zoom inside each Home slide | None in the Slider module | **Cannot match.** Photo stays still |
| Flourishes draw outward from the centre | None (needs a clip-path) | **Cannot match.** Fade in instead |
| No motion for visitors who ask for reduced motion | No native option found | **Not matched.** Checked on Home: the slider and fades still play (question 41) |

## 5. Issues found

### Things the Divi MCP cannot do natively
1. **Approval panel.** Changing existing presets or variables, editing menus after they are made, and saving Theme Builder templates and site settings all need Divi's approval pop-up. The connection in this session cannot show it. Creating variables, presets and menus, uploading images and building drafts do not need it.
2. **Presets with variables.** The MCP creates presets with fixed values only, so a preset would hold `#024d32` and not the "Primary green" variable. I would test workarounds first. If they fail, the variables are attached to each preset by hand in the Visual Builder.
3. **Post Filter.** The MCP cannot choose which list a filter controls, or which taxonomy it uses. This is a short manual step in the Visual Builder for News, and for Menus if they are filterable.
4. **Dish and Wine content types.** The MCP cannot register these. They need a plugin such as ACF, or plain Heading and Text modules.
5. **Main menu width.** Divi switches to a menu button at 980px; the prototype does so at 1240 to 1280px. Ten menu items will not fit in between. The likely answer is an extra breakpoint for the header only, tested in the header phase.
6. **SVG files.** The upload tool takes JPG, PNG and WebP only. The 23 SVG icons and ornaments go into Divi's own SVG module, so no Code module is needed.
7. **PDFs and video files.** The upload tool does not take them. One PDF is linked in the page specs (`Hogmanay-Program-2025.pdf`) and needs a manual upload.
8. **Forms.** Recipient, fields and layout can be set. Email delivery and spam protection cannot. There is no native check that "Enter Email" and "Confirm Email" match. The newsletter form needs a mailing-list account chosen in the Visual Builder.
9. **SEO titles and descriptions.** These need an SEO plugin and WP-CLI.
10. **Menus page extras.** The print button and wine search have no native equivalent outside a filterable list. Links straight to a tab, such as `/menus/#festive`, are to be tested.

### Problems in the kit
11. **The reference screenshots use the wrong fonts.** All seven I sampled were taken without Fanwood Text, Noto Serif and Pinyon Script, so script eyebrows appear as plain serif and lines break differently. I would retake all 58 from the prototype before comparing anything.
12. **Header strip.** The design doc lists `stay@coulhouse.com` and 01997 421 487. The prototype has no email there and shows "+44(0) 1997 421 487", "We're Pet Friendly" and social links.
13. **Phone booking bar.** The build plan says bottom of the screen. The prototype puts it at the top.
14. **Unfilled values in three specs.** Rooms, Menus and Coul News contain placeholders such as `{{ season }}`. The real values are in the prototype and the menu data.
15. **Missing alt text.** Five images: one on Delicious Dining, four on the 404 page.
16. **Links on staging.** The site sits in a subfolder, so a link to `/rooms/` would go to the wrong place. Page links set through Divi avoid this and survive the move to live. The news posts hold 191 links of this kind, and 114 that point at the live site.
17. **Small hero photos.** These will look soft at full width: Dogs (640px), Book Direct (900px), FAQs and News (1000px).

## 6. Media checklist

- Nothing is missing. Every image named in the page specs is in the kit.
- Page specs use 172 files: 151 JPG, 19 SVG, 1 PNG, 1 PDF. The design also uses the logo, signature, favicon, three flourishes and the hero divider.
- The news uses 437 images, uploaded by the import script.
- Wanted from the client if available: a vector logo, a high-resolution signature, and larger hero photos (item 17).

## 7. Plan for Phase 0 and Phase 1

### Phase 0: set-up

| Step | Tool |
|---|---|
| Discourage search engines on staging | `divi-update-site-settings` (approval) |
| Test the four fonts | Font variables in step 1 of Phase 1; `divi-prepare-asset-import` if Divi lacks one |
| Upload images as each page needs them, with alt text from the specs | `divi-upload-media` |
| Retake the 58 reference screenshots with the right fonts | Local browser, not WordPress |

### Phase 1: design system

| Step | Tool | Approval pop-up? |
|---|---|---|
| 1. Colours, 4 fonts, fluid type sizes, spacing and widths | `divi-prepare-variable-change`, `divi-apply-variable-change` | No, for new ones |
| 2. Test one preset that uses a variable, and settle issue 2 | `divi-create-post` (draft), `divi-add-modules`, `divi-prepare-preset-style-creation` | Yes |
| 3. Presets: headings, eyebrow, body, label, buttons, sections, image card, accordion, tabs | `divi-prepare-preset-change`, `divi-apply-preset-change` | No, for new ones |
| 4. Draft Style guide page showing every preset | `divi-list-structures`, `divi-add-modules`, `divi-apply-preset-assignment` | No, on drafts |
| 5. Read everything back, compare with the prototype, stop for review | `divi-global-variables`, `divi-presets`, `divi-get-page-tree` | No |

The Theme Builder is not touched in Phase 1. Phase 2 uses `divi-prepare-template-change` and `divi-apply-template-change` for the header and footer, which need the approval pop-up, and `divi-prepare-menu-change` and `divi-apply-menu-change` for the menu.

`SECTION-MAP.md` lists every section of all 28 pages with its modules. `questions.md` lists what needs an answer.
