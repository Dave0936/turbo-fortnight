# Screen by screen

Each screen names its picture in `design/screens/`; the markup is in `design/html/` under the same name. Client screens are drawn at 390 wide and salon screens at 1440. Types come from `src/shared/contract.ts` unless they are written out here.

**The same everywhere**

- Loading: Doggywood's `SkeletonRows`. Failed load: `ErrorText` with a **Try again** button. Never a blank page.
- A server refusal carries a `code` and words fit to show the client. Show the words, and act on the code.
- `fromPence: null` shows as "From £X", with "subject to consultation & application" on the page.
- The three client tabs are **Book**, **Visits** and **You**. Every client screen has the call button top right.

---

## Client screens

### Welcome and sign in
Picture `AppWelcome.png`. Route `/`, in `Welcome.tsx`.
Photo, "Bespoke colour & quiet luxury", **Book an appointment**, **Sign in**. Booking needs no account. Keep Doggywood's sign-in and home-screen prompt.

### 1a. Services
Picture `AppServices.png`. Route `/book`.

```ts
type ServicesView = { categories: { id: "all" | ServiceDto["category"]; label: string }[]; services: (ServiceDto & { image: string })[]; chosenId: string | null };
```

| State | Shows |
|---|---|
| Ready | Tabs All, Cut & finish, Balayage, Colour Masters, Bridal, Apprentice & model. Each row: photo, name, "From £X, about 3 hr 15", then **Patch test needed** or **Checked by a mentor** |
| Nothing in a tab | Hide the tab |
| Nothing at all | "We're not taking online bookings just now. Please ring us", with the number |

- Leave out services with `bookableOnline: false`. If one is switched off mid-booking, the server refuses and the client comes back here.
- The time shown is all three segments added together.
- A chosen service stays chosen on Back.

### 1b. Stylist and extras
Picture `AppStylist.png`. Route `/book/stylist`.

```ts
type StylistView = { people: StylistDto[]; stylistId: string | null; drink: string | null; dog: boolean; notes: string; drinksOffered: boolean; dogsWelcome: boolean };
```

- "First available" comes first and sends `stylistId: null`. Then each person with a tier badge: Colour Master, Senior or Apprentice.
- Only list people whose tier is in the service's `tiers`. With one person, choose them.
- Picking an apprentice shows the mentor note at once: reduced rate, a mentor checks before, during and after, allow longer. Record that it was seen (`mentorCheckSeen`).
- "First available" never lands on an apprentice for an ordinary service.
- Drinks and dogs disappear when the salon switches them off. Fill both in from the client's saved choices.
- Show a brand name (Goldwell, Wella, Schwarzkopf) only when it is in `colourMasterWith`.

### 2. Patch test
Pictures `AppPatchTest.png`, and `StateExpired.png` for the sheet. Route `/book/patch-test`. Built: `PatchTestGate.tsx`.

Shown when the service has `requiresPatchTest` and `patchTestGate()` is closed. On the page, before a day is picked, use now as the appointment. Over the time picker, use `PatchTestGateModal` with the chosen time.

| Gate | Shows | Ways on |
|---|---|---|
| `none` | "First, a patch test" | Have one here first, or ask the salon to check |
| `expired`, run out | "Your last test has run out", with its dates | New test, or ask |
| `expired`, still valid today | "Your test runs out before then" | Another day, or a new test |
| `too-soon` | "Your test needs 48 hours", with the first time that works | Another day, or a new test |
| `reaction` | "Please ring us first" | The phone, or something without colour |

- Loading and failed states sit inside "Have one here first". "Ask the salon to check" still works.
- No test times free: says so and gives the number.
- A walk-in could happen any time up to `untilMin`, so the dates promised are worked out from the latest moment.
- The picture's dates jump to the next opening day. The code gives the exact time colour can start, so nobody arrives an hour early.
- `book` and `walk-in` carry on to the times, sending `patchTestAt`. `ask` carries on too, but ends as a request.
- A patch test with no appointment: `POST /patch-tests` (`PatchTestInput`), which returns a reference. The website's patch-test page uses it, and so can **You**.

