import { describe, expect, it } from "vitest";
import { bankHoliday, bankHolidaysIn } from "../src/shared/bank-holidays";
import { addDays, formatDate, isoWeekday, isWeekend, salonClosedReason, salonInstant, salonNow } from "../src/shared/calendar";
import { closedMessage, firstAvailableGroomer, groomerFree, nextAvailableSlot, planDuration, priceFor, requiredSkills, slotsFor, type Ctx } from "../src/shared/scheduling";
import { planReassignment, previewSeries, targetDates } from "../src/shared/series";
import { computeAnalytics, rangeFor, analyticsCSV } from "../src/shared/analytics";
import { startingSettings, type SalonSettings } from "../src/shared/settings";
import type { Booking, Groomer } from "../src/shared/types";

const salon: SalonSettings = startingSettings;
const { hours } = salon;

const g = (id: string, over: Partial<Groomer> = {}): Groomer => ({ id, name: id, initials: id.slice(0, 2).toUpperCase(), role: "Groomer", working: { days: [1, 2, 3, 4, 5], startMin: 540, endMin: 1020 }, skills: [], active: true, ...over });
const bk = (over: Partial<Booking>): Booking =>
  ({ id: crypto.randomUUID(), groomerId: "kerry", date: "2027-01-11", startMin: 600, readyMin: 720, endMin: 735, status: "booked", sizeAtBooking: "medium", intake: { coat: "good", temperament: [], socialPhotoConsent: true, policyAccepted: true }, price: { base: 4500, sizeUplift: 500, addOns: 0, matting: 0, total: 5000, deposit: 1000 }, packageId: "full_groom", dogId: "d1", clientId: "c1", addOnIds: [], statusHistory: [], ...over }) as Booking;
const ctx = (over: Partial<Ctx> = {}): Ctx => ({ groomers: [g("kerry", { skills: ["large_breeds"] }), g("jade", { working: { days: [1, 2, 3, 4], startMin: 540, endMin: 1020 }, skills: ["puppies"] })], leave: [], closed: [], bookings: [], salon, ...over });
const monday = { date: "2027-01-10", minute: 600 }; // "now" = Sunday before

describe("calendar", () => {
  it("knows weekends and Scottish bank holidays", () => {
    expect(salonClosedReason("2026-12-19", [], hours)).toBe("Closed weekends");
    expect(salonClosedReason("2026-12-25", [], hours)).toMatch(/Christmas/);
    expect(salonClosedReason("2027-11-30", [], hours)).toMatch(/St Andrew/);
    expect(salonClosedReason("2027-01-04", [], hours)).toMatch(/2nd January/);
    expect(salonClosedReason("2027-01-05", [], hours)).toBeNull();
  });
  it("works out bank holidays for any year, with the days they move to", () => {
    const days = (y: number) => bankHolidaysIn(y).map((h) => h.date.slice(5)).join(" ");
    // Checked against the "holidays" Python library, which also agrees up to 2050.
    expect(days(2021)).toBe("01-01 01-04 04-02 05-03 05-31 08-02 11-30 12-27 12-28");
    expect(days(2024)).toBe("01-01 01-02 03-29 05-06 05-27 08-05 12-02 12-25 12-26");
    expect(days(2026)).toBe("01-01 01-02 04-03 05-04 05-25 08-03 11-30 12-25 12-28");
    expect(days(2027)).toBe("01-01 01-04 03-26 05-03 05-31 08-02 11-30 12-27 12-28");
    expect(days(2028)).toBe("01-03 01-04 04-14 05-01 05-29 08-07 11-30 12-25 12-26");
    expect(bankHoliday("2028-01-04")).toBe("2nd January (substitute day)");
    for (let y = 2026; y < 2070; y++) {
      const list = bankHolidaysIn(y);
      expect(new Set(list.map((h) => h.date)).size).toBe(9);
      for (const h of list) expect(isWeekend(h.date)).toBe(false);
    }
  });
  it("lets the owner override a bank holiday to open", () => {
    expect(salonClosedReason("2027-05-03", [{ id: "x", date: "2027-05-03", reason: "Open", kind: "open_override" }], hours)).toBeNull();
  });
  it("formats like the design system", () => {
    expect(formatDate("2026-12-21")).toBe("Mon 21 Dec");
    expect(isoWeekday("2026-12-21")).toBe(1);
  });
  it("converts salon-local time across BST", () => {
    expect(salonInstant("2027-07-05", 600).toISOString()).toBe("2027-07-05T09:00:00.000Z");
    expect(salonInstant("2027-01-05", 600).toISOString()).toBe("2027-01-05T10:00:00.000Z");
    expect(salonNow(new Date("2027-07-05T09:00:00Z"))).toEqual({ date: "2027-07-05", minute: 600 });
  });
});

