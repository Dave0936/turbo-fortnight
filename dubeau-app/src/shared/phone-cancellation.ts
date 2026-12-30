/**
 * A cancellation taken by phone, or a missed visit. The tier and the fee come
 * from cancellation.ts. This file says what staff may then choose, and writes
 * the one line that goes in the log. The drawer previews that line and the
 * server saves it, so both use this file. Nothing is ever charged without a
 * decision from a member of staff.
 */
import type { Fee, HeldBy } from "./cancellation";
import { formatMoney } from "./scheduling";

export type Decision =
  | { kind: "no-charge" }
  | { kind: "refund-deposit" }
  | { kind: "keep-deposit" }
  | { kind: "charge"; pence: number }
  /** Any held deposit goes back. Always needs a reason. */
  | { kind: "let-off"; reason: string };

/** NEW. POST /admin/bookings/:id/phone-cancellation */
export type PhoneCancellation = {
  /** Made once per drawer, so pressing twice can't cancel or charge twice. */
  requestId: string;
  /** Null when nobody rang and they didn't turn up. */
  rangAt: string | null;
  decision: Decision;
};

/** What staff may choose, the policy's own answer first. */
export function choicesFor(fee: Fee): Decision["kind"][] {
  switch (fee.action) {
    case "none":
      return ["no-charge"];
    case "refund-deposit":
      return ["refund-deposit"];
    case "keep-deposit":
      return ["keep-deposit", "let-off"];
    case "charge-card":
      return ["charge", "let-off"];
    case "decide":
      return fee.why === "no-price" ? ["charge", "let-off"] : ["let-off"];
  }
}

/** Null when the decision can go ahead. The server checks this again. */
export function problemWith(decision: Decision, fee: Fee): string | null {
  if (!choicesFor(fee).includes(decision.kind)) return "That isn't one of the choices for this booking.";
  if (decision.kind === "let-off" && decision.reason.trim().length < 3) return "Please say why, for the record.";
  if (decision.kind === "charge") {
    if (!Number.isInteger(decision.pence) || decision.pence <= 0) return "Please enter the amount to charge.";
    if (fee.action === "charge-card" && decision.pence > fee.pence) return "That's more than the policy allows.";
  }
  return null;
}

/** "Nina Forsyth cancelled by phone. Charged £42.50. By Kirsty." */
export function cancellationLine(input: {
  client: string;
  startsAt: string;
  rangAt: string | null;
  held: HeldBy;
  decision: Decision;
  by: string;
}): string {
  const { client, startsAt, rangAt, held, decision, by } = input;
  const what =
    rangAt === null ? "didn't turn up" : new Date(rangAt) >= new Date(startsAt) ? "rang after the visit had started" : "cancelled by phone";
  const deposit = held.kind === "deposit" ? `Deposit ${formatMoney(held.pence)}` : "";
  const outcome = {
    "no-charge": () => "No charge.",
    "refund-deposit": () => `${deposit} refunded.`,
    "keep-deposit": () => `${deposit} kept.`,
    charge: () => `Charged ${formatMoney((decision as { pence: number }).pence)}.`,
    "let-off": () => `Let off: ${(decision as { reason: string }).reason.trim().replace(/\.$/, "")}.${deposit && ` ${deposit} refunded.`}`,
  }[decision.kind]();
  return `${client} ${what}. ${outcome} By ${by}.`;
}