### 3. Times
Pictures `AppTimes.png`, `StateLoading.png`, `AppWaitlist.png`. Route `/book/time`.

`GET /availability` takes `serviceId`, `days`, `patchTestAt`, and either `stylistId` or `tier`. With `tier`, it answers for anyone in that tier. Without `from`, the list starts at the salon's today, so the device's clock never matters.

```ts
type TimesView = { availability: Availability; people: StylistDto[]; date: string; startMin: number | null; segments: ServiceDto["segments"]; patchTestLine: string | null };
```

| State | Shows |
|---|---|
| Loading | "Finding times that fit your patch test" |
| Day open | The date and "to 20:00" |
| Day full | Dashed, "Full", can't be picked |
| Outside the test | Dashed, "New test", with one line under the grid saying which days |
| Nothing free | `AppWaitlist` |

- Times are grouped Morning, Afternoon and Evening. Leave out an empty group.
- "How your visit runs" draws hands on, developing and finish, with real clock times. Without developing time, leave the bar out.
- An apprentice's times show only where the mentor is free for the checks: "We only show times when both are in."
- A start must let the whole visit end by closing time and inside the stylist's shift.
- `slot-taken` on hold: keep the client here, reload the times, and say the time has just gone.
- **Waiting list** (`/book/waitlist`): service, date range, whether another stylist is fine, short notice ("We'll ring rather than text"). It holds nothing and costs nothing, and says so.

### 4. Card and policy
Pictures `AppCheckout.png`, `StateCard.png`. Route `/book/checkout`. The policy half is built: `PolicyConsent.tsx`.

`POST /holds` on arrival keeps the time for ten minutes. Send `replaces` with the id of a hold this client already has, or `null`. The old one is let go in the same step, so going back to pick another time never blocks two.

```ts
type CheckoutView = { summary: { service: string; when: string; with: string; patchTest: string; price: "From £X" | string }; policy: PolicyDto; depositPence: number | null; hold: Hold; cardSlot?: CardSlot };
```

| State | Shows |
|---|---|
| Ready | Summary, card or deposit, the three tiers, phone-only cancelling, the policy box **unticked** |
| No card provider yet | "We'll ring you to take a card or deposit", **Send request** |
| Patch test to be checked | The same, whatever the provider: `StateAwaiting` promises the card is only saved once confirmed. Leave `cardSlot` out |
| Declined | "Your bank didn't accept that card. Nothing was taken", and how long the time is held |
| Hold ended | "We could only hold … for ten minutes", **Choose a time again** |
| `policy-changed` | Fetch the policy again. The tick clears by itself |

- The deposit choice only appears when the salon has set an amount.
- "Read the full policy" isn't in the picture. It is there because the box says "I've read".
- The tick is on the page for the client. The server records the version, its text and its own time.
- After a card is saved or a deposit paid, a second press books again without paying again. If the booking still can't be made, the server refunds the deposit.
- Contact details are asked here when the client isn't signed in: first name, last name, mobile, optional email.

`CardSlot` is the one place a payment provider plugs in. For Stripe it would ask `POST /payments/intent` for a client secret, draw Stripe's own fields, confirm a SetupIntent (card) or PaymentIntent (deposit), and return the intent's id. None of that is written yet.

### 5. Booking
Pictures `AppBooking.png`, `StateAwaiting.png`, `AppReschedule.png`. Routes `/confirmed/:id`, `/visits`, `/visits/:id`, `/visits/:id/change`.

```ts
type VisitView = BookingDto & { service: string; stylist: StylistDto | null; drink: string | null; dog: boolean; freeUntil: string };
```

