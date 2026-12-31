// What the owner can change about how the salon talks to clients: the texts
// and emails, the contact details and drop-off notes, and the booking rules.
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/worker/index";
import { addDays, isoWeekday, salonInstant, salonNow } from "../src/shared/calendar";
import { addressOf, phoneOf, placeName, shortAddress } from "../src/shared/contact";
import { formatPhone, phoneE164 } from "../src/shared/format";
import { unknownIn } from "../src/shared/fill";
import { current, detailsOf, messages, plainText, reminderDays, stepTexts, textCount, write } from "../src/shared/messages";
import { planDuration } from "../src/shared/scheduling";
import { localBusinessJsonLd, pageDescription } from "../src/shared/seo";
import { extraTimeText, publicSettings, readContact, readDropOff, readMessage, readRules, startingSettings as start, withMessage } from "../src/shared/settings";
import type { Booking, OutboxMessage } from "../src/shared/types";
import { getRepository } from "../src/worker/env";
import { sendDueReminders } from "../src/worker/services/reminders";
import { freshEnv, withQueryCap } from "./helpers/env";

let env = freshEnv();
const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} } as unknown as ExecutionContext;
async function call(path: string, method = "GET", json?: unknown, persona: string | null = "owner") {
  const headers: Record<string, string> = json === undefined ? {} : { "content-type": "application/json" };
  if (persona) headers["x-demo-persona"] = persona;
  const res = await withQueryCap(env, () => app.request(path, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) }, env, ctx));
  const text = await res.text();
  let body: any = text;
  try { body = JSON.parse(text); } catch {}
  return { status: res.status, body };
}
beforeEach(() => { env = freshEnv(); });
const repo = () => getRepository(env as any);
const outbox = async (about: Partial<OutboxMessage>) => (await (await repo()).outbox.list()).filter((m) => Object.entries(about).every(([k, v]) => (m as any)[k] === v));
const save = (id: string, change: Record<string, unknown>) => call(`/api/admin/settings/messages/${id}`, "PATCH", { ...current({}, id as any), ...change });

const intake = { coat: "good", temperament: [], socialPhotoConsent: false, policyAccepted: true };
const today = salonNow().date;
/** A free slot at least this many days away. */
async function slot(minDays: number, persona: string | null = "owner") {
  const from = addDays(today, minDays);
  const q = `/api/availability?packageId=nail_paw&size=small&from=${from}&days=14`;
  for (const d of (await call(q, "GET", undefined, persona)).body.days.filter((x: any) => x.available)) {
    const s = (await call(`${q}&date=${d.date}`, "GET", undefined, persona)).body.slots.find((x: any) => x.available);
    if (s) return { date: d.date as string, startMin: s.startMin as number };
  }
  throw new Error("no free slot");
}
const book = async (at: { date: string; startMin: number }, over: Record<string, unknown> = {}, persona: string | null = null) =>
  call("/api/bookings", "POST", { packageId: "nail_paw", ...at, owner: { firstName: "Ann", lastName: "Lee", mobile: "07700900555", email: "ann@example.com" }, dog: { name: "Pip", breed: "Cockapoo", size: "small" }, intake, ...over }, persona);

