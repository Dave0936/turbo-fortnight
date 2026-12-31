// What the owner can change for herself: prices, extras, dog sizes, skills,
// hours, the cancellation policy and Facebook subjects. Visits already booked must never move.
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/worker/index";
import { addDays, isoWeekday, salonClosedReason, salonNow } from "../src/shared/calendar";
import { fillWords, SLOT_SUBJECT, unknownDetail } from "../src/shared/posts";
import { parsePounds } from "../src/shared/format";
import { planDuration, priceFor, requiredSkills } from "../src/shared/scheduling";
import { closedDaysText, daysText, groomLabel, hoursText, publicSettings, readHours, readPolicy, readSize, saysFrom, sizeFromWeight, sizeRange, standardWording, startingSettings as start, type SalonSettings } from "../src/shared/settings";
import { SlotTaken } from "../src/worker/repo/types";
import { d1Repository, seedD1 } from "../src/worker/repo/d1";
import { memoryRepository } from "../src/worker/repo/memory";
import { loadSalon } from "../src/worker/services/settings";
import type { Booking } from "../src/shared/types";
import { fakeD1 } from "./helpers/fake-d1";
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

const intake = { coat: "good", temperament: [], socialPhotoConsent: false, policyAccepted: true };
const dog = { name: "Pip", breed: "Cockapoo", size: "small" };
const owner = { firstName: "Ann", lastName: "Lee", mobile: "07700900555" };
async function slot(q: string, minDays = 1) {
  const from = addDays(salonNow().date, minDays);
  const days = (await call(`/api/availability?${q}&from=${from}&days=21`, "GET", undefined, null)).body.days;
  for (const d of days.filter((x: any) => x.available)) {
    const s = (await call(`/api/availability?${q}&from=${from}&days=21&date=${d.date}`, "GET", undefined, null)).body.slots.find((x: any) => x.available);
    if (s) return { date: d.date as string, startMin: s.startMin as number };
  }
  throw new Error("no free slot");
}
const book = async (over: Record<string, unknown> = {}) => {
  const at = await slot("packageId=full_groom&size=small");
  return call("/api/bookings", "POST", { packageId: "full_groom", ...at, owner, dog, intake, ...over }, null);
};

