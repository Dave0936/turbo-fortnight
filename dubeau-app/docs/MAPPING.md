# From Doggywood to Du Beau

Paths are inside the copied app. **Keep** means leave the logic alone, **rename** means words and labels, **extend** means new behaviour in the same file, **retire** means delete once its replacement works.

## Client screens

| Doggywood | Route now | Do | Becomes |
|---|---|---|---|
| `pages/client/Welcome.tsx` | `/` | Rename | Welcome, `/` |
| `pages/client/Home.tsx` | `/home` | Retire | The service list opens the booking, so `/home` goes to `/book` |
| `pages/client/Book.tsx` | `/book` | Split and extend | Services `/book`, stylist `/book/stylist`, times `/book/time` |
| New | | New | Patch test `/book/patch-test` with `PatchTestGate.tsx` |
| `pages/client/Intake.tsx` | `/book/dog` | Replace | Card and policy `/book/checkout` with `PolicyConsent.tsx`. Keep its contact fields |
| `pages/client/Confirmed.tsx` | `/confirmed/:id` | Extend | Booked, or requested. Keep the calendar file |
| `pages/client/MyBookings.tsx` | `/bookings` | Extend | Visits, `/visits`. **Take out its Cancel and Change time** and add the request form |
| New | | New | Waiting list `/book/waitlist` |
| `pages/client/Account.tsx` | `/account` | Extend | You, `/you`. Keep sign-in |
| `pages/client/Profile.tsx`, `MyDogs.tsx`, `AddDog.tsx` | `/dogs…` | Retire | Patch tests and saved choices live in You |
| `pages/client/Status.tsx` | `/status/:id` | Retire | A live progress page isn't in the design |

## Salon screens

| Doggywood | Route now | Do | Becomes |
|---|---|---|---|
| `pages/staff/RunSheet.tsx` | `/staff` | Extend | Day sheet, `/admin/day` and `/staff` |
| `pages/admin/Calendar.tsx`, `NewBooking.tsx` | `/admin/calendar` | Extend | Bookings, `/admin/bookings` with `CancellationDrawer.tsx` |
| `pages/admin/Clients.tsx` | `/admin/clients(/:id)` | Extend | Clients and patch tests |
| New | | New | Services and prices, `/admin/services` |
| `pages/admin/Groomers.tsx` | `/admin/groomers` | Rename, extend | Team, `/admin/team`. Keep leave and reassigning |
| `pages/admin/Settings.tsx` | `/admin/settings` | Extend | Hours & policies, `/admin/hours`. Keep closures, message log, backup |
| `pages/admin/AdminLayout.tsx` | | Extend | Top bar becomes the side menu |
| `pages/admin/Analytics.tsx` | `/admin/analytics` | Keep, later | Not in the six screens. Swap size, matting and breed for service and stylist |
| `pages/admin/Series.tsx`, `services/series.ts`, `shared/series.ts` | `/admin/series` | Ask the salon | Repeat visits would need the patch-test gate every time. Hide until decided |
| `pages/admin/Facebook.tsx`, `services/facebook.ts` | `/admin/facebook` | Ask the salon | Hide until decided |

## Parts and shared code

| File | Do | Why |
|---|---|---|
| `components/ui.tsx` | Keep | `Modal`, `useLoad`, `ErrorText`, `SkeletonRows`. Change the `BottomNav` tabs to Book, Visits, You |
| `components/confirm.tsx`, `ClientGate.tsx`, `InstallPrompt.tsx` | Keep | |
| `components/Icon.tsx` | Replaced here | Thin lines, same names, plus card, clock, drop, eye, lock, cup, scissors, alert |
| `styles/tokens.css` | Replaced here | Same variable names |
| `styles/components.css`, `app.css`, `motion.css` | Keep | `dubeau.css` loads after them |
| `web/api.ts` | Patched here | Reads the contract's `{ code, message }` as well as `{ error }` |
| `shared/tenant.ts` | Extend | Name, address and phone are patched. Move packages, add-ons, hours and policy into the database |
| `shared/calendar.ts` | Extend | Keep the date helpers. Replace `isWeekend` and the "Closed weekends" in `salonClosedReason` |
| `shared/scheduling.ts` | Extend | See the gaps below |
| `shared/types.ts` | Extend | `Groomer` → `Stylist`, `SkillTag` → tier and credentials. Drop `SizeTier`, `Temperament`, coat and matting |
| `shared/breeds.ts`, `status.ts` | Retire | Dogs only |
| `shared/accounts.ts`, `format.ts`, `seo.ts` | Keep | `seo.ts` is patched to a hair salon |
| `worker/services/notify.ts`, `reminders.ts` | Rename | New words. The 48-hour reminder arrives as free cancelling ends, so send it earlier |
| `worker/services/records.ts`, backup, outbox | Keep | |

## Gaps in Doggywood