describe("durations, buffers and prices", () => {
  it("adds size uplift, buffer and temperament extra time", () => {
    const p = planDuration(salon, "full_groom", { size: "large", temperament: ["nervous"], coat: "good" });
    expect(p).toMatchObject({ groomMin: 150, bufferMin: 30, totalMin: 180 });
    expect(planDuration(salon, "nail_paw", { size: "giant", temperament: [], coat: "good" }).totalMin).toBe(35);
  });
  it("flags matting as surcharge + extra time", () => {
    const f = { size: "small" as const, temperament: [], coat: "matted" as const };
    expect(planDuration(salon, "bath_blowdry", f).groomMin).toBe(90);
    expect(priceFor(salon, "bath_blowdry", f).matting).toBeGreaterThan(0);
  });
  it("requires skills for large and reactive dogs and puppies", () => {
    expect(requiredSkills(salon, "full_groom", { size: "giant", temperament: ["reactive"], coat: "good" }).sort()).toEqual(["large_breeds", "reactive_dogs"]);
    expect(requiredSkills(salon, "puppy_intro", { size: "small", temperament: [], coat: "good" })).toEqual(["puppies"]);
  });
});

describe("slots and capacity", () => {
  it("only generates weekday slots that end by 17:00", () => {
    const s = slotsFor(ctx(), "2027-01-11", 135, { now: monday });
    expect(s[0].label).toBe("09:00");
    expect(s[s.length - 1].startMin + 135).toBeLessThanOrEqual(1020);
    expect(slotsFor(ctx(), "2027-01-16", 60, { now: monday }).every((x) => !x.available)).toBe(true);
  });
  it("runs groomers in parallel but never double-books one", () => {
    const c = ctx({ bookings: [bk({ groomerId: "kerry" })] });
    const at10 = slotsFor(c, "2027-01-11", 135, { now: monday }).find((x) => x.startMin === 600)!;
    expect(at10.groomerIds).toEqual(["jade"]);
    expect(groomerFree(c, c.groomers[0], "2027-01-11", 660, 60).ok).toBe(false);
    const both = ctx({ bookings: [bk({ groomerId: "kerry" }), bk({ groomerId: "jade" })] });
    expect(slotsFor(both, "2027-01-11", 135, { now: monday }).find((x) => x.startMin === 600)!.available).toBe(false);
  });
  it("first available groomer respects skills and leave", () => {
    const c = ctx({ leave: [{ id: "l", groomerId: "kerry", from: "2027-01-11", to: "2027-01-11", kind: "sick" }] });
    expect(firstAvailableGroomer(c, "2027-01-11", 600, 135, [])?.id).toBe("jade");
    expect(firstAvailableGroomer(c, "2027-01-11", 600, 135, ["large_breeds"])).toBeNull();
  });
  it("closed weekend messaging offers the next weekday slot", () => {
    const next = nextAvailableSlot(ctx(), 135, { now: { date: "2026-12-19", minute: 600 } });
    expect(next?.date).toBe("2026-12-21");
    expect(closedMessage([], next, hours, new Date("2026-12-19T12:00:00Z"))).toBe("Closed weekends. Next weekday slot Mon 21 Dec, 09:00");
  });
});