describe("settings in words and numbers", () => {
  it("reads pounds typed any sensible way", () => {
    expect([parsePounds("45"), parsePounds("£45.50"), parsePounds("45.5"), parsePounds(" 0 ")]).toEqual([4500, 4550, 4550, 0]);
    expect([parsePounds(""), parsePounds("abc"), parsePounds("4.555"), parsePounds("-5")]).toEqual([null, null, null, null]);
  });
  it("writes the hours and closed days out", () => {
    expect(hoursText(start.hours)).toBe("Mon–Fri, 09:00–17:00");
    expect(daysText([1, 3, 4, 5])).toBe("Mon, Wed–Fri");
    expect(closedDaysText(start.hours, "bank holidays")).toBe("weekends and bank holidays");
    expect(closedDaysText({ ...start.hours, days: [2, 3, 4, 5] })).toBe("Mondays and weekends");
    expect(salonClosedReason("2027-01-11", [], { ...start.hours, days: [2, 3, 4, 5] })).toBe("Closed Mondays");
  });
  it("fits sizes to weights, and refits when one is added or switched off", () => {
    expect(start.sizes.map((z) => sizeRange(start, z))).toEqual(["under 10kg", "10–20kg", "20–35kg", "35kg+"]);
    expect([4, 10, 19.9, 20, 60].map((kg) => sizeFromWeight(start, kg))).toEqual(["small", "medium", "medium", "large", "giant"]);
    const xl = { id: "xl", label: "Colossal", fromKg: 55, extraMin: 60, extraPrice: 3000 };
    const more: SalonSettings = { ...start, sizes: [...start.sizes, xl] };
    expect(sizeRange(more, more.sizes[3])).toBe("35–55kg");
    expect(sizeFromWeight(more, 60)).toBe("xl");
    expect(priceFor(more, "full_groom", { size: "xl", temperament: [], coat: "good" }).total).toBe(7500);
    const fewer: SalonSettings = { ...start, sizes: start.sizes.map((z) => (z.id === "medium" ? { ...z, off: true } : z)) };
    expect(sizeRange(fewer, fewer.sizes[0])).toBe("under 20kg");
    expect(sizeFromWeight(fewer, 15)).toBe("small");
    expect(() => readSize({ label: "Tiny", fromKg: 10, extraMin: 0, extraPrice: 0 }, "t", start)).toThrow("Medium already starts at 10kg");
  });
  it("adds extras to the price, time and name", () => {
    const f = { size: "medium", temperament: [], coat: "good" as const };
    expect(priceFor(start, "full_groom", f, ["teeth"]).total).toBe(5500);
    expect(planDuration(start, "full_groom", f, ["teeth"]).groomMin).toBe(145);
    expect(groomLabel(start, { packageId: "full_groom", addOnIds: ["teeth"] })).toBe("Full groom + Teeth brushing");
  });
  it("asks for the skill a size needs, and stops once that skill is removed", () => {
    const f = { size: "giant", temperament: ["reactive" as const], coat: "good" as const };
    expect(requiredSkills(start, "full_groom", f).sort()).toEqual(["large_breeds", "reactive_dogs"]);
    expect(requiredSkills({ ...start, skills: start.skills.filter((k) => k.id !== "large_breeds") }, "full_groom", f)).toEqual(["reactive_dogs"]);
  });
  it("says 'from' until prices are confirmed, then only where bigger dogs cost more", () => {
    const [full, , , , nails] = start.packages;
    expect([saysFrom(start, full), saysFrom(start, nails)]).toEqual([true, true]);
    const sure = { ...start, pricesConfirmed: true };
    expect([saysFrom(sure, full), saysFrom(sure, nails)]).toEqual([true, false]);
  });
  it("refuses hours and policies that can't work", () => {
    expect(() => readHours({ days: [], openMin: 540, closeMin: 1020 })).toThrow("at least one day");
    expect(() => readHours({ days: [1], openMin: 600, closeMin: 600 })).toThrow("at least an hour");
    expect(readHours({ days: [6, 3, 1, 3, 7], openMin: 540, closeMin: 1020 }).days).toEqual([1, 3]);
    expect(() => readPolicy({ ...start.policy, cancellationHours: 0 })).toThrow("notice");
    expect(() => readPolicy({ ...start.policy, wording: " " })).toThrow("wording");
    expect(() => readPolicy({ ...start.policy, depositAmount: 0 })).toThrow("deposit");
  });
  it("hides the price of anything that's switched off", () => {
    const s = publicSettings({ ...start, packages: start.packages.map((p) => ({ ...p, off: true as const })) });
    expect(s.packages[0]).toMatchObject({ name: "Full groom", basePrice: 0, description: "" });
  });
});

