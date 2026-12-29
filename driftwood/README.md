# Driftwood

Landing page for Driftwood Off-Grid Cabins. Vite, GSAP, Lenis and a small WebGL mist layer. Design research is in [RESEARCH.md](./RESEARCH.md).

```bash
npm install
npm run dev
```

`npm run build` writes a static site to `dist/` that can be served from any folder.

## Before launch

- `src/availability.js` holds sample data. Replace `isBooked()` with the real reservation lookup.
- The request and waitlist forms check their fields but send nothing. Connect them in the submit handler in `src/booking.js`, then remove the preview note in `index.html`.
- "Press" in the footer needs a destination.
