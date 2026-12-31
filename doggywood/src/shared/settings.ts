// What the owner can change for herself: packages, add-ons, prices, dog sizes,
// groomer skills, the deposit and cancellation policy, the opening hours, the
// booking rules, the contact details and drop-off notes, and the words her
// texts, emails and Facebook posts use.
// They're kept in the database, one record per salon. Until she saves something, the salon runs on
// `startingSettings` below. Everything that needs a price or the hours is
// handed the settings, so nothing can read an out-of-date copy.

import { mentions, unknownIn } from "./fill";
import { phoneE164 } from "./format";
import { detailsOf, messageOf, REMINDER_DAYS, reminderDays, stepTexts, type MessageChange, type MessageChanges, type MessageId, type StepMessage } from "./messages";
import { startingSubjects, unknownDetail, type PostSubject } from "./posts";
import { temperamentTags } from "./tenant";
import { formatTime } from "./time";
import type { Booking, SkillTag, Temperament } from "./types";

/** Everything on offer, plus the one already chosen even if it's been switched off since. */
export const choices = <T extends { id: string; off?: boolean }>(list: T[], chosen?: string): T[] => list.filter((x) => !x.off || x.id === chosen);

export type PackageCategory = "full_groom" | "bath" | "puppy" | "nails" | "deshed" | "tidy";

export interface ServicePackage {
  id: string;
  name: string;
  shortName: string;
  category: PackageCategory;
  durationMin: number;
  /** Price in pence before anything extra for a bigger dog. */
  basePrice: number;
  photo: string;
  description: string;
  /** Only groomers with all of these are offered for it. */
  requiresSkills?: SkillTag[];
  /** Whether bigger dogs take longer and cost more (nail tidies don't scale much). */
  sizeScales: boolean;
  /** Not offered any more. It stays on the list so past visits keep its name. */
  off?: boolean;
}

export interface AddOn {
  id: string;
  name: string;
  durationMin: number;
  price: number;
  off?: boolean;
}

export interface DogSize {
  id: string;
  label: string;
  /** The weight it starts at. It runs up to where the next size starts. */
  fromKg: number;
  /** On top of the package's time and price, for packages where size matters. */
  extraMin: number;
  extraPrice: number;
  /** Only groomers with this skill are offered for dogs this size. */
  needsSkill?: SkillTag;
  off?: boolean;
}

export interface Skill {
  id: SkillTag;
  label: string;
}

export interface OpeningHours {
  /** ISO weekdays the salon opens, 1 = Monday to 5 = Friday. Weekends are always closed. */
  days: number[];
  openMin: number;
  closeMin: number;
}

export interface SalonPolicy {
  depositEnabled: boolean;
  depositAmount: number;
  /** Notice needed to cancel or move without losing the deposit. */
  cancellationHours: number;
  /** Keep the deposit for no-shows and late cancellations. */
  keepDeposit: boolean;
  wording: string;
}

export interface Contact {
  /** +441506238370 */
  phone: string;
  /** Where the salon's own alerts go. Clients only see it if they can text it. */
  mobile: string;
  clientsCanText: boolean;
  unit: string;
  building: string;
  street: string;
  town: string;
  postcode: string;
}

export interface DropOff {
  /** One line each, on the card clients see once they've booked. */
  notes: string[];
  smallPrint: string;
}

export interface BookingRules {
  /** How far ahead clients can book for themselves. */
  weeksAhead: number;
  /** Upcoming visits one dog can have booked online. */
  perDog: number;
  /** Between one dog and the next. */
  gapMin: number;
  /** Added once for a dog with any of these. */
  extraMin: number;
  extraFor: Temperament[];
}

export interface SalonSettings {
  id: "salon";
  packages: ServicePackage[];
  addOns: AddOn[];
  /** Smallest first. */
  sizes: DogSize[];
  skills: Skill[];
  /** Matted coats: a consultation at drop-off, plus this. */
  matting: { price: number; minutes: number };
  /** false = prices are shown as a guide ("from £45", "estimate"). */
  pricesConfirmed: boolean;
  hours: OpeningHours;
  policy: SalonPolicy;
  rules: BookingRules;
  contact: Contact;
  dropOff: DropOff;
  /** Only the messages she's changed. */
  messages: MessageChanges;
  postSubjects: PostSubject[];
  updatedAt?: string;
}

