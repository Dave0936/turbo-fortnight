// Tenant configuration for Doggywood Pet Grooming.
// This is the single place for brand, contact, hours, packages, prices and
// policies. Anything marked `confirm` is a placeholder awaiting sign-off
// from Debbie (owner) before launch.

import type { SizeTier, SkillTag, Temperament } from "./types";

export interface ServicePackage {
  id: string;
  name: string;
  shortName: string;
  category: "full_groom" | "bath" | "puppy" | "nails" | "deshed" | "tidy";
  durationMin: number;
  /** Base price in pence for a small dog. */
  basePrice: number;
  photo: string;
  description: string;
  /** Skills the groomer must have, regardless of dog. */
  requiresSkills?: SkillTag[];
  /** Whether the size uplift to duration applies (nail tidies don't scale much). */
  sizeScales: boolean;
}

export interface AddOn {
  id: string;
  name: string;
  durationMin: number;
  price: number;
}

export const tenant = {
  id: "doggywood",
  name: "Doggywood Pet Grooming",
  legalName: "Doggywood Pet Grooming Limited",
  companyNumber: "SC494226",
  tagline: "Pampered pups, Mon to Fri, at Craigshill Mall.",
  ownerName: "Debbie",
  address: {
    unit: "Unit 4a",
    building: "Craigshill Mall",
    street: "The Mall",
    town: "Livingston",
    postcode: "EH54 5ED",
    country: "GB",
    oneLine: "Unit 4a, Craigshill Mall, The Mall, Livingston EH54 5ED",
    geo: { lat: 55.8913, lng: -3.4986 }, // approximate; confirm
  },
  phone: {
    display: "01506 238370",
    e164: "+441506238370",
    /** Mobile that receives SMS (an 01506 landline can't). confirm */
    smsNumber: null as string | null,
  },
  timeZone: "Europe/London",
  hours: {
    /** ISO weekdays the salon opens. */
    days: [1, 2, 3, 4, 5],
    openMin: 9 * 60,
    closeMin: 17 * 60,
    display: "Mon–Fri, 09:00–17:00",
    closedDisplay: "Closed weekends and Scottish bank holidays",
  },
  facebook: {
    /** Set FB_PAGE_URL in the Worker env once confirmed; it overrides this. */
    pageUrl: null as string | null,
    pageId: null as string | null,
    searchFallback: "https://www.facebook.com/search/top?q=Doggywood%20Pet%20Grooming%20Livingston",
  },
  dropOff: {
    title: "Drop-off & collection",
    notes: [
      "We're Unit 4a inside Craigshill Mall, The Mall, Livingston EH54 5ED.",
      "Free parking at the mall. Come in through the main entrance; we're a short walk along on the left.",
      "Please pop your dog to the toilet before drop-off and keep them on a lead in the mall.",
      "We'll text you when your dog is ready for collection.",
    ],
    disclaimer: "Add-on prices and coat assessments are confirmed on inspection.",
  },
  booking: {
    slotStepMin: 30,
    bufferMin: 15,
    /** Extra time for these temperaments (applied once). */
    extraBufferMin: 15,
    extraBufferFor: ["nervous", "senior", "reactive"] as Temperament[],
    sizeUpliftMin: { small: 0, medium: 15, large: 30, giant: 45 } as Record<SizeTier, number>,
    sizeUpliftPrice: { small: 0, medium: 500, large: 1200, giant: 2000 } as Record<SizeTier, number>,
    /** Matted coats: consultation at drop-off plus a surcharge. confirm */
    mattingSurcharge: 1000,
    mattingExtraMin: 15,
    /** Skills a groomer must have for a dog. */
    skillsForSize: { large: ["large_breeds"], giant: ["large_breeds"] } as Partial<Record<SizeTier, SkillTag[]>>,
    skillsForTemperament: { reactive: ["reactive_dogs"] } as Partial<Record<Temperament, SkillTag[]>>,
    /** How many upcoming self-booked appointments one dog may hold. */
    maxClientUpcomingPerDog: 1,
    /** How far ahead clients may book. */
    clientHorizonDays: 56,
    reminderHoursBefore: 48,
  },
  policy: {
    depositEnabled: true,
    depositAmount: 1000, // £10 confirm
    noShowPolicyEnabled: true,
    cancellationHours: 48,
    /** Keep the deposit for no-shows and late cancellations. */
    keepDepositOnNoShow: true,
    wording:
      "A deposit secures your slot and comes off the final price. Cancel or move at least 48 hours before and we'll refund it; no-shows and late cancellations keep the deposit.", // confirm
  },
  pricesConfirmed: false,
} as const;

export const sizeTiers: { id: SizeTier; label: string; range: string }[] = [
  { id: "small", label: "Small", range: "under 10kg" },
  { id: "medium", label: "Medium", range: "10–20kg" },
  { id: "large", label: "Large", range: "20–35kg" },
  { id: "giant", label: "Giant", range: "35kg+" },
];