| State | Shows |
|---|---|
| Confirmed | "You're booked in", the pass with its reference, patch test, card, drink; Add to calendar, Find us, Ask for another time, Tell me about earlier times |
| Requested | "We've got your request", **Not confirmed yet**, what happens next, **Book a patch test instead** |
| Past the free time | "There's no charge until …" becomes what cancelling now would cost |
| No visits | "Nothing booked yet", and **Book an appointment** |
| Wrong or old link | "We can't find that booking", and the number |

- There is no cancel button. It says "Please ring us", with `freeUntil()` in words and a call button.
- **Another time** sends a request: days, part of the day, a note. The visit stays as it is until the salon answers. With less than 48 hours to go, show only "Please ring us", and have the server refuse it too.
- A guest opens their booking with the `token` from `BookingMade`.
- The patch-test badge follows the record: a test booked, waiting for a result, clear, or run out.

### 6. You
Picture `AppYou.png`. Route `/you`.

```ts
type YouView = { firstName: string; tests: PatchTest[]; status: PatchTestStatus; daysLeft: number | null; upcoming: VisitView[]; past: VisitView[]; drink: string | null; bringsDog: boolean; card: { brand: string; last4: string } | null };
```

| Patch test | Shows |
|---|---|
| `clear` | "19 days left for colour", tested, runs out |
| `settling` | "Ready from Saturday 9 January, 17:30" |
| `to-check` | "Tell us how it went", with the number. Never "clear" |
| `booked` | When it is, and Find us |
| `expired`, `none` | **Book a patch test** |
| `reaction` | "Please ring us before booking colour" |

- `daysLeft` counts salon days to `coverage().lastDay`. On the last day say "Last day today".
- No card: "No card saved". Changing it needs the card provider.
- **Book again** goes to the stylist step with the service chosen, and through the gate like any booking.

---

## Salon screens

All sit inside `AdminLayout` with the side menu: Day sheet, Bookings, Clients, Services, Team, Hours & policies. Below about 900 wide the menu becomes a row that scrolls sideways, and the detail panel drops under the list.

### 1. Day sheet
Picture `SalonDay.png`. Route `/admin/day`, and `/staff` for staff on their own column.

```ts
type DayView = { date: string; columns: { stylist: StylistDto; shift: [number, number] | null; blocks: Block[] }[]; waiting: { kind: "find-test" | "change-of-time" | "fee-to-decide"; count: number }[] };
type Block =
  | { kind: "hands-on" | "finish"; bookingId: string; startMin: number; endMin: number; client: string; what: string; drink: string | null; dog: boolean }
  | { kind: "developing"; bookingId: string; startMin: number; endMin: number }
  | { kind: "mentor-check"; apprentice: string; startMin: number; endMin: number };
```

| State | Shows |
|---|---|
| Ready | One column each, hatched developing time, "Check Ava" in the mentor's gap, a line at the time now |
| Closed day | The reason, and **Next open day** |
| Nobody booked | Columns with shifts, and **New booking** |
| Someone off | Their column shaded |

- Opening a visit shows its patch test, notes and one next step (Check in, Start finish, Pay). **Colour can't be started unless `colourMayStart()` says so**; the step becomes **Record result** or **Override**.
- A visit is one card at the chair but two hands-on blocks in the column. Another client can go in the developing gap.
- Walk-in patch test: name, mobile, "Reacted to colour before?". Yes stops it: "Don't test today. Speak to Kirsty first." Saving shows the dates it will cover, "if it stays clear".
- A mobile that matches a client adds to their record. No second client is made.

### 2. Clients and patch tests
Pictures `SalonClients.png`, `SalonOverride.png`. Routes `/admin/clients`, `/admin/clients/:id`.

```ts
type ClientRow = { id: string; name: string; mobile: string; nextVisit: string | null; patchTestStatus: PatchTestStatus | "not-needed"; patchTestDate: string | null; lastDay: string | null };
type Override = { bookingId: string; reason: "unlogged" | "paper-record" | "other"; details: string; by: string; at: string };
```