/** The policy in plain words, from its own numbers. */
export function standardWording(p: Omit<SalonPolicy, "wording">): string {
  if (!p.depositEnabled) return `Please give us at least ${p.cancellationHours} hours' notice to cancel or move, so someone else can have the slot.`;
  const start = "A deposit secures your slot and comes off the final price.";
  return p.keepDeposit
    ? `${start} Cancel or move at least ${p.cancellationHours} hours before and we'll refund it. We keep it if you cancel later than that or don't turn up.`
    : `${start} Please give us at least ${p.cancellationHours} hours' notice to cancel or move, so someone else can have the slot.`;
}

const startingPolicy = { depositEnabled: true, depositAmount: 1000, cancellationHours: 48, keepDeposit: true };

/** Where the salon starts. The prices are a guide until Debbie sets her own on the Prices page. */
export const startingSettings: SalonSettings = {
  id: "salon",
  packages: [
    { id: "full_groom", name: "Full groom", shortName: "Full groom", category: "full_groom", durationMin: 120, basePrice: 4500, photo: "/assets/photos/full-groom.jpg", description: "Bath, blow-dry, full haircut, nails, ears and a finishing spritz.", sizeScales: true },
    { id: "bath_blowdry", name: "Bath & blow-dry", shortName: "Bath", category: "bath", durationMin: 75, basePrice: 3000, photo: "/assets/photos/bath.jpg", description: "Double shampoo, conditioner, fluff-dry and brush out.", sizeScales: true },
    { id: "puppy_intro", name: "Puppy intro", shortName: "Puppy", category: "puppy", durationMin: 45, basePrice: 2000, photo: "/assets/photos/puppy.jpg", description: "A gentle first visit for pups under 6 months: bath, face tidy and lots of praise.", requiresSkills: ["puppies"], sizeScales: false },
    { id: "deshed", name: "De-shed", shortName: "De-shed", category: "deshed", durationMin: 90, basePrice: 3800, photo: "/assets/photos/deshed.jpg", description: "De-shedding bath and undercoat rake-out for double coats.", sizeScales: true },
    { id: "nail_paw", name: "Nail & paw tidy", shortName: "Nails", category: "nails", durationMin: 20, basePrice: 1000, photo: "/assets/photos/nails.jpg", description: "Nail clip, paw-pad trim and paw balm.", sizeScales: false },
    { id: "tidy_bandana", name: "Tidy & bandana", shortName: "Tidy", category: "tidy", durationMin: 30, basePrice: 1500, photo: "/assets/photos/after.jpg", description: "Face, feet and bottom tidy between full grooms, plus a bandana.", sizeScales: false },
  ],
  addOns: [
    { id: "nail_clip", name: "Nail clip", durationMin: 10, price: 500 },
    { id: "teeth", name: "Teeth brushing", durationMin: 10, price: 500 },
    { id: "paw_balm", name: "Paw balm", durationMin: 5, price: 300 },
    { id: "bandana", name: "Bandana", durationMin: 0, price: 300 },
  ],
  sizes: [
    { id: "small", label: "Small", fromKg: 0, extraMin: 0, extraPrice: 0 },
    { id: "medium", label: "Medium", fromKg: 10, extraMin: 15, extraPrice: 500 },
    { id: "large", label: "Large", fromKg: 20, extraMin: 30, extraPrice: 1200, needsSkill: "large_breeds" },
    { id: "giant", label: "Giant", fromKg: 35, extraMin: 45, extraPrice: 2000, needsSkill: "large_breeds" },
  ],
  skills: [
    { id: "nervous_dogs", label: "Nervous dogs" },
    { id: "puppies", label: "Puppies" },
    { id: "large_breeds", label: "Large breeds" },
    { id: "reactive_dogs", label: "Reactive dogs" },
    { id: "hand_scissoring", label: "Hand-scissoring" },
  ],
  matting: { price: 1000, minutes: 15 },
  pricesConfirmed: false,
  hours: { days: [1, 2, 3, 4, 5], openMin: 9 * 60, closeMin: 17 * 60 },
  policy: { ...startingPolicy, wording: standardWording(startingPolicy) },
  rules: { weeksAhead: 8, perDog: 1, gapMin: 15, extraMin: 15, extraFor: ["nervous", "senior", "reactive"] },
  contact: { phone: "+441506238370", mobile: "", clientsCanText: false, unit: "Unit 4a", building: "Craigshill Mall", street: "The Mall", town: "Livingston", postcode: "EH54 5ED" },
  dropOff: {
    notes: [
      "Free parking at the mall. Come in through the main entrance; we're a short walk along on the left.",
      "Please pop your dog to the toilet before drop-off and keep them on a lead in the mall.",
      "We'll text you when your dog is ready for collection.",
    ],
    smallPrint: "Add-on prices and coat assessments are confirmed on inspection.",
  },
  messages: {},
  postSubjects: startingSubjects,
};

