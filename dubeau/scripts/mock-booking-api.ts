/**
 * A stand-in for the booking app's server, for working on /book before the real
 * one is ready. Sample names and an invented diary: never point a live site at it.
 *
 *   npm run mock-api                          port 8787, today's date
 *   MOCK_TODAY=2027-01-06 npm run mock-api    a fixed day, for screenshots
 */
import { createServer } from "node:http";
import type { Availability, BookingInput, BookingMade, Catalogue, PatchTestSlots, Refusal } from "../lib/salon/contract.ts";
import { addDays, covers, patchTestGate, salonDay } from "../lib/salon/patch-test.ts";

const PORT = Number(process.env.PORT ?? 8787);
const today = process.env.MOCK_TODAY ?? salonDay(new Date());
const open: Record<number, [number, number]> = { 3: [480, 1200], 4: [480, 1200], 5: [480, 1080], 6: [480, 960] };
const dow = (day: string) => new Date(`${day}T12:00Z`).getUTCDay();
/** Good enough for a stand-in: British Summer Time runs April to October here. */
const at = (day: string, min: number) => new Date(`${day}T${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}:00${/-(0[4-9]|10)-/.test(day) ? "+01:00" : "Z"}`);

const visit = (handsOnMin: number, developingMin: number, finishMin: number) => ({ handsOnMin, developingMin, finishMin });
const service = (id: string, name: string, category: Catalogue["services"][number]["category"], requiresPatchTest: boolean, segments: ReturnType<typeof visit>, tiers: Catalogue["services"][number]["tiers"] = ["colour-master", "senior"]) =>
  ({ id, name, category, note: "", fromPence: null, requiresPatchTest, segments, tiers, bookableOnline: true });

const catalogue: Catalogue = {
  services: [
    service("warm-dimensional-balayage", "Warm dimensional balayage", "balayage", true, visit(75, 45, 75)),
    service("brunette-ribbons", "Brunette ribbons & depth", "balayage", true, visit(75, 40, 65)),
    service("creamy-blonde-face-frame", "Creamy blonde face-frame", "balayage", true, visit(45, 40, 50)),
    service("textured-precision-bob", "Textured precision bob", "cut", false, visit(60, 0, 0)),
    service("rich-copper-gloss", "Rich copper gloss", "colour", true, visit(30, 30, 45)),
    service("bridal-occasion", "Bridal & occasion styling", "bridal", false, visit(90, 0, 0)),
    service("training-model", "Apprentice & training model", "model", true, visit(60, 40, 50), ["apprentice"]),
  ],
  stylists: [
    { id: "kirsty", firstName: "Kirsty", tier: "colour-master", colourMasterWith: [], mentorId: null },
    { id: "isla", firstName: "Isla", tier: "senior", colourMasterWith: [], mentorId: null },
    { id: "ross", firstName: "Ross", tier: "senior", colourMasterWith: [], mentorId: null },
    { id: "ava", firstName: "Ava", tier: "apprentice", colourMasterWith: [], mentorId: "kirsty" },
  ],
  hours: Object.entries(open).map(([weekday, [openMin, closeMin]]) => ({ weekday: Number(weekday) as 3, openMin, closeMin })),
  policy: { version: 1, inUseFrom: "January 2027", text: "" },
  depositPence: null,
  drinksOffered: true,
  dogsWelcome: true,
};

const taken = new Set<string>();
const holds = new Map<string, { key: string; expires: number }>();
/** The same day always has the same gaps. */
const noise = (text: string) => [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);
const keyOf = (stylist: string, date: string, start: number) => `${stylist} ${date} ${start}`;

function availability(q: URLSearchParams): Availability {
  const wanted = catalogue.services.find((s) => s.id === q.get("serviceId")) ?? catalogue.services[0]!;
  const length = wanted.segments.handsOnMin + wanted.segments.developingMin + wanted.segments.finishMin;
  const people = catalogue.stylists.filter((s) => wanted.tiers.includes(s.tier) && (!q.get("tier") || s.tier === q.get("tier")) && (!q.get("stylistId") || s.id === q.get("stylistId")));
  const testAt = q.get("patchTestAt");
  const from = q.get("from") ?? addDays(today, 1);
  const slotsOn = (date: string) => {
    const hours = open[dow(date)];
    if (!hours || noise(date) % 9 === 0) return [];
    const slots: Availability["slots"] = [];
    for (let start = hours[0]; start + length <= hours[1]; start += 30) {
      const free = people.filter((p) => noise(p.id + date + start) % 5 < 2 && !taken.has(keyOf(p.id, date, start)));
      if (free.length && (!testAt || covers({ at: testAt }, at(date, start)))) slots.push({ startMin: start, stylistIds: free.map((p) => p.id) });
    }
    return slots;
  };
  const days: Availability["days"] = [];
  for (let i = 0; i < Number(q.get("days") ?? 21); i++) {
    const date = addDays(from, i), hours = open[dow(date)];
    if (!hours) continue;
    const outside = testAt && !covers({ at: testAt }, at(date, hours[1] - 60));
    days.push({ date, closeMin: hours[1], state: outside ? "needs-test" : slotsOn(date).length ? "open" : "full" });
  }
  const free = days.filter((d) => d.state === "open");
  const date = (free.find((d) => d.date === q.get("date")) ?? free[0])?.date ?? null;
  return { days, date, slots: date ? slotsOn(date) : [] };
}