| Gap | Where | What Du Beau needs |
|---|---|---|
| No card payments. Deposits are only marked as paid by hand | `services/bookings.ts` `recordDeposit` | Card or deposit through a provider |
| Weekends always shut | `shared/calendar.ts` `isWeekend`, `salonClosedReason`; a weekday check in the Supabase bookings table | Open Wednesday to Saturday |
| One opening and closing time for every day | `shared/tenant.ts` `hours`; `calendar.ts` `groomerWindow`; `scheduling.ts` `slotsFor`; 540 to 1020 checks in the Supabase tables | Hours per day, to 20:00 on Wed and Thu |
| A booking is one solid block | `scheduling.ts` `groomerFree`; the no-overlap rule on Supabase `bookings` | Hands on, developing, finish. Only hands-on parts clash |
| One 48-hour rule | `tenant.policy.cancellationHours`; `bookings.ts` `clientCancel` | Three tiers, decided by staff |
| Clients cancel and move online | `routes/public.ts` `/me/bookings/:id/cancel` and `/move` | Phone only, and requests. **Remove both routes**, not just the buttons |
| Policy agreed as a yes or no | `policyAccepted` in `createBooking` | Version, text and time |
| No log of who did what | | An add-only log |
| No waiting list, patch tests, or editable services, questions and policy | | New tables below |
| References start `DW-` | `bookings.ts`, `series.ts`, `seed.ts` | `DB-`, patched here |
| Double-booking is only stopped by the database in Supabase | `d1/migrations/0001_init.sql` has no overlap rule | The server must check again as it saves, holds included |
| It is a web app on the home screen, not an app-store app | `InstallPrompt.tsx`, `manifest.webmanifest` | The salon decides whether that is enough |

## Data to add

Both `d1/migrations` and `supabase/migrations`, and the three adapters in `worker/repo/`.

| Table | Holds |
|---|---|
| `services` | Everything in `ServiceDto` |
| `stylists` (was `groomers`) | Tier, `colour_master_with`, `mentor_id`, shifts per day, clients can choose |
| `opening_hours` | `OpeningDay` rows. `weekday` runs 0 to 6 from Sunday; Doggywood's `isoWeekday` runs 1 to 7 from Monday, so convert in one place |
| `booking_segments` | Booking, stylist, start, end, kind. The overlap rule goes here, and mentor checks are rows too |
| `patch_tests` | Client, `at`, `result`, done by, recorded by and when |
| `patch_test_overrides` | Booking, reason, details, by, at |
| `holds` | Service, stylist, segments, expires at |
| `policies` | Version, text, in use from. Never updated |
| `booking_consents` | Booking, policy version, accepted at |
| `payments` | Booking, kind, provider's id, last four digits, pence, state |
| `audit_log` | At, by, what, booking or client. Never updated or deleted |
| `waitlist`, `change_requests` | What the client asked for, and the answer |
| `faqs` | Title, body, legacy |

On `bookings`: add `agreed_pence` (may be empty), drink, dog, status `requested`, and the guest token stored as a hash. On `clients`: add saved drink, brings a dog, colour notes. Drop `dogs`.

## Server

From `contract.ts`. **New** has no Doggywood equivalent.

| Endpoint | | Notes |
|---|---|---|
| `GET /catalogue` | Extend | Services, team, hours, policy, deposit, drinks, dogs |
| `GET /availability` | Extend | `serviceId`, `stylistId` or `tier`, `patchTestAt`. Starts at the salon's today without `from` |
| `GET /patch-tests/availability` | New | Walk-in window and times |
| `POST /patch-tests` | New | A test with no appointment. Returns a reference. Match clients by mobile, but never tell a guest what is on a record |
| `POST /holds` | New | Ten minutes. `replaces` lets go of the client's earlier hold in the same step; if the new time has gone, keep the old hold |
| `POST /payments/intent` | New | Needs a provider |
| `POST /bookings` | Extend | Runs `patchTestGate()` again. `ask` and `by-phone` make a request, never a confirmed visit |
| `GET /bookings/:id` | Extend | Signed in, or with the token |
| `POST /me/bookings/:id/change-request` | New, not in the contract yet | Refuse with less than 48 hours to go |
| `POST /waitlist` | New, not in the contract yet | |
| `POST /admin/bookings/:id/phone-cancellation` | New | `PhoneCancellation` in `phone-cancellation.ts`. Once per `requestId`; work out the fee again, run `problemWith()`, save `cancellationLine()` |
| `POST /admin/patch-tests`, `/:id/result` | New, not in the contract yet | Walk-in log and result |
| `POST /admin/bookings/:id/patch-test-override` | New, not in the contract yet | Refuse after a reaction |
| Services, hours, policy, questions and team under `/admin` | New, not in the contract yet | Owner only. Doggywood has team, leave and closures already |

Refusals use the contract's codes. Doggywood's `HTTPException` handler in `worker/index.ts` sends `{ error }`, so add `{ code, message }` there.
