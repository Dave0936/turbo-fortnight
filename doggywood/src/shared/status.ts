import { formatDate, formatTime } from "./calendar";
import { fillWords, SLOT_SUBJECT, startingSubjects, type PostDetail } from "./posts";
import { daysText, hoursText, type OpeningHours, type SalonSettings } from "./settings";
import { tenant } from "./tenant";
import type { GroomStatus } from "./types";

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

/** The salon's own details, for the posts that mention them. */
export const salonDetails = (h: OpeningHours, link: string): Partial<Record<PostDetail, string>> => ({ "opening days": daysText(h.days), "opening hours": hoursText(h), "opening time": formatTime(h.openMin), "phone number": tenant.phone.display, "booking link": link });

/** The post for a slot that's come free, in the salon's own words. */
export function slotPost(s: Pick<SalonSettings, "postSubjects" | "hours">, slot: { date: string; startMin: number; groomer?: string; service: string }, link: string): string {
  const subject = s.postSubjects.find((x) => x.id === SLOT_SUBJECT) ?? startingSubjects.find((x) => x.id === SLOT_SUBJECT)!;
  return fillWords(subject.words, { ...salonDetails(s.hours, link), "day and time": `${formatDate(slot.date)} at ${formatTime(slot.startMin)}`, groomer: slot.groomer, service: slot.service.toLowerCase() });
}