- Tabs: Everyone, Needs a test, Runs out or settling, No colour. Search by name or mobile. Nothing found: "No one matches that", **Clear the search**.
- "Needs a test" is about the next colour visit, not today: a test that is clear today but runs out before the visit belongs there.
- **Record result** is clear or reacted. A reaction cancels nothing by itself. It lists their colour visits for someone to ring about.
- **Override** covers one visit. It needs a reason and at least five characters of details, and is saved with who and when. It can't be deleted, and isn't offered after a reaction.
- Colour notes are for the salon only.

### 3. Bookings and cancellations
Picture `SalonBookings.png`. Route `/admin/bookings`. The panel is built: `CancellationDrawer.tsx`.

- Tabs: Coming up, Fee to decide, Past, Cancelled. Columns: when, client, service and stylist, held with, status.
- The picture shows the panel beside the table. The code opens it as a drawer, and as a sheet on a phone.

| Held | Free | Under 48 hours | On the day, or missed |
|---|---|---|---|
| Card, price agreed | No charge | Charge 50%, or let off | Charge 100%, or let off |
| Card, no price | No charge | Staff type the amount, or let off | Same |
| Deposit | Refund | Keep, or let off and refund | Same |
| Nothing | No charge | Cancel without a charge, with a reason | Same |

- Nothing is chosen for staff when money is involved. Letting off needs a reason. The line for the log shows before saving.
- "On the day" from the picture isn't a button: the time of the call settles it. "Didn't turn up" only works once the visit has started.
- **Earlier** takes the salon's clock time, and refuses the future.
- `requestId` makes a repeat press safe. The server works out the tier again and runs `problemWith()`.
- If the card is declined, the visit is still cancelled and moves to **Fee to decide**.
- "What's been done" is the log, newest first. Nothing in it can be edited.

### 4. Services and prices
Picture `SalonServices.png`. Route `/admin/services`. View: `ServiceDto[]`, with one open for editing.

- While no price is set, the note at the top says clients see "From £X".
- An empty price saves as `null`, never 0.
- **Needs a patch test** can't be switched off without a second question. Turning it on checks visits already booked and lists the ones without a test.
- **Apprentices can offer it** adds the mentor check and longer allowance.
- Changing times doesn't move visits already booked.
- Hiding a service with visits booked keeps them.

### 5. Hours and policies
Picture `SalonHours.png`. Route `/admin/hours`.

```ts
type HoursView = { hours: OpeningDay[]; unconfirmed: number[]; closures: { id: string; from: string; to: string; fromMin: number | null; why: string }[]; faqs: { id: string; title: string; body: string; legacy: boolean }[]; policy: PolicyDto; drinksOffered: boolean; dogsWelcome: boolean };
```

- Start with Wed and Thu 08:00 to 20:00, Fri 08:00 to 18:00, Sat 08:00 to 16:00. Mon, Tue and Sun say "Not confirmed yet" until the salon decides, and take no bookings.
- A closing time must be after the opening time. A closure or shorter day that hits booked visits lists them before saving.
- Old entries ("Refreshments during COVID", "Our other salons") stay hidden and marked "Old wording, hidden".
- **Save as version 2** makes a new policy. Anyone already booked keeps theirs. A saved version can't be edited.

### 6. Team and apprentices
Picture `SalonTeam.png`. Route `/admin/team`.

```ts
type TeamView = { team: (StylistDto & { shifts: OpeningDay[]; clientsCanChoose: boolean })[]; gaps: { date: string; apprenticeId: string; why: string }[] };
```

- The week's shifts, then a panel: "Colour Master with" (or "Working towards" for an apprentice), mentor, usual hours, "Clients can choose …".
- An apprentice needs a mentor before clients can book them.
- When an apprentice is in and the mentor isn't, the page says so and offers someone to cover, or to close training that day.
- Making someone inactive with visits booked uses Doggywood's existing "Reassign" steps.
- A shift outside opening hours is refused.