function patchTests(): PatchTestSlots {
  const slots: PatchTestSlots["slots"] = [];
  for (let i = 1; slots.length < 6; i++) {
    const date = addDays(today, i), hours = open[dow(date)];
    if (hours) slots.push({ date, startMin: 750 }, { date, startMin: hours[1] - 150 });
  }
  const now = open[dow(today)];
  return { walkIn: now ? { date: today, untilMin: now[1] } : null, slots };
}

const refuse = (code: Refusal["code"], message: string) => ({ status: 409, body: { code, message } satisfies Refusal });
const id = () => Math.random().toString(36).slice(2, 10);

function book(input: BookingInput) {
  const wanted = catalogue.services.find((s) => s.id === input.serviceId);
  const hours = open[dow(input.date)];
  if (!wanted || !hours) return refuse("outside-hours", "We’re not open then. Pick another day.");
  if (input.policyVersion !== catalogue.policy.version) return refuse("policy-changed", "Our cancellation policy has changed since you opened this page. Please read it again.");
  const stylist = catalogue.stylists.find((s) => s.id === input.stylistId);
  if (stylist?.tier === "apprentice" && !input.mentorCheckSeen) return refuse("mentor-check-unseen", "Please tick to say you’re happy with an apprentice.");
  const start = at(input.date, input.startMin);
  const test = input.patchTest;
  const tests = test.kind === "book" || test.kind === "walk-in" ? [{ id: "new", at: at(test.date, test.kind === "book" ? test.startMin : open[dow(test.date)]![1]).toISOString(), result: "booked" as const }] : [];
  const gate = patchTestGate({ needsPatchTest: wanted.requiresPatchTest, appointment: start, tests });
  if (!gate.open && test.kind !== "ask") return refuse("patch-test-needed", "This needs a patch test at least 48 hours before. Choose one below, or ask us to check.");
  const key = keyOf(input.stylistId ?? "any", input.date, input.startMin);
  const mine = input.holdId && holds.get(input.holdId)?.key === key;
  if (taken.has(key) && !mine) return refuse("slot-taken", "Someone’s just taken that time. These are still free.");
  taken.add(key);
  const segments = wanted.segments;
  const made: BookingMade = {
    token: id(),
    booking: {
      id: id(), reference: `DB-${id().slice(0, 4).toUpperCase()}`,
      status: test.kind === "ask" || input.payment.kind === "by-phone" ? "requested" : "confirmed",
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + (segments.handsOnMin + segments.developingMin + segments.finishMin) * 60_000).toISOString(),
      patchTest: { status: tests.length ? "booked" : "none", test: tests[0] ?? null },
      held: input.payment.kind === "card" ? { kind: "card", last4: "4242" } : { kind: "nothing" },
      policy: { version: input.policyVersion, acceptedAt: new Date().toISOString() },
    },
  };
  return { status: 201, body: made };
}

createServer(async (request, response) => {
  const url = new URL(request.url!, `http://localhost:${PORT}`);
  let raw = "";
  for await (const chunk of request) raw += chunk;
  const body = raw ? JSON.parse(raw) : null;
  const answer = (() => {
    switch (`${request.method} ${url.pathname}`) {
      case "GET /catalogue": return { status: 200, body: catalogue };
      case "GET /availability": return { status: 200, body: availability(url.searchParams) };
      case "GET /patch-tests/availability": return { status: 200, body: patchTests() };
      case "POST /patch-tests": return { status: 201, body: { reference: `DB-${id().slice(0, 4).toUpperCase()}`, date: body.date, startMin: body.startMin } };
      case "POST /holds": {
        const key = keyOf(body.stylistId ?? "any", body.date, body.startMin);
        for (const [held, hold] of holds) if (hold.expires < Date.now() || held === body.replaces) { taken.delete(hold.key); holds.delete(held); }
        if (taken.has(key)) return refuse("slot-taken", "Someone’s just taken that time. These are still free.");
        const hold = id(), expires = Date.now() + 600_000;
        taken.add(key);
        holds.set(hold, { key, expires });
        return { status: 201, body: { id: hold, expiresAt: new Date(expires).toISOString() } };
      }
      case "POST /payments/intent": return { status: 201, body: { id: `seti_${id()}`, clientSecret: `seti_${id()}_secret_${id()}` } };
      case "POST /bookings": return book(body);
      default: return { status: 404, body: { message: "Not found" } };
    }
  })();
  response.writeHead(answer.status, { "content-type": "application/json" }).end(JSON.stringify(answer.body));
}).listen(PORT, () => console.log(`Mock booking server on http://localhost:${PORT}, today is ${today}`));
