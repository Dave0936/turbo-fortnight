# Du Beau app: the hand-over folder

Everything needed to turn the Doggywood grooming app into the Du Beau booking app. This folder isn't an app by itself. You lay it over a fresh copy of Doggywood, and Doggywood is left alone.

| Here | What it is |
|---|---|
| `design/` | A picture of every screen, and the markup behind each one |
| `docs/SPEC.md` | What each screen shows and does, with its empty, loading and error states |
| `docs/MAPPING.md` | Which Doggywood files to keep, change, drop or add, and the data and server work |
| `CLAUDE.md` | Standing rules for whoever builds it |
| `src/shared/` | The rules for patch tests and cancellations, and the contract the website also uses |
| `src/web/` | The new look, the icons, and three finished parts: patch-test gate, policy consent, cancellation drawer |
| `public/` | Fonts with their licences, wordmark and round crest, home-screen icons. The crest is redrawn from a small image, so swap in the salon's own file when you have it |
| `tests/` | Tests for the rules and the three parts |
| `reskin.patch` | Small edits to Doggywood's own files: name, address, phone, logos, page title, `DB-` references, a Worker and database of its own, and a fixed clock for one test file whose dates would have run out in January 2027 |

## Start here

Open a new Claude Code session on `Dave0936/turbo-fortnight` and paste this:

```text
Build the Du Beau booking app from my Doggywood grooming app.

Everything is in the repository Dave0936/turbo-fortnight:
- Doggywood is in doggywood/ on the branch claude/determined-babbage-m886oz. Never change it.
- The designs, spec, rules and starter code are in dubeau-app/ on claude/vibrant-knuth-kuoq06.

1. Follow the commands under "The commands" in dubeau-app/README.md (on claude/vibrant-knuth-kuoq06). They copy Doggywood into a new folder, dubeau-booking/, on a new branch, and lay the Du Beau files over it. If you've been given a branch name to work on, use it in place of claude/du-beau-app.
2. Read dubeau-app/CLAUDE.md, dubeau-app/docs/SPEC.md and dubeau-app/docs/MAPPING.md in full.
3. Run the app, show me pictures of one client screen and one salon screen in the new look, commit, and stop.
4. When I say go, do the build order in dubeau-app/README.md one stage at a time. For each stage: build it, run the type check, tests and build, open the screens at 390 and 1440 wide, and compare them with the pictures in dubeau-app/design/screens. Fix what doesn't match. Then commit, show me the pictures, tell me what still isn't done, and stop until I reply.

Don't deploy anything. Prices are only ever "From £X" until I give you real ones. Ask me when the spec leaves something for the salon to decide.
```

### The commands

Run these from the top of the repository. The first two get both branches and start a new one.

```bash
git fetch origin +claude/vibrant-knuth-kuoq06:refs/remotes/origin/claude/vibrant-knuth-kuoq06 +claude/determined-babbage-m886oz:refs/remotes/origin/claude/determined-babbage-m886oz
```

```bash
git switch --no-track -c claude/du-beau-app origin/claude/vibrant-knuth-kuoq06
```

Copy Doggywood out of its branch into a new folder, then lay the Du Beau files over it.

```bash
mkdir dubeau-booking && git archive origin/claude/determined-babbage-m886oz:doggywood | tar -x -C dubeau-booking
```

```bash
cp -R dubeau-app/src dubeau-app/public dubeau-app/tests dubeau-app/CLAUDE.md dubeau-booking/
```

```bash
git apply --directory=dubeau-booking dubeau-app/reskin.patch
```

Install, check and run. `.dev.vars` keeps it on sample data in memory, with no accounts needed.

```bash
cd dubeau-booking && cp .dev.vars.example .dev.vars && npm ci
```

```bash
npm run typecheck && npm test && npm run build
```

```bash
npm run dev
```

It opens on `http://localhost:5173`. Use **Try the demo** to sign in as a client, a member of staff or the owner. At this point it is Doggywood in Du Beau's clothes: the words, photos, prices and weekday hours are still about dogs. Don't show it to the salon until stage 2 is done.

## Build order

| Stage | Build | Compare with |
|---|---|---|
| 1. New look | Lay this folder over, then the welcome screen, the three client tabs and the salon side menu | AppWelcome, UIKit |
| 2. Services, team, hours | The salon's own settings first, then the client's first two steps. The dogs go here | SalonServices, SalonTeam, SalonHours, AppServices, AppStylist |
| 3. Patch tests | Records, override, walk-in log, and the gate | SalonClients, SalonOverride, AppPatchTest, StateExpired |
| 4. Times and day sheet | Developing gaps, mentor checks, stylist columns, waiting list | AppTimes, StateLoading, SalonDay, AppWaitlist |
| 5. Checkout | Ten-minute holds, policy versions, card or deposit, confirmation | AppCheckout, StateCard, AppBooking, StateAwaiting |
| 6. Changes and cancellations | Phoned cancellations with the log, and requests to move | SalonBookings, AppReschedule |
| 7. Account and finish | Client's own page, messages, leftover dog code, then connect the website | AppYou |

Card saving waits for the salon's Stripe account. Until then stage 5 works with bookings sent as requests, and the salon takes the card by phone.

## What the salon must decide

1. **Prices**, and whether there is a deposit and how much. Both show as "From £X" or stay hidden until then.
2. **Closed days.** Wednesday to Saturday are known. Monday, Tuesday and Sunday aren't confirmed.
3. **24 to 48 hours' notice.** The policy as given covers "48 hours or more" and "24 hours" but not the time in between. This treats anything under 48 hours, up to the day itself, as 50% or the deposit.
4. **The team:** real names, shifts, and who is a Colour Master with Goldwell, Wella or Schwarzkopf. Only Kirsty is real in the designs.
5. **Service times:** hands on, developing and finish for each one.
6. **Patch tests:** who records the result, and how the client reports it. A test nobody has recorded never unlocks colour.
7. **Stripe:** whose account, and whether refunds can be made from the app.
8. **Texts and emails:** the sender name and number.
9. **App stores or not.** Doggywood is added to the home screen from the browser. Being in the App Store or Google Play is separate work.