describe("the owner's settings", () => {
  it("only the owner can read or change them", async () => {
    for (const who of [null, "client", "staff"]) {
      expect((await call("/api/admin/settings", "GET", undefined, who)).status).toBe(who ? 403 : 401);
      expect((await call("/api/admin/settings", "PATCH", { pricesConfirmed: true }, who)).status).toBe(who ? 403 : 401);
      expect((await call("/api/admin/settings/packages/full_groom", "PATCH", { basePrice: 1 }, who)).status).toBe(who ? 403 : 401);
    }
  });

  it("a new price and length apply to new visits and leave booked ones alone", async () => {
    const first = await book();
    expect(first.status).toBe(201);
    const was = first.body.booking as Booking;
    expect((await call("/api/admin/settings/packages/full_groom", "PATCH", { basePrice: 6000, durationMin: 180 })).status).toBe(200);
    expect((await call("/api/tenant", "GET", undefined, null)).body.salon.packages[0]).toMatchObject({ basePrice: 6000, durationMin: 180 });
    const second = await book({ owner: { ...owner, mobile: "07700900556" } });
    expect(second.body.booking.price.total).toBe(6000);
    expect(second.body.booking.readyMin - second.body.booking.startMin).toBe(180);
    const all = (await call(`/api/admin/bookings?from=${was.date}&to=${was.date}`)).body.bookings;
    expect(all.find((b: Booking) => b.id === was.id)).toMatchObject({ price: was.price, startMin: was.startMin, readyMin: was.readyMin, endMin: was.endMin });
  });

  it("asks a client to look again if the price or policy changed while they were booking", async () => {
    const shown = { total: 4500, deposit: 1000, terms: { cancellationHours: 48, keepDeposit: true, wording: start.policy.wording } };
    await call("/api/admin/settings/packages/full_groom", "PATCH", { basePrice: 6000 });
    expect((await book({ shown })).status).toBe(409);
    expect((await book({ shown: { ...shown, total: 6000 } })).status).toBe(201);
  });

  it("a visit keeps the cancellation terms it was booked on", async () => {
    const b = (await book()).body.booking as Booking;
    expect(b.terms).toMatchObject({ cancellationHours: 48, keepDeposit: true });
    const policy = { depositEnabled: true, depositAmount: 2000, cancellationHours: 72, keepDeposit: false };
    expect((await call("/api/admin/settings", "PATCH", { policy: { ...policy, wording: standardWording(policy) } })).status).toBe(200);
    const next = (await book({ owner: { ...owner, mobile: "07700900557" } })).body.booking as Booking;
    expect(next).toMatchObject({ terms: { cancellationHours: 72, keepDeposit: false }, price: { deposit: 2000 } });
    const kept = (await call(`/api/admin/bookings?from=${b.date}&to=${b.date}`)).body.bookings.find((x: Booking) => x.id === b.id);
    expect(kept).toMatchObject({ terms: { cancellationHours: 48, keepDeposit: true }, price: { deposit: 1000 } });
  });

  it("adds a package and an extra, books them, then takes them off the list", async () => {
    const p = await call("/api/admin/settings/packages", "POST", { name: "Hand strip", category: "tidy", basePrice: 5500, durationMin: 60, description: "For wiry coats.", sizeScales: false });
    const a = await call("/api/admin/settings/add-ons", "POST", { name: "Ear clean", price: 400, durationMin: 5 });
    expect([p.status, a.status]).toEqual([201, 201]);
    const want = { packageId: p.body.id, addOnIds: [a.body.id] };
    const at = await slot(`packageId=${p.body.id}&addOns=${a.body.id}&size=small`);
    const b = await call("/api/bookings", "POST", { ...want, ...at, owner, dog, intake }, null);
    expect(b.body.booking.price).toMatchObject({ base: 5500, addOns: 400, total: 5900 });
    await call(`/api/admin/settings/packages/${p.body.id}`, "PATCH", { off: true });
    const again = await call("/api/bookings", "POST", { ...want, ...at, owner: { ...owner, mobile: "07700900558" }, dog, intake }, null);
    expect(again.status).toBe(409);
    const open = (await call("/api/tenant", "GET", undefined, null)).body.salon.packages.find((x: any) => x.id === p.body.id);
    expect(open).toMatchObject({ name: "Hand strip", off: true, basePrice: 0 });
  });

  it("says plainly what's wrong with a price, name or size", async () => {
    const bad = async (path: string, body: unknown) => { const r = await call(`/api/admin/settings/${path}`, "PATCH", body); return [r.status, r.body.error ?? r.body.message]; };
    expect(await bad("packages/full_groom", { basePrice: null })).toEqual([400, "Enter a price, up to £1,000"]);
    expect(await bad("packages/full_groom", { basePrice: 0 })).toEqual([400, "Enter a price, up to £1,000"]);
    expect(await bad("packages/full_groom", { name: "de-shed" })).toEqual([400, "There's already one called de-shed"]);
    expect(await bad("sizes/large", { fromKg: 10 })).toEqual([400, "Medium already starts at 10kg. Change that one first."]);
    expect((await bad("packages/nope", { basePrice: 100 }))[0]).toBe(404);
    for (const p of start.packages.slice(1)) await call(`/api/admin/settings/packages/${p.id}`, "PATCH", { off: true });
    expect(await bad("packages/full_groom", { off: true })).toEqual([400, "Keep at least one package on offer, or nobody can book"]);
  });

  it("a new skill decides who can be booked", async () => {
    const skill = await call("/api/admin/settings/skills", "POST", { label: "Hand-stripping" });
    expect(skill.status).toBe(201);
    await call("/api/admin/settings/packages/tidy_bandana", "PATCH", { requiresSkills: [skill.body.id] });
    const who = async () => (await call(`/api/availability?packageId=tidy_bandana&size=small`, "GET", undefined, null)).body;
    expect((await who()).days.some((d: any) => d.available)).toBe(false);
    const kerry = (await call("/api/admin/groomers")).body.groomers.find((g: any) => g.id === "gr_kerry");
    await call("/api/admin/groomers/gr_kerry", "PATCH", { skills: [...kerry.skills, skill.body.id] });
    const open = await who();
    expect(open.days.some((d: any) => d.available)).toBe(true);
    const at = await slot("packageId=tidy_bandana&size=small");
    const b = await call("/api/bookings", "POST", { packageId: "tidy_bandana", ...at, owner, dog, intake }, null);
    expect(b.body.booking.groomerId).toBe("gr_kerry");
    await call(`/api/admin/settings/skills/${skill.body.id}`, "DELETE");
    expect((await who()).groomers.length).toBeGreaterThan(1);
  });

  it("a new dog size can be booked at its own price", async () => {
    const z = await call("/api/admin/settings/sizes", "POST", { label: "Toy", fromKg: 4, extraPrice: 250, extraMin: 5 });
    expect(z.body.salon.sizes.map((x: any) => x.label)).toEqual(["Small", "Toy", "Medium", "Large", "Giant"]);
    const r = await book({ dog: { ...dog, size: z.body.id } });
    expect(r.body.booking).toMatchObject({ sizeAtBooking: z.body.id, price: { sizeUplift: 250, total: 4750 } });
    expect((await book({ owner: { ...owner, mobile: "07700900559" }, dog: { ...dog, size: "huge" } })).status).toBe(400);
  });

  it("new hours change what can be booked, and count the visits left outside them", async () => {
    const b = (await book()).body.booking as Booking;
    const day = isoWeekday(b.date);
    const r = await call("/api/admin/settings", "PATCH", { hours: { days: [1, 2, 3, 4, 5].filter((d) => d !== day), openMin: 600, closeMin: 960 } });
    expect(r.body.affectedBookings).toBeGreaterThan(0);
    const av = (await call("/api/availability?packageId=nail_paw&size=small&days=21", "GET", undefined, null)).body.days;
    expect(av.filter((d: any) => isoWeekday(d.date) === day).every((d: any) => !d.available)).toBe(true);
    const at = await slot("packageId=nail_paw&size=small");
    expect(at.startMin).toBeGreaterThanOrEqual(600);
    expect((await call(`/api/admin/bookings?from=${b.date}&to=${b.date}`)).body.bookings.find((x: Booking) => x.id === b.id).status).toBe("booked");
  });

  it("a yearly plan's visits keep their price when a package goes up", async () => {
    const list = (await call("/api/admin/series?status=active")).body.series;
    const before = (await call(`/api/admin/series/${list[0].id}`)).body.bookings.filter((b: Booking) => b.status === "booked" && b.date > salonNow().date);
    await call(`/api/admin/settings/packages/${list[0].packageId}`, "PATCH", { basePrice: 9900 });
    const same = (await call(`/api/admin/series/${list[0].id}`)).body.bookings.filter((b: Booking) => b.status === "booked" && b.date > salonNow().date);
    expect(same.map((b: Booking) => b.price.total)).toEqual(before.map((b: Booking) => b.price.total));
  });
});

