# Driftwood, second direction

Landing page for Driftwood off-grid cabins. Same photographs and copy as `../driftwood`, different concept: see [RESEARCH.md](RESEARCH.md).

```bash
npm install
```
```bash
npm run dev
```
```bash
npm run build
```

`dist/` is a static folder that works from any address or subfolder.

## Where things are

- `index.html`: all copy
- `src/main.js`: scroll scenes, sign, slider, cursor
- `src/booking.js`: nights, form, validation
- `src/availability.js`: **sample** booked nights
- `src/style.css`: colours are the `[data-theme]` rules at the top

## Before launch

- Replace `src/availability.js` with real availability, and connect the request form. Today it checks the fields and says plainly that nothing has been sent.
- Copy says four cabins; three are described.
- "Press" in the footer has no page to open yet, so it is plain text.
- The utility yard photograph shows concrete blocks beside the "Zero concrete foundation footprints" copy.
- Make the `og:image` address absolute once the domain is known.

## Without motion or JavaScript

With reduced motion on, or JavaScript off, the page becomes an ordinary document: whole photographs, all text visible. The calendar needs JavaScript and says so. Phones held sideways also get the unpinned layout.