export const packageCategories: { id: PackageCategory; label: string; photo: string }[] = [
  { id: "full_groom", label: "Full groom", photo: "/assets/photos/full-groom.jpg" },
  { id: "bath", label: "Bath", photo: "/assets/photos/bath.jpg" },
  { id: "puppy", label: "Puppy", photo: "/assets/photos/puppy.jpg" },
  { id: "nails", label: "Nails", photo: "/assets/photos/nails.jpg" },
  { id: "deshed", label: "De-shed", photo: "/assets/photos/deshed.jpg" },
  { id: "tidy", label: "Tidy", photo: "/assets/photos/after.jpg" },
];

/** Any package, offered or not, so past visits always have a name. */
export function packageOf(s: Pick<SalonSettings, "packages">, id: string): ServicePackage {
  const p = s.packages.find((x) => x.id === id);
  if (!p) throw new BadSetting("That groom isn't on the list");
  return p;
}

/** The packages, add-ons or sizes that can be chosen now. */
export const offered = <T extends { off?: boolean }>(list: T[]): T[] => list.filter((x) => !x.off);

/** "Full groom + Teeth brushing": what a visit is for, extras included. */
export const groomLabel = (s: Pick<SalonSettings, "packages" | "addOns">, b: { packageId: string; addOnIds?: string[] }): string =>
  [s.packages.find((p) => p.id === b.packageId)?.name ?? "Groom", ...(b.addOnIds ?? []).map((id) => s.addOns.find((a) => a.id === id)?.name).filter(Boolean)].join(" + ");

/** Whether to say "from": prices are still a guide, or a bigger dog would cost more. */
export const saysFrom = (s: Pick<SalonSettings, "pricesConfirmed" | "sizes">, p: ServicePackage): boolean => !s.pricesConfirmed || (p.sizeScales && offered(s.sizes).some((z) => z.extraPrice > 0));

// --- Dog sizes ---

export function sizeOf(s: Pick<SalonSettings, "sizes">, id: string): DogSize {
  const z = s.sizes.find((x) => x.id === id);
  if (!z) throw new BadSetting("Choose the dog's size");
  return z;
}
export const sizeLabel = (s: Pick<SalonSettings, "sizes">, id?: string): string => s.sizes.find((x) => x.id === id)?.label ?? "";

/** "small": the size the package prices are for. */
export const smallest = (s: Pick<SalonSettings, "sizes">): string => offered(s.sizes)[0]?.label.toLowerCase() ?? "small";

/** "under 10kg", "10–20kg" or "35kg+", from where the next size starts. */
export function sizeRange(s: Pick<SalonSettings, "sizes">, z: DogSize): string {
  const on = offered(s.sizes);
  const next = on.find((x) => x.fromKg > z.fromKg);
  if (on.length < 2) return "any weight";
  if (!on.some((x) => x.fromKg < z.fromKg)) return `under ${next?.fromKg}kg`;
  return next ? `${z.fromKg}–${next.fromKg}kg` : `${z.fromKg}kg+`;
}

export function sizeFromWeight(s: Pick<SalonSettings, "sizes">, kg: number): string {
  const on = offered(s.sizes);
  return ([...on].reverse().find((z) => kg >= z.fromKg) ?? on[0])?.id ?? "";
}