describe("no double-booking", () => {
  it("two people taking the last place at the same moment: one gets it, one is told", async () => {
    // Only Kerry can do this one, so there's nobody else to give the second person.
    const skill = (await call("/api/admin/settings/skills", "POST", { label: "Hand-stripping" })).body.id;
    await call("/api/admin/settings/packages/tidy_bandana", "PATCH", { requiresSkills: [skill] });
    await call("/api/admin/groomers/gr_kerry", "PATCH", { skills: [skill] });
    const at = await slot("packageId=tidy_bandana&size=small");
    const go = (n: number) => app.request("/api/bookings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ packageId: "tidy_bandana", ...at, owner: { ...owner, mobile: `0770090060${n}` }, dog, intake }) }, env, ctx);
    const got = await Promise.all([1, 2, 3].map(go));
    expect(got.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    const day = (await call(`/api/admin/bookings?from=${at.date}&to=${at.date}`)).body.bookings.filter((b: Booking) => b.groomerId === "gr_kerry" && !["cancelled", "no_show"].includes(b.status)).sort((a: Booking, b: Booking) => a.startMin - b.startMin);
    for (let i = 1; i < day.length; i++) expect(day[i].startMin).toBeGreaterThanOrEqual(day[i - 1].endMin);
  });

  it("the store itself refuses an overlap, on a new visit or a moved one", async () => {
    const today = "2026-03-02";
    const db = fakeD1();
    await seedD1(db, { today });
    for (const repo of [d1Repository(db), await memoryRepository(undefined, { fresh: true, today })]) {
      const a = (await repo.bookings.list({ status: "booked" }))[0];
      const copy = (over: Partial<Booking>): Booking => ({ ...a, id: crypto.randomUUID(), reference: crypto.randomUUID().slice(0, 8), date: "2026-12-14", seriesId: undefined, ...over }) as Booking;
      const x = await repo.bookings.insert(copy({ startMin: 600, readyMin: 690, endMin: 700 }));
      await expect(repo.bookings.insert(copy({ startMin: 690, readyMin: 750, endMin: 760 }))).rejects.toThrow(SlotTaken);
      const y = await repo.bookings.insert(copy({ startMin: 700, readyMin: 750, endMin: 760 }));
      await expect(repo.bookings.update(y.id, { startMin: 650 })).rejects.toThrow(SlotTaken);
      // Moving a groom along never gets held up, and a cancelled visit frees its time.
      await repo.bookings.update(y.id, { status: "checked_in" });
      await repo.bookings.update(x.id, { status: "cancelled" });
      await repo.bookings.update(y.id, { startMin: 650 });
      await expect(repo.bookings.update(x.id, { status: "booked" })).rejects.toThrow(SlotTaken);
    }
  });
});

describe("Facebook posts", () => {
  it("have one photo", async () => {
    const { id: dogId } = (await call("/api/admin/dogs")).body.dogs.find((d: any) => d.socialPhotoConsent);
    const r = await call("/api/admin/facebook/posts", "POST", { action: "draft", caption: "Fresh from the salon", dogId, photoUrl: "/assets/photos/after.jpg", beforeUrl: "/x.jpg" });
    expect(r.status).toBe(201);
    expect(r.body.post).toMatchObject({ photoUrl: "/assets/photos/after.jpg" });
    expect("beforeUrl" in r.body.post).toBe(false);
  });
});

describe("Facebook subjects", () => {
  const list = async () => (await call("/api/admin/facebook")).body.subjects as { id: string; name: string; words: string }[];

  it("fills in the details, and starts a sentence with a capital", () => {
    expect(fillWords("✨ Hello! [Dog Name] came in. We love [dog name].", {})).toBe("✨ Hello! This gorgeous pup came in. We love this gorgeous pup.");
    expect(fillWords("[dog name] is home. [booking link]", { "dog name": "Biscuit", "booking link": "https://x.test/book" })).toBe("Biscuit is home. https://x.test/book");
    expect(unknownDetail("Hi [dog name] and [dgo]")).toBe("[dgo]");
    for (const s of start.postSubjects) expect(unknownDetail(s.words)).toBeNull();
  });

  it("can be added, reworded and removed by the owner, and posts keep their words", async () => {
    const made = await call("/api/admin/settings/subjects", "POST", { name: " Meet  the team ", words: "Say hello to Kerry!\n\n[booking link]" });
    expect(made.status).toBe(201);
    expect((await list()).at(-1)).toEqual({ id: made.body.id, name: "Meet the team", words: "Say hello to Kerry!\n\n[booking link]" });
    const { id } = (await call("/api/admin/facebook/posts", "POST", { action: "draft", template: made.body.id, caption: "Say hello to Kerry!" })).body.post;

    expect((await call("/api/admin/settings/subjects/makeover", "PATCH", { words: "Fresh from the salon: [dog name]" })).status).toBe(200);
    expect((await list()).find((s) => s.id === "makeover")).toEqual({ id: "makeover", name: "Makeover", words: "Fresh from the salon: [dog name]" });

    expect((await call(`/api/admin/settings/subjects/${made.body.id}`, "DELETE")).status).toBe(200);
    expect((await list()).map((s) => s.id)).toEqual(start.postSubjects.map((s) => s.id));
    expect((await call("/api/admin/facebook")).body.posts.find((p: any) => p.id === id).caption).toBe("Say hello to Kerry!");
  });

  it("says plainly what's wrong, and lets only the owner in", async () => {
    const add = (json: unknown, who: string | null = "owner") => call("/api/admin/settings/subjects", "POST", json, who);
    expect((await add({ name: "makeover", words: "Hi" })).body.error).toMatch(/already one called/);
    expect((await add({ name: "Quiz", words: "  " })).body.error).toMatch(/Add the words/);
    expect((await add({ name: "Quiz", words: "Hi [dgo]" })).body.error).toMatch(/can't fill in \[dgo\]/);
    for (const who of ["staff", "client", null]) expect([401, 403]).toContain((await add({ name: "Quiz", words: "Hi" }, who)).status);
    expect((await call("/api/tenant", "GET", undefined, null)).body.salon.postSubjects).toBeUndefined();
  });

  it("a cancelled booking's post uses her words, and that subject can't be removed", async () => {
    await call(`/api/admin/settings/subjects/${SLOT_SUBJECT}`, "PATCH", { words: "Space! [day and time] with [groomer], [service]. [booking link]" });
    const today = salonNow().date;
    const b = (await call(`/api/admin/bookings?from=${today}&to=${addDays(today, 60)}`)).body.bookings.find((x: Booking) => x.status === "booked");
    const { facebookDraft } = (await call(`/api/admin/bookings/${b.id}/cancel`, "POST", {})).body;
    expect(facebookDraft.template).toBe(SLOT_SUBJECT);
    expect(facebookDraft.caption).toMatch(/^Space! \w{3} \d+ \w{3}.* at \d\d:\d\d with \w+, [a-z &-]+\. http.*\/book\?date=\d{4}-\d\d-\d\d&time=\d+$/);
    expect((await call(`/api/admin/settings/subjects/${SLOT_SUBJECT}`, "DELETE")).status).toBe(409);
  });

  it("settings saved before subjects could be edited still have them", async () => {
    const { postSubjects, ...before } = start;
    const db = fakeD1();
    await seedD1(db);
    for (const repo of [d1Repository(db), await memoryRepository(undefined, { fresh: true })]) {
      await repo.settings.insert({ ...before, pricesConfirmed: true } as SalonSettings);
      expect(await loadSalon(repo)).toMatchObject({ pricesConfirmed: true, postSubjects });
    }
  });
});
