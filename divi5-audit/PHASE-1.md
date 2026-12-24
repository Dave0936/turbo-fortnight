# Phase 1: design system results

24 December 2026. Staging only. Nothing published.

## Saved on staging
- 57 design variables: 22 colours, 4 fonts, 31 sizes, spaces and widths. Read back and compared with the prototype values. Divi's own 5 colours and 2 fonts are unchanged.
- 2 presets that need no variables: Coul Card photo 3:2, Coul Photo 4:3. Divi also adds an empty default, "Image Preset 1".
- 4 photos in the Media Library, with the alt text from the page specs.
- "Style guide" page, saved as a draft (id 8). It shows all 39 styles, using variables.

## Not on staging yet
- The other 37 presets. The Divi MCP refuses variables, and typed `clamp()` sizes, when it creates presets. They are in an import file instead, to be loaded in the Visual Builder.
- Hiding the site from search engines. It needs Divi's approval pop-up, or a tick in Settings, Reading.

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
- All 39 presets pass Divi's own field rules, with no hard-coded hex colours.
- The import file gives every module the same styling as the saved draft: 0 differences in 89 blocks.
- Not checked: how the page looks in a browser, and the import itself.
