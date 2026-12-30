import type { ImageKey } from "./images";

export const lookFilters = [
  { id: "all", name: "All" },
  { id: "blonde", name: "Balayage & blonde" },
  { id: "copper", name: "Copper & brunette" },
  { id: "cuts", name: "Precision cuts" },
  { id: "bridal", name: "Bridal" },
  { id: "house", name: "The salon" },
] as const;

export type LookFilter = (typeof lookFilters)[number]["id"];

export type Look = {
  image: ImageKey;
  filter: Exclude<LookFilter, "all">;
  finish: string;
  tone: string;
  /** The service "Book this look" opens with. Photographs of the salon have none. */
  service?: string;
};

/**
 * Order matters: portrait and landscape are paired, and stay paired under every
 * filter. Captions describe the hair, never the client. Several of these are
 * mock-ups: swap in the salon's own work, with permission, before launch.
 */
export const looks: Look[] = [
  { image: "balayage", filter: "blonde", finish: "Dimensional balayage", tone: "Honey & caramel", service: "warm-dimensional-balayage" },
  { image: "blonde", filter: "blonde", finish: "Face-frame blonde", tone: "Cream & pale gold", service: "creamy-blonde-face-frame" },
  { image: "brunette", filter: "copper", finish: "Ribboned brunette", tone: "Espresso & caramel", service: "brunette-ribbons" },
  { image: "copperRibbons", filter: "copper", finish: "Copper with ribbons", tone: "Amber & apricot", service: "rich-copper-gloss" },
  { image: "bridal", filter: "bridal", finish: "Braided chignon", tone: "With gypsophila", service: "bridal-occasion" },
  { image: "bridalWide", filter: "bridal", finish: "Pinned updo", tone: "With loose tendrils", service: "bridal-occasion" },
  { image: "floorQuiet", filter: "house", finish: "Before we open", tone: "The salon floor" },
  { image: "spritz", filter: "house", finish: "While your colour takes", tone: "The lounge" },
  { image: "blondeBeige", filter: "blonde", finish: "Beige blonde", tone: "Oat & pearl", service: "creamy-blonde-face-frame" },
  { image: "balayageWide", filter: "blonde", finish: "Lived-in balayage", tone: "Toffee & honey", service: "warm-dimensional-balayage" },
  { image: "bob", filter: "cuts", finish: "Textured bob", tone: "Soft brunette", service: "textured-precision-bob" },
  { image: "precisionCut", filter: "cuts", finish: "Precision line", tone: "Taken in by hand", service: "textured-precision-bob" },
  { image: "brunetteWindow", filter: "copper", finish: "Long brunette", tone: "Chestnut & cocoa", service: "brunette-ribbons" },
  { image: "copper", filter: "copper", finish: "Copper gloss", tone: "Rust & cinnamon", service: "rich-copper-gloss" },
  { image: "reception", filter: "house", finish: "Reception", tone: "Come and say hello" },
  { image: "exterior", filter: "house", finish: "Calder Road", tone: "Bellsquarry" },
];
