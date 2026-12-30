"use server";

import { hours } from "@/content/site";
import { api, live, Refused } from "@/lib/booking-api";
import { bookingEmail, readDraft, type Draft, type FieldErrors } from "@/lib/booking-request";
import { testInstant, timesToAskFor, type Times } from "@/lib/booking-times";
import { clock, salonDay, salonMinutes } from "@/lib/clock";
import type { BookingInput, Hold, HoldInput, Intent, PatchTestChoice, RefusalCode } from "@/lib/salon/contract";

export type Made = { reference: string | null; confirmed: boolean; day: string | null; time: string | null };

export type BookingState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  /** The diary said no, for a reason the client can act on. */
  | { status: "refused"; code: RefusalCode; message: string }
  /** Booked, or requested, in the salon's own diary. */
  | { status: "made"; made: Made }
  | { status: "test-made"; made: Made }
  /** No diary: the request reached the salon by webhook. */
  | { status: "sent" }
  /** No diary and no webhook: the client sends the email themselves. */
  | { status: "handoff"; email: string }
  | { status: "failed"; email: string };

export type TimesQuery = { serviceId: string; tier: string | null; from: string | null; date: string | null; test: { date: string; startMin: number | null } | null };

const DAYS = 21;

export async function findTimes({ serviceId, tier, from, date, test }: TimesQuery): Promise<Times | null> {
  const testAt = test ? testInstant(test, hours) : null;
  if (!live) return timesToAskFor(hours, { from, date, testAt });
  try {
    const found = await api.availability({ serviceId, tier, from, date, days: DAYS, patchTestAt: testAt });
    return {
      days: found.days.map((d) => ({ date: d.date, closes: clock(d.closeMin), state: d.state })),
      date: found.date,
      times: found.slots.map((s) => ({ value: String(s.startMin), label: clock(s.startMin), stylistIds: s.stylistIds })),
    };
  } catch (error) {
    report("times", error);
    return null;
  }
}

/** Keeps the time while the client fills in the last step. */
export async function holdTime(input: HoldInput): Promise<{ hold: Hold } | { refused: string } | null> {
  if (!live) return null;
  try {
    return { hold: await api.hold(input) };
  } catch (error) {
    if (error instanceof Refused) return { refused: error.message };
    report("hold", error);
    return null;
  }
}

export async function startPayment(holdId: string, kind: "card" | "deposit"): Promise<Intent | null> {
  if (!live) return null;
  try {
    return await api.intent({ holdId, kind });
  } catch (error) {
    report("payment", error);
    return null;
  }
}

function patchTestChoice({ patch, test }: Draft): PatchTestChoice {
  if (patch === "ask") return { kind: "ask" };
  if (patch !== "first" || !test) return { kind: "not-needed" };
  return test.startMin === null ? { kind: "walk-in", date: test.date } : { kind: "book", date: test.date, startMin: test.startMin };
}

async function bookLive(draft: Draft): Promise<BookingState> {
  const client = { ...draft.client, email: draft.client.email || undefined };
  if (draft.patch === "only") {
    const test = draft.test!;
    if (test.startMin === null) return { status: "test-made", made: { reference: null, confirmed: true, day: test.date, time: null } };
    const made = await api.bookPatchTest({ date: test.date, startMin: test.startMin, client });
    return { status: "test-made", made: { reference: made.reference, confirmed: true, day: made.date, time: clock(made.startMin) } };
  }
  const input: BookingInput = {
    serviceId: draft.service.id,
    stylistId: draft.stylistId,
    date: draft.date,
    startMin: Number(draft.time),
    holdId: draft.holdId,
    client,
    patchTest: patchTestChoice(draft),
    mentorCheckSeen: draft.mentorCheckSeen,
    drink: draft.drink,
    dog: draft.dog,
    notes: draft.notes,
    payment: draft.pay !== "by-phone" && draft.intentId ? { kind: draft.pay, intentId: draft.intentId } : { kind: "by-phone" },
    policyVersion: draft.policyVersion,
  };
  const { booking } = await api.book(input);
  const start = new Date(booking.startsAt);
  return { status: "made", made: { reference: booking.reference, confirmed: booking.status === "confirmed", day: salonDay(start), time: clock(salonMinutes(start)) } };
}

export async function book(_: BookingState, form: FormData): Promise<BookingState> {
  const result = readDraft(form);
  if (!result.ok) return { status: "invalid", errors: result.errors };
  const { draft } = result;

  // Hidden from people. Anything that fills it in is told what it wants to hear.
  if (form.get("website")) return { status: "sent" };

  const email = bookingEmail(draft);
  try {
    if (live) return await bookLive(draft);
    const webhook = process.env.BOOKING_WEBHOOK_URL;
    if (!webhook) return { status: "handoff", email };
    const { service, client, ...rest } = draft;
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ service: service.id, serviceName: service.name, ...client, ...rest, policyAcceptedAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Webhook answered ${response.status}`);
    return { status: "sent" };
  } catch (error) {
    if (error instanceof Refused) return { status: "refused", code: error.refusal.code, message: error.message };
    report("booking", error);
    return { status: "failed", email };
  }
}

/** The reason only: never the client's details. */
function report(what: string, error: unknown) {
  console.error(`Booking (${what}):`, error instanceof Error ? error.message : "unknown");
}
