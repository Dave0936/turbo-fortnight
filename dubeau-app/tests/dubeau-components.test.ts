/**
 * What each guardrail shows when it first opens. Doggywood's tests run without a
 * browser, so these render to text and check the words and what is switched off.
 */
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PatchTest } from "../src/shared/patch-test";
import { CancellationForm, noticeLine, penceFrom, type CancellableBooking } from "../src/web/components/CancellationDrawer";
import { PatchTestGateView, type ClosedGate } from "../src/web/components/PatchTestGate";
import { PolicyConsentView, type CardSlot } from "../src/web/components/PolicyConsent";

const phone = { display: "01506 238700", e164: "+441506238700" };
const nothing = () => {};
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
/** The opening tag of the button that holds these words. */
const button = (html: string, words: string) => html.match(new RegExp(`<button[^>]*>(?=(?:(?!</button>).)*${words})`))?.[0];

describe("PatchTestGate", () => {
  const show = (because: ClosedGate["because"], tests: PatchTest[] = [], data: any = null, error: string | null = null) =>
    renderToStaticMarkup(
      h(PatchTestGateView, { gate: { open: false, because }, tests, slots: { data, error, reload: nothing }, phone, onChoose: nothing, onOtherService: nothing, now: new Date("2027-01-06T10:00:00Z") }),
    );
  const slots = { walkIn: { date: "2027-01-06", untilMin: 1170 }, slots: [{ date: "2027-01-07", startMin: 750 }] };

  it("offers a test or a check, and won't go on until a time is picked", () => {
    const html = show("none", [], slots);
    expect(text(html)).toContain("Have one here first");
    expect(text(html)).toContain("Ask the salon to check");
    expect(text(html)).toContain("Walk in today");
    expect(text(html)).toContain("Thu 7 Jan, 12:30");
    expect(button(html, "Book test and choose a time")).toContain("disabled");
  });
  it("shows loading, trouble and no times without opening a way past", () => {
    expect(show("none")).toContain('aria-label="Loading"');
    expect(text(show("none", [], null, "No signal"))).toMatch(/No signal.*Try again/);
    const empty = show("none", [], { walkIn: null, slots: [] });
    expect(text(empty)).toContain("No test times are free online just now");
    expect(button(empty, "Book test and choose a time")).toContain("disabled");
  });
  it("explains a test that has run out", () => {
    const html = text(show("expired", [{ id: "a", at: "2026-10-02T10:00:00Z", result: "clear" }]));
    expect(html).toContain("It was on 2 October, and a patch test lasts three weeks.");
    expect(html).toContain("Ran out 23 Oct");
  });
  it("offers nothing but the phone after a reaction", () => {
    const html = show("reaction", [{ id: "a", at: "2026-10-02T10:00:00Z", result: "reaction" }], slots);
    expect(html).toContain("tel:+441506238700");
    expect(text(html)).not.toMatch(/Have one here first|Ask the salon to check|Book/);
  });
});

describe("PolicyConsent", () => {
  const policy = { version: 1, inUseFrom: "2027-01-06", text: "48 hours' notice or more: no charge." };
  const cardSlot: CardSlot = { keptBy: "Stripe", fields: () => "card fields", confirm: async () => ({ ok: true, intentId: "x" }) };
  const show = (over: object = {}) => renderToStaticMarkup(h(PolicyConsentView, { policy, depositPence: null, phone, onBook: async () => {}, ...over }));

  it("starts unticked and can't book until it is ticked", () => {
    const html = show({ cardSlot });
    expect(html).not.toMatch(/type="checkbox"[^>]*checked/);
    expect(button(html, "Save card and book")).toContain("disabled");
    expect(text(html)).toContain("Please tick the policy box first.");
    expect(text(html)).toContain("Policy version 1, January 2027");
  });
  it("shows every tier and says cancelling is by phone", () => {
    const html = text(show({ cardSlot }));
    expect(html).toMatch(/48 hours or more No charge Less than 48 hours 50%, or your deposit Same day, or no-show 100%, or your deposit/);
    expect(html).toMatch(/by phone only\. 01506 238700/);
  });
  it("never mentions a provider that isn't there", () => {
    const html = show();
    expect(text(html)).not.toMatch(/Stripe|Save a card/);
    expect(button(html, "Send request")).toBeTruthy();
  });
  it("offers a deposit only when the salon has set one", () => {
    expect(text(show({ cardSlot }))).not.toContain("Pay a deposit instead");
    expect(text(show({ cardSlot, depositPence: 2000 }))).toContain("£20 now, taken off your bill.");
  });
  it("stops when the hold has ended", () => {
    const html = show({ cardSlot, hold: { label: "Thu 21 Jan, 10:00", expiresAt: "2020-01-01T00:00:00Z" } });
    expect(text(html)).toContain("Choose a time again");
    expect(button(html, "Save card and book")).toBeUndefined();
  });
});

