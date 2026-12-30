import { describe, expect, it } from "vitest";
import { cancellationTier, feeFor, freeUntil, type HeldBy } from "../src/shared/cancellation";
import { colourMayStart, coverage, covers, patchTestGate, statusOn, type PatchTest } from "../src/shared/patch-test";
import { cancellationLine, choicesFor, problemWith } from "../src/shared/phone-cancellation";
import { clock, longDay, monthYear, shortDay } from "../src/shared/when";

const test = (at: string, result: PatchTest["result"] = "clear", id = at): PatchTest => ({ id, at, result });
const gate = (appointment: string, tests: PatchTest[], overridden = false) => patchTestGate({ needsPatchTest: true, appointment, tests, overridden });

describe("patch test: 48 hours to 3 weeks", () => {
  const thursday = test("2027-01-07T17:30:00Z");

  it("opens at exactly 48 hours, and not a minute before", () => {
    expect(gate("2027-01-09T17:30:00Z", [thursday])).toEqual({ open: true, because: "clear" });
    expect(gate("2027-01-09T17:29:00Z", [thursday])).toEqual({ open: false, because: "too-soon" });
  });
  it("counts the whole of the last day, whatever time the test was", () => {
    expect(covers(thursday, "2027-01-28T19:45:00Z")).toBe(true);
    expect(gate("2027-01-29T08:00:00Z", [thursday])).toEqual({ open: false, because: "expired" });
  });
  it("keeps 48 real hours when the clocks go forward and back", () => {
    // Clocks go forward on Sunday 28 March 2027 and back on Sunday 31 October 2027.
    const spring = coverage(test("2027-03-27T10:00:00Z"));
    expect([shortDay(spring.from), clock(spring.from)]).toEqual(["Mon 29 Mar", "11:00"]);
    const autumn = coverage(test("2027-10-30T09:00:00Z")); // 10:00 on the salon's clock
    expect([shortDay(autumn.from), clock(autumn.from)]).toEqual(["Mon 1 Nov", "09:00"]);
  });
  it("counts the last day on the salon's calendar when the clocks change in between", () => {
    const march = test("2027-03-20T12:00:00Z");
    expect(coverage(march).lastDay).toBe("2027-04-10");
    // 23:30 in Livingston on the 10th, and half past midnight on the 11th.
    expect(covers(march, "2027-04-10T22:30:00Z")).toBe(true);
    expect(covers(march, "2027-04-10T23:30:00Z")).toBe(false);
    const october = test("2027-10-16T11:00:00Z");
    expect(covers(october, "2027-11-06T23:30:00Z")).toBe(true);
  });
  it("never lets an override, or a later clear test, outrank a reaction", () => {
    const tests = [test("2026-05-01T10:00:00Z", "reaction"), thursday];
    expect(gate("2027-01-20T10:00:00Z", tests, true)).toEqual({ open: false, because: "reaction" });
    expect(colourMayStart({ needsPatchTest: true, appointment: "2027-01-20T10:00:00Z", tests, overridden: true })).toBe(false);
    expect(statusOn(tests, "2027-01-20T10:00:00Z")).toBe("reaction");
  });
  it("lets a booked test hold the visit, but not start the colour", () => {
    const booked = { needsPatchTest: true, appointment: "2027-01-20T10:00:00Z", tests: [test("2027-01-07T17:30:00Z", "booked")] };
    expect(patchTestGate(booked)).toEqual({ open: true, because: "booked" });
    expect(colourMayStart(booked)).toBe(false);
    expect(colourMayStart({ ...booked, overridden: true })).toBe(true);
  });
  it("never treats a test with no recorded result as clear", () => {
    const pending = { needsPatchTest: true, appointment: "2027-01-20T10:00:00Z", tests: [test("2027-01-07T17:30:00Z", "pending")] };
    expect(colourMayStart(pending)).toBe(false);
    expect(statusOn(pending.tests, "2027-01-12T10:00:00Z")).toBe("to-check");
  });
  it("covers one visit by override when there is no test at all", () => {
    expect(gate("2027-01-20T10:00:00Z", [])).toEqual({ open: false, because: "none" });
    expect(gate("2027-01-20T10:00:00Z", [], true)).toEqual({ open: true, because: "override" });
  });
  it("stays clear on the record while the next test is in the diary", () => {
    expect(statusOn([thursday, test("2027-02-10T10:00:00Z", "booked")], "2027-01-12T10:00:00Z")).toBe("clear");
  });
  it("walks through the other statuses", () => {
    expect(statusOn([], "2027-01-12T10:00:00Z")).toBe("none");
    expect(statusOn([test("2027-01-20T10:00:00Z", "booked")], "2027-01-12T10:00:00Z")).toBe("booked");
    expect(statusOn([thursday], "2027-01-08T10:00:00Z")).toBe("settling");
    expect(statusOn([thursday], "2027-02-20T10:00:00Z")).toBe("expired");
  });
  it("ignores services that need no test", () => {
    expect(patchTestGate({ needsPatchTest: false, appointment: "2027-01-20T10:00:00Z", tests: [] })).toEqual({ open: true, because: "not-needed" });
  });
});

