import { tiers } from "@/lib/salon/cancellation";
import { SETTLE_HOURS, VALID_DAYS } from "@/lib/salon/patch-test";

export type Policy = {
  id: "cancellation" | "privacy";
  /** Goes up by one with every change. A booking keeps the version it agreed to. */
  version: number;
  inUseFrom: string;
  status: "draft" | "in-use";
};

export const cancellationPolicy: Policy = { id: "cancellation", version: 1, inUseFrom: "January 2027", status: "in-use" };
export const privacyPolicy: Policy = { id: "privacy", version: 1, inUseFrom: "January 2027", status: "draft" };

/** The same tiers the app charges by, so the page and the till cannot disagree. */
export const cancellationRows = [
  { notice: tiers.free.label, cost: tiers.free.cost },
  { notice: tiers.late.label, cost: tiers.late.cost },
  // Word joiners stop "no-show" breaking at its hyphen.
  { notice: "Same day, or no\u2060-\u2060show", cost: tiers["same-day"].cost },
];

export const patchTestRule = { settleHours: SETTLE_HOURS, validWeeks: VALID_DAYS / 7 };