/**
 * The terms a booking was made on. They're kept with the booking, so changing
 * the policy never changes a visit somebody has already agreed to. Bookings
 * from before the policy could be edited were all made on the starting one.
 */
export type BookingTerms = Pick<SalonPolicy, "cancellationHours" | "keepDeposit" | "wording">;
export const termsOf = (b: Pick<Booking, "terms">): BookingTerms => b.terms ?? startingSettings.policy;
export const termsNow = ({ policy: p }: Pick<SalonSettings, "policy">): BookingTerms => ({ cancellationHours: p.cancellationHours, keepDeposit: p.keepDeposit, wording: p.wording });

// --- Opening hours in words ---

const SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const LONG = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays"];
export const dayPlural = (iso: number) => LONG[iso - 1];
/** "one, two and three" */
export const listed = (words: string[], last = "and") => (words.length > 1 ? `${words.slice(0, -1).join(", ")} ${last} ${words[words.length - 1]}` : words[0] ?? "");

/** "nervous, senior or reactive", or "" when nobody gets extra time. */
export const extraTimeText = ({ extraMin, extraFor }: BookingRules): string => (extraMin ? listed(temperamentTags.filter((t) => extraFor.includes(t.id)).map((t) => t.label.toLowerCase()), "or") : "");
/** "8 weeks" */
export const weeksText = ({ weeksAhead: n }: BookingRules): string => `${n} week${n === 1 ? "" : "s"}`;

/** "Mon–Fri", or "Mon, Wed–Fri" with a gap. */
export function daysText(days: number[]): string {
  const runs: number[][] = [];
  for (const d of [...days].sort((a, b) => a - b)) {
    const run = runs[runs.length - 1];
    if (run && run[run.length - 1] === d - 1) run.push(d);
    else runs.push([d]);
  }
  return runs.map((r) => (r.length > 2 ? `${SHORT[r[0] - 1]}–${SHORT[r[r.length - 1] - 1]}` : r.map((d) => SHORT[d - 1]).join(", "))).join(", ");
}

/** "Mon–Fri, 09:00–17:00" */
export const hoursText = (h: OpeningHours): string => `${daysText(h.days)}, ${formatTime(h.openMin)}–${formatTime(h.closeMin)}`;

/** "weekends", or "Mondays and weekends". `also` adds to the end of the list. */
export const closedDaysText = (h: OpeningHours, ...also: string[]): string => listed([...[1, 2, 3, 4, 5].filter((d) => !h.days.includes(d)).map(dayPlural), "weekends", ...also]);

// --- Reading what the owner typed. The Worker runs these on every save. ---

/** Something the owner typed can't be saved. The message is for her. */
export class BadSetting extends Error {}

const MAX_PENCE = 100_000;
const whole = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

function pence(v: unknown, what: string, min = 0): number {
  if (!whole(v) || v < min || v > MAX_PENCE) throw new BadSetting(`Enter ${what}, up to £1,000`);
  return v;
}
function minutes(v: unknown, what: string, min: number, max: number): number {
  if (!whole(v) || v < min || v > max) throw new BadSetting(`Enter ${what} in minutes, from ${min} to ${max}`);
  return v;
}
function text(v: unknown, what: string, max: number): string {
  const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
  if (!s) throw new BadSetting(`Add ${what}`);
  if (s.length > max) throw new BadSetting(`Keep ${what} under ${max} characters`);
  return s;
}
function freeName(name: string, id: string, others: { id: string; name: string }[]) {
  if (others.some((o) => o.id !== id && o.name.toLowerCase() === name.toLowerCase())) throw new BadSetting(`There's already one called ${name}`);
}

export const MAX_PACKAGES = 30;
export const MAX_ADD_ONS = 30;

