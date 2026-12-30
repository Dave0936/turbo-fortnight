# Du Beau app: standing rules

Du Beau Hair & Beauty, 46 Calder Road, Bellsquarry, Livingston EH54 9AA. 01506 238700.

The spec, the file mapping and the pictures are in `dubeau-app/` at the top of the repository: `docs/SPEC.md`, `docs/MAPPING.md`, `design/screens/`. Read them before building a screen, and compare your screen with its picture afterwards.

## Never

- **Never change Doggywood.** It lives in `doggywood/` on its own branch. Don't edit, merge into or push to that branch, and don't deploy over its Worker or database (`doggywood-pet-grooming`, `doggywood`).
- **Never show a price the salon hasn't set.** Show "From £X", with "subject to consultation & application". A null price stays null; don't put in a guess, even as sample data.
- **Never let colour past the patch-test gate.** A client can book a test, ask the salon to check, choose something else, or ring. There is no skip. Asking for a check makes a request, not a confirmed visit. A reaction blocks colour and no override outranks it. Colour starts only on a result recorded as clear, or a logged override for that one visit.
- **Never let clients cancel in the app.** Cancelling is by phone only. Moving a visit is a request that the salon answers.
- **Never charge, keep or refund money without a person choosing it.** The app works out the tier and the fee. Staff pick the outcome and press the button. Letting someone off needs a reason. Every outcome is logged, and the log can't be edited or deleted.
- **Never store card numbers.** Card fields belong to the payment provider and plug into `CardSlot` in `PolicyConsent.tsx`. No provider is connected yet, so don't write words that say one is.

## Always

- **One copy of each rule.** `src/shared/patch-test.ts`, `cancellation.ts` and `phone-cancellation.ts` decide. Screens and the server both call them. If you need a new rule, add it there with a test. The website has its own copy of `patch-test.ts`, `cancellation.ts` and `contract.ts` in `dubeau/lib/salon/`, so change both together.
- **The server checks everything again.** A screen is never the only thing stopping a bad booking.
- **Europe/London for every day and time**, whatever the device says. Days are `YYYY-MM-DD`, times are minutes after midnight, money is pence. Use `calendar.ts` and `when.ts`, never the browser's own date.
- **An apprentice slot needs both people.** Show it only when the mentor is free for the checks, and say so before booking.
- **Hours, closures, prices, services, team and policy text come from the salon's settings**, not from code.
- **Keep the policy version each client agreed to.** A new version never changes an old booking.
- Use the design's own words. British English, short and plain. Use "they" for Kirsty and for anyone whose pronouns you haven't been told.
- Reuse Doggywood's parts (`Modal`, `useLoad`, `post`, `useConfirm`) and the `db-` classes in `dubeau.css` before writing new ones. Square corners, no shadows, two weights of text.

## What is sample data

Every client, booking, reference, date, duration and phone number in the designs is made up. So are the stylists Isla, Ross and Ava. Only Kirsty is real. Don't publish the others.