describe("cancellations", () => {
  const visit = "2027-01-23T11:00:00Z";
  const card: HeldBy = { kind: "card", last4: "1881" };
  const deposit: HeldBy = { kind: "deposit", pence: 2000 };

  it("is free at exactly 48 hours and half price at 47h59", () => {
    expect(cancellationTier(visit, "2027-01-21T11:00:00Z")).toBe("free");
    expect(cancellationTier(visit, "2027-01-21T11:01:00Z")).toBe("late");
  });
  it("turns to the full fee on the day itself", () => {
    expect(cancellationTier(visit, "2027-01-22T23:59:00Z")).toBe("late");
    expect(cancellationTier(visit, "2027-01-23T00:00:00Z")).toBe("same-day");
  });
  it("takes the day from the salon's clock, not UTC", () => {
    // 23:30 UTC on 9 June is already half past midnight on the 10th in Livingston.
    expect(cancellationTier("2027-06-10T09:00:00Z", "2027-06-09T23:30:00Z")).toBe("same-day");
  });
  it("counts silence, or ringing after the start, as a missed visit", () => {
    expect(cancellationTier(visit, null)).toBe("no-show");
    expect(cancellationTier(visit, visit)).toBe("no-show");
  });
  it("gives 48 real hours over a clock change", () => {
    // 11:00 on Monday 29 March 2027, the day after the clocks go forward.
    const until = freeUntil("2027-03-29T10:00:00Z");
    expect([shortDay(until), clock(until)]).toEqual(["Sat 27 Mar", "10:00"]);
  });
  it("works out the fee from the estimate or the deposit", () => {
    expect(feeFor("late", card, 8500)).toEqual({ action: "charge-card", pence: 4250, last4: "1881" });
    expect(feeFor("no-show", card, 8500)).toMatchObject({ pence: 8500 });
    expect(feeFor("late", deposit, 8500)).toEqual({ action: "keep-deposit", pence: 2000 });
    expect(feeFor("free", deposit, 8500)).toEqual({ action: "refund-deposit", pence: 2000 });
    expect(feeFor("free", card, null)).toEqual({ action: "none" });
  });
  it("leaves it to a person when there is no price, or nothing held", () => {
    expect(feeFor("late", card, null)).toEqual({ action: "decide", why: "no-price" });
    expect(feeFor("same-day", { kind: "nothing" }, 8500)).toEqual({ action: "decide", why: "nothing-held" });
  });
});

describe("what staff may decide", () => {
  const late = feeFor("late", { kind: "card", last4: "1881" }, 8500);

  it("needs a reason to let someone off", () => {
    expect(problemWith({ kind: "let-off", reason: "  a " }, late)).toMatch(/say why/);
    expect(problemWith({ kind: "let-off", reason: "Unwell" }, late)).toBeNull();
  });
  it("won't charge more than the policy, nothing, or part of a penny", () => {
    expect(problemWith({ kind: "charge", pence: 4250 }, late)).toBeNull();
    expect(problemWith({ kind: "charge", pence: 4251 }, late)).toMatch(/more than the policy/);
    for (const pence of [0, -1, 10.5, NaN]) expect(problemWith({ kind: "charge", pence }, late)).toMatch(/amount/);
  });
  it("won't charge a free cancellation, or one with nothing held", () => {
    expect(problemWith({ kind: "charge", pence: 100 }, { action: "none" })).toMatch(/choices/);
    expect(choicesFor({ action: "decide", why: "nothing-held" })).toEqual(["let-off"]);
  });
  it("writes the line that goes in the log", () => {
    const base = { client: "Nina Forsyth", startsAt: "2027-01-23T11:00:00Z", rangAt: "2027-01-21T11:24:00Z", by: "Kirsty" };
    const card: HeldBy = { kind: "card", last4: "1881" };
    const deposit: HeldBy = { kind: "deposit", pence: 2000 };
    expect(cancellationLine({ ...base, held: card, decision: { kind: "charge", pence: 4250 } })).toBe("Nina Forsyth cancelled by phone. Charged £42.50. By Kirsty.");
    expect(cancellationLine({ ...base, held: deposit, decision: { kind: "let-off", reason: "Unwell. " } })).toBe("Nina Forsyth cancelled by phone. Let off: Unwell. Deposit £20 refunded. By Kirsty.");
    expect(cancellationLine({ ...base, rangAt: null, held: deposit, decision: { kind: "keep-deposit" } })).toBe("Nina Forsyth didn't turn up. Deposit £20 kept. By Kirsty.");
  });
});

describe("dates in words", () => {
  it("writes them the salon's way", () => {
    expect(longDay("2027-01-09")).toBe("Saturday 9 January");
    expect(shortDay("2027-09-02T10:00:00Z")).toBe("Thu 2 Sep");
    expect(clock("2027-07-01T09:05:00Z")).toBe("10:05");
    expect(monthYear("2027-01-06")).toBe("January 2027");
  });
});
