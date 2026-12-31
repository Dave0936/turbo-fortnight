// The texts and emails clients get. The owner can reword each one, and stop
// the ones that aren't essential, because every text is paid for. A word in
// [square brackets] is filled in by the app. What the app has to get right,
// such as whether there's an email to look at, it adds itself.

import { fillIn, type Detail } from "./fill";

/** What the owner has changed about a message. Anything missing is as it came. */
export interface MessageChange {
  words?: string;
  /** The email's subject line. */
  subject?: string;
  off?: boolean;
  /** Reminders only: how many days before the visit. */
  days?: number;
}

const details = {
  "dog name": "your dog",
  "first name": "there",
  groom: "groom",
  groomer: "one of our groomers",
  day: "the day",
  "day and time": "the day and time we agreed",
  "ready time": "the time we agreed",
  reference: "your reference",
  "tracking link": "our website",
  "phone number": "the salon",
  address: "the salon",
  "number of visits": "all your visits",
  "first visit": "the first date we agreed",
  "list of visits": "",
  "how often": "regularly",
} as const;
export type MessageDetail = keyof typeof details;

export interface Message {
  id: string;
  name: string;
  /** How it's sent, and when. */
  when: string;
  email?: boolean;
  subject?: string;
  words: string;
  details: readonly MessageDetail[];
  /** The message makes no sense without this one. */
  needs?: MessageDetail;
  canStop?: boolean;
  /** What the app adds to the end, and when. */
  adds?: string;
}

const always = ["dog name", "first name", "phone number", "address"] as const;

export const messages = [
  { id: "booked", name: "Booking confirmation", when: "By text when a visit is booked, and by email too if we have theirs", subject: "You're booked: [dog name], [day]", words: "You're booked! [dog name]: [groom] with [groomer], [day and time]. Ready about [ready time]. Doggywood, [address]. Track: [tracking link]", details: [...always, "groom", "groomer", "day", "day and time", "ready time", "reference", "tracking link"], needs: "day and time" },
  { id: "reminder", name: "Reminder", when: "By text before a visit", words: "Reminder: [dog name]'s [groom] is [day and time], Doggywood, [address]. Need to move it? Call [phone number].", details: [...always, "groom", "groomer", "day", "day and time", "reference"], needs: "day and time", canStop: true },
  { id: "moved", name: "Visit moved", when: "By text when a client moves their visit online", words: "[dog name]'s groom is now [day and time]. Ref [reference]. Doggywood", details: [...always, "groom", "groomer", "day", "day and time", "reference"], needs: "day and time" },
  { id: "cancelled", name: "Visit cancelled", when: "By text when you cancel a visit", words: "[dog name]'s groom on [day and time] is cancelled. Call [phone number] to rebook.", details: [...always, "groom", "groomer", "day", "day and time", "reference"], needs: "day and time" },
  { id: "checked_in", name: "Checked in", when: "By text when you check a dog in", words: "[dog name] is checked in at Doggywood and settling in. We'll text you when they're ready.", details: always, canStop: true },
  { id: "bathing", name: "Bath time", when: "By text when the bath starts", words: "[dog name] is in the bath now.", details: always, canStop: true },
  { id: "drying_styling", name: "Drying and styling", when: "By text when drying starts", words: "Nearly there: [dog name] is drying & styling.", details: always, canStop: true },
  { id: "ready_for_collection", name: "Ready for collection", when: "By text when a dog is ready", words: "[dog name] is ready for collection at Doggywood, [address]. Questions? Call [phone number].", details: always },
  { id: "year_text", name: "Yearly plan, text", when: "By text when you send a yearly plan", words: "[dog name]'s yearly plan is booked: [number of visits], the first on [first visit]. Questions? Call [phone number].", details: [...always, "groom", "groomer", "number of visits", "first visit", "how often"], adds: "“The full list is in your email.” goes on the end if we have their email." },
  { id: "year_email", name: "Yearly plan, email", when: "By email with the yearly plan, if we have their address", email: true, subject: "[dog name]'s grooming year at Doggywood", words: "[dog name]'s grooming year at Doggywood: [groom], [how often] with [groomer].\n\n[list of visits]\n\n[address] · [phone number]", details: [...always, "groom", "groomer", "number of visits", "first visit", "how often", "list of visits"], needs: "list of visits", adds: "If they'll get reminders, a line on the end says when." },
  { id: "year_cancelled", name: "Yearly plan cancelled", when: "By text when you cancel the rest of a yearly plan", words: "The rest of [dog name]'s yearly plan is cancelled ([number of visits]). Call [phone number] any time to rebook.", details: [...always, "number of visits"] },
] as const satisfies readonly Message[];
export type MessageId = (typeof messages)[number]["id"];
export type MessageChanges = Partial<Record<MessageId, MessageChange>>;

export const messageOf = (id: string): Message | undefined => messages.find((m) => m.id === id);
export const detailsOf = (m: Message): Detail[] => m.details.map((word) => ({ word, otherwise: details[word] }));

/** The message as it stands: hers where she's changed it, ours where she hasn't. */
export function current(changes: MessageChanges, id: MessageId): Message & { off: boolean } {
  const m = messageOf(id)!;
  const c = changes[id];
  return { ...m, words: c?.words ?? m.words, subject: c?.subject ?? m.subject, off: !!m.canStop && !!c?.off };
}

export type MessageValues = Partial<Record<MessageDetail, string>>;

/** The words ready to send, or null if she's stopped this one. */
export function write(changes: MessageChanges, id: MessageId, values: MessageValues): { words: string; subject?: string } | null {
  const m = current(changes, id);
  if (m.off) return null;
  const all = detailsOf(m);
  return { words: fillIn(m.words, all, values), subject: m.subject && fillIn(m.subject, all, values) };
}

// --- Reminders ---

/** Whole days, so a reminder never goes out in the middle of the night. */
export const REMINDER_DAYS = [1, 2, 3, 7];
const STANDARD_DAYS = 2;

/** How many days before a visit the reminder goes, or null if there isn't one. */
export const reminderDays = (changes: MessageChanges): number | null => (changes.reminder?.off ? null : changes.reminder?.days ?? STANDARD_DAYS);

/** "the day before", "2 days before" or "a week before" */
export const daysBefore = (days: number): string => (days === 1 ? "the day before" : days === 7 ? "a week before" : `${days} days before`);

export type StepMessage = "checked_in" | "bathing" | "drying_styling";
/** The steps of a visit that send a text on the way to "ready". */
export const stepTexts = (changes: MessageChanges): StepMessage[] => (["checked_in", "bathing", "drying_styling"] as const).filter((id) => !changes[id]?.off);

// --- What a text costs ---

/** Curly quotes and long dashes, which phones put in by themselves, more than double what a text costs. */
export const plainText = (s: string): string => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/\u2026/g, "...").replace(/\u00a0/g, " ");

const PLAIN = "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
/** These count twice. */
const DOUBLE = "^{}\\[~]|€";

/** How many texts a message is paid for as: 160 characters fit in one, or 70 if there's an emoji. */
export function textCount(body: string): { texts: number; special: boolean } {
  const s = plainText(body);
  const special = [...s].some((ch) => !PLAIN.includes(ch) && !DOUBLE.includes(ch));
  const length = special ? s.length : [...s].reduce((n, ch) => n + (DOUBLE.includes(ch) ? 2 : 1), 0);
  const [one, each] = special ? [70, 67] : [160, 153];
  return { texts: length <= one ? 1 : Math.ceil(length / each), special };
}