describe("yearly series", () => {
  const input = { intervalWeeks: 6 as const, weekday: 2, startMin: 600, groomerId: "kerry", startDate: "2027-01-04", totalMin: 135 };
  it("creates a year of visits on the chosen weekday", () => {
    const rows = previewSeries(ctx(), input);
    expect(rows.length).toBe(targetDates("2027-01-04", "2028-01-03", 2, 6).length);
    expect(rows.length).toBe(9);
    expect(rows.every((r) => isoWeekday(r.date) <= 5)).toBe(true);
  });
  it("moves visits that hit leave, bank holidays and clashes to the nearest free weekday", () => {
    const c = ctx({
      leave: [{ id: "l", groomerId: "kerry", from: "2027-03-29", to: "2027-04-02", kind: "holiday" }],
      bookings: [bk({ groomerId: "kerry", date: "2027-02-16", startMin: 600, endMin: 735 })],
    });
    const rows = previewSeries(c, input);
    const feb = rows.find((r) => r.targetDate === "2027-02-16")!;
    expect(feb.status).toBe("moved");
    expect(feb.conflict).toBe("clash");
    const mar = rows.find((r) => r.targetDate === "2027-03-30")!;
    expect(mar.conflict).toBe("groomer_leave");
    expect(mar.date).toBe("2027-03-25"); // Mon 29–Fri 2 leave, Fri 26 Good Friday: nearest free is Thu 25
    const bh = previewSeries(ctx(), { ...input, weekday: 1, startDate: "2027-05-03", intervalWeeks: 4 })[0];
    expect(bh.conflict).toBe("bank_holiday");
    expect(isoWeekday(bh.date)).not.toBe(6);
  });
  it("accepts owner overrides and flags bad ones", () => {
    const ok = previewSeries(ctx(), { ...input, overrides: { 2: { date: "2027-02-17", startMin: 660 } } });
    expect(ok[1]).toMatchObject({ status: "manual", date: "2027-02-17" });
    const bad = previewSeries(ctx(), { ...input, overrides: { 2: { date: "2027-02-20", startMin: 660 } } });
    expect(bad[1].status).toBe("unresolved");
  });
});

describe("reassignment", () => {
  it("covers a sick groomer's day and flags what it can't", () => {
    const c = ctx({ groomers: [g("kerry"), g("jade"), g("amy", { skills: ["large_breeds"] })] });
    const day = [bk({ groomerId: "jade", startMin: 540, endMin: 600 }), bk({ groomerId: "jade", startMin: 600, endMin: 660 })];
    c.bookings = [...day, bk({ groomerId: "kerry", startMin: 540, endMin: 720 }), bk({ groomerId: "amy", startMin: 540, endMin: 720 })];
    const plan = planReassignment(c, day, "jade", null, () => []);
    expect(plan[0].toGroomerId).toBeNull();
    expect(plan[0].clash).toBeTruthy();
    expect(plan[1].toGroomerId).toBeNull();
    const plan2 = planReassignment({ ...c, bookings: day }, day, "jade", null, () => []);
    expect(plan2.every((r) => r.toGroomerId)).toBe(true);
  });
});

describe("analytics", () => {
  it("splits series vs one-off capacity and computes revenue", () => {
    const from = "2027-01-11";
    const bookings = [
      bk({ date: from, status: "collected", seriesId: "s1", startMin: 540, endMin: 660 }),
      bk({ date: from, status: "collected", groomerId: "jade", startMin: 540, endMin: 660, dogId: "d2" }),
      bk({ date: from, status: "no_show", groomerId: "jade", startMin: 700, endMin: 760, dogId: "d3" }),
      bk({ date: addDays(from, 42), status: "booked", seriesId: "s1" }),
    ];
    const a = computeAnalytics({ salon, bookings, groomers: ctx().groomers, leave: [], closed: [], series: [{ id: "s1", status: "active" } as never], from, to: from, today: "2027-01-12" });
    expect(a.capacity.utilisation).toBeCloseTo((240 / 960) * 100, 0);
    expect(a.capacity.seriesShareOfBooked).toBe(50);
    expect(a.revenue.realised).toBe(10000);
    expect(a.revenue.projected12m).toBe(5000);
    expect(a.reliability.noShowRate).toBeCloseTo(33.3, 0);
    expect(a.reliability.rebookingRate).toBe(50);
    expect(analyticsCSV(a, "summary")).toMatch(/^metric,value\n/);
    expect(rangeFor("quarter", "2027-05-10")).toMatchObject({ from: "2027-04-01", to: "2027-06-30" });
  });
});