describe("CancellationDrawer", () => {
  const booking: CancellableBooking = { id: "b", client: "Nina Forsyth", service: "Creamy blonde face-frame", startsAt: "2027-01-23T11:00:00Z", held: { kind: "card", last4: "1881" }, agreedPence: 8500 };
  const show = (over: Partial<CancellableBooking>, now: string) => renderToStaticMarkup(h(CancellationForm, { booking: { ...booking, ...over }, by: "Kirsty", onConfirm: async () => {}, now: new Date(now) }));

  it("shows the fee but chooses nothing for staff", () => {
    const html = show({}, "2027-01-21T11:24:00Z");
    expect(text(html)).toContain("Rang 47 hours 36 minutes before. It was free until 11:00 on Thu 21 Jan.");
    expect(text(html)).toContain("Charge £42.50 From the card ending 1881.");
    expect(html).not.toMatch(/type="radio"[^>]*checked/);
    expect(button(html, "Cancel booking")).toContain("disabled");
  });
  it("shows the log line when the outcome is certain", () => {
    const html = show({}, "2027-01-20T16:05:00Z");
    expect(text(html)).toContain("Nina Forsyth cancelled by phone. No charge. By Kirsty.");
    expect(button(html, "Cancel booking")).not.toContain("disabled");
  });
  it("only allows a missed visit once the start has passed", () => {
    expect(button(show({}, "2027-01-21T11:24:00Z"), "turn up")).toContain("disabled");
    const after = show({}, "2027-01-23T11:20:00Z");
    expect(button(after, "turn up")).not.toContain("disabled");
    expect(text(after)).toContain("Charge £85");
  });
  it("asks for an amount when no price was agreed", () => {
    expect(text(show({ agreedPence: null }, "2027-01-21T11:24:00Z"))).toMatch(/No price was agreed, so enter it\. The policy is 50%/);
  });
  it("keeps the deposit wording for deposits", () => {
    const html = text(show({ held: { kind: "deposit", pence: 2000 } }, "2027-01-21T11:24:00Z"));
    expect(html).toMatch(/Charge nothing more The deposit is kept\..*Let them off The deposit goes back to their card\./);
  });
  it("words the notice for one hour, long waits and the day itself", () => {
    expect(noticeLine("2027-01-23T11:00:00Z", "2027-01-23T09:59:00Z", "same-day")).toBe("Rang on the day itself, 1 hour 1 minute before.");
    expect(noticeLine("2027-01-23T11:00:00Z", "2027-01-03T11:00:00Z", "free")).toBe("Rang 20 days before, so there's no charge.");
  });
  it("reads money typed in pounds, and refuses anything unclear", () => {
    expect([penceFrom("42.50"), penceFrom("£ 42.5"), penceFrom("42")]).toEqual([4250, 4250, 4200]);
    expect([penceFrom(""), penceFrom("42.505"), penceFrom("4,250"), penceFrom("-5")]).toEqual([0, 0, 0, 0]);
  });
});
