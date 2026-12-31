// Tenant configuration for Doggywood Pet Grooming: the brand, and the few rules
// that don't change. Everything the owner edits, from prices and hours to the
// phone number and booking rules, is in settings.ts.

import type { Address } from "./contact";
import type { DropOff, PublicSettings } from "./settings";
import type { SkillTag, Temperament } from "./types";

export const tenant = {
  id: "doggywood",
  name: "Doggywood Pet Grooming",
  legalName: "Doggywood Pet Grooming Limited",
  companyNumber: "SC494226",
  ownerName: "Debbie",
  /** Where the postcode is on the map, for search engines. Left out if the salon moves. Approximate; confirm. */
  map: { postcode: "EH54 5ED", lat: 55.8913, lng: -3.4986 },
  timeZone: "Europe/London",
  facebook: {
    /** Set FB_PAGE_URL in the Worker env once confirmed; it overrides this. */
    pageUrl: null as string | null,
    pageId: null as string | null,
    searchFallback: "https://www.facebook.com/search/top?q=Doggywood%20Pet%20Grooming%20Livingston",
  },
  booking: {
    slotStepMin: 30,
    /** Skills a groomer must have for a dog. The ones for sizes and packages are the owner's to set. */
    skillsForTemperament: { reactive: ["reactive_dogs"] } as Partial<Record<Temperament, SkillTag[]>>,
  },
} as const;

export const temperamentTags: { id: Temperament; label: string }[] = [
  { id: "nervous", label: "Nervous" },
  { id: "senior", label: "Senior" },
  { id: "rescue", label: "Rescue" },
  { id: "reactive", label: "Reactive" },
  { id: "first_groom", label: "First groom" },
  { id: "hates_ears", label: "Hates ears touched" },
];

/** Public tenant config, merged with env at runtime by the Worker. */
export interface PublicTenantConfig {
  name: string;
  legalName: string;
  companyNumber: string;
  address: Address;
  phone: { display: string; e164: string; smsNumber: string | null };
  facebook: { pageUrl: string | null; messageUrl: string | null; followUrl: string };
  dropOff: DropOff;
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