/** A package as typed, over the one it replaces (or a new one with this id). */
export function readPackage(body: Partial<ServicePackage>, id: string, s: SalonSettings): ServicePackage {
  const all = s.packages;
  const old = all.find((p) => p.id === id);
  if (!old && all.length >= MAX_PACKAGES) throw new BadSetting(`There's room for ${MAX_PACKAGES} packages. Edit one you no longer offer instead.`);
  const b = { ...old, ...body };
  const name = text(b.name, "a name", 40);
  freeName(name, id, all);
  const kind = packageCategories.find((k) => k.id === b.category);
  if (!kind) throw new BadSetting("Choose what kind of groom it is");
  const p: ServicePackage = {
    id,
    name,
    shortName: old && old.name === name ? old.shortName : name,
    category: kind.id,
    durationMin: minutes(b.durationMin, "how long it takes", 5, 480),
    basePrice: pence(b.basePrice, "a price", 1),
    photo: old && old.category === kind.id ? old.photo : kind.photo,
    description: text(b.description, "a short description", 160),
    sizeScales: !!b.sizeScales,
  };
  const skills = s.skills.map((k) => k.id).filter((k) => Array.isArray(b.requiresSkills) && b.requiresSkills.includes(k));
  if (skills.length) p.requiresSkills = skills;
  if (b.off) p.off = true;
  if (p.off && !offered(all.filter((x) => x.id !== id)).length) throw new BadSetting("Keep at least one package on offer, or nobody can book");
  return p;
}

export function readAddOn(body: Partial<AddOn>, id: string, s: SalonSettings): AddOn {
  const all = s.addOns;
  const old = all.find((a) => a.id === id);
  if (!old && all.length >= MAX_ADD_ONS) throw new BadSetting(`There's room for ${MAX_ADD_ONS} add-ons. Edit one you no longer offer instead.`);
  const b = { ...old, ...body };
  const name = text(b.name, "a name", 40);
  freeName(name, id, all);
  const a: AddOn = { id, name, durationMin: minutes(b.durationMin, "the extra time", 0, 240), price: pence(b.price, "a price") };
  if (b.off) a.off = true;
  return a;
}

export const MAX_SIZES = 10;
export const MAX_SKILLS = 30;

export function readSize(body: Partial<DogSize>, id: string, s: SalonSettings): DogSize {
  const all = s.sizes;
  const old = all.find((z) => z.id === id);
  if (!old && all.length >= MAX_SIZES) throw new BadSetting(`There's room for ${MAX_SIZES} sizes. Edit one you no longer use instead.`);
  const b = { ...old, ...body };
  const label = text(b.label, "a name", 20);
  freeName(label, id, all.map((z) => ({ id: z.id, name: z.label })));
  if (typeof b.fromKg !== "number" || !(b.fromKg >= 0 && b.fromKg <= 120)) throw new BadSetting("Enter the weight it starts at, from 0 to 120kg");
  const z: DogSize = { id, label, fromKg: Math.round(b.fromKg * 10) / 10, extraMin: minutes(b.extraMin, "the extra time", 0, 240), extraPrice: pence(b.extraPrice, "the extra price") };
  if (b.needsSkill && s.skills.some((k) => k.id === b.needsSkill)) z.needsSkill = b.needsSkill;
  if (b.off) z.off = true;
  const others = offered(all.filter((x) => x.id !== id));
  if (z.off && !others.length) throw new BadSetting("Keep at least one size, or nobody can book");
  const same = !z.off && others.find((x) => x.fromKg === z.fromKg);
  if (same) throw new BadSetting(`${same.label} already starts at ${z.fromKg}kg. Change that one first.`);
  return z;
}

export function readSkill(body: Partial<Skill>, id: string, s: SalonSettings): Skill {
  if (!s.skills.some((k) => k.id === id) && s.skills.length >= MAX_SKILLS) throw new BadSetting(`There's room for ${MAX_SKILLS} skills. Remove one first.`);
  const label = text(body.label, "a name for the skill", 40);
  freeName(label, id, s.skills.map((k) => ({ id: k.id, name: k.label })));
  return { id, label };
}

export const MAX_SUBJECTS = 24;