describe("the words", () => {
  it("only ask for details the app can fill in, and always say when", () => {
    for (const m of messages) {
      expect(unknownIn(`${m.words} ${"subject" in m ? m.subject : ""}`, detailsOf(m)), m.id).toBeNull();
      if ("needs" in m) expect(m.words).toContain(`[${m.needs}]`);
      // The standard words cost nothing extra, and only the one with a link needs two texts.
      if (!("email" in m)) expect(textCount(m.words), m.id).toEqual({ texts: 1, special: false });
    }
  });
  it("fill in what's known and read sensibly when something isn't", () => {
    expect(write({}, "bathing", { "dog name": "Biscuit" })?.words).toBe("Biscuit is in the bath now.");
    expect(write({}, "bathing", {})?.words).toBe("Your dog is in the bath now.");
    expect(write({ bathing: { off: true } }, "bathing", {})).toBeNull();
    // Not one that can be stopped, whatever the saved settings say.
    expect(write({ booked: { off: true } }, "booked", {})).not.toBeNull();
  });
  it("counts what a text costs", () => {
    expect(textCount("a".repeat(160)).texts).toBe(1);
    expect(textCount("a".repeat(161)).texts).toBe(2);
    expect(textCount("a".repeat(307)).texts).toBe(3);
    expect(textCount(`${"a".repeat(68)}🐾`)).toEqual({ texts: 1, special: true });
    expect(textCount(`${"a".repeat(69)}🐾`)).toEqual({ texts: 2, special: true });
    expect(textCount(`${"a".repeat(159)}€`).texts).toBe(2);
    // Phones type curly quotes. They're sent as plain ones, so they don't cost more.
    expect(plainText("We’ll “see” you – soon…")).toBe("We'll \"see\" you - soon...");
    expect(textCount(`We’ll ${"a".repeat(150)}`)).toEqual({ texts: 1, special: false });
  });
  it("keep only what she's changed", () => {
    const standard = current({}, "reminder");
    expect(readMessage({ words: standard.words, off: false, days: 2 }, "reminder")).toEqual({});
    expect(readMessage({ words: standard.words, off: true, days: 1 }, "reminder")).toEqual({ off: true, days: 1 });
    expect(withMessage({ reminder: { off: true }, moved: { words: "x" } }, "reminder", {})).toEqual({ moved: { words: "x" } });
    expect(reminderDays({})).toBe(2);
    expect(reminderDays({ reminder: { days: 7 } })).toBe(7);
    expect(reminderDays({ reminder: { days: 7, off: true } })).toBeNull();
    expect(stepTexts({ bathing: { off: true } })).toEqual(["checked_in", "drying_styling"]);
  });
  it("say what's wrong", () => {
    const bad = (id: string, b: object) => { try { readMessage({ ...current({}, id as any), ...b }, id); } catch (e) { return (e as Error).message; } return "saved"; };
    expect(bad("reminder", { words: "See you soon" })).toMatch(/Keep \[day and time\]/);
    expect(bad("reminder", { words: "[day and time] [vet]" })).toMatch(/can't fill in \[vet\]/);
    expect(bad("reminder", { words: " " })).toMatch(/Add the words/);
    expect(bad("reminder", { words: `[day and time] ${"a".repeat(480)}` })).toMatch(/under 480/);
    expect(bad("reminder", { days: 5 })).toMatch(/when the reminder/);
    expect(bad("ready_for_collection", { off: true })).toMatch(/can't be stopped/);
    expect(bad("booked", { subject: "" })).toMatch(/subject line/);
    expect(bad("reminder", { words: "Hi [First  Name], [Day and Time]" })).toBe("saved");
  });
});

describe("contact details, notes and rules", () => {
  const c = start.contact;
  it("tidy what's typed", () => {
    expect(readContact({ ...c, phone: "01506 111 222", mobile: "07700 900 123", postcode: "eh545ed", street: "" })).toMatchObject({ phone: "+441506111222", mobile: "+447700900123", postcode: "EH54 5ED", street: "" });
    expect([phoneE164("0044 7700 900123"), phoneE164("+44 (0)7700 900123"), phoneE164("447700900123")]).toEqual(Array(3).fill("+447700900123"));
    expect(formatPhone("+441506111222")).toBe("01506 111222");
    expect(readDropOff({ notes: ["  Ring  the bell ", "", "   "], smallPrint: "" })).toEqual({ notes: ["Ring the bell"], smallPrint: "" });
    expect(readRules({ ...start.rules, extraFor: ["rescue", "made_up" as any] }).extraFor).toEqual(["rescue"]);
  });
  it("refuse what can't be right", () => {
    for (const b of [{ phone: "12" }, { phone: "" }, { mobile: "01506 238370" }, { clientsCanText: true, mobile: "" }, { building: "", street: "" }, { town: "" }, { postcode: "Livingston" }]) expect(() => readContact({ ...c, ...b }), JSON.stringify(b)).toThrow();
    for (const b of [{ weeksAhead: 0 }, { weeksAhead: 53 }, { weeksAhead: 1.5 }, { perDog: 0 }, { gapMin: -5 }, { gapMin: 500 }, { extraMin: null as any }]) expect(() => readRules({ ...start.rules, ...b }), JSON.stringify(b)).toThrow();
    expect(() => readDropOff({ notes: Array(9).fill("x") })).toThrow(/room for 8/);
  });
  it("keep the salon's mobile private until clients may text it", () => {
    const mobile = "+447700900123";
    expect(phoneOf({ ...c, mobile })).toEqual({ display: "01506 238370", e164: "+441506238370", smsNumber: null });
    expect(phoneOf({ ...c, mobile, clientsCanText: true }).smsNumber).toBe(mobile);
    expect(JSON.stringify(publicSettings({ ...start, contact: { ...c, mobile } }))).not.toContain("900123");
  });
  it("write the address each way it's needed", () => {
    expect(addressOf(c).oneLine).toBe("Unit 4a, Craigshill Mall, The Mall, Livingston EH54 5ED");
    expect([shortAddress(c), placeName(c)]).toEqual(["Unit 4a Craigshill Mall", "Craigshill Mall, Livingston"]);
    const moved = { ...c, unit: "12", building: "", street: "High Street", postcode: "EH1 1AA" };
    expect([addressOf(moved).oneLine, shortAddress(moved), placeName(moved)]).toEqual(["12, High Street, Livingston EH1 1AA", "12 High Street", "High Street, Livingston"]);
    // Search engines are told the new address, but not the old place on the map.
    const ld = (contact: typeof c) => JSON.stringify(localBusinessJsonLd({ url: "https://x.test", salon: { ...start, contact } }));
    expect(ld(c)).toContain("55.8913");
    expect(ld(moved)).toContain("12, High Street");
    expect(ld(moved)).not.toContain("55.8913");
    expect(pageDescription(start).search).toBe("Dog grooming at Unit 4a, Craigshill Mall, Livingston. Full grooms, bath & blow-dry, puppy intros and de-sheds, Monday to Friday 09:00–17:00. Book online or call 01506 238370.");
  });
  it("change how long a slot is for the dogs she picks", () => {
    const s = { ...start, rules: { ...start.rules, gapMin: 10, extraMin: 20, extraFor: ["rescue" as const] } };
    const f = (temperament: any[]) => planDuration(s, "nail_paw", { size: "small", temperament, coat: "good" });
    expect([f(["nervous"]).totalMin, f(["rescue", "nervous"]).totalMin]).toEqual([30, 50]);
    expect(f(["rescue"]).extraTimeReason).toBe("Rescue: extra 20m");
    expect([extraTimeText(start.rules), extraTimeText(s.rules), extraTimeText({ ...s.rules, extraMin: 0 })]).toEqual(["nervous, senior or reactive", "rescue", ""]);
  });
});

describe("saving and sending", () => {
  it("is for the owner only", async () => {
    for (const persona of ["staff", "client", null]) {
      expect([401, 403]).toContain((await call("/api/admin/settings/messages/bathing", "PATCH", { words: "x" }, persona)).status);
      expect([401, 403]).toContain((await call("/api/admin/settings", "PATCH", { rules: start.rules }, persona)).status);
    }
    expect((await call("/api/admin/settings/messages/nope", "PATCH", { words: "x" })).status).toBe(404);
  });

  it("confirms a booking in her words, by text and by email, from her number", async () => {
    expect((await save("booked", { words: "Hi [first name], [dog name] is in on [day and time]. Any questions, call [phone number]. [address]", subject: "See you [day]" })).status).toBe(200);
    expect((await call("/api/admin/settings", "PATCH", { contact: { ...start.contact, phone: "01506 111222", building: "New Mall" } })).status).toBe(200);
    const at = await slot(3);
    const b = await book(at);
    expect(b.status).toBe(201);
    const sent = await outbox({ bookingId: b.body.booking.id });
    expect(sent.map((m) => m.channel).sort()).toEqual(["email", "sms"]);
    for (const m of sent) expect(m.body).toMatch(/^Hi Ann, Pip is in on \w{3} \d+ \w{3} at \d\d:\d\d\. Any questions, call 01506 111222\. Unit 4a New Mall$/);
    expect(sent.find((m) => m.channel === "email")!.subject).toMatch(/^See you \w{3} \d+ \w{3}$/);
    const t = (await call("/api/tenant", "GET", undefined, null)).body;
    expect(t.phone.display).toBe("01506 111222");
    expect(t.address.oneLine).toContain("New Mall");
  });

  it("stops only the texts she's stopped, and tells the pages which ones go", async () => {
    await save("bathing", { off: true });
    expect((await call("/api/tenant", "GET", undefined, null)).body.salon.texts).toEqual({ steps: ["checked_in", "drying_styling"], reminderDays: 2 });
    const id = (await book(await slot(1))).body.booking.id;
    for (let i = 0; i < 4; i++) expect((await call(`/api/staff/bookings/${id}/advance`, "POST")).status).toBe(200);
    const texts = (await outbox({ bookingId: id, channel: "sms" })).map((m) => m.body);
    expect(texts.some((x) => x.includes("in the bath"))).toBe(false);
    for (const part of ["checked in", "drying & styling", "ready for collection at Doggywood, Unit 4a Craigshill Mall"]) expect(texts.some((x) => x.includes(part)), part).toBe(true);
  });

  it("sends the salon's own alerts to its mobile", async () => {
    await call("/api/admin/settings", "PATCH", { contact: { ...start.contact, mobile: "07700 900123" } });
    await call("/api/callback", "POST", { name: "Jo", mobile: "07700900777" }, null);
    expect((await outbox({ kind: "callback_request" })).at(-1)).toMatchObject({ to: "+447700900123" });
    expect((await call("/api/tenant", "GET", undefined, null)).body.phone.smsNumber).toBeNull();
    expect(JSON.stringify((await call("/api/tenant", "GET", undefined, null)).body)).not.toContain("900123");
  });

  it("holds clients to her booking rules, but not the salon", async () => {
    expect((await call("/api/admin/settings", "PATCH", { rules: { ...start.rules, weeksAhead: 2, perDog: 2 } })).status).toBe(200);
    const late = await slot(15);
    const shown = (await call(`/api/availability?packageId=nail_paw&size=small&from=${late.date}&days=7&date=${late.date}`, "GET", undefined, null)).body;
    expect(shown.last).toBe(addDays(today, 14));
    expect([shown.days.some((d: any) => d.available), shown.slots.some((s: any) => s.available)]).toEqual([false, false]);
    const no = await book(late);
    expect([no.status, no.body.error]).toEqual([400, "Online booking is open up to 2 weeks ahead. Call us for later dates."]);
    // Two for the same dog now, and not a third.
    const ids = [];
    for (const days of [1, 4, 7]) ids.push(await book(await slot(days)));
    expect(ids.map((r) => r.status)).toEqual([201, 201, 409]);
    expect(ids[2].body.error).toBe("Pip already has 2 visits booked. Call us to add another.");
    expect((await call("/api/admin/bookings", "POST", { packageId: "nail_paw", ...late, owner: { firstName: "Ann", lastName: "Lee", mobile: "07700900555" }, dog: { name: "Pip", breed: "Cockapoo", size: "small" }, intake })).status).toBe(201);
  });

  it("changes the gap for new visits and leaves the ones already booked alone", async () => {
    const a = (await book(await slot(2))).body.booking as Booking;
    expect(a.endMin - a.readyMin).toBe(15);
    await call("/api/admin/settings", "PATCH", { rules: { ...start.rules, gapMin: 0 } });
    expect((await (await repo()).bookings.get(a.id))!.endMin).toBe(a.endMin);
    const b = (await book(await slot(2), { dog: { name: "Dot", breed: "Pug", size: "small" } })).body.booking as Booking;
    expect(b.endMin).toBe(b.readyMin);
  });

  it("only promises an email or a reminder when there'll be one", async () => {
    const r = await repo();
    const [withEmail] = await r.clients.list();
    const dogs = await r.dogs.list();
    const free = dogs.find((d) => d.clientId !== withEmail.id && d.size === "small")!;
    await r.clients.update(free.clientId, { email: undefined });
    const plan = async (dogId: string, over = {}) => {
      const body = { dogId, packageId: "nail_paw", groomerId: "gr_debbie", intervalWeeks: 12, weekday: isoWeekday(addDays(today, 28)) > 5 ? 1 : isoWeekday(addDays(today, 28)), startMin: 540, startDate: addDays(today, 60), ...over };
      const made = await call("/api/admin/series", "POST", body);
      expect(made.status, JSON.stringify(made.body)).toBe(201);
      return outbox({ seriesId: made.body.series.id });
    };
    const none = await plan(free.id);
    expect(none.map((m) => m.channel)).toEqual(["sms"]);
    expect(none[0].body).toMatch(/yearly plan is booked: \d+ visits, the first on .* at 09:00\. Questions\? Call 01506 238370\.$/);

    const both = await plan(dogs.find((d) => d.clientId === withEmail.id)!.id, { startMin: 600 });
    const by = (channel: string, list = both) => list.find((m) => m.channel === channel)!.body;
    expect(by("sms")).toMatch(/The full list is in your email\.$/);
    expect(by("email")).toMatch(/every 12 weeks with Debbie\.\n\n\w{3} \d+/);
    expect(by("email")).toMatch(/We'll remind you 2 days before each visit\.$/);
    await save("reminder", { off: true });
    const quiet = await plan(dogs.find((d) => d.clientId === withEmail.id)!.id, { startMin: 660 });
    expect(by("email", quiet)).not.toMatch(/remind/);
  });
});

describe("reminders", () => {
  /** A visit booked a month ago, so its reminder is still to come. */
  async function visit(days: number, booked = addDays(today, -30)) {
    const r = await repo();
    const b = (await r.bookings.list())[0];
    const id = crypto.randomUUID();
    await r.bookings.insert({ ...b, id, reference: id.slice(0, 8), accessToken: id, seriesId: undefined, groomerId: `g_${id}`, date: addDays(today, days), startMin: 600, readyMin: 620, endMin: 635, status: "booked", createdAt: `${booked}T09:00:00.000Z` });
    return id;
  }
  const run = async (days: number, minute = 600) => sendDueReminders(env as any, await repo(), salonInstant(addDays(today, days), minute));
  const got = async (id: string) => (await outbox({ kind: "reminder_48h", bookingId: id })).length;
  async function all(days: number) { while (await run(days)); }

  it("go out when she says", async () => {
    const id = await visit(20);
    await all(17);
    expect(await got(id)).toBe(0);
    await save("reminder", { days: 7 });
    await all(12);
    expect(await got(id)).toBe(0);
    await all(13);
    expect(await got(id)).toBe(1);
    // Changing her mind doesn't send it twice.
    await save("reminder", { days: 1 });
    await all(19);
    expect(await got(id)).toBe(1);
  });
  it("don't go to somebody who's only just booked", async () => {
    const [old, late] = [await visit(20), await visit(20, addDays(today, 19))];
    await all(19);
    expect([await got(old), await got(late)]).toEqual([1, 0]);
  });
  it("go again if the visit moves to another day", async () => {
    const id = await visit(20);
    await all(18);
    await (await repo()).bookings.update(id, { date: addDays(today, 25) });
    await all(18);
    expect(await got(id)).toBe(1);
    await all(23);
    expect(await got(id)).toBe(2);
  });
  it("don't go at all once she's stopped them", async () => {
    const id = await visit(20);
    await save("reminder", { off: true });
    await all(19);
    expect(await got(id)).toBe(0);
  });
});
