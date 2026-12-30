import type { StylistTier } from "@/lib/salon/contract";
import type { ImageKey } from "./images";

export type CategoryId = "cut" | "masters" | "balayage" | "bridal" | "homecare" | "model";

export type Category = {
  id: CategoryId;
  name: string;
  line: string;
  /** Photographs beside the rows, in reading order. */
  images: ImageKey[];
};

export const categories: Category[] = [
  { id: "cut", name: "Cut & finish", line: "A shape that suits how your hair falls, finished with a blow-dry built to hold.", images: ["cut", "precisionCut"] },
  { id: "masters", name: "Colour Masters", line: "For a change of shade, or colour that has never quite behaved.", images: ["swatches"] },
  { id: "balayage", name: "Dimensional & balayage", line: "Painted by hand, placed for how your hair falls, and kind to you as it grows out.", images: ["foilsWide", "blondeBeige"] },
  { id: "bridal", name: "Bridal & occasion", line: "Pinned, braided or barely there. Bring the dress, or at least a photo of it.", images: ["bridalTrial"] },
  { id: "homecare", name: "Homecare & retail", line: "What we use at the chair, for your own bathroom shelf. If you don’t need it, we’ll say so.", images: ["retail"] },
  { id: "model", name: "Apprentice & model", line: "Good hair at a gentler price, in exchange for a little more of your time.", images: ["mentor"] },
];

export type Service = {
  id: string;
  category: CategoryId;
  name: string;
  note: string;
  /** Guide price in pounds. Leave null until the salon sets it: shows as £X. */
  priceFrom: number | null;
  requiresPatchTest: boolean;
  tiers: StylistTier[];
  image: ImageKey;
};

export const services: Service[] = [
  { id: "textured-precision-bob", category: "cut", name: "Textured precision bob", note: "A clean line, softened with movement.", priceFrom: null, requiresPatchTest: false, tiers: ["colour-master", "senior"], image: "bob" },
  { id: "rich-copper-gloss", category: "masters", name: "Rich copper gloss", note: "Saturated copper with a high-shine finish.", priceFrom: null, requiresPatchTest: true, tiers: ["colour-master", "senior"], image: "copper" },
  { id: "warm-dimensional-balayage", category: "balayage", name: "Warm dimensional balayage", note: "Hand-painted warmth through the mid-lengths and ends.", priceFrom: null, requiresPatchTest: true, tiers: ["colour-master", "senior"], image: "balayage" },
  { id: "brunette-ribbons", category: "balayage", name: "Brunette ribbons & depth", note: "Caramel ribbons set into a deep brunette base.", priceFrom: null, requiresPatchTest: true, tiers: ["colour-master", "senior"], image: "brunette" },
  { id: "creamy-blonde-face-frame", category: "balayage", name: "Creamy blonde face-frame", note: "Soft blonde, at its brightest around the face.", priceFrom: null, requiresPatchTest: true, tiers: ["colour-master", "senior"], image: "blonde" },
  { id: "bridal-occasion", category: "bridal", name: "Bridal & occasion styling", note: "Braids, pinned updos and flowers worked in by hand.", priceFrom: null, requiresPatchTest: false, tiers: ["colour-master", "senior"], image: "bridal" },
  { id: "training-model", category: "model", name: "Apprentice & training model", note: "Reduced-rate appointments, checked by a mentor at every stage.", priceFrom: null, requiresPatchTest: true, tiers: ["apprentice"], image: "mentor" },
];

/** The homepage list keeps its own order: the look people ask for most comes first. */
export const homepageOrder = [
  "warm-dimensional-balayage",
  "brunette-ribbons",
  "creamy-blonde-face-frame",
  "textured-precision-bob",
  "rich-copper-gloss",
  "bridal-occasion",
  "training-model",
];

export const PRICE_TERMS = "subject to consultation & application";

export const priceLabel = (service: Pick<Service, "priceFrom">) => `From £${service.priceFrom ?? "X"}`;

export const findService = (id: string | null | undefined): Service | undefined =>
  services.find((service) => service.id === id);

export const tierNames: Record<StylistTier, { name: string; line: string }> = {
  "colour-master": { name: "Colour Master", line: "Colour Master credentials with a colour house" },
  senior: { name: "Senior", line: "Experienced across cut and colour" },
  apprentice: { name: "Apprentice", line: "In training, with a mentor checking the work" },
};

/** Goldwell colours, Redken styles and goes home with you, KMS is on the shelf. */
export const houses = [
  { name: "Goldwell", role: "Colour", line: "The colour we mix from, matched to your starting shade." },
  { name: "Redken", role: "Styling & homecare", line: "At the chair for the finish, and at home to keep it." },
  { name: "KMS", role: "Retail", line: "Everyday styling, to pick up on your way out." },
];

export const colourMasterHouses = ["Schwarzkopf", "Goldwell", "Wella"];
