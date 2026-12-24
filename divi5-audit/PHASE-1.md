# Phase 1: design system results

24 December 2026. Staging only. Nothing published.

## Saved on staging
- 57 design variables: 22 colours, 4 fonts, 31 sizes, spaces and widths. Read back and compared with the prototype values. Divi's own 5 colours and 2 fonts are unchanged.
- All 39 presets, listed below. Divi also adds one empty default per module type, such as "Heading Preset 1".
- 4 photos in the Media Library, with the alt text from the page specs.
- "Style guide" page, saved as a draft (id 8). Its modules use all 39 presets.
- "Discourage search engines" is on.

37 of the presets were loaded from an import file in the Visual Builder, because the Divi MCP refuses variables, and typed `clamp()` sizes, when it creates presets.

## Presets
| Module | Presets |
|---|---|
| Heading | Hero H1, Hero H1 Offers, Hero H1 Legal, H2, H2 on dark, H2 Home centred, H2 beside photo, H2 Rooms, H3, Card title |
| Text | Body, Body small, Body on dark, Script eyebrow, Script eyebrow on dark, Script eyebrow Home, Label, Lead line, Lead line on dark |
| Button | Primary, Secondary, On photo, Khaki, Khaki outline |
| Section | White, Cream, Menu cream, Deep green, Primary green, Khaki, Photo hero |
| Row | Wide 1320, Text 1120, Narrow 820 |
| Image | Card photo 3:2, Photo 4:3 |
| Group, Accordion, Tabs | One each |

## Differences from the kit
- Button padding is 16px by 30px, as on most prototype buttons. The kit says 17px by 34px.
- Accordion lines are a 1px box shadow and the active tab is an underline, because the MCP only accepts borders on all four sides.
- The accordion's round plus icon is a plain Divi icon.
- "Start closed" is set on each accordion. Divi does not allow it in a preset.
- Font weights, line heights and letter spacing are typed into the presets.

## Checks
- All 39 presets pass Divi's own field rules, with no hard-coded hex colours. The two flourish graphics on the page carry their own colours, `#ffffff` and `#b6af80`.
- After the import, all 39 presets on staging are identical to the file.
- The saved page has the same 90 blocks as the file, in the same order. Divi added image sizes to 4 photos and its empty default to 5 groups.
- The look of the page was approved by eye in the Visual Builder. It has not been compared with the prototype in a browser by script, because drafts need a login.
