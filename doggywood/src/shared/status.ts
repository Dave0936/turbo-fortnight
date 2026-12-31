import { formatDate, formatTime } from "./calendar";
import { placeName, shortAddress } from "./contact";
import { formatPhone } from "./format";
import type { MessageId, MessageValues } from "./messages";
import { fillWords, SLOT_SUBJECT, startingSubjects, type PostDetail } from "./posts";
import { daysText, hoursText, packageOf, type SalonSettings } from "./settings";
import type { Booking, Dog, GroomStatus, Groomer } from "./types";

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

/** The message a client gets when a groom moves to a status. */
export const statusMessages: Partial<Record<GroomStatus, MessageId>> = { checked_in: "checked_in", bathing: "bathing", drying_styling: "drying_styling", ready_for_collection: "ready_for_collection" };

/** The salon's own details, for the texts and emails that mention them. */
export const contactDetails = ({ contact }: Pick<SalonSettings, "contact">): MessageValues => ({ "phone number": formatPhone(contact.phone), address: shortAddress(contact) });

/** What a message can say about a visit. */
export const visitDetails = (s: Pick<SalonSettings, "packages">, b: Pick<Booking, "packageId" | "date" | "startMin" | "readyMin" | "reference">, dog?: Pick<Dog, "name"> | null, groomer?: Pick<Groomer, "name"> | null): MessageValues => ({
  "dog name": dog?.name,
  groom: packageOf(s, b.packageId).name.toLowerCase(),
  groomer: groomer?.name,
  day: formatDate(b.date),
  "day and time": dayAndTime(b),
  "ready time": formatTime(b.readyMin),
  reference: b.reference,
});
/** "Tue 12 Jan at 14:00" */
export const dayAndTime = (b: { date: string; startMin: number }): string => `${formatDate(b.date)} at ${formatTime(b.startMin)}`;

/** The salon's own details, for the posts that mention them. */
export const salonDetails = ({ hours: h, contact }: Pick<SalonSettings, "hours" | "contact">, link: string): Partial<Record<PostDetail, string>> => ({ "opening days": daysText(h.days), "opening hours": hoursText(h), "opening time": formatTime(h.openMin), "phone number": formatPhone(contact.phone), address: placeName(contact), "booking link": link });

/** The post for a slot that's come free, in the salon's own words. */
export function slotPost(s: Pick<SalonSettings, "postSubjects" | "hours" | "contact">, slot: { date: string; startMin: number; groomer?: string; service: string }, link: string): string {
  const subject = s.postSubjects.find((x) => x.id === SLOT_SUBJECT) ?? startingSubjects.find((x) => x.id === SLOT_SUBJECT)!;
  return fillWords(subject.words, { ...salonDetails(s, link), "day and time": dayAndTime(slot), groomer: slot.groomer, service: slot.service.toLowerCase() });
}
