// Tenant configuration for Doggywood Pet Grooming: brand, address, phone and
// the booking rules that don't change. Packages, prices, dog sizes, groomer
// skills, opening hours and the deposit policy are the owner's to edit: see
// settings.ts. Anything marked `confirm` is a placeholder awaiting sign-off from Debbie (owner).

import type { PublicSettings } from "./settings";
import type { SkillTag, Temperament } from "./types";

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
    /** Skills a groomer must have for a dog. The ones for sizes and packages are the owner's to set. */
    skillsForTemperament: { reactive: ["reactive_dogs"] } as Partial<Record<Temperament, SkillTag[]>>,
    /** How many upcoming self-booked appointments one dog may hold. */
    maxClientUpcomingPerDog: 1,
    /** How far ahead clients may book. */
    clientHorizonDays: 56,
    reminderHoursBefore: 48,
  },
} as const;

export const temperamentTags: { id: Temperament; label: string; extraTime: boolean }[] = [
  { id: "nervous", label: "Nervous", extraTime: true },
  { id: "senior", label: "Senior", extraTime: true },
  { id: "rescue", label: "Rescue", extraTime: false },
  { id: "reactive", label: "Reactive", extraTime: true },
  { id: "first_groom", label: "First groom", extraTime: false },
  { id: "hates_ears", label: "Hates ears touched", extraTime: false },
];

export type Tenant = typeof tenant;

/** Public tenant config, merged with env at runtime by the Worker. */
export interface PublicTenantConfig {
  name: string;
  legalName: string;
  companyNumber: string;
  address: Tenant["address"];
  phone: { display: string; e164: string; smsNumber: string | null };
  facebook: { pageUrl: string | null; messageUrl: string | null; followUrl: string };
  dropOff: Tenant["dropOff"];
  /** Packages, prices, hours and policy, as the owner last saved them. */
  salon: PublicSettings;
  dataMode: "mock" | "supabase" | "d1";
  demoAuth: boolean;
  /** How staff sign in: Cloudflare Access email code, Supabase, demo personas, or not set up. */
  staffSignIn: "access" | "supabase" | "demo" | "none";
  /** false = admin-only mode: no public booking pages. */
  clientPortal: boolean;
  facebookConnected: boolean;
  supabase?: { url: string; anonKey: string };
}