export function sizeFromWeight(kg: number): SizeTier {
  if (kg < 10) return "small";
  if (kg < 20) return "medium";
  if (kg < 35) return "large";
  return "giant";
}

export const temperamentTags: { id: Temperament; label: string; extraTime: boolean }[] = [
  { id: "nervous", label: "Nervous", extraTime: true },
  { id: "senior", label: "Senior", extraTime: true },
  { id: "rescue", label: "Rescue", extraTime: false },
  { id: "reactive", label: "Reactive", extraTime: true },
  { id: "first_groom", label: "First groom", extraTime: false },
  { id: "hates_ears", label: "Hates ears touched", extraTime: false },
];

export const skillTags: { id: SkillTag; label: string }[] = [
  { id: "nervous_dogs", label: "Nervous dogs" },
  { id: "puppies", label: "Puppies" },
  { id: "large_breeds", label: "Large breeds" },
  { id: "reactive_dogs", label: "Reactive dogs" },
  { id: "hand_scissoring", label: "Hand-scissoring" },
];

// Prices are provisional placeholders (pence). confirm with Debbie.
export const packages: ServicePackage[] = [
  { id: "full_groom", name: "Full groom", shortName: "Full groom", category: "full_groom", durationMin: 120, basePrice: 4500, photo: "/assets/photos/full-groom.jpg", description: "Bath, blow-dry, full haircut, nails, ears and a finishing spritz.", sizeScales: true },
  { id: "bath_blowdry", name: "Bath & blow-dry", shortName: "Bath", category: "bath", durationMin: 75, basePrice: 3000, photo: "/assets/photos/bath.jpg", description: "Double shampoo, conditioner, fluff-dry and brush out.", sizeScales: true },
  { id: "puppy_intro", name: "Puppy intro", shortName: "Puppy", category: "puppy", durationMin: 45, basePrice: 2000, photo: "/assets/photos/puppy.jpg", description: "A gentle first visit for pups under 6 months: bath, face tidy and lots of praise.", requiresSkills: ["puppies"], sizeScales: false },
  { id: "deshed", name: "De-shed", shortName: "De-shed", category: "deshed", durationMin: 90, basePrice: 3800, photo: "/assets/photos/deshed.jpg", description: "De-shedding bath and undercoat rake-out for double coats.", sizeScales: true },
  { id: "nail_paw", name: "Nail & paw tidy", shortName: "Nails", category: "nails", durationMin: 20, basePrice: 1000, photo: "/assets/photos/nails.jpg", description: "Nail clip, paw-pad trim and paw balm.", sizeScales: false },
  { id: "tidy_bandana", name: "Tidy & bandana", shortName: "Tidy", category: "tidy", durationMin: 30, basePrice: 1500, photo: "/assets/photos/after.jpg", description: "Face, feet and bottom tidy between full grooms, plus a bandana.", sizeScales: false },
];

export const addOns: AddOn[] = [
  { id: "nail_clip", name: "Nail clip", durationMin: 10, price: 500 },
  { id: "teeth", name: "Teeth brushing", durationMin: 10, price: 500 },
  { id: "paw_balm", name: "Paw balm", durationMin: 5, price: 300 },
  { id: "bandana", name: "Bandana", durationMin: 0, price: 300 },
];

export const homeCategories = [
  { id: "all", label: "All" },
  { id: "full_groom", label: "Full groom" },
  { id: "bath", label: "Bath" },
  { id: "puppy", label: "Puppy" },
  { id: "nails", label: "Nails" },
  { id: "deshed", label: "De-shed" },
] as const;

export function getPackage(id: string): ServicePackage {
  const p = packages.find((x) => x.id === id);
  if (!p) throw new Error(`Unknown package ${id}`);
  return p;
}

export type Tenant = typeof tenant;

/** Public tenant config, merged with env at runtime by the Worker. */
export interface PublicTenantConfig {
  name: string;
  legalName: string;
  companyNumber: string;
  address: Tenant["address"];
  phone: { display: string; e164: string; smsNumber: string | null };
  hours: Tenant["hours"];
  facebook: { pageUrl: string | null; messageUrl: string | null; followUrl: string };
  dropOff: Tenant["dropOff"];
  policy: Tenant["policy"];
  pricesConfirmed: boolean;
  dataMode: "mock" | "supabase" | "d1";
  demoAuth: boolean;
  /** How staff sign in: Cloudflare Access email code, Supabase, demo personas, or not set up. */
  staffSignIn: "access" | "supabase" | "demo" | "none";
  /** false = admin-only mode: no public booking pages. */
  clientPortal: boolean;
  facebookConnected: boolean;
  supabase?: { url: string; anonKey: string };
}