/** A Facebook subject as typed. Its words keep their line breaks. */
export function readSubject(body: Partial<PostSubject>, id: string, s: SalonSettings): PostSubject {
  const old = s.postSubjects.find((x) => x.id === id);
  if (!old && s.postSubjects.length >= MAX_SUBJECTS) throw new BadSetting(`There's room for ${MAX_SUBJECTS} subjects. Remove one first.`);
  const b = { ...old, ...body };
  const name = text(b.name, "a name", 30);
  freeName(name, id, s.postSubjects);
  const words = wording(b.words, 2000, "the words it starts with");
  const odd = unknownDetail(words);
  if (odd) throw cantFill(odd);
  return { id, name, words };
}

export function readHours(b: Partial<OpeningHours>): OpeningHours {
  const days = [...new Set(Array.isArray(b.days) ? b.days : [])].filter((d) => whole(d) && d >= 1 && d <= 5).sort((x, y) => x - y);
  if (!days.length) throw new BadSetting("Choose at least one day to open");
  const { openMin, closeMin } = b;
  if (!whole(openMin) || !whole(closeMin) || openMin < 0 || closeMin > 24 * 60 || openMin % 30 || closeMin % 30) throw new BadSetting("Choose when you open and close");
  if (closeMin - openMin < 60) throw new BadSetting("Closing time has to be at least an hour after opening");
  return { days, openMin, closeMin };
}

export function readPolicy(b: Partial<SalonPolicy>): SalonPolicy {
  const hours = b.cancellationHours;
  if (!whole(hours) || hours < 1 || hours > 336) throw new BadSetting("Enter the notice you need in hours, from 1 to 336");
  return {
    depositEnabled: !!b.depositEnabled,
    depositAmount: pence(b.depositAmount, "a deposit", b.depositEnabled ? 1 : 0),
    cancellationHours: hours,
    keepDeposit: !!b.keepDeposit,
    wording: text(b.wording, "the wording clients agree to", 400),
  };
}

function between(v: unknown, what: string, min: number, max: number): number {
  if (!whole(v) || v < min || v > max) throw new BadSetting(`Enter ${what}, from ${min} to ${max}`);
  return v;
}

export function readRules(b: Partial<BookingRules>): BookingRules {
  return {
    weeksAhead: between(b.weeksAhead, "how many weeks ahead clients can book", 1, 52),
    perDog: between(b.perDog, "how many visits a dog can have booked", 1, 10),
    gapMin: minutes(b.gapMin, "the gap between dogs", 0, 120),
    extraMin: minutes(b.extraMin, "the extra time", 0, 120),
    extraFor: temperamentTags.map((t) => t.id).filter((id) => Array.isArray(b.extraFor) && b.extraFor.includes(id)),
  };
}

const optional = (v: unknown, what: string, max: number): string => (typeof v === "string" && v.trim() ? text(v, what, max) : "");

export function readContact(b: Partial<Contact>): Contact {
  const phone = phoneE164(String(b.phone ?? ""));
  if (!/^\+44[1-9]\d{8,9}$/.test(phone)) throw new BadSetting("That phone number doesn't look right. Check it and try again.");
  const mobile = String(b.mobile ?? "").trim() && phoneE164(String(b.mobile));
  if (mobile && !/^\+447\d{9}$/.test(mobile)) throw new BadSetting("That mobile number doesn't look right. It should start 07.");
  const clientsCanText = !!b.clientsCanText;
  if (clientsCanText && !mobile) throw new BadSetting("Add the mobile clients can text, or untick it");
  const [unit, building, street] = [optional(b.unit, "the unit", 40), optional(b.building, "the building", 60), optional(b.street, "the street", 60)];
  if (!building && !street) throw new BadSetting("Add a building or a street");
  const postcode = text(b.postcode, "the postcode", 10).toUpperCase().replace(/\s+/g, "").replace(/(...)$/, " $1");
  if (!/^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/.test(postcode)) throw new BadSetting("That postcode doesn't look right. Check it and try again.");
  return { phone, mobile, clientsCanText, unit, building, street, town: text(b.town, "the town", 40), postcode };
}

export const MAX_NOTES = 8;

export function readDropOff(b: Partial<DropOff>): DropOff {
  const notes = (Array.isArray(b.notes) ? b.notes : []).filter((n) => typeof n === "string" && n.trim()).map((n) => text(n, "each note", 200));
  if (notes.length > MAX_NOTES) throw new BadSetting(`There's room for ${MAX_NOTES} notes. Put some of them together.`);
  return { notes, smallPrint: optional(b.smallPrint, "the small print", 200) };
}

