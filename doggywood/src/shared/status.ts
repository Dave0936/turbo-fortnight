import { formatDate, formatTime } from "./calendar";
import { daysText, hoursText, type OpeningHours } from "./settings";
import { tenant } from "./tenant";
import type { GroomStatus, PostTemplate } from "./types";

export const statusFlow: GroomStatus[] = ["booked", "checked_in", "bathing", "drying_styling", "ready_for_collection", "collected"];

export const statusLabels: Record<GroomStatus, { label: string; short: string; headline: string }> = {
  booked: { label: "Booked", short: "Booked", headline: "All booked in" },
  checked_in: { label: "Checked in", short: "In", headline: "Checked in and settling" },
  bathing: { label: "Bathing", short: "Bathing", headline: "Splish splash: bath time" },
  drying_styling: { label: "Drying & styling", short: "Drying", headline: "Nearly there: drying & styling" },
  ready_for_collection: { label: "Ready for collection", short: "Ready", headline: "Ready for collection!" },
  collected: { label: "Collected", short: "Collected", headline: "Home and fluffy" },
  cancelled: { label: "Cancelled", short: "Cancelled", headline: "Cancelled" },
  no_show: { label: "No-show", short: "No-show", headline: "Missed appointment" },
};

export function nextStatus(s: GroomStatus): GroomStatus | null {
  const i = statusFlow.indexOf(s);
  return i >= 0 && i < statusFlow.length - 1 ? statusFlow[i + 1] : null;
}

/** The SMS/push text sent when a groom moves to a status. */
export function statusMessage(s: GroomStatus, dogName: string): string | null {
  switch (s) {
    case "checked_in":
      return `${dogName} is checked in at Doggywood and settling in. We'll text you when they're ready.`;
    case "bathing":
      return `${dogName} is in the bath now.`;
    case "drying_styling":
      return `Nearly there: ${dogName} is drying & styling.`;
    case "ready_for_collection":
      return `${dogName} is ready for collection at Doggywood, Unit 4a Craigshill Mall. Questions? Call ${tenant.phone.display}.`;
    default:
      return null;
  }
}

export const postTemplates: { id: PostTemplate; label: string; build: (v: Record<string, string>) => string }[] = [
  { id: "makeover", label: "Makeover", build: (v) => `✨ Makeover Monday! ${v.dog || "This gorgeous pup"} came in for a ${v.service || "full groom"} with ${v.groomer || "the team"} and left fresh, fluffy & home by teatime.\n\nBook your pup in ${v.days} at Craigshill Mall: ${v.link}` },
  { id: "last_minute_slot", label: "Last-minute slot", build: (v) => `🐾 Slot just opened! ${v.slot || "A weekday slot"} with ${v.groomer || "one of our groomers"} is free for a ${v.service || "groom"}.\n\nFirst to book gets it: ${v.link} or call ${tenant.phone.display}.` },
  { id: "holiday_closure", label: "Holiday closure", build: (v) => `📅 Heads up: Doggywood is closed ${v.dates || "on the bank holiday"}. We're open again ${v.reopen || "the next weekday"} from ${v.opens}.\n\nBook ahead: ${v.link}` },
  { id: "seasonal_reminder", label: "Seasonal reminder", build: (v) => `🌼 ${v.season || "Moulting season"} is here! A de-shed or bath & blow-dry keeps coats comfy and your sofa fur-free.\n\n${v.hours} at Craigshill Mall: ${v.link}` },
];

/** The salon's hours, for the templates that mention them. */
export const hoursVars = (h: OpeningHours) => ({ days: daysText(h.days), hours: hoursText(h), opens: formatTime(h.openMin) });

export function slotPostVars(date: string, startMin: number, groomer: string, service: string, link: string) {
  return { slot: `${formatDate(date)} at ${formatTime(startMin)}`, groomer, service, link };
}
