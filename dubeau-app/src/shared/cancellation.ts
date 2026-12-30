/**
 * What a cancellation costs. Nothing here takes money: it works out the tier,
 * and a member of staff confirms the charge or lets the client off.
 *
 * As supplied, the policy covers "48 hours or more", "24 hours" and "same day or
 * no-show", which leaves 24 to 48 hours unsaid. Here anything under 48 hours but
 * before the day itself is the middle tier. The salon should confirm that.
 */
import { salonDay } from "./patch-test";

export const FREE_NOTICE_HOURS = 48;

export type Tier = "free" | "late" | "same-day" | "no-show";

export const tiers: Record<Tier, { label: string; share: 0 | 0.5 | 1; cost: string }> = {
  free: { label: "48 hours or more", share: 0, cost: "No charge" },
  late: { label: "Less than 48 hours", share: 0.5, cost: "50%, or your deposit" },
  "same-day": { label: "Same day", share: 1, cost: "100%, or your deposit" },
  "no-show": { label: "Missed visit", share: 1, cost: "100%, or your deposit" },
};

export function hoursOfNotice(startsAt: string | Date, rangAt: string | Date): number {
  return (new Date(startsAt).getTime() - new Date(rangAt).getTime()) / 3_600_000;
}

/** `rangAt` is when the client phoned. Null means nobody heard from them. */
export function cancellationTier(startsAt: string | Date, rangAt: string | Date | null): Tier {
  if (rangAt === null || new Date(rangAt) >= new Date(startsAt)) return "no-show";
  if (hoursOfNotice(startsAt, rangAt) >= FREE_NOTICE_HOURS) return "free";
  return salonDay(startsAt) === salonDay(rangAt) ? "same-day" : "late";
}

/** The last moment a client can ring without a charge. */
export const freeUntil = (startsAt: string | Date) =>
  new Date(new Date(startsAt).getTime() - FREE_NOTICE_HOURS * 3_600_000);

export type HeldBy =
  | { kind: "card"; last4: string }
  | { kind: "deposit"; pence: number }
  | { kind: "nothing" };

export type Fee =
  | { action: "none" }
  | { action: "refund-deposit"; pence: number }
  | { action: "keep-deposit"; pence: number }
  | { action: "charge-card"; pence: number; last4: string }
  /** No price was agreed, or nothing is held: a person has to decide. */
  | { action: "decide"; why: "no-price" | "nothing-held" };

/**
 * `agreedPence` is the estimate the client saw when they booked. While the salon
 * has not set its prices this is null, and the sum is left for staff to enter.
 */
export function feeFor(tier: Tier, held: HeldBy, agreedPence: number | null): Fee {
  if (held.kind === "deposit") {
    return { action: tier === "free" ? "refund-deposit" : "keep-deposit", pence: held.pence };
  }
  if (tier === "free") return { action: "none" };
  if (held.kind === "nothing") return { action: "decide", why: "nothing-held" };
  if (agreedPence === null) return { action: "decide", why: "no-price" };
  return { action: "charge-card", pence: Math.round(agreedPence * tiers[tier].share), last4: held.last4 };
}