/** Words with line breaks kept, checked for details the app can't fill in. */
function wording(v: unknown, max: number, what: string): string {
  const words = typeof v === "string" ? v.trim().replace(/\r\n/g, "\n") : "";
  if (!words) throw new BadSetting(`Add ${what}`);
  if (words.length > max) throw new BadSetting(`Keep ${what} under ${max.toLocaleString("en-GB")} characters`);
  return words;
}
const cantFill = (odd: string) => new BadSetting(`The app can't fill in ${odd}. Pick a detail from the buttons, or use round brackets.`);

/** A text or email as she's left it. Only what's different from the standard one is kept, so better standard words still reach her. */
export function readMessage(b: MessageChange, id: string): MessageChange {
  const m = messageOf(id);
  if (!m) throw new BadSetting("That message isn't on the list");
  const out: MessageChange = {};
  const words = wording(b.words, m.email ? 2000 : 480, "the words");
  const subject = m.subject && wording(b.subject, 100, "a subject line").replace(/\s+/g, " ");
  for (const w of [words, subject ?? ""]) {
    const odd = unknownIn(w, detailsOf(m));
    if (odd) throw cantFill(odd);
  }
  if (m.needs && !mentions(words, m.needs)) throw new BadSetting(`Keep [${m.needs}] in it, or they won't know ${m.needs === "list of visits" ? "when their visits are" : "when it is"}`);
  if (words !== m.words) out.words = words;
  if (subject && subject !== m.subject) out.subject = subject;
  if (b.off) {
    if (!m.canStop) throw new BadSetting("Clients need this one, so it can't be stopped. You can change its words.");
    out.off = true;
  }
  if (id === "reminder" && b.days !== undefined) {
    if (!REMINDER_DAYS.includes(b.days)) throw new BadSetting("Choose when the reminder goes out");
    if (b.days !== reminderDays({})) out.days = b.days;
  }
  return out;
}
/** The changes with one message's put in, or taken out if it's back to standard. */
export function withMessage(changes: MessageChanges, id: MessageId, change: MessageChange): MessageChanges {
  const { [id]: _old, ...rest } = changes;
  return Object.keys(change).length ? { ...rest, [id]: change } : rest;
}

/** The settings that are saved a section at a time. The lists are saved a row at a time, above. */
export function readSettings(b: Partial<SalonSettings>): Partial<SalonSettings> {
  const out: Partial<SalonSettings> = {};
  if (b.matting) out.matting = { price: pence(b.matting.price, "the extra price for matted coats"), minutes: minutes(b.matting.minutes, "the extra time for matted coats", 0, 240) };
  if (b.pricesConfirmed !== undefined) out.pricesConfirmed = b.pricesConfirmed === true;
  if (b.hours) out.hours = readHours(b.hours);
  if (b.policy) out.policy = readPolicy(b.policy);
  if (b.rules) out.rules = readRules(b.rules);
  if (b.contact) out.contact = readContact(b.contact);
  if (b.dropOff) out.dropOff = readDropOff(b.dropOff);
  if (!Object.keys(out).length) throw new BadSetting("There's nothing to save");
  return out;
}

export interface PublicSettings extends Omit<SalonSettings, "postSubjects" | "messages" | "contact" | "dropOff" | "updatedAt"> {
  /** What gets sent, so the app never promises a text that's been stopped. */
  texts: { steps: StepMessage[]; reminderDays: number | null };
}

/** What anybody can see. A package that's switched off keeps its name, for past visits, but not its price. */
export function publicSettings(s: SalonSettings): PublicSettings {
  const { updatedAt: _when, postSubjects: _hers, messages, contact: _private, dropOff: _shown, ...rest } = s;
  return { ...rest, texts: { steps: stepTexts(messages), reminderDays: reminderDays(messages) }, packages: s.packages.map((p) => (p.off ? { ...p, basePrice: 0, description: "" } : p)), addOns: s.addOns.map((a) => (a.off ? { ...a, price: 0 } : a)) };
}
