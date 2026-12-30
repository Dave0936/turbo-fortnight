import type { ImageKey } from "./images";

export type Service = {
  id: string;
  name: string;
  note: string;
  /** Guide price in pounds. Leave null until the salon sets it: shows as £X. */
  priceFrom: number | null;
  /** Colour work asks about a patch test on the booking form. */
  colour: boolean;
  image: ImageKey;
  shape: "portrait" | "landscape";
};

export const services: Service[] = [
  { id: "warm-dimensional-balayage", name: "Warm dimensional balayage", note: "Hand-painted warmth through the mid-lengths and ends.", priceFrom: null, colour: true, image: "balayage", shape: "portrait" },
  { id: "brunette-ribbons", name: "Brunette ribbons & depth", note: "Caramel ribbons set into a deep brunette base.", priceFrom: null, colour: true, image: "brunette", shape: "landscape" },
  { id: "creamy-blonde-face-frame", name: "Creamy blonde face-frame", note: "Soft blonde, at its brightest around the face.", priceFrom: null, colour: true, image: "blonde", shape: "landscape" },
  { id: "textured-precision-bob", name: "Textured precision bob", note: "A clean line, softened with movement.", priceFrom: null, colour: false, image: "bob", shape: "landscape" },
  { id: "rich-copper-gloss", name: "Rich copper gloss", note: "Saturated copper with a high-shine finish.", priceFrom: null, colour: true, image: "copper", shape: "landscape" },
  { id: "bridal-occasion", name: "Bridal & occasion styling", note: "Braids, pinned updos and flowers worked in by hand.", priceFrom: null, colour: false, image: "bridal", shape: "portrait" },
  { id: "training-model", name: "Apprentice & training model", note: "Reduced-rate appointments, supervised by a mentor.", priceFrom: null, colour: true, image: "cut", shape: "landscape" },
];

export const PRICE_TERMS = "subject to consultation & application";

export function priceLabel(service: Service): string {
  return `From £${service.priceFrom ?? "X"}`;
}

export function findService(id: string | undefined): Service {
  return services.find((s) => s.id === id) ?? services[0];
}
