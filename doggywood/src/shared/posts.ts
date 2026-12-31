// The Facebook subjects: the words each kind of post starts with. The owner
// can edit them. A word in [square brackets] is filled in by the app, such as
// the dog's name or the booking link.

export interface PostSubject {
  id: string;
  name: string;
  words: string;
}

/** The app writes this one itself when a booking is cancelled, so it can be reworded but not removed. */
export const SLOT_SUBJECT = "last_minute_slot";

/** What the app can fill in, and what it says when there's nothing to fill in. */
export const postDetails = [
  { word: "dog name", otherwise: "this gorgeous pup" },
  { word: "booking link", otherwise: "our website" },
  { word: "phone number", otherwise: "the salon" },
  { word: "opening days", otherwise: "the week" },
  { word: "opening hours", otherwise: "Weekdays" },
  { word: "opening time", otherwise: "opening time" },
  { word: "day and time", otherwise: "a weekday slot", slotOnly: true },
  { word: "groomer", otherwise: "one of our groomers", slotOnly: true },
  { word: "service", otherwise: "groom", slotOnly: true },
] as const satisfies readonly { word: string; otherwise: string; slotOnly?: boolean }[];
export type PostDetail = (typeof postDetails)[number]["word"];

/** The details worth offering while editing a subject. */
export const detailsFor = (id?: string): PostDetail[] => postDetails.filter((d) => id === SLOT_SUBJECT || !("slotOnly" in d)).map((d) => d.word);

const BRACKETS = /\[([^[\]]*)\]/g;
const detail = (typed: string) => postDetails.find((d) => d.word === typed.trim().replace(/\s+/g, " ").toLowerCase());

/** The first thing in square brackets that the app can't fill in, or null. */
export const unknownDetail = (words: string): string | null => [...words.matchAll(BRACKETS)].find((m) => !detail(m[1]))?.[0] ?? null;

/** The words with their details filled in, ready to post. */
export const fillWords = (words: string, values: Partial<Record<PostDetail, string>>): string =>
  words.replace(BRACKETS, (as: string, typed: string, at: number) => {
    const d = detail(typed);
    if (!d) return as;
    const value = values[d.word] || d.otherwise;
    // "This gorgeous pup", if it starts the sentence. Links stay as they are.
    const starts = /(^|[.!?\n])[^\p{L}\p{N}]*$/u.test(words.slice(0, at)) && !value.startsWith("http");
    return starts ? value[0].toUpperCase() + value.slice(1) : value;
  });

export const startingSubjects: PostSubject[] = [
  { id: "makeover", name: "Makeover", words: "✨ Makeover Monday! [dog name] came in for a full groom with the team and left fresh, fluffy & home by teatime.\n\nBook your pup in [opening days] at Craigshill Mall: [booking link]" },
  { id: SLOT_SUBJECT, name: "Last-minute slot", words: "🐾 Slot just opened! [day and time] with [groomer] is free for a [service].\n\nFirst to book gets it: [booking link] or call [phone number]." },
  { id: "holiday_closure", name: "Holiday closure", words: "📅 Heads up: Doggywood is closed on the bank holiday. We're open again the next weekday from [opening time].\n\nBook ahead: [booking link]" },
  { id: "seasonal_reminder", name: "Seasonal reminder", words: "🌼 Moulting season is here! A de-shed or bath & blow-dry keeps coats comfy and your sofa fur-free.\n\n[opening hours] at Craigshill Mall: [booking link]" },
];
